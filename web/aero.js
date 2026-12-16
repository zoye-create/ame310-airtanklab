/* Research aircraft auxiliary systems. V is stream velocity, v is specific volume.
   Temperatures are absolute. Pressures are kPa, energies kJ, rates kW.
   All three problems use steady states. The slider varies a test setting
   or a trial instrument reading, not the aircraft's own speed. */
(() => {
  "use strict";
  const R = 0.287;
  const cp = 1.004;
  const n = (v, digits = 2) => v.toFixed(digits);
  const continuous = (p, a, v, T) => (p * a * v) / (R * T);
  const air = " Use ideal air, R = 0.287 and cₚ = 1.004 kJ/(kg·K). Ignore elevation change.";
  const m11 = continuous(55, 0.18, 240, 255);
  const slope = (m11 * R) / (80 * 0.324);
  // From continuity V₂ = slope × T₂. The positive root of the energy
  // equation is written without subtracting nearly equal numbers.
  function ramTemperature(q) {
    const total = cp * 255 + q + 240 ** 2 / 2000;
    return (2 * total) / (cp + Math.sqrt(cp ** 2 + (4 * slope ** 2 * total) / 2000));
  }
  function band(error, tolerance, fill) {
    const ok = Math.abs(error) <= tolerance + 1e-10;
    return { ok, direction: ok ? 0 : error > 0 ? -1 : 1, fill: Math.max(0, Math.min(1, fill)) };
  }

  globalThis.ExamCases.push(
    {
      id: 10,
      name: "Intake Surge",
      source: "Midterm 2 · Q6",
      page: "pp. 3–4",
      topic: "Diffuser and compressor",
      device: "diffuser",
      story:
        "The compressor lost power. Restore the intake flow and hit 650 K at the outlet to get full boost.",
      givens:
        "Steady flow. Inlet 40 kPa, 250 K, 250 m/s, 0.08 m². Insulated diffuser outlet 40 m/s, 0.40 m². No interstage pressure loss. Compressor discharge 600 kPa, 650 K, 40 m/s. Heat loss 40 kW. Motor efficiency 95%." +
        air,
      stages: [
        {
          title: "Set the intake flow",
          goal: "Adjust mass flow until the intake speed reads 250 ± 0.5 m/s.",
          input: "Mass flow",
          unit: "kg/s",
          min: 8,
          max: 14,
          step: 0.01,
          start: 9.2,
          hold: 2,
          limit: 45,
          law: "V₁ = ṁRT₁ / (P₁A₁)",
          hint: "Solve ṁ = P₁A₁V₁/(RT₁) using 40 kPa and 0.08 m². Keep T in kelvin.",
          explain:
            "Continuity gives ṁ = AV/v. For ideal air the specific volume is v = RT/P. This same flow must pass through the compressor.",
          target: "250 ± 0.5 m/s",
          solve(x) {
            const speed = (x * R * 250) / (40 * 0.08);
            return {
              ...band(speed - 250, 0.5, (x - 8) / 6),
              speed,
              outSpeed: 40,
              flow: x,
              temperature: 250,
              pressure: 40,
              value: speed,
              unit: "m/s",
              digits: 2,
              label: "Inlet speed",
              sub: n(x) + " × 0.287 × 250 / (40 × 0.08)",
              metrics: [
                ["Inlet v₁", n((R * 250) / 40, 4) + " m³/kg"],
                ["Inlet area", "0.08 m²"],
              ],
            };
          },
        },
        {
          title: "Calibrate the diffuser",
          goal: "Set the outlet temperature so the insulated diffuser’s heat transfer is within 0.10 kJ/kg of zero.",
          input: "Outlet T₂",
          unit: "K",
          min: 255,
          max: 305,
          step: 0.1,
          start: 298,
          hold: 2,
          limit: 55,
          law: "q = cₚ(T₂ − T₁) + (V₂² − V₁²)/2000",
          hint: "Set q = 0. Add (V₁² − 40²)/(2000cₚ) to 250 K. The 2000 includes the conversion from J to kJ.",
          explain:
            "The insulated diffuser slows the flow, raising enthalpy. The outlet pressure follows from P₂ = ṁRT₂/(A₂V₂).",
          target: "0 ± 0.10 kJ/kg",
          solve(x, h) {
            const { flow, speed } = h[0];
            const q = cp * (x - 250) + (40 ** 2 - speed ** 2) / 2000;
            const pressure = (flow * R * x) / (0.4 * 40);
            return {
              ...band(q, 0.1, (x - 255) / 50),
              flow,
              speed,
              outSpeed: 40,
              pressure,
              temperature: x,
              value: q,
              unit: "kJ/kg",
              digits: 3,
              label: "Implied heat",
              sub: "1.004(" + n(x, 1) + " − 250) + (40² − " + n(speed) + "²)/2000",
              metrics: [
                ["Outlet P₂", n(pressure) + " kPa"],
                ["Outlet V₂", "40 m/s"],
              ],
            };
          },
        },
        {
          title: "Power the compressor",
          goal: "Adjust motor power for a 650 ± 2 K discharge. Either side of that range costs boost.",
          input: "Motor input",
          unit: "kW",
          min: 3400,
          max: 5000,
          step: 5,
          start: 3650,
          hold: 3,
          limit: 50,
          law: "T₃ = T₂ + (ηẆₑ − Q̇loss)/(ṁcₚ)",
          hint: "Compute shaft power as ṁcₚ(650 − T₂) + 40 kW. Divide by 0.95 for the larger electrical input.",
          explain:
            "Equal compressor inlet and outlet speeds cancel the kinetic terms. Heat loss raises the required shaft power. The exit area is ṁRT₃/(P₃V₃).",
          target: "650 ± 2 K",
          solve(x, h) {
            const { flow, speed, temperature: t } = h[1];
            const shaft = 0.95 * x;
            const temperature = t + (shaft - 40) / (flow * cp);
            const area = (flow * R * temperature) / (600 * 40);
            return {
              ...band(temperature - 650, 2, (x - 3400) / 1600),
              flow,
              speed,
              outSpeed: 40,
              temperature,
              diffuserT: t,
              pressure: 600,
              area,
              shaft,
              power: x,
              value: temperature,
              unit: "K",
              digits: 2,
              label: "Discharge T₃",
              sub: n(t, 1) + " + (0.95 × " + x + " − 40)/(" + n(flow) + " × 1.004)",
              metrics: [
                ["Shaft input", n(shaft, 1) + " kW"],
                ["Exit area", n(area, 5) + " m²"],
              ],
            };
          },
        },
      ],
    },
    {
      id: 11,
      name: "Thin Air",
      source: "Midterm 2 · Q11",
      page: "p. 5",
      topic: "Heated ram diffuser",
      device: "diffuser",
      story:
        "Ice knocked out the intake probe. Heat the air and recalibrate the probe to restore boost and steering.",
      givens:
        "Steady intake at 55 kPa, 255 K and 240 m/s through 0.18 m². Outlet 80 kPa and 1.8 times the inlet area. Heat input 5 kJ/kg. No shaft work." +
        air,
      stages: [
        {
          title: "Clear the ice",
          goal: "Set the heater to add 5.00 ± 0.03 kJ per kilogram of incoming air.",
          input: "Heater power",
          unit: "kW",
          min: 60,
          max: 220,
          step: 0.5,
          start: 90,
          hold: 2,
          limit: 45,
          law: "q = Q̇ / ṁ",
          hint: "First find ṁ = P₁A₁V₁/(RT₁). Multiply by the required heat per kilogram to size the heater in kW.",
          explain:
            "To find the heat each kilogram receives, divide heater power in kW by airflow in kg/s.",
          target: "5.00 ± 0.03 kJ/kg",
          solve(x) {
            const q = x / m11;
            const temperature = ramTemperature(q);
            return {
              ...band(q - 5, 0.03, (x - 60) / 160),
              speed: 240,
              outSpeed: slope * temperature,
              flow: m11,
              temperature,
              pressure: 80,
              power: x,
              q,
              gap: 0,
              value: q,
              unit: "kJ/kg",
              digits: 3,
              label: "Specific heat input",
              sub: n(x, 1) + " / " + n(m11, 4),
              metrics: [
                ["Air flow", n(m11, 3) + " kg/s"],
                ["Outlet area", "0.324 m²"],
              ],
            };
          },
        },
        {
          title: "Restore the speed reading",
          goal: "Adjust the probe speed until the two outlet temperature estimates agree within 0.30 K.",
          input: "Probe speed V₂",
          unit: "m/s",
          min: 85,
          max: 120,
          step: 0.1,
          start: 114,
          hold: 3,
          limit: 65,
          law: "ΔT = T₂ (continuity) − T₂ (energy)",
          hint: "Continuity gives T₂ = P₂A₂V₂/(ṁR). Energy gives T₂ = T₁ + [q + (V₁² − V₂²)/2000]/cₚ. A negative gap means the probe speed is too low.",
          explain:
            "Continuity and the first law share one exit state. The wider outlet slows the air. The lost kinetic energy and added heat both increase enthalpy.",
          target: "ΔT within ±0.30 K",
          solve(x, h) {
            const { flow, power, q } = h[0];
            const massT = x / slope;
            const temperature = 255 + (q + (240 ** 2 - x ** 2) / 2000) / cp;
            const gap = massT - temperature;
            return {
              ...band(gap, 0.3, (x - 85) / 35),
              speed: 240,
              outSpeed: x,
              pressure: 80,
              temperature,
              flow,
              power,
              massT,
              gap,
              q,
              value: gap,
              unit: "K",
              digits: 3,
              label: "Temperature mismatch",
              sub: n(massT, 4) + " − " + n(temperature, 4),
              metrics: [
                ["Continuity T₂", n(massT) + " K"],
                ["Energy T₂", n(temperature) + " K"],
              ],
            };
          },
        },
      ],
    },
    {
      id: 12,
      name: "Frost Line",
      source: "Final · Q12",
      page: "pp. 14–15",
      topic: "Adiabatic nozzle",
      device: "nozzle",
      story:
        "The jet is short on thrust. Use the nozzle’s temperature drop to find the exhaust speed and size the port for 0.5 kg/s.",
      givens:
        "Ideal gas. Inlet 1200 kPa, 345 K, 1.186 m³/kg. Outlet 120 kPa, 183 K, 6.289 m³/kg. cᵥ = 10 kJ/(kg·K). Steady, adiabatic, negligible inlet speed and elevation change, no shaft work. The test port starts at 10 cm². Size the replacement for 0.50 kg/s. Assume pressure-matched discharge and negligible feed speed relative to the aircraft.",
      stages: [
        {
          title: "Set gas heat capacity",
          goal: "Set cₚ so the calculated inlet volume per kilogram matches 1.186 ± 0.002 m³/kg.",
          input: "Gas cₚ",
          unit: "kJ/(kg·K)",
          min: 11,
          max: 16,
          step: 0.005,
          start: 12.5,
          hold: 2,
          limit: 50,
          law: "v₁ = (cₚ − cᵥ)T₁ / P₁",
          hint: "Find R = P₁v₁/T₁ from the gas inlet readings. Add it to cᵥ = 10 kJ/(kg·K) to get cₚ.",
          explain:
            "The outlet data are rounded. Keep the gas constant you calculated from the inlet for the next step.",
          target: "1.186 ± 0.002 m³/kg",
          solve(x) {
            const gasR = x - 10;
            const volume = (gasR * 345) / 1200;
            const outSpeed = Math.sqrt(2000 * x * (345 - 183));
            const flow = (0.001 * outSpeed * 120) / (gasR * 183);
            return {
              ...band(volume - 1.186, 0.002, (x - 11) / 5),
              speed: 0,
              outSpeed,
              flow,
              thrust: flow * outSpeed,
              temperature: 345,
              pressure: 1200,
              cp: x,
              value: volume,
              unit: "m³/kg",
              digits: 4,
              label: "Inlet v₁",
              sub: "(" + n(x, 3) + " − 10) × 345 / 1200",
              metrics: [
                ["Gas R", n(gasR, 3) + " kJ/(kg·K)"],
                ["Inlet P₁", "1200 kPa"],
              ],
            };
          },
        },
        {
          title: "Set exhaust speed",
          goal: "Adjust the exhaust speed until the outlet temperature reaches 183 ± 0.5 K.",
          input: "Gas exit V₂",
          unit: "m/s",
          min: 1400,
          max: 2400,
          step: 1,
          start: 1650,
          hold: 3,
          limit: 55,
          law: "T₂ = T₁ − V₂²/(2000cₚ)",
          hint: "Rearrange to V₂ = √[2000cₚ(T₁ − T₂)]. Convert kJ/kg to J/kg before taking the square root.",
          explain:
            "The nozzle converts the gas enthalpy drop into kinetic energy. V₂ is gas speed relative to the aircraft.",
          target: "183 ± 0.5 K",
          solve(x, h) {
            const c = h[0].cp;
            const temperature = 345 - x ** 2 / (2000 * c);
            const flow = (0.001 * x * 120) / ((c - 10) * temperature);
            return {
              ...band(183 - temperature, 0.5, (x - 1400) / 1000),
              speed: 0,
              outSpeed: x,
              flow,
              thrust: flow * x,
              temperature,
              pressure: 120,
              cp: c,
              value: temperature,
              unit: "K",
              digits: 2,
              label: "Exit T₂",
              sub: "345 − " + n(x, 0) + "² / (2000 × " + n(c, 3) + ")",
              metrics: [
                ["Kinetic gain", n(x ** 2 / 2000, 1) + " kJ/kg"],
                ["Outlet P₂", "120 kPa"],
              ],
            };
          },
        },
        {
          title: "Size the nozzle",
          goal: "Set the port area to pass 0.500 ± 0.005 kg/s. A larger opening can overload the supply.",
          input: "Port area",
          unit: "cm²",
          min: 5,
          max: 25,
          step: 0.1,
          start: 22,
          hold: 2,
          limit: 40,
          law: "ṁ = A₂V₂ / v₂",
          hint: "Use A₂ = ṁv₂/V₂ with v₂ = 6.289 m³/kg. Multiply m² by 10,000 to obtain cm².",
          explain:
            "At matched pressure, the exhaust produces thrust ṁV₂. Uppercase V is speed. Lowercase v is volume per kilogram.",
          target: "0.500 ± 0.005 kg/s",
          solve(x, h) {
            const { outSpeed, temperature, pressure } = h[1];
            const flow = ((x / 10000) * outSpeed) / 6.289;
            return {
              ...band(flow - 0.5, 0.005, (x - 5) / 20),
              speed: 0,
              outSpeed,
              flow,
              temperature,
              pressure,
              thrust: flow * outSpeed,
              value: flow,
              unit: "kg/s",
              digits: 4,
              label: "Nozzle flow",
              sub: n(x, 1) + " × 10⁻⁴ × " + n(outSpeed, 0) + " / 6.289",
              metrics: [
                ["Gas V₂", n(outSpeed, 0) + " m/s"],
                ["Thrust", n(flow * outSpeed, 0) + " N"],
              ],
            };
          },
        },
      ],
    },
  );
})();
