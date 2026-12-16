/* Flow previews for Intake Surge, Thin Air, Frost Line, Jetfoil and Lunar Hopper.
   The assembly is an exploded drawing. Keep shaft work on a separate path
   from the working fluid. Tracer speed and channel width are illustrative. */
globalThis.AirFlow = ({ ctx: g, id, t, on, live, colors, flow, aspect = 1000 / 120 }) => {
  const { air, work, hot, mint, water } = colors,
    paper = "#ebfaff",
    ink = "#091825",
    wall = "#84a2b5",
    bolt = "#a7bdcb",
    tau = Math.PI * 2,
    round = Math.max(.6, Math.min(1.97, 1000 / (120 * aspect))),
    trace = live ? 1.2 : 1;
  let active = false, now = 0, travel = 0;
  function layer(k, draw) {
    active = on[k]; now = active ? t : 0;
    g.save();
    if (!active) g.globalAlpha *= .34;
    else if ((k > 0 && !on[k - 1]) || (k < 3 && !on[k + 1])) {
      // Round tracer caps must end at the coupling, even at an open joint.
      const start = on[k - 1] ? 0 : 250 * k;
      const end = on[k + 1] ? 1000 : 250 * (k + 1);
      const bounds = new Path2D();
      // Snap inward by one physical pixel to avoid leaking antialiasing
      // into the next bay on a fractional-width mobile canvas.
      const px = 1000 / g.canvas.width;
      const x0 = Math.ceil(start / px) * px;
      bounds.rect(x0, 0, Math.floor(end / px) * px - x0, 120);
      g.clip(bounds);
    }
    draw();
    g.restore();
  }
  function alpha(a, draw) {
    const prev = g.globalAlpha;
    g.globalAlpha *= a;
    draw();
    g.globalAlpha = prev;
  }
  function gradient(x0, y0, x1, y1, colors) {
    const grad = g.createLinearGradient(x0, y0, x1, y1);
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c));
    return grad;
  }
  const ramp = (a, b, ...cs) => gradient(a, 0, b, 0, cs);
  const steel = (top, bottom) => gradient(0, top, 0, bottom, ["#486178", "#d5e5ec", "#7891a2", "#41576a", "#96afbd"]);
  function paint(p, c, w = 0) {
    if (typeof p === "string") p = new Path2D(p);
    if (w) {
      g.lineWidth = w;
      g.strokeStyle = c;
      g.stroke(p);
    } else {
      g.fillStyle = c;
      g.fill(p);
    }
  }
  const line = (x, y, X, Y, c, w) => {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(X, Y);
    g.strokeStyle = c;
    g.lineWidth = w;
    g.stroke();
  };
  const box = (x, y, w, h, c, r = 0, border) => {
    const p = new Path2D();
    p.roundRect(x, y, w, h, r);
    paint(p, c);
    if (border) paint(p, border, 1.6);
    return p;
  };
  function dot(x, y, r, c, border) {
    const p = new Path2D();
    p.arc(x, y, r, 0, tau);
    paint(p, c);
    if (border) paint(p, border, 1.5);
    return p;
  }
  const pipe = (str, r, c, speed) => {
    g.save();
    g.lineCap = "butt";
    const p = new Path2D(str);
    paint(p, wall, 2 * r + 5);
    paint(p, ink, 2 * r);
    if (active) flow(str, c, 1.52 * r, trace * speed);
    g.restore();
  };
  function flange(x, y, radius, color) {
    for (const sign of [-1, 1]) {
      const Y = y + sign * (radius + 5);
      box(x - 5, Y - 6, 10, 12, steel(Y - 7, Y + 6), 1.5, ink);
      dot(x, Y, 1.8, active ? color : ink);
    }
  }
  // Sample a duct wall and advect tracers in time coordinates. The quadratic
  // x(time) is monotonic, so pulses bunch up where the stream slows down.
  function channel(x0, x1, shape, color, v0 = 100, v1 = v0, open = false) {
    const L = x1 - x0, duration = 2 * L / (v0 + v1);
    const departure = travel;
    travel += duration;
    function curve(fraction) {
      const p = new Path2D();
      for (let k = 0; k <= 22; k++) {
        const u = k / 22, [y, r] = shape(u);
        p.lineTo(x0 + L * u, y + fraction * r);
      }
      return p;
    }
    if (!open) {
      for (const side of [-1, 1]) {
        const wallPath = curve(side);
        paint(wallPath, ink, 10);
        paint(wallPath, wall, 7);
        paint(wallPath, "#d5e3e9", 2);
      }
    }
    if (!active) return;
    const wash = new Path2D();
    for (const side of [-1, 1]) for (let k = 0; k <= 22; k++) {
      const u = side === -1 ? k / 22 : 1 - k / 22, [y, r] = shape(u);
      wash.lineTo(x0 + L * u, y + side * r);
    }
    alpha(open ? .085 : live ? .19 : .135, () => paint(wash, color));
    const freq = .415;
    const distance = (u) => u * (2 * v0 + (v1 - v0) * u) / (v0 + v1);
    for (let i = -1; i <= 1; i++) {
      const offset = i * .57;
      alpha(i ? .38 : .55, () => paint(curve(offset), color, i ? 1.65 : 2.2));
      const phase = (now * trace + (i + 1) * .149 - departure) % freq;
      for (let age = phase < 0 ? phase + freq : phase; age < duration + .121; age += freq) {
        const end = Math.min(1, age / duration), start = Math.max(0, (age - .121) / duration);
        if (start >= end) continue;
        const p = new Path2D();
        for (let k = 0; k <= 4; k++) {
          const u = distance(start + (end - start) * k / 4);
          const [y, r] = shape(u);
          p.lineTo(x0 + L * u, y + offset * r);
        }
        alpha(.23, () => paint(p, color, 7));
        paint(p, color, i ? 3.1 : 4);
        const u = distance(end), [y, r] = shape(u);
        if (end < 1) dot(x0 + L * u, y + offset * r, i ? 1.4 : 1.8, paper);
      }
    }
  }
  const smooth = (v) => (v = Math.min(1, Math.max(0, v)), v * v * (3 - 2 * v));
  const fixed = (r, y = 60) => () => [y, r];

  function intake(c, v) {
    channel(0, 33, fixed(36), c, v * .8, v, true);
    const shape = (u) => [60, 36 - 21 * smooth(1.25 * u)];
    channel(33, 250, shape, c, v, v * 1.13);
    for (const sign of [-1, 1]) {
      const lip = 60 + sign * 36;
      box(28, lip - 7, 22, 14, steel(lip - 7, lip + 7), 6, ink);
      line(34, lip, 42, lip, active ? c : ink, 3.6);
      const vane = new Path2D();
      vane.moveTo(33, 60 + sign * 14);
      vane.bezierCurveTo(66, 60 + sign * 14, 94, 60 + sign * 9, 144, 60 + sign * 6);
      paint(vane, ink, 4.5);
      paint(vane, bolt, 2.5);
    }
    flange(186, 60, 15.8, c);
    flange(232, 60, 15, c);
  }
  function diffuser(start, c, v0, v1) {
    channel(start, start + 250, (u) => [60, 15 + 19 * smooth((u - .07) / .83)], c, v0, v1);
    flange(start + 18, 60, 15, air);
    flange(start + 233, 60, 34, mint);
  }
  // Work travels along the shaft, independently of the fluid circuit.
  function motor(x, y, height, width, x0) {
    const shaft = "M" + x + " " + y + "H" + x0;
    paint(shaft, steel(y - 6, y + 6), 11);
    if (live) flow("M" + x + " " + y + "L" + x0 + " " + y, work, 6, 120);
    const r = height / 2, top = y - r;
    box(x - 10, y - 14, 20, 28, steel(y - 16, y + 16), 4, ink);
    box(x + width - 8, y - .74 * r, 23, 1.48 * r, steel(top, y + r), 6, ink);
    box(x, top, width, height, steel(top, y + r), 10, ink);
    box(x + 12, top + 3, width - 24, height - 6, "#172c38", 3);
    const core = box(x + 19, y - .46 * r, width - 38, .92 * r, steel(y - .44 * r, y + .44 * r), 3);
    g.save();
    g.clip(core);
    for (let i = 0; i < 7; i++) {
      const d = y + r * (((i / 7 + now * (live ? .9 : .32)) % 1) - .5);
      line(x + 16, d, x + width - 16, d - 3, "#274355", 2);
    }
    g.restore();
    for (const sign of [-1, 1]) for (let i = 0; i < 9; i++) {
      const x1 = x + 21 + i * (width - 48) / 8;
      box(x1, y + sign * .68 * r - .11 * r, 6, .22 * r,
        active ? (i % 3 === 2 ? "#db834a" : work) : wall, 1.5);
    }
    flange(x + 5, y, r - 3, work);
    flange(x + width - 5, y, r - 3, work);
  }
  function compressor() {
    const heated = live ? hot : "#9be6d6";
    const c = ramp(544, 670, mint, live ? work : air, heated);
    channel(500, 688, (u) => [60, 34 - 17 * smooth(u)], c, 70, 70);
    // The hot discharge turns away before the drive coupling.
    pipe("M688 60 Q719 60 719 33 L719 4", 13.5, heated, 70);
    for (let i = 0; i < 5; i++) {
      const x = 543 + 27 * i, h = 32 - 4 * i;
      for (const s of [-1, 1]) {
        const y = 60 + s * h, lean = 7 + Math.sin(now * (live ? 15 : 4) + i * .8) * 4;
        line(x - lean, y, x, 60, ink, 10);
        line(x - lean, y, x, 60, steel(y, 60), 6.6);
      }
    }
    const hub = "M518 60 Q525 55 551 54 H675 L693 60 L675 66 H551 Q525 65 518 60Z";
    paint(hub, steel(53, 67));
    paint(hub, ink, 1.5);
    flange(511, 60, 34, mint);
    flange(674, 60, 17, heated);
  }
  function heater() {
    channel(250, 500, fixed(15), live ? ramp(300, 450, air, work) : air, 147);
    for (const s of [-1, 1]) {
      const y = 60 + s * 29, p = new Path2D();
      p.moveTo(298, y);
      for (let i = 0; i < 12; i++) p.lineTo(309 + 12 * i, y + (i % 2 ? 1 : -1) * 6);
      p.lineTo(452, y);
      if (live) alpha(.2 + .1 * Math.sin(now * 6), () => paint(p, hot, 13));
      paint(p, active ? live ? hot : work : bolt, 4);
      for (const x of [290, 460]) box(x - 7, y - 6, 15, 12, steel(y - 6, y + 6), 2, ink);
      if (live) {
        for (let i = 0; i < 4; i++) {
          const x = 318 + i * 38, phase = (now + .25 * i) % .73;
          alpha(Math.sin(phase / .73 * Math.PI), () => line(x, y - s * 5, x, y - s * (10 + phase * 15), work, 3.4));
        }
      }
    }
    flange(266, 60, 15, air);
    flange(485, 60, 15, work);
  }

  function probe(x, r, c, speed) {
    channel(x, x + 250, fixed(r), c, speed);
    flange(x + 17, 60, r, mint);
    flange(x + 229, 60, r, mint);
    g.save();
    g.translate(x + 120, 31);
    g.scale(round, 1);
    const tip = r === 14 ? 34 : 47;
    box(-4, 20, 8, tip - 20, steel(17, tip), 3, ink);
    dot(0, tip, 3.2, active ? work : wall);
    dot(0, 0, 27, steel(-25, 26), ink);
    dot(0, 0, 21, ink);
    for (let i = 0; i < 9; i++) {
      const angle = .8 * Math.PI + i * .171 * Math.PI;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      line(dx * 15, dy * 15, dx * 18.5, dy * 18.5, i > 6 && active ? hot : bolt, 1.8);
    }
    const a = active ? (live ? -.8 : -1.78) + Math.sin(now * 4) * .103 : -3.45;
    line(0, 0, Math.cos(a) * 13, Math.sin(a) * 13, active ? work : wall, 3);
    dot(0, 0, 3.8, bolt);
    g.restore();
  }
  function vessel(lag) {
    channel(187, 250, fixed(14), work, 77);
    box(19, 19, 179, 82, steel(19, 101), 39, ink);
    if (lag) {
      for (let i = 0; i < 9; i++) box(51 + 13 * i, 16, 10, 88, steel(16, 104), 4, ink);
    }
    const inner = box(31, 28, 157, 64, ink, 30, wall);
    if (active) {
      g.save(); g.clip(inner);
      paint(inner, gradient(30, 26, 30, 92, ["#a46f42", "#402b23", "#503327", "#91623b"]));
      for (let i = 0; i < 36; i++) {
        const u = (now * (.13 + (i % 4) * .01) + i * .618) % 1;
        const x = 30 + 160 * u;
        const y = 60 + (29 - 16 * smooth((u - .77) * 4)) * Math.sin(i * 6.47 + now * 3);
        alpha(.65 + i % 3 * .16, () => dot(x, y, 1.7 + i % 3 * .42, i % 3 === 1 ? hot : work));
      }
      g.restore();
    }
    flange(64, 60, 35, work);
    flange(155, 60, 35, work);
    flange(219, 60, 14, work);
  }
  function valve() {
    // Oscillate the metering aperture once the flow servo is attached.
    const open = id === 15 && live ? .35 + .24 * Math.sin(now * 3.4) : .52;
    channel(250, 500, (u) => [60, 14 - 9 * open * Math.exp(-((u - .5) ** 2) * 55)], work, 77, 82);
    flange(280, 60, 14, work);
    flange(470, 60, 14, work);
    g.save(); g.translate(375, 60); g.scale(round, 1);
    box(-5, -38, 10, 24, steel(-34, -11), 1.5, ink);
    box(-16, -26, 32, 8, wall, 1.5, ink);
    box(-29, -44, 58, 9, active ? work : bolt, 4, ink);
    box(-22 + open * 44, -42, 10, 4, active ? ink : paper, 1);
    for (const s of [-1, 1]) {
      g.save(); g.scale(1, s);
      const y = 15 - 9 * open;
      paint("M-24 18 L-23 24 H23 L24 18 L0 " + y + " Z", steel(7, 24));
      line(-13, 17, 0, y, active ? work : bolt, 3);
      line(0, y, 13, 17, active ? work : bolt, 3);
      g.restore();
    }
    g.restore();
  }
  function nozzle(start, end, liquid, coupled = true) {
    const color = liquid ? ramp(start, end, water, air) : ramp(start, end, work, mint, air);
    const topSpeed = liquid ? 250 : 310;
    const v0 = liquid ? 97 : 82;
    const throat = liquid ? 8 : 7;
    const r1 = liquid ? 8 : 19;
    const shape = (u) => {
      const inlet = liquid ? 11 : 14;
      const r = inlet + 6 * smooth(u * 6)
        - (inlet + 6 - throat) * smooth((u - .21) / .39)
        + (r1 - throat) * smooth((u - .6) / .4);
      return [60, r];
    };
    channel(start, end, shape, color, v0, topSpeed);
    flange(start + 20, 60, shape(20 / (end - start))[1], liquid ? water : work);
    flange(end - 6, 60, r1, air);
    if (!active) return;
    // Gas spreads in the vacuum. Water holds a much narrower stream.
    const plume = id === 15 && !coupled ? 750 : 1000;
    if (plume <= end) return;
    const basis = id === 15 ? .039 : liquid ? .013 : .035;
    const r2 = r1 + (plume - end) * basis;
    const fading = ramp(end, plume, "#acfcff", air, air + "25");
    channel(end + 1, plume, (u) => [60, r1 + (r2 - r1) * u], fading, topSpeed, topSpeed, true);
    for (const side of [1, -1]) {
      for (let i = 0; i < 5; i++) {
        const u = (now * trace * topSpeed / (plume - end) + (i + (side < 0 ? .55 : 0)) / 5) % 1;
        const x = end + (plume - end) * u, y = 60 + side * (.77 + Math.sin(2 * i + u * 4) * .18) * (r1 + (r2 - r1) * u);
        alpha(.84 * (1 - u), () => line(Math.max(end, x - 21), y, x, y, i % 2 ? paper : air, 2.65));
      }
    }
  }
  // A pump has an intake through the eye and a tangential outlet above the drive.
  function pump() {
    channel(250, 370, fixed(15), water, 105);
    // The line arches above the motor. Keep a visual break at an empty bay.
    pipe(on[2] ? "M375 18 L690 18 Q717 18 717 39 Q717 60 739 60 L750 60" : "M375 18 L500 18", 11, water, 97);
    flange(270, 60, 15, water);
    flange(486, 18, 9, water);
    g.save();
    g.translate(375, 60);
    g.scale(round, 1);
    dot(0, 0, 49, steel(-49, 49), ink);
    dot(0, 0, 40, "#0e263c", ink);
    for (let i = 0; i < 8; i++) {
      g.save(); g.rotate(tau * (i + .5) / 8);
      dot(0, 44.3, 2.8, "#374e61", ink);
      g.restore();
    }
    g.rotate(now * (live ? 4.4 : 1.58));
    for (let i = 0; i < 7; i++) {
      g.rotate(tau / 7);
      const blade = "M-3 -8 Q-18 -21 -18 -34 L-13 -36 Q-11 -20 2 -8Z";
      paint(blade, active ? "#adcfda" : wall);
      if (active) {
        const u = (now * 1.85 + i * .18) % 1;
        const x = -10 * u * u, y = -12 - 25 * u;
        paint("M0 -9 Q-2 -24 -9 -37", "#236eb0", 5);
        line(x + 3 * u, y + 7, x, y, air, 3.6);
        dot(x, y, 2.1, paper);
      }
    }
    dot(0, 0, 12, steel(-12, 12), ink);
    dot(0, 0, 7, active ? air : wall, ink);
    g.restore();
  }
  function gimbal(angle) {
    // Side-mounted actuator moves the bell. Exhaust remains between the supports.
    const eyeY = 97 + Math.sin(angle) * 199;
    const ax = 824, bx = 926;
    box(bx - 16, 89, 38, 22, steel(89, 111), 4, ink);
    const hingeX = on[2] ? 699 : 766;
    line(hingeX, eyeY, bx, 100, ink, 12);
    line(hingeX, eyeY, bx, 100, bolt, 7);
    line(ax, (eyeY + 100) / 2, bx, 100, ink, 20);
    line(ax, (eyeY + 100) / 2, bx, 100, steel(88, 109), 17);
    line(ax + 5, (eyeY + 100) / 2, ax + 55, 100, active ? work : wall, 3);
    if (on[2]) line(hingeX, eyeY, hingeX, eyeY - 19, wall, 7);
    dot(hingeX, eyeY, 8.5, steel(eyeY - 8, eyeY + 8), ink);
    dot(hingeX, eyeY, 4, active ? work : wall, ink);
    dot(bx, 100, 7, ink, wall);
    dot(bx, 100, 3, active ? work : wall);
  }

  g.save();
  g.lineJoin = "round";
  g.lineCap = "round";
  if (id === 10 || id === 11) {
    layer(0, () => intake(air, 150));
    if (id === 10) {
      layer(1, () => diffuser(250, ramp(262, 480, air, mint), 170, 70));
      layer(2, compressor);
      layer(3, () => motor(803, 60, 68, 150, live ? 684 : 754));
    } else {
      layer(1, heater);
      layer(2, () => diffuser(500, ramp(515, 720, live ? work : air, live ? hot : mint), 147, 73));
      layer(3, () => probe(750, 34, live ? hot : mint, 73));
    }
  }
  if (id === 12 || id === 15) {
    layer(0, () => vessel(id === 15));
    layer(1, valve);
    if (id === 12) {
      layer(2, () => probe(500, 14, work, 82));
      layer(3, () => nozzle(750, 924, false));
    } else {
      const angle = on[3] ? .024 * Math.sin(t * 1.65) : 0;
      layer(2, () => {
        g.translate(500, 60);
        g.rotate(active ? angle : 0);
        g.translate(-500, -60);
        nozzle(500, 723, false, on[3]);
      });
      layer(3, () => gimbal(angle));
    }
  }
  if (id === 14) {
    layer(0, () => intake(water, 97));
    if (!on[2]) alpha(.25, () => {
      const run = "M500 18 L690 18 Q717 18 717 39 Q717 60 739 60 L750 60";
      paint(run, wall, 27); paint(run, ink, 22);
    });
    layer(1, pump);
    layer(2, () => motor(548, 60, 39, 136, live ? 375 + 48 * round : 504));
    layer(3, () => nozzle(750, 886, true));
  }
  g.restore();
};

