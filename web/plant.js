/* VECTOR • process cutaways. All states are read-only. Particle motion,
   blade RPM and pipe widths use visual scales, not design dimensions. */
globalThis.drawPlant = function drawPlant(g, C, i, r, t) {
  g.save();
  const TAU = Math.PI * 2;
  const lighting = ["#27343e", "#566674", "#d4dfe6", "#80919d", "#415462", "#1d2731", "#58707c"];
  const gold = "#ffb965",
    cold = "#6ddaff",
    mist = "#b8e9e9",
    mint = "#75f6cf",
    iron = "#233440",
    off = "#e5eef3";
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const colors = (x, y, u, v, cs) => {
    let l = g.createLinearGradient(x, y, u, v);
    cs.forEach((c, i) => l.addColorStop(i / (cs.length - 1), c));
    return l;
  };
  const steel = (y, h) => colors(0, y, 0, y + h, lighting);
  const rounded = (x, y, w, h, rad, c, s = undefined) => {
    g.beginPath();
    g.roundRect(x, y, w, h, rad);
    g.fillStyle = c;
    g.fill();
    if (s) {
      g.strokeStyle = s;
      g.lineWidth = 1;
      g.stroke();
    }
  };
  const ellipse = (x, y, a, b, c) => {
    g.beginPath();
    g.ellipse(x, y, a, b, 0, 0, TAU);
    g.fillStyle = c;
    g.fill();
  };
  const trace = (p, c, w = 1, fill = false) => {
    g.beginPath();
    p.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (fill) {
      g.closePath();
      g.fillStyle = c;
      g.fill();
    } else {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    }
  };
  const bolt = (x, y) => {
    ellipse(x, y + 1, 3.7, 3.7, "#091015");
    ellipse(x, y, 2.9, 2.9, "#8ca5b2");
    ellipse(x, y - 1, 1.7, 1.7, "#d7e2e4");
  };
  const glow = (x, y, d, c) => {
    const gradient = g.createRadialGradient(x, y, 0, x, y, d);
    gradient.addColorStop(0, c);
    gradient.addColorStop(1, c.slice(0, 7) + "00");
    ellipse(x, y, d, d, gradient);
  };
  function tag(x, y, name, value, color, align = "left") {
    g.textAlign = align;
    g.textBaseline = "middle";
    g.font = "600 19px Helvetica, Arial, sans-serif";
    g.fillStyle = off;
    g.fillText(name, x, y);
    if (value) {
      g.fillStyle = color;
      g.font = "500 18px Helvetica, Arial, sans-serif";
      g.fillText(value, x, y + 24);
    }
  }
  function flange(x, y, h, w = 14) {
    const a = y - h / 2;
    rounded(x - w / 2, a, w, h, 2, steel(a, h), "#101a23");
    trace(
      [
        [x - w / 2 + 2, a + 4],
        [x - w / 2 + 2, a + h - 4],
      ],
      "#ffffff66",
    );
    if (h > 30)
      for (let j = 0; j < Math.max(2, Math.floor(h / 32)); j++)
        bolt(x, a + 9 + (j * (h - 18)) / (Math.max(2, Math.floor(h / 32)) - 1));
  }
  function pipe(p, d, c) {
    g.lineJoin = "round";
    g.lineCap = "butt";
    trace(p, "#050b10", d + 12);
    trace(p, "#6e8394", d + 8);
    trace(p, "#31414a", d + 5);
    trace(p, "#0c1822", d + 1);
    trace(p, c + "5c", d);
    trace(
      p.map(([x, y]) => [x, y - d * 0.3]),
      "#ffffff40",
      2,
    );
  }
  // Bright dashes move along the streamline, static triangles preserve direction while paused.
  function jets(p, c, s, d = 4, space = 34) {
    g.save();
    g.lineCap = "round";
    g.setLineDash([7, space - 7]);
    g.lineDashOffset = -t * s;
    trace(p, c, d);
    g.restore();
  }
  function arrow(x, y, c, angle = 0, d = 1) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(d, d);
    trace(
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
  function feet(x0, x1, y) {
    for (const x of [x0, x1]) {
      rounded(
        x - 18,
        y,
        36,
        31,
        3,
        colors(x - 20, 0, x + 20, 0, ["#435563", "#182530", "#344453"]),
        "#465563",
      );
      rounded(x - 30, y + 29, 60, 10, 2, steel(y + 29, 10));
      bolt(x - 20, y + 33);
      bolt(x + 20, y + 33);
    }
  }
  function valve(x, y, v, c) {
    glow(x, y, 32, c + "2a");
    ellipse(x, y, 21, 21, "#111b25");
    ellipse(x, y, 19, 19, steel(y - 19, 38));
    ellipse(x, y, 15, 15, "#13232e");
    g.save();
    g.translate(x, y);
    g.rotate((1 - v) * 1.56);
    trace(
      [
        [-14, 0],
        [14, 0],
      ],
      c,
      4,
    );
    ellipse(0, 0, 4.5, 4.5, off);
    g.restore();
  }
  function condenser() {
    const f = r.flow,
      w = r.water,
      dt = r.rise;
    const outlet = dt > 10 ? "#ff9662" : "#61ebd4";
    const inlet = [
        [21, 195],
        [195, 195],
      ],
      exit = [
        [562, 195],
        [740, 195],
      ],
      steam = [
        [582, 45],
        [464, 45],
        [464, 100],
      ],
      drain = [
        [304, 286],
        [304, 347],
        [174, 347],
      ];
    for (const [p, c, s] of [
      [inlet, cold, w * 0.35],
      [exit, outlet, w * 0.35],
      [steam, gold, f * 20],
      [drain, mist, f * 19],
    ]) {
      pipe(p, 22, c);
      jets(p, c, s, 4, 31);
    }
    arrow(46, 195, off);
    arrow(721, 195, off);
    arrow(547, 45, off, Math.PI);
    arrow(201, 347, off, Math.PI);
    valve(119, 195, w / 400, cold);
    valve(505, 45, f / 7, gold);
    feet(215, 544, 297);
    rounded(165, 81, 430, 228, 52, steel(81, 228), "#9eafba");
    rounded(177, 98, 406, 194, 35, "#0b151e");
    rounded(
      180,
      101,
      400,
      188,
      32,
      colors(160, 0, 590, 0, ["#184862", "#112c3b", "#113540", dt > 10 ? "#673a28" : "#23665d"]),
    );
    for (let j = 0; j < 4; j++) {
      const y = 132 + 42 * j;
      jets(
        [
          [185, 195],
          [210, y],
          [235, y],
        ],
        cold + "bf",
        w * 0.21,
        3,
        19,
      );
      jets(
        [
          [525, y],
          [550, y],
          [575, 195],
        ],
        outlet + "bf",
        w * 0.21,
        3,
        19,
      );
    }
    rounded(231, 96, 298, 198, 3, colors(0, 97, 0, 290, ["#513929", "#221f20", "#122634", "#2e6076"]));
    glow(447, 127, 95, "#ffb97040");
    for (let k = 0; k < 64; k++) {
      const u = (k * 0.618 + t * (0.12 + f * 0.016)) % 1,
        x = 460 + (((k * 77) % 245) - 207) * Math.sin(u * Math.PI) - 153 * u,
        y = 103 + 181 * u;
      if (x < 236 || x > 523) continue;
      if (u < 0.5) ellipse(x, y, 2, 2, gold + "8c");
      else ellipse(x, y, 1.7, 3.3, mist + "c2");
    }
    for (let j = 0; j < 4; j++) {
      const y = 132 + 42 * j;
      rounded(230, y - 12, 300, 24, 3, steel(y - 12, 24));
      rounded(
        230,
        y - 8,
        300,
        16,
        2,
        colors(232, 0, 529, 0, ["#115177", "#17455a", dt > 10 ? "#853f23" : "#24656a"]),
      );
      jets(
        [
          [232, y],
          [527, y],
        ],
        colors(232, 0, 527, 0, [cold, "#c4ffff", outlet]),
        w * 0.32,
      );
      arrow(380, y, off, 0, 0.65);
      for (const x of [308, 452]) {
        trace(
          [
            [x, y - 25],
            [x, y - 14],
          ],
          gold,
          2,
        );
        arrow(x, y - 17, gold, Math.PI / 2, 0.5);
      }
    }
    for (const x of [228, 532]) flange(x, 195, 244);
    rounded(237, 99, 286, 191, 1, "#ffffff03", "#a0b2bc70");
    trace(
      [
        [247, 278],
        [341, 278],
        [349, 280],
        [436, 278],
        [512, 278],
      ],
      mist + "72",
      3,
    );
    tag(21, 124, "River in", Math.round(w * 10) / 10 + " kg/s", cold);
    tag(738, 124, "Return", "+" + dt.toFixed(2) + " K", outlet, "right");
    tag(598, 30, "Steam in", f.toFixed(2) + " kg/s", gold);
    tag(21, 331, "Condensate", "x = 0", mist);
    tag(21, 29, "Exhaust · 20 kPa", "x = " + r.quality.toFixed(2), gold);
    tag(738, 331, "Heat to river", (r.heat / 1000).toFixed(2) + " MW", outlet, "right");
  }

  function mixer() {
    const a = r.flow,
      b = r.water,
      q = r.quality;
    const hot = [
        [22, 112],
        [280, 112],
      ],
      liquid = [
        [22, 280],
        [280, 280],
      ],
      out = [
        [495, 198],
        [738, 198],
      ];
    for (const [p, c, v] of [
      [hot, gold, a * 21],
      [liquid, cold, b * 36],
      [out, mint, (a + b) * 16],
    ]) {
      pipe(p, 25, c);
      jets(p, c, v, 5);
      arrow(p[0][0] + (p === out ? 212 : 26), p[0][1], off);
    }
    valve(146, 280, b / 4, cold);
    feet(286, 460, 314);
    rounded(226, 72, 288, 248, 50, steel(72, 248), "#b6c8d1");
    rounded(242, 87, 256, 218, 34, "#081217");
    const tone = colors(0, 90, 0, 306, ["#684029", "#38403b", "#1a323a", "#164561"]);
    rounded(248, 92, 244, 208, 29, tone);
    for (const x of [208, 530]) for (const y of x === 208 ? [112, 280] : [198]) flange(x, y, 60);
    rounded(358, 56, 24, 168, 4, colors(358, 0, 382, 0, lighting));
    rounded(314, 16, 112, 46, 9, steel(16, 46), "#9bacb5");
    for (let j = 0; j < 9; j++) rounded(322 + j * 11, 20, 6, 36, 2, "#1a2832");
    rounded(304, 57, 132, 15, 3, steel(57, 15));
    bolt(314, 64);
    bolt(425, 64);
    glow(370, 190, 117, "#b6ffff24");
    glow(
      275,
      115,
      109,
      "#ff9044" +
        Math.round(13 + 74 * clamp((r.temperature - 523.15) / 50))
          .toString(16)
          .padStart(2, "0"),
    );
    for (let k = 0; k < 66; k++) {
      const water = k % 2 === 0,
        u = (k * 0.618 + t * (water ? 0.22 + b * 0.11 : 0.68)) % 1;
      const x = 254 + u * 230,
        theta = u * 10 + k * 1.21 + t * 2;
      const y = 198 + (water ? 78 : -78) * (1 - u) ** 1.15 + Math.sin(theta) * u * (1 - u) * 150;
      ellipse(x, y, water ? 2.5 : 1.7, water ? 2.5 : 1.7, (u > 0.64 ? mint : water ? cold : gold) + "cb");
    }
    function blade(theta) {
      const a = Math.cos(theta),
        b = Math.sin(theta);
      const pt = (l, y, v) => [370 + a * l - b * v, 195 + y + 0.28 * (b * l + a * v)];
      trace(
        [pt(8, 8, -10), pt(80, 12, -15), pt(84, -10, 12), pt(24, -8, 11)],
        b > 0 ? "#a8c6d2" : "#5f7a89",
        1,
        true,
      );
      trace([pt(10, 8, -10), pt(80, 12, -15), pt(84, -10, 12)], "#d0e1ec", 2);
    }
    const angles = [0, 1, 2, 3].map((k) => (k * TAU) / 4 + t * 3.5);
    angles.sort((x, y) => Math.sin(x) - Math.sin(y));
    angles.slice(0, 2).forEach(blade);
    rounded(349, 179, 42, 39, 10, colors(349, 0, 391, 0, lighting));
    angles.slice(2).forEach(blade);
    for (let j = 0; j < 4; j++) {
      g.beginPath();
      g.ellipse(370, 127 + 46 * j, 85, 15, 0, t * 2 + j * 2, t * 2 + j * 2 + 3.65);
      g.strokeStyle = j < 2 ? gold + "6e" : cold + "7d";
      g.lineWidth = 2;
      g.stroke();
    }
    for (const x of [235, 505]) for (const y of [132, 177, 224, 265]) bolt(x, y);
    tag(24, 46, "Steam in", (r.temperature - 273.15).toFixed(1) + " °C", gold);
    tag(24, 319, "Liquid in", b.toFixed(2) + " kg/s", cold);
    tag(475, 26, "Fan input", r.fan.toFixed(0) + " kW", mist);
    tag(736, 128, "Mixture", "x = " + q.toFixed(3), mint, "right");
    tag(736, 243, "Outlet flow", (a + b).toFixed(2) + " kg/s", mint, "right");
  }
  function turbine() {
    const f = r.flow,
      v = r.velocity,
      a = r.area;
    const top = (x) => 146 - (x - 157) * 0.222;
    const low = (x) => 430 - top(x);
    const steam = [
        [25, 174],
        [205, 174],
      ],
      exhaust = [
        [515, 125],
        [735, 125],
      ];
    pipe(steam, 31, gold);
    jets(steam, gold, f * 4, 5);
    arrow(45, 174, off);
    const d = 32 + 20 * clamp(a / 1800);
    pipe(exhaust, d, mist);
    jets(exhaust, mist, 40 + v * 0.09, 6);
    arrow(714, 125, off);
    feet(255, 502, 328);
    rounded(235, 274, 40, 56, 4, steel(274, 56));
    const body = [
      [160, top(160)],
      [540, top(540)],
      [569, 86],
      [569, 344],
      [540, low(540)],
      [160, low(160)],
    ];
    trace(body, "#7f98a7", 5);
    trace(body, steel(60, 300), 1, true);
    const liner = [
      [170, 160],
      [545, 78],
      [545, 352],
      [170, 270],
    ];
    trace(liner, colors(174, 0, 545, 0, ["#5c3823", "#331f1b", "#1c2b33", "#164350"]), 1, true);
    const stream = colors(153, 0, 545, 0, [gold, "#f8a555", "#ebe3d0", mist]);
    for (let s of [-1, 1]) {
      for (let j = 0; j < 8; j++) {
        const k = (j + 1) * 0.1;
        jets(
          [
            [155, 215 + s * (23 + 29 * k)],
            [541, 215 + s * (28 + 108 * k)],
          ],
          stream,
          (f + 8) * 3.2 + j * 1.5,
          1.5,
          41,
        );
      }
    }
    rounded(120, 201, 573, 28, 5, steel(201, 28));
    for (let j = 0; j < 5; j++) {
      const x = 188 + 72 * j,
        h = 215 - top(x) - 22;
      for (let s of [-1, 1]) {
        trace(
          [
            [x, 215 - s * h],
            [x + 8, 215 - s * h],
            [x + 26, 215 - s * 27],
            [x + 14, 215 - s * 27],
          ],
          "#71818b",
          1,
          true,
        );
        trace(
          [
            [x + 8, 215 - s * h],
            [x + 26, 215 - s * 27],
          ],
          "#c4d2d7",
          1.5,
        );
      }
      const u = x + 37;
      const spin = t * (2.3 + f * 0.03);
      rounded(u - 10, 215 - h, 17, h * 2, 6, steel(215 - h, 2 * h));
      for (let k = 0; k < 16; k++) {
        const theta = spin + (k * TAU) / 16;
        if (Math.cos(theta) < 0) continue;
        const p = Math.sin(theta),
          n = Math.sin(theta + 0.23),
          l = 28;
        trace(
          [
            [u - 2, 215 + p * l],
            [u + 8, 215 + n * l],
            [u + 22, 215 + n * h],
            [u + 5, 215 + p * h],
          ],
          colors(0, 215 - h, 0, 215 + h, ["#7796a6", "#f5e3cd", "#5a6872", "#19364c"]),
          1,
          true,
        );
        trace(
          [
            [u - 2, 215 + p * l],
            [u + 5, 215 + p * h],
          ],
          "#f5f9fc99",
          1,
        );
      }
      rounded(u - 19, 188, 43, 54, 6, steel(188, 54), "#15232a");
      for (let k = 0; k < 6; k++) {
        const theta = spin + (k * TAU) / 6;
        if (Math.cos(theta) > 0)
          trace(
            [
              [u - 16, 215 + 25 * Math.sin(theta)],
              [u + 20, 215 + 25 * Math.sin(theta)],
            ],
            "#e1edf874",
            2,
          );
      }
    }
    for (const x of [160, 548]) flange(x, 215, 2 * (215 - top(x)) + 12, 17);
    flange(117, 174, 60);
    flange(593, 125, d + 25);
    rounded(596, 189, 95, 52, 9, steel(189, 52), "#11171b");
    for (let k = 0; k < 8; k++) {
      const theta = t * (2.3 + f * 0.03) + (k * TAU) / 8;
      if (Math.cos(theta) > 0)
        trace(
          [
            [610, 215 + 24 * Math.sin(theta)],
            [678, 215 + 24 * Math.sin(theta)],
          ],
          "#10212e",
          4,
        );
    }
    flange(601, 215, 68);
    flange(690, 215, 68);
    for (let k = 0; k < 3; k++) {
      const x = 227 + k * 19,
        y = top(x) - 7;
      jets(
        [
          [x, y],
          [x, y - 45],
        ],
        gold,
        33,
        2,
        17,
      );
      arrow(x, y - 42, gold, -Math.PI / 2, 0.65);
    }
    tag(21, 99, "Steam in", f.toFixed(2) + " kg/s", gold);
    tag(246, 27, "Heat loss · 30 kJ/kg", null, gold, "center");
    if (i === 1) {
      const reading = r.x ?? r.fill * 1500;
      const u = clamp((reading - 300) / 1200);
      tag(735, 30, "Sensor", reading.toFixed(0) + " m/s", mist, "right");
      rounded(612, 83, 120, 8, 3, "#263a4e");
      rounded(612, 83, 1 + 119 * u, 8, 3, cold);
      trace(
        [
          [612 + 119 * u, 79],
          [612 + 119 * u, 95],
        ],
        off,
        2,
      );
    } else tag(735, 30, "Exhaust", i === 0 ? "25 kPa" : v.toFixed(0) + " m/s", mist, "right");
    if (i === 2) {
      const load = r.x ?? r.fill * 15,
        c = r.value < 0 ? "#ff866f" : mint;
      tag(733, 281, "Grid load", load.toFixed(2) + " MW", c, "right");
      for (let k = 0; k < 14; k++) {
        const active = k < Math.round(14 * clamp(load / 15));
        rounded(594 + 10 * k, 332, 7, 18, 1, active ? c : "#263a4e");
      }
    } else tag(733, 281, "Exhaust state", "x = " + r.quality.toFixed(2), mint, "right");
    tag(23, 308, "Inlet state", "10 MPa · 550 °C", gold);
  }
  if (C.device === "condenser") condenser();
  if (C.device === "mixer") mixer();
  if (C.device === "turbine") turbine();
  g.restore();
};
