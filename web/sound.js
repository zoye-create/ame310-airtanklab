/* One procedural sound stage. Gains decay on pause and never create loops per run. */
globalThis.Radio = (() => {
  let ctx,
    master,
    channels = {},
    voices = {},
    landed = true,
    vehicleTime = -1,
    cueUntil = -1;
  const clamp = (x, max = 1) => Math.max(0, Math.min(max, +x || 0));
  const level = (o, k) => clamp(o[k] ?? (k === "alerts" ? 70 : 0), 100) / 100;
  function open(opt) {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return;
    }
    if (!window.AudioContext) return;
    try {
      ctx = new AudioContext();
    } catch {
      return;
    }
    master = ctx.createGain();
    master.gain.value = opt.muted ? 0 : 0.58;
    master.connect(ctx.destination);
    for (const name of ["engine", "air", "effects", "alerts", "music"]) {
      let g = (channels[name] = ctx.createGain());
      g.gain.value = level(opt, name);
      g.connect(master);
    }
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
      w = buf.getChannelData(0);
    for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    function voice(id, type, band, hz, Q = 1) {
      let src = type === "noise" ? ctx.createBufferSource() : ctx.createOscillator(),
        filter = ctx.createBiquadFilter(),
        gain = ctx.createGain();
      if (type === "noise") {
        src.buffer = buf;
        src.loop = true;
      } else src.type = type;
      filter.type = "bandpass";
      filter.Q.value = Q;
      filter.frequency.value = hz;
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(channels[band]);
      src.start();
      voices[id] = { src, filter, gain };
    }
    voice("roar", "noise", "engine", 180);
    voice("shaft", "noise", "engine", 78);

    voice("pump", "noise", "engine", 160);
    voice("fan", "noise", "air", 700);
    voice("vent", "noise", "effects", 3800);
    voice("speed", "noise", "air", 240);
    voice("weather", "noise", "air", 900);
    voice("tire", "noise", "air", 72);
    // The test stand and short trials have independent rendering clocks.
    voice("motor", "noise", "engine", 138, 1.65);
    voice("note", "triangle", "engine", 116, 0.9);
    voice("wake", "noise", "air", 390, 0.5);
    [73.42, 110, 164.81, 220, 277.18, 329.63].forEach((hz, i) => voice("pad" + i, "sine", "music", hz));
  }
  function mix(o) {
    if (!ctx) return;
    master.gain.setTargetAtTime(o.muted ? 0 : 0.58, ctx.currentTime, 0.028);
    for (const k in channels) channels[k].gain.setTargetAtTime(level(o, k), ctx.currentTime, 0.04);
  }
  // One set of reusable voices follows vehicle telemetry. Each update also
  // schedules its release, covering pauses, navigation and lost render loops.
  function vehicle(type, speed, load, inside = false) {
    if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime;
    if (t - vehicleTime < 0.035) return;
    vehicleTime = t;
    const power = clamp(load),
      v = clamp(speed / (type === "car" ? 54 : type === "boat" ? 14 : 175));
    const duck = (t < cueUntil ? 0.32 : 1) * (inside ? 0.47 : 1);
    function follow(id, amp, hz) {
      const b = voices[id],
        env = b.gain.gain;
      env.cancelScheduledValues(t);
      env.setTargetAtTime(duck * amp, t, 0.056);
      env.setTargetAtTime(0, t + 0.2, 0.055);
      b.filter.frequency.setTargetAtTime(hz, t, 0.1);
      b.src.frequency?.setTargetAtTime(hz, t, 0.075);
    }
    // Variable pitch and noise are cues for applied load, not acoustic measurements.
    if (type === "car") {
      const rev = (v * 3.35) % 1;
      follow("motor", 0.15 + 0.36 * power, 102 + 72 * power + 42 * rev);
      follow("note", 0.011 + 0.035 * power, 72 + 30 * power + 32 * rev);
      follow("wake", 0.14 * v, 270 + 245 * v);
    } else if (type === "jet") {
      follow("motor", 0.14 + 0.22 * power, 110 + 52 * power);
      follow("note", 0, 80);
      follow("wake", 0.17 * v, 295 + 145 * v);
    } else if (type === "boat") {
      follow("motor", 0.28 * power, 124 + 68 * power);
      follow("note", 0.012 * power, 96 + 22 * power);
      follow("wake", (0.13 + 0.09 * Math.sin(5.4 * t) ** 2) * v, 545 + 220 * v);
    } else {
      // Structure-borne feedback during the lunar burn. No atmospheric sound.
      follow("motor", 0.43 * power, 132);
      follow("note", 0, 80);
      follow("wake", 0, 350);
    }
  }
  // Keep the timing responses in the same D/A/E palette as the flight pad.
  const cueTimes = new Map();
  function ping(t = "click") {
    if (!ctx) return;
    const now = ctx.currentTime;
    const alert = ["miss", "warn", "fail"].includes(t);
    if (alert && channels.alerts.gain.value > 0.001) cueUntil = now + 0.45;
    function tone(hz, delay, length, level, type = "sine", from = hz) {
      const a = ctx.createOscillator(),
        g = ctx.createGain(),
        start = now + delay;
      a.type = type;
      a.frequency.setValueAtTime(from, start);
      if (from !== hz) a.frequency.exponentialRampToValueAtTime(hz, start + length * 0.32);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(level, start + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, start + length);
      g.gain.linearRampToValueAtTime(0, start + length + 0.005);
      a.connect(g).connect(alert ? channels.alerts : channels.effects);
      a.start(start);
      a.stop(start + length + 0.01);
    }
    if (["ready", "sync", "perfect", "miss", "stage"].includes(t)) {
      // Debounce repeated frame events. A stage chime leaves room for a simultaneous hit.
      if (now - (cueTimes.get(t) ?? -1) < (t === "stage" ? 0.45 : 0.1)) return;
      cueTimes.set(t, now);
      switch (t) {
        case "ready":
          tone(880, 0, 0.065, 0.055, "triangle");
          tone(1108.73, 0.054, 0.105, 0.048);
          break;
        case "sync":
        case "perfect":
          tone(587.33, 0, 0.16, 0.105, "triangle", 554.37);
          tone(880, 0.042, 0.22, 0.092);
          if (t === "perfect") {
            tone(1318.51, 0.093, 0.36, 0.078);
            tone(1760, 0.105, 0.24, 0.026);
          }
          break;
        case "miss":
          tone(220, 0, 0.24, 0.095, "triangle", 329.63);
          tone(146.83, 0.066, 0.2, 0.065);
          break;
        case "stage":
          tone(293.66, 0.15, 0.47, 0.075, "triangle");
          tone(440, 0.23, 0.43, 0.085);
          tone(554.37, 0.31, 0.4, 0.071);
          tone(659.25, 0.39, 0.58, 0.085);
          break;
      }
      return;
    }
    const notes = {
      click: [790],
      pass: [440, 659, 880],
      fail: [293, 196],
      toggle: [540, 880],
      warn: [659, 494],
      touch: [80],
    }[t] || [620];
    notes.forEach((hz, i) => {
      tone(
        hz,
        i * 0.115,
        t === "click" ? 0.055 : 0.23,
        t === "touch" ? 0.5 : 0.115,
        t === "touch" ? "triangle" : "sine",
      );
    });
  }
  function update(f, u, c, view, running, home) {
    if (!ctx) return;
    const t = ctx.currentTime,
      d = f.d,
      n = d.spool,
      inside = view === "cockpit",
      focus = ["engine", "exploded", "xray"].includes(view),
      v = running ? 1 : 0,
      a = v * (inside ? 0.26 : focus ? 0.96 : 0.86);
    function set(id, level, hz) {
      let b = voices[id];
      b.gain.gain.setTargetAtTime(level, t, 0.19);
      if (hz) {
        b.filter.frequency.setTargetAtTime(hz, t, 0.11);
        b.src.frequency?.setTargetAtTime(hz, t, 0.11);
      }
    }
    const jet = (u.engine ? 0.18 : 0) + n;
    set("roar", jet * a * 0.66, 105 + n * 130);
    set("shaft", jet * a * 0.25, 68 + n * 46);

    set("pump", v * (d.mi > 0 ? 0.12 : 0), 160 + d.kw * 25);
    set("fan", v * u.fan * 0.045, 490 + 300 * u.fan);
    set("vent", d.mo > 0 ? v * (u.vent ? 0.065 : 0.009) : 0, 1450);
    set("speed", v * Math.min(1, f.speed / 280) * (inside ? 0.13 : 0.31), 265 + f.speed * 0.7);
    set(
      "weather",
      home ? 0.05 : v * (c.weather === "rain" ? 0.22 : 0.022),
      c.weather === "rain" ? 2450 : 560,
    );
    set("tire", f.ground ? v * Math.min(1.3, f.speed / 60) : 0, 64 + f.speed * 0.9);
    if (f.ground && !landed && running) ping("touch");
    landed = f.ground;

    const music = home ? 1 : v || t - vehicleTime < 0.3 ? 0.16 : 0;
    for (let i = 0; i < 6; i++)
      set("pad" + i, (music * (0.06 + 0.052 * Math.sin(0.43 * t + i * 2.7))) / (i + 1));
  }
  return {
    open,
    mix,
    ping,
    update,
    vehicle,
    get available() {
      return !!ctx;
    },
    quiet: () => ctx?.suspend(),
  };
})();
