/* Meridian utilities. Each control selects a steady operating point or
   instrument prediction. Gameplay bands and failures are outside the balances.
   Pressures absolute. Enthalpy in kJ/kg, v in m³/kg, power in kW unless labeled. */
(() => {
  "use strict";
  const f = (n, d = 2) => n.toFixed(d);
  const bounded = (n) => Math.max(0, Math.min(1, n));
  function band(value, low, high, sense = 1) {
    const direction = value < low - 1e-9 ? sense : value > high + 1e-9 ? -sense : 0;
    return { value, ok: direction === 0, direction };
  }

  // Final sample 1, pp. 1–2. Equal steam and condensate mass rates.
  const xs = 0.95,
    hfg20 = 2358.33,
    cp = 4.18;
  function cooler(flow, water) {
    const heat = flow * xs * hfg20;
    return {
      pressure: 20,
      quality: xs,
      flow,
      water,
      rise: heat / (water * cp),
      heat,
      fill: bounded(water / 400),
    };
  }
  const condenser = {
    id: 4,
    name: "River Watch",
    source: "Final · Q1",
    page: "pp. 1–2",
    device: "condenser",
    topic: "Condenser heat balance",
    story:
      "The generator is running again. Condense its exhaust without warming the river by more than 10 K.",
    givens:
      "20,000 kg/h at 20 kPa, x = 0.95. Saturated liquid exits. h = hf + xhfg with hf = 251.38 and hfg = 2358.33 kJ/kg. Water cₚ = 4.18 kJ/(kg·K). Steady, insulated exchanger. Ignore work and kinetic and potential changes. River rise ≤ 10 K. A pump failure will cut the cooling flow by 30%.",
    stages: [
      {
        title: "Open the steam valve",
        goal: "Set the valve for 20,000 kg/h of exhaust. The condenser must remove 12.42–12.47 MW.",
        input: "Steam admitted",
        unit: "kg/s",
        min: 2,
        max: 7,
        step: 0.01,
        start: 3,
        hold: 2,
        limit: 46,
        law: "Q̇ = ṁₛ (hᵢ − hₒ) = ṁₛ x hfg",
        target: "12.42–12.47 MW",
        hint: "Divide kg/h by 3600 to set the steam valve. The vapor fraction alone releases latent heat. Divide kW by 1000 for MW.",
        explain:
          "The two streams stay separate. At the same saturation pressure the liquid portion already has the outlet enthalpy, so hᵢ − hₒ = xhfg.",
        solve(flow) {
          const a = cooler(flow, 400);
          return {
            ...a,
            ...band(a.heat / 1000, 12.42, 12.47),
            fill: flow / 7,
            sub: f(flow) + " × 0.95 × 2358.33 / 1000",
            unit: "MW",
            label: "Heat to river",
            digits: 3,
            metrics: [
              ["Exhaust", f(flow * 3600, 0) + " kg/h"],
              ["River rise", f(a.rise) + " K"],
            ],
          };
        },
      },
      {
        title: "Set the cooling flow",
        goal: "Reduce the water flow until the river warms by 9.85–10.00 K. Stay within the 10 K limit.",
        input: "River water",
        unit: "kg/s",
        min: 150,
        max: 400,
        step: 0.5,
        start: 400,
        hold: 3,
        limit: 45,
        law: "ΔT = Q̇ / (ṁw cₚ)",
        target: "9.85–10.00 K",
        hint: "Minimum flow = heat load in kW divided by (4.18 × 10). Round flow up so you stay under the limit.",
        explain:
          "Increasing water flow reduces the temperature rise. At the exact 20,000 kg/h rating the minimum is 297.77 kg/s. Your valve setting may shift it slightly.",
        solve(water, h) {
          const a = cooler(h[0].flow, water);
          return {
            ...a,
            ...band(a.rise, 9.85, 10, -1),
            sub: f(a.heat, 1) + " / (" + f(water, 1) + " × 4.18)",
            unit: "K",
            label: "River rise",
            digits: 3,
            metrics: [
              ["Condenser", f(a.heat / 1000, 3) + " MW"],
              ["Water saved", f(400 - water, 1) + " kg/s"],
            ],
          };
        },
      },
      {
        title: "Divert the exhaust",
        goal: "A pump failed. With 30% less water, divert steam to keep the river rise at 9.70–10.00 K.",
        input: "Steam diverted",
        unit: "%",
        min: 0,
        max: 60,
        step: 1,
        start: 0,
        hold: 3,
        limit: 32,
        law: "ΔT = ṁₛ x hfg / (ṁw cₚ)",
        target: "9.70–10.00 K",
        hint: "You lost 30% of the cooling flow. At fixed quality and temperature rise, the steam and water rates must fall in the same proportion.",
        explain:
          "Each kilogram of exhaust releases the same amount of heat. Diverting 30% of the steam compensates for the 30% drop in cooling flow.",
        solve(divert, h) {
          const a = cooler(h[0].flow * (1 - divert / 100), h[1].water * 0.7);
          return {
            ...a,
            ...band(a.rise, 9.7, 10, -1),
            sub: f(a.flow, 4) + " × 0.95 × 2358.33 / (" + f(a.water) + " × 4.18)",
            unit: "K",
            label: "River rise",
            digits: 3,
            metrics: [
              ["Steam left", f(a.flow, 3) + " kg/s"],
              ["River water", f(a.water) + " kg/s"],
            ],
          };
        },
      },
    ],
  };

  // Midterm 2 sample 13. Borgnakke & Sonntag B.1.2 and B.1.3 at 3000 kPa.
  const hf = 1008.41,
    hfg = 1795.73;
  function blend(t, water) {
    const hin = 2855.75 + ((t - 250) * (2993.48 - 2855.75)) / 50;
    const hout = (5 * hin + water * hf + 10) / (5 + water);
    return {
      flow: 5,
      water,
      fan: 10,
      temperature: t + 273.15,
      pressure: 3000,
      hin,
      hout,
      quality: (hout - hf) / hfg,
      fill: bounded(water / 4),
    };
  }
  const mixer = {
    id: 5,
    name: "Ice Line",
    source: "Midterm 2 · Q13",
    page: "p. 6",
    device: "mixer",
    topic: "Mixing chamber with shaft input",
    story:
      "Ice is spreading across the runway. Feed the heating loop a mixture that’s 80% steam by mass.",
    givens:
      "3 MPa. Steam at 280°C, 5 kg/s. Second inlet saturated liquid. Fan work in 10 kW. Steady, adiabatic, negligible kinetic and potential changes. Tables B.1.2–3 give hf = 1008.41, hfg = 1795.73 and h at 250/300°C = 2855.75/2993.48 kJ/kg. Interpolate between those values for the inlet condition.",
    stages: [
      {
        title: "Heat the steam line",
        goal: "Set the inlet enthalpy to deliver steam at 280.0 ± 0.5°C.",
        input: "Inlet enthalpy",
        unit: "kJ/kg",
        min: 2856,
        max: 2993,
        step: 0.25,
        start: 2870,
        hold: 2,
        limit: 45,
        law: "T₁ = Tₐ + (h₁ − hₐ) ΔT / Δh",
        target: "279.5–280.5°C",
        hint: "Stay on the 3 MPa superheated table. Interpolate between the 250°C and 300°C rows. The fraction is (280 − 250) / (300 − 250).",
        explain:
          "The inlet is superheated. Read its enthalpy from the pressure and temperature table. Only the mixed outlet is wet steam.",
        solve(hin) {
          const t = 250 + ((hin - 2855.75) * 50) / 137.73;
          const a = blend(t, 1);
          return {
            ...a,
            ...band(t, 279.5, 280.5),
            fill: (t - 250) / 50,
            sub: "250 + (" + f(hin) + " − 2855.75) × 50 / 137.73",
            unit: "°C",
            label: "Inlet temperature",
            digits: 2,
            metrics: [
              ["Steam", "5 kg/s"],
              ["Steam energy", f((5 * a.hin) / 1000, 3) + " MW"],
            ],
          };
        },
      },
      {
        title: "Mix in water",
        goal: "Adjust the water flow until the vapor mass fraction reaches 0.800 ± 0.005.",
        input: "Liquid inlet",
        unit: "kg/s",
        min: 0.6,
        max: 4,
        step: 0.01,
        start: 1,
        hold: 3,
        limit: 55,
        law: "x₃ = [ṁ₁(h₁ − hf) + Ẇᵢₙ] / (ṁ₃ hfg)",
        target: "0.795–0.805",
        hint: "Set h₃ = hf + 0.80 hfg. Solve ṁ₂ = [5(h₁ − h₃) + 10] / (h₃ − hf). The fan supplies energy, so add its work.",
        explain:
          "ṁ₃ = ṁ₁ + ṁ₂. The first law gives ṁ₃h₃ = ṁ₁h₁ + ṁ₂hf + 10 kW. More liquid lowers the vapor mass fraction even though the outlet temperature stays at saturation.",
        solve(water, h) {
          const a = blend(h[0].temperature - 273.15, water);
          return {
            ...a,
            ...band(a.quality, 0.795, 0.805, -1),
            sub: "[5(" + f(a.hin, 3) + " − 1008.41) + 10] / (" + f(5 + water) + " × 1795.73)",
            unit: "kg/kg",
            label: "Outlet quality",
            digits: 4,
            metrics: [
              ["Outlet flow", f(5 + water) + " kg/s"],
              ["Outlet h", f(a.hout, 1) + " kJ/kg"],
            ],
          };
        },
      },
    ],
  };

  // Midterm 2 Q3. B.1.2 saturated steam at 20 kPa, B.1.3 superheat at 6000 kPa.
  // States are numbered from the condenser outlet. No heat or friction in the machines.
  const table = [
    [450, 3301.76, 6.7192],
    [500, 3422.12, 6.8802],
    [550, 3540.62, 7.0287],
    [600, 3658.4, 7.1676],
    [700, 3894.28, 7.4234],
  ];
  function cycle(hot, flow, water) {
    const b = table.findIndex((r, i) => i > 0 && r[0] >= hot),
      L = table[b - 1],
      H = table[b],
      u = (hot - L[0]) / (H[0] - L[0]);
    const h3 = L[1] + u * (H[1] - L[1]),
      s3 = L[2] + u * (H[2] - L[2]);
    const wp = 0.001017 * (6000 - 20),
      h1 = 251.38,
      h2 = h1 + wp;
    const quality = (s3 - 0.8319) / 7.0766,
      h4 = h1 + quality * hfg20;
    // Heat input and rejection are positive magnitudes. The condenser
    // removes heat from the steam and transfers it to a separate water loop.
    const qIn = h3 - h2,
      qOut = h4 - h1,
      net = h3 - h4 - wp,
      eta = net / qIn,
      rise = (flow * qOut) / (water * cp),
      power = (flow * net) / 1000;
    const maximum = (1400 * cp * 15 * net) / qOut / 1000;
    return {
      hot,
      flow,
      water,
      power,
      quality,
      h1,
      h2,
      h3,
      h4,
      s3,
      net,
      eta,
      rise,
      wp,
      qIn,
      qOut,
      boilerMW: (flow * qIn) / 1000,
      rejectedMW: (flow * qOut) / 1000,
      turbineMW: (flow * (h3 - h4)) / 1000,
      pumpMW: (flow * wp) / 1000,
      maximum,
      fill: bounded(power / 50),
      lit: quality >= 0.9 && power >= 40 && rise <= 15,
    };
  }
  const turbine = {
    id: 6,
    name: "Black Start",
    device: "rankine",
    topic: "Ideal Rankine cycle",
    source: "Midterm 2 · Q3",
    page: "pp. 1–2",
    story:
      "The airfield is dark. Bring 40 MW back online while keeping the turbine dry enough and the cooling water at or below 35°C.",
    givens:
      "Ideal pump and turbine. Steam enters at 6 MPa, 450°C. Condenser at 20 kPa, saturated liquid outlet. Water enters at 20°C and may reach 35°C. Limit 1,400 kg/s. From B.1.2, h₁ = 251.38, hfg = 2358.33 kJ/kg, sf = 0.8319, sfg = 7.0766 kJ/(kg·K). v₁ = 0.001017 m³/kg. At 450°C, cooling alone allows 48.42 MW, but the exhaust quality is only 0.832. Interpolate in Table B.1.3 for hotter boiler settings.",
    stages: [
      {
        title: "Reduce turbine moisture",
        goal: "The turbine exhaust is too wet. Raise the boiler temperature to reach 90.0–90.1% vapor by mass.",
        input: "Boiler outlet",
        unit: "°C",
        min: 450,
        max: 700,
        step: 1,
        start: 450,
        hold: 2,
        limit: 50,
        law: "x₄ = (s₄ − sf) / sfg   ·   s₄ = s₃",
        target: "0.900–0.901",
        hint: "An ideal turbine holds entropy constant. Find s₃ ≥ sf + 0.90 sfg. At 6 MPa, s₃ rises from 7.1676 at 600°C to 7.4234 at 700°C.",
        explain:
          "At 450°C, 40 MW requires 36.96 kg/s of steam and 1,156.5 kg/s of cooling water. Only the moisture limit rules out that setting. Raising the boiler outlet temperature changes turbine inlet entropy.",
        solve(T) {
          const a = cycle(T, 20, 1400);
          return {
            ...a,
            ...band(a.quality, 0.9, 0.901),
            label: "Turbine exit quality",
            digits: 5,
            unit: "kg/kg",
            sub: "(" + f(a.s3, 5) + " − 0.8319) / 7.0766",
            metrics: [
              ["Inlet entropy", f(a.s3, 4) + " kJ/(kg·K)"],
              ["Exit h₄", f(a.h4, 1) + " kJ/kg"],
            ],
          };
        },
      },
      {
        title: "Restore 40 MW",
        goal: "Set the steam flow for 40.00–40.15 MW after subtracting the pump load.",
        input: "Steam flow",
        unit: "kg/s",
        min: 14,
        max: 42,
        step: 0.05,
        start: 20,
        hold: 2,
        limit: 45,
        law: "Ẇnet = ṁ (h₃ − h₄ − wₚ) / 1000",
        target: "40.00–40.15 MW",
        hint: "wₚ = v₁(P₂ − P₁) = 6.082 kJ/kg. Divide 40,000 kW by the net specific work in kJ/kg.",
        explain:
          "Turbine output minus pump input gives net power. Compare that with the boiler heat rate. Their ratio is thermal efficiency, η = (wₜ − wₚ)/(h₃ − h₂). The rest leaves through the condenser.",
        solve(x, h) {
          const a = cycle(h[0].hot, x, 1400);
          return {
            ...a,
            ...band(a.power, 40, 40.15),
            label: "Net power to grid",
            digits: 3,
            unit: "MW",
            sub: f(x) + " × (" + f(a.h3) + " − " + f(a.h4) + " − 6.082) / 1000",
            metrics: [
              ["Turbine output", f(a.turbineMW, 3) + " MW"],
              ["Pump input", f(a.pumpMW, 3) + " MW"],
            ],
          };
        },
      },
      {
        title: "Limit cooling water use",
        goal: "Reduce the flow until cooling water leaves at 34.85–35.00°C. Above 35°C the grid trips.",
        input: "Water flow",
        unit: "kg/s",
        min: 700,
        max: 1400,
        step: 1,
        start: 1400,
        hold: 2,
        limit: 45,
        law: "Tout = 20 + ṁₛ(h₄ − h₁)/(ṁw cₚ)",
        target: "34.85–35°C",
        hint: "Match heat lost by steam with heat absorbed by water. Use cₚ = 4.18 kJ/(kg·K) and a maximum 15 K rise.",
        explain:
          "At fixed temperatures and pressures, the condenser limits how much steam you can use. Multiply that flow by the net work per kilogram to find the power limit.",
        solve(x, h) {
          const a = cycle(h[0].hot, h[1].flow, x);
          return {
            ...a,
            ...band(20 + a.rise, 34.85, 35, -1),
            label: "Cooling water outlet",
            digits: 3,
            unit: "°C",
            sub: "20 + " + f(a.flow) + " × " + f(a.h4 - a.h1, 1) + " / (" + x + " × 4.18)",
            metrics: [
              ["Cooling cap", f(a.maximum) + " MW"],
              ["Grid", f(a.power) + " MW"],
            ],
          };
        },
      },
    ],
  };
  globalThis.ExamCases.push(condenser, mixer, turbine);
})();
