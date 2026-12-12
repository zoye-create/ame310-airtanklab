"""air compressor and tank calculations"""
from math import exp, isfinite

# use J, kg and K in the calculations
R, cv, cp = 287.0, 718.0, 1005.0
defaults = {
    "volume": 0.1,
    "initial": 101.325,
    "inlet": 101.325,
    "inlet_temp": 293.15,
    "tank_temp": 293.15,
    "room": 293.15,
    "efficiency": 0.8,
    "flow": 0.004,
    "cooling": 8.0,
    "duration": 120.0
}

limits = {
    "volume": (0.02, 0.4),
    "initial": (80, 400),
    "inlet": (80, 150),
    "inlet_temp": (260, 330),
    "tank_temp": (260, 350),
    "room": (260, 350),
    "efficiency": (0.55, 1),
    "flow": (0, 0.012),
    "cooling": (0, 40),
    "duration": (5, 300)
}

# only use these limits in free play. real equipment has its own limits
free_limits = dict(pressure=1000., tank_temp=500., outlet_temp=650.)


def settings(values):
    # check each input before using it in the calculations
    checked_values = {}
    for name, (low, high) in limits.items():
        value = float(values[name])
        if not isfinite(value) or not low <= value <= high:
            raise ValueError(f"{name} must be between {low} and {high}.")
        checked_values[name] = value
    return checked_values


def initial(inputs):
    # convert kPa to Pa here since R is in joules
    pressure_pa = 1000 * inputs['initial']
    mass = pressure_pa * inputs['volume'] / (R * inputs['tank_temp'])
    energy = mass * cv * inputs['tank_temp']
    # work, energy brought in by air and heat transfer all start at zero
    return [mass, energy, 0., 0., 0.]


def readings(inputs, state):
    mass, energy, work, incoming, heat = state
    # use the mass and energy in the tank to get T and P
    temperature = energy / (mass * cv)
    pressure = mass * R * temperature / inputs['volume'] / 1000

    # no compression needed until the tank pressure goes above the inlet pressure
    ratio = pressure / inputs['inlet']
    if ratio < 1:
        ratio = 1.0

    # start with an ideal compressor, then use efficiency to get the actual temperature rise
    ideal_rise = inputs['inlet_temp'] * (ratio ** (R / cp) - 1)
    temperature_rise = ideal_rise / inputs['efficiency']
    outlet = inputs['inlet_temp'] + temperature_rise
    work_per_kg = cp * temperature_rise
    power = inputs['flow'] * work_per_kg

    # if the tank is hotter than the room, heat leaves the tank
    wall_delta = inputs['room'] - temperature
    heat_rate = inputs['cooling'] * wall_delta

    # subtract the energy that was already in the tank before the fill
    starting_energy = initial(inputs)[1]
    energy_change = energy - starting_energy

    # keep these names the same so the graphs can still find the right values
    return {
        'p': pressure,
        'T': temperature,
        'm': mass,
        'power': power,
        'out': outlet,
        'heat': heat_rate,
        # the page shows the energy totals in kJ
        'work': work / 1000,
        'stored': energy_change / 1000,
        'enthalpy': incoming / 1000,
        'netheat': heat / 1000,
        # leave this difference in joules so small errors are easier to see
        'residual': energy_change - incoming - heat,
        'specific_work': work_per_kg,
        'wall_delta': wall_delta
    }


def rates(inputs, state):
    # incoming air brings in enthalpy. heat into the tank counts as positive
    current = readings(inputs, state)
    incoming = inputs['flow'] * cp * current['out']
    heat_rate = current['heat']
    # the outlet temperature already includes the compressor work, so don't add it again
    energy_rate = incoming + heat_rate
    return [inputs['flow'], energy_rate, current['power'], incoming, heat_rate]


def shifted(state, slope, seconds):
    # try out this slope without changing the original tank values
    new_state = []
    for index in range(len(state)):
        new_state.append(state[index] + seconds * slope[index])
    return new_state


def step(inputs, state, dt):
    # RK4 checks the rates at the start, twice in the middle and once at the end
    first = rates(inputs, state)
    trial = shifted(state, first, dt / 2)
    second = rates(inputs, trial)
    trial = shifted(state, second, dt / 2)
    third = rates(inputs, trial)
    trial = shifted(state, third, dt)
    fourth = rates(inputs, trial)

    new_state = []
    for index in range(len(state)):
        # count each middle value twice in the average
        total = first[index] + 2 * second[index] + 2 * third[index] + fourth[index]
        new_state.append(state[index] + dt * total / 6)
    return new_state


def free_warning(inputs, row):
    # only check the outlet temperature when air is flowing
    checks = [
        ('Tank pressure', row['p'], free_limits['pressure'], 'kPa abs'),
        ('Tank temperature', row['T'], free_limits['tank_temp'], 'K'),
    ]
    if inputs['flow'] > 0:
        checks.append(('Compressor discharge temperature', row['out'], free_limits['outlet_temp'], 'K'))
    messages = []
    for name, value, limit, unit in checks:
        if value > limit:
            messages.append(f'{name} reached {value:.1f} {unit}, above the model limit of {limit:g} {unit}.')
    return ' '.join(messages)


def advance(inputs, state, seconds, target=0, dt=.25, guard=False):
    rows = []
    elapsed = 0.
    warning = ''
    while seconds - elapsed > 1e-9:
        # shorten the last step if there's less than dt left
        step_time = min(dt, seconds - elapsed)
        next_state = step(inputs, state, step_time)
        current = readings(inputs, next_state)
        reached = target and current['p'] >= target
        if reached:
            # find the time we hit the target so the extra fill time doesn't count
            low = 0.0
            high = step_time
            # keep cutting the time range in half until the crossing is pinned down
            for _ in range(26):
                middle = (low + high) / 2
                trial = step(inputs, state, middle)
                trial_pressure = readings(inputs, trial)['p']
                if trial_pressure >= target:
                    high = middle
                else:
                    low = middle
            step_time = high
            next_state = step(inputs, state, step_time)
            current = readings(inputs, next_state)
        elapsed += step_time
        row = {'t': elapsed}
        row.update(current)
        rows.append(row)
        state = next_state
        # keep the reading that stopped the run so the warning shows what happened
        if guard:
            warning = free_warning(inputs, current)
        if reached or warning:
            break
    return dict(state=state, rows=rows, warning=warning)


def discharge(inputs, state, seconds):
    """open the hose with the compressor off. air can only flow out"""
    mass, energy, work, net_enthalpy, heat = state
    gamma = cp / cv
    ambient_pressure = inputs['inlet'] * 1000
    start_mass = mass
    elapsed = 0.
    while elapsed < seconds - 1e-10:
        dt = min(.05, seconds - elapsed)
        # account for heat through the wall first, then the energy leaving with the air
        temperature = energy / (mass * cv)
        temp_difference = inputs['room'] - temperature
        fraction = 1 - exp(-inputs['cooling'] * dt / (mass * cv))
        heat_added = mass * cv * temp_difference * fraction
        heat += heat_added
        energy += heat_added
        pressure = energy * R / (cv * inputs['volume'])
        if pressure > ambient_pressure:
            # assume 0.004 kg/s through the hose at 100 kPa above room pressure
            flow = 4e-8 * (pressure - ambient_pressure)
            equilibrium_mass = mass * (ambient_pressure / pressure) ** (1 / gamma)
            remaining_mass = mass - flow * dt
            # stop at room pressure even if this step would let out too much air
            if remaining_mass < equilibrium_mass:
                remaining_mass = equilibrium_mass
            mass_fraction = remaining_mass / mass
            remaining_energy = energy * mass_fraction ** gamma
            net_enthalpy -= energy - remaining_energy
            mass = remaining_mass
            energy = remaining_energy
        elapsed += dt
    state = [mass, energy, work, net_enthalpy, heat]
    # turn off the compressor for the hose reading without changing the saved flow setting
    stopped_inputs = inputs.copy()
    stopped_inputs['flow'] = 0
    row = readings(stopped_inputs, state)
    row.update(t=seconds, outflow=(start_mass - mass) / seconds)
    return dict(state=state, row=row)


# each mission has a goal, fixed settings and a range for each adjustable setting
missions = [
    ('Pit stop', 'Set the charging rate and fan for the sprint stop.', 400, 70, 385, 0,
     dict(efficiency=.85), dict(flow=(.002, .008), cooling=(4, 24))),
    ('Cool fill', 'Select a partly charged receiver and set its cooling.', 400, 100, 365, 0,
     {}, dict(initial=(110, 220), cooling=(4, 24))),
    ('Generator limit', 'Choose a compressor and set flow on the mobile generator.', 400, 70, 385, 25,
     {}, dict(efficiency=(.65, .92), flow=(.002, .008))),
    ('Service truck', 'Size a portable receiver and choose its charging rate.', 400, 100, 385, 0,
     dict(cooling=12), dict(volume=(.12, .20), flow=(.003, .008))),
    ('Hot garage', 'Select intake air temperature and fan cooling for a hot receiver.', 400, 85, 375, 0,
     dict(room=313.15, tank_temp=313.15), dict(inlet_temp=(288, 313.15), cooling=(4, 28))),
    ('High pressure', 'Choose receiver size, starting reserve and compressor efficiency.', 550, 100, 395, 45,
     dict(flow=.005, cooling=12), dict(volume=(.08, .14), initial=(110, 220), efficiency=(.65, .92)))]


def studies():
    results = []
    study_values = {
        'flow': [.002, .004, .006],
        'volume': [.05, .1, .15],
        'initial': [101.325, 150, 200],
        'efficiency': [.65, .8, .95],
        'cooling': [0, 8, 24],
    }
    for key, values in study_values.items():
        for value in values:
            # go back to the defaults before changing the next setting
            inputs = defaults.copy()
            inputs[key] = value

            # give each case up to 600 seconds to reach the same 400 kPa target
            start = initial(inputs)
            run = advance(inputs, start, 600, 400)
            rows = run['rows']
            last = rows[-1]
            if abs(last['p'] - 400) > 1e-5:
                raise ValueError('A study case did not reach the common pressure target.')
            # check the whole fill since the last reading might not be the hottest
            peak_temp = rows[0]['T']
            for row in rows:
                if row['T'] > peak_temp:
                    peak_temp = row['T']
            results.append(dict(key=key, value=value, time=last['t'], mass=last['m'],
                                peak=peak_temp, work=last['work']))
    return results


def validate():
    inputs = defaults.copy()
    start = initial(inputs)

    # repeat the same 30 seconds with half the usual time step
    fine = advance(inputs, start, 30, dt=0.125)
    run = advance(inputs, start, 30)
    # include time zero so the first quarter second counts too
    first_row = dict(t=0)
    first_row.update(readings(inputs, start))
    rows = [first_row] + run['rows']

    # double check the energy by averaging the rates at both ends of each step
    tank_parts = []
    shaft_parts = []
    for index in range(1, len(rows)):
        before = rows[index - 1]
        after = rows[index]
        time_gap = after['t'] - before['t']
        first_rate = inputs['flow'] * cp * before['out'] + before['heat']
        last_rate = inputs['flow'] * cp * after['out'] + after['heat']
        tank_parts.append(time_gap * (first_rate + last_rate) / 2)
        shaft_parts.append(time_gap * (before['power'] + after['power']) / 2)
    energy = sum(tank_parts)
    shaft = sum(shaft_parts)
    change = run['state'][1] - start[1]

    # check the pressure by hand with no heat loss and 100% compressor efficiency
    ideal_inputs = defaults.copy()
    ideal_inputs['cooling'] = 0
    ideal_inputs['efficiency'] = 1
    exponent = R / cp
    inlet_pressure = inputs['inlet'] * 1000
    numerator = R * inputs['flow'] * cp * inputs['inlet_temp']
    denominator = cv * inputs['volume'] * inlet_pressure ** exponent
    factor = numerator / denominator
    ideal = advance(ideal_inputs, initial(ideal_inputs), 30)['rows']

    def exact_pressure(time):
        base = inlet_pressure ** (1 - exponent) + (1 - exponent) * factor * time
        return base ** (1 / (1 - exponent)) / 1000

    # look for the biggest difference anywhere in the fill
    worst = ideal[0]
    biggest_error = -1
    for row in ideal:
        error = abs(row['p'] / exact_pressure(row['t']) - 1)
        if error > biggest_error:
            worst = row
            biggest_error = error

    def check(name, reason, model, reference, unit, tolerance, relative=True):
        error = abs(model - reference)
        # divide by the reference only for the checks that use relative error
        if relative:
            error /= abs(reference)
        return dict(name=name,reason=reason,model=model,reference=reference,unit=unit,
                    error=error, tolerance=tolerance, relative=relative)

    end = rows[-1]
    # the increase in air enthalpy comes from the work put into the compressor
    compressor_work = inputs['flow'] * cp * (end['out'] - inputs['inlet_temp'])
    # test the hose separately for 4 seconds with no heat transfer
    vent = defaults.copy()
    vent['initial'] = 200.
    vent['cooling'] = 0
    before = initial(vent)
    after = discharge(vent, before, 4)
    mass_fraction = after['state'][0] / before[0]
    vent_pressure = vent['initial'] * mass_fraction ** (cp / cv)

    # each row compares the simulation with a separate calculation
    return [
        check(
            'Initial tank pressure',
            'Recover the specified starting pressure from the initial mass, volume and temperature using the ideal-gas law.',
            rows[0]['p'], inputs['initial'], 'kPa abs', 1e-8, False
        ),
        check(
            'Mass after filling',
            'Add the air delivered in 30 s to the air already in the tank. Compare that total with the simulated final mass.',
            end['m'], start[0] + inputs['flow'] * 30, 'kg', 1e-9, False
        ),
        check(
            'Energy gained by the tank',
            'Add up incoming enthalpy and wall heat from the sampled rates using the trapezoidal rule. Their sum should match the increase in stored energy.',
            change/1000, energy/1000, 'kJ', 1e-4
        ),
        check(
            'Compressor power',
            'At 30 s, compare shaft power with mass flow times the increase in air enthalpy. This checks the steady-flow energy balance.',
            end['power'], compressor_work, 'W', 1e-9
        ),
        check(
            'Total shaft work',
            'Add up shaft power over the fill with the trapezoidal rule. Compare that result with the work accumulated by the solver.',
            run['state'][2]/1000, shaft/1000, 'kJ', 1e-4
        ),
        check(
            'Insulated ideal fill',
            f'With a perfectly efficient compressor and no heat loss, pressure has a hand-calculable solution. The values shown are at {worst["t"]:.2f} s, where the relative error is largest.',
            worst['p'], exact_pressure(worst['t']), 'kPa abs', 1e-6
        ),
        check(
            'Time-step sensitivity',
            'Repeat the default fill with 0.125 s steps. Compare the final pressure with the original 0.25 s result.',
            end['p'], fine['rows'][-1]['p'], 'kPa abs', 1e-6
        ),
        check(
            'Insulated hose discharge',
            'Open the assembly valve for 4 s from 200 kPa absolute with wall heat transfer disabled. Compare the final pressure with the adiabatic pressure predicted from the remaining mass.',
            after['row']['p'], vent_pressure, 'kPa abs', 1e-8
        )
    ]
