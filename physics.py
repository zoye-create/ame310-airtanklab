"""VECTOR cold-air propulsion, rigid receiver and instrument dynamics.

Units: kPa absolute, kg, K, kJ, kW, m, s; q in W and S in J/K.
The kernel below also builds the JS used in flight. See docs/Thermodynamics.md.
"""

from math import exp, sqrt, log, ceil

R, cv, cp = 0.287, 0.718, 1.005
LHV = 43000.0
base = dict(
    inlet=101.325,
    tin=293.15,
    room=293.15,
    initial=101.325,
    temp=293.15,
    volume=0.1,
    flow=0.004,
    eta=0.8,
    ua=8,
    duration=120,
    ratio=9,
    jetEta=0.85,
    turbineEta=0.9,
    cooling=0.7,
    fuel=750,
    airframe="swift",
    region="coast",
    wind=0,
    clouds=0.4,
    hour=7,
    weather="clear",
    paint="orange",
    difficulty="assisted",
)
controls = dict(
    throttle=0,
    pitch=0,
    roll=0,
    yaw=0,
    brake=0,
    gear=True,
    flaps=False,
    engine=True,
    charge=False,
    vent=False,
    sensor=False,
    ap=False,
    flow=1,
    fan=0.7,
    targetAlt=1000,
    targetHeading=0,
    targetSpeed=120,
)
integrated = [
    "M",
    "U",
    "W",
    "E",
    "Q",
    "H",
    "Out",
    "Min",
    "Mout",
    "S",
    "sampleTime",
    "chargeTime",
    "payload",
    "genEnergy",
    "rejected",
    "exhaust",
    "jetWork",
]
constants = ["R", "cv", "cp", "LHV", "base", "controls", "integrated"]


def update(d, fields):
    d.update(fields)


def sat(x):
    return min(1, max(0, x))


def initial(c):
    m0 = c["initial"] * c["volume"] / (R * c["temp"])
    return dict(
        M=m0,
        U=m0 * cv * c["temp"],
        W=0,
        E=0,
        Q=0,
        H=0,
        Out=0,
        Min=0,
        Mout=0,
        S=0,
        sampleTime=0,
        chargeTime=0,
        payload=c["room"],
        genEnergy=0,
        rejected=0,
        exhaust=0,
        jetWork=0,
        peakT=c["temp"],
        spool=0,
        fuel=c["fuel"],
    )


def restore(d):
    y = dict(fuel=d["fuel"], peakT=d["peakT"], spool=d["spool"])
    for k in integrated:
        y[k] = d[k]
    return y


def atmosphere(c, alt):
    # Lapse layer, then an isothermal layer, both hydrostatic.
    z = min(11000, max(0, alt))
    t = c["tin"] - 0.0065 * z
    p = (
        c["inlet"]
        * (t / c["tin"]) ** (9.80665 / (1000 * R * 0.0065))
        * exp(-9.80665 * max(0, alt - z) / (1000 * R * t))
    )
    return dict(atm=p, ambient=t, rho=p / (R * t))


def station(name, p, t):
    return dict(
        name=name, P=p, T=t, h=cp * t, s=cp * log(t / 293.15) - R * log(p / 101.325)
    )


def engine(c, on, n, p, t, v, load, details):
    # Cold-air equivalent single-spool gas generator and variable nozzle.
    # Heat is externally added. Fuel is an equivalent heat input.
    a = R / cp
    t1 = t + v * v / (2000 * cp)
    p1 = p * (t1 / t) ** (1 / a)
    pr = 1 + (c["ratio"] - 1) * (0.17 + 0.83 * n) ** 1.6 if on else 1
    t2s = t1 * pr**a
    t2 = t1 + (t2s - t1) / c["jetEta"]
    p2 = p1 * pr
    t3 = max(t2, 800 + 570 * n) if on else t2
    p3 = p2 * 0.97 if on else p2
    md = 26 * (0.18 + 0.82 * n) * (p1 / 101.325) * sqrt(293.15 / t1) if on else 0
    # Reserve 1% of spare turbine work for nozzle pressure margin.
    spare = max(0, cp * md * (c["turbineEta"] * t3 * (1 - (p / p3) ** a) - (t2 - t1)))
    gen = min(load / 0.92, 0.99 * spare) if on else 0
    t4 = t3 - (t2 - t1) - gen / (cp * md) if on else t3
    t4s = t3 - (t3 - t4) / c["turbineEta"]
    p4 = p3 * (t4s / t3) ** (1 / a)
    t5s = t4 * (p / p4) ** a
    t5 = t4 - 0.95 * (t4 - t5s) if on else t
    ve = sqrt(max(0, 2000 * cp * (t4 - t5)))
    thrust = md * (ve - v)
    heat = cp * md * (t3 - t2)
    jet = heat / 0.99
    out = md * (cp * (t5 - t) + (ve - v) ** 2 / 2000)
    work = thrust * v / 1000
    stages = []
    if details:
        stages = [
            station("Free stream", p, t),
            station("Diffuser", p1, t1),
            station("Compressor", p2, t2),
            station("Heater", p3, t3),
            station("Turbine", p4, t4),
            station("Nozzle", p, t5),
        ]
    return dict(
        thrust=thrust,
        fuelRate=jet / LHV,
        rpm=4000 + 10000 * n if on else 0,
        efficiency=work / jet if jet > 0 else 0,
        stages=stages,
        jetKW=jet,
        jetFlow=md,
        genKW=gen,
        lossKW=jet - heat,
        outKW=out,
        workKW=work,
        exitSpeed=ve,
        jetIdealT=t2s,
        idealCycle=1 - 1 / pr**a,
        jetErr=jet - (out + work + gen + jet - heat),
    )


def rates(y, c, u, air, v, bench, on, details):
    p0 = air["atm"]
    tin = air["ambient"]
    room = c["room"] if bench else tin
    m = y["M"]
    t = y["U"] / (m * cv)
    p = m * R * t / c["volume"]
    pr = max(1, p / p0)
    ideal = tin * pr ** (R / cp)
    hot = tin + (ideal - tin) / c["eta"]
    spec = cp * (hot - tin)
    enabled = bench or on
    # Continuous regulator bands avoid overshoot and valve chatter.
    command = c["flow"] * sat(u["flow"]) if u["charge"] and enabled else 0
    mi = min(command, 6 / max(0.001, spec)) * min(
        sat((850 - p) / 10), sat((460 - t) / 4), sat((800 - hot) / 10)
    )
    if mi < 1e-9:
        mi = 0
    kw = mi * spec
    q = c["ua"] * (room - t)
    sensor = u["sensor"] and enabled
    collecting = sensor and p >= 180 and y["payload"] <= 315
    # A relief regulator vents excess heat input when a cold tank warms.
    relief = max(0, q) / (1000 * cp * t) * sat((p - 840) / 10)
    mo = (
        relief
        + (0.001 if collecting else 0)
        + (0.008 * sat((p - p0) / 100) if u["vent"] else 0)
    )
    fan = sat(u["fan"]) if enabled else 0
    heater = 0.5 if sensor else 0
    cooling = (0.003 + 0.05 * c["cooling"] * fan) * (y["payload"] - room)
    el = kw / 0.91 + 0.12 * fan**3 + heater
    d = engine(c, on, y["spool"], p0, tin, v, el, details)
    # Give the instrument and fan priority over the compressor at thin-air idle.
    if on and el > d["genKW"] * 0.92 + 1e-12:
        el = d["genKW"] * 0.92
        kw = max(0, (el - 0.12 * fan**3 - heater) * 0.91)
        mi = kw / spec if spec > 0 else mi
    # Open-system entropy production, including wall + reservoir exchange.
    ds = mi * (cp * (hot / t - 1 + log(t / tin)) - R * log(p / p0)) + q * 0.001 * (
        1 / t - 1 / room
    )
    dy = dict(
        M=mi - mo,
        U=mi * cp * hot - mo * cp * t + q * 0.001,
        W=kw,
        E=el,
        Q=q * 0.001,
        H=mi * cp * hot,
        Out=mo * cp * t,
        Min=mi,
        Mout=mo,
        S=1000 * ds,
        sampleTime=1 if collecting else 0,
        chargeTime=1 if mi > 0 else 0,
        payload=(heater - cooling) / 1.8,
        genEnergy=d["genKW"],
        rejected=d["lossKW"],
        exhaust=d["outKW"],
        jetWork=d["workKW"],
    )
    if details:
        status = "Charging" if mi > 0 else "Standby"
        if not enabled:
            status = "Bus off"
        elif u["charge"]:
            if p >= 849.99:
                status = "Pressure limit"
            elif t >= 459.99:
                status = "Tank thermal limit"
            elif hot >= 799.99:
                status = "Outlet limit"
            elif mi < command:
                status = "Regulating"
        elif u["vent"]:
            status = "Venting"
        update(
            d,
            dict(
                P=p,
                T=t,
                kw=kw,
                el=el,
                mi=mi,
                mo=mo,
                relief=relief,
                hot=hot,
                ratio=pr,
                q=q,
                ideal=ideal,
                collecting=collecting,
                room=room,
                coolingKW=cooling,
                status=status,
            ),
        )
    return [dy, d]


def read(y, c, u, alt, speed, bench):
    air = atmosphere(c, 0 if bench else alt)
    on = not bench and u["engine"] and y["fuel"] > 0
    dy, d = rates(y, c, u, air, 0 if bench else speed, bench, on, True)
    z = initial(c)
    du = y["U"] - z["U"]
    fuelUsed = c["fuel"] - y["fuel"]
    update(d, air)
    update(d, y)
    update(
        d,
        dict(
            du=du,
            dm=y["M"] - z["M"] - y["Min"] + y["Mout"],
            err=1000 * (du - y["H"] + y["Out"] - y["Q"]),
            fuelUsed=fuelUsed,
            energyErr=LHV * fuelUsed
            - y["jetWork"]
            - y["exhaust"]
            - y["genEnergy"]
            - y["rejected"],
        ),
    )
    return d


def integrate(y, dy, h):
    for k in integrated:
        y[k] = y[k] + h * dy[k]


def advance(y, c, u, alt, speed, bench, dt):
    air = atmosphere(c, 0 if bench else alt)
    v = 0 if bench else speed
    steps = max(1, ceil(dt / 0.05))
    h = dt / steps
    for j in range(steps):
        on = not bench and u["engine"] and y["fuel"] > 0
        target = sat(u["throttle"]) if on else 0
        dy, d = rates(y, c, u, air, v, bench, on, False)
        mid = restore(y)
        integrate(mid, dy, 0.5 * h)
        mid["spool"] = target + (y["spool"] - target) * exp(-h / 4)
        k2, e = rates(mid, c, u, air, v, bench, on, False)
        # Freeze a switching valve at its initial state for this tick only.
        # Otherwise a midpoint below a cutoff can strand the accepted state
        # just above it, reporting collection without consuming any air.
        if dy["sampleTime"] != k2["sampleTime"] or dy["chargeTime"] != k2["chargeTime"]:
            k2, e = dy, d
        # Split the last fueled step, reserving just the available heat.
        burn = e["fuelRate"]
        length = min(h, y["fuel"] / burn) if burn > 0 else h
        integrate(y, k2, length)
        y["fuel"] = max(0, y["fuel"] - burn * length) if length >= h else 0
        y["spool"] = target + (y["spool"] - target) * exp(-length / 2)
        if length < h:
            rest, off = rates(y, c, u, air, v, bench, False, False)
            integrate(y, rest, h - length)
            y["spool"] = y["spool"] * exp(-(h - length) / 2)
        y["peakT"] = max(y["peakT"], y["U"] / (cv * y["M"]))
    return read(y, c, u, alt, speed, bench)


kernel = [
    sat,
    initial,
    restore,
    atmosphere,
    station,
    engine,
    rates,
    read,
    integrate,
    advance,
]
