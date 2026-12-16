/* VECTOR | Synchronized recorder and engineering instruments.
   All reads are from the active SI sample or from a recorded Flight.sample(). */
(() => {
  "use strict";
  const colors = ["#8bedda", "#ffbd7d", "#b2caff"],
    dashes = [[], [9, 5], [1, 4]],
    white = "#f5f5ee",
    muted = "#bcbcbc",
    grid = "#2a3941";
  const activeButton = (el, active) => {
    el.classList.toggle("vx-on", active);
    el.setAttribute("aria-pressed", String(active));
  };
  const $ = (el, q) => el.querySelector(q),
    $$ = (el, q) => Array.from(el.querySelectorAll(q));
  const esc = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (a) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[a],
    );
  const clamp = (x, l, h) => Math.min(h, Math.max(l, x)),
    last = (a) => a[a.length - 1],
    letter = (i) => "ABC"[i];
  const fmt = (x, n = 2) =>
    !Number.isFinite(x)
      ? "—"
      : Math.abs(x) > 999999 || (Math.abs(x) > 0 && Math.abs(x) < 0.5 * 10 ** -n)
        ? x.toExponential(1)
        : x.toFixed(n);
  const scaleLabel = (x) =>
    Math.abs(x) < 1e-11
      ? "0"
      : Math.abs(x) >= 1e5 || Math.abs(x) < 0.001
        ? x.toExponential(1)
        : String(+x.toPrecision(5));
  const time = (d) => fmt(d.time, 2) + " s";
  const metrics = {
    P: ["Tank pressure", "kPa abs", 1],
    T: ["Tank temperature", "K", 2],
    M: ["Stored air", "kg", 4],
    Min: ["Total air in", "kg", 4],
    Mout: ["Total air out", "kg", 4],
    peakT: ["Peak tank temperature", "K", 2],
    kw: ["Shaft power", "kW", 3],
    W: ["Shaft work in", "kJ", 2],
    el: ["Auxiliary demand", "kW", 3],
    E: ["Electrical energy", "kJ", 2],
    Q: ["Net wall heat in", "kJ", 3],
    q: ["Wall heat rate in", "W", 2],
    mi: ["Inlet mass rate", "kg/s", 5],
    mo: ["Outlet mass rate", "kg/s", 5],
    hot: ["Discharge temperature", "K", 2],
    U: ["Internal energy", "kJ", 3],
    du: ["Energy change", "kJ", 3],
    H: ["Enthalpy in", "kJ", 3],
    Out: ["Enthalpy out", "kJ", 3],
    S: ["Entropy generation", "J/K", 3],
    err: ["Energy residual", "J", 4],
    dm: ["Mass residual", "kg", 6],
    alt: ["Altitude ASL", "m", 1],
    speed: ["True airspeed", "m/s", 1],
    vs: ["Vertical speed", "m/s", 2],
    distance: ["Ground distance", "m", 1],
    mach: ["Mach", "", 3],
    lift: ["Lift", "N", 0],
    drag: ["Drag", "N", 0],
    thrust: ["Thrust", "N", 0],
    rpm: ["Spool speed", "rpm", 0],
    fuel: ["Fuel remaining", "kg", 2],
    fuelRate: ["Fuel flow", "kg/s", 4],
    payload: ["Instrument temperature", "K", 2],
    atm: ["Static pressure", "kPa abs", 2],
    ambient: ["Ambient temperature", "K", 2],
    rho: ["Air density", "kg/m³", 3],
    diffuserRise: ["Diffuser temperature rise", "K", 2],
    reference: ["5∶1 reference · M11", "%", 2],
    gain: ["Efficiency gain · M11", "pp", 2],
    efficiency: ["Efficiency", "%", 2],
  };
  const val = (d, key) => {
    if (key === "efficiency") return d.efficiency * 100;
    if (key === "diffuserRise") return d.stages?.[1]?.T - d.ambient;
    if (key === "reference" || key === "gain") {
      const ref = d.progress?.reference;
      if (!(ref > 0)) return NaN;
      return (key === "gain" ? d.efficiency - ref : ref) * 100;
    }
    return d[key];
  };
  const missionChannels = {
    1: ["atm", "alt", "rho", "speed"],
    2: ["P", "M", "Min", "Mout"],
    3: ["atm", "alt", "ambient", "rho"],
    4: ["payload", "ambient", "coolingKW", "sampleTime"],
    5: ["fuelUsed", "speed", "workKW", "distance"],
    6: ["diffuserRise", "speed", "ambient", "lift"],
    7: ["Q", "P", "T", "Out"],
    8: ["payload", "coolingKW", "speed", "vs"],
    9: ["fuelRate", "fuel", "distance", "sampleTime"],
    10: ["E", "el", "P", "payload"],
    11: ["efficiency", "reference", "gain", "speed"],
    12: ["du", "H", "Out", "Q"],
    13: ["P", "M", "mi", "mo"],
  };
  const lessonFor = (id) => (missionChannels[id] ? globalThis.Lessons?.get(id) : null);
  const missionNumber = (id) => "Mission " + String(id).padStart(2, "0");
  function missionInfo(run, link = false) {
    const id = run.mission, lesson = lessonFor(id);
    if (!missionChannels[id]) return "";
    return (
      '<div class="vx-lesson"><strong>' + missionNumber(id) +
      (lesson?.title ? " / " + esc(lesson.title) : "") + "</strong>" +
      (lesson?.question ? "<p>" + esc(lesson.question) + "</p>" : "") +
      (lesson?.formula ? "<code>" + esc(lesson.formula) + "</code>" : "") +
      (link ? '<button data-action="mission">Open ' + missionNumber(id) + "</button>" : "") +
      "</div>"
    );
  }
  const value = (d, key, units = true) =>
    fmt(val(d, key), metrics[key][2]) + (units ? " " + metrics[key][1] : "");
  const options = (dict, selected) =>
    Object.entries(dict)
      .map(
        ([k, v]) =>
          '<option value="' +
          esc(k) +
          '" ' +
          (k === selected ? "selected" : "") +
          ">" +
          esc(Array.isArray(v) ? v[0] : v) +
          "</option>",
      )
      .join("");
  const parts = {
    intake: "Intake",
    compressor: "Compressor",
    heater: "Heater",
    turbine: "Turbine",
    nozzle: "Nozzle",
    aux: "Auxiliary",
    tank: "Air tank",
    payload: "Payload",
  };
  const jet = Object.keys(parts).slice(0, 5);
  function closest(rows, t) {
    let l = 0,
      h = rows.length - 1;
    while (l < h) {
      const m = (l + h) >> 1;
      if (rows[m].time < t) l = m + 1;
      else h = m;
    }
    return l > 0 && t - rows[l - 1].time <= rows[l].time - t ? l - 1 : l;
  }
  function surface(canvas) {
    const { clientWidth: w, clientHeight: h } = canvas,
      r = Math.min(2, window.devicePixelRatio || 1);
    if (w < 80 || h < 50) return null;
    const ctx = canvas.getContext("2d");
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) {
      canvas.width = Math.round(w * r);
      canvas.height = Math.round(h * r);
    }
    ctx.setTransform(r, 0, 0, r, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    function path(pts, color, width = 1, dash = [], fill = false) {
      ctx.beginPath();
      for (const [x, y] of pts) ctx.lineTo(x, y);
      if (fill) {
        ctx.fillStyle = color;
        ctx.fill();
      } else {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    function label(str, x, y, color = muted, align = "center", size = 11) {
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = "middle";
      ctx.font = size + 'px Plex,"IBM Plex Mono",monospace';
      ctx.fillText(str, x, y);
    }
    function dot(x, y, color, r = 3, shape = 0) {
      ctx.fillStyle = color;
      ctx.beginPath();
      if (shape === 1) ctx.rect(x - r, y - r, 2 * r, 2 * r);
      else if (shape === 2) {
        ctx.moveTo(x, y - r * 1.4);
        ctx.lineTo(x + r * 1.3, y + r);
        ctx.lineTo(x - r * 1.3, y + r);
        ctx.closePath();
      } else ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#090909";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    return { ctx, w, h, path, label, dot };
  }
  function limits(lo, hi, count) {
    const span = hi - lo || Math.abs(hi) * 0.08 || 1;
    if (lo === hi) {
      lo -= span * 0.5;
      hi += span * 0.5;
    }
    const base = 10 ** Math.floor(Math.log10(span / count));
    const step = base * [1, 2, 2.5, 5, 10].find((x) => x >= span / (count * base) - 1e-9);
    const start = Math.floor(lo / step) * step,
      end = Math.ceil(hi / step) * step;
    return { start, end, step };
  }
  function axes(g, points, xname, yname, zeroTime = false) {
    let xmin = Infinity,
      xmax = -Infinity,
      ymin = Infinity,
      ymax = -Infinity;
    for (const [a, b] of points) {
      xmin = Math.min(xmin, a);
      xmax = Math.max(xmax, a);
      ymin = Math.min(ymin, b);
      ymax = Math.max(ymax, b);
    }
    const { w, h, path, label } = g,
      left = 59,
      right = w - 25,
      top = 21,
      bottom = h - 24;
    const X = limits(xmin, xmax, Math.max(3, Math.floor((w - 76) / 68))),
      Y = limits(ymin, ymax, Math.max(2, Math.round((h - 48) / 34)));
    if (zeroTime) {
      X.start = xmin;
      X.end = xmax > xmin ? xmax : xmin + 1;
    }
    const x = (t) => left + ((right - left) * (t - X.start)) / (X.end - X.start),
      y = (v) => bottom - ((bottom - top) * (v - Y.start)) / (Y.end - Y.start);
    for (let i = 0; i < 40; i++) {
      const v = Y.start + i * Y.step;
      if (v > Y.end + 0.01 * Y.step) break;
      path(
        [
          [left, y(v)],
          [right, y(v)],
        ],
        grid,
      );
      path([[left - 4, y(v)], [left, y(v)]], muted);
      label(scaleLabel(v), left - 8, y(v), muted, "right");
    }
    for (let i = 0; i < 40; i++) {
      const v = X.start + i * X.step;
      if (v > X.end + 0.01 * X.step) break;
      path(
        [
          [x(v), bottom],
          [x(v), top],
        ],
        grid,
      );
      path([[x(v), bottom], [x(v), bottom + 4]], muted);
      label(scaleLabel(v), x(v), bottom + 15);
    }
    path([[left, top], [left, bottom], [right, bottom]], "#777777");
    label(yname, left, 8, muted, "left");
    label(xname, right, 8, muted, "right");
    return {
      left,
      right,
      top,
      bottom,
      x,
      y,
      xy: ([a, b]) => [x(a), y(b)],
      t: (px) => X.start + (X.end - X.start) * clamp((px - left) / (right - left), 0, 1),
    };
  }
  function history(canvas, sets, key, t) {
    const g = surface(canvas);
    if (!g) return;
    const data = sets.map((r) =>
      r.rows.map((d) => [d.time, val(d, key)]).filter((p) => p.every(Number.isFinite)),
    );
    const all = data.flat();
    if (!all.length) {
      canvas.pick = null;
      g.label("No samples", g.w / 2, g.h / 2);
      return;
    }
    const { x, xy, top, bottom, t: at } = axes(g, all, "t / s", metrics[key][1], true);
    canvas.pick = (px) => at(px);
    data.forEach((points, i) => {
      if (!points.length) return;
      const line = points.map(xy);
      if (sets.length === 1)
        g.path([...line, [last(line)[0], bottom], [line[0][0], bottom]], colors[i] + "0f", 0, [], true);
      if (i) g.path(line, "#090909", 3.6, dashes[i]);
      g.path(line, colors[i], i ? 2 : 1.8, dashes[i]);
      const d = sets[i].rows[closest(sets[i].rows, t)];
      if (Number.isFinite(val(d, key))) g.dot(...xy([d.time, val(d, key)]), colors[i], 4, i);
    });
    g.path(
      [
        [x(t), top],
        [x(t), bottom],
      ],
      "#ffffffad",
      1,
      [3, 3],
    );
  }
  function seekable(canvas, seek) {
    const move = (e) => {
      if (canvas.pick) seek(canvas.pick(e.clientX - canvas.getBoundingClientRect().left));
    };
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      move(e);
    };
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) move(e);
    };
  }
  const views = {
    Ts: "T–s · Temperature / entropy",
    Pv: "P–v · Specific volume",
    hs: "h–s · Enthalpy / entropy",
    Ph: "P–h · Pressure / enthalpy",
    PV: "P–V · Rigid tank",
    map: "Auxiliary performance",
    flow: "Tank energy paths",
  };
  const units = {
    T: "T / K",
    P: "P / kPa abs",
    s: "s / kJ kg⁻¹ K⁻¹",
    v: "v / m³ kg⁻¹",
    V: "V / m³",
    h: "h / kJ kg⁻¹",
  };
  function diagram(canvas, view, d, rows, c, component, select, jump) {
    const g = surface(canvas);
    if (!g) return;
    const { w, h, path, label, dot } = g;
    canvas.onclick = null;
    if (view === "flow") {
      sankey(g, d);
      return;
    }
    const tank = view === "PV" || view === "map";
    const points = tank
      ? rows.map((a) => (view === "map" ? [a.ratio, a.kw] : [c.volume, a.P]))
      : (d.stages || []).map((a) => {
          const b = { ...a, v: (R * a.T) / a.P };
          return [b[view[1]], b[view[0]]];
        });
    if (!points.length || !points.flat().every(Number.isFinite)) {
      label("No station data", w / 2, h / 2);
      return;
    }
    const a = axes(
      g,
      points,
      view === "map" ? "Pressure ratio" : units[view[1]],
      view === "map" ? "Shaft / kW" : units[view[0]],
    );
    const line = points.map(a.xy);
    path(line, tank ? white : "#888888", 1.6);
    if (tank) {
      for (let j = 0; j < line.length; j += Math.max(1, Math.floor(line.length / 80)))
        dot(...line[j], colors[0], 2);
      dot(...line[closest(rows, d.time)], white, 5, 1);
    } else {
      const ix = jet.indexOf(component);
      if (ix >= 0 && ix + 1 < line.length) path([line[ix], line[ix + 1]], white, 3.4);
      const occupied = [];
      line.forEach(([x, y], i) => {
        const active = ix === i || (ix + 1 === i && ix >= 0),
          col = active ? white : muted;
        dot(x, y, col, active ? 4 : 3, active ? 1 : 0);
        const offsets = [
          [0, -13],
          [0, 14],
          [15, 0],
          [-15, 0],
          [14, -13],
          [-14, 13],
          [13, 13],
          [-13, -13],
          [0, -26],
          [0, 27],
        ];
        const [dx, dy] = offsets.find(
          ([dx, dy]) =>
            x + dx > 43 &&
            x + dx < w - 7 &&
            y + dy > 16 &&
            y + dy < h - 18 &&
            [...occupied, ...line].every(([u, v]) => Math.hypot(x + dx - u, y + dy - v) >= 12),
        ) || [0, -14];
        occupied.push([x + dx, y + dy]);
        label(String(i), x + dx, y + dy, col, "center", 11);
      });
    }
    canvas.onclick = (e) => {
      const r = canvas.getBoundingClientRect(),
        x = e.clientX - r.left,
        y = e.clientY - r.top;
      let best = Infinity,
        id = 0;
      line.forEach(([u, v], i) => {
        let dist = Math.hypot(x - u, y - v);
        if (!tank && i) {
          const [x0, y0] = line[i - 1],
            dx = u - x0,
            dy = v - y0;
          const t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
          dist = Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
        }
        if (dist < best) {
          best = dist;
          id = i;
        }
      });
      if (tank) jump(id);
      else select(jet[Math.max(0, id - 1)]);
    };
  }
  // A signed, integrated first law for the tank. Ribbon thickness = |energy| / total input.
  function sankey(g, d) {
    const { w, h, label, ctx } = g;
    const a = [
      ["Inlet", d.H],
      ["Wall", d.Q],
      ["Outlet", -d.Out],
      ["Storage", -d.du],
    ].filter(([, v]) => Math.abs(v) > 1e-10);
    const left = a.filter((p) => p[1] > 0),
      right = a.filter((p) => p[1] < 0),
      sum = left.reduce((s, p) => s + p[1], 0);
    label("IN  /  kJ", 10, 13, muted, "left");
    label("OUT + STORED  /  kJ", w - 10, 13, muted, "right");
    if (!sum) {
      label("No energy transferred", w / 2, h / 2);
      return;
    }
    const k = (h - 112) / sum,
      center = w / 2;
    [left, right].forEach((list, side) => {
      let y = 57;
      list.forEach(([name, z], i) => {
        const a = Math.abs(z) * k,
          offset = (i - (list.length - 1) / 2) * 24;
        const color = { Inlet: white, Wall: "#999999", Outlet: "#bcbcbc", Storage: "#e0e0e0" }[name];
        const x = side ? w - 72 : 72,
          m = (x + center) / 2;
        ctx.beginPath();
        ctx.moveTo(center, y);
        ctx.bezierCurveTo(m, y, m, y + offset, x, y + offset);
        ctx.lineTo(x, y + a + offset);
        ctx.bezierCurveTo(m, y + a + offset, m, y + a, center, y + a);
        ctx.closePath();
        ctx.fillStyle = color + "88";
        ctx.fill();
        ctx.fillStyle = color;
        ctx.fillRect(x - 2, y + offset, 4, Math.max(a, 1));
        const yy = y + offset + a / 2;
        label(name, side ? w - 35 : 35, yy - 7, color);
        label(fmt(Math.abs(z)), side ? w - 35 : 35, yy + 6, white);
        y += a;
      });
    });
    label("Tank  ·  " + fmt(sum) + " kJ", w / 2, h - 12, white);
  }
  const R = 0.287,
    cp = 1.005,
    cv = 0.718;
  Object.assign(metrics, {
    efficiency: ["Thrust power / fuel power", "%", 2],
    S: ["Pneumatic entropy generated", "J/K", 3],
    jetFlow: ["Engine air flow", "kg/s", 2],
    jetKW: ["Fuel power", "kW", 2],
    genKW: ["Generator shaft draw", "kW", 3],
    workKW: ["Thrust power", "kW", 1],
    outKW: ["Exhaust power", "kW", 1],
    lossKW: ["Combustor loss", "kW", 1],
    fuelUsed: ["Fuel consumed", "kg", 3],
    sampleTime: ["Collection time", "s", 2],
    chargeTime: ["Charging time", "s", 2],
    coolingKW: ["Payload cooling", "kW", 3],
    energyErr: ["Engine residual", "kJ", 5],
  });
  const beginner = {
    intake:
      "The intake slows incoming air. Its motion becomes enthalpy, raising temperature and pressure before the compressor.",
    compressor:
      "The turbine drives these blades. A less efficient compressor needs more shaft work for the same pressure rise and delivers hotter air.",
    heater:
      "Fuel adds heat to the stream. Hotter air can do more work in the turbine and leave the nozzle faster.",
    turbine:
      "The turbine powers both compressors through the main shaft and generator. Higher electrical demand leaves less energy for the nozzle.",
    nozzle:
      "As the pressure falls toward ambient pressure, the jet accelerates. Thrust depends on how much faster the exhaust moves than incoming air.",
    aux: "This compressor delivers air to the tank. A rising tank pressure costs more work per kilogram. Lower efficiency increases both the outlet temperature and the power draw.",
    tank: "In a rigid tank, adding air or raising temperature increases pressure. Incoming air brings enthalpy. The wall cools the gas when it is warmer than its surroundings.",
    payload:
      "The sensor draws electricity and compressed air. Collection requires at least 180 kPa absolute and at most 315 K. The fan cools hot instruments but also draws power.",
  };
  const drill = {
    "Air flow": "jetFlow",
    "Ambient inlet": "atm",
    "Inlet temperature": "ambient",
    "Outlet temperature": "hot",
    "Shaft power in": "kw",
    Pressure: "P",
    Temperature: "T",
    "Air mass": "M",
    "Wall heat in": "Q",
    Instrument: "payload",
    Cooling: "coolingKW",
    Collection: "sampleTime",
    "Enthalpy in": "H",
    "Enthalpy out": "Out",
    ΔU: "du",
    "First law residual": "err",
    "Mass residual": "dm",
    Integrated: "S",
    "Fuel input": "jetKW",
    "Combustor loss": "lossKW",
    "Thrust power": "workKW",
    Exhaust: "outKW",
    "Generator shaft": "genKW",
    "Net residual": "energyErr",
    "Thrust / fuel power": "efficiency",
  };
  function reading(label, x, unit = "", n = 2) {
    const key = label === "Wall heat in" && unit === "W" ? "q" : drill[label];
    if (key)
      label = '<button data-trace="' + key + '" title="Plot ' + metrics[key][0] + '">' + label + "</button>";
    return "<div><span>" + label + "</span><b>" + fmt(x, n) + " <small>" + unit + "</small></b></div>";
  }
  function explanation(d, c, k, advanced) {
    const st = d.stages || [],
      i = jet.indexOf(k),
      a = st[i],
      b = st[i + 1],
      f = fmt;
    let html = "<p>" + beginner[k] + "</p>";
    if (i >= 0 && (!a || !b || !d.jetFlow))
      return (
        html + '<p class="vx-note">No jet flow. Start the engine in flight mode to inspect this process.</p>'
      );
    if (a && b)
      html +=
        '<div class="vx-relay">' +
        [a, b]
          .map(
            (s, j) =>
              "<div><b>" +
              (i + j) +
              " · " +
              esc(s.name) +
              "</b><br>" +
              f(s.P, 1) +
              " kPa abs<br>" +
              f(s.T, 1) +
              " K</div>",
          )
          .join("<span>→</span>") +
        "</div>";
    const readings = {
      aux: [
        ["Ambient inlet", d.atm, "kPa abs"],
        ["Inlet temperature", d.ambient, "K"],
        ["Discharge", d.atm * d.ratio, "kPa abs"],
        ["Outlet temperature", d.hot, "K"],
        ["Isentropic efficiency", 100 * c.eta, "%"],
        ["Shaft power in", d.kw, "kW", 3],
      ],
      tank: [
        ["Pressure", d.P, "kPa abs"],
        ["Temperature", d.T, "K"],
        ["Air mass", d.M, "kg", 4],
        ["Net inflow", d.mi - d.mo, "kg/s", 5],
        ["Wall heat in", d.q, "W"],
        ["Volume", c.volume, "m³", 3],
      ],
      payload: [
        ["Instrument", d.payload, "K"],
        ["Coolant sink", d.room, "K"],
        ["Cooling", d.coolingKW, "kW", 3],
        ["Collection", d.sampleTime, "s"],
      ],
    };
    html +=
      '<div class="vx-readings">' +
      (
        readings[k] || [
          ["Air flow", d.jetFlow, "kg/s"],
          ["Enthalpy change", b.h - a.h, "kJ/kg"],
        ]
      )
        .map((p) => reading(...p))
        .join("") +
      "</div>";
    if (k === "aux" || k === "tank")
      html +=
        '<p class="vx-note">' +
        esc(d.status) +
        " · " +
        f(d.mi * 1000, 2) +
        " g/s in · " +
        f(d.mo * 1000, 2) +
        " g/s out</p>";
    if (k === "payload")
      html +=
        '<p class="vx-note">' +
        (d.collecting ? "Collecting · 1 g/s air draw" : "Collection inactive") +
        "</p>";
    html += '<div class="vx-calculations"' + (advanced ? "" : " hidden") + ">";
    const eq = (label, formula, sub) =>
      '<div class="vx-equation"><small>' +
      label +
      "</small><div>" +
      formula +
      "</div><code>" +
      sub +
      "</code></div>";
    const n = (x) => f(x, 3),
      A = d.ambient,
      t = d.T,
      p = d.P,
      m = d.M,
      q = d.q,
      r = d.ratio;
    switch (k) {
      case "intake":
        html +=
          eq(
            "Ideal diffuser · negligible exit velocity",
            "T₁ = T₀ + V₀² / (2cₚ)",
            f(A) + " + " + f(d.speed) + "² / 2010 = " + f(b.T) + " K",
          ) +
          eq(
            "Isentropic pressure recovery",
            "P₁ = P₀ (T₁ / T₀)<sup>cₚ/R</sup>",
            f(d.atm) + " × " + n(b.T / A) + "<sup>3.502</sup> = " + f(b.P) + " kPa",
          );
        break;
      case "compressor":
        html +=
          eq(
            "Adiabatic compression · ideal outlet",
            "T₂ₛ = T₁ (P₂ / P₁)<sup>R/cₚ</sup>",
            f(a.T) + " × " + n(b.P / a.P) + "<sup>0.286</sup> = " + f(d.jetIdealT) + " K",
          ) +
          eq(
            "Actual outlet · isentropic efficiency η",
            "T₂ = T₁ + (T₂ₛ − T₁) / η",
            f(a.T) + " + " + f(d.jetIdealT - a.T) + " / " + f(c.jetEta) + " = " + f(b.T) + " K",
          ) +
          eq(
            "Shaft power in",
            "Ẇ = ṁ (h₂ − h₁)",
            f(d.jetFlow) + " × " + f(b.h - a.h) + " = " + f(d.jetFlow * (b.h - a.h)) + " kW",
          );
        break;
      case "heater":
        html +=
          eq(
            "Heat addition · 3% pressure loss",
            "Q̇ = ṁ cₚ (T₃ − T₂)",
            f(d.jetFlow) + " × 1.005 × " + f(b.T - a.T) + " = " + f(d.jetKW * 0.99) + " kW",
          ) +
          eq(
            "Fuel flow · lower heating value 43 MJ/kg",
            "ṁ<sub>f</sub> = Q̇ / (0.99 LHV)",
            f(0.99 * d.jetKW) + " / 42570 = " + f(d.fuelRate, 4) + " kg/s",
          );
        break;
      case "turbine":
        html +=
          eq(
            "Shaft coupling · generator η = 0.92",
            "ṁ (h₃ − h₄) = Ẇ<sub>c</sub> + Ẇ<sub>gen</sub>",
            f(d.jetFlow * (st[2].h - st[1].h)) +
              " + " +
              n(d.genKW) +
              " = " +
              f(d.jetFlow * (a.h - b.h)) +
              " kW",
          ) +
          eq(
            "Adiabatic turbine · ideal outlet",
            "T₄ₛ = T₃ − (T₃ − T₄) / ηₜ",
            f(a.T) +
              " − " +
              f(a.T - b.T) +
              " / " +
              f(c.turbineEta) +
              " = " +
              f(a.T - (a.T - b.T) / c.turbineEta) +
              " K",
          );
        break;
      case "nozzle":
        html +=
          eq(
            "Steady flow · exit pressure = ambient",
            "V₅ = √[2 (h₄ − h₅)]",
            "√(2000 × " + f(a.h - b.h) + ") = " + f(d.exitSpeed) + " m/s",
          ) +
          eq(
            "Momentum balance · fuel mass neglected",
            "F = ṁ (V₅ − V₀)",
            f(d.jetFlow) + " × " + f(d.exitSpeed - d.speed) + " = " + f(d.thrust) + " N",
          ) +
          eq(
            "Overall propulsion efficiency",
            "η = F V₀ / (ṁ<sub>f</sub> LHV)",
            d.jetKW
              ? f(d.workKW) + " / " + f(d.jetKW) + " = " + f(d.efficiency * 100) + "%"
              : "No fuel power",
          );
        break;
      case "aux":
        html +=
          eq(
            "Ideal compression · r = max(1, P / P₀)",
            "T₂ₛ = T₀ r<sup>R/cₚ</sup>",
            f(A) + " × " + n(r) + "<sup>0.286</sup> = " + f(d.ideal) + " K",
          ) +
          eq(
            "Actual outlet · isentropic efficiency η",
            "T₂ = T₀ + (T₂ₛ − T₀) / η",
            f(A) + " + " + f(d.ideal - A) + " / " + f(c.eta) + " = " + f(d.hot) + " K",
          ) +
          eq(
            "Steady, adiabatic · negligible Δke and Δpe",
            "Ẇ<sub>in</sub> = ṁ<sub>in</sub> cₚ (T₂ − T₀)",
            f(d.mi, 5) + " × 1.005 × " + f(d.hot - A) + " = " + n(d.kw) + " kW",
          ) +
          eq(
            "Cumulative shaft work · motor η = 0.91",
            "W<sub>in</sub> = ∫ Ẇ<sub>in</sub> dt",
            n(d.W) + " kJ shaft / " + n(d.W / 0.91) + " kJ motor input",
          );
        break;
      case "tank": {
        const z = (c.initial * c.volume) / (R * c.temp);
        html +=
          eq(
            "Mass balance · m₀ = P₀V / (RT₀)",
            "m = m₀ + ∫ (ṁ<sub>in</sub> − ṁ<sub>out</sub>) dt",
            f(z, 4) + " + " + f(d.Min, 4) + " − " + f(d.Mout, 4) + " = " + f(m, 4) + " kg",
          ) +
          eq(
            "Rigid control volume · no boundary work",
            "ΔU = H<sub>in</sub> − H<sub>out</sub> + Q",
            n(d.H) + " − " + n(d.Out) + " + (" + n(d.Q) + ") = " + n(d.du) + " kJ",
          ) +
          eq(
            "Well-mixed gas · U = mcᵥT",
            "T = U / (mcᵥ)",
            n(d.U) + " / (" + f(m, 4) + " × 0.718) = " + f(t) + " K",
          ) +
          eq(
            "Ideal gas · absolute pressure",
            "P = mRT / V",
            f(m, 4) + " × 0.287 × " + f(t) + " / " + n(c.volume) + " = " + f(p) + " kPa",
          ) +
          eq(
            "Wall heat rate · positive into air",
            "Q̇ = UA (T<sub>room</sub> − T)",
            f(c.ua) + " × (" + f(d.room) + " − " + f(t) + ") = " + f(q) + " W",
          );
        break;
      }
      case "payload":
        const enabled = !!d.jetFlow || d.mode === "bench",
          fan = enabled ? clamp(d.u?.fan ?? 0, 0, 1) : 0,
          load = d.u?.sensor && enabled ? 0.5 : 0;
        html +=
          eq(
            "Fan + passive cooling · sink temperature Tᵣ",
            "Q̇<sub>out</sub> = (0.003 + 0.05 C f) (Tₚ − Tᵣ)",
            "C = " + f(c.cooling) + " · fan f = " + f(fan) + " → " + n(d.coolingKW) + " kW",
          ) +
          eq(
            "Lumped capacitance · 1.8 kJ/K",
            "dTₚ / dt = (Ẇ<sub>sensor</sub> − Q̇<sub>out</sub>) / Cₚ",
            "(" + n(load) + " − " + n(d.coolingKW) + ") / 1.8 = " + n((load - d.coolingKW) / 1.8) + " K/s",
          );
        break;
    }
    return (
      html +
      '<p class="vx-note">Air · constant cₚ = 1.005, cᵥ = 0.718, R = 0.287 kJ/(kg·K). P is absolute. ṁ denotes mass flow, h specific enthalpy. Values rounded after calculation.</p></div>'
    );
  }
  function balances(d) {
    const ds =
      1000 *
      d.mi *
      (cp * ((d.hot - d.ambient) / d.T + Math.log(d.T / d.ambient)) - R * Math.log(d.P / d.atm));
    const wall = d.q * (1 / d.T - 1 / d.room);
    const block = (heading, rows) =>
      "<h4>" +
      heading +
      '</h4><div class="vx-readings">' +
      rows.map((p) => reading(...p)).join("") +
      "</div>";
    return (
      block("Tank · cumulative", [
        ["Enthalpy in", d.H, "kJ", 3],
        ["Enthalpy out", d.Out, "kJ", 3],
        ["Wall heat in", d.Q, "kJ", 3],
        ["ΔU", d.du, "kJ", 3],
        ["First law residual", d.err, "J", 5],
        ["Mass residual", d.dm, "kg", 6],
      ]) +
      block("Entropy generation", [
        ["Compression + mixing", ds, "W/K", 4],
        ["Wall + reservoir", wall, "W/K", 4],
        ["Total rate", ds + wall, "W/K", 4],
        ["Integrated", d.S, "J/K", 4],
      ]) +
      '<p class="vx-note">Pneumatic system only. Ṡ<sub>gen</sub> = ṁ<sub>in</sub> [cₚ ((T₂ − T₀)/T + ln(T/T₀)) − R ln(P/P₀)] + Q̇ (1/T − 1/Tᵣ). Inlet 0, discharge 2, tank T, surroundings Tᵣ. Well-mixed outlet.</p>' +
      (d.mode === "bench"
        ? ""
        : block("Engine · fuel to output", [
            ["Fuel input", d.jetKW, "kW"],
            ["Combustor loss", d.lossKW, "kW"],
            ["Thrust power", d.workKW, "kW"],
            ["Exhaust", d.outKW, "kW"],
            ["Generator shaft", d.genKW, "kW", 3],
            ["Net residual", d.energyErr, "kJ", 5],
            ["Ideal Brayton", 100 * d.idealCycle, "%"],
            ["Thrust / fuel power", 100 * d.efficiency, "%"],
          ]) +
          '<p class="vx-note">Ideal air-standard thermal efficiency uses the current compressor ratio. Overall propulsive output also depends on flight speed and exhaust loss.</p>')
    );
  }
  function stations(d, part) {
    const ix = jet.indexOf(part);
    return (
      "<table><thead><tr><th>State</th><th>kPa abs</th><th>K</th><th>kJ/kg</th><th>kJ/kg·K</th></tr></thead><tbody>" +
      (d.stages || [])
        .map(
          (s, i) =>
            '<tr class="' +
            (ix >= 0 && (i === ix || i === ix + 1) ? "vx-active" : "") +
            '" data-part="' +
            jet[Math.max(0, i - 1)] +
            '"><th><button data-part="' +
            jet[Math.max(0, i - 1)] +
            '">' +
            i +
            " " +
            esc(s.name) +
            "</button></th><td>" +
            fmt(s.P, 1) +
            "</td><td>" +
            fmt(s.T, 1) +
            "</td><td>" +
            fmt(s.h, 1) +
            "</td><td>" +
            fmt(s.s, 3) +
            "</td></tr>",
        )
        .join("") +
      '</tbody></table><p class="vx-note">P, T, h, s at jet stations 0–5. Entropy relative to 293.15 K, 101.325 kPa. ' +
      (!d.jetFlow ? "Jet off · no throughflow." : "Select a row or segment to inspect its component.") +
      "</p>"
    );
  }
  function inspector(el, api) {
    const host = document.createElement("div");
    const channels = missionChannels[api.mission];
    host.className = "vx-ui vx-inspector";
    el.replaceChildren(host);
    host.innerHTML =
      '<div class="vx-band"><strong>Inspector</strong><output></output></div>' +
      (api.kit ? "<small>Kit " + esc(api.kit) + "</small>" : "") +
      (channels
        ? '<details class="vx-study"><summary>' + missionNumber(api.mission) +
          ' · Measurements</summary>' + missionInfo(api) +
          channels.map((k) => '<button data-trace="' + k + '">' + metrics[k][0] + "</button>").join("") +
          "</details>"
        : "") +
      '<div class="vx-map">' +
      [jet, ["aux", "tank", "payload"]]
        .map(
          (line) =>
            "<div>" +
            line
              .map((k) => '<button data-part="' + k + '">' + parts[k] + "</button>")
              .join("") +
            "</div>",
        )
        .join("") +
      "</div>" +
      '<div class="vx-tabs">' +
      ["Process", "History", "Balance"]
        .map((name, i) => '<button data-tab="' + i + '">' + name + "</button>")
        .join("") +
      "</div>" +
      '<div class="vx-process"><select aria-label="Process diagram">' +
      options(views, "Ts") +
      '</select><canvas></canvas><p class="vx-note" hidden></p>' +
      '<details class="vx-more"><summary>Station data</summary><div class="vx-stations"></div></details></div>' +
      '<div class="vx-history"><select aria-label="History channel">' +
      options(metrics, "P") +
      '</select><canvas></canvas><p class="vx-note">Drag across the trace to inspect a recorded sample.</p></div>' +
      '<div class="vx-balance"></div><div class="vx-band"><strong></strong><button data-level="1" aria-expanded="false" title="Engineering calculations">Show equations</button></div><div class="vx-explain"></div>';
    const proc = $(host, ".vx-process"),
      hist = $(host, ".vx-history"),
      bal = $(host, ".vx-balance"),
      choice = $(proc, "select"),
      channel = $(hist, "select"),
      plot = $(proc, "canvas"),
      trace = $(hist, "canvas");
    let d,
      rows,
      k = "",
      advanced = false,
      tab = 0;
    function render() {
      if (!d) return;
      $(host, "output").textContent = time(d);
      const c = api.c;
      if (tab === 0) {
        const v = choice.value;
        diagram(plot, v, d, rows, c, k, select, api.seek);
        const note = $(proc, ".vx-note");
        const table = $(proc, ".vx-more");
        table.hidden = ["PV", "map", "flow"].includes(v);
        note.hidden = !table.hidden;
        if (table.hidden) {
          note.textContent = {
            PV: "Fixed volume · zero boundary work. Select a pressure to seek.",
            map: "Shaft power vs. pressure ratio. Select a point to seek.",
            flow: "Storage on the left indicates energy released by the tank.",
          }[v];
        } else if (table.open) {
          $(proc, ".vx-stations").innerHTML = stations(d, k);
        }
      }
      if (tab === 1) {
        history(trace, [{ rows }], channel.value, d.time);
        const current = ["reference", "gain"].includes(channel.value) ? rows[closest(rows, d.time)] : d;
        $(hist, ".vx-note").textContent =
          value(current, channel.value) + " · Drag to seek.";
      }
      if (tab === 2) bal.innerHTML = balances(d);
      const explanationBox = $(host, ".vx-explain");
      explanationBox.innerHTML = explanation(d, c, k, advanced);
      $(host, "[data-level]").hidden = !$(explanationBox, ".vx-calculations");
    }
    function set(k2) {
      if (k === k2) return;
      k = k2;
      const i = jet.indexOf(k),
        pv = ["PV", "map", "flow"].includes(choice.value);
      if (i < 0) choice.value = k === "aux" ? "map" : "PV";
      if (i >= 0 && pv) choice.value = "Ts";
      channel.value = {
        aux: "kw",
        tank: "P",
        payload: "payload",
        intake: "atm",
        compressor: "jetFlow",
        heater: "jetKW",
        turbine: "genKW",
        nozzle: "thrust",
      }[k];
      if (k === "payload") tab = 1;
      else tab = 0;
      if (channels && lessonFor(api.mission)?.component === k) channel.value = channels[0];
      for (const b of $$(host, ".vx-map button")) activeButton(b, b.dataset.part === k);
      $$(host, ".vx-band strong")[1].textContent = parts[k];
      tabs();
    }
    function tabs() {
      [proc, hist, bal].forEach((box, i) => {
        box.hidden = i !== tab;
      });
      $$(host, "[data-tab]").forEach((b, i) => activeButton(b, tab === i));
    }
    function select(id) {
      api.select(id);
      set(id);
      render();
    }
    host.onclick = (e) => {
      const b = e.target.closest("[data-part],[data-tab],[data-level],[data-trace]");
      if (!b) return;
      if (b.dataset.trace) {
        tab = 1;
        tabs();
        channel.value = b.dataset.trace;
        render();
        hist.scrollIntoView({ block: "nearest" });
      }
      if (b.dataset.part) select(b.dataset.part);
      if (b.dataset.tab) {
        tab = +b.dataset.tab;
        tabs();
        render();
      }
      if (b.dataset.level) {
        advanced = !advanced;
        b.textContent = advanced ? "Hide equations" : "Show equations";
        b.setAttribute("aria-expanded", String(advanced));
        render();
      }
    };
    $(proc, ".vx-more").ontoggle = render;
    choice.onchange = channel.onchange = render;
    seekable(trace, (t) => {
      if (rows.length) api.seek(closest(rows, t));
    });
    const observer = new ResizeObserver(render);
    observer.observe(host);
    return {
      update(sample, historyRows, component) {
        d = sample;
        rows = historyRows?.length ? historyRows : [sample];
        set(parts[component] ? component : "tank");
        render();
      },
      destroy() {
        observer.disconnect();
        host.remove();
      },
    };
  }
  // Orthographic projection in a local east, north, up frame. No second GL context.
  const outline = [
    [0, 9],
    [0.7, 6],
    [1, 2],
    [7.6, -3],
    [7.6, -4],
    [0.9, -2],
    [0.75, -5],
    [3, -7],
    [0.3, -6],
    [0, -7],
    [-0.3, -6],
    [-3, -7],
    [-0.75, -5],
    [-0.9, -2],
    [-7.6, -4],
    [-7.6, -3],
    [-1, 2],
    [-0.7, 6],
    [0, 9],
  ];
  function route(canvas, sets, samples, t, orbit) {
    const g = surface(canvas);
    if (!g) return;
    const { w, h, path, label } = g,
      pts = [],
      labels = [];
    const flight = sets.map((r, i) => ({ ...r, i })).filter((r) => !r.isBench);
    let east = Infinity,
      west = -Infinity,
      north = Infinity,
      south = -Infinity,
      high = 0;
    for (const set of flight)
      for (const d of set.rows) {
        east = Math.min(east, d.x);
        west = Math.max(west, d.x);
        north = Math.min(north, -d.z);
        south = Math.max(south, -d.z);
        high = Math.max(high, d.alt);
      }
    if (!flight.length) return;
    const a = orbit.az,
      b = orbit.el,
      cs = Math.cos(a),
      sn = Math.sin(a),
      cb = Math.cos(b),
      sb = Math.sin(b);
    const dx = (west + east) / 2,
      dz = (north + south) / 2;
    const span = Math.max(west - east, south - north, high, 150),
      side = span * 0.62,
      step = side / 4;
    const scale = Math.min(
      (w - 65) / (2 * side * (Math.abs(cs) + Math.abs(sn))),
      (h - 62) / (2 * side * sb * (Math.abs(cs) + Math.abs(sn)) + high * cb),
    );
    function p(x, z, y = 0) {
      return [
        w / 2 + scale * (cs * x - sn * z),
        h / 2 - scale * ((sn * x + cs * z) * sb + (y - high * 0.5) * cb),
      ];
    }
    const proj = (d, y = d.alt) => p(d.x - dx, -d.z - dz, y);
    path([p(-side, -side), p(side, -side), p(side, side), p(-side, side)], "#151515", 1, [], true);
    for (let j = -4; j <= 4; j++) {
      path([p(j * step, -side), p(j * step, side)], grid);
      path([p(-side, j * step), p(side, j * step)], grid);
    }
    label("N", ...p(0, side * 1.13), white);
    label("E", ...p(side * 1.13, 0), white);
    for (const { rows, i } of flight) {
      const d = samples[i],
        line = [],
        floor = [];
      for (const point of rows) {
        const xy = proj(point);
        line.push(xy);
        floor.push(proj(point, 0));
        pts.push([...xy, point.time]);
      }
      const col = colors[i];
      path([...line, ...floor.slice().reverse()], col + "15", 1, [], true);
      path(floor, col + "61", 1, [2, 4]);
      path(line, col + "70", 1.5, dashes[i]);
      path(line.slice(0, closest(rows, t) + 1), col, 2.4, dashes[i]);
      path([proj(d), proj(d, 0)], col, 1.3, [3, 2]);
      g.dot(...proj(d, 0), col, 3);
      // Display symbols are deliberately larger than scale; heading, pitch and bank are recorded.
      const icon = outline.map(([x, z]) => {
        const across = x * Math.cos(d.roll),
          up = -x * Math.sin(d.roll);
        const ahead = z * Math.cos(d.pitch) - up * Math.sin(d.pitch),
          above = z * Math.sin(d.pitch) + up * Math.cos(d.pitch);
        const ex = across * Math.cos(d.heading) + ahead * Math.sin(d.heading),
          nz = ahead * Math.cos(d.heading) - across * Math.sin(d.heading);
        return p(
          d.x - dx + (ex * 2.1) / scale,
          -d.z - dz + (nz * 2.1) / scale,
          d.alt + (above * 2.1) / scale,
        );
      });
      path(icon, col, 1, [], true);
      path(icon, white, 0.7);
      const [u, v] = proj(d),
        x = clamp(u + 31, 35, w - 42);
      const y =
        [-23, 25, -40, 42, -57, 59]
          .map((delta) => v + delta)
          .find(
            (py) =>
              py > 13 &&
              py < h - 10 &&
              labels.every(([lx, ly]) => Math.abs(lx - x) > 72 || Math.abs(ly - py) > 15),
          ) || v - 20;
      labels.push([x, y]);
      label(letter(i) + "  " + fmt(d.alt, 0) + " m", x, y, col);
    }
    label("GRID  " + fmt(step, 0) + " m", 12, 15, muted, "left");
    label("DRAG TO ORBIT", w - 12, 15, muted, "right");
    canvas.pick = (u, v) => {
      let best = 24,
        target = null;
      for (const [x, y, t] of pts) {
        const r = Math.hypot(x - u, y - v);
        if (r < best) {
          best = r;
          target = t;
        }
      }
      return target;
    };
  }
  function csv(run) {
    function flat(obj, prefix = "", out = {}) {
      for (const [k, v] of Object.entries(obj)) {
        if (v && typeof v === "object") flat(v, prefix + k + ".", out);
        else out[prefix + k] = v;
      }
      return out;
    }
    const toRow = (d) => flat({ mission: run.mission, kit: run.kit, config: run.c, ...d });
    const columns = new Set();
    for (const sample of run.rows) for (const field of Object.keys(toRow(sample))) columns.add(field);
    const keys = Array.from(columns);
    const quote = (x) =>
      typeof x === "string"
        ? '"' + (/^[=+@-]/.test(x) ? "'" : "") + x.replaceAll('"', '""') + '"'
        : String(x ?? "");
    const data = [keys.join(",")];
    for (const d of run.rows) {
      const row = toRow(d);
      data.push(keys.map((k) => quote(row[k])).join(","));
    }
    const url = URL.createObjectURL(new Blob([data.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "VECTOR-" + String(run.name).replace(/[^a-z0-9_-]/gi, "_") + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  // The two fixed reference traces are read-only. Branches copy their starting samples.
  let referenceRuns;
  function references() {
    return referenceRuns ??= [0.8, 0.65].map((eta) => {
      const c = { ...Thermo.base, eta },
        u = { ...Thermo.controls, charge: true, fan: 0 },
        f = Flight.start(c, u, "bench"),
        rows = [Flight.sample(f, u)];
      for (let i = 1; i <= 7200; i++) {
        Flight.step(f, c, u, 1 / 60);
        if (i % 15 === 0) rows.push(Flight.sample(f, u));
      }
      return {
        name: "Reference · η " + Math.round(eta * 100) + "%",
        c,
        rows,
        isBench: true,
        outcome: "Simulated ground test",
      };
    });
  }
  function figure(r) {
    if (r.isBench)
      return '<svg viewBox="0 0 100 60"><path d="M2 47h96M11 40h76M15 40v7m67-7v7M23 18V9h18v18h9M37 12h9M31 9V4m-4 0h8" fill="none" stroke="currentColor" stroke-width="2"/><rect x="48" y="15" width="47" height="24" rx="10" fill="currentColor" opacity=".7"/><path stroke="#131313" stroke-width="3" d="M61 15v24m21-24v24"/><circle cx="22" cy="29" r="11" fill="currentColor"/><circle cx="22" cy="29" r="5" fill="#131313"/></svg>';
    const width = r.c.airframe === "range" ? 3.15 : 2.7;
    return (
      '<svg viewBox="0 0 100 60"><g transform="translate(50,31) rotate(0) scale(' +
      width +
      ',3)"><polygon points="' +
      outline.map(([x, z]) => x + "," + -z).join(" ") +
      '" fill="currentColor"/><path d="M0-4v2M-6 2v2m12-2v2" stroke="#131313" stroke-width=".85"/></g></svg>'
    );
  }
  function events({ rows, isBench }) {
    const peaks = [
      ["T", "Peak tank temperature"],
      ["kw", "Peak shaft power"],
      ["P", "Peak tank pressure"],
    ];
    if (!isBench)
      peaks.push(
        ["alt", "Highest altitude"],
        ["jetKW", "Peak fuel power"],
        ["efficiency", "Min. efficiency¹", true],
      );
    const out = [];
    for (const [key, label, min] of peaks) {
      const valid = min ? rows.filter((d) => d.jetKW > 0 && d.speed > 0 && !d.ground) : rows;
      if (!valid.length) continue;
      const d = valid.reduce((a, b) => (min ? (b[key] < a[key] ? b : a) : b[key] > a[key] ? b : a));
      out.push([label, d, value(d, key)]);
    }
    for (const [name, check] of [
      ["First collection", (d) => d.collecting],
      ["Takeoff", (d, a) => a?.ground && !d.ground],
      ["Touchdown", (d, a) => a && !a.ground && d.ground],
      ["First limit", (d) => /limit/.test(d.status)],
      ["First vent", (d) => d.u?.vent],
    ]) {
      const d = rows.find((d, i) => check(d, rows[i - 1]));
      if (d) out.push([name, d, name === "First limit" ? d.status : value(d, "P")]);
    }
    return out.sort((a, b) => a[1].time - b[1].time);
  }
  function trade(sets) {
    if (sets.length < 2) return "Add a second recording to quantify the change in shaft work and stored air.";
    const [a, b] = sets;
    const s = Math.max(a.rows[0].time, b.rows[0].time),
      t = Math.min(last(a.rows).time, last(b.rows).time);
    if (s > t) return "The recordings do not overlap in simulation time.";
    const A = a.rows[closest(a.rows, t)],
      B = b.rows[closest(b.rows, t)];
    const diff = (key, n = 2) => (B[key] - A[key] >= 0 ? "+" : "") + fmt(B[key] - A[key], n);
    const why =
      b.c.eta !== a.c.eta
        ? "At a fixed pressure ratio, lower compressor efficiency increases outlet temperature and work per kilogram."
        : b.c.volume !== a.c.volume
          ? "At equal temperature and mass, pressure is inversely proportional to tank volume."
          : b.c.ua !== a.c.ua
            ? "Larger UA drives temperature toward the surroundings faster, lowering pressure when the gas is hotter than the wall."
            : "Different duty cycles, pressure ratios and heat losses can all change the work required per kilogram.";
    return (
      "<b>B − A at " +
      fmt(t, 1) +
      " s</b> · " +
      diff("W") +
      " kJ shaft work, " +
      diff("M", 4) +
      " kg stored air and " +
      diff("T") +
      " K tank temperature. " +
      why
    );
  }
  function comparison(sets) {
    const final = sets.map((r) => last(r.rows));
    const row = (key, values) =>
      "<tr><th>" + key + "</th>" + values.map((x) => "<td>" + esc(x) + "</td>").join("") + "</tr>";
    const cfg = (name, k, n) =>
      row(
        name,
        sets.map((r) => (typeof r.c[k] === "number" ? fmt(r.c[k], n) : r.c[k])),
      );
    const stat = (k) =>
      row(
        metrics[k][0] + " · " + metrics[k][1],
        final.map((d) => value(d, k, false)),
      );
    return (
      '<table class="vx-compare"><thead>' +
      row(
        "Configuration",
        sets.map((r, i) => letter(i)),
      ) +
      "</thead><tbody>" +
      cfg("Volume · m³", "volume", 3) +
      cfg("Compressor η", "eta") +
      cfg("Flow · kg/s", "flow", 5) +
      cfg("UA · W/K", "ua") +
      cfg("Initial P · kPa abs", "initial") +
      cfg("Initial T · K", "temp") +
      cfg("Inlet P₀ · kPa abs", "inlet", 3) +
      cfg("Inlet T₀ · K", "tin") +
      cfg("Room · K", "room") +
      row(
        "End time · s",
        final.map((d) => fmt(d.time)),
      ) +
      row(
        "Peak tank T · K",
        final.map((d) => fmt(d.peakT)),
      ) +
      ["chargeTime", "P", "T", "M", "W", "E", "Q", "S", "fuelUsed", "sampleTime"].map(stat).join("") +
      (sets.every((r) => r.isBench)
        ? ""
        : cfg("Airframe", "airframe") +
          cfg("Region", "region") +
          cfg("Core pressure ratio", "ratio") +
          cfg("Jet compressor η", "jetEta") +
          cfg("Turbine η", "turbineEta") +
          cfg("Cooling factor", "cooling") +
          cfg("Wind · m/s", "wind") +
          ["distance", "fuel", "payload"].map(stat).join("")) +
      '</tbody></table><p class="vx-note">' +
      trade(sets) +
      "</p>"
    );
  }
  function mount(el, api) {
    const runs = api.runs.filter((r) => r?.rows?.length);
    runs.push(...references());
    const host = document.createElement("section");
    host.className = "vx-ui vx-analyst";
    el.replaceChildren(host);
    const attempt = runs.findIndex((r, i) => i && r.mission === runs[0].mission);
    let ids = runs[0].mission ? (attempt > 0 ? [0, attempt] : [0]) : [0, 1],
      sets = [],
      start,
      end,
      t,
      mode,
      playing = false,
      frame = 0,
      focus = 0,
      ins = null;
    const orbit = { az: -0.68, el: 0.51 };
    host.innerHTML =
      '<div class="vx-wrap"><div class="vx-row"><div class="vx-title"><h1>Lab recorder</h1>' +
      "</div>" +
      '<div class="vx-actions"><button data-action="csv" title="Export run A as CSV">Export CSV</button><button data-action="branch">Resume A here</button><button class="vx-primary" data-action="replay">Replay A</button></div></div>' +
      '<div class="vx-sets"></div><div class="vx-timeline"><button data-action="play">Play</button><output></output><input aria-label="Replay time" type="range" step="any"><small></small><select aria-label="Playback rate">' +
      options({ 0.5: "½×", 1: "1×", 2: "2×", 5: "5×", 10: "10×" }, "1") +
      "</select></div>" +
      '<div class="vx-layout"><div class="vx-field"><div class="vx-tabs"></div><div class="vx-plots"></div></div>' +
      '<div class="vx-side"><div class="vx-tabs"><button data-side="0">Events</button><button data-side="1">Run totals</button><button data-side="2">Inspect</button></div><div class="vx-side-content"></div></div></div></div>';
    const range = $(host, "input"),
      picks = $(host, ".vx-sets"),
      play = $(host, "[data-action=play]"),
      plots = $(host, ".vx-plots"),
      side = $(host, ".vx-side-content");
    $(host, "[data-action=branch]").hidden = !api.branch;
    let currentSide = 0,
      prev = 0;
    function indices() {
      return sets.map((r) => closest(r.rows, t));
    }
    function stop() {
      playing = false;
      play.classList.remove("vx-playing");
      cancelAnimationFrame(frame);
      play.textContent = "Play";
    }
    function seek(s) {
      stop();
      t = clamp(s, start, end);
      draw();
    }
    function draw() {
      const indexes = indices(),
        ds = sets.map((r, i) => r.rows[indexes[i]]);
      range.value = t;
      range.setAttribute("aria-valuetext", fmt(t, 2) + " seconds");
      const branch = $(host, "[data-action=branch]");
      branch.disabled = !!ds[0].crash || (sets[0].isBench && ds[0].time >= sets[0].c.duration - 1e-7);
      branch.title = branch.disabled
        ? "Choose an earlier point to resume"
        : "Continue from the selected sample";
      $(host, "output").textContent = fmt(t, 2) + " s";
      $$(picks, ".vx-summary").forEach((box, i) => {
        const d = ds[i],
          held = t > last(sets[i].rows).time + 0.001 || t < sets[i].rows[0].time - 0.001;
        const symbol = $(box.closest(".vx-source"), "svg g");
        if (symbol)
          symbol.setAttribute(
            "transform",
            "translate(50,31) rotate(" +
              (d.heading * 180) / Math.PI +
              ") scale(" +
              (sets[i].c.airframe === "range" ? 3.15 : 2.7) +
              ",3)",
          );
        box.textContent =
          (held ? "HOLD · " : "") +
          (sets[i].isBench
            ? value(d, "P") + "  /  " + value(d, "T")
            : value(d, "alt") + "  /  " + value(d, "speed"));
      });
      for (const box of $$(plots, ".vx-chart")) {
        const key = $(box, "select").value;
        history($(box, "canvas"), sets, key, t);
        $(box, ".vx-values").innerHTML = ds
          .map(
            (d, i) => '<span style="color:' + colors[i] + '">' + letter(i) + " " + value(d, key, false) + "</span>",
          )
          .join("");
      }
      const map = $(plots, ".vx-route");
      if (map) route(map, sets, ds, t, orbit);
      for (const button of $$(side, ".vx-event"))
        button.classList.toggle("vx-on", +button.dataset.time === ds[focus].time);
      if (ins) ins.update(ds[focus], sets[focus].rows, component);
    }
    function tick(now) {
      if (now - prev < 32) {
        frame = requestAnimationFrame(tick);
        return;
      }
      t = Math.min(end, t + (now - prev) * 0.001 * Number($(host, ".vx-timeline select").value));
      prev = now;
      draw();
      if (t >= end) stop();
      else frame = requestAnimationFrame(tick);
    }
    let component = "tank";
    function renderSide() {
      side.scrollTop = 0;
      if (ins) {
        ins.destroy();
        ins = null;
      }
      $$(host, "[data-side]").forEach((b) =>
        activeButton(b, Number(b.dataset.side) === currentSide),
      );
      if (currentSide === 1) {
        side.innerHTML = comparison(sets);
        return;
      }
      const run = sets[focus];
      side.innerHTML =
        '<div class="vx-focus"' + (sets.length === 1 ? " hidden" : "") + ">" +
        sets
          .map(
            (r, i) =>
              '<button class="' +
              (focus === i ? "vx-on" : "") +
              '" aria-pressed="' + (focus === i) + '" data-focus="' +
              i +
              '">' +
              letter(i) +
              "</button>",
          )
          .join("") +
        "<span>" +
        esc(run.name) +
        '</span></div><div class="vx-record"></div>';
      const record = $(side, ".vx-record");
      if (currentSide === 0) {
        record.innerHTML =
          '<p class="vx-note vx-result">' +
          esc(run.outcome || "Recording") + " · " + run.rows.length + " samples" +
          (run.kit ? " · Kit " + esc(run.kit) : "") + "</p>" +
          events(run)
            .map(
              ([name, d, v]) =>
                '<button class="vx-event" data-time="' +
                d.time +
                '"><small>' +
                time(d) +
                "</small><span>" +
                name +
                "</span><b>" +
                esc(v) +
                "</b></button>",
            )
            .join("") +
          (!run.isBench ? '<p class="vx-note">¹ Airborne with positive airspeed and fuel input.</p>' : "") +
          (missionChannels[run.mission]
            ? '<details class="vx-more"><summary>' + missionNumber(run.mission) + ' notes</summary>' +
              missionInfo(run, !!api.focusMission) + "</details>" : "") +
          (sets.length > 1 ? '<details class="vx-more"><summary>Compare A and B</summary><p class="vx-note">' +
            trade(sets) + "</p></details>" : "");
      } else {
        const part = lessonFor(run.mission)?.component;
        component = run.isBench ? "tank" : parts[part] ? part : "compressor";
        ins = inspector(record, {
          c: run.c,
          mission: run.mission,
          kit: run.kit,
          select: (k) => (component = k),
          seek: (i) => seek(run.rows[i].time),
        });
      }
    }
    function panel(selection) {
      const keys = selection || [
        ["alt", "speed"],
        ["P", "T", "M", "W"],
        ["kw", "E", "Q", "S"],
        ["fuelUsed", "thrust", "efficiency", "payload"],
        missionChannels[sets[0].mission],
      ][mode];
      $$(host, "[data-mode]").forEach((b) => activeButton(b, +b.dataset.mode === mode));
      plots.innerHTML =
        (mode === 0 ? '<canvas class="vx-route" aria-label="3D trajectory"></canvas>' : "") +
        keys
          .map(
            (k) =>
              '<div class="vx-chart"><select aria-label="Telemetry channel">' +
              options(metrics, k) +
              '</select><div class="vx-values"></div><canvas></canvas></div>',
          )
          .join("");
      $$(plots, ".vx-chart canvas").forEach((c) => seekable(c, seek));
      $$(plots, "select").forEach((s) => (s.onchange = draw));
      const map = $(plots, ".vx-route");
      if (map) {
        let origin;
        map.onpointerdown = (e) => {
          map.setPointerCapture(e.pointerId);
          origin = [e.clientX, e.clientY, orbit.az, orbit.el];
        };
        map.onpointermove = (e) => {
          if (map.hasPointerCapture(e.pointerId)) {
            orbit.az = origin[2] + (e.clientX - origin[0]) * 0.009;
            orbit.el = clamp(origin[3] + (e.clientY - origin[1]) * 0.009, 0.12, 1.56);
            draw();
          }
        };
        map.onpointerup = (e) => {
          if (Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) < 5 && map.pick) {
            const r = map.getBoundingClientRect(),
              s = map.pick(e.clientX - r.left, e.clientY - r.top);
            if (s !== null) seek(s);
          }
        };
      }
      draw();
    }
    function setup(keepView = false) {
      stop();
      const selected = keepView ? $$(plots, "select").map((s) => s.value) : null;
      const oldMode = mode;
      sets = ids.map((id) => runs[id]);
      focus = 0;
      start = Math.min(...sets.map((r) => r.rows[0].time));
      end = Math.max(...sets.map((r) => last(r.rows).time));
      t = keepView ? clamp(t, start, end) : last(sets[0].rows).time;
      range.min = start;
      range.max = end;
      play.disabled = end <= start;

      $(host, ".vx-timeline small").textContent = "/ " + fmt(end, 1) + " s";
      picks.innerHTML =
        sets
          .map(
            (r, i) =>
              '<div class="vx-source" style="--key:' +
              colors[i] +
              '"><b>' +
              letter(i) +
              "</b>" +
              figure(r) +
              '<div><select aria-label="Run ' +
              letter(i) +
              '">' +
              runs
                .map(
                  (s, j) =>
                    '<option value="' +
                    j +
                    '" ' +
                    (ids[i] === j ? "selected" : "") +
                    ">" +
                    esc(s.name) + (s.kit && !s.name.includes(s.kit) ? " / Kit " + esc(s.kit) : "") +
                    "</option>",
                )
                .join("") +
              '</select><div class="vx-summary"></div></div>' +
              (i ? '<button data-remove="' + i + '" title="Remove from comparison">×</button>' : "") +
              "</div>",
          )
          .join("") +
        (sets.length < Math.min(3, runs.length) ? '<button data-action="add">+ Compare</button>' : "");
      $$(picks, "select").forEach(
        (s, i) =>
          (s.onchange = () => {
            const j = ids.indexOf(+s.value);
            if (j >= 0) ids[j] = ids[i];
            ids[i] = +s.value;
            setup(i !== 0 && j !== 0);
            $$(picks,"select")[i]?.focus({preventScroll:true});
          }),
      );
      const bench = sets.every((r) => r.isBench);
      const id = sets[0].mission;
      const modes = ["Trajectory", "Pneumatics", "Energy", "Aircraft"];
      if (missionChannels[id]) modes.push(missionNumber(id));
      if (!keepView || (bench && (mode === 0 || mode === 3))) mode = missionChannels[id] ? 4 : bench ? 1 : 0;
      $(host, ".vx-field .vx-tabs").innerHTML = modes
        .map((label, i) =>
          bench && (i === 0 || i === 3) ? "" : '<button data-mode="' + i + '">' + label + "</button>",
        )
        .join("");
      renderSide();
      panel(oldMode === mode ? selected : null);
    }
    range.title = "Use the arrow keys to move one sample";
    range.oninput = () => seek(+range.value);
    // Precisely scrub independent runs without requiring fine pointer control.
    range.onkeydown = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const dir = {ArrowLeft:-1, ArrowRight:1, ArrowUp:1, ArrowDown:-1}[e.key];
      if (!dir) return;
      e.preventDefault();
      const choices = sets.map(({rows}) => {
        let i = closest(rows, t);
        if (dir * (rows[i].time - t) < 1e-7) i += dir;
        return rows[i]?.time ?? (dir > 0 ? end : start);
      });
      seek(dir > 0 ? Math.min(...choices) : Math.max(...choices));
    };
    host.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const a = b.dataset;
      if (a.action === "play") {
        if (playing) stop();
        else {
          playing = true;
          play.classList.add("vx-playing");
          play.textContent = "Pause";
          if (t >= end) t = start;
          prev = performance.now();
          frame = requestAnimationFrame(tick);
        }
      }
      if (a.action === "add") {
        const next = runs.findIndex((r, i) => r.mission === sets[0].mission && !ids.includes(i));
        ids.push(next < 0 ? runs.findIndex((_, i) => !ids.includes(i)) : next);
        setup(true);
        $$(picks,"select")[ids.length-1]?.focus({preventScroll:true});
      }
      if (a.remove) {
        ids.splice(+a.remove, 1);
        setup(true);
        $$(picks,"select")[Math.min(+a.remove,ids.length-1)]?.focus({preventScroll:true});
      }
      if (a.mode) {
        mode = +a.mode;
        panel();
      }
      if (a.time) seek(+a.time);
      if (a.focus || a.side) {
        if (a.focus) focus = +a.focus;
        if (a.side) currentSide = +a.side;
        renderSide();
        if (a.focus) $(side, '[data-focus="'+focus+'"]')?.focus({preventScroll:true});
        draw();
      }
      if (a.action === "csv") csv(sets[0]);
      if (a.action === "mission") {
        stop();
        api.focusMission(sets[focus].mission);
      }
      if (a.action === "replay" || a.action === "branch") {
        stop();
        api[a.action](sets[0], indices()[0]);
      }
    };
    setup();
    const resize = new ResizeObserver(draw);
    resize.observe(plots);
    return () => {
      stop();
      resize.disconnect();
      ins?.destroy();
      host.remove();
    };
  }
  globalThis.Analytics = { mount, inspector };
})();
