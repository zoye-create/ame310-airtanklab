/* Rankine loop, schematic. The dashed traces follow the solver's flow rates.
   Rotor speeds, tube widths and the runway are visual indicators. */
globalThis.drawCycle = function drawCycle(g, C, i, r, t) {
  g.save();
  const tau = Math.PI * 2,
    clamp = (x) => Math.min(1, Math.max(0, x));
  const f = clamp(r.flow / 52),
    cool = clamp(r.water / 1600),
    heat = clamp((r.hot - 400) / 400);
  const lit = r.lit;
  const white = "#ecf4f7",
    dim = "#b5c9d3",
    blue = "#61d4ff",
    high = "#74f3cc",
    steam = "#ffb563",
    wet = "#dfc1ff",
    off = "#0c1820",
    red = "#ff917a";
  const grad = (x, y, x1, y1, ...cs) => {
    const l = g.createLinearGradient(x, y, x1, y1);
    cs.forEach((c, j) => l.addColorStop(j / (cs.length - 1), c));
    return l;
  };
  const steel = (y, h) => grad(0, y, 0, y + h, "#3b4b5b", "#d7e6ec", "#647888", "#293947", "#708493");
  const tag = (x, y, str, col = white, weight = 500, align = "center", size = 18) => {
    g.fillStyle = col;
    g.font = weight + " " + size + "px Helvetica, Arial, sans-serif";
    g.textAlign = align;
    g.textBaseline = "middle";
    g.fillText(str, x, y);
  };
  function path(p, c, w = 1, fill = false) {
    g.beginPath();
    p.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (fill) {
      g.closePath();
      g.fillStyle = c;
      g.fill();
    } else {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    }
  }
  function box(x, y, w, h, rad, c) {
    g.beginPath();
    g.roundRect(x, y, w, h, rad);
    g.fillStyle = c;
    g.fill();
  }
  function circle(x, y, d, c) {
    g.beginPath();
    g.arc(x, y, d, 0, tau);
    g.fillStyle = c;
    g.fill();
  }
  function glow(x, y, d, c) {
    const l = g.createRadialGradient(x, y, 0, x, y, d);
    l.addColorStop(0, c);
    l.addColorStop(1, c.slice(0, 7) + "00");
    circle(x, y, d, l);
  }
  function arrow(x, y, rot = 0, c = white, size = 1) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(size, size);
    path(
      [
        [-5, -7],
        [5, 0],
        [-5, 7],
      ],
      c,
      3,
    );
    g.restore();
  }
  function stream(p, col, speed, w = 4) {
    if (speed <= 0) return;
    g.save();
    g.setLineDash([7, 17]);
    g.lineDashOffset = -(t * speed) % 24;
    path(p, col, w);
    g.restore();
  }
  function pipe(p, c, rate = f) {
    path(p, "#030a0e", 20);
    path(p, "#657886", 17);
    path(p, off, 14);
    path(p, c + "42", 12);
    stream(p, c, 135 * rate);
  }
  function badge(n, x, y, c) {
    circle(x, y, 18, off);
    circle(x, y, 15, c);
    tag(x, y + 1, String(n), off, 700);
  }
  function rivet(x, y) {
    circle(x, y + 1, 3.1, off);
    circle(x, y, 2.6, "#cddae0");
  }
  g.lineJoin = "round";
  g.lineCap = "round";
  // Steam, wet exhaust, liquid return and high-pressure feed.
  pipe(
    [
      [82, 113],
      [82, 77],
      [364, 77],
    ],
    steam,
  );
  pipe(
    [
      [446, 106],
      [446, 295],
    ],
    wet,
  );
  pipe(
    [
      [375, 317],
      [205, 317],
    ],
    blue,
  );
  pipe(
    [
      [205, 317],
      [82, 317],
      [82, 250],
    ],
    high,
  );
  // Furnace and water tubes. The color transition is schematic.
  tag(82, 36, "Boiler", white, 600, "center", 20);
  const body = grad(22, 0, 142, 0, "#3f5263", "#bbccd4", "#556471", "#374552", "#92a3b3");
  box(24, 104, 116, 151, 18, body);
  box(33, 114, 98, 131, 10, "#331e19");
  box(33, 114, 98, 131, 10, grad(0, 114, 0, 245, "#43221a", "#180f10", "#664126"));
  glow(82, 205, 67, "#ff7300" + Math.round(45 + heat * 145).toString(16));
  for (let k = 0; k < 12; k++) {
    const x = 40 + k * 7.7,
      y = 237,
      h = (23 + 48 * heat) * (1 + 0.24 * Math.sin(k * 3 + t * 8) + 0.1 * Math.sin(21 * t + k));
    path(
      [
        [x - 6, y],
        [x - 4, y - h * 0.5],
        [x + 6 * Math.cos(7 * t + k), y - h],
        [x + 4, y - h * 0.33],
        [x + 7, y],
      ],
      grad(0, y, 0, y - h, "#ffe89e", "#ff8e20ed", "#fa492322"),
      1,
      true,
    );
  }
  const coil = [
    [82, 249],
    [82, 207],
    [49, 207],
    [49, 182],
    [115, 182],
    [115, 156],
    [49, 156],
    [49, 131],
    [82, 131],
    [82, 108],
  ];
  path(coil, "#121822", 12);
  path(coil, grad(0, 223, 0, 126, high, "#dae8dd", steam), 7);
  stream(coil, white, 100 * f, 2);
  for (const y of [107, 247]) {
    box(20, y - 4, 124, 13, 3, steel(y - 4, 13));
    rivet(30, y + 2);
    rivet(134, y + 2);
  }
  arrow(82, 280, -Math.PI / 2);
  // Turbine, rotating shaft and generator.
  tag(403, 23, "Turbine", white, 600, "center", 20);
  const shell = [
    [351, 56],
    [475, 34],
    [475, 136],
    [351, 103],
  ];
  path(shell, steel(36, 101), 1, true);
  path(
    [
      [359, 63],
      [467, 45],
      [467, 124],
      [359, 96],
    ],
    grad(360, 0, 467, 0, "#774326", "#423352"),
    1,
    true,
  );
  for (let k = 0; k < 4; k++) {
    const x = 367 + 26 * k,
      span = 16 + k * 6;
    for (let j = 0; j < 12; j++) {
      let a = (j * tau) / 12 + t * f * 4;
      if (Math.cos(a) < 0) continue;
      let y = span * Math.sin(a),
        z = span * Math.sin(a + 0.39);
      path(
        [
          [x - 3, 81],
          [x + 4, 81],
          [x + 13, 81 + z],
          [x + 1, 81 + y],
        ],
        steel(81 - span, 2 * span),
        1,
        true,
      );
      path(
        [
          [x - 3, 81],
          [x + 1, 81 + y],
        ],
        "#d6e8f4",
        1.2,
      );
    }
  }
  box(346, 54, 9, 53, 1, steel(54, 53));
  box(468, 33, 10, 104, 1, steel(33, 104));
  box(365, 73, 187, 16, 3, steel(73, 16));
  for (let k = 0; k < 5; k++) {
    const a = t * f * 4 + (k * tau) / 5;
    if (Math.cos(a) > 0) box(488, 80 + 6 * Math.sin(a), 29, 2, 1, off);
  }
  box(522, 51, 85, 60, 10, steel(51, 60));
  for (let k = 0; k < 9; k++) box(530 + 8 * k, 59, 4, 44, 2, "#2a3841");
  box(518, 56, 8, 50, 1, steel(56, 50));
  box(601, 56, 9, 50, 1, steel(56, 50));
  tag(564, 28, "Net power", white, 600);
  tag(564, 137, r.power.toFixed(2) + " MW", lit ? high : dim, 600);
  path(
    [
      [610, 80],
      [651, 80],
    ],
    lit ? high : "#54616c",
    3,
  );
  if (lit)
    stream(
      [
        [610, 80],
        [651, 80],
      ],
      white,
      69,
      2,
    );
  // Runway indicators power up only once the qualifying load can be held.
  path(
    [
      [635, 119],
      [669, 42],
      [698, 42],
      [736, 119],
    ],
    "#233241",
    1,
    true,
  );
  for (let side of [-1, 1]) {
    path(
      [
        [684 + side * 15, 42],
        [684 + side * 50, 119],
      ],
      "#5a6973",
      2,
    );
    for (let k = 0; k < 8; k++) {
      let u = (k / 7) ** 1.5,
        x = 684 + side * (16 + 33 * u),
        y = 43 + 75 * u;
      if (lit) glow(x, y, 7 + 8 * u, "#81ffedc0");
      circle(x, y, 1.7 + 1.8 * u, lit ? "#e2fff9" : "#74818a");
    }
  }
  for (let j = 0; j < 6; j++) box(682, 47 + j * 12, 4, 7, 1, lit ? white : "#687682");
  const grid = lit ? "Lights on" : r.quality < 0.90 ? "Too wet" : r.rise > 15 ? "Too hot" : "Low power";
  tag(685, 137, grid, lit ? high : grid === "Low power" ? dim : red, 600);

  // Low-pressure condenser and its separate water loop.
  box(358, 275, 188, 77, 22, steel(275, 77));
  box(367, 283, 170, 61, 14, grad(0, 283, 0, 344, "#393345", "#17222d", "#216387"));
  const water = [
    [731, 302],
    [387, 302],
    [387, 326],
    [731, 326],
  ];
  path(water, "#6a8190", 14);
  path(water, off, 11);
  path(water, grad(0, 302, 0, 326, "#2b88ac", "#258179"), 8);
  stream(water, white, 175 * cool, 3);
  for (let k = 0; k < 20; k++) {
    let u = (k * 0.38197 + t * f * 0.9) % 1;
    circle(374 + ((k * 97) % 156), 286 + 51 * u, 1.8, blue + "bd");
  }
  for (const x of [374, 530]) {
    box(x - 4, 273, 8, 80, 2, steel(273, 80));
    rivet(x, 280);
    rivet(x, 347);
  }
  arrow(603, 302, Math.PI);
  arrow(670, 326);
  tag(452, 368, "Condenser", white, 600, "center", 20);
  tag(647, 254, "Cooling water", white, 600);
  tag(647, 278, r.water.toFixed(0) + " kg/s", i === 2 ? blue : dim);
  tag(
    647,
    355,
    Number.isFinite(r.rise) ? "20 → " + (20 + r.rise).toFixed(2) + " °C" : "ΔT ≤ 15 K",
    r.rise > 15 + 1e-8 ? red : dim,
  );
  // Pump rotor and the four state markers.
  const X = 201;
  circle(X, 317, 39, steel(278, 78));
  circle(X, 317, 32, off);
  circle(X, 317, 28, "#164558");
  for (let k = 0; k < 7; k++) {
    const a = t * f * 3 - (k * tau) / 7;
    g.save();
    g.translate(X, 317);
    g.rotate(a);
    g.beginPath();
    g.moveTo(0, 6);
    g.quadraticCurveTo(10, 25, 24, 8);
    g.strokeStyle = "#b5e5f1";
    g.lineWidth = 4;
    g.stroke();
    g.restore();
  }
  circle(X, 317, 9, steel(308, 18));
  rivet(X, 317);
  tag(X, 370, "Pump", white, 600, "center", 20);
  badge(1, 296, 317, blue);
  badge(2, 82, 317, high);
  badge(3, 223, 77, steam);
  badge(4, 446, 198, wet);
  arrow(336, 317, Math.PI);
  arrow(132, 317, Math.PI);
  arrow(157, 77);
  arrow(290, 77);
  arrow(446, 156, Math.PI / 2);
  arrow(446, 247, Math.PI / 2);
  tag(296, 360, "Sat. liquid", blue);
  tag(82, 360, "6 MPa", high);
  tag(223, 39, r.hot.toFixed(0) + " °C", steam, 600);
  tag(480, 185, "20 kPa exhaust", dim, 500, "left");
  tag(480, 212, "x = " + r.quality.toFixed(4), r.quality >= 0.9 ? high : red, 600, "left", 22);
  // Show the whole-cycle energy balance in a single bar. It splits boiler
  // input into net shaft work and rejected heat, both in MW. Varying flow
  // changes the magnitudes while leaving efficiency fixed at given states.
  const left = 167, right = 407, span = right - left;
  function line(y, name, value, color) {
    tag(left, y, name, dim, 500, "left", 17);
    tag(right, y, value, color, 600, "right", 18);
  }
  line(148, "Steam flow", r.flow.toFixed(2) + " kg/s", i === 1 ? high : white);
  line(180, "Boiler heat", r.boilerMW.toFixed(2) + " MW", steam);
  box(left, 198, span * r.eta - 1, 8, 2, high);
  box(left + span * r.eta + 1, 198, span * (1 - r.eta) - 1, 8, 2, blue);
  line(225, "Net efficiency", (r.eta * 100).toFixed(2) + "%", high);
  line(251, "Heat rejected", r.rejectedMW.toFixed(2) + " MW", blue);
  tag(223, 115, "6 MPa", dim);
  if (i === 0) {
    g.strokeStyle = steam + "82";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(223, 77, 21, 0, tau);
    g.stroke();
  }
  g.restore();
};
