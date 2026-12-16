/* Aircraft rig. Section heights follow sqrt(area) at the instrumented faces.
   Interior contours and particle speeds illustrate the direction of change. */
globalThis.drawDuct = function drawDuct(g, C, i, r, t) {
  g.save();
  const blue = "#7cdafc",
    gold = "#ffbf75",
    hot = "#ff8851",
    green = "#7ef4d1",
    fg = "#f1f8fa",
    muted = "#a7bdc9",
    TAU = Math.PI * 2,
    Y = 191;
  const clamp = (u) => Math.max(0, Math.min(1, u));
  const fmt = (x, k = 1) => Number(x).toFixed(k);
  const scale = (x, y, l, vertical, ...cs) => {
    const a = g.createLinearGradient(x, y, x + (vertical ? 0 : l), y + (vertical ? l : 0));
    cs.forEach((c, k) => a.addColorStop(k / (cs.length - 1), c));
    return a;
  };
  const steel = (y, h) =>
    scale(0, y, h, true, "#2c3c49", "#90a4b2", "#d9edf5", "#697f8b", "#435360", "#212f3a", "#5b727e");
  function block(x, y, w, h, c, rad = 2) {
    g.beginPath();
    g.roundRect(x, y, w, h, rad);
    g.fillStyle = c;
    g.fill();
  }
  function path(p, c, width = 1, fill = false) {
    g.beginPath();
    p.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (fill) {
      g.closePath();
      g.fillStyle = c;
      g.fill();
    } else {
      g.lineWidth = width;
      g.strokeStyle = c;
      g.stroke();
    }
  }
  function dot(x, y, d, c) {
    g.beginPath();
    g.arc(x, y, d, 0, TAU);
    g.fillStyle = c;
    g.fill();
  }
  function bolt(x, y) {
    dot(x, y + 1, 4, "#031219");
    dot(x, y, 3, "#8097a2");
    dot(x, y - 1, 1.9, "#d8e3ea");
  }
  function tag(x, y, a, b, c, align = "left") {
    g.textAlign = align;
    g.textBaseline = "middle";
    g.font = "600 19px Helvetica, Arial, sans-serif";
    g.fillStyle = fg;
    g.fillText(a, x, y);
    if (!b) return;
    g.font = "500 18px Helvetica, Arial, sans-serif";
    g.fillStyle = c;
    g.fillText(b, x, y + 24);
  }
  function arrow(x, y, c, rot = 0, d = 1) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(d, d);
    path(
      [
        [-7, -8],
        [6, 0],
        [-7, 8],
      ],
      c,
      3,
    );
    g.restore();
  }
  function glow(x, y, w, h, c) {
    g.save();
    g.translate(x, y);
    g.scale(w, h);
    const a = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    a.addColorStop(0, c);
    a.addColorStop(1, c.slice(0, 7) + "00");
    dot(0, 0, 1, a);
    g.restore();
  }
  function ring(x, h) {
    for (let side of [-1, 1]) {
      const y = Y + side * (h + 13);
      block(x - 10, y - 15, 20, 30, "#131a21");
      block(x - 9, y - 14, 18, 28, steel(y - 14, 28));
      bolt(x, y);
    }
  }
  // Mirror both walls about the shaft and expose the fluid passage.
  function duct(points, left, right) {
    const x0 = points[0][0],
      x1 = points.at(-1)[0],
      w = x1 - x0;
    const edge = (side, offset) => points.map(([x, h]) => [x, Y + side * (h + offset)]);
    path(
      [...edge(-1, 0), ...edge(1, 0).reverse()],
      scale(x0, 0, w, false, left + "35", "#d3edff13", right + "42"),
      1,
      true,
    );
    const seams = scale(x0, 0, w, false, "#627e8c", "#cfdae0", "#647c8b", "#96afbe", "#455a66");
    for (let side of [-1, 1]) {
      path([...edge(side, 0), ...edge(side, 20).reverse()], seams, 1, true);
      path(edge(side, 21), "#b2c8d5", 2);
      path(edge(side, 14), "#283c4a", 8);
      path(edge(side, 9), "#607d8d", 2);
      path(edge(side, 1), scale(x0, 0, w, false, left, right), 3);
      path(edge(side, 5), "#172732", 4);
      for (let k = 1; k < points.length; k++) {
        const [a, f] = points[k - 1],
          [b, u] = points[k],
          n = Math.floor((b - a) / 25);
        for (let j = 1; j <= n; j++) {
          let s = j / (n + 1),
            x = a + (b - a) * s,
            y = Y + side * (f + (u - f) * s + 14);
          path(
            [
              [x - 2, y - 3],
              [x + 2, y + 3],
            ],
            "#a8c6d870",
            2,
          );
        }
      }
    }
    ring(x0, points[0][1]);
    ring(x1, points.at(-1)[1]);
  }
  // Each particle moves at the local display speed with continuous phase
  // across an expanding or contracting duct.
  function stream(sections, tones, count = 12) {
    let total = 0;
    const a = sections.slice(1).map(([x, h, s], j) => {
      const [x0, h0, s0] = sections[j];
      const dur = (2 * (x - x0)) / (s + s0),
        start = total;
      total += dur;
      return { x, h, s, x0, h0, s0, dur, start };
    });
    for (let k = 0; k < 10; k++) {
      const y = ((k + 0.5) / 10) * 2 - 1;
      const p = sections.map(([x, h]) => [x, Y + h * y]);
      path(p, tones, 0.5);
      for (let j = 0; j < count; j++) {
        const u = (t + ((k * 0.61803 + j) / count) * total) % total;
        const z = a.find((el) => u <= el.start + el.dur) || a.at(-1);
        const v = (u - z.start) / z.dur,
          s = z.s0 + (z.s - z.s0) * v;
        const f = clamp(((z.s0 + s) * v) / (z.s0 + z.s));
        const x = z.x0 + f * (z.x - z.x0),
          b = Y + y * (z.h0 + f * (z.h - z.h0));
        const l = Math.min(2 + s * 0.019, x - 12);
        g.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(k + j));
        path(
          [
            [x - l, b - (l * y * (z.h - z.h0)) / (z.x - z.x0)],
            [x, b],
          ],
          tones,
          2.7,
        );
        g.globalAlpha = 1;
      }
    }
  }
  function dial(x, y, w, u, c, other) {
    block(x, y, w, 8, "#253642");
    block(x, y, Math.max(1, w * clamp(u)), 8, c + "ac");
    for (let n = 0; n <= 10; n++)
      path(
        [
          [x + (n * w) / 10, y - 3],
          [x + (n * w) / 10, y + 10],
        ],
        "#dceefa66",
      );
    const mark = (v, dir, c) => {
      const xp = x + w * clamp(v),
        yp = y + (dir > 0 ? -1 : 9);
      path(
        [
          [xp - 6, yp - 8 * dir],
          [xp + 6, yp - 8 * dir],
          [xp, yp],
        ],
        c,
        1,
        true,
      );
    };
    mark(u, 1, c);
    if (other !== undefined) mark(other, -1, green);
  }
  function blades() {
    // State 2 feeds the compressor. The rotor spools up with motor input.
    const off = i < 2;
    const u = off ? 0 : r.fill;
    const phase = off ? 0.35 : t * 1.9 + u * 0.5;
    block(353, Y - 10, 258, 20, steel(Y - 10, 20));
    for (let k = 0; k < 4; k++) {
      const h = 82 - 12 * k,
        x = 412 + 48 * k;
      for (let s of [-1, 1]) {
        path(
          [
            [x - 22, Y + s * h],
            [x - 14, Y + s * h],
            [x - 6, Y + s * 19],
            [x - 15, Y + s * 19],
          ],
          "#607884",
          1,
          true,
        );
        path(
          [
            [x - 14, Y + s * h],
            [x - 6, Y + s * 19],
          ],
          "#cad7df",
          1.6,
        );
      }
      for (let j = 0; j < 14; j++) {
        const b = phase + (j * TAU) / 14;
        if (Math.cos(b) < 0) continue;
        const f = Math.sin(b),
          n = Math.sin(b + 0.28);
        path(
          [
            [x - 6, Y + 15 * f],
            [x + 9, Y + 15 * n],
            [x + 16, Y + h * n],
            [x + 3, Y + h * f],
          ],
          scale(0, Y - h, 2 * h, true, "#6a818e", "#bacbd0", "#506571", "#374952"),
          1,
          true,
        );
        path(
          [
            [x - 6, Y + 15 * f],
            [x + 3, Y + h * f],
          ],
          "#e5eef3",
          1.6,
        );
      }
      block(x - 15, Y - 18, 27, 36, steel(Y - 18, 36), 5);
      for (let j = 0; j < 5; j++) {
        const rot = phase + (j * TAU) / 5;
        if (Math.cos(rot) > 0) block(x - 12, Y + Math.sin(rot) * 16, 20, 2, off ? "#526676" : gold, 0);
      }
    }
    // Shaft drive is outside the fluid path.
    path(
      [
        [500, 223],
        [500, 315],
      ],
      "#152431",
      20,
    );
    path(
      [
        [500, 231],
        [500, 323],
      ],
      scale(492, 0, 16, false, "#485f70", "#b4d0de", "#263946"),
      16,
    );
    block(451, 303, 98, 47, steel(303, 47), 10);
    for (let j = 0; j < 9; j++) block(458 + j * 10, 310, 5, 33, "#263945");
    block(465, 298, 70, 9, steel(298, 9));
    bolt(472, 302);
    bolt(527, 302);
    if (!off) {
      glow(500, 325, 70, 48, gold + "46");
      arrow(500, 285, gold, -Math.PI / 2);
      arrow(500, 268, gold, -Math.PI / 2);
    }
  }

  function intake() {
    const exit = i === 2 ? 94 * Math.sqrt(r.area / 0.4) : 43;
    const tone = scale(
      11,
      0,
      730,
      false,
      blue,
      blue,
      "#97e2ed",
      i === 2 ? gold : muted,
      i === 2 ? hot : muted,
    );
    duct(
      [
        [117, 42],
        [153, 42],
        [316, 94],
        [382, 94],
        [574, exit],
        [631, exit],
      ],
      blue,
      i === 2 ? hot : muted,
    );
    stream(
      [
        [14, 42, r.speed],
        [153, 42, r.speed],
        [316, 94, 40],
        [382, 94, 40],
        [574, exit, 40],
        [744, exit, 40],
      ],
      tone,
      25,
    );
    ring(360, 94);
    blades();
    arrow(61, Y, fg);
    arrow(695, Y, fg);
    if (i === 2) glow(628, Y, 113, exit + 12, hot + Math.round(44 + 80 * r.fill).toString(16));
    if (i === 1) {
      const color = r.value < 0 ? blue : gold;
      path(
        [
          [318, 77],
          [318, 130],
        ],
        fg,
        4,
      );
      dot(318, 130, 7, color);
      glow(318, 131, 31, 27, color + "66");
    }
    tag(22, 28, "1   Intake", fmt(r.speed, 2) + " m/s", blue);
    tag(
      339,
      28,
      "2   Diffuser",
      i === 0 ? "40 m/s" : fmt(i === 1 ? r.temperature : r.diffuserT) + " K",
      i === 1 ? gold : blue,
      "center",
    );
    tag(
      739,
      28,
      "3   Compressor",
      i === 2 ? fmt(r.temperature) + " K" : "Motor standby",
      i === 2 ? hot : muted,
      "right",
    );
    tag(22, 320, "Inlet area", "0.08 m²", blue);
    tag(337, 330, "Diffuser exit", "0.40 m²", blue, "center");
    tag(
      738,
      320,
      "Motor input",
      i === 2 ? fmt(r.power, 0) + " kW" : "Standby",
      i === 2 ? gold : muted,
      "right",
    );
    if (i === 2) {
      for (let k = 0; k < 3; k++) arrow(483 + k * 17, 81, gold, -Math.PI / 2, 0.78);
      tag(500, 54, "40 kW loss", null, gold, "center");
      dial(582, 367, 154, r.fill, gold);
    } else if (i === 0) dial(23, 80, 147, r.fill, blue);
    else dial(243, 371, 180, r.fill, gold);
  }
  function heated() {
    const h = 61 * Math.sqrt(1.8);
    const fire = clamp((r.power - 60) / 160);
    duct(
      [
        [114, 61],
        [203, 61],
        [505, h],
        [640, h],
      ],
      blue,
      gold,
    );
    stream(
      [
        [15, 61, 240],
        [203, 61, 240],
        [505, h, r.outSpeed],
        [745, h, r.outSpeed],
      ],
      scale(0, 0, 760, false, blue, blue, "#e3e8d4", gold),
      15,
    );
    arrow(57, Y, fg);
    arrow(702, Y, fg);
    for (let side of [-1, 1]) {
      for (let k = 0; k < 11; k++) {
        const x = 233 + 22 * k,
          y = Y + side * (61 + ((h - 61) * (x - 203)) / 302 + 10);
        glow(x, y, 28, 36, hot + Math.round(25 + 120 * fire).toString(16));
        block(x - 8, y - 11, 16, 22, steel(y - 11, 22), 3);
        block(x - 6, y - 9, 12, 18, "#402922", 2);
        block(x - 4, y - (3 + 6 * fire), 8, 6 + 12 * fire, fire > 0.4 ? gold : hot, 1);
        if (k % 2 === 1) {
          const v = (t * (1 + fire) + k * 0.3) % 1;
          g.globalAlpha = 1 - v;
          arrow(x, y - side * (22 + 30 * v), gold, (-side * Math.PI) / 2, 0.85);
          g.globalAlpha = 1;
        }
      }
    }
    tag(22, 28, "1   Ram inlet", "240 m/s · 255 K", blue);
    tag(380, 28, "Heater", fmt(r.power) + " kW", gold, "center");
    tag(
      738,
      28,
      "2   Exit probe",
      i === 0 ? "Signal lost" : fmt(r.outSpeed) + " m/s",
      i === 0 ? hot : blue,
      "right",
    );
    tag(22, 320, "Inlet area", "0.18 m²", blue);
    tag(738, 320, "Exit area", "0.324 m²", gold, "right");
    if (i === 0) {
      tag(380, 323, "Heat added", fmt(r.q, 3) + " kJ/kg", gold, "center");
      dial(262, 368, 236, fire, gold);
    } else {
      tag(380, 321, r.ok ? "Probe aligned" : r.gap < 0 ? "Raise probe speed" : "Lower probe speed", null, r.ok ? green : fg, "center");
      const u = (v) => (v - 230) / 110;
      dial(260, 352, 240, u(r.temperature), gold, u(r.massT));
      tag(242, 357, "Energy", null, gold, "right");
      tag(518, 357, "Continuity", null, green);
      const y = Y + 22;
      path(
        [
          [594, 90],
          [594, y],
        ],
        "#d3e0eb",
        3,
      );
      dot(594, y, 8, r.ok ? green : gold);
      glow(594, y, 36, 36, r.ok ? green + "77" : gold + "66");
    }
  }
  function nozzle() {
    const a = i === 2 ? (r.x ?? 5 + r.fill * 20) : 10;
    const h = 36 * Math.sqrt(a / 10),
      w = r.outSpeed * 0.167;
    const throat = 18;
    const out = i === 0 ? muted : r.temperature < 220 ? blue : "#87ece3";
    const color = scale(0, 0, 760, false, gold, gold, "#ddeedd", out, out);
    const shape = [
      [108, 90],
      [230, 90],
      [278, 83],
      [345, 56],
      [395, 27],
      [421, throat],
      [448, throat],
      [590, h],
    ];
    duct(shape, gold, out);
    glow(172, Y, 127, 100, gold + "24");
    glow(673, Y, 118, h * 1.6, out + "50");
    const flow = [
      [12, 90, 35],
      [108, 90, 35],
      [230, 90, 35],
      [278, 83, 49],
      [345, 56, 78],
      [395, 27, 119],
      [421, throat, 161],
      [448, throat, 199],
      [590, h, w],
      [746, h * 1.15, w],
    ];
    stream(flow, color, 21);
    for (let s of [-1, 1]) {
      const p = Y + s * (h + 22);
      // Hinged exit lips, illustrated outside the wall.
      path(
        [
          [460, Y + s * 59],
          [515, Y + s * 59],
          [580, p],
        ],
        "#14212f",
        14,
      );
      path(
        [
          [460, Y + s * 59],
          [515, Y + s * 59],
          [580, p],
        ],
        "#92acb9",
        7,
      );
      dot(462, Y + s * 59, 8, "#374856");
      bolt(462, Y + s * 59);
      bolt(577, p);
      path(
        [
          [607, Y + s * h],
          [641, Y + s * h],
        ],
        fg,
      );
      arrow(625, Y + s * (h - 7), fg, (s * Math.PI) / 2, 0.6);
    }
    path(
      [
        [625, Y - h],
        [625, Y + h],
      ],
      fg,
      1,
    );
    arrow(52, Y, fg);
    arrow(711, Y, fg);
    arrow(728, Y, fg);
    tag(22, 28, "1   Inlet", "1200 kPa · 345 K", gold);
    tag(380, 28, "Adiabatic", "q = 0", muted, "center");
    tag(738, 28, "2   Discharge", i === 0 ? "120 kPa" : fmt(r.temperature, 2) + " K", out, "right");
    const modelCp = r.cp ?? r.outSpeed ** 2 / (2000 * (345 - r.temperature));
    tag(22, 326, "Gas cₚ", fmt(modelCp, 3) + " kJ/(kg·K)", gold);
    tag(380, 320, "Outlet port", fmt(a, 1) + " cm²", out, "center");
    tag(738, 320, "Gas speed", i === 0 ? "Uncalibrated" : fmt(r.outSpeed, 0) + " m/s", out, "right");
    if (i === 0) dial(23, 370, 164, r.fill, gold);
    if (i === 1) dial(580, 367, 157, r.fill, out);
    if (i === 2) dial(291, 367, 178, r.fill, out);
  }
  if (C.id === 10) intake();
  else if (C.id === 11) heated();
  else if (C.id === 12) nozzle();
  g.restore();
};
