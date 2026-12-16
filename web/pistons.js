/* Closed-system missions. Work is positive for expansion. Slider settings preview
   candidate end states, not new irreversible increments on every input event. */
(() => {
  const R = 0.287,
    cv = 0.717;
  function band(y, goal, tol) {
    const ok = Math.abs(y - goal) <= tol + 1e-9;
    return { ok, direction: ok ? 0 : y < goal ? 1 : -1 };
  }
  // In the second case, 300 K at the lower stops fixes mR = 1/3 kJ/K.
  // On the spring P(V)=300+400(V−1.5), hence PV=400V²−300V.
  function stroke(T) {
    const product = T / 3;
    const V =
      product <= 300
        ? 1
        : product <= 450
          ? product / 300
          : Math.min(2, (300 + Math.sqrt(90000 + 1600 * product)) / 800);
    const P = product / V;
    const path = [[1, 100]];
    if (product > 300) path.push([1, 300]);
    if (product > 450) path.push([1.5, 300]);
    if (product > 1000) path.push([2, 500]);
    path.push([V, P]);
    const work = 300 * (V - 1) + 200 * Math.max(0, V - 1.5) ** 2;
    return { volume: V, pressure: P, path, temperature: T, fill: 0.15 + 0.7 * (V - 1), work };
  }
  // Final practice Q14 uses rounded saturated-water properties. For interpolation
  // use Borgnakke and Sonntag, Table B.1.3 at 300 and 600 kPa, respectively.
  const vf = 0.001048,
    vg = 1.375,
    initialV = 2 * vf + 3 * vg;
  const nominalWork = 0.5 * (300 + 600) * 0.2 * initialV;
  const finalT = 1000 + (100 * ((1.2 * initialV) / 5 - 0.97883)) / (1.05594 - 0.97883);

  globalThis.ExamCases.push(
    {
      id: 1,
      name: "Hangar Blackout",
      device: "piston",
      source: "Midterm 1 · Q1",
      page: "p. 1",
      topic: "Constant-pressure work",
      story:
        "The hangar door is stuck. Use the backup cylinder to lift it just high enough for the jet’s tail to clear.",
      givens:
        "Assume ideal air at 20 °C (293 K), V₁ = 10 L and R = 0.287 kJ/(kg·K). The lift is rated for 600 kPa absolute. The pressure you set stays constant throughout the 18 kJ stroke.",
      stages: [
        {
          title: "Charge the lift",
          goal: "Fill the 10 L cylinder to 600 ± 5 kPa, then seal it.",
          input: "Air charge",
          unit: "g",
          min: 35,
          max: 95,
          step: 0.05,
          start: 45,
          hold: 2,
          limit: 45,
          law: "P₁ = mRT₁ / V₁",
          target: "600 ± 5 kPa",
          hint: "Find m = P₁V₁/(RT₁). Divide liters by 1,000 to get m³, then convert your answer from kg to g.",
          explain:
            "At 600 kPa the required charge is about 71.35 g. The mass stays fixed after you seal the cylinder.",
          solve(x) {
            const pressure = ((x / 1000) * R * 293) / 0.01;
            return {
              ...band(pressure, 600, 5),
              pressure,
              volume: 0.01,
              temperature: 293,
              fill: 10 / 55,
              path: [[0.01, pressure]],
              value: pressure,
              label: "Charge pressure",
              digits: 2,
              unit: "kPa",
              sub: (x / 1000).toFixed(5) + " × 0.287 × 293 / 0.010",
              metrics: [
                ["Gas temperature", "293 K"],
                ["Locked volume", "10 L"],
              ],
            };
          },
        },
        {
          title: "Raise the door",
          goal: "Heat the trapped air until it does 18.0 ± 0.2 kJ of work on the door.",
          input: "Gas temperature",
          unit: "K",
          min: 293,
          max: 1500,
          step: 1,
          start: 293,
          hold: 2,
          limit: 40,
          law: "W = P₁(V₂ − V₁)",
          target: "18.0 ± 0.2 kJ",
          hint: "Use ΔV = W/P in m³. Add it to the original volume. At fixed pressure, T₂ = T₁V₂/V₁ in kelvin.",
          explain:
            "At 600 kPa the piston sweeps 30 L. The final volume is four times the initial volume, so the gas temperature quadruples to 1,172 K.",
          solve(x, h) {
            const pressure = h[0].pressure,
              volume = (0.01 * x) / 293,
              work = pressure * (volume - 0.01);
            return {
              ...band(work, 18, 0.2),
              pressure,
              volume,
              temperature: x,
              fill: volume / 0.055,
              path: [
                [0.01, pressure],
                [volume, pressure],
              ],
              value: work,
              label: "Door work",
              unit: "kJ",
              digits: 3,
              sub: pressure.toFixed(2) + " × (" + volume.toFixed(5) + " − 0.010)",
              metrics: [
                ["Volume", (1000 * volume).toFixed(2) + " L"],
                ["Load", pressure.toFixed(1) + " kPa"],
              ],
            };
          },
        },
      ],
    },
    {
      id: 2,
      name: "Runway Lift",
      device: "piston",
      source: "Additional Exam 1 · Q6",
      page: "p. 3",
      topic: "Stops and a linear spring",
      story:
        "A runway panel has sunk below the pavement. Raise it against the spring and lock it level before the jet returns.",
      givens:
        "The lower and upper stops are at 1 and 2 m³. Lift begins at 300 kPa. A spring engages at 1.5 m³ and reaches 500 kPa at the upper stop. Air starts at 100 kPa and 300 K. Treat it as an ideal gas with constant properties, an approximation at high temperatures. R = 0.287 and cᵥ = 0.717 kJ/(kg·K). Confirm each setting to latch the piston.",
      stages: [
        {
          title: "Engage the spring",
          goal: "Heat the gas until the piston reaches the spring at 1.50 ± 0.02 m³.",
          input: "Gas temperature",
          unit: "K",
          min: 300,
          max: 2100,
          step: 5,
          start: 300,
          hold: 2,
          limit: 45,
          law: "V = (mR)T / P",
          target: "1.50 ± 0.02 m³",
          hint: "Use mR = P₁V₁/T₁. Pressure rises first. At lift, P stays at 300 kPa until the spring engages.",
          explain:
            "The first vertical segment on the P–V graph contributes no work. Travel from 1 to 1.5 m³ at 300 kPa delivers 150 kJ.",
          solve(x) {
            const s = stroke(x);
            return {
              ...s,
              ...band(s.volume, 1.5, 0.02),
              label: "Chamber volume",
              value: s.volume,
              unit: "m³",
              digits: 3,
              sub: "(100 / 300) × " + x + " / " + s.pressure.toFixed(2),
              metrics: [
                ["Pressure", s.pressure.toFixed(1) + " kPa"],
                ["Work", s.work.toFixed(1) + " kJ"],
              ],
            };
          },
        },
        {
          title: "Level the panel",
          goal: "Set the cutoff for 198–200 kJ of work against the spring. Stay at or below 500 kPa.",
          input: "Cutoff pressure",
          unit: "kPa",
          min: 300,
          max: 580,
          step: 1,
          start: 300,
          hold: 2,
          limit: 45,
          law: "W = ½[300 + min(P, 500)]ΔV",
          target: "198–200 kJ · P ≤ 500 kPa",
          hint: "Pressure rises 200 kPa over 0.5 m³. Use ΔV = (P − 300)/400 up to 500 kPa. Multiply by the average pressure during travel.",
          explain:
            "The trapezoid adds 200 kJ to the first 150 kJ. Once the piston hits the stop, volume stays fixed and no further work is done.",
          solve(x) {
            const pEnd = Math.min(x, 500),
              dv = (pEnd - 300) / 400,
              volume = 1.5 + dv;
            const s = stroke(3 * x * volume),
              value = 0.5 * (300 + pEnd) * dv;
            return {
              ...s,
              ...(x > 500 ? { ok: false, direction: -1 } : band(value, 200, 2)),
              label: "Spring-stage work",
              value,
              unit: "kJ",
              digits: 2,
              sub: "0.5 × (300 + " + pEnd + ") × " + dv.toFixed(4),
              metrics: [
                ["Volume", volume.toFixed(4) + " m³"],
                x > 500 ? ["Overload", "Reduce pressure"] : ["Total work", s.work.toFixed(1) + " kJ"],
              ],
            };
          },
        },
        {
          title: "Lock the panel",
          goal: "The piston is at its stop. Add heat until the pressure reaches 700 ± 5 kPa.",
          input: "Heat added",
          unit: "kJ",
          min: 0,
          max: 1500,
          step: 5,
          start: 0,
          hold: 2,
          limit: 45,
          law: "P₃ = P₂ + QR/(Vcᵥ)",
          target: "700 ± 5 kPa",
          hint: "The latch holds 2 m³. Set Q = mcᵥΔT and use mRΔT = VΔP. Rearrange to Q = VΔP cᵥ/R.",
          explain:
            "The piston is on its upper stop. All heat goes into internal energy. Total work stays at 350 kJ through the 500 to 700 kPa rise.",
          solve(x) {
            const pressure = 500 + (x * R) / (2 * cv),
              s = stroke(6 * pressure);
            return {
              ...s,
              ...band(pressure, 700, 5),
              label: "Hold pressure",
              value: pressure,
              unit: "kPa",
              digits: 2,
              sub: "500 + " + x + " × 0.287 / (2 × 0.717)",
              metrics: [
                ["Total work", s.work.toFixed(1) + " kJ"],
                ["Volume", "2.00 m³"],
              ],
            };
          },
        },
      ],
    },
    {
      id: 3,
      name: "Steam Rescue",
      device: "piston",
      source: "Final · Q14 / Additional Exam 1 · Q5",
      page: "pp. 15–16 / p. 3",
      topic: "Quality and spring work",
      story:
        "The medics are stranded below deck. Set the steam pressure to bring their lift level with the flight deck.",
      givens:
        "5 kg of saturated water at 125 kPa, 2 kg liquid. At 106 °C use vf = 0.001048 and vg = 1.375 m³/kg. The piston stays fixed until 300 kPa. A linear spring raises pressure to 600 kPa over a 20% volume increase. Use Table B.1.3 to calibrate the sensor at lift.",
      stages: [
        {
          title: "Fill the chamber",
          goal: "Set the volume so 2.00 ± 0.01 kg of the 5 kg water charge stays liquid.",
          input: "Initial volume",
          unit: "m³",
          min: 3,
          max: 5,
          step: 0.005,
          start: 3.5,
          hold: 2,
          limit: 55,
          law: "mf = m(1 − x)",
          target: "2.00 ± 0.01 kg",
          hint: "Of the 5 kg charge, 3 kg is vapor. Add the liquid and vapor volumes using V = 2vf + 3vg.",
          explain:
            "The initial quality is 3/5 = 0.60. Vapor accounts for 60% of the mass and nearly all 4.127 m³ of the volume.",
          solve(x) {
            const quality = (x / 5 - vf) / (vg - vf),
              value = 5 * (1 - quality);
            const check = band(value, 2, 0.01);
            return {
              ...check,
              direction: check.ok ? 0 : -check.direction,
              pressure: 125,
              volume: x,
              path: [[x, 125]],
              temperature: 379.15,
              quality,
              fill: 0.2,
              label: "Liquid mass",
              value,
              unit: "kg",
              digits: 4,
              sub: "5 × (1 − " + quality.toFixed(5) + ")",
              metrics: [
                ["Quality", quality.toFixed(4)],
                ["Specific volume", (x / 5).toFixed(4) + " m³/kg"],
              ],
            };
          },
        },
        {
          title: "Calibrate the sensor",
          goal: "At 300 kPa, set the sensor temperature so the table value of v is within 0.003 m³/kg of V/m.",
          input: "Lift temperature",
          unit: "°C",
          min: 250,
          max: 300,
          step: 0.5,
          start: 250,
          hold: 2,
          limit: 55,
          law: "Δv = vtable − V / m",
          target: "0 ± 0.003 m³/kg",
          hint: "At 300 kPa, vg = 0.60582 m³/kg. Your v is larger. Interpolate between 0.79636 at 250 °C and 0.87529 at 300 °C.",
          explain:
            "At lift, v exceeds saturated vapor volume. No liquid remains. Quality is undefined for superheated steam. Fixed-volume heating does zero boundary work.",
          solve(x, h) {
            const volume = h[0].volume,
              v = 0.79636 + ((x - 250) / 50) * (0.87529 - 0.79636),
              value = v - volume / 5;
            return {
              ...band(value, 0, 0.003),
              pressure: 300,
              volume,
              fill: 0.2,
              path: [
                [volume, 125],
                [volume, 300],
              ],
              label: "Volume mismatch",
              value,
              unit: "m³/kg",
              digits: 5,
              sub: v.toFixed(5) + " − " + volume.toFixed(3) + " / 5",
              metrics: [
                ["Table v", v.toFixed(5) + " m³/kg"],
                ["Liquid left", "0 kg"],
              ],
            };
          },
        },
        {
          title: "Reach the deck",
          goal: "Set the steam pressure for 371.4 ± 3 kJ of lift work. Stop level with the deck.",
          input: "Steam pressure",
          unit: "kPa",
          min: 300,
          max: 650,
          step: 1,
          start: 300,
          hold: 2,
          limit: 50,
          law: "W = ½(P₂ + P₃)(V₃ − V₂)",
          target: "371.4 ± 3 kJ",
          hint: "Recover the spring slope from its design point. A rise from 300 to 600 kPa adds 20% of the starting volume. Multiply the volume change by average pressure.",
          explain:
            "The nominal 20% stroke yields " +
            nominalWork.toFixed(1) +
            " kJ. At 600 kPa, v ≈ 0.9905 m³/kg. Table B.1.3 gives about " +
            Math.round(finalT) +
            " °C by interpolation.",
          solve(x, h) {
            const V = h[0].volume,
              volume = V * (1 + (0.2 * (x - 300)) / 300),
              value = 0.5 * (300 + x) * (volume - V);
            return {
              ...band(value, 371.4, 3),
              pressure: x,
              volume,
              fill: 0.2 + (0.6 * (x - 300)) / 300,
              path: [
                [V, 125],
                [V, 300],
                [volume, x],
              ],
              label: "Lift work",
              value,
              unit: "kJ",
              digits: 2,
              sub: "0.5 × (300 + " + x + ") × " + (volume - V).toFixed(5),
              metrics: [
                ["Expansion", ((volume / V - 1) * 100).toFixed(2) + "%"],
                ["Final volume", volume.toFixed(4) + " m³"],
              ],
            };
          },
        },
      ],
    },
  );
})();
