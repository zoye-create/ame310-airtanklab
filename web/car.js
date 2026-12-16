/* Meridian V12 club racer. Metres, +X right and −Z forward.
   Station-built body, open wheel arches, hinged bonnet and exposed engine.
   Stationary subassemblies are batched by finish at the end of construction. */
globalThis.makeCar = function makeCar(T, paint = 0xe9eff4) {
  const style=paint===0xe9eff4?globalThis.Finishes?.get(0):null;
  if(style?.id)paint=style.body;
  const group = (parent) => {
    const o = new T.Group();
    if (parent) parent.add(o);
    return o;
  };
  const root = group(),
    fixed = group(root),
    bonnet = group(root),
    wheels = [];
  root.name = "Meridian / V12";
  bonnet.name = "Service hood";
  bonnet.position.set(0, 0.768, -0.77);
  const m = (color, shine = 40, specular = 0x454a50) =>
    new T.MeshPhongMaterial({ color, shininess: shine, specular, side: T.DoubleSide });
  const glow = (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide });
  const pearl = m(paint, 68, 0x99abb8),
    black = m(0x0c1016, 32, 0x353e49),
    carbon = m(0x171d25, 25, 0x24292e),
    rubber = m(0x0d1014, 6, 0x0c0f12),
    throat = m(0x04060a, 12, 0x07090b),
    trim = m(0x384450, 53, 0x8196af),
    rim = m(0x758795, 88, 0xc5e1ed),
    chrome = m(0xb6c2cb, 81, 0xffffff),
    glass = m(0x101e2a, 95, 0x7e98b0),
    reflection = m(0x2b4251, 82, 0x97afbd),
    ink = m(style?.id ? style.trim : 0x1a252e, 47),
    stripe = m(style?.id ? style.accent : paint === 0xe9eff4 ? 0x00c9c5 : 0xf6da87, 61),
    orange = m(0xf35821, 37),
    red = m(0xbb2412, 32),
    brass = m(0xb88245, 42),
    stop = glow(0xff2334),
    tail = glow(0xfc1232),
    lamp = glow(0xd9fdff),
    indicator = glow(0xff932c),
    heat = glow(0x762b1d);
  const v = (a) => new T.Vector3(...a);
  function mesh(g, mat, parent = fixed) {
    const o = new T.Mesh(g, mat);
    parent.add(o);
    return o;
  }
  function block(x, y, z, w, h, d, mat, parent = fixed, rx = 0, ry = 0, rz = 0) {
    const o = mesh(new T.BoxGeometry(w, h, d), mat, parent);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    return o;
  }
  function face(points, mat, parent = fixed) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points.flat(), 3));
    const ids = [];
    for (let i = 2; i < points.length; ++i) ids.push(0, i - 1, i);
    g.setIndex(ids);
    g.computeVertexNormals();
    return mesh(g, mat, parent);
  }
  function rail(a, b, r, mat, parent = fixed, n = 10, r2 = r) {
    const A = v(a),
      B = v(b),
      o = mesh(new T.CylinderGeometry(r2, r, B.distanceTo(A), n), mat, parent);
    o.position.lerpVectors(A, B, 0.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize());
    return o;
  }
  function chain(pts, r, mat, parent = fixed) {
    for (let i = 1; i < pts.length; i++) rail(pts[i - 1], pts[i], r, mat, parent);
  }
  function pipe(pts, r, mat, parent = fixed) {
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v)), 18, r, 8, false), mat, parent);
  }
  function strip(a, b, mat, parent = fixed) {
    for (let i = 1; i < a.length; i++) face([a[i - 1], b[i - 1], b[i], a[i]], mat, parent);
  }
  // Body stations: longitudinal position, width, fender crown, bonnet line.
  const stations = [
    [-2.27, 0.797, 0.5, 0.515],
    [-2.14, 0.899, 0.596, 0.571],
    [-1.96, 0.957, 0.708, 0.621],
    [-1.72, 0.983, 0.773, 0.666],
    [-1.39, 0.996, 0.808, 0.716],
    [-1.02, 0.977, 0.808, 0.752],
    [-0.77, 0.936, 0.791, 0.768],
    [-0.3, 0.922, 0.77, 0.768],
    [0.34, 0.925, 0.781, 0.771],
    [0.85, 0.963, 0.815, 0.784],
    [1.19, 0.997, 0.84, 0.819],
    [1.58, 1, 0.852, 0.843],
    [1.89, 0.985, 0.852, 0.851],
    [2.14, 0.941, 0.831, 0.839],
    [2.25, 0.885, 0.793, 0.802],
  ];
  function section(z) {
    let i = 1;
    while (i < stations.length - 1 && stations[i][0] < z) i++;
    const a = stations[i - 1],
      b = stations[i],
      f = (z - a[0]) / (b[0] - a[0]);
    return a.map((val, k) => val + f * (b[k] - val));
  }
  const axles = [-1.405, 1.396],
    ax = (s) => Math.sqrt(Math.max(0, 0.41 ** 2 - s ** 2));
  const levels = [
    ...stations.map((a) => a[0]),
    ...axles.flatMap((z) => Array.from({ length: 21 }, (_, i) => z - 0.41 * Math.cos((Math.PI * i) / 20))),
  ].sort((a, b) => a - b);
  const deckH = (z) => section(z)[3];
  const signs = [-1, 1];
  for (const s of signs) {
    const rows = levels.map((z) => {
      const [, w, h, t] = section(z),
        delta = Math.min(...axles.map((v) => Math.abs(z - v)));
      const cut = delta < 0.41001,
        base = cut ? 0.349 + ax(delta) : 0.163;
      return [
        [s * w * 0.951, base, z],
        [s * w * (cut ? 1 : 0.987), cut ? base + 0.018 : 0.295, z],
        [s * w, Math.max(h - 0.103, base + 0.022), z],
        [s * w * 0.963, h - 0.024, z],
        [s * w * 0.884, h, z],
        [s * 0.605, t, z],
      ];
    });
    for (let i = 1; i < rows.length; ++i) {
      const a = rows[i - 1],
        b = rows[i];
      for (let k = 0; k < 5; k++) {
        if (k < 2 && a[0][1] > 0.3 !== b[0][1] > 0.3) {
          const left = a[0][1] > 0.3 ? a : b,
            right = left === a ? b : a;
          if (!k) face([right[0], right[1], left[1], [left[0][0], 0.165, left[0][2]]], pearl);
          else face([right[1], right[2], left[2], left[1]], pearl);
        } else face([a[k], a[k + 1], b[k + 1], b[k]], k === 0 && a[0][1] > 0.3 ? carbon : pearl);
      }
    }
    const deck = stations.filter(([z]) => z >= -0.77);
    strip(
      deck.map(([z, w, h, t]) => [s * 0.605, t, z]),
      deck.map(([z, w, h, t]) => [0, t + 0.015, z]),
      pearl,
    );
    // Racing shoulder, skirt and black side vent.
    block(s * 0.891, 0.154, -0.005, 0.181, 0.112, 1.978, carbon);
    block(s * 0.949, 0.173, 0, 0.088, 0.027, 1.974, stripe);
    const side = (x, y, z) => [s * x, y, z];
    face(
      [
        side(0.933, 0.594, -0.954),
        side(0.932, 0.505, -0.78),
        side(0.949, 0.481, 0.48),
        side(0.976, 0.7, 0.966),
        side(0.978, 0.413, 0.913),
        side(0.95, 0.22, 0.75),
        side(0.924, 0.229, -0.89),
      ],
      ink,
    );
    face(
      [side(0.96, 0.491, 0.42), side(0.981, 0.679, 0.942), side(0.982, 0.389, 0.908), side(0.962, 0.285, 0.777)],
      throat,
    );
    for (let i = 0; i < 4; i++)
      block(s * 0.98, 0.353 + 0.061 * i, 0.825 - 0.026 * i, 0.016, 0.014, 0.128 + 0.04 * i, trim);
    chain(
      [
        side(0.932, 0.78, -0.72),
        side(0.938, 0.529, -0.645),
        side(0.93, 0.261, -0.58),
        side(0.94, 0.233, 0.467),
        side(0.953, 0.742, 0.684),
      ],
      0.007,
      carbon,
    );
    chain([side(0.982, 0.73, -0.946), side(0.933, 0.651, 0.32), side(0.963, 0.732, 0.797)], 0.009, stripe);
    block(s * 0.951, 0.712, 0.466, 0.02, 0.027, 0.135, black);
    // Outer arch returns, with a narrow painted lip around the tire.
    for (const center of axles) {
      const arcs = [0.402, 0.422].map((radius) =>
        Array.from({ length: 19 }, (_, k) => {
          const theta = (Math.PI * k) / 18,
            z = center + radius * Math.cos(theta);
          return [s * (section(z)[1] + 0.005), 0.338 + radius * Math.sin(theta), z];
        }),
      );
      strip(arcs[0], arcs[1], carbon);
      strip(
        arcs[0],
        arcs[0].map(([, y, z]) => [s * 0.682, y, z]),
        rubber,
      );
    }
    // Side intake slashes aft of front wheel.
    for (let k = 0; k < 3; k++)
      block(s * (0.946 - 0.004 * k), 0.645, -0.793 + k * 0.069, 0.02, 0.173, 0.036, carbon, undefined, 0.28);
  }
  block(0, 0.196, 0, 1.55, 0.137, 4.26, rubber);
  block(0, 0.48, 0.63, 1.584, 0.504, 2.798, throat);
  // One-piece fastback canopy with inset side glazing and a contrasting roof.
  const roof = [
    [-0.767, 0.784, 0.777],
    [-0.216, 0.648, 1.166],
    [0.012, 0.62, 1.244],
    [0.573, 0.624, 1.25],
    [0.823, 0.646, 1.206],
    [1.647, 0.777, 0.859],
  ];
  for (const s of signs) {
    const ridge = roof.map(([z, w, h]) => [s * w, h, z]),
      mid = roof.map(([z, w, h]) => [0, h + 0.035, z]);
    const sill = roof.map(([z]) => [s * 0.816, section(z)[2] + 0.002, z]);
    for (let i = 1; i < roof.length; i++) {
      face([ridge[i - 1], ridge[i], mid[i], mid[i - 1]], i === 1 || i === 5 ? glass : black);
      face([sill[i - 1], ridge[i - 1], ridge[i], sill[i]], i === 5 ? pearl : glass);
    }
    chain(ridge, 0.031, pearl);
    chain(sill, 0.019, black);
    rail([s * 0.796, 0.792, 0.568], [s * 0.637, 1.246, 0.524], 0.04, black);
    face(
      [
        [s * 0.829, 0.84, 0.78],
        [s * 0.66, 1.177, 0.859],
        [s * 0.808, 0.857, 1.336],
      ],
      ink,
    );
    face(
      [
        [s * 0.81, 0.816, -0.63],
        [s * 0.727, 1.006, -0.316],
        [s * 0.699, 1.042, 0.641],
        [s * 0.802, 0.837, 0.65],
      ],
      reflection,
    );
    rail([s * 0.76, 0.861, -0.539], [s * 0.967, 0.919, -0.59], 0.019, black);
    block(s * 0.982, 0.924, -0.584, 0.204, 0.079, 0.124, black, undefined, 0, s * 0.2);
    block(s * 0.982, 0.948, -0.603, 0.206, 0.047, 0.115, pearl, undefined, 0, s * 0.2);
    block(s * 0.985, 0.921, -0.519, 0.15, 0.049, 0.013, trim, undefined, 0, s * 0.2);
    rail([s * 0.631, 1.196, 0.82], [s * 0.763, 0.86, 1.643], 0.027, black);
    // Rear deck glass heat elements.
    for (let i = 0; i < 4; i++) {
      const t = 0.21 + i * 0.165;
      rail(
        [0, 1.243 - 0.347 * t, 0.823 + 0.824 * t],
        [s * (0.646 + 0.131 * t), 1.208 - 0.347 * t, 0.823 + 0.824 * t],
        0.006,
        trim,
      );
    }
    block(s * 0.451, 1.263, 0.286, 0.029, 0.009, 0.477, stripe);
  }
  block(0, 1.278, 0.381, 0.017, 0.025, 0.252, black);
  face(
    [
      [0, 1.279, 0.326],
      [0, 1.365, 0.439],
      [0, 1.27, 0.568],
    ],
    black,
  );
  // Hinged engine cover with inset heat extractors and an offset racing stripe.
  const hoodStations = stations.filter(([z]) => z <= -0.77);
  const hoodPoint = (x, z, off = 0) => [x, deckH(z) - 0.768 + 0.047 * (1 - Math.abs(x) / 0.605) + off, z + 0.77];
  const hoodLane = (x, y, start, end, off, mat) => {
    const list = [start, ...hoodStations.map((r) => r[0]).filter((z) => z > start && z < end), end];
    strip(
      list.map((z) => hoodPoint(x, z, off)),
      list.map((z) => hoodPoint(y, z, off)),
      mat,
      bonnet,
    );
  };
  for (const s of signs) {
    hoodLane(0, s * 0.6, -2.265, -0.77, 0, pearl);
    hoodLane(s * 0.29, s * 0.503, -1.7, -1.037, 0.005, black);
    for (let i = 0; i < 6; i++) hoodLane(s * 0.3, s * 0.49, -1.63 + i * 0.097, -1.603 + i * 0.097, 0.012, trim);
    chain(
      hoodStations.map(([z]) => hoodPoint(s * 0.588, z, -0.012)),
      0.016,
      black,
      bonnet,
    );
  }
  hoodLane(-0.237, -0.087, -2.265, -0.77, 0.006, ink);
  hoodLane(-0.074, -0.043, -2.265, -0.77, 0.007, stripe);
  // Engine cradle, cylinder banks, anodized headers and paired charge pipes.
  block(0, 0.275, -1.478, 1.35, 0.13, 1.571, black);
  block(0, 0.431, -1.424, 0.74, 0.295, 0.82, carbon);
  block(0, 0.601, -1.373, 0.292, 0.122, 0.667, rim);
  block(0, 0.665, -1.373, 0.254, 0.026, 0.586, black);
  for (let i = 0; i < 8; i++) block(0, 0.685, -1.614 + i * 0.068, 0.218, 0.016, 0.021, rim);
  for (const s of signs) {
    block(s * 0.288, 0.571, -1.388, 0.195, 0.123, 0.729, red, undefined, 0, 0, -s * 0.23);
    block(s * 0.27, 0.638, -1.388, 0.093, 0.014, 0.667, chrome, undefined, 0, 0, -s * 0.23);
    for (let i = 0; i < 6; i++) {
      const z = -1.668 + 0.109 * i;
      rail([s * 0.352, 0.612, z], [s * 0.352, 0.635, z], 0.018, brass, undefined, 6);
      pipe(
        [
          [s * 0.36, 0.548, z],
          [s * 0.475, 0.57, z],
          [s * 0.534, 0.45, z],
          [s * 0.466, 0.351, z + 0.126],
        ],
        0.031,
        brass,
      );
    }
    pipe(
      [
        [s * 0.118, 0.57, -1.116],
        [s * 0.282, 0.612, -0.928],
        [s * 0.503, 0.568, -1.036],
        [s * 0.497, 0.535, -1.73],
        [s * 0.238, 0.492, -1.966],
      ],
      0.054,
      rim,
    );
    for (const z of [-1.25, -1.68]) rail([s * 0.5, 0.55, z], [s * 0.5, 0.55, z + 0.072], 0.061, black);
    rail([s * 0.264, 0.445, -1.976], [s * 0.264, 0.445, -1.831], 0.118, trim, undefined, 24);
    rail([s * 0.264, 0.445, -1.986], [s * 0.264, 0.445, -1.964], 0.086, throat, undefined, 24);
    rail([s * 0.55, 0.601, -1.751], [s * 0.55, 0.62, -1.75], 0.062, orange);
  }
  // Lower fascia, LED eyebrows and split front lip.
  block(0, 0.332, -2.219, 1.605, 0.357, 0.116, pearl);
  block(0, 0.311, -2.284, 0.89, 0.239, 0.025, throat);
  for (let j = 0; j < 5; j++) block(0, 0.235 + j * 0.036, -2.299, 0.827, 0.009, 0.012, trim);
  block(0, 0.134, -2.116, 1.928, 0.062, 0.422, carbon);
  block(0, 0.161, -2.318, 1.815, 0.017, 0.018, stripe);
  for (const s of signs) {
    block(s * 0.696, 0.311, -2.263, 0.345, 0.254, 0.072, black, undefined, 0, -s * 0.18);
    for (let i = 0; i < 3; i++)
      block(s * 0.7, 0.232 + i * 0.057, -2.303, 0.231, 0.022, 0.023, trim, undefined, 0, -s * 0.18);
    const brow = [
      [s * 0.469, 0.459, -2.303],
      [s * 0.857, 0.459, -2.265],
      [s * 0.928, 0.657, -2.056],
      [s * 0.661, 0.634, -2.098],
      [s * 0.478, 0.534, -2.292],
    ];
    face(brow, black);
    chain(
      [
        [s * 0.49, 0.482, -2.31],
        [s * 0.823, 0.481, -2.281],
        [s * 0.907, 0.642, -2.093],
      ],
      0.013,
      lamp,
    );
    chain(
      [
        [s * 0.514, 0.541, -2.286],
        [s * 0.84, 0.541, -2.223],
        [s * 0.887, 0.642, -2.091],
      ],
      0.012,
      lamp,
    );
    for (let i = 0; i < 3; i++)
      rail([s * (0.643 + 0.058 * i), 0.579, -2.215], [s * (0.656 + 0.058 * i), 0.605, -2.167], 0.014, lamp);
    rail([s * 0.857, 0.48, -2.266], [s * 0.921, 0.627, -2.103], 0.011, indicator);
  }
  // Full-width recessed rear grille. The stop light is independent of the running lamps.
  block(0, 0.469, 2.149, 1.778, 0.604, 0.186, pearl);
  block(0, 0.688, 2.249, 1.746, 0.211, 0.039, black);
  block(0, 0.481, 2.246, 1.646, 0.175, 0.028, carbon);
  block(0, 0.278, 2.161, 1.631, 0.23, 0.209, black);
  block(0, 0.139, 2.116, 1.849, 0.065, 0.372, carbon);
  block(0, 0.762, 2.274, 1.626, 0.017, 0.015, tail);
  block(0, 0.634, 2.276, 0.472, 0.024, 0.019, stop);
  block(0, 0.299, 2.274, 0.26, 0.067, 0.028, throat);
  for (let i = -3; i <= 3; i++) block(i * 0.03, 0.299, 2.291, 0.019, 0.045, 0.014, stop);
  for (let i = -3; i <= 3; i++) block(i * 0.119, 0.16, 2.166, 0.021, 0.15, 0.334, trim, undefined, -0.24);
  // High rear wing and centre blade.
  block(0, 1.125, 2.069, 1.971, 0.041, 0.268, black, undefined, -0.078);
  block(0, 1.153, 2.193, 1.964, 0.026, 0.041, trim, undefined, -0.078);
  block(0, 1.151, 2.217, 1.97, 0.012, 0.009, stripe);
  for (const s of signs) {
    const back = (x, y, z) => [s * x, y, z];
    for (const x of [0.382]) block(s * x, 0.831, 2.033, 0.123, 0.032, 0.193, carbon);
    const brace = [
      [0.374, 0.831, 1.903],
      [0.374, 0.836, 2.094],
      [0.374, 1.116, 2.167],
      [0.374, 1.103, 2.069],
    ];
    face(
      brace.map(([x, y, z]) => back(x, y, z)),
      trim,
    );
    rail(back(0.373, 0.842, 2.057), back(0.374, 1.107, 2.108), 0.024, black);
    block(s * 0.983, 1.118, 2.081, 0.039, 0.179, 0.362, black, undefined, -0.11);
    block(s * 0.985, 1.138, 2.266, 0.04, 0.15, 0.017, stripe, undefined, -0.11);
    block(s * 1.005, 1.119, 2.058, 0.008, 0.045, 0.175, stripe, undefined, -0.11);
    // Tail lamps sweep around the side pods.
    face(
      [
        back(0.831, 0.792, 2.273),
        back(0.902, 0.791, 2.231),
        back(0.965, 0.79, 2.095),
        back(0.989, 0.716, 1.985),
        back(0.97, 0.663, 2.103),
        back(0.866, 0.596, 2.265),
      ],
      black,
    );
    chain(
      [
        back(0.184, 0.703, 2.28),
        back(0.748, 0.703, 2.28),
        back(0.829, 0.763, 2.28),
        back(0.905, 0.76, 2.234),
        back(0.971, 0.757, 2.1),
      ],
      0.018,
      stop,
    );
    chain(
      [back(0.844, 0.706, 2.274), back(0.918, 0.708, 2.234), back(0.976, 0.718, 2.102), back(0.993, 0.725, 2.018)],
      0.014,
      tail,
    );
    for (let k = 0; k < 9; k++)
      block(s * (0.323 + 0.049 * k), 0.655, 2.276, 0.021, 0.035, 0.011, tail, undefined, 0, 0, -s * 0.47);
    block(s * 0.78, 0.652, 2.276, 0.079, 0.012, 0.014, indicator);
    for (let j = 0; j < 4; j++) block(s * 0.613, 0.421 + j * 0.034, 2.268, 0.366, 0.011, 0.011, trim);
    block(s * 0.848, 0.41, 2.176, 0.092, 0.279, 0.179, pearl, undefined, -0.18);
    chain(
      [back(0.499, 0.159, 2.297), back(0.878, 0.159, 2.297), back(0.916, 0.174, 2.16), back(0.96, 0.184, 1.899)],
      0.012,
      stripe,
    );
    // Twin titanium outlets. Concentric open lips on a dark inner bore.
    for (const x of [0.539, 0.713]) {
      rail(back(x, 0.299, 2.162), back(x, 0.299, 2.307), 0.085, trim, undefined, 24, 0.082);
      rail(back(x, 0.299, 2.301), back(x, 0.299, 2.316), 0.082, rim, undefined, 24);
      rail(back(x, 0.299, 2.307), back(x, 0.299, 2.318), 0.069, throat, undefined, 24);
      rail(back(x, 0.299, 2.31), back(x, 0.299, 2.319), 0.044, heat, undefined, 18);
    }
    // Model insignia.
    rail(back(0.068, 0.733, 2.295), back(0.005, 0.669, 2.295), 0.013, chrome);
    rail(back(0.028, 0.728, 2.295), back(0.002, 0.7, 2.295), 0.008, stripe);
  }
  // Painted registration panel, with a small original geometric plate mark.
  block(0, 0.489, 2.281, 0.443, 0.15, 0.032, black);
  block(0, 0.489, 2.301, 0.409, 0.129, 0.014, rim);
  if (typeof document !== "undefined") {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 160;
    const g = cv.getContext("2d");
    g.fillStyle = "#151c23";
    g.fillRect(0, 0, 512, 160);
    g.fillStyle = "#0ecfc8";
    g.fillRect(0, 0, 19, 160);
    g.fillStyle = "#e5ebec";
    g.font = "bold 90px Arial";
    g.textAlign = "center";
    g.fillText("V E C T O R", 267, 111, 445);
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    const plate = mesh(new T.PlaneGeometry(0.401, 0.122), new T.MeshBasicMaterial({ map: tex }));
    plate.position.set(0, 0.489, 2.312);
  }
  // Brake calipers stay fixed to the upright as the rotor turns.
  for (const z of axles)
    for (const s of signs) {
      const pivot = group(root),
        spin = group(pivot);
      pivot.position.set(s * 0.877, 0.345, z);
      const roll = (r, l, x, mat, n = 32) => rail([s * x, 0, 0], [s * (x + l), 0, 0], r, mat, spin, n);
      roll(0.345, 0.254, -0.127, rubber, 40);
      roll(0.267, 0.016, 0.119, ink);
      roll(0.245, 0.009, 0.132, trim);
      roll(0.216, 0.008, 0.141, black);
      for (const [r, thickness, x, mat] of [
        [0.314, 0.025, 0.11, rubber],
        [0.255, 0.009, 0.137, rim],
        [0.194, 0.005, 0.149, trim],
      ]) {
        const ring = mesh(new T.TorusGeometry(r, thickness, 7, 36), mat, spin);
        ring.rotation.y = Math.PI / 2;
        ring.position.x = s * x;
      }
      for (let i = 0; i < 7; i++) {
        const a = (i * 2 * Math.PI) / 7;
        for (const side of [-1, 1]) {
          rail(
            [s * 0.175, Math.cos(a) * 0.061, Math.sin(a) * 0.061],
            [s * 0.156, Math.cos(a + 0.165 * side) * 0.249, Math.sin(a + 0.165 * side) * 0.249],
            0.019,
            rim,
            spin,
            6,
            0.011,
          );
        }
        rail(
          [s * 0.179, 0.043 * Math.cos(a), 0.043 * Math.sin(a)],
          [s * 0.19, 0.043 * Math.cos(a), 0.043 * Math.sin(a)],
          0.008,
          chrome,
          spin,
          6,
        );
      }
      for (let j = -1; j <= 1; j++) {
        const line = mesh(new T.TorusGeometry(0.344, 0.0023, 5, 36), throat, spin);
        line.rotation.y = Math.PI / 2;
        line.position.x = j * 0.082;
      }
      roll(0.067, 0.037, 0.143, black, 16);
      roll(0.026, 0.012, 0.18, brass, 12);
      block(s * 0.154, 0.02, 0.158, 0.013, 0.152, 0.062, orange, pivot, 0.149);
      wheels.push({ pivot, spin, front: z < 0 });
    }
  // Batch immutable local transforms, retaining one shared material per finish.
  function bake(parent) {
    const perMat = new Map();
    for (const o of [...parent.children]) {
      if (!o.isMesh || o.material.map) continue;
      const g = o.geometry;
      o.updateMatrix();
      g.applyMatrix4(o.matrix);
      let data = perMat.get(o.material);
      if (!data) {
        data = { p: [], n: [], idx: [] };
        perMat.set(o.material, data);
      }
      const off = data.p.length / 3;
      data.p.push(...g.attributes.position.array);
      data.n.push(...g.attributes.normal.array);
      if (g.index) for (const i of g.index.array) data.idx.push(i + off);
      else for (let i = 0; i < g.attributes.position.count; i++) data.idx.push(i + off);
      parent.remove(o);
      g.dispose();
    }
    for (const [mat, a] of perMat) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(a.p, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(a.n, 3));
      g.setIndex(a.idx);
      const o = mesh(g, mat, parent);
      o.castShadow = true;
      o.receiveShadow = false;
    }
  }
  bake(fixed);
  bake(bonnet);
  wheels.forEach((w) => bake(w.spin));
  function update({ speed = 0, steer = 0, brake = false, failed = false, dt = 0, hood = 0 } = {}) {
    const time = Math.max(0, dt);
    for (const w of wheels) {
      w.spin.rotation.x = (w.spin.rotation.x - (speed * time) / 0.345) % (Math.PI * 2);
      if (w.front) w.pivot.rotation.y = -Math.max(-1, Math.min(1, steer)) * 0.42;
    }
    bonnet.rotation.x = Math.min(1, Math.max(0, hood)) * 1.05;
    stop.color.set(brake ? 0xff9483 : failed ? 0x7f0b16 : 0xff1834);
    tail.color.set(brake ? 0xff3544 : 0xbe0a24);
    lamp.color.set(failed ? 0x38454f : 0xe0feff);
    heat.color.set(failed ? 0x0f1015 : Math.abs(speed) > 42 ? 0xf85321 : 0x5f2114);
  }
  update();
  return { root, update };
};
