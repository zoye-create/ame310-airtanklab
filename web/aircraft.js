/* VECTOR | Meridian survey aircraft VE–01. Local x starboard, y up, z aft.
   All geometry, panel artwork and instrumentation are generated in the client. */
(() => {
  "use strict";
  const T = THREE,
    π = Math.PI,
    τ = 2 * π,
    V = (...p) => new T.Vector3(...p);
  const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
  const mix = (a, b, t) => a + t * (b - a);
  const components = ["intake", "compressor", "heater", "turbine", "nozzle", "aux", "tank", "payload"];
  // Deterministic positions allow the player to pause or scrub installation.
  function installation(t) {
    const ease = (a, b) => {
      const v = clamp((t - a) / (b - a));
      return v * v * (3 - 2 * v);
    };
    const rise = 1.1 * (1 - ease(0.912, 0.997)),
      pickup = t <= 0.67,
      x = -5.35 * (1 - ease(0.09, 0.42)) - 16.2 * ease(0.755, 0.971),
      lift = 0.421 + 0.38 * (1 - ease(0.04, 0.145)) + 1.879 * ease(0.42, 0.637) * (1 - ease(0.684, 0.78));
    return {
      rise,
      x,
      lift,
      pickup,
      y: pickup ? lift + 0.45 - 1.65 - rise : 0,
      lock: ease(0.635, 0.678),
      hatchOpen: ease(0.255, 0.41) * (1 - ease(0.846, 0.924)),
      cut: ease(0.37, 0.475) * (1 - ease(0.848, 0.922)),
    };
  }
  // Shared, state-driven primary flight display for both renderers.
  const dialAngle = (fraction) => π * (0.84 + 1.32 * clamp(fraction));
  const leverPosition = (command) => 215 - 148 * clamp(command || 0);
  function display(g, f, d, u, physical = false) {
    const white = "#f4fcff", mint = "#71ffe3", ice = "#93c8de", gold = "#ffbd57";
    g.save();
    g.textAlign = "center";
    const rect = (x, y, w, h, color) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    const read = (x, y, size, text, fill = white) => {
      g.fillStyle = fill;
      g.font = "600 " + size + "px Plex, monospace";
      g.fillText(text, x, y);
    };
    rect(0, 0, 1024, 320, "#04090e");
    function dial(x, title, val, maximum) {
      const fraction = clamp(val / maximum);
      rect(x - 123, 0, 246, 252, "#0a1a26");
      g.save();
      g.translate(x, 124);
      for (const [ratio, col] of [[1, "#355263"], [fraction, mint]]) {
        g.beginPath();
        g.arc(0, 0, 94, dialAngle(0), dialAngle(ratio));
        g.strokeStyle = col;
        g.lineWidth = 7;
        g.stroke();
      }
      for (let i = 0; i <= 40; i++) {
        g.save();
        g.rotate(dialAngle(i / 40));
        rect(101, -1, i % 5 ? 5 : 13, i % 5 ? 2 : 4, i % 5 ? ice : white);
        g.restore();
      }
      if (!physical) {
        g.rotate(dialAngle(fraction));
        rect(-12, -4, 111, 8, gold);
        g.beginPath();
        g.arc(0, 0, 11, 0, τ);
        g.fillStyle = white;
        g.fill();
      }
      g.restore();
      read(x, 197, 37, Math.round(val));
      read(x, 231, 22, title, ice);
    }
    dial(123, "RPM", d.rpm, 14000);
    dial(901, "AIR kPa", d.P, 1000);
    function control(x, title, value, col) {
      rect(x - 49, 0, 98, 320, "#172530");
      read(x, 30, 22, title, white);
      rect(x - 10, 50, 20, 185, "#03080f");
      for (let i = 0; i <= 10; i++) {
        for (const sign of [-1, 1])
          rect(x + sign * 43, leverPosition(i / 10) - 1, -sign * (i % 5 ? 9 : 19), 3, ice);
      }
      if (!physical) {
        const y = leverPosition(value);
        rect(x - 35, y - 15, 70, 36, "#020408");
        rect(x - 34, y - 17, 68, 31, "#526272");
        rect(x - 33, y - 9, 66, 20, "#162434");
        rect(x - 30, y - 4, 60, 8, col);
      }
      rect(x - 49, 252, 98, 12, "#04090e");
      read(x, 301, 24, Math.round(100 * (value || 0)) + "%", col);
    }
    control(307, "PWR", u.throttle, gold);
    control(717, "FAN", u.fan, mint);
    g.save();
    g.translate(512, 126);
    g.beginPath();
    g.rect(-144, -126, 288, 252);
    g.clip();
    g.rotate(-f.roll);
    g.translate(0, 389.6 * f.pitch);
    const sky = g.createLinearGradient(0, -130, 0, 130);
    for (const [t, color] of [[0, "#0b5480"], [0.5, "#4294ba"], [0.5, "#a37145"], [1, "#542e23"]])
      sky.addColorStop(t, color);
    rect(-900, -900, 1800, 1800, sky);
    for (let n = -16; n <= 16; n++) {
      const width = !n ? 1100 : n % 2 ? 63 : 117;
      rect(-width / 2, -n * 34, width, 3, white);
      if (n && !(n % 2))
        for (const side of [-1, 1]) read(side * 85, -n * 34 + 7, 19, n * 5);
    }
    g.restore();
    for (const side of [-1, 1]) {
      rect(512 + side * 106, 123, -side * 64, 7, gold);
      rect(512 + side * 49, 123, side * 7, 17, gold);
    }
    rect(507, 122, 10, 10, gold);
    const hdg = String(Math.round(f.heading * 180 / π) % 360).padStart(3, "0");
    rect(464, 0, 96, 32, "#06111d");
    read(512, 24, 23, hdg + "°", mint);
    const info = (x, width, text, color) => {
      rect(x, 264, width, 56, "#102533");
      read(x + width / 2, 301, 23, text, color);
    };
    info(0, 246, "TAS " + Math.round(f.speed) + " m/s", f.stall ? gold : white);
    const vs = Math.abs(f.vs) < 0.05 ? "0.0" : f.vs.toFixed(1);
    info(368, 288, f.stall ? "STALL" : (u.ap ? "AP" : "MAN") + "  V/S " + vs, f.stall ? gold : mint);
    info(778, 246, "ALT " + Math.round(f.alt) + " m", white);
    g.restore();
  }
  function create() {
    const root = new T.Group();
    function group(parent, x = 0, y = 0, z = 0) {
      const g = new T.Group();
      parent.add(g);
      g.position.set(x, y, z);
      return g;
    }
    function metal(color, m = 0.3, r = 0.39, opt = {}) {
      return new T.MeshStandardMaterial({ color, metalness: m, roughness: r, side: T.DoubleSide, ...opt });
    }
    const lit = (color, opt = {}) => new T.MeshBasicMaterial({ color, side: T.DoubleSide, ...opt });
    const navy = metal(0x14171b, 0.3, 0.31),
      paint = metal(0x27292c, 0.22, 0.31),
      white = metal(0xf5f2e7, 0.17, 0.32),
      titanium = metal(0x94a4b4, 0.66),
      alloy = metal(0xe6eff8, 0.56, 0.2),
      steel = metal(0x435469, 0.6),
      dark = metal(0x162334, 0.35),
      tire = metal(0x101320, 0.08, 0.82),
      black = lit(0x040910),
      cyan = lit(0x62f6ff),
      amber = lit(0xffb153),
      copper = metal(0xe3994b, 0.53),
      red = lit(0xff3523),
      green = lit(0x38ff99);
    function mesh(p, g, m, x = 0, y = 0, z = 0) {
      const o = new T.Mesh(g, m);
      p.add(o);
      o.position.set(x, y, z);
      return o;
    }
    function box(p, m, x, y, z, w, h, d) {
      return mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z);
    }
    function cyl(p, m, x, y, z, a, b, len, axis = "z", n = 32, open = false) {
      const o = mesh(p, new T.CylinderGeometry(b, a, len, n, 1, open), m, x, y, z);
      if (axis === "z") o.rotation.x = π / 2;
      if (axis === "x") o.rotation.z = -π / 2;
      return o;
    }
    function ring(p, m, x, y, z, r, t, axis = "z", n = 40) {
      const o = mesh(p, new T.TorusGeometry(r, t, 8, n), m, x, y, z);
      if (axis === "x") o.rotation.y = π / 2;
      if (axis === "y") o.rotation.x = π / 2;
      return o;
    }
    function pipe(p, m, r, ...path) {
      const v = path.map((a) => V(...a));
      const c = v.length === 2 ? new T.LineCurve3(...v) : new T.CatmullRomCurve3(v);
      return mesh(p, new T.TubeGeometry(c, v.length === 2 ? 1 : 4 * v.length, r, 8, false), m);
    }
    function grid(p, m, nx, ny, fn, reverse = false) {
      const pos = [],
        uv = [],
        idx = [];
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i <= nx; i++) {
          const u = i / nx,
            v = j / ny,
            [x, y, z, s = u, t = v] = fn(u, v, i, j);
          pos.push(x, y, z);
          uv.push(s, t);
          if (i * j) {
            let a = j * (nx + 1) + i,
              b = a - 1,
              c = a - nx - 1,
              d = c - 1;
            if (reverse) idx.push(d, b, c, c, b, a);
            else idx.push(d, c, b, c, a, b);
          }
        }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return mesh(p, g, m);
    }
    // A station has z, half-width, half-height, optional height and lateral offsets.
    function loft(p, m, rows, n = 44, start = 0, arc = τ) {
      return grid(p, m, n, rows.length - 1, (u, v, i, j) => {
        const [z, w, h = w, y = 0, x = 0] = rows[j],
          a = start + u * arc;
        return [x + w * Math.cos(a), y + h * Math.sin(a), z];
      });
    }
    function artwork(w, h, draw) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      draw(g, w, h);
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    }
    // Batch static geometry per material within each rigid part. Moving parts stay independent.
    function batch(p) {
      const sets = new Map();
      for (const o of p.children) {
        if (o.isGroup) {
          batch(o);
          continue;
        }
        if (!o.isMesh || o.userData.dynamic) continue;
        if (!sets.has(o.material)) sets.set(o.material, []);
        sets.get(o.material).push(o);
      }
      for (const [m, a] of sets) {
        if (a.length < 2) continue;
        const pos = [],
          uv = [],
          normal = [],
          idx = [];
        for (const o of a) {
          const g = o.geometry;
          o.updateMatrix();
          g.applyMatrix4(o.matrix);
          const at = g.attributes,
            offset = pos.length / 3;
          for (const n of at.position.array) pos.push(n);
          for (const n of at.normal.array) normal.push(n);
          for (const n of at.uv.array) uv.push(n);
          if (g.index) for (const i of g.index.array) idx.push(offset + i);
          else for (let k = 0; k < at.position.count; k++) idx.push(offset + k);
          p.remove(o);
          g.dispose();
        }
        const g = new T.BufferGeometry();
        for (const [name, a, size] of [
          ["position", pos, 3],
          ["normal", normal, 3],
          ["uv", uv, 2],
        ])
          g.setAttribute(name, new T.Float32BufferAttribute(a, size));
        g.setIndex(idx);
        mesh(p, g, m);
      }
    }
    let finish=globalThis.Finishes?.get(1);
    const carbon = "#27292c";
    let accent = carbon;
    const blue = "#077cdc";
    let ink = finish?.id?finish.trim:"#101114", paper=finish?.id?finish.body:"#f5f2e7";
    function poly(g, color, ...v) {
      g.beginPath();
      v.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.fillStyle = color;
      g.closePath();
      g.fill();
    }
    function label(g, color, x, y, size, s) {
      g.fillStyle = color;
      g.font = "900 " + size + "px Arial, sans-serif";
      g.fillText(s, x, y);
    }
    function logo(g, x, y, r) {
      g.save();
      g.translate(x, y);
      g.scale(r, r);
      poly(g, paper, [0, 0], [0.45, 0], [0.7, 0.47], [1, -0.19], [1.5, -0.19], [0.74, 1], [0.55, 1]);
      poly(g, accent, [0.83, 1], [1.6, -0.19], [1.75, -0.19], [1.02, 1]);
      g.restore();
    }
    const decals = [];
    function graphic(w, h, draw) {
      const m = metal(0xffffff, 0.13, 0.34, { map: artwork(w, h, draw) });
      decals.push(() => {
        m.map.dispose();
        m.map = artwork(w, h, draw);
      });
      return m;
    }
    const exterior = group(root),
      skin = group(exterior),
      hatch = group(exterior),
      wings = group(exterior),
      gear = group(exterior),
      cabin = group(root),
      machinery = group(root),
      lab = group(root),
      core = group(root);
    const body = [
      [-8.02, 0.028, 0.025, -0.23],
      [-7.89, 0.123, 0.113, -0.213],
      [-7.55, 0.27, 0.25, -0.16],
      [-7.1, 0.416, 0.38, -0.112],
      [-6.4, 0.572, 0.521, -0.068],
      [-5.8, 0.675, 0.6, -0.032],
      [-5.2, 0.758, 0.667, -0.018],
      [-4.37, 0.824, 0.735],
      [-3.6, 0.87, 0.78],
      [-2.7, 0.887, 0.804],
      [-1.5, 0.965, 0.848],
      [-0.4, 1.046, 0.905],
      [1, 1.065, 0.92],
      [2.5, 1.017, 0.884],
      [4.1, 0.91, 0.803],
      [5.4, 0.785, 0.715],
      [5.94, 0.703, 0.662],
      [6.13, 0.67, 0.626],
    ];
    const controls = [],
      wheels = [],
      doors = [];
    for (const side of [-1, 1]) {
      const bodyMat = graphic(4096, 768, (g, W, H) => {
        g.fillStyle = paper;
        g.fillRect(0, 0, W, H);
        g.save();
        if (side > 0) {
          g.translate(W, 0);
          g.scale(-1, 1);
        }
        poly(g, ink, [0, 570], [1390, 505], [2520, 462], [3260, 365], [W, 151], [W, H], [0, H]);
        poly(
          g,
          accent,
          [0, 531],
          [1590, 450],
          [2530, 387],
          [3370, 265],
          [W, 75],
          [W, 137],
          [3250, 350],
          [2550, 441],
          [1400, 490],
          [0, 556],
        );
        poly(g, ink, [0, 255], [670, 121], [1080, 86], [1590, 115], [1780, 212], [1110, 224], [580, 190]);
        g.strokeStyle = "#32445c80";
        g.lineWidth = 2;
        for (const x of [119, 397, 588, 867, 1490, 1735, 2495, 2965, 3415, 3760, 4000]) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, H);
          g.stroke();
          g.fillStyle = "#15244480";
          for (let y = 14; y < 750; y += 14) g.fillRect(x + 6, y, 2.7, 2.7);
        }
        for (const x of [791, 1280, 1540, 2895, 3150, 3485]) {
          g.beginPath();
          g.roundRect(x, 278, 90, 75, 12);
          g.stroke();
          g.fillStyle = ink;
          g.fillRect(x + 16, 281, 24, 5);
        }
        for (let i = 0; i < 10; i++) {
          g.fillStyle = ink;
          g.fillRect(1940 + i * 17, 256, 8, 53);
        }
        poly(g, accent === carbon ? ink : "#f3ad18", [1341, 282], [1419, 282], [1380, 341]);
        poly(g, paper, [1360, 294], [1400, 294], [1380, 323]);
        g.restore();
        const x = (a, w) => (side < 0 ? a : W - a - w);
        label(g, ink, x(898, 325), 376, 114, "VE-01");
        label(g, ink, x(900, 323), 414, 26, "MERIDIAN   /   RESEARCH");
        g.fillStyle = ink;
        g.fillRect(x(875, 374), 236, 374, 9);
        // Optical tracking targets and alternating band widths for attitude measurements.
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 2; j++) {
            g.fillStyle = (i + j) % 2 ? ink : paper;
            g.fillRect(x(1831 + 22 * i, 22), 375 + 22 * j, 22, 22);
          }
        for (const [x0, width] of [
          [667, 12],
          [697, 38],
          [746, 8],
        ]) {
          g.fillStyle = ink;
          g.fillRect(x(x0, width), 0, width, H);
        }
        label(g, ink, x(1511, 144), 387, 20, "STATIC PORT");
        label(g, ink, x(602, 96), 380, 18, "AIR DATA");
      });
      const hull = grid(
        skin,
        bodyMat,
        32,
        body.length - 1,
        (u, v, i, j) => {
          const [z, w, h, y = 0] = body[j],
            a = π * (u - 0.5);
          return [side * w * Math.cos(a), y + h * Math.sin(a), z, side < 0 ? v : 1 - v, u];
        },
        side < 0,
      );
      // Split the lower 7 strips between stations 8–11 into a sliding
      // belly panel. Its UVs and normals match the surrounding skin exactly.
      const geom = hull.geometry,
        fixed = [],
        panel = [];
      for (let i = 0; i < geom.index.count; i += 6) {
        const cell = i / 6,
          row = Math.floor(cell / 32);
        (row >= 8 && row < 11 && cell % 32 < 7 ? panel : fixed).push(...geom.index.array.slice(i, i + 6));
      }
      const slide = geom.clone();
      slide.setIndex(panel);
      geom.setIndex(fixed);
      mesh(hatch, slide, bodyMat);
      // Elliptical intake ducts converge inward above the broad wing shoulders.
      const duct = (z, w, h, x, y = -0.04) => [z, w, h, y, x * side];
      const ductArt = graphic(2048, 768, (g, w, h) => {
        g.fillStyle = paper;
        g.fillRect(0, 0, w, h);
        g.save();
        if (side > 0) {
          g.translate(w, 0);
          g.scale(-1, 1);
        }
        poly(g, ink, [0, 456], [548, 428], [1060, 392], [w, 136], [w, 711], [0, 688]);
        poly(g, accent, [0, 410], [668, 378], [1116, 303], [w, 102], [w, 129], [1060, 377], [0, 448]);
        g.strokeStyle = "#43567083";
        g.lineWidth = 2;
        for (const x of [132, 429, 763, 1028, 1368, 1690, 1808]) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, h);
          g.stroke();
          for (let y = 0; y < h; y += 13) {
            g.fillStyle = "#08203788";
            g.fillRect(x - 5, y, 2, 3);
          }
        }
        for (let i = 0; i < 11; i++) {
          g.fillStyle = ink;
          g.fillRect(793 + i * 13, 156, 7, 62);
        }
        g.strokeRect(501, 168, 217, 104);
        poly(g, accent, [102, 307], [183, 307], [183, 353], [102, 353], [74, 330]);
        g.restore();
        label(g, ink, side < 0 ? 216 : w - 714, 343, 79, "M E R I D I A N");
        label(g, ink, side < 0 ? 508 : w - 696, 229, 21, "SERVICE   /   01");
      });
      const ductRows = [
        duct(-2.47, 0.316, 0.49, 1.026),
        duct(-2.38, 0.387, 0.575, 1.064),
        duct(-1.89, 0.448, 0.61, 1.094),
        duct(-0.86, 0.515, 0.656, 1.108),
        duct(0.1, 0.53, 0.667, 1.046),
        duct(2, 0.534, 0.606, 0.927),
        duct(3.33, 0.492, 0.514, 0.79),
        duct(4.4, 0.416, 0.393, 0.65),
        duct(5.67, 0.289, 0.217, 0.42),
      ];
      grid(
        skin,
        ductArt,
        44,
        ductRows.length - 1,
        (u, v, i, j) => {
          const [z, w, h, y, x] = ductRows[j],
            a = τ * (u - 0.5),
            f = (z + 2.47) / 8.14;
          return [x + side * w * Math.cos(a), y + h * Math.sin(a), z, side < 0 ? f : 1 - f, u];
        },
        side < 0,
      );
      loft(skin, paint, [
        duct(-2.475, 0.319, 0.493, 1.026),
        duct(-2.415, 0.38, 0.562, 1.053),
        duct(-2.22, 0.417, 0.602, 1.078),
      ]);
      loft(skin, alloy, [
        duct(-2.39, 0.264, 0.425, 1.03),
        duct(-2.51, 0.28, 0.452, 1.024),
        duct(-2.49, 0.313, 0.49, 1.026),
        duct(-2.452, 0.345, 0.526, 1.033),
      ]);
      loft(skin, black, [duct(-2.42, 0.001, 0.001, 1.03), duct(-2.413, 0.29, 0.46, 1.03)]);
      for (let i = -2; i <= 2; i++)
        box(skin, steel, 1.101 * side, -0.04 + i * 0.137, -2.44, 0.289, 0.016, 0.022);
      pipe(
        skin,
        titanium,
        0.019,
        [side * 0.6, -0.095, -5.89],
        [side * 0.812, -0.149, -6.41],
        [side * 0.839, -0.149, -6.93],
      );
      box(skin, navy, side * 0.543, 0.64, -4.93, 0.13, 0.049, 0.21);
    }
    loft(skin, navy, [
      [-8.032, 0.04, 0.029, -0.23],
      [-7.9, 0.132, 0.12, -0.213],
      [-7.55, 0.278, 0.26, -0.16],
      [-7.1, 0.42, 0.385, -0.112],
      [-6.91, 0.464, 0.426, -0.1],
    ]);
    loft(skin, paint, [
      [-7.005, 0.45, 0.407, -0.106],
      [-6.89, 0.47, 0.431, -0.098],
    ]);
    cyl(skin, titanium, 0, -0.23, -8.4, 0.017, 0.051, 0.79);
    cyl(skin, paint, 0, -0.23, -8.52, 0.025, 0.03, 0.128);
    // Canopy arcs and bonded rails.
    const glass = metal(0x14212a, 0.44, 0.114, { envMapIntensity: 1.9 });
    const bubble = [
      [-5.87, 0.06, 0.034, 0.52],
      [-5.57, 0.332, 0.249, 0.54],
      [-5.1, 0.566, 0.536, 0.55],
      [-4.8, 0.657, 0.673, 0.55],
      [-4.33, 0.71, 0.798, 0.557],
      [-3.86, 0.717, 0.837, 0.572],
      [-3.38, 0.686, 0.773, 0.604],
      [-2.9, 0.622, 0.629, 0.65],
      [-2.42, 0.518, 0.466, 0.694],
      [-1.9, 0.409, 0.291, 0.73],
      [-1.16, 0.298, 0.166, 0.776],
      [0.05, 0.157, 0.11, 0.821],
    ];
    loft(skin, white, bubble.slice(6), 32, 0, π);
    loft(skin, glass, bubble.slice(0, 7), 32, 0, π);
    for (const j of [0, 3, 6]) {
      const [z, w, h, y] = bubble[j];
      loft(
        skin,
        navy,
        [
          [z - 0.051, w + 0.009, h + 0.024, y],
          [z + 0.057, w + 0.038, h + 0.044, y],
        ],
        32,
        0,
        π,
      );
      loft(
        skin,
        alloy,
        [
          [z - 0.031, w + 0.014, h + 0.031, y],
          [z - 0.012, w + 0.02, h + 0.036, y],
        ],
        32,
        0,
        π,
      );
    }
    for (const s of [-1, 1])
      pipe(skin, navy, 0.048, ...bubble.slice(0, 8).map(([z, w, h, y]) => [s * w, y, z]));
    // Segmented cambered surfaces. A pivoted child owns each moving trailing edge.
    function surface(parent, side, rows, from, to, material, fin = false) {
      for (const face of [-1, 1]) {
        grid(
          parent,
          material,
          rows.length - 1,
          14,
          (u, v, i) => {
            const [a, y, le, te, t] = rows[i],
              f = mix(from, to, 0.5 - 0.5 * Math.cos(π * v));
            const r = t * (0.064 + 1.47 * Math.sqrt(f) * (1 - f) * 1.63);
            const z = mix(le, te, f);
            return fin
              ? [face * r, a, z, face < 0 ? f : 1 - f, (a - 0.37) / 3.54]
              : [side * a, y + r * face, z, side > 0 ? u : 1 - u, f];
          },
          fin ? face < 0 : side === face,
        );
      }
      for (const i of [0, rows.length - 1]) {
        const [a, y, le, te, t] = rows[i];
        grid(parent, material, 16, 1, (u, v) => {
          const f = mix(from, to, u),
            r = (2 * v - 1) * t * (0.064 + 2.396 * Math.sqrt(f) * (1 - f));
          return fin ? [r, a, mix(le, te, f)] : [side * a, y + r, mix(le, te, f)];
        });
      }
    }
    const baseWing = [
      [0.72, -0.104, -2.19, 3.83, 0.286],
      [1.48, -0.114, -1.256, 3.899, 0.234],
      [2.04, -0.109, -0.867, 3.91, 0.193],
      [4.83, -0.024, 1.108, 3.96, 0.122],
      [6.99, 0.084, 2.63, 4.02, 0.07],
      [7.35, 0.126, 2.86, 4.02, 0.06],
    ];
    for (const s of [-1, 1]) {
      const wingArt = graphic(2048, 1024, (g, w, h) => {
        g.fillStyle = paper;
        g.fillRect(0, 0, w, h);
        g.save();
        if (s < 0) {
          g.translate(w, 0);
          g.scale(-1, 1);
        }
        poly(g, ink, [0, 0], [w, 0], [w, 111], [0, 24]);
        poly(g, accent, [1720, 0], [w, 0], [w, h], [1900, h]);
        poly(g, ink, [1625, 0], [1690, 0], [1864, h], [1800, h]);
        g.strokeStyle = "#263f5b6a";
        g.lineWidth = 3;
        for (const x of [419, 818, 1231, 1440, 1641]) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, h);
          g.stroke();
        }
        g.strokeRect(414, 259, 400, 392);
        g.strokeRect(430, 273, 370, 361);
        for (let y = 0; y < 10; y++) {
          g.fillStyle = ink;
          g.fillRect(550, 322 + 18 * y, 116, 9);
        }
        g.restore();
        const id = s < 0 ? 525 : 900;
        label(g, ink, id, 519, 246, s < 0 ? "01" : "VE");
        g.fillStyle = ink;
        g.fillRect(id, 547, 310, 13);
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 2; j++) {
            g.fillStyle = (i + j) % 2 ? ink : paper;
            g.fillRect(s < 0 ? 201 + 29 * i : 1673 + 29 * i, 465 + 32 * j, 29, 32);
          }
      });
      surface(wings, s, baseWing, 0, 0.744, wingArt);
      surface(wings, s, baseWing.slice(0, 3), 0.742, 1, white);
      for (const [i, j, k] of [
        [2, 3, "flaps"],
        [3, 5, "roll"],
      ]) {
        const row = baseWing[i],
          y = row[1],
          z = mix(row[2], row[3], 0.75),
          part = group(wings, s * row[0], y, z);
        const b = baseWing[j],
          slope = (mix(b[2], b[3], 0.75) - z) / (b[0] - row[0]);
        surface(
          part,
          s,
          baseWing.slice(i, j + 1).map(([x, h, l, r, t]) => [x - row[0], h - y, l - z, r - z, t]),
          0.75,
          1,
          i === 2 ? white : navy,
        );
        controls.push({ part, k, s, axis: V(1, 0, s * slope).normalize() });
        pipe(wings, steel, 0.013, [s * row[0], y, z], [s * b[0], b[1], mix(b[2], b[3], 0.75)]);
      }
      surface(
        wings,
        s,
        [
          [7.32, 0.12, 2.85, 4.01, 0.062],
          [7.49, 0.24, 3.01, 4.02, 0.054],
          [7.81, 0.835, 3.552, 4.048, 0.021],
        ],
        0,
        1,
        paint,
      );
      box(wings, s > 0 ? green : red, s * 7.76, 0.795, 3.736, 0.121, 0.103, 0.373);
      const stab = group(skin, s * 0.48, 0.107, 5.46);
      surface(
        stab,
        s,
        [
          [0, 0, -1.313, 1.32, 0.111],
          [2.52, 0.13, 0.292, 1.56, 0.06],
          [2.97, 0.176, 0.598, 1.58, 0.026],
        ],
        0,
        1,
        white,
      );
      surface(
        stab,
        s,
        [
          [2.48, 0.13, 0.26, 1.56, 0.064],
          [2.955, 0.186, 0.59, 1.586, 0.036],
        ],
        0,
        1,
        paint,
      );
      controls.push({ part: stab, k: "pitch", s, axis: V(1, 0, 0) });
      for (const x of [2.41, 4.28, 5.31]) {
        const z = x * 0.29 + 1.263,
          y = x * 0.033 - 0.296;
        loft(
          wings,
          steel,
          [
            [z, 0.038, 0.017, y + 0.016, s * x],
            [z + 0.56, 0.099, 0.109, y - 0.021, s * x],
            [z + 1.49, 0.03, 0.025, y - 0.042, s * x],
          ],
          12,
        );
      }
    }
    const finArt = graphic(1024, 1024, (g, w, h) => {
      g.fillStyle = ink;
      g.fillRect(0, 0, w, h);
      poly(g, accent, [0, 0], [w, 0], [w, 178], [0, 76]);
      poly(g, paper, [0, 125], [w, 221], [w, 249], [0, 160]);
      logo(g, 310, 261, 224);
      label(g, paper, 228, 664, 180, "VE-01");
      label(g, paper, 234, 723, 42, "F L I G H T    R E S E A R C H");
      g.fillStyle = paper;
      g.fillRect(228, 752, 534, 8);
      for (let i = 0; i < 9; i++) g.fillRect(235 + i * 28, 815, 14, 28);
    });
    const fin = [
      [0.37, 0, 1.386, 6.469, 0.22],
      [0.947, 0, 2.819, 6.514, 0.157],
      [1.23, 0, 3.46, 6.547, 0.126],
      [3.78, 0, 5.636, 6.971, 0.038],
      [3.91, 0, 5.826, 6.97, 0.028],
    ];
    surface(skin, 1, fin, 0, 0.808, finArt, true);
    const rud = group(skin, 0, 0, 5.94);
    surface(
      rud,
      1,
      fin.map(([a, b, l, t, w]) => [a, b, l - 5.94, t - 5.94, w]),
      0.818,
      1,
      navy,
      true,
    );
    controls.push({ part: rud, k: "yaw", s: 1, axis: V(0, 1, 0.365).normalize() });
    loft(skin, titanium, [
      [5.831, 0.055, 0.042, 3.88],
      [6.37, 0.082, 0.075, 3.88],
      [7.21, 0.044, 0.043, 3.88],
    ]);
    box(skin, red, 0, 3.942, 6.39, 0.089, 0.04, 0.109);
    // Oleo legs, brake packs and split gear doors. Each tire rolls about its own axle.
    for (const s of [-1, 0, 1]) {
      const x = s * 1.62,
        z = s ? 1.16 : -4.05,
        r = s ? 0.321 : 0.244,
        h = s ? -0.252 : -0.65,
        d = 1.65 + h - r,
        leg = group(gear, x, h, z),
        axle = group(leg, 0, -d, 0);
      doors.push({ leg, s });
      cyl(leg, white, 0, -d * 0.25, 0, 0.084, 0.112, d * 0.54, "y");
      cyl(leg, alloy, 0, -d * 0.69, 0, 0.06, 0.06, d * 0.46, "y");
      for (const y of [0.27, 0.5, 0.87]) cyl(leg, steel, 0, -d * y, 0, 0.099, 0.099, 0.056, "y");
      for (const t of [-1, 1]) {
        pipe(
          leg,
          titanium,
          0.031,
          [0.049 * t, -d * 0.51, 0],
          [0.052 * t, -d * 0.7, 0.144],
          [0.053 * t, -d * 0.88, 0],
        );
        pipe(leg, steel, 0.028, [0.04 * t, -d * 0.47, 0], [s * -0.43, -0.082, 0.31 * t]);
      }
      box(leg, white, s * 0.242 || -0.264, -d * 0.234, 0.072, 0.059, d * 0.625, 0.762).rotation.z =
        -s * 0.197;
      cyl(leg, steel, 0, -d + 0.023, 0, 0.057, 0.057, 0.38, "x");
      for (const t of s ? [s] : [-1, 1]) {
        const wheel = group(axle, (s ? 0.128 : 0.107) * t, 0, 0);
        wheels.push({ wheel, r });
        ring(wheel, tire, 0, 0, 0, r * 0.655, r * 0.345, "x", 28);
        cyl(wheel, alloy, 0, 0, 0, r * 0.52, r * 0.52, r * 0.55, "x", 24);
        cyl(wheel, steel, t * 0.29 * r, 0, 0, r * 0.375, r * 0.375, r * 0.05, "x", 24);
        for (let i = 0; i < 7; i++) {
          const a = (τ * i) / 7;
          cyl(
            wheel,
            white,
            t * 0.318 * r,
            r * 0.3 * Math.sin(a),
            r * 0.3 * Math.cos(a),
            0.019,
            0.019,
            0.022,
            "x",
            6,
          );
        }
        cyl(wheel, titanium, t * 0.34 * r, 0, 0, 0.061, 0.055, 0.055, "x");
      }
      if (!s) {
        cyl(leg, alloy, 0, -0.205, -0.113, 0.133, 0.112, 0.095);
        cyl(leg, lit(0xfff6d1), 0, -0.205, -0.167, 0.097, 0.099, 0.022);
      }
    }
    // Exhaust petals and contracting nozzle. The radiance follows burner operation.
    const exhaust = lit(0xff7920);
    loft(skin, steel, [
      [6.04, 0.67, 0.635],
      [6.29, 0.652],
      [6.873, 0.572],
      [7.144, 0.56],
    ]);
    loft(skin, tire, [
      [6.35, 0.534],
      [7.15, 0.492],
    ]);
    cyl(skin, black, 0, 0, 6.369, 0.535, 0.535, 0.019);
    for (let i = 0; i < 20; i++) {
      const a = (i * τ) / 20;
      loft(
        skin,
        i % 2 ? steel : titanium,
        [
          [6.27, 0.664],
          [6.736, 0.613],
          [7.147, 0.568],
          [7.16, 0.49],
        ],
        3,
        a,
        τ * 0.049,
      );
    }
    for (const [z, r] of [
      [6.103, 0.679],
      [6.215, 0.664],
      [6.309, 0.661],
      [6.416, 0.657],
    ])
      ring(skin, alloy, 0, 0, z, r, 0.014);
    for (let i = 0; i < 3; i++) ring(skin, exhaust, 0, 0, 6.43 + i * 0.097, 0.293 + i * 0.09, 0.026);
    cyl(skin, steel, 0, 0, 6.62, 0.258, 0.034, 0.492);
    // Cockpit display artwork is redrawn only when the cockpit is visible.
    const cockpit = V(0, 1.03, -4.2);
    const dash = artwork(1024, 320, () => {}),
      dashMat = lit(0xffffff, { map: dash });
    // The panel sits almost square to the pilot. Filter it directly so
    // redraws never rebuild a mipmap pyramid or blur the digits.
    dash.generateMipmaps = false;
    dash.minFilter = T.LinearFilter;
    box(cabin, dark, 0, 0.372, -5.339, 1.72, 0.778, 0.27);
    box(cabin, tire, 0, 0.794, -5.309, 1.769, 0.057, 0.285);
    mesh(cabin, new T.PlaneGeometry(1.226, 0.383), dashMat, 0, 0.562, -5.199);
    // Build the moving hardware in panel coordinates. Each pivot and
    // carriage stays a separate rigid group through geometry batching.
    const fascia = group(cabin, 0, 0.562, -5.199);
    fascia.scale.setScalar(1.226 / 1024);
    const pointers = [], levers = [];
    const orangeTip = lit(0xffb545), ivoryTip = lit(0xffefbd);
    for (const sign of [-1, 1]) {
      const pivot = group(fascia, sign * 387, 37.5, 4);
      pivot.name = sign < 0 ? "Engine RPM needle" : "Tank pressure needle";
      box(pivot, black, 42, -1, -1, 112, 11, 3);
      box(pivot, orangeTip, 43, 0, 1, 110, 7, 3);
      box(pivot, ivoryTip, 92, 0, 1, 18, 7, 4);
      cyl(pivot, titanium, 0, 0, 3, 13, 13, 6);
      cyl(pivot, tire, 0, 0, 7, 9, 9, 3);
      cyl(pivot, amber, 0, 0, 9, 4, 4, 2);
      pointers.push(pivot);
      // A rail-mounted control arm, stem and ribbed transverse grip.
      const track = sign * 205;
      for (const side of [-1, 1]) box(fascia, steel, track + 10 * side, 18, 1, 3, 186, 3);
      const lever = group(fascia, track, 0, 0);
      lever.name = sign < 0 ? "Throttle lever" : "Cooling fan lever";
      box(lever, tire, 0, 0, 2, 17, 38, 4);
      box(lever, alloy, 0, 6, 12, 12, 12, 23).rotation.x = -0.38;
      const grip = group(lever, -sign * 7, 13, 24);
      cyl(grip, tire, 0, 0, 0, 16, 16, 63, "x");
      for (const side of [-1, 1]) {
        cyl(grip, titanium, 32 * side, 0, 0, 15, 15, 4, "x");
        cyl(grip, navy, 35 * side, 0, 0, 12, 12, 3, "x");
      }
      for (let i = -4; i <= 4; i++) ring(grip, steel, 6 * i, 0, 0, 16, 1, "x", 18);
      box(grip, sign < 0 ? amber : cyan, 0, 5, 15, 58, 8, 5).rotation.x = -0.35;
      levers.push(lever);
    }
    for (const s of [-1, 1]) {
      pipe(
        cabin,
        navy,
        0.068,
        [s * 0.667, 0.219, -4.1],
        [s * 0.61, 0.223, -4.771],
        [s * 0.351, 0.236, -5.589],
        [0, 0.39, -5.774],
      );
      box(cabin, steel, s * 0.799, 0.46, -4.681, 0.242, 0.438, 1.191);
      box(cabin, navy, s * 0.799, 0.694, -4.681, 0.24, 0.031, 1.16);
      for (let i = 0; i < 5; i++) {
        box(cabin, i % 2 ? amber : cyan, s * 0.8, 0.72, -5.006 + i * 0.07, 0.073, 0.024, 0.039);
        box(cabin, tire, s * 0.56, 0.481, -4.72 + i * 0.087, 0.095, 0.121, 0.062);
      }
      // Laminated canopy bow, retaining strip and flush fasteners.
      const rim = (a, dz = 0) => [s * 0.736 * Math.sin(a), 0.771 + 0.596 * Math.cos(a), -4.946 + dz];
      const arc = Array.from({ length: 20 }, (_, i) => i * 1.72 / 19);
      pipe(cabin, tire, 0.033, ...arc.map((a) => rim(a)));
      pipe(cabin, steel, 0.019, ...arc.map((a) => rim(a, 0.025)));
      pipe(cabin, navy, 0.014, ...arc.map((a) => rim(a, 0.035)));
      for (let a = 0.11; a < 1.7; a += 0.17) {
        cyl(cabin, titanium, ...rim(a, 0.049), 0.005, 0.005, 0.004, "z", 8);
      }
    }
    const combinerGlass = lit(0x296c78, { transparent: true, opacity: 0.105, depthWrite: false });
    const combinerEdge = lit(0xafefef, { transparent: true, opacity: 0.48, depthWrite: false });
    // Optical combiner with clipped corners and two mounting shoes.
    const shape = new T.Shape();
    const outline = [[-0.31, 0], [-0.31, 0.43], [-0.265, 0.502], [0.265, 0.502], [0.31, 0.43], [0.31, 0]];
    const combiner = group(cabin, 0, 0.806, -5.169);
    combiner.rotation.x = -0.09;
    outline.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
    mesh(combiner, new T.ShapeGeometry(shape), combinerGlass);
    for (let i = 1; i < outline.length; i++)
      pipe(combiner, combinerEdge, 0.0018, [...outline[i - 1], 0], [...outline[i], 0]);
    for (const s of [-1, 1]) {
      box(combiner, tire, 0.305 * s, 0.031, 0, 0.025, 0.09, 0.047);
      cyl(combiner, steel, 0.305 * s, 0.058, 0.024, 0.007, 0.007, 0.004, "z", 6);
    }
    // Separate glareshield, keyed switches and screw heads frame the live display.
    for (const s of [-1, 1]) {
      box(cabin, dark, 0.929 * s, 0.456, -5.112, 0.413, 0.653, 0.114);
      box(cabin, steel, 0.681 * s, 0.591, -5.195, 0.114, 0.384, 0.025);
      for (let i = 0; i < 4; i++) {
        const x = 0.684 * s,
          y = 0.456 + i * 0.089;
        cyl(cabin, tire, x, y, -5.17, 0.029, 0.029, 0.037, "z", 14);
        box(cabin, i % 2 ? amber : cyan, x, y, -5.149, 0.035, 0.008, 0.004);
      }
      for (let i = 0; i < 6; i++) {
        const x = (0.293 + i * 0.052) * s;
        box(cabin, dark, x, 0.792, -5.15, 0.04, 0.041, 0.028);
        box(cabin, i === 0 ? amber : cyan, x, 0.792, -5.13, 0.032, 0.009, 0.007);
      }
      for (const k of [-1, 1])
        cyl(cabin, steel, s * 0.63, 0.566 + k * 0.18, -5.174, 0.009, 0.009, 0.01, "z", 6);
    }
    box(cabin, dark, 0, 1.367, -4.916, 0.087, 0.042, 0.046);

    const stick = group(cabin, 0.539, 0.318, -4.862);
    cyl(stick, tire, 0, 0.146, 0, 0.031, 0.031, 0.313, "y");
    box(stick, steel, 0, 0.303, 0, 0.089, 0.093, 0.091);
    box(stick, red, 0.024, 0.354, 0, 0.03, 0.011, 0.027);
    // The centerline section starts downstream of the two cheek inlets.
    const centers = [0.29, 1.83, 3.49, 4.74, 6.235, -2.641, -1.7, -0.791],
      points = {},
      parts = {},
      moving = [],
      separation = [-1.51, -0.76, 0, 0.76, 1.51, -0.46, 0, 0.46];
    components.forEach((key, i) => {
      parts[key] = group(i < 5 ? machinery : lab);
      points[key] = V(0, 0, centers[i]);
      parts[key].name = key;
    });
    const { intake, compressor, heater, turbine, nozzle, aux, tank, payload } = parts;
    function shell(p, rows) {
      // Split casing leaves the port and upper quadrants open for inspection.
      loft(p, steel, rows, 33, -π * 0.7, π * 0.99);
      loft(
        p,
        titanium,
        rows.map(([z, r]) => [z, r - 0.033]),
        33,
        -π * 0.7,
        π * 0.99,
      );
      for (const a of [-π * 0.7, π * 0.29]) {
        pipe(p, alloy, 0.023, ...rows.map(([z, r]) => [r * Math.cos(a), r * Math.sin(a), z]));
      }
      for (const [z, r] of [rows[0], rows.at(-1)]) {
        loft(
          p,
          alloy,
          [
            [z - 0.024, r - 0.035],
            [z - 0.023, r + 0.027],
            [z + 0.023, r + 0.027],
            [z + 0.024, r - 0.035],
          ],
          32,
          -π * 0.7,
          π * 0.99,
        );
        for (let a = -2.12; a < 0.93; a += 0.247)
          cyl(p, dark, r * Math.cos(a), r * Math.sin(a), z, 0.022, 0.022, 0.077, "z", 6);
      }
    }
    // Curved rotor and stator blades have distinct stagger and twist.
    function blades(p, m, z, bore, rim, count, width, twist, phase = 0) {
      for (let b = 0; b < count; b++) {
        grid(p, m, 4, 4, (u, v) => {
          const r = mix(bore, rim, v);
          const a =
            ((b + phase) * τ) / count +
            twist * ((u - 0.5) * (0.398 - 0.273 * v) + 0.118 * v * v - 0.173 * u * (1 - u));
          return [r * Math.cos(a), r * Math.sin(a), z + width * (u - 0.5 + 0.29 * v * v)];
        });
      }
    }
    function rotor(p) {
      const o = group(p);
      moving.push(o);
      return o;
    }
    const nose = rotor(intake),
      comp = rotor(compressor),
      expander = rotor(turbine);
    shell(intake, [
      [-0.247, 0.594],
      [0.107, 0.65],
      [0.714, 0.743],
      [0.862, 0.743],
    ]);
    ring(intake, alloy, 0, 0, -0.23, 0.584, 0.061);
    loft(nose, steel, [
      [-0.22, 0.012],
      [0.014, 0.158],
      [0.343, 0.224],
      [0.854, 0.242],
    ]);
    ring(nose, copper, 0, 0, 0.091, 0.18, 0.013);
    blades(intake, alloy, 0.392, 0.193, 0.645, 7, 0.238, -1);
    cyl(nose, titanium, 0, 0, 0.662, 0.24, 0.244, 0.133);
    shell(compressor, [
      [0.89, 0.748],
      [1.622, 0.696],
      [2.791, 0.62],
    ]);
    cyl(comp, dark, 0, 0, 1.832, 0.223, 0.388, 1.906);
    for (let i = 0; i < 7; i++) {
      const z = 1.021 + 0.264 * i,
        b = 0.249 + i * 0.025,
        r = 0.695 - i * 0.019;
      for (let j = 0; j < 10; j++) {
        const a = (j * τ) / 10;
        cyl(
          comp,
          copper,
          b * 0.93 * Math.cos(a),
          b * 0.93 * Math.sin(a),
          z - 0.073,
          0.017,
          0.017,
          0.033,
          "z",
          6,
        );
      }
      cyl(comp, titanium, 0, 0, z, b, b + 0.01, 0.133);
      ring(comp, copper, 0, 0, z - 0.077, b - 0.009, 0.013);
      blades(comp, i % 2 === 1 ? titanium : alloy, z, b - 0.016, r, 17 + 2 * i, 0.119, 0.87);
      blades(compressor, steel, z + 0.136, b, r - 0.004, 19 + 2 * i, 0.083, -0.78, 0.5);
      if (i % 2 === 0)
        loft(
          compressor,
          alloy,
          [
            [z - 0.036, r + 0.062],
            [z + 0.03, r + 0.061],
          ],
          24,
          -π * 0.7,
          π * 0.99,
        );
    }
    shell(heater, [
      [2.824, 0.624],
      [2.995, 0.706],
      [3.802, 0.729],
      [4.142, 0.673],
    ]);
    const flame = lit(0xff7329, { transparent: true, opacity: 0.83, depthWrite: false });
    cyl(heater, steel, 0, 0, 3.498, 0.388, 0.312, 1.385);
    ring(heater, copper, 0, 0, 2.97, 0.491, 0.037);
    for (let i = 0; i < 12; i++) {
      const a = (i * τ) / 12,
        x = 0.492 * Math.cos(a),
        y = 0.492 * Math.sin(a);
      cyl(heater, titanium, x, y, 3.033, 0.109, 0.086, 0.216);
      cyl(heater, copper, x, y, 3.143, 0.071, 0.068, 0.077);
      loft(
        heater,
        flame,
        [
          [3.173, 0.038, 0.038, y, x],
          [3.395, 0.124, 0.124, y, x],
          [3.864, 0.064, 0.064, y, x],
          [4.097, 0.004, 0.004, y, x],
        ],
        12,
      );
      pipe(heater, copper, 0.013, [x * 1.26, y * 1.26, 3.297], [x * 1.26, y * 1.26, 3.077], [x, y, 3.022]);
    }
    for (let i = 0; i < 4; i++) ring(heater, i % 2 ? steel : titanium, 0, 0, 3.273 + i * 0.21, 0.647, 0.013);
    shell(turbine, [
      [4.18, 0.682],
      [4.543, 0.667],
      [5.251, 0.705],
    ]);
    cyl(expander, steel, 0, 0, 4.721, 0.316, 0.199, 1.077);
    for (let i = 0; i < 3; i++) {
      const z = 4.394 + 0.341 * i,
        b = 0.322 - 0.033 * i;
      blades(turbine, copper, z - 0.141, b - 0.008, 0.604 + i * 0.018, 21, 0.094, -1);
      blades(expander, alloy, z, b - 0.01, 0.625 + i * 0.016, 22, 0.179, 1);
      cyl(expander, titanium, 0, 0, z, b, b, 0.15);
    }
    shell(nozzle, [
      [5.291, 0.704],
      [5.833, 0.677],
      [6.517, 0.56],
      [7.156, 0.525],
    ]);
    loft(nozzle, steel, [
      [5.267, 0.217],
      [5.641, 0.226],
      [6.437, 0.032],
      [6.59, 0.004],
    ]);
    ring(nozzle, alloy, 0, 0, 7.124, 0.52, 0.035);
    blades(nozzle, titanium, 5.562, 0.185, 0.641, 6, 0.264, 0.69);
    for (let i = 0; i < 11; i++)
      loft(
        nozzle,
        i % 2 ? steel : titanium,
        [
          [6.012, 0.662],
          [6.724, 0.574],
          [7.153, 0.546],
        ],
        3,
        -2.2 + i * 0.279,
        0.257,
      );
    // Pump on the forward side of the pneumatic skid. Motor, finned jacket and impeller.
    const pump = group(aux),
      cooler = group(payload);
    const pumpAxis = -2.644;
    cyl(aux, navy, 0.028, 0.016, pumpAxis, 0.308, 0.308, 0.53, "x");
    for (let i = 0; i < 8; i++)
      cyl(aux, i % 4 === 0 ? alloy : steel, i * 0.049 - 0.116, 0.016, pumpAxis, 0.324, 0.324, 0.018, "x");
    cyl(aux, titanium, -0.239, 0.016, pumpAxis, 0.321, 0.318, 0.08, "x");
    cyl(aux, tire, -0.289, 0.016, pumpAxis, 0.276, 0.276, 0.029, "x");
    ring(aux, copper, -0.331, 0.016, pumpAxis, 0.286, 0.034, "x");
    pump.position.set(-0.332, 0.016, pumpAxis);
    pump.rotation.y = -π / 2;
    blades(pump, alloy, 0, 0.06, 0.258, 12, 0.089, 1.65);
    cyl(pump, steel, 0, 0, 0.03, 0.082, 0.044, 0.122);
    cyl(pump, copper, 0, 0, 0.097, 0.03, 0.031, 0.025, "z", 6);
    for (let i = 0; i < 10; i++) {
      const a = (i * τ) / 10;
      cyl(
        aux,
        dark,
        -0.357,
        0.016 + Math.cos(a) * 0.29,
        pumpAxis + Math.sin(a) * 0.29,
        0.015,
        0.015,
        0.042,
        "x",
        6,
      );
    }
    // The open side and two endcaps show the gas. The geometry is representative.
    const vessel = [
      [-2.209, 0.041],
      [-2.185, 0.177],
      [-2.112, 0.265],
      [-2.014, 0.307],
      [-1.974, 0.312],
      [-1.413, 0.312],
      [-1.329, 0.297],
      [-1.25, 0.236],
      [-1.202, 0.119],
      [-1.191, 0.036],
    ];
    const windowMat = metal(0x7bd8ff, 0.16, 0.18, { transparent: true, opacity: 0.132, depthWrite: false });
    loft(tank, steel, vessel, 36, -π * 0.747, π * 1.055);
    loft(tank, windowMat, vessel, 36, 0.308 * π, 0.945 * π);
    for (const z of [-2.034, -1.371]) {
      ring(tank, alloy, 0, 0, z, 0.298, 0.038);
      ring(tank, copper, 0, 0, z, 0.337, 0.009);
      box(tank, dark, 0, -0.319, z, 0.431, 0.132, 0.067);
    }
    for (const z of [-2.189, -1.21]) cyl(tank, copper, 0, 0, z, 0.109, 0.109, 0.125);
    const gauge = group(tank, -0.071, 0.451, -1.889);
    gauge.rotation.z = -0.305;
    cyl(gauge, titanium, 0, -0.081, 0, 0.03, 0.031, 0.148, "y");
    cyl(gauge, alloy, 0, 0, 0, 0.118, 0.118, 0.067, "x");
    cyl(gauge, tire, -0.036, 0, 0, 0.101, 0.101, 0.011, "x");
    for (let i = 0; i <= 16; i++) {
      const a = (i - 8) * 0.297;
      box(
        gauge,
        i >= 14 ? red : cyan,
        -0.047,
        0.086 * Math.cos(a),
        0.086 * Math.sin(a),
        0.006,
        0.012,
        0.004,
      ).rotation.x = a;
    }
    const needle = group(gauge, -0.052, 0, 0);
    box(needle, amber, 0, 0.03, 0, 0.009, 0.096, 0.007);
    cyl(gauge, alloy, -0.063, 0, 0, 0.013, 0.013, 0.021, "x", 9);
    const gaugeTex = artwork(432, 88, () => {});
    gaugeTex.generateMipmaps = false;
    gaugeTex.minFilter = T.LinearFilter;
    box(tank, navy, -0.222, -0.315, -1.7, 0.052, 0.112, 0.549);
    mesh(
      tank,
      new T.PlaneGeometry(0.501, 0.098),
      lit(0xffffff, { map: gaugeTex }),
      -0.253,
      -0.315,
      -1.7,
    ).rotation.y = -π / 2;
    const lineIn = [
        [0.027, 0.277, pumpAxis],
        [0.025, 0.416, -2.571],
        [0.023, 0.418, -2.316],
        [0, 0.291, -2.297],
        [0, 0.027, -2.291],
        [0, 0, -2.134],
      ],
      lineOut = [
        [0, 0, -1.297],
        [0, 0, -1.121],
        [0, 0.184, -1.091],
        [0, 0.337, -1.084],
        [0, 0.375, -0.875],
        [0, 0.267, -0.864],
      ];
    pipe(aux, copper, 0.032, ...lineIn);
    pipe(payload, alloy, 0.025, ...lineOut);
    const valves = [];
    for (const [part, z, y] of [
      [aux, -2.441, 0.417],
      [payload, -0.96, 0.374],
    ]) {
      cyl(part, steel, 0.008, y, z, 0.054, 0.054, 0.098, "z", 8);
      cyl(part, alloy, 0.008, y + 0.052, z, 0.023, 0.024, 0.066, "y");
      const stem = group(part, 0.008, y + 0.092, z);
      valves.push(stem);
      box(stem, part === aux ? amber : cyan, 0, 0, 0, 0.036, 0.016, 0.153);
    }
    box(payload, navy, 0.04, -0.017, -0.791, 0.544, 0.569, 0.53);
    for (let i = 0; i < 12; i++) box(payload, alloy, 0.027, 0.028 * i - 0.16, -0.791, 0.609, 0.011, 0.481);
    for (let i = 0; i < 6; i++)
      box(payload, i % 2 ? amber : cyan, -0.259, -0.224, -0.967 + i * 0.07, 0.03, 0.022, 0.045);
    cyl(payload, tire, -0.301, 0.016, -0.791, 0.205, 0.205, 0.052, "x");
    ring(payload, alloy, -0.335, 0.016, -0.791, 0.198, 0.018, "x");
    cooler.position.set(-0.349, 0.016, -0.791);
    cooler.rotation.y = -π / 2;
    blades(cooler, titanium, 0, 0.031, 0.183, 7, 0.051, 1.77);
    cyl(cooler, steel, 0, 0, 0.019, 0.052, 0.055, 0.051);
    const sled = group(lab),
      table = group(lab);
    // Detachable service bench rests on the hangar floor. The skid alone flies.
    box(table, navy, 0, -0.504, -1.744, 1.059, 0.107, 2.873);
    box(table, alloy, 0, -0.455, -1.744, 1.088, 0.023, 2.901);
    for (const s of [-1, 1]) {
      for (const z of [-3.003, -0.488]) {
        const x = 0.376 * s;
        box(table, steel, x, -1.009, z, 0.077, 0.987, 0.104);
        box(table, titanium, x, -1.466, z, 0.113, 0.075, 0.126);
        ring(table, tire, x, -1.556, z, 0.06, 0.034, "x", 14);
        cyl(table, alloy, x, -1.556, z, 0.043, 0.043, 0.09, "x", 12);
        box(table, paint, x, -0.693, z, 0.078, 0.085, 0.106);
      }
      box(table, steel, 0.376 * s, -1.245, -1.746, 0.085, 0.051, 2.598);
    }
    box(table, dark, 0, -1.183, -1.746, 0.746, 0.071, 2.617);
    box(table, navy, 0, -0.854, -2.469, 0.682, 0.593, 0.781);
    for (let i = 0; i < 9; i++) box(table, steel, -0.351, -0.994 + i * 0.031, -2.469, 0.021, 0.018, 0.571);
    pipe(
      table,
      dark,
      0.024,
      [0.202, -0.484, -0.63],
      [0.16, -0.899, -0.831],
      [0.12, -1.004, -1.424],
      [0.076, -0.884, -2.12],
    );
    pipe(
      table,
      copper,
      0.016,
      [0.191, -0.489, -0.722],
      [0.15, -0.802, -0.843],
      [0.114, -0.941, -1.512],
      [0.067, -0.81, -2.169],
    );
    const plate = artwork(1536, 74, (g, w, h) => {
      g.fillStyle = "#0b1c30";
      g.fillRect(0, 0, w, h);
      logo(g, 18, 18, 43);
      label(g, paper, 119, 52, 39, "MERIDIAN     /     PNEUMATIC TEST STAND");
      label(g, "#67e2f5", 1279, 52, 39, "RIG   01");
      for (let i = 0; i < 7; i++)
        poly(g, accent, [1042 + i * 26, 64], [1062 + i * 26, 64], [1083 + i * 26, 12], [1063 + i * 26, 12]);
    });
    mesh(
      table,
      new T.PlaneGeometry(2.041, 0.088),
      lit(0xffffff, { map: plate }),
      -0.531,
      -0.507,
      -1.744,
    ).rotation.y = -π / 2;
    for (const s of [-1, 1]) box(sled, steel, s * 0.214, -0.4, -1.74, 0.074, 0.103, 2.631);
    for (const z of [-2.644, -0.798]) box(sled, titanium, 0, -0.338, z, 0.519, 0.147, 0.412);
    // A hinged/scissor service trolley. Its crossed links have fixed length,
    // with sliding feet that converge as the platform rises.
    const service = group(root),
      pads = group(service),
      cart = group(service),
      deck = group(cart),
      links = [],
      locks = [],
      carriage = group(service),
      stripe = metal(0xe1a247, 0.24),
      signal = lit(0xffbc54);
    for (const side of [-1, 0, 1]) {
      const x = side * 1.62,
        z = side ? 1.16 : -4.05;
      for (const [mat, y, w, h] of [
        [tire, 0.07, 0.93, 0.14],
        [steel, 0.4, 0.65, 0.6],
        [alloy, 0.78, 0.46, 0.24],
        [stripe, 0.9, 0.8, 0.065],
        [dark, 0.965, 0.85, 0.07],
      ])
        box(pads, mat, x, y, z, w, h, w * 1.16);
      for (const side of [-1, 1]) box(pads, cyan, x + 0.327 * side, 0.52, z, 0.012, 0.022, 0.46);
    }
    const shadowMap = artwork(128, 128, (g) => {
      const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      grad.addColorStop(0, "#020713ef");
      grad.addColorStop(0.53, "#020713bf");
      grad.addColorStop(1, "#02071300");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    });
    mesh(
      cart,
      new T.PlaneGeometry(2.1, 4.72),
      lit(0xffffff, { map: shadowMap, transparent: true, depthWrite: false }),
      0,
      0.021,
      0,
    ).rotation.x = -π / 2;
    box(cart, dark, 0, 0.166, 0, 0.78, 0.103, 2.76);
    box(cart, steel, 0, 0.212, 0, 0.805, 0.045, 2.791);
    box(deck, dark, 0, -0.057, 0, 0.785, 0.101, 2.787);
    box(deck, alloy, 0, -0.012, 0, 0.81, 0.024, 2.815);
    const liftPlate = artwork(2048, 72, (g, w, h) => {
      g.fillStyle = "#101318";
      g.fillRect(0, 0, w, h);
      for (const x of [0, 1730])
        for (let i = 0; i < 9; i++) {
          const a = x + 35 * i;
          poly(g, "#ffc460", [a, 62], [a + 18, 62], [a + 43, 9], [a + 25, 9]);
        }
      label(g, paper, 395, 52, 42, "VE-01     /     PNEUMATIC MODULE");
      label(g, "#84fcff", 1330, 52, 42, "LIFT    01");
    });
    mesh(
      deck,
      new T.PlaneGeometry(2.76, 0.093),
      lit(0xffffff, { map: liftPlate }),
      -0.395,
      -0.061,
      0,
    ).rotation.y = -π / 2;
    for (const side of [-1, 1]) {
      for (const z of [-1.192, 1.192]) {
        const x = 0.329 * side;
        ring(cart, tire, x, 0.084, z, 0.054, 0.03, "z", 18);
        cyl(cart, alloy, x, 0.084, z, 0.043, 0.043, 0.075, "z", 16);
        box(cart, titanium, x, 0.113, z, 0.07, 0.079, 0.102);
        box(cart, amber, 0.395 * side, 0.163, z, 0.019, 0.023, 0.189);
      }
      for (const sign of [-1, 1]) {
        const beam = group(cart, side * (0.3 + sign * 0.034), 0, 0);
        links.push([beam, sign]);
        box(beam, stripe, 0, 0, 0, 0.052, 0.069, 2.388);
        for (const z of [-1.171, 0, 1.171]) {
          cyl(beam, steel, 0, 0, z, 0.061, 0.061, 0.063, "x", 16);
          cyl(beam, alloy, 0, 0, z, 0.032, 0.032, 0.085, "x", 12);
        }
      }
      // Receiver rails and four laterally actuated retaining shoes.
      box(carriage, dark, 0.481 * side, -0.445, -1.747, 0.085, 0.086, 2.782);
      box(carriage, signal, 0.528 * side, -0.441, -1.747, 0.009, 0.016, 2.708);
      for (const z of [-2.932, -0.509]) {
        const clamp = group(carriage, 0, -0.404, z);
        locks.push([clamp, side]);
        box(clamp, titanium, 0, 0, 0, 0.298, 0.125, 0.136);
        box(clamp, signal, side * 0.151, 0, 0, 0.015, 0.078, 0.092);
        box(carriage, steel, 0.462 * side, -0.333, z, 0.091, 0.203, 0.093);
        box(carriage, alloy, 0.462 * side, -0.217, z, 0.097, 0.082, 0.094);
      }
    }
    // Rear bulkhead isolates the equipment bay from the opposite intake.
    box(carriage, dark, 0.491, 0, -1.84, 0.028, 1.233, 3.485);
    for (const z of [-3.47, -3.29, -2.18, -1.176, -0.371, -0.208]) {
      box(carriage, steel, 0.464, 0.015, z, 0.045, 1.221, 0.034);
      for (const y of [-0.49, -0.31, 0.31, 0.49])
        cyl(carriage, titanium, 0.437, y, z, 0.014, 0.014, 0.016, "x", 8);
    }
    function install(progress) {
      const { rise, x, y, lift, pickup, lock, hatchOpen, cut } = progress;

      pads.scale.y = Math.max(0.001, rise);
      pads.position.y = -1.65 - rise;
      pads.visible = rise > 0;
      cart.position.set(x, -1.65 - rise, -1.74);
      cart.visible = x > -15;
      deck.position.y = lift;
      const span = lift - 0.34;
      for (const [o, sign] of links) {
        o.position.y = 0.25 + span / 2;
        o.rotation.x = sign * Math.asin(span / 2.342);
      }
      for (const [o, side] of locks) o.position.x = side * (0.586 - 0.203 * lock);
      carriage.visible = cut > 0 || hatchOpen > 0;
      signal.color.setHex(lock > 0.96 ? 0x69ffd2 : 0xffb348);
      lab.position.set(pickup ? x : 0, y, 0);
      hatch.position.set(0, -0.057 * Math.min(hatchOpen * 8, 1), 3.25 * hatchOpen);
      windowSize.value = cut;
    }
    // Dynamic display elements are not folded into the rigid geometry.
    batch(root);
    const shells = [],
      holo = metal(0x78d9ff, 0.11, 0.31, {
        transparent: true,
        opacity: 0.161,
        emissive: 0x12597c,
        depthWrite: false,
        side: T.FrontSide,
      });
    // A moving section through the port side exposes the seated module
    // while leaving the surrounding skin, canopy and wings in full colour.
    const windowSize = { value: 0 },
      cutaways = new Map();
    function cutaway(base) {
      if (cutaways.has(base)) return cutaways.get(base);
      const m = base.clone();
      m.onBeforeCompile = (shader) => {
        shader.uniforms.bayOpening = windowSize;
        shader.vertexShader =
          "varying vec3 bayPoint;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nbayPoint=(modelMatrix*vec4(position,1.)).xyz;",
          );
        shader.fragmentShader =
          "varying vec3 bayPoint; uniform float bayOpening;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
          if (bayOpening>0.0 && bayPoint.x<0.) {
            vec2 q=abs(vec2(bayPoint.z+1.83,bayPoint.y-2.69))-vec2(1.75,.69)*bayOpening;
            float edge=length(max(q,0.))+min(max(q.x,q.y),0.)-.135*bayOpening;
            if(edge<-.013) discard;
            outgoingLight=mix(outgoingLight,vec3(.16,1.,1.),1.-smoothstep(.003,.022,edge));
          }
          #include <opaque_fragment>
        `,
          );
      };
      cutaways.set(base, m);
      return m;
    }
    for (const part of [skin, wings, hatch, gear])
      part.traverse((o) => {
        if (o.isMesh) shells.push([o, o.material, part === gear ? o.material : cutaway(o.material)]);
      });
    const heatColors = ["#456aff", "#31eaff", "#89f598", "#ffd238", "#ff622c", "#e6225d", "#fff5f3"].map(
      (c) => new T.Color(c),
    );
    const heatScale = (temp, target) => {
      const t = clamp((temp - 220) / 1130) * (heatColors.length - 1);
      return target.copy(heatColors[Math.floor(t)]).lerp(heatColors[Math.ceil(t)], t % 1);
    };
    const thermal = [],
      partMeshes = [];
    components.forEach((key, i) => {
      const solids = new Map(),
        list = [];
      parts[key].traverse((o) => {
        if (!o.isMesh) return;
        o.userData.component = key;
        const base = o.material;
        if (!solids.has(base)) {
          const high = base.clone();
          if (high.emissive) high.emissive.setHex(0x034754);
          solids.set(base, high);
        }
        list.push([o, base, solids.get(base)]);
      });
      partMeshes.push(list);
      thermal.push(metal(0xffffff, 0.17, 0.43, { emissiveIntensity: 0.48 }));
    });
    // Marks the control volume attached to the selected part in energy mode.
    const boundary = new T.LineSegments(
      new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)),
      new T.LineDashedMaterial({ color: 0x7fffff, dashSize: 0.13, gapSize: 0.07 }),
    );
    boundary.computeLineDistances();
    core.add(boundary);
    const tempColor = new T.Color(),
      tmp = V(),
      direction = V(),
      up = V(0, 1, 0),
      qNew = new T.Quaternion();
    const airLine = new T.CatmullRomCurve3(lineIn.map((a) => V(...a))),
      discharge = new T.CatmullRomCurve3(lineOut.map((a) => V(...a)));
    // Particle positions use a deterministic time base so replay seeks do not accumulate drift.
    function cloud(parent, count, size) {
      const geometry = new T.BufferGeometry(),
        pos = new T.BufferAttribute(new Float32Array(count * 3), 3),
        rgb = new T.BufferAttribute(new Float32Array(count * 3), 3);
      geometry.setAttribute("position", pos);
      geometry.setAttribute("color", rgb);
      const material = new T.ShaderMaterial({
        vertexShader:
          "#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute vec3 color; varying vec3 colorOut; uniform float diameter; void main(){vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=clamp(diameter*projectionMatrix[1][1]/max(.04,-p.z),2.,18.); colorOut=color;\n#include <logdepthbuf_vertex>\n}",
        fragmentShader:
          "#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying vec3 colorOut; void main(){\n#include <logdepthbuf_fragment>\nfloat d=length(gl_PointCoord-0.5)*2.; if(d>1.) discard; gl_FragColor=vec4(mix(colorOut,vec3(1.),.56*pow(1.-d,3.)),1.-d*d*d*d);\n#include <colorspace_fragment>\n}",
        uniforms: { diameter: { value: size } },
        transparent: true,
        depthWrite: false,
      });
      const points = new T.Points(geometry, material);
      points.frustumCulled = false;
      points.renderOrder = 4;
      parent.add(points);
      return {
        points,
        pos,
        rgb,
        put(i, x, y, z, c) {
          pos.setXYZ(i, x, y, z);
          rgb.setXYZ(i, c.r, c.g, c.b);
        },
        finish(n) {
          geometry.setDrawRange(0, n);
          pos.needsUpdate = rgb.needsUpdate = true;
        },
      };
    }
    const air = cloud(core, 744, 16),
      gas = cloud(lab, 512, 6),
      stream = cloud(lab, 60, 9);
    function random(i) {
      const t = Math.sin(i * 124.597 + 48) * 12895.392;
      return t - Math.floor(t);
    }
    const tracer = Array.from({ length: 744 }, (_, i) => [random(i), random(i + 781), random(i + 4116)]);
    const arrows = new T.InstancedMesh(new T.ConeGeometry(0.078, 0.213, 7), lit(0xffffff), 64);
    arrows.frustumCulled = false;
    core.add(arrows);
    const mat = new T.Matrix4(),
      scale = V(1, 1, 1);
    const edge = [-0.28, 0.876, 2.809, 4.165, 5.274, 7.174],
      tip = V();
    function fields(f, c, u, view, selected, offset, temps) {
      const d = f.d,
        t = f.time || 0,
        showJet = machinery.visible,
        isolated = view === "isolate";
      air.points.visible = showJet;
      const nAir = showJet && d.rpm > 0 ? Math.min(744, Math.round(284 + 0.03 * d.rpm)) : 0;
      let na = 0;
      function arrow(x, y, z, dx, dy, dz, color, size = 1) {
        direction.set(dx, dy, dz).normalize();
        qNew.setFromUnitVectors(up, direction);
        mat.compose(tip.set(x, y, z), qNew, scale.setScalar(size));
        arrows.setMatrixAt(na, mat);
        arrows.setColorAt(na, color);
        na++;
      }
      let hits = 0;
      for (let i = 0; i < nAir; i++) {
        const [p, a, b] = tracer[i],
          l = (p + animation.air * (0.7 + b * 0.32)) % 1,
          z = -1.03 + 9.87 * l;
        let j = z < edge[1] ? 0 : z < edge[2] ? 1 : z < edge[3] ? 2 : z < edge[4] ? 3 : 4;
        if (isolated && selected !== j) continue;
        const v = clamp((z - edge[j]) / (edge[j + 1] - edge[j])),
          temp = mix(temps[j], temps[j + 1], v);
        const angle = τ * a + 0.31 * Math.sin(z * 2);
        // A narrowing annulus through the compressor, then the downstream expansion.
        const throat = clamp((z - 0.58) / 2.17) * (1 - clamp((z - 3.67) / 1.84));
        const r = mix(0.274, 0.419, throat) + mix(0.321, 0.139, throat) * b - clamp((z - 5.63) / 1.6) * 0.091;
        heatScale(temp, tempColor);
        let x = r * Math.cos(angle),
          y = r * Math.sin(angle),
          zz = z + offset[j];
        if (z < 0.22) x += (x > 0 ? 1 : -1) * clamp((0.22 - z) / 1.23) * 0.74;
        air.put(hits++, x, y, zz, tempColor);
        if (i < 16 && view === "energy") arrow(-0.815, y, zz, 0, 0, 1, tempColor);
      }
      air.finish(hits);
      const count = !(lab.visible && tank.visible)
        ? 0
        : Math.round(clamp((((d.M || 0.1) * 0.1) / (c.volume || 0.1)) * 414, 12, 512));
      const rad = 0.264;
      for (let i = 0; i < count; i++) {
        const [a, b, h] = tracer[i],
          phase = animation.gas,
          theta = a * τ + phase * (0.68 + h) * 4.42,
          r = rad * Math.sqrt(b) * (0.83 + 0.17 * Math.sin(10.414 * phase + a * 98));
        const z = (0.439 - 0.097 * b) * Math.sin(phase * (h + 1.3) * 3.19 + 198 * h);
        heatScale(d.T + (a - 0.5) * 40, tempColor);
        gas.put(i, r * Math.cos(theta), r * Math.sin(theta), -1.7 + z, tempColor);
      }
      gas.finish(count);
      let n = 0;
      for (const [line, mass, temp] of [
        [airLine, d.mi, d.hot],
        [discharge, d.mo, d.T],
      ]) {
        if (
          !(mass > 0) ||
          !lab.visible ||
          view === "exploded" ||
          (isolated && (line === airLine ? selected !== 5 : selected !== 7))
        )
          continue;
        for (let i = 0; i < 22; i++) {
          line.getPoint((i / 22 + (line === airLine ? animation.inlet : animation.drain)) % 1, tmp);
          heatScale(temp, tempColor);
          stream.put(n++, tmp.x - 0.036, tmp.y + 0.018, tmp.z, tempColor);
        }
      }
      stream.finish(n);
      if (view === "energy" || view === "molecules" || view === "bench") {
        if (Math.abs(d.q) > 0.01)
          for (let i = 0; i < 8; i++) {
            const a = (i * τ) / 8 + π / 8,
              r = 0.395 + 0.12 * (d.q < 0 ? (t * 0.47) % 1 : 1 - ((t * 0.47) % 1));
            arrow(
              r * Math.cos(a),
              r * Math.sin(a),
              -1.7,
              -Math.sign(d.q) * Math.cos(a),
              -Math.sign(d.q) * Math.sin(a),
              0,
              d.q > 0 ? amber.color : cyan.color,
              0.36,
            );
          }
        if (d.kw > 0 && view !== "molecules")
          for (let i = 0; i < 3; i++)
            arrow(
              -0.934 + 0.476 * ((t * 1.25 + i / 3) % 1),
              0.178,
              pumpAxis - 0.067,
              1,
              0,
              0,
              amber.color,
              0.39,
            );
        if (view === "energy" && d.fuelRate > 0)
          for (let i = 0; i < 5; i++)
            arrow(0, 1.264 - 0.46 * ((t * 0.834 + i / 5) % 1), 3.394, 0, -1, 0, amber.color, 0.87);
      }
      arrows.count = na;
      arrows.visible = na > 0;
      arrows.instanceMatrix.needsUpdate = true;
      if (arrows.instanceColor) arrows.instanceColor.needsUpdate = true;
      boundary.visible = view === "energy" && selected >= 0;
      if (boundary.visible) {
        const r = selected < 5 ? 1.64 : 1.056;
        boundary.position.copy(points[components[selected]]);
        boundary.scale.set(
          r,
          r,
          selected < 5 ? edge[selected + 1] - edge[selected] : selected === 6 ? 1.058 : 0.85,
        );
      }
    }
    let cached = "",
      lastGauge = "",
      lastInstrument = -1,
      lastPower = -1, lastFan = -1,
      lastMotion = -1;
    const animation = { jet: 0, pump: 0, fan: 0, air: 0, inlet: 0, drain: 0, gas: 0 };
    // Integrate visual speeds in simulated time so changing throttle at late run
    // times does not make the rotor jump or reverse. A seek resets the phase.
    function syncPhase(t, d, u) {
      const delta = t - lastMotion;
      function phase(key, rate) {
        animation[key] = delta >= 0 && delta <= 0.35 ? animation[key] + rate * delta : rate * t;
      }
      phase("jet", d.rpm * 0.000231);
      phase("pump", clamp((d.mi || 0) * 1488, 0, 14));
      phase("fan", (d.el > 0 ? u.fan || 0 : 0) * 12.742);
      phase("air", d.rpm > 0 ? 0.086 + d.rpm * 0.000016 : 0);
      phase("inlet", d.mi > 0 ? clamp(d.mi * 120, 0.1, 2) : 0);
      phase("drain", d.mo > 0 ? clamp(d.mo * 120, 0.1, 2) : 0);
      phase("gas", Math.sqrt(Math.max(1, d.T) / 300));
      lastMotion = t;
    }
    const offset = new Float32Array(8);
    function update(f, c, u, view, component, dt, progress = 0) {
      const d = f.d,
        t = f.time || 0,
        chosen = components.indexOf(component),
        exploded = view === "exploded",
        bench = view === "bench",
        installing = view === "install",
        micro = view === "molecules",
        ghost = view === "xray" || view === "energy" || view === "thermal",
        sectional = ghost || exploded || view === "engine" || view === "isolate",
        thermalMode = view === "thermal";
      const nextFinish=globalThis.Finishes?.get(1);
      const newAccent = nextFinish?.id ? nextFinish.accent : c.paint === "blue" ? blue : c.paint === "orange" ? "#ff501a" : carbon;
      if (newAccent !== accent || finish?.id!==nextFinish?.id) {
        finish=nextFinish;
        ink=finish?.id?finish.trim:"#101114";
        paper=finish?.id?finish.body:"#f5f2e7";
        navy.color.set(finish?.id?finish.trim:0x14171b);
        white.color.set(paper);
        accent = newAccent;
        paint.color.setStyle(accent);
        decals.forEach((reset) => reset());
        for (const [base, variant] of cutaways) {
          variant.color.copy(base.color);
          variant.map = base.map;
        }
      }
      const slot = view + "|" + component,
        isolated = view === "isolate";
      if (cached !== slot) {
        cached = slot;
        exterior.visible = ghost || !(sectional || bench || micro || view === "cockpit");
        cabin.visible = view === "cockpit";
        if (cabin.visible) lastInstrument = -1;
        core.visible = sectional || bench || micro || installing;
        service.visible = installing;
        lab.position.set(0, 0, 0);
        hatch.position.set(0, 0, 0);
        lab.visible = installing || ghost || bench || micro || ((isolated || exploded) && chosen >= 5);
        machinery.visible = sectional && !((isolated || exploded) && chosen >= 5);
        table.visible = bench;
        sled.visible = !exploded && !isolated;
        for (const [o, m, cut] of shells) o.material = ghost ? holo : installing ? cut : m;
        components.forEach((key, i) => {
          parts[key].visible = !isolated || chosen === i;
          offset[i] = exploded ? separation[i] : 0;
          parts[key].position.z = offset[i];
          points[key].z = centers[i] + offset[i];
          for (const [o, base, high] of partMeshes[i]) {
            o.material =
              thermalMode && !base.transparent ? thermal[i] : chosen === i && !isolated ? high : base;
            if (base === flame || base === windowMat) o.material = base;
          }
        });
      }
      if (installing) install(installation(progress));
      const parked = installing || view === "hangar" || view === "home";
      const g = parked ? 1 : (f.wheel ?? +u.gear);
      wings.scale.x = c.airframe === "range" ? 1.185 : 1;
      gear.visible = g > 0.018 && !ghost;
      for (const { leg, s } of doors) {
        leg.rotation.x = s ? 0 : (1 - g) * -1.59;
        leg.rotation.z = s * (g - 1) * 1.46;
        leg.position.y = (s ? -0.252 : -0.65) + (1 - g) * (s ? 0.22 : 0.66);
      }
      for (const { wheel, r } of wheels) wheel.rotation.x = -(f.distance || 0) / r;
      for (const { part, k, s, axis } of controls) {
        const a = parked
          ? 0
          : k === "flaps"
            ? (f.flap ?? +u.flaps) * 0.398
            : k === "roll"
              ? -s * (u.roll || 0) * 0.285
              : k === "pitch"
                ? -(u.pitch || 0) * 0.218
                : (u.yaw || 0) * 0.261;
        part.quaternion.setFromAxisAngle(axis, a);
      }
      exhaust.color
        .setHex(0xff7520)
        .multiplyScalar(d.fuelRate > 0 ? 0.403 + 1.12 * (u.throttle || 0) : 0.038);
      if (cabin.visible) {
        // Read engine speed and pressure directly, including when the
        // throttle is held fixed or the compressor is not delivering.
        pointers[0].rotation.z = -dialAngle(d.rpm / 14000);
        pointers[1].rotation.z = -dialAngle(d.P / 1000);
        const seek = lastInstrument < 0 || t < lastInstrument || t - lastInstrument > 0.35;
        const travel = seek ? 1 : -Math.expm1(-Math.max(0, dt) * 21);
        for (let j = 0; j < 2; j++) {
          const command = j ? u.fan : u.throttle;
          const y = 160 - leverPosition(command);
          levers[j].position.y = mix(levers[j].position.y, y, travel);
        }
        stick.rotation.x = (u.pitch || 0) * 0.29;
        stick.rotation.z = -(u.roll || 0) * 0.235;
        const powerPct = Math.round((u.throttle || 0) * 100);
        const fanPct = Math.round((u.fan || 0) * 100);
        if (seek || t - lastInstrument > 0.06 || lastPower !== powerPct || lastFan !== fanPct) {
          display(dash.image.getContext("2d"), f, d, u, true);
          lastPower = powerPct;
          lastFan = fanPct;
          dash.needsUpdate = true;
          lastInstrument = t;
        }
      }
      if (!core.visible) return;
      table.visible = bench && f.mode === "bench";
      const temps = Array.from({ length: 6 }, (_, i) => d.stages?.[i]?.T ?? d.ambient ?? 290);
      if (thermalMode) {
        const states = [...temps.slice(1), d.hot, d.T, d.payload];
        thermal.forEach((m, i) => {
          heatScale(states[i] || d.T, m.color);
          m.emissive.copy(m.color);
        });
      }
      syncPhase(t, d, u);
      for (const o of moving) o.rotation.z = animation.jet;
      pump.rotation.z = animation.pump;
      cooler.rotation.z = animation.fan;
      valves[0].rotation.y = d.mi > 0 ? 0 : π / 2;
      valves[1].rotation.y = d.mo > 0 ? 0 : π / 2;
      needle.rotation.x = -2.376 + 4.752 * clamp(d.P / 1000);
      const reading = d.P.toFixed(1) + " kPa";
      if (lastGauge !== reading) {
        lastGauge = reading;
        const ctx = gaugeTex.image.getContext("2d");
        ctx.fillStyle = "#102237";
        ctx.fillRect(0, 0, 432, 88);
        label(ctx, "#91ffee", 16, 68, 64, reading);
        gaugeTex.needsUpdate = true;
      }
      flame.opacity = d.fuelRate > 0 ? 0.67 + 0.112 * Math.sin(43.7 * t) : 0.031;
      fields(f, c, u, view, chosen, offset, temps);
    }
    return { root, update, points, cockpit };
  }
  globalThis.Airframe = { create, installation, display };
})();
