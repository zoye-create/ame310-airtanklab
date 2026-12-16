/* Midterm 1 Q15. Linear P–V scales preserve geometric work area.
   The problem specifies expansion only. The return animation resets the crank
   without assigning an unmodeled compression path, heat rate or gas pressure. */
(() => {
  const TAU = 2 * Math.PI,
    V2 = 1200,
    slow = 48,
    cx = 181, cy = 283, head = 45, wristOffset = 27, depth = 134;
  const cycles = new WeakMap();
  const pale = "#eef5f7",
    dim = "#abc0c9",
    dark = "#081219",
    cyan = "#68e9d9",
    amber = "#ffb26e";
  const chrome = ["#223340", "#899fa9", "#ecf1f3", "#a8bec9", "#415460", "#1b2d39", "#546c79"];
  const bronze = ["#582b14", "#f7c88b", "#fddeab", "#d8853e", "#814224", "#381a0c"];
  const blue = ["#1b3040", "#46697c", "#9cbccc", "#567d94", "#21384a", "#111d2b"];
  const clamp = (a, b, z) => Math.max(a, Math.min(b, z));
  function linkage(clearance) {
    const throwPx = depth * (V2 - clearance) / (2 * V2);
    return { throwPx, length: cy - head - wristOffset - depth + throwPx };
  }
  // Invert the slider-crank triangle on its downstroke. A straight volume
  // slider is not a linear crank angle, especially near either dead center.
  function phaseForVolume({ volume }, cm3) {
    if (cm3 <= volume) return 0;
    if (cm3 >= V2) return 0.5;
    const { throwPx: r, length: l } = linkage(volume);
    const d = cy - wristOffset - head - depth * cm3 / V2;
    return Math.acos(clamp(-1, 1, (d * d + r * r - l * l) / (2 * d * r))) / TAU;
  }
  function drawMotor(g, settings, t, phase) {
    const { pressure: P1, volume: V1, rate, work, power } = settings;
    let state = cycles.get(g);
    const inspecting = Number.isFinite(phase);
    if (!state || t < state.time) state = { angle: (TAU * t * rate) / slow, time: t };
    state.angle = inspecting
      ? TAU * clamp(0, 1, phase)
      : (state.angle + (TAU * (t - state.time) * rate) / slow) % TAU;
    state.time = t;
    cycles.set(g, state);
    const a = state.angle,
      active = a <= Math.PI;
    // Fixed bore with adjustable clearance. The crank radius accounts for
    // the swept volume. Link length is constant at every angle.
    const {throwPx, length: L} = linkage(V1);
    const u = Math.sin(a) * throwPx,
      v = -Math.cos(a) * throwPx;
    const crankY = cy + v,
      wrist = crankY - Math.sqrt(L * L - u * u),
      crown = wrist - wristOffset;
    const V = clamp(V1, V2, ((crown - head) * V2) / depth);
    const P = (x) => P1 * Math.pow(V1 / x, 1.5);
    const pressure = active ? P(V) : null;
    const area = active ? clamp(0, work, 2 * (P1 * V1 - pressure * V)) : work;
    state.readout = {phase: a / TAU, volume: V, pressure, area, expanding: active, crown};
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    function ramp(x, y, X, Y, colors = chrome) {
      const k = g.createLinearGradient(x, y, X, Y);
      colors.forEach((c, n) => k.addColorStop(n / (colors.length - 1), c));
      return k;
    }
    function paint(color, stroke, width = 1) {
      if (color) {
        g.fillStyle = color;
        g.fill();
      }
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = width;
        g.stroke();
      }
    }
    function rect(x, y, w, h, r, c, s, width) {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      paint(c, s, width);
    }
    function circle(x, y, r, c, s, width) {
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      paint(c, s, width);
    }
    function path(points, fill, line, width = 1, close = false) {
      g.beginPath();
      for (const [x, y] of points) g.lineTo(x, y);
      if (close) g.closePath();
      paint(fill, line, width);
    }
    const line = (x, y, X, Y, c, w = 1) =>
      path(
        [
          [x, y],
          [X, Y],
        ],
        null,
        c,
        w,
      );
    function text(x, y, str, col = pale, size = 18, weight = 500, align = "left") {
      g.textAlign = align;
      g.textBaseline = "middle";
      g.font = weight + " " + size + "px Helvetica,Arial,sans-serif";
      g.fillStyle = col;
      g.fillText(str, x, y);
    }
    function bolt(x, y, r = 4) {
      circle(x, y, r + 1, dark);
      circle(x, y, r, ramp(x - r, y - r, x + r, y + r));
      path(
        Array.from({ length: 6 }, (_, j) => [
          x + 0.54 * r * Math.cos((TAU * j) / 6),
          y + 0.54 * r * Math.sin((TAU * j) / 6),
        ]),
        dark,
        null,
        0,
        true,
      );
    }
    function bearing(x, y, r) {
      circle(x, y, r + 1, dark);
      circle(x, y, r, ramp(x - r, y - r, x + r, y + r));
      circle(x, y, r * 0.77, ramp(x + r, y - r, x - r, y + r, bronze), dark);
      circle(x, y, r * 0.56, ramp(x + r, y + r, x - r, y - r, blue), dark);
      circle(x, y, r * 0.34, dark);
    }
    function housing() {
      // Cast housing, lower window and rear backing plate.
      path(
        [
          [cx - 106, 183],
          [cx + 106, 183],
          [cx + 108, 241],
          [cx + 88, 313],
          [cx + 62, 360],
          [cx + 41, 375],
          [cx - 41, 375],
          [cx - 62, 360],
          [cx - 88, 313],
          [cx - 108, 241],
        ],
        ramp(cx - 108, 0, cx + 108, 0, blue),
        "#849faa",
        1.4,
        true,
      );
      rect(cx - 88, 151, 176, 205, 63, "#101f2b", "#091116", 5);
      circle(cx, cy, 91, "#182c37", "#859eae", 2);
      circle(
        cx,
        cy,
        84,
        ramp(cx - 84, cy - 84, cx + 84, cy + 84, ["#07131c", "#1b303d", "#08121a"]),
        "#071015",
        2,
      );
      for (let j = 0; j < 32; j++) {
        let b = (j / 32) * TAU;
        if (j % 4 === 0) bolt(cx + 87 * Math.cos(b), cy + 87 * Math.sin(b), 3);
        else
          line(
            cx + 85 * Math.cos(b),
            cy + 85 * Math.sin(b),
            cx + 88 * Math.cos(b),
            cy + 88 * Math.sin(b),
            "#557888",
            1.4,
          );
      }
      for (let side of [-1, 1]) {
        const x = cx + side * 99;
        bolt(x, 239, 5);
        for (let j = 0; j < 4; j++)
          line(
            cx + side * (94 - j * 3.5),
            254 + j * 12,
            cx + side * (92 - j * 3.5),
            260 + j * 12,
            "#0b1d2a",
            4,
          );
      }
      rect(
        cx - 84,
        head,
        168,
        188,
        3,
        ramp(cx - 84, 0, cx + 84, 0, ["#152e40", "#0a171f", "#061117", "#07131a", "#1b3342"]),
      );
      for (let j = 0; j < 10; j++)
        line(cx - 78, head + 10 + j * 17, cx + 78, head + 10 + j * 17, "#91becc12");
      for (const side of [-1, 1]) {
        const x = cx + side * 94;
        for (let j = 0; j < 11; j++) {
          const y = 61 + j * 12;
          rect(x - 23, y, 46, 8, 2, ramp(0, y, 0, y + 8, blue), dark);
        }
        rect(x - 12, 38, 24, 176, 3, ramp(x - 12, 0, x + 12, 0), dark);
        rect(x + side * 11 - 3, 49, 6, 137, 1, ramp(0, 49, 0, 186, ["#1c2830", "#090f14", "#506776"]));
        line(x - side * 10, 50, x - side * 10, 207, "#8eabb8", 2);
        for (let j = 0; j < 14; j++) {
          const y = 52 + j * 11;
          line(x - 8, y + 8, x, y, "#1627369c", 1.1);
        }
        rect(x - 17, 188, 34, 25, 4, ramp(x - 17, 0, x + 17, 0, blue), dark);
        bolt(x, 201, 6);
      }
      rect(cx - 117, 24, 234, 21, 5, ramp(0, 24, 0, 45), dark);
      rect(cx - 87, 42, 174, 4, 1, "#342424");
      for (let side of [-1, 1]) {
        let x = cx + side * 97;
        rect(x - 9, 16, 18, 10, 2, ramp(x - 9, 0, x + 9, 0), dark);
        bolt(x, 34, 6);
        x = cx + side * 47;
        rect(x - 19, 30, 38, 14, 3, ramp(x - 19, 0, x + 19, 0, blue), dark);
        line(x - 15, 43, x + 15, 43, pale, 2);
      }
      rect(cx - 10, 12, 20, 31, 3, ramp(cx - 10, 0, cx + 10, 0, bronze), dark);
      for (let j = 0; j < 4; j++) line(cx - 10, 17 + 5 * j, cx + 10, 17 + 5 * j, "#422b1a", 1.3);
      // Stroke scale on the outer wall, keyed to the moving piston crown.
      const start = head + (depth * V1) / V2;
      for (let j = 0; j <= 12; j++) {
        const y = start + ((head + depth - start) * j) / 12;
        line(32, y, j % 3 ? 39 : 46, y, j % 3 ? "#45606e" : dim, 1.7);
      }
      line(25, start, 25, head + depth, "#31424c", 3);
      line(25, start, 25, crown, active ? amber : cyan, 3);
      path(
        [
          [52, crown],
          [42, crown - 5],
          [42, crown + 5],
        ],
        active ? amber : cyan,
        null,
        0,
        true,
      );
    }
    function chamber() {
      const h = crown - head;
      // Color identifies the occupied volume, not the value of a thermodynamic
      // variable. Keep this layer throughout the crank return. During expansion
      // the highlight follows the ideal-gas temperature ratio T/T₁=(V₁/V)^0.5.
      // On return, ease the highlight between its end values for the next loop.
      // No pressure, temperature or return work is computed on that half-turn.
      const mix = (x) => {
        x = clamp(0, 1, x);
        return x * x * (3 - 2 * x);
      };
      const endGlow = Math.sqrt(V1 / V2);
      const glow = active
        ? Math.sqrt(V1 / V)
        : endGlow + (1 - endGlow) * mix((a - Math.PI * 1.73) / (Math.PI * 0.27));
      const power = clamp(0, 1, glow * Math.sqrt(P1 / 3));
      const open = mix((h - 7) / 32);
      const half = 82;
      const x0 = cx - half, x1 = cx + half;
      g.save();
      g.beginPath();
      g.rect(x0, head, 2 * half, h);
      g.clip();
      const coat = (fill, opacity = 1) => {
        g.globalAlpha = opacity;
        g.fillStyle = fill;
        g.fillRect(x0, head, 2 * half, h);
      };
      coat(ramp(0, head, 0, crown, ["#bc2916", "#ad2419", "#86191a", "#5f1819"]));
      // An illuminated central lobe, always clipped to the instantaneous bore.
      g.save();
      g.translate(cx, head);
      g.scale(1, h / 96);
      const bloom = g.createRadialGradient(0, -9, 1, 0, -9, 112);
      bloom.addColorStop(0, "#fff4b3");
      bloom.addColorStop(0.27, "#ff981d");
      bloom.addColorStop(0.68, "#ff4716");
      bloom.addColorStop(1, "#c7150000");
      g.fillStyle = bloom;
      g.globalAlpha = 0.32 + (0.1 + 0.48 * power) * (0.35 + 0.65 * open);
      g.fillRect(-half, 0, 2 * half, 96);
      g.restore();

      // Distinct tracer layers deform with the piston. Each parcel stays in a
      // normalized chamber coordinate, so nothing crosses the seals or head.
      g.globalCompositeOperation = "screen";
      for (let band = 0; band < 3; band++) {
        g.beginPath();
        g.moveTo(x0, head);
        for (let j = 0; j <= 40; j++) {
          const x = j / 20 - 1;
          const f = 0.18 + 0.14 * band + 0.19 * (1 - x * x)
            + 0.07 * Math.cos(8 * x - 2 * a + band)
            + 0.05 * Math.sin(14 * x + 3 * a + band * 2)
            + 0.025 * Math.sin(27 * x - 5 * a);
          g.lineTo(cx + half * x, head + h * f);
        }
        g.lineTo(x1, head);
        g.closePath();
        g.globalAlpha = open * (0.06 + 0.18 * power);
        paint("#ff6c1d", "#ff9444", 1);
      }
      for (let j = 0; j < 62; j++) {
        const phase = (j * 2.39996) % TAU;
        const x = cx + 70 * Math.sin(phase + 0.11 * Math.cos(a * 2 + j)) + 5 * Math.cos(phase * 2 - a);
        const f = ((j * 0.3519) % 0.82) + 0.09 + 0.065 * Math.cos(phase * 3 + a * 2);
        const y = head + h * f;
        const speed = h * Math.sin(a) * f / 24;
        g.globalAlpha = open * (0.19 + 0.21 * power + 0.14 * Math.sin(3 * a + j));
        line(x, y, x + 0.7 * Math.sin(a + phase), y + speed, "#ffc47c", j % 4 ? 1.15 : 1.85);
      }
      g.globalCompositeOperation = "source-over";
      coat(ramp(x0, 0, x1, 0, ["#320408b0", "#860c0400", "#bf181000", "#83090100", "#340307b0"]));
      g.globalAlpha = (0.32 + 0.5 * power) * open;
      line(x0, head + 0.7, x1, head + 0.7, "#ffc073", 1.35);
      line(x0, crown - 1, x1, crown - 1, "#ff8840", 1.35);

      // Pressure forces act on the crown. Fade the arrows before bottom
      // dead center so the diagram never shows a modeled compression force.
      const thrust = mix((h - 26) / 21) * mix((Math.PI - a) / 0.3);
      if (thrust > 0) {
        const len = Math.min(0.35 * h, 35);
        for (let j = -1; j <= 1; j++) {
          const x = cx + 42 * j, y = crown - 11;
          g.globalAlpha = 0.88 * thrust;
          line(x, y - len, x, y - 1, "#fff2d6", 2);
          path([[x - 5, y - 6], [x, y], [x + 5, y - 6]], null, "#fff2d6", 2);
        }
      }
      g.restore();
    }
    function mechanism() {
      g.save();
      g.translate(cx, cy);
      g.rotate(a);
      // Crank spider and crescent counterweight.
      const web = ramp(-48, -20, 50, 40);
      g.beginPath();
      g.moveTo(-19, -throwPx);
      g.arc(0, -throwPx, 19, Math.PI, TAU);
      g.lineTo(24, 1);
      g.lineTo(64, 28);
      g.arc(0, 0, 70, 0.414, Math.PI - 0.414);
      g.lineTo(-24, 1);
      g.closePath();
      paint(web, dark, 2);
      g.beginPath();
      g.arc(0, 0, 61, 0.62, Math.PI - 0.62);
      paint(null, "#243943", 11);
      g.beginPath();
      g.arc(0, 0, 61, 0.62, Math.PI - 0.62);
      paint(null, cyan, 2);
      for (let j = -1; j <= 1; j++) {
        const theta = Math.PI / 2 + j * 0.72;
        circle(44 * Math.cos(theta), 44 * Math.sin(theta), 7, dark, "#c9d5d7", 1.5);
      }
      bearing(0, 0, 21);
      g.restore();
      const top = crown;
      // Skirt, compression rings and undercut.
      rect(cx - 80, top, 160, 48, 5, ramp(cx - 80, 0, cx + 80, 0), dark, 1.3);
      rect(cx - 82, top, 164, 6, 2, ramp(0, top, 0, top + 6), dark);
      for (let j = 0; j < 3; j++) {
        const y = top + 7 + j * 4;
        rect(cx - 81, y, 162, 3, 0, dark);
        line(cx - 78, y + 1, cx + 78, y + 1, j === 2 ? "#ad683c" : "#576d79", 1.2);
      }
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const x = cx + side * (45 + k * 10);
          circle(x, top + 25, 2.1, dark);
        }
        rect(cx + side * 54 - 15, top + 32, 30, 9, 3, ramp(0, top + 32, 0, top + 42, blue), dark, 1);
      }
      rect(cx - 31, top + 20, 62, 29, [6, 6, 0, 0], "#0e202c", "#304855");
      // Rod coordinates run from the wrist pin to the offset journal.
      g.save();
      g.translate(cx, wrist);
      g.rotate(-Math.atan2(u, crankY - wrist));
      path(
        [
          [-13, 0],
          [-8, 17],
          [-11, L - 24],
          [-21, L - 6],
          [21, L - 6],
          [11, L - 24],
          [8, 17],
          [13, 0],
        ],
        ramp(-13, 0, 13, 0),
        dark,
        1.2,
        true,
      );
      path(
        [
          [-4, 18],
          [-6, L - 23],
          [6, L - 23],
          [4, 18],
        ],
        ramp(-6, 0, 6, 0, blue),
        dark,
        1.2,
        true,
      );
      rect(-24, L - 4, 48, 8, 3, ramp(-24, 0, 24, 0), dark, 1.2);
      for (const j of [-1, 1]) bolt(20 * j, L, 3.4);
      bearing(0, L, 17);
      bearing(0, 0, 12);
      g.restore();
    }
    function diagram() {
      const left = 392,
        right = 722,
        top = 88,
        base = 262;
      const X = (x) => left + (x * (right - left)) / V2;
      const Y = (y) => base - (y * (base - top)) / 5;
      const tint = active ? amber : cyan;
      circle(352, 28, 4.5, tint);
      text(366, 29, active ? "Power stroke" : "Piston return", tint, 21, 600);
      text(735, 29, inspecting ? "Paused" : "1/48 speed", dim, 18, 500, "right");
      text(349, 61, active ? pressure.toFixed(3) + " MPa" : "Motion only", pale, 19, 600);
      text(735, 61, V.toFixed(1) + " cm³", pale, 19, 600, "right");
      g.setLineDash([3, 5]);
      for (let j = 1; j <= 5; j++) {
        line(left, Y(j), right, Y(j), "#334e5a");
        text(left - 12, Y(j), j, dim, 18, 500, "right");
      }
      for (let j = 0; j <= 4; j++) {
        line(X(300 * j), top, X(300 * j), base, "#334e5a");
        text(X(j * 300), base + 18, j * 300, dim, 18, 500, "center");
      }
      g.setLineDash([]);
      path(
        [
          [left, top - 4],
          [left, base],
          [right + 6, base],
        ],
        null,
        "#a3b8c2",
        1.5,
      );
      // Sample densely at small volumes where the pressure curve bends sharply.
      const curve = (end) =>
        Array.from({ length: 93 }, (_, j) => {
          const volume = V1 + (end - V1) * (j / 92) ** 2;
          return [X(volume), Y(P(volume))];
        });
      const all = curve(V2),
        done = active ? curve(V) : all;
      path([[X(V1), base], ...all, [right, base]], "#71c9e51e", null, 0, true);
      path(
        [[X(V1), base], ...done, [done.at(-1)[0], base]],
        ramp(0, top, 0, base, ["#ffc465ad", "#df883979"]),
        null,
        0,
        true,
      );
      path(all, null, "#83a9b6", 2.5);
      path(done, null, amber, 2.7);
      circle(X(V1), Y(P1), 4.3, pale, dark, 1);
      if (active) {
        const x = X(V),
          y = Y(P(V));
        g.setLineDash([3, 5]);
        line(x, y, x, base, "#f8d6a3", 1.5);
        g.setLineDash([]);
        circle(x, y, 11, "#ffb52442");
        circle(x, y, 5.8, pale, amber, 2);
      }
      // Show the integral accumulating with the amber swept area. On the
      // return hold the completed expansion, with no invented return path.
      text(706, 115, "PV¹·⁵ = constant", pale, 20, 600, "right");
      text(706, 141, "P / MPa     V / cm³", dim, 18, 500, "right");
      text(706, 177, "Area  " + area.toFixed(inspecting ? 2 : 1) + " J", amber, 19, 600, "right");
      line(349, 305, 739, 305, "#3a525e");
      if (area > 0) line(349, 305, 349 + 390 * area / work, 305, amber, 2.75);
      text(349, 329, "Work per stroke", dim, 18);
      text(349, 360, work.toFixed(2) + " J", amber, 24, 600);
      line(531, 320, 531, 372, "#3a525e");
      text(554, 329, "Per cylinder", dim, 18);
      text(554, 360, power.toFixed(3) + " kW", cyan, 24, 600);
    }
    housing();
    chamber();
    mechanism();
    diagram();
    g.restore();
  }
  drawMotor.phaseForVolume = phaseForVolume;
  drawMotor.readout = (g) => cycles.get(g)?.readout ?? null;
  globalThis.drawMotor = drawMotor;
})();
