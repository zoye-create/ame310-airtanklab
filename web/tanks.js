/* Final review, questions 9, 11 and 15.
   kPa · m³ = kJ. State variables are in kg, kPa absolute and K.
   Each slider previews an end state. Hold times are player time only. */
(() => {
  "use strict";
  const R = 0.287,
    cp = 1.004,
    cv = cp - R;
  const f = (v, n = 2) => v.toFixed(n);
  function track(value, center, tolerance, slope = 1) {
    const ok = Math.abs(value - center) <= tolerance + 1e-9;
    return { value, ok, direction: ok ? 0 : slope * Math.sign(center - value) };
  }
  function state(mass, temperature, pressure, capacity, extra) {
    return {
      mass,
      temperature,
      pressure,
      fill: Math.min(1, mass / capacity),
      admitted: 0,
      heat: 0,
      heater: 0,
      inlet: false,
      ...extra,
    };
  }

  const reserveMass = (1000 * 0.2) / (R * 400);
  const reserve = {
    id: 7,
    name: "Storm Shelter",
    source: "Final · Q9",
    page: "pp. 11–12",
    device: "tank",
    topic: "Rigid tank filling and cooling",
    story:
      "A storm is coming. Fill the hangar door’s air tank and check that it can still seal the door after it cools.",
    givens:
      "Ideal air, R = 0.287 kJ/(kg·K). A rigid 0.20 m³ tank starts at 1 MPa and 400 K. The hot fill ends at 10 MPa and 700 K. The sealed tank cools to 300 K. Use absolute pressure. The door lock checks pressure after cooling. Estimate heat loss with cᵥ = 0.717 kJ/(kg·K).",
    stages: [
      {
        title: "Charge the reserve",
        goal: "Add air until the tank reaches 10.00 ± 0.05 MPa at 700 K.",
        input: "Air admitted",
        unit: "kg",
        min: 0,
        max: 10,
        step: 0.001,
        start: 2,
        hold: 2,
        limit: 55,
        law: "P₂ = (m₁ + mᵢ)RT₂ / V",
        target: "10.00 ± 0.05 MPa",
        hint: "Use m = PV/(RT) at both states. Convert MPa to kPa first. The valve adds only the difference m₂ − m₁.",
        explain:
          "The tank holds 9.955 kg when hot. It started with 1.742 kg, so the valve only needs to admit another 8.213 kg.",
        solve(x) {
          const mass = reserveMass + x,
            pressure = (mass * R * 700) / 0.2;
          return {
            ...state(mass, 700, pressure, 12, { admitted: x, inlet: true }),
            ...track(pressure / 1000, 10, 0.05),
            label: "Hot pressure",
            unit: "MPa",
            digits: 3,
            sub: "(" + f(reserveMass, 5) + " + " + f(x, 3) + ") × 0.287 × 700 / 0.2 / 1000",
            metrics: [
              ["Initial mass", f(reserveMass, 3) + " kg"],
              ["Total mass", f(mass, 3) + " kg"],
            ],
          };
        },
      },
      {
        title: "Check the door lock",
          goal: "Close the valve. Cool the tank until the lock reads 4.29 ± 0.03 MPa.",
        input: "Chamber temperature",
        unit: "K",
        min: 250,
        max: 700,
        step: 1,
        start: 700,
        hold: 2,
        limit: 50,
        law: "P₃ = P₂ T₃ / T₂",
        target: "4.29 ± 0.03 MPa",
        hint: "After shutoff m and V stay fixed. Solve T₃ = T₂(P₃/P₂) using absolute pressures in the same units. Cooler air reduces pressure even if the tank is airtight.",
        explain:
          "At 300 K the reference reserve delivers 4.286 MPa to the lock. On a P–v plot, v = V/m fell during the fill and stayed fixed during cooling.",
        solve(x, [hot]) {
          const pressure = (hot.pressure * x) / hot.temperature;
          return {
            ...state(hot.mass, x, pressure, 12, {
              admitted: hot.admitted,
              heat: hot.mass * cv * (x - hot.temperature),
            }),
            ...track(pressure / 1000, 4.29, 0.03),
            label: "Cold pressure",
            unit: "MPa",
            digits: 3,
            sub: f(hot.pressure / 1000, 5) + " × " + x + " / 700",
            metrics: [
              ["Sealed mass", f(hot.mass, 3) + " kg"],
              ["Specific volume", f(0.2 / hot.mass, 5) + " m³/kg"],
            ],
          };
        },
      },
    ],
  };

  // Q11 uses the first solution on p. 14 and its A.8 reference states on p. 13.
  // The printed second result does not satisfy this same property model.
  const Ro = 0.2598,
    mo = (100 * 0.8) / (Ro * 293.15),
    u1 = 190.708;
  const oxygen = {
    id: 8,
    name: "Cabin Backup",
    source: "Final · Q11",
    page: "pp. 13–14",
    device: "tank",
    topic: "Insulated oxygen tank",
    story:
      "The backup oxygen tank has a broken sensor. Use the inlet reading to recover the shutoff temperature.",
    givens:
      "Rigid 0.80 m³ tank, O₂ at 100 kPa and 293.15 K. The line is at 1 MPa and 50°C. Q = W = 0. Neglect kinetic and potential energy. R = 0.2598 kJ/(kg·K). Table A.8 gives h = 273.15 and 319.31 kJ/kg at 300 and 350 K. Use u₁ = 190.708 kJ/kg and interpolate with u₂ ≈ 0.662T₂ − 3.3676 kJ/kg.",
    stages: [
      {
        title: "Calibrate the inlet",
        goal: "Set the inlet enthalpy to match the supply temperature of 50.0 ± 0.4°C.",
        input: "Inlet enthalpy",
        unit: "kJ/kg",
        min: 274,
        max: 318,
        step: 0.02,
        start: 283,
        hold: 2,
        limit: 60,
        law: "Tᵢ = 26.85 + 50(hᵢ − 273.15)/46.16",
        target: "50.0 ± 0.4 °C",
        hint: "Convert 50°C to kelvin. Interpolate between the two Table A.8 enthalpies. Use the supply temperature for hᵢ and convert your table result back to °C.",
        explain:
          "Incoming oxygen carries enthalpy because it crosses the boundary. The oxygen already inside the tank stores internal energy.",
        solve(x) {
          const line = 300 + (50 * (x - 273.15)) / (319.31 - 273.15);
          return {
            ...state(mo, 293.15, 100, 10, { enthalpy: x, lineTemperature: line }),
            ...track(line - 273.15, 50, 0.4),
            label: "Supply temperature",
            unit: "°C",
            digits: 2,
            sub: "26.85 + 50(" + f(x) + " − 273.15)/46.16",
            metrics: [
              ["Line", f(line, 2) + " K"],
              ["Initial mass", f(mo, 4) + " kg"],
            ],
          };
        },
      },
      {
        title: "Set the cutoff",
          goal: "Set the shutoff temperature at 1 MPa. Keep the energy gap within ±12 kJ.",
        input: "Shutoff temperature",
        unit: "K",
        min: 320,
        max: 490,
        step: 0.1,
        start: 350,
        hold: 2,
        limit: 70,
        law: "Gap = m₂u₂ − m₁u₁ − (m₂ − m₁)hᵢ",
        target: "0 ± 12 kJ",
        hint: "For each trial T₂, find m₂ = 1000V/(RT₂). Compare the change in stored energy with inlet mass times hᵢ. A negative gap means your temperature is too low.",
        explain:
          "At the reference setting, oxygen enters at 323 K but reaches about 427 K in the tank. The incoming gas carries both internal energy and flow work.",
        solve(x, [line]) {
          const mass = (1000 * 0.8) / (Ro * x),
            added = mass - mo;
          const finalU = mass * (0.662 * x - 3.3676),
            initialU = mo * u1,
            inflow = added * line.enthalpy;
          return {
            ...state(mass, x, 1000, 10, {
              admitted: added, inlet: true, enthalpy: line.enthalpy,
              lineTemperature: line.lineTemperature, inletEnergy: inflow, deltaU: finalU - initialU,
            }),
            ...track(finalU - initialU - inflow, 0, 12),
            label: "Energy gap",
            unit: "kJ",
            digits: 2,
            sub: f(finalU) + " − " + f(initialU) + " − " + f(inflow),
            metrics: [
              ["Stored gain", f(finalU - initialU, 1) + " kJ"],
              ["Inlet energy", f(inflow, 1) + " kJ"],
            ],
          };
        },
      },
    ],
  };

  const startMass = 100 / (R * 300);
  const inletH = (a) => cp * (300 * a + 20 * a * a);
  const heated = {
    id: 9,
    name: "Last Launch",
    source: "Final · Q15",
    page: "pp. 17–19",
    device: "tank",
    topic: "Tank filling with a heater",
    story:
      "One wind tunnel run remains before takeoff. Charge the air tank, then cool it to 350 K to release the test pulse.",
    givens:
      "Rigid 1.00 m³ tank at 100 kPa and 300 K. Air only enters. R = 0.287, cₚ = 1.004 and cᵥ = 0.717 kJ/(kg·K). Tᵢ(a) = 300 + 40a K for a kg added. Lose 40 kJ during filling. Target 600 kPa and 550 K at shutoff. Switch off the resistor and cool to 350 K. Neglect kinetic and potential energy.",
    stages: [
      {
        title: "Fill the tank",
        goal: "Set the added air mass for a pressure of 600 ± 2 kPa at 550 K.",
        input: "Air admitted",
        unit: "kg",
        min: 0,
        max: 4,
        step: 0.01,
        start: 1.1,
        hold: 2,
        limit: 55,
        law: "P₂ = (m₁ + a)RT₂ / V",
        target: "600 ± 2 kPa",
        hint: "Use a = P₂V/(RT₂) − P₁V/(RT₁). Only new air counts toward the inlet heating profile.",
        explain:
          "The inlet temperature depends on the mass added through the valve. Leave the initial tank mass out of the heating calculation.",
        solve(x) {
          const mass = startMass + x,
            pressure = mass * R * 550;
          return {
            ...state(mass, 550, pressure, 5.2, { admitted: x, inlet: true, inletEnergy: inletH(x) }),
            ...track(pressure, 600, 2),
            label: "Planned pressure",
            unit: "kPa",
            digits: 2,
            sub: "(" + f(startMass, 5) + " + " + f(x) + ") × 0.287 × 550 / 1",
            metrics: [
              ["Total mass", f(mass, 4) + " kg"],
              ["Inlet at shutoff", f(300 + 40 * x, 1) + " K"],
            ],
          };
        },
      },
      {
        title: "Set heater energy",
        goal: "Set the electrical input to reach 550 ± 1 K at shutoff. The tank loses 40 kJ during filling.",
        input: "Electrical input",
        unit: "kJ",
        min: 0,
        max: 550,
        step: 0.5,
        start: 0,
        hold: 2,
        limit: 75,
        law: "T₂ = (U₁ + Hᵢ + E − 40)/(m₂cᵥ)",
        target: "550 ± 1 K",
        hint: "Integrate the stream energy. Hᵢ = ∫ cₚ(300 + 40a) da = cₚ(300a + 20a²) from zero to the mass added. Solve E = cᵥ(m₂T₂ − m₁T₁) + 40 − Hᵢ.",
        explain:
          "The incoming stream carries enthalpy, while the tank stores internal energy. Using the last inlet temperature for the whole fill would overestimate the energy entering with air.",
        solve(x, [plan]) {
          const H = inletH(plan.admitted),
            U = startMass * cv * 300,
            C = plan.mass * cv;
          const temperature = (U + H + x - 40) / C,
            pressure = plan.mass * R * temperature;
          return {
            ...state(plan.mass, temperature, pressure, 5.2, {
              admitted: plan.admitted,
              heat: -40,
              heater: x,
              inlet: true,
              inletEnergy: H,
              deltaU: plan.mass * cv * temperature - U,
            }),
            ...track(temperature, 550, 1),
            label: "Shutoff temperature",
            unit: "K",
            digits: 2,
            sub: "(" + f(U) + " + " + f(H) + " + " + f(x, 1) + " − 40)/" + f(C, 5),
            metrics: [
              ["Inlet energy", f(H, 2) + " kJ"],
              ["Pressure", f(pressure, 2) + " kPa"],
            ],
          };
        },
      },
      {
        title: "Cool the sealed tank",
          goal: "Cut power and set a negative heat transfer to bring the tank to 350 ± 1 K.",
        input: "Heat to tank",
        unit: "kJ",
        min: -700,
        max: 0,
        step: 1,
        start: 0,
        hold: 2,
        limit: 60,
        law: "T₃ = T₂ + Q₂₃/(m₂cᵥ)",
        target: "350 ± 1 K",
        hint: "After the valve closes, Q₂₃ = m₂cᵥ(T₃ − T₂). Cooling makes Q₂₃ negative. Use P₃ = P₂T₃/T₂ to check the pressure.",
        explain:
          "With the valve closed and the resistor off, heat alone changes internal energy. The reference tank has about 382 kPa left to drive the test pulse.",
        solve(x, [, hot]) {
          const C = hot.mass * cv,
            temperature = hot.temperature + x / C;
          const pressure = (hot.pressure * temperature) / hot.temperature;
          return {
            ...state(hot.mass, temperature, pressure, 5.2, { admitted: hot.admitted, heat: x, deltaU: x }),
            ...track(temperature, 350, 1),
            label: "Final temperature",
            unit: "K",
            digits: 2,
            sub: f(hot.temperature, 3) + " + (" + x + ")/" + f(C, 5),
            metrics: [
              ["Final pressure", f(pressure, 2) + " kPa"],
              ["Sealed mass", f(hot.mass, 4) + " kg"],
            ],
          };
        },
      },
    ],
  };
  globalThis.ExamCases.push(reserve, oxygen, heated);
})();
