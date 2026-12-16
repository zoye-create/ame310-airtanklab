/* Read-only SI instrumentation and projected callouts. No dynamics here. */
globalThis.Instruments = (() => {
  const overlay = document.querySelector("#overlay"),
    g = overlay.getContext("2d"),
    white = "#ffffff",
    grey = "#cfd0d0",
    black = "#101112eb";
  const rad = Math.PI / 180;
  function line(x, y, a, b, col = white, width = 1) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(a, b);
    g.lineWidth = width;
    g.strokeStyle = col;
    g.stroke();
  }
  function text(x, y, t, col = white, size = 12, align = "center") {
    g.fillStyle = col;
    g.font = size + "px Plex,monospace";
    g.textAlign = align;
    g.textBaseline = "middle";
    g.fillText(t, x, y);
  }
  function box(x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  function ring(x, y, r, c) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.strokeStyle = c;
    g.stroke();
  }
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const degree = (n) => String((Math.round(n) + 360) % 360).padStart(3, "0");

  // Fit the route, runway, aircraft and goal in the same north-up projection.
  function map(s, w, h) {
    const { f, p, rows, inspection } = s;
    const track = rows.filter((d) => d.time <= f.time);
    const gate = p?.target;
    const left = inspection || w < 760 ? 8 : w <= 1100 ? 286 : 324;
    const right = inspection ? Math.min(380, w * 0.39) : w < 760 ? 8 : 214;
    const top = w < 590 ? h * 0.3 + 99 : s.running ? 133 : 220;
    const side = Math.floor(Math.min(w - left - right, h - top - (w < 590 ? 290 : 153)));
    if (side < 70) return;
    const x = Math.floor((w + left - right - side) / 2);
    const y = Math.floor((h + top - side - (w < 590 ? 290 : 153)) / 2);
    let west = 0,
      east = 0,
      north = -3200,
      south = 0;
    function include(d, r = 0) {
      west = Math.min(d.x - r, west);
      east = Math.max(d.x + r, east);
      north = Math.min(d.z - r, north);
      south = Math.max(d.z + r, south);
    }
    track.forEach((d) => include(d));
    include(f);
    if (gate) include(gate, gate.radius);
    const scale = (side * 0.68) / Math.max(east - west, south - north);
    const X = (n) => x + side / 2 + (n - (east + west) / 2) * scale;
    const Y = (n) => y + side / 2 + (n - (north + south) / 2) * scale;
    const grid = 10 ** Math.round(Math.log10(42 / scale));
    const spacing = grid * scale < 24 ? 2 * grid : grid * scale > 68 ? grid / 2 : grid;
    g.save();
    g.beginPath();
    g.rect(x, y, side, side);
    g.clip();
    box(x, y, side, side, "#0e0f10f5");
    for (let n = Math.floor((x - X(0)) / (spacing * scale)); X(n * spacing) < x + side; n++)
      line(X(n * spacing), y, X(n * spacing), y + side, "#ffffff26");
    for (let n = Math.floor((y - Y(0)) / (spacing * scale)); Y(n * spacing) < y + side; n++)
      line(x, Y(n * spacing), x + side, Y(n * spacing), "#ffffff26");
    line(X(0), Y(0), X(0), Y(-3200), "#777", 8);
    g.setLineDash([5, 4]);
    line(X(0), Y(0), X(0), Y(-3200), white);
    g.setLineDash([]);
    text(X(0) + 12, Y(-650), "RWY 36", grey, 11, "left");
    if (gate) {
      const gx = X(gate.x),
        gy = Y(gate.z),
        radius = Math.max(5, scale * gate.radius);
      ring(gx, gy, radius, white);
      g.fillStyle = "#fff2";
      g.fill();
      text(gx, gy - radius - 10, "GATE", white, 11);
    }
    g.beginPath();
    for (let d of track) g.lineTo(X(d.x), Y(d.z));
    g.lineTo(X(f.x), Y(f.z));
    g.lineWidth = 2;
    g.strokeStyle = white;
    g.stroke();
    if (side > 185) {
      text(x + 12, y + 16, "N ↑   GRID " + spacing + " m", grey, 11, "left");
      text(
        x + 12,
        y + side - 16,
        "E " + Math.round(f.x) + "   N " + Math.round(-f.z) + " m",
        white,
        12,
        "left",
      );
    }
    g.translate(X(f.x), Y(f.z));
    g.rotate(f.heading);
    g.beginPath();
    g.moveTo(0, -14);
    g.lineTo(10, 10);
    g.lineTo(0, 6);
    g.lineTo(-10, 10);
    g.closePath();
    g.strokeStyle = black;
    g.stroke();
    g.fillStyle = white;
    g.fill();
    g.restore();
  }

  function headingTape(x, heading, w) {
    const half = Math.min(185, x - (w < 1101 ? 288 : 324));
    if (half < 84) return;
    const base = Math.round(heading);
    box(x - half, 61, half * 2, 42, "#0e0f10cb");
    for (let n = base - 28; n <= base + 28; n++) {
      const dx = Math.round((n - heading) * 7);
      if (Math.abs(dx) > half - 5) continue;
      const major = n % 10 === 0;
      line(x + dx + 0.5, 98, x + dx + 0.5, major ? 87 : n % 5 === 0 ? 90 : 94, major ? white : grey);
      if (major && Math.abs(dx) > 38 && Math.abs(dx) < half - 14) text(x + dx, 76, degree(n), white, 12);
    }
    box(x - 24, 64, 48, 22, white);
    text(x, 75, degree(heading) + "°", "#080808", 15);
    g.beginPath();
    g.moveTo(x - 5, 86);
    g.lineTo(x, 93);
    g.lineTo(x + 5, 86);
    g.fillStyle = white;
    g.fill();
  }

  function attitude(f, x, y, h, showBank, focal) {
    g.save();
    g.translate(x, y);
    // Fit the ladder and bank index inside the combiner, even in a turn.
    const radius = Math.min(145, h * 0.18, focal * 0.246);
    const bottom = focal * 0.15;
    g.beginPath();
    g.rect(-0.302 * focal, -0.267 * focal, 0.604 * focal, 0.267 * focal + bottom);
    g.clip();
    if (showBank && radius > 100) {
      for (const angle of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
        g.save();
        g.rotate(angle * rad);
        line(0, -radius, 0, -radius + (angle % 30 ? 5 : 11), white, 1.5);
        g.restore();
      }
      g.save();
      g.rotate(-f.roll);
      line(-5, 15 - radius, 0, 8 - radius, white, 2);
      line(5, 15 - radius, 0, 8 - radius, white, 2);
      g.restore();
    }
    g.rotate(-f.roll);

    for (let j = -85; j <= 85; j += 5) {
      const delta = f.pitch - j * rad;
      if (Math.abs(delta) > 0.25) continue;
      const dy = focal * Math.tan(delta);
      if (Math.abs(dy) > radius - 27) continue;
      if (dy * Math.cos(f.roll) - Math.abs(Math.sin(f.roll)) * 28 > bottom - 8) continue;
      const half = showBank ? (j === 0 ? 105 : 64) : 56;
      for (let sign of [-1, 1]) {
        g.setLineDash(j < 0 ? [6, 4] : []);
        line(sign * half, dy, sign * 30, dy, white, 1.5);
        g.setLineDash([]);
        if (j) line(sign * half, dy, sign * half, dy + Math.sign(j) * 6, white, 1.5);
        text(sign * (half + 17), dy, j, white, 12);
      }
    }
    g.restore();
  }
  let wasMap = false;
  function draw(s, now) {
    // Release the clipped map layer even if the next view has no annotations.
    if (wasMap && s.view !== "map") overlay.width = 0;
    wasMap = s.view === "map";
    const w = innerWidth,
      h = innerHeight - 60,
      ratio = Math.min(devicePixelRatio, 1.5);
    if (overlay.width !== Math.round(w * ratio) || overlay.height !== Math.round(h * ratio)) {
      overlay.width = Math.round(w * ratio);
      overlay.height = Math.round(h * ratio);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    g.clearRect(0, 0, w, h);
    if (s.home || s.view === "install") return;
    const { f, view: v, p, inspection } = s;
    if (v === "map") return map(s, w, h);
    const x = w * 0.5,
      y = h * 0.425;
    if (!s.bench && !inspection && ["chase", "cockpit"].includes(v)) {
      g.save();
      if (!s.running || s.stand || s.ended) headingTape(x, f.heading / rad, w);
      g.shadowBlur = 2;
      g.shadowColor = "#000";
      g.shadowOffsetY = 1;
      const focal = v === "cockpit" ? Optics.pilotFocal(h) : 1;
      if (focal && v === "cockpit" && w > 590) attitude(f, x, y, h, !s.m, focal);
      if (focal) {
        const cy = v === "cockpit" ? y : h * 0.39;
        line(x - 26, cy, x - 7, cy, white, 2);
        line(x + 7, cy, x + 26, cy, white, 2);
        line(x, cy - 13, x, cy - 7, white, 2);
        ring(x, cy, 6, white);
      }
      g.restore();
    }
    const guided = s.m && globalThis.Guidance && (v === "chase" || v === "cockpit");
    if (!inspection && !guided && p?.target && ["chase", "orbit", "ground", "cinema", "wing"].includes(v)) {
      const t = p.target,
        a = Optics.project(t),
        dist = Math.hypot(f.x - t.x, f.z - t.z);
      if (a && dist > 150) {
        let [xx, yy] = a;
        xx = clamp(xx, w > 815 ? 335 : 65, w - (w > 815 ? 260 : 65));
        const cue = document.getElementById("lessonCue");
        const cueEnd = cue && !cue.hidden ? cue.offsetTop + cue.offsetHeight : 0;
        yy = clamp(yy, Math.max(145, cueEnd + 20), h - 130);
        g.save();
        g.translate(xx, yy);
        g.rotate(Math.PI * 0.25);
        g.strokeStyle = white;
        g.lineWidth = 2;
        g.strokeRect(-9, -9, 18, 18);
        g.restore();
        box(xx - 46, yy + 17, 92, 22, black);
        text(xx, yy + 28, (dist / 1000).toFixed(2) + " km", white);
      }
    }
    if (["xray", "engine", "exploded", "thermal", "energy", "bench"].includes(v) && w > 850) {
      const keys = ["intake", "compressor", "heater", "turbine", "nozzle", "aux", "tank", "payload"];
      const names = ["INLET", "COMP", "HEAT", "TURB", "EXIT", "PUMP", "TANK", "OPTICS"];
      const d = f.d;
      let a = keys
        .map((k, i) => ({ xy: Optics.project(k), i }))
        .filter(
          (e) =>
            e.xy &&
            (v === "bench"
              ? e.i >= 5
              : v === "engine"
                ? e.i < 5
                : v === "exploded"
                  ? keys.indexOf(s.component) >= 5 === e.i >= 5
                  : true),
        )
        .sort((a, b) => a.xy[0] - b.xy[0]);
      const width = w - (inspection ? Math.min(w * 0.39, 380) : 0);
      const left = inspection ? 16 : w <= 1100 ? 280 : 320;
      const right = width - (inspection ? 16 : s.bench ? 266 : 220);
      const span = Math.min(right - left, 115 * a.length);
      const step = span / a.length;
      const stagger = step < 76;
      const cue = document.getElementById("lessonCue");
      const minTop = !inspection && cue && cue.offsetHeight ? cue.offsetTop + cue.offsetHeight + 27 : 123;
      a.forEach(({ xy: [xx, yy], i }, n) => {
        if (xx < 0 || xx > width || yy < 0 || yy > h) return;
        const label = Math.round((left + right - span) / 2 + (n + 0.5) * step);
        const top = Math.round(Math.max(minTop, h * 0.17)) + (stagger && n % 2 ? 44 : 0);
        const on = s.component === keys[i];
        const color = on ? "#080808" : white;
        line(xx, yy, label, top + 18, "#0007", 2.5);
        line(xx, yy, label, top + 18, "#fffd");
        box(xx - 3, yy - 3, 6, 6, black);
        box(xx - 2, yy - 2, 4, 4, white);
        box(label - 34, top - 18, 68, 36, on ? white : black);
        text(label, top - 7, names[i], on ? color : grey, 11);
        text(
          label,
          top + 8,
          Math.round(i < 5 ? d.stages[i + 1].T : [d.hot, d.T, d.payload][i - 5]) + " K",
          color,
          12,
        );
      });
    }
  }
  function traces(canvas, s) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w <= 0 || h <= 0) return;
    const t = canvas.getContext("2d");
    if (canvas.width !== 2 * w || canvas.height !== 2 * h) {
      canvas.width = 2 * w;
      canvas.height = 2 * h;
      t.scale(2, 2);
    }
    t.clearRect(0, 0, w, h);
    const data = s.rows.filter((d) => d.time < s.f.time);
    if (s.f.d) data.push(Flight.sample(s.f, s.u));
    if (!data.length) return;
    const width = w / 3;
    const compact = width < 196;
    const tiny = width < 155;
    const duration = Math.max(0.01, s.f.time);
    const label = (msg, x, y, align = "left", font = "11px Plex, monospace", color = grey) => {
      t.fillStyle = color;
      t.textAlign = align;
      t.font = font;
      t.fillText(msg, x, y);
    };
    for (const [i, [key, name, unit, digits]] of [
      ["P", "Pressure", "kPa", 1],
      ["T", "Temperature", "K", 1],
      ["M", "Mass", "kg", 4],
    ].entries()) {
      const value = data.at(-1)[key];
      let min = value,
        max = value;
      for (const row of data) {
        min = Math.min(min, row[key]);
        max = Math.max(max, row[key]);
      }
      // Round limits outwards. A flat signal still has a non-zero span.
      const precision = 10 ** digits;
      const step = Math.max(1 / precision, 10 ** Math.floor(Math.log10((max - min) / 4)));
      const low = Math.floor(min / step) * step - step,
        high = Math.ceil(max / step) * step + step;
      const x = Math.round(i * width),
        left = x + (tiny ? 8 : i === 2 ? 56 : 49);
      const right = Math.round((i + 1) * width) - 12,
        top = tiny ? 47 : 39,
        bottom = h - 23;
      const X = (time) => left + ((right - left) * time) / duration;
      const Y = (val) => bottom - ((bottom - top) * (val - low)) / (high - low);
      if (i) {
        t.fillStyle = "#ffffff38";
        t.fillRect(x, 10, 1, h - 20);
      }
      const heading = compact ? ["P", "T", "m"][i] : name;
      label(heading + " / " + unit, x + 10, tiny ? 15 : 22, "left", "12px Plex, monospace");
      label(
        value.toFixed(digits),
        right,
        tiny ? 35 : 23,
        "right",
        compact ? "16px Plex, monospace" : "19px Plex, monospace",
        white,
      );
      if (!tiny) {
        label(high.toFixed(digits), left - 6, top + 4, "right");
        label(low.toFixed(digits), left - 6, bottom + 3, "right");
      }
      label("0 s", left, h - 6);
      label(s.f.time.toFixed(1) + " s", right, h - 6, "right");
      t.fillStyle = "#ffffff23";
      for (let j = 0; j <= 4; j++) {
        t.fillRect(Math.round(left + ((right - left) * j) / 4), top, 1, bottom - top);
        t.fillRect(left, Math.round(top + ((bottom - top) * j) / 4), right - left, 1);
      }
      t.beginPath();
      for (const row of data) t.lineTo(X(row.time), Y(row[key]));
      t.lineWidth = 1.8;
      t.strokeStyle = white;
      t.stroke();
      t.lineTo(X(s.f.time), bottom);
      t.lineTo(X(data[0].time), bottom);
      t.fillStyle = "#ffffff10";
      t.fill();
      t.beginPath();
      t.arc(X(s.f.time), Y(value), 3, 0, Math.PI * 2);
      t.fillStyle = white;
      t.fill();
    }
  }
  return { draw, traces };
})();
