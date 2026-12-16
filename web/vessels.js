/* Survey station illustrations. Coordinates in logical display pixels.
   Geometry is schematic. Process points and instrument values come from solve(). */
(() => {
  const aqua = "#6aebe0",
    gold = "#ffb469",
    paper = "#e8f2f5",
    muted = "#a8bfce",
    steel = "#567183",
    dark = "#091318";
  const bound = (n) => Math.max(0, Math.min(n, 1));
  const metal = ["#324854", "#708b9b", "#d5e5eb", "#93aab5", "#597281", "#253843", "#536d7a"];
  const round = (n, d = 1) => Number(n.toFixed(d)).toString();
  function drawVessel(g, C, i, r, t = 0) {
    g.save();
    const { id } = C;
    const ramp = (x, y, a, b, colors = metal) => {
      const f = g.createLinearGradient(x, y, a, b);
      colors.forEach((c, n) => f.addColorStop(n / (colors.length - 1), c));
      return f;
    };
    const box = (x, y, w, h, rad, color, line, weight = 1) => {
      g.beginPath();
      g.roundRect(x, y, w, h, rad);
      if (color) {
        g.fillStyle = color;
        g.fill();
      }
      if (line) {
        g.strokeStyle = line;
        g.lineWidth = weight;
        g.stroke();
      }
    };
    const trace = (pts, color, width = 1, dash = []) => {
      g.beginPath();
      pts.forEach(([x, y]) => g.lineTo(x, y));
      g.lineJoin = "round";
      g.lineCap = "round";
      g.lineWidth = width;
      g.strokeStyle = color;
      g.setLineDash(dash);
      g.stroke();
      g.setLineDash([]);
    };
    const dot = (x, y, z, color) => {
      g.beginPath();
      g.arc(x, y, z, 0, 2 * Math.PI);
      g.fillStyle = color;
      g.fill();
    };
    const caption = (x, y, str, color = paper, font = 19, weight = 500, align = "center") => {
      g.fillStyle = color;
      g.textAlign = align;
      g.textBaseline = "middle";
      g.font = weight + " " + font + "px Helvetica,Arial,sans-serif";
      g.fillText(str, x, y);
    };
    const arrow = (x, y, dx, dy, color) => {
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(dy, dx));
      let l = Math.hypot(dx, dy);
      trace(
        [
          [0, 0],
          [l - 1, 0],
        ],
        color,
        2.25,
      );
      trace(
        [
          [l - 7, -5],
          [l, 0],
          [l - 7, 5],
        ],
        color,
        2.25,
      );
      g.restore();
    };
    const bolt = (x, y, z = 4) => {
      dot(x, y, z + 1, "#132634");
      dot(x, y, z, ramp(x - z, y - z, x + z, y + z, ["#f0f7fb", "#93a5b4", "#273e4a"]));
      trace(
        [
          [x - 1.7, y + 1.7],
          [x + 1.7, y - 1.7],
        ],
        dark,
        1.1,
      );
    };
    const cap = (x, y, w, h, rad = 4) => box(x, y, w, h, rad, ramp(x, y, x, y + h), dark, 1.5);
    const rail = (x, y, w, h, rad = 3) => box(x, y, w, h, rad, ramp(x, y, x + w, y), dark, 1.5);
    function particles(x, y, w, h, count, temp, press = 0) {
      // Marker count illustrates the stored mass. It never denotes a fill volume.
      // On table-lookup stages without a supplied temperature, use
      // pressure to drive the cutaway color. Never infer a temperature.
      const warm = temp == null ? bound(press / 650) : bound((temp - 300) / 415);
      const moving = temp == null ? 1 : Math.sqrt(temp / 300);
      const color = warm > 0.4 ? "#ffd095" : "#9cedfa";
      const ink = warm > 0.4 ? "#ffa267" : aqua;
      box(x, y, w, h, 0, ramp(x, y, x, y + h, ["#05111b", warm > 0.4 ? "#522a23" : "#104053", "#0c202a"]));
      for (let j = 0; j < count; j++) {
        const bounce = (n) => Math.abs((n % 2) - 1);
        const px = x + 4 + (w - 8) * bounce(3 + 0.721 * j + t * moving * (0.045 + (0.11 * (j % 7)) / 6));
        const py = y + 3 + (h - 6) * bounce(8 + 0.473 * j + t * moving * (0.1 + (0.33 * (j % 9)) / 8));
        g.globalAlpha = 0.34 + 0.13 * (j % 5);
        dot(px, py, 1.2 + 0.49 * (j % 3), j % 3 ? ink : color);
      }
      g.globalAlpha = 1;
      box(x, y, w, h, 0, ramp(x, y, x + w, y, ["#0007", "#fff1", "#ffffff03", "#0114", "#0006"]));
    }
    function coil(top, bottom) {
      const d = (bottom - top - 9) / 6;
      for (let n = 0; n < 6; n++) {
        const y = top + 7 + n * d;
        trace(
          [
            [145, y],
            [230, y + d * 0.42],
          ],
          "#4a6270",
          6,
        );
      }
      for (let n = 0; n < 6; n++) {
        const y = top + 7 + n * d;
        const p = [
          [230, y + d * 0.42],
          [145, y + d],
        ];
        trace(p, dark, 7);
        trace(p, ramp(145, 0, 230, 0), 5);
        trace(
          [
            [148, y + d - 1],
            [227, y + d * 0.42 - 1],
          ],
          "#fcfdff77",
        );
      }
      cap(137, bottom - 4, 100, 7, 2);
    }
    function piston() {
      // Match the piston displacement to the enclosed volume in each cutaway.
      const heightUnit = id === 1 ? 4500 : id === 2 ? 104 : 40;
      const yFor = (f) =>
        321 -
        heightUnit *
          (id === 1 ? 0.055 * f : id === 2 ? 1 + (f - 0.15) / 0.7 : r.path[0][0] * (1 + (f - 0.2) / 3));
      const y = 321 - r.volume * heightUnit,
        lower = id === 2 ? 0.15 : 0.2,
        upper = id === 2 ? 0.85 : 0.9;
      const h = 321 - y,
        w = 186;
      const temp = r.temperature;
      // Chamber rear, fixed frame, gas and piston pin.
      box(73, 49, 228, 285, 13, "#253948", steel, 1);
      box(87, 53, 200, 271, 5, ramp(87, 0, 287, 0, ["#101c23", "#2d424d", "#15242c", "#0a1218"]));
      for (let n = 0; n < 10; n++)
        trace(
          [
            [98, 74 + n * 26],
            [276, 74 + n * 26],
          ],
          "#ffffff10",
        );
      particles(94, y, w, h, id === 1 ? Math.round(r.pressure * 0.095) : 79, temp, r.pressure);
      if (id === 3 && r.quality != null && r.quality < 1) {
        // Phase strip is symbolic. Liquid mass percentage is not volume percentage.
        const wet = bound(1 - r.quality),
          color = "#66d2f0";
        box(94, 315, 186, 6, 0, "#266f8d");
        for (let j = 0; j < 8; j++) {
          const x = 102 + j * 24,
            py = 312 - ((j * 12 + t * 26) % 30);
          dot(x, py, 1.2 + 2 * wet, color);
        }
        trace(
          Array.from({ length: 40 }, (_, n) => [94 + (n * w) / 39, 314 + 1.9 * Math.sin(n * 0.8 + t * 2)]),
          color,
          1.8,
        );
      }
      if (id === 1) {
        // A rigid link carries the load upward with the piston.
        rail(172, y - 44, 30, 27);
        cap(117, y - 55, 140, 15, 3);
        for (let j = 0; j < 3; j++) arrow(136 + 51 * j, y - 75, 0, 17, gold);
      } else {
        const contact = yFor(id === 2 ? 0.5 : 0.2);
        coil(44, Math.min(contact, y) - 21);
        cap(70, 31, 234, 16);
        bolt(82, 40);
        bolt(292, 40);
      }
      rail(72, 49, 22, 281);
      rail(280, 49, 22, 281);
      if (id !== 1) {
        for (const a of [92, 257]) {
          cap(a, yFor(lower), 25, 12, 2);
          if (id === 2) cap(a, yFor(upper) - 33, 25, 12, 2);
          box(a, yFor(lower), 25, 3, 1, gold);
          if (id === 2) box(a, yFor(upper) - 24, 25, 3, 1, gold);
        }
      }
      // Face and sealing rings.
      cap(93, y - 21, 188, 21, 3);
      for (const edge of [94, 266]) {
        box(edge, y - 18, 14, 14, 2, "#182a32");
        for (let z of [5, 11]) box(edge, y - 18 + z, 14, 2, 0, aqua);
      }
      for (const a of [124, 250]) bolt(a, y - 10, 4.5);
      box(70, 322, 234, 15, 3, ramp(70, 322, 70, 337), dark);
      for (const a of [83, 291]) bolt(a, 329);
      // Linear position indicator, schematic stroke.
      trace(
        [
          [45, 67],
          [45, 321],
        ],
        steel,
        2,
      );
      for (let k = 0; k <= 20; k++)
        trace(
          [
            [45, 321 - k * 12.7],
            [k % 5 ? 52 : 59, 321 - k * 12.7],
          ],
          muted,
          1.2,
        );
      trace(
        [
          [33, y],
          [62, y],
        ],
        aqua,
        3,
      );
      dot(33, y, 4, aqua);
      if (id !== 1) {
        const start = yFor(lower),
          stop = yFor(upper);
        trace(
          [
            [311, stop],
            [335, stop],
            [335, start],
            [311, start],
          ],
          steel,
          1.6,
        );
        trace(
          [
            [316, y],
            [335, y],
          ],
          aqua,
          2.5,
        );
        dot(335, y, 4, aqua);
      }
      const tag =
        id === 3 && r.quality != null
          ? "x = " + r.quality.toFixed(3)
          : id === 1
            ? "Air"
            : id === 2
              ? r.temperature.toFixed(0) + " K"
              : "Steam";
      const mw = Math.max(78, tag.length * 11 + 16);
      box(187 - mw / 2, y + h / 2 - 15, mw, 30, 4, "#0a141ddf");
      caption(187, y + h / 2, tag, paper, 19, 600);
      caption(
        187,
        363,
        id === 1
          ? i
            ? "Constant load"
            : "Volume locked"
          : y > yFor(lower) - 0.1
            ? "Lower stops"
            : id === 2 && y <= yFor(upper) + 0.1
              ? "Upper stops"
              : id === 2 && y > yFor(0.5) + 0.1
                ? "Free travel"
                : "Spring engaged",
        muted,
        19,
        600,
      );
    }
    function plot() {
      const pts = r.path || [[r.volume, r.pressure]];
      const vScale = id === 1 ? 1000 : 1;
      const vmax = Math.max(...pts.map((p) => p[0] * vScale), [0, 55, 2.2, 6][id]);
      const pmax = Math.max(id === 1 ? 900 : 800, ...pts.map((p) => p[1]));
      const left = 433,
        right = 715,
        base = 286,
        top = 67;
      const X = (v) => left + ((right - left) * v * vScale) / vmax,
        Y = (p) => base - ((base - top) * p) / pmax;
      const data = pts.map(([v, p]) => [X(v), Y(p)]);
      const [cx, cy] = data.at(-1);
      caption(left, 31, "Pressure  /  kPa", paper, 19, 600, "left");
      for (let j = 0; j <= 4; j++) {
        const y = Y((j * pmax) / 4),
          x = X((j * vmax) / vScale / 4);
        trace(
          [
            [left, y],
            [right, y],
          ],
          "#385362",
          1,
          [3, 5],
        );
        trace(
          [
            [x, base],
            [x, top],
          ],
          "#385362",
          1,
          [3, 5],
        );
        caption(left - 12, y, round((j * pmax) / 4, 0), muted, 18, 500, "right");
        if (j % 2 === 0) caption(x, base + 20, round((j * vmax) / 4, 2), muted, 18);
      }
      trace(
        [
          [left, top - 8],
          [left, base],
          [right + 9, base],
        ],
        muted,
        1.5,
      );
      caption((left + right) / 2, 339, "Volume  /  " + (id === 1 ? "L" : "m³"), paper, 19, 600);
      const x0 = data[0][0];
      g.beginPath();
      g.moveTo(x0, base);
      for (const [x, y] of data) g.lineTo(x, y);
      g.lineTo(cx, base);
      g.closePath();
      g.fillStyle = ramp(left, top, left, base, ["#4ce2d5aa", "#48e6d717"]);
      g.fill();
      // The work done before contact and under spring loading are two
      // distinct areas. Vertical heating at either stop adds no area.
      if (id === 2 && r.volume > 1.5) {
        const endP = Math.min(r.pressure, 500);
        g.beginPath();
        g.moveTo(X(1.5), base);
        g.lineTo(X(1.5), Y(300));
        g.lineTo(cx, Y(endP));
        g.lineTo(cx, base);
        g.closePath();
        g.fillStyle = ramp(left, top, left, base, ["#ffab5fc9", "#dc8b382c"]);
        g.fill();
        trace([[X(1.5), Y(300)], [X(1.5), base]], gold, 1.25, [4, 4]);
      }
      trace(
        [
          [left, cy],
          [cx, cy],
          [cx, base],
        ],
        "#9be6eb88",
        1.2,
        [4, 4],
      );
      trace(data, aqua, 3.5);
      dot(...data[0], 5, muted);
      dot(cx, cy, 12 + 1.8 * Math.sin(t * 3), "#ffa95133");
      dot(cx, cy, 6, gold);
      const work = pts.slice(1).reduce((sum, [v, p], k) => sum + (pts[k][1] + p) * 0.5 * (v - pts[k][0]), 0);
      const note =
        pts.length === 1
          ? "Initial state"
          : Math.abs(work) < 1e-8
            ? "Fixed volume · W = 0"
            : "Shaded work   " + work.toFixed(2) + " kJ";
      if (id === 2 && r.volume > 1.5) {
        caption((left + right) / 2, 367, "150 + " + (work - 150).toFixed(1) + " = " + work.toFixed(1) + " kJ", muted, 18, 500);
      } else caption((left + right) / 2, 367, note, muted, 18, 500);
    }
    function gauge(cx, cy, value, max, label, color, unit, digits = 0) {
      const begin = -Math.PI * 1.16,
        end = 0.16 * Math.PI;
      dot(cx, cy, 70, ramp(cx - 70, cy - 70, cx + 70, cy + 70));
      dot(cx, cy, 66, "#08131b");
      const arc = (rad, angle, c, w) => {
        g.beginPath();
        g.arc(cx, cy, rad, begin, angle);
        g.strokeStyle = c;
        g.lineWidth = w;
        g.stroke();
      };
      const ang = begin + bound(value / max) * (end - begin);
      arc(59, end, "#364c59", 4);
      arc(59, ang, color, 4);
      for (let j = 0; j < 25; j++) {
        g.save();
        g.translate(cx, cy);
        g.rotate(begin + ((end - begin) * j) / 24);
        trace(
          [
            [47 + (j % 4 ? 4 : 0), 0],
            [54, 0],
          ],
          j % 4 ? steel : paper,
          j % 4 ? 1 : 2,
        );
        g.restore();
      }
      g.save();
      g.translate(cx, cy);
      g.rotate(ang);
      trace(
        [
          [-8, 0],
          [47, 0],
        ],
        color,
        3,
      );
      dot(0, 0, 7, steel);
      dot(0, 0, 3, paper);
      g.restore();
      box(cx - 51, cy + 22, 102, 23, 5, dark);
      caption(cx, cy + 34, value.toFixed(digits) + " " + unit, paper, 18, 600);
      caption(cx, cy + 86, label, muted, 18);
    }
    function tank() {
      const temp = r.temperature,
        hot = temp > 405,
        active = r.inlet && r.admitted > 0;
      const inlet = active ? aqua : muted;
      const gas = id === 8 ? "Oxygen" : "Air",
        volume = id === 7 ? "0.20" : id === 8 ? "0.80" : "1.00";
      const shroud = () => {
        g.beginPath();
        g.roundRect(181, 103, 337, 171, 75);
      };
      // Cradle and rounded pressure vessel.
      for (const x of [222, 426]) {
        rail(x, 245, 40, 56, 5);
        cap(x - 14, 298, 68, 12, 3);
        bolt(x - 7, 304);
        bolt(x + 47, 304);
      }
      box(161, 81, 377, 216, 94, ramp(0, 81, 0, 297), dark, 2);
      box(
        172,
        93,
        355,
        192,
        84,
        ramp(0, 93, 0, 285, ["#1c3441", "#7a939b", "#092231", "#5c7488"]),
        paper,
        1.2,
      );
      g.save();
      shroud();
      g.clip();
      particles(181, 103, 337, 171, Math.floor(33 + 173 * bound(r.fill)), temp);
      if (active) {
        for (let n = 0; n < 18; n++) {
          const q = (t * 0.67 + n / 18) % 1;
          dot(182 + 123 * q, 189 + Math.sin(7 * n + t) * (5 + 22 * q), 2.7, aqua);
        }
      }
      box(282, 142, 137, 82, 9, "#08141bd9", "#c6edfa30");
      caption(350, 166, gas, muted, 18, 600);
      caption(350, 199, r.mass.toFixed(3) + " kg", paper, 25, 600);
      g.restore();
      // Annular flange bolts and insulating shell.
      for (let j = -1; j <= 1; j += 2) {
        for (let k = -2; k <= 2; k++) {
          const a = (k * Math.PI) / 5;
          bolt((j < 0 ? 263 : 436) + j * 95 * Math.cos(a), 189 + 101 * Math.sin(a), 4);
        }
      }
      for (const x of [297, 350, 403]) for (const y of [88, 290]) bolt(x, y);
      if (id === 8) {
        for (let x = 259; x < 430; x += 14) {
          trace(
            [
              [x, 78],
              [x + 6, 73],
              [x + 12, 78],
            ],
            "#c2d7d8",
            2,
          );
          trace(
            [
              [x, 301],
              [x + 6, 306],
              [x + 12, 301],
            ],
            "#c2d7d8",
            2,
          );
        }
        caption(350, 50, "Insulated   Q = 0", aqua, 19, 600);
      } else if (r.heat < 0) {
        for (let j = 0; j < 3; j++) {
          const x = 228 + 121 * j;
          const a = (t * 32) % 22;
          arrow(x, 81 - a / 2, 0, -26, gold);
        }
        caption(350, 24, "Heat out   " + Math.abs(r.heat).toFixed(1) + " kJ", gold, 18, 600);
      } else caption(350, 51, "Rigid vessel", paper, 19, 600);
      // Flow line and shutter at the inlet.
      cap(19, 164, 183, 49, 4);
      box(19, 177, 184, 23, 2, active ? "#144246" : "#172632");
      for (const x of [44, 152]) {
        rail(x, 155, 12, 68);
        bolt(x + 6, 161);
        bolt(x + 6, 216);
      }
      if (active) {
        g.save();
        g.beginPath();
        g.rect(19, 177, 184, 23);
        g.clip();
        for (let j = -1; j < 6; j++) {
          const x = 14 + j * 43 + ((t * 72) % 43);
          arrow(x, 188, 20, 0, aqua);
        }
        g.restore();
      }
      rail(91, 116, 14, 55);
      cap(75, 139, 46, 14);
      cap(64, 112, 68, 12, 6);
      box(68, 110, 60, 6, 3, active ? aqua : gold);
      dot(98, 189, 29, "#12222e");
      dot(98, 189, 24, ramp(72, 170, 123, 205));
      dot(98, 189, 20, "#0d1c24");
      trace(
        active
          ? [
              [79, 189],
              [117, 189],
            ]
          : [
              [98, 170],
              [98, 208],
            ],
        active ? aqua : gold,
        6,
      );
      bolt(98, 189, 5);
      caption(97, 88, active ? "Inlet open" : "Inlet shut", inlet, 18, 600);
      if (id === 8) {
        caption(95, 252, "Supply", muted, 17);
        caption(95, 275, r.lineTemperature.toFixed(1) + " K", aqua, 18, 600);
      } else if (id === 9 && i < 2) {
        caption(95, 252, "Energy in air", muted, 17);
        caption(95, 275, r.inletEnergy.toFixed(1) + " kJ", aqua, 18, 600);
      } else if (active) {
        caption(95, 252, "Mass added", muted, 17);
        caption(95, 275, r.admitted.toFixed(3) + " kg", aqua, 18, 600);
      } else if (i > 0) {
        caption(95, 252, "Sealed", muted, 17);
        caption(95, 275, "Δm = 0", aqua, 18, 600);
      }
      // Resistance coil in the final case is energized only during the fill.
      if (id === 9) {
        const on = active && r.heater > 0,
          col = on ? gold : steel;
        for (const x of [309, 391]) {
          rail(x - 8, 269, 16, 37);
          trace(
            [
              [x, 248],
              [x, 325],
            ],
            col,
            3,
          );
        }
        const p = [[309, 248]];
        for (let n = 0; n < 11; n++) p.push([314 + n * 7.2, 248 + (n % 2 ? 9 : -9)]);
        p.push([391, 248]);
        if (on) {
          g.save();
          g.shadowBlur = 16;
          g.shadowColor = gold;
          trace(p, "#ff904488", 8);
          g.restore();
        }
        trace(p, col, 3);
        caption(350, 351, on ? "Electrical input   " + r.heater.toFixed(1) + " kJ" : i === 0 ? "Fill plan" : "Resistor off", on ? gold : muted, 19, 600);
        caption(39, 351, volume + " m³", muted, 19, 600, "left");
      } else {
        caption(350, 351, "Fixed volume   " + volume + " m³", muted, 19, 600);
      }
      gauge(
        648,
        94,
        id === 7 ? r.pressure / 1000 : r.pressure,
        id === 7 ? 12 : id === 8 ? 1000 : 900,
        "Pressure",
        aqua,
        id === 7 ? "MPa" : "kPa",
        id === 7 ? 3 : 0,
      );
      gauge(648, 273, temp, id === 8 ? 500 : 800, "Temperature", hot ? gold : aqua, "K", 1);
    }
    if (C.device === "piston") {
      piston();
      plot();
    } else tank();
    g.restore();
  }
  globalThis.drawVessel = drawVessel;
})();
