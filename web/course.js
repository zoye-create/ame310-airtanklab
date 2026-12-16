/* Class notes. The response plot calls the same stage solver as the installed equipment.
 * Each reference calculation is evaluated at nominal teaching conditions. */
globalThis.Course = (() => {
  "use strict";
  const units = [
    "Power cycles",
    "Unit 1  /  Single device",
    "Unit 2  /  Connected devices",
    "Unit 3  /  Transient flow",
    "Unit 4  /  Closed systems",
  ];
  // Boundary, connections, nominal calculation, mission extension, related study.
  const notes = {
    1: [
      4,
      "Heat in",
      "Sealed air",
      "Work out",
      "Seal the charge before expansion. No mass crosses the piston. The load fixes pressure while the volume changes.",
      "PV = mRT   ·   W = PΔV",
      "Convert 10 L to 0.010 m³. At 600 kPa and 293 K, m = 600 × 0.010 / (0.287 × 293) = 0.07135 kg.",
      "Use ΔV = 18 / 600 = 0.030 m³. The final volume is four times the initial volume, so at constant pressure the final temperature is 4 × 293 = 1172 K.",
      "At 600 kPa each extra liter of piston travel delivers 0.6 kJ. The door needs 18 kJ to clear the jet.",
      2,
      "Add a spring. Which parts of the pressure–volume path still give rectangular work?",
    ],
    2: [
      4,
      "Heat in",
      "Sealed gas",
      "Lift work",
      "Only piston travel adds area under a P–V curve. At either stop dV = 0, even while pressure rises.",
      "W = ∫ P dV",
      "At 300 kPa the piston travels from 1.0 to 1.5 m³. The rectangular area gives 300 × 0.5 = 150 kJ.",
      "From 1.5 to 2.0 m³ the spring raises pressure linearly. The trapezoid gives ½(300 + 500) × 0.5 = 200 kJ. The complete path gives 350 kJ.",
      "Assume the air starts at 300 K. After the upper stop engages, Q = VΔP cᵥ/R. Further heating raises pressure without adding work.",
      3,
      "Keep the spring and switch to steam. How do you find the state before the piston moves?",
    ],
    3: [
      4,
      "Heat in",
      "5 kg water",
      "Spring work",
      "On the lower stops, specific volume stays fixed. Use the steam tables to locate the phase before using a quality equation.",
      "v = v<sub>f</sub> + x(v<sub>g</sub> − v<sub>f</sub>)",
      "Initially x = 3/5. Add the phase volumes at 125 kPa to obtain V = 2(0.001048) + 3(1.375) ≈ 4.127 m³.",
      "At 300 kPa, V/m ≈ 0.825 m³/kg exceeds saturated vapor v<sub>g</sub> = 0.606 m³/kg. All liquid is gone. Use the superheated table. During travel W = ½(300 + 600)(0.2V) ≈ 371.4 kJ.",
      "Use the superheated steam table to set the sensor temperature just as the lift starts to move.",
      5,
      "Compare the vapor mass fraction of a sealed mixture with that of a flowing mixture.",
    ],
    4: [
      1,
      "Two inlets",
      "Condenser",
      "Two outlets",
      "Draw one boundary around both streams. They exchange heat but never mix. Energy lost by steam heats the water, with negligible heat leak to the surroundings.",
      "ṁ<sub>s</sub> x h<sub>fg</sub> = ṁ<sub>w</sub> cₚ ΔT",
      "Convert 20,000 kg/h to 5.5556 kg/s. Steam at 20 kPa enters at x = 0.95 and leaves as saturated liquid. The heat rate is 5.5556 × 0.95 × 2358.33 ≈ 12,447 kW.",
      "The largest allowable rise is 10 K. Divide by 4.18 × 10 for a minimum near 297.77 kg/s. Round upward after adjusting for the actual steam setting.",
      "After a pump trip the river flow falls to 70%. Reduce the steam load proportionally to hold the same temperature rise.",
      6,
      "Use this heat balance to find the power ceiling of a complete steam plant.",
    ],
    5: [
      1,
      "Steam + liquid",
      "Mixer",
      "Wet steam",
      "The streams mix. Both carry enthalpy and the fan supplies 10 kW of work. Assume steady, insulated operation with negligible motion and elevation changes.",
      "ṁ₁h₁ + ṁ₂h₂ + Ẇᵢₙ = ṁ₃h₃",
      "At 3 MPa interpolate the superheated table at 280°C. Then h₁ ≈ 2938.39 kJ/kg, h₂ = 1008.41 kJ/kg and h₃ = h₂ + 0.80 × 1795.73 ≈ 2445.0 kJ/kg.",
      "Mass conservation gives ṁ₃ = 5 + ṁ₂. Solve ṁ₂ = [5(h₁ − h₃) + 10] / (h₃ − h₂) ≈ 1.724 kg/s. Fan power enters with a positive sign.",
      "Too much water leaves the runway heating loop short of steam. Aim for 80% vapor by mass.",
      4,
      "Compare a mixer with an exchanger where the streams remain separate.",
    ],
    6: [
      0,
      "Boiler heat",
      "Steam loop",
      "Work + heat",
      "Follow one kilogram around the loop. The ideal turbine holds entropy constant. Subtract pump work from turbine work before sizing the steam flow.",
      "η = [(h₃ − h₄) − wₚ] / (h₃ − h₂)",
      "At 6 MPa and 450°C, s₃ = 6.7192. At 20 kPa, x₄ = (6.7192 − 0.8319) / 7.0766 ≈ 0.832. Changing the steam flow won’t dry the exhaust.",
      "At 450°C, wₚ ≈ 6.08 kJ/kg and net work is 1082.31 kJ/kg. Efficiency is 35.55%. A 40 MW load needs 36.96 kg/s of steam and 1156.5 kg/s of water. Cooling permits up to 48.42 MW, but exhaust quality remains below 0.90.",
      "Raise the boiler temperature to increase inlet entropy. Use the new net work to set steam flow, then size the cooling flow for the condenser load.",
      4,
      "Isolate the condenser. How does a tighter river temperature limit affect the minimum flow?",
    ],
    7: [
      3,
      "Air in",
      "Rigid tank",
      "Heat out later",
      "Mass accumulates while the valve is open. Once the valve closes, the same mass remains in the same volume as it cools.",
      "mᵢ = m₂ − m₁   ·   P₃/P₂ = T₃/T₂",
      "Use PV = mRT separately at the initial and hot states. With P in kPa, V = 0.20 m³ and R = 0.287 kJ/(kg·K), m₁ = 1.742 kg and m₂ = 9.955 kg.",
      "The supply adds 8.213 kg. At fixed mass and volume, cooling from 700 to 300 K drops 10 MPa to 10(300/700) = 4.286 MPa.",
      "The door needs 4.29 MPa after the tank cools. A hot pressure reading alone can be misleading.",
      9,
      "What changes if you have to account for line heating and electrical input during the fill?",
    ],
    8: [
      3,
      "Oxygen in",
      "Rigid tank",
      "No outlet",
      "The receiver is insulated and rigid. Flow carries enthalpy hᵢ through the valve. The vessel stores internal energy U. There is no outflow.",
      "m₂u₂ − m₁u₁ = (m₂ − m₁)hᵢ",
      "Use oxygen properties in Table A.8. At 323.15 K, hᵢ ≈ 294.52 kJ/kg. The initial tank contains 1.0504 kg at u₁ = 190.708 kJ/kg.",
      "Substitute m₂ = 800/(0.2598 T₂) and interpolate with u₂ ≈ 0.662 T₂ − 3.3676. Solve for zero energy gap. The consistent root is about 427.14 K.",
      "A negative energy gap means the tank has stored less energy than the oxygen brought in. Raise the cutoff temperature to close the gap.",
      9,
      "Replace the constant supply enthalpy with an inlet that heats up as mass enters.",
    ],
    9: [
      3,
      "Air + power",
      "Rigid tank",
      "Heat loss",
      "Let a be the mass of air admitted. Each kilogram arrives hotter than the last. The rigid tank stores energy without doing boundary work.",
      "ΔU = ∫ hᵢ da + E − 40 kJ",
      "At 1 m³ the two ideal-gas states give 1.16144 and 3.80108 kg. Thus a = 2.63964 kg. Integrate cₚ(300 + 40a) from zero to this mass to get about 934.97 kJ.",
      "Electrical input is ΔU + 40 − 934.97 ≈ 354.16 kJ. After shutoff, mass stays fixed. Cooling to 350 K gives Q₂₃ = m₂cᵥ(350 − 550) ≈ −545 kJ.",
      "Once the valve closes, cooling lowers the pressure available for the wind tunnel pulse. Enter heat leaving the tank as a negative value.",
      8,
      "Compare the same transient balance with an insulated oxygen tank and constant inlet enthalpy.",
    ],
    10: [
      2,
      "Fast air",
      "Diffuser + compressor",
      "Hot air",
      "Keep the kinetic energy change in the insulated diffuser. The compressor has equal inlet and outlet speeds, 40 kW of heat loss and shaft input.",
      "Ẇₑ = [ṁcₚ(T₃ − T₂) + 40] / η",
      "Continuity gives ṁ = P₁A₁V₁/(RT₁) = 11.15 kg/s. In the diffuser, T₂ = 250 + (250² − 40²)/(2000 × 1.004) = 280.33 K.",
      "The 40 kW loss increases shaft demand to about 4178 kW. Divide by 0.95 for 4398 kW electrical input. Set the controls to the nearest available increments.",
      "Compressor capacity at the requested temperature sets available boost. Inlet gas speed differs from jet flight speed.",
      11,
      "Add heat to the diffuser and use continuity and energy to find two unknown outlet properties.",
    ],
    11: [
      1,
      "Air + heat",
      "Diffuser",
      "Slower air",
      "The same mass rate crosses both openings. Heating and a fall in speed both increase static enthalpy. No shaft work crosses this boundary.",
      "q = cₚΔT + (V₂² − V₁²)/2000",
      "Continuity at the inlet gives ṁ = 32.466 kg/s. Supplying 5 kJ per kilogram requires 5 × 32.466 ≈ 162.33 kW.",
      "At the exit, T₂ = P₂A₂V₂/(ṁR) increases with V₂. The energy equation gives a falling temperature. Their intersection is about 101.91 m/s and 283.49 K.",
      "An underpowered heater lets ice build up. The jet loses boost and turns more slowly.",
      10,
      "Remove the diffuser heater, then send the outlet directly into a compressor.",
    ],
    12: [
      1,
      "Hot gas",
      "Nozzle",
      "Fast gas",
      "Steady adiabatic expansion converts enthalpy to kinetic energy. Neglect shaft work, inlet speed and elevation change.",
      "V₂ = √[2000 cₚ(T₁ − T₂)]",
      "Find R = P₁v₁/T₁ = 1200 × 1.186 / 345 ≈ 4.125 kJ/(kg·K). Thus cₚ = cᵥ + R ≈ 14.125 kJ/(kg·K).",
      "The 162 K temperature drop gives about 2139 m/s relative to the nozzle. The factor 2000 combines ½ in kinetic energy with 1000 J per kJ.",
      "Use continuity to size the outlet. At matched pressure and negligible feed speed, thrust is ṁV₂.",
      15,
      "Use the same nozzle in vacuum. The pressure term now contributes to thrust.",
    ],
    13: [
      4,
      "Initial state",
      "Sealed gas",
      "Piston work",
      "Enclose one cylinder during the power stroke. Gas mass stays fixed. The area under its curved P–V path gives work by the gas.",
      "W = (P₂V₂ − P₁V₁) / (1 − n)",
      "PV¹·⁵ stays constant. With P₁ = 3 MPa, V₁ = 50 cm³ and V₂ = 1200 cm³, the exit pressure is 3(50/1200)¹·⁵ = 0.02552 MPa.",
      "Integrate pressure over volume to find 238.76 J per stroke. One MPa·cm³ equals one joule. At 20 strokes/s the cylinder produces 4.775 kW.",
      "Twelve cylinders and an 82% transmission factor set wheel power. Increasing the firing rate raises power and heat without changing work per stroke.",
      1,
      "Replace the curved expansion with constant pressure. What shape gives the work now?",
    ],
    14: [
      2,
      "Water + work",
      "Pump + nozzle",
      "Fast water",
      "On the bench, the reservoir surface and nozzle exit are at atmospheric pressure. Retain the 12 m elevation rise and jet kinetic energy. Assume steady, incompressible, frictionless flow.",
      "Ẇᵢₙ = ṁ(gΔz + V₃²/2)",
      "Eliminate exit speed with V₃ = ṁ/(ρA₃). Use ρ ≈ 997 kg/m³ and a 20 mm diameter. Solving in watts for a 16,000 W input gives 14.12 kg/s and 45.07 m/s.",
      "At 50 mm diameter, the pump outlet speed is 45.07(20/50)² ≈ 7.21 m/s. Applying the pump energy balance gives about 1204 kPa absolute at its outlet.",
      "The pump supplies 2(rpm/1500)³ kW. On the water, the pump no longer has to lift water 12 m. Thrust follows the water’s momentum change.",
      12,
      "Compare the liquid waterjet with a gas nozzle driven by an enthalpy drop.",
    ],
    15: [
      1,
      "Hot gas",
      "Nozzle",
      "Fast gas",
      "The adiabatic nozzle converts enthalpy to exhaust kinetic energy. The landing test adds a second balance for momentum.",
      "V₂² / 2000 = cₚ(T₁ − T₂)",
      "Use cₚ = cᵥ + P₁v₁/T₁ ≈ 14.125 kJ/(kg·K). A drop from 345 K to 183 K gives about 2139 m/s relative to the nozzle.",
      "At ṁ = 0.500 kg/s, continuity gives A₂ = ṁv₂/V₂ ≈ 0.00147 m². In vacuum the exit pressure contributes 120,000 × 0.00147 ≈ 176 N in addition to the momentum term.",
      "In vacuum, the pressure difference across the outlet adds thrust. More flow slows your descent faster but drains the tank sooner.",
      12,
      "Compare pressure-matched discharge with this vacuum expansion at the same exhaust speed.",
    ],
  };

  const esc = (v) =>
    String(v)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  function engine(i, current) {
    const [key, input, unit, min, max, step] = [
      ["pressure", "Peak pressure", "MPa", 1.8, 4.8, 0.1],
      ["volume", "Clearance", "cm³", 35, 85, 1],
      ["rate", "Governor", "strokes/s", 15, 35, 1],
    ][i];
    return {
      input,
      unit,
      min,
      max,
      step,
      start: current[key],
      law: "Ẇ = W × rate × 12 × 0.82 / 1000",
      target: "> 40 kW at wheels",
      hint: "Beat 40 kW at the wheels. The dyno also checks whether the cooler can handle this load.",
      solve(x) {
        const t = Sprint.motor({ ...current, [key]: x });
        return {
          label: "Wheel power",
          value: t.wheels,
          unit: "kW",
          digits: 2,
          ok: t.wheels > 40,
          sub: `${t.work.toFixed(2)} × ${t.rate} × 12 × 0.82 / 1000`,
          metrics: [
            ["Work per stroke", t.work.toFixed(2) + " J"],
            ["Heat produced", (t.power * 12 * 0.18).toFixed(2) + " kW"],
          ],
        };
      },
    };
  }
  function response(c, i, a, prior, x) {
    const r = a.solve(x, prior);
    if (c.id === 14 && i === 0)
      return {
        ...r,
        label: "Mass flow",
        sub: `997 × π × 0.020² / 4 × ${r.v.toFixed(3)}`,
        unit: "kg/s",
        value: r.flow,
        digits: 3,
      };
    return r;
  }
  let active = null;
  function dismiss() {
    if (!active) return;
    const { el, from, keys } = active;
    active = null;
    window.removeEventListener("keydown", keys, true);
    el.close();
    el.remove();
    if (from?.isConnected) from.focus({ preventScroll: true });
  }
  function open({ c, step = 0, history = [], current = {}, go, close, apply }) {
    dismiss();
    const [u, into, center, out, setup, law, s1, s2, game, next, why] = notes[c.id];
    const related = ExamCases.find((m) => m.id === next);
    const car = c.id === 13;
    if (car && !Number.isFinite(current.pressure))
      current = Sprint.motor({ pressure: 3, volume: 50, rate: 20 });
    const i = Math.max(0, Math.min(step, car ? 2 : c.stages.length - 1));
    const a = car ? engine(i, current) : c.stages[i];
    const start = car ? a.start : (current.x ?? history[i]?.x ?? a.start);
    const prior = history.slice(0, i);
    const solve = (x) => response(c, i, a, prior, x);
    const base = solve(start);
    const digits = base.digits ?? 2,
      fmt = (n) => n.toFixed(digits);
    const from = document.activeElement;
    const el = document.createElement("dialog");
    const $ = (q) => el.querySelector(q);
    el.className = "cn";
    el.setAttribute("aria-labelledby", "cn-title");
    const keys = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        leave();
      } else if (e.target === num && e.key === "Enter") {
        e.preventDefault();
        set(num.valueAsNumber);
      }
    };
    const leave = () => {
      dismiss();
      close?.();
    };
    active = { el, keys, from };
    window.addEventListener("keydown", keys, true);
    document.body.append(el);
    const nozzle = c.id === 12 || c.id === 15;
    let ambient = c.id === 15 ? 0 : 120;
    const stageLabel = car ? "Power stroke" : a.title;
    el.innerHTML = `<div class="cnShell">
      <header><span>${esc(c.name)}</span><button class="cnExit" type="button" aria-label="Close class notes">Close &nbsp; ×</button></header>
      <div class="cnGrid">
      <article>
        <h2 id="cn-title">${esc(c.topic)}</h2>
        <div class="cnFlow"><span>${into}</span><i></i><b>${center}</b><i></i><span>${out}</span></div>
        <p>${setup}</p>
        <div class="cnFormula">${law}</div>
        <div class="cnFolds">
          <details><summary>Data &amp; assumptions</summary><p>${esc(c.givens)}</p></details>
          <details><summary>Worked example</summary><p>${s1}</p><p>${s2}</p></details>
          <details><summary>Source</summary>
            <p class="cnSource">${units[u]}<br>${esc(c.source)} · ${esc(c.page)}${c.id === 6 ? "<br>Supplemental Equations · p. 2" : ""}</p>
          </details>
        </div>
        <p>${game}</p>
        ${
          nozzle
            ? `<section class="cnJet">
          <div><strong>Ambient pressure</strong>
          <div role="group" aria-label="Compare surroundings at fixed exit conditions">
          <button data-kpa="120">120 kPa</button><button data-kpa="60">60 kPa</button><button data-kpa="0">Vacuum</button>
          </div></div>
          <span data-airdef></span>
          <div class="cnForces" aria-hidden="true"><i></i></div>
          <div data-force></div>
          <span>F = ṁV₂ + (P₂ − Pₐ)A₂ &nbsp; · &nbsp; Preview only</span>
        </section>`
            : ""
        }
        ${related && go ? `<button class="cnLink"><b>Compare with ${esc(related.name)} &nbsp; →</b><span>${why}</span></button>` : ""}
      </article>
      <aside>
        <h3>${esc(stageLabel)}</h3>
        <p>${esc(a.hint)}</p>
        <div class="cnLine"><label for="cnNumber">${esc(a.input)}</label>
        <div><input id="cnNumber" type="number" min="${a.min}" max="${a.max}" step="${a.step}" value="${start}"> ${esc(a.unit)}</div></div>
        <input type="range" aria-label="${esc(a.input)} (${esc(a.unit)})" min="${a.min}" max="${a.max}" step="${a.step}" value="${start}">
        <div class="cnLine cnBounds"><span>${a.min}</span><span>${a.max}</span></div>
        <div class="cnLine cnLegend"><b>${esc(base.label)}</b><span>${esc(base.unit)}</span></div>
        <svg viewBox="0 0 400 104" aria-label="Response to ${esc(a.input)} across its control range" role="img"></svg>
        <div class="cnResults"><div><small>Current</small><b>${fmt(base.value)}</b></div><div><small>Preview</small><b data-test></b></div><div><small>Change</small><b data-delta></b></div></div>
        <div class="cnLive"><b>${c.id === 14 && i === 0 ? "ṁ = ρAV₃" : esc(a.law)}</b><span data-sub></span></div>
        <div class="cnGoal" role="status" aria-atomic="true"><small data-ok></small><b>${esc(a.target)}</b></div>
        <div class="cnActions"><button data-reset>Reset</button><button data-accept>${apply ? "Apply setting &nbsp; →" : "Close preview"}</button></div>
      </aside></div></div>`;
    const slider = $("input[type=range]"),
      num = $("#cnNumber");
    const n = Math.min(3000, Math.round((a.max - a.min) / a.step));
    const samples = Array.from({ length: n + 1 }, (_, j) => solve(a.min + ((a.max - a.min) * j) / n));
    const vals = samples.map((r) => r.value);
    const first = samples.findIndex((r) => r.ok),
      last = samples.map((r) => r.ok).lastIndexOf(true);
    const band =
      first >= 0
        ? `<rect x="${52 + (340 * first) / n - 1}" y="8" width="${Math.max(2, 2 + (340 * (last - first)) / n)}" height="88" fill="#70f2cf44"/>`
        : "";
    const low = Math.min(...vals),
      high = Math.max(...vals);
    const X = (x) => 52 + (340 * (x - a.min)) / (a.max - a.min),
      Y = (y) => 93 - (82 * (y - low)) / (high - low || 1);
    const points = vals.map((v, j) => (52 + (340 * j) / n).toFixed(1) + "," + Y(v).toFixed(1)).join(" ");
    const tick = (n) => String(+n.toPrecision(4));
    $("svg").innerHTML =
      `<defs><linearGradient id="cnFill" x2="0" y2="1"><stop stop-color="#60d6c9" stop-opacity=".23"/><stop offset="1" stop-color="#60d6c9" stop-opacity=".02"/></linearGradient></defs>
    ${band}
    <title>Drag the curve to test a setting. The green band marks the target.</title>
    <path d="M52 11 H392M52 52 H392M52 93 H392" stroke="#ffffff25"/>
    <text x="45" y="15">${tick(high)}</text><text x="45" y="97">${tick(low)}</text>
    <polygon fill="url(#cnFill)" points="52,93 ${points} 392,93"/>
    <polyline fill="none" stroke="#86eddf" stroke-width="2.2" points="${points}"/>
    <circle cx="${X(start)}" cy="${Y(base.value)}" r="5" fill="#111e26" stroke="#eee" stroke-width="2"/>
    <line data-guide x1="0" x2="0" y1="5" y2="99" stroke="#ffc683" stroke-dasharray="3 4"/>
    <circle data-dot cy="0" cx="0" r="4" fill="#ffc683"/>`;
    let x = start;
    function set(value) {
      const v = Number.isFinite(value) ? value : start;
      const steps = Math.round((Math.min(a.max, Math.max(a.min, v)) - a.min) / a.step);
      x = Number((a.min + steps * a.step).toFixed(7));
      const r = solve(x),
        d = +(r.value - base.value).toFixed(digits);
      if (nozzle) {
        const area = c.id === 15 ? r.area : i === 2 ? x / 10000 : 0.001;
        const momentum = r.flow * r.outSpeed;
        const pressure = (120 - ambient) * 1000 * area;
        $("[data-airdef]").textContent =
          "Exit 120 kPa · " + (area * 10000).toFixed(2) + " cm² · " + r.flow.toFixed(3) + " kg/s";
        $(".cnForces i").style.width = (100 * momentum) / (momentum + 120000 * area) + "%";
        $(".cnForces").style.setProperty(
          "--total",
          (100 * (momentum + pressure)) / (momentum + 120000 * area) + "%",
        );
        $("[data-force]").innerHTML =
          `<span>Momentum ${momentum.toFixed(1)} N</span><span>Pressure +${pressure.toFixed(1)} N</span><b>${(momentum + pressure).toFixed(1)} N</b>`;
        for (const btn of el.querySelectorAll("[data-kpa]"))
          btn.setAttribute("aria-pressed", String(+btn.dataset.kpa === ambient));
      }
      num.value = slider.value = x;
      slider.setAttribute("aria-valuetext", x + " " + a.unit + ", " + r.label + " " + fmt(r.value) + " " + r.unit);
      $("[data-test]").textContent = fmt(r.value);
      $("[data-delta]").textContent = (d > 0 ? "+" : "") + fmt(d);
      const status = r.ok ? "On target" : "Target";
      if ($("[data-ok]").textContent !== status) $("[data-ok]").textContent = status;
      $(".cnGoal").classList.toggle("cnGood", !!r.ok);
      $("[data-sub]").textContent = r.sub + " = " + fmt(r.value) + " " + r.unit;
      $("[data-dot]").setAttribute("cx", X(x));
      $("[data-dot]").setAttribute("cy", Y(r.value));
      for (const k of ["x1", "x2"]) $("[data-guide]").setAttribute(k, X(x));
    }
    for (const btn of el.querySelectorAll("[data-kpa]"))
      btn.onclick = () => {
        ambient = +btn.dataset.kpa;
        set(x);
      };
    set(start);
    const plot = $("svg");
    function pick(e) {
      const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(plot.getScreenCTM().inverse());
      set(a.min + ((pos.x - 52) / 340) * (a.max - a.min));
    }
    plot.onpointerdown = (e) => {
      plot.setPointerCapture(e.pointerId);
      pick(e);
    };
    plot.onpointermove = (e) => {
      if (plot.hasPointerCapture(e.pointerId)) pick(e);
    };
    slider.oninput = () => set(slider.valueAsNumber);
    num.onchange = () => set(num.valueAsNumber);

    $(".cnExit").onclick = leave;
    el.onclick = (e) => {
      if (e.target === el) leave();
    };
    el.oncancel = (e) => {
      e.preventDefault();
      leave();
    };
    $("[data-reset]").onclick = () => set(start);
    $("[data-accept]").onclick = () => {
      leave();
      apply?.(x);
    };
    if ($(".cnLink"))
      $(".cnLink").onclick = () => {
        dismiss();
        go(next);
      };
    el.showModal();
  }
  return {
    open,
    dismiss,
    get active() {
      return !!active;
    },
  };
})();
