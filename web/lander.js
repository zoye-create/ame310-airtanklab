/* Lunar Hopper · Final Q12 and a momentum-balance landing exercise.
   Steady nozzle states feed a two-axis variable-mass lunar point model.
   SI except enthalpy in kJ/kg and pressure in kPa. */
(() => {
  "use strict";
  const cp = 10 + (1200 * 1.186) / 345,
    g = 1.62,
    fuel = 6.6,
    dry = 303.4;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
    f = (n, d = 1) => n.toFixed(d);
  function settings(T, flow) {
    const speed = Math.sqrt(2000 * cp * (T - 183)),
      area = (6.289 * flow) / speed;
    const pressureForce = 120000 * area,
      thrust = flow * speed + pressureForce;
    return { speed, outSpeed: speed, area, flow, thrust, pressureForce, temperature: T, pressure: 120 };
  }
  function target(d, tol) {
    const ok = Math.abs(d) <= tol + 1e-10;
    return { ok, direction: ok ? 0 : d < 0 ? 1 : -1 };
  }
  const mission = {
    id: 15,
    name: "Lunar Hopper",
    device: "lander",
    source: "Final · Q12",
    page: "pp. 14–15",
    topic: "Nozzle energy and thrust",
    story:
      "A research hopper is drifting past the lunar outpost. Tune the gas exhaust, then steer onto the illuminated pad and brake before touchdown.",
    givens:
      "Exit 120 kPa, 183 K and 6.289 m³/kg. Use cᵥ = 10 and R = 4.1252 kJ/(kg·K). Steady adiabatic nozzle with negligible inlet speed, elevation change and shaft work. Vary inlet temperature and flow at the fixed exit state. In vacuum, exit pressure adds thrust. Lunar gravity is 1.62 m/s².",
    stages: [
      {
        title: "Recover exhaust velocity",
        goal: "Set the inlet temperature for an exhaust speed of 2140 ± 12 m/s.",
        input: "Inlet temperature",
        unit: "K",
        min: 240,
        max: 355,
        step: 1,
        start: 263,
        hold: 2,
        limit: 48,
        law: "V₂ = √[2000 cₚ (T₁ − T₂)]",
        target: "2140 ± 12 m/s",
        hint: "Find cₚ = cᵥ + R. Add V₂²/(2000cₚ) to the exit temperature of 183 K.",
        explain:
          "The enthalpy drop becomes kinetic energy. Multiply by 1000 to convert kJ to J. The speed is relative to the hopper.",
        solve(x) {
          const a = settings(x, 0.5);
          return {
            ...a,
            ...target(a.speed - 2140, 12),
            fill: (x - 240) / 115,
            value: a.speed,
            unit: "m/s",
            digits: 1,
            label: "Exhaust speed",
            sub: "√[2000 × " + f(cp, 4) + " × (" + x + " − 183)]",
            metrics: [
              ["Gas cₚ", f(cp, 3) + " kJ/(kg·K)"],
              ["Enthalpy drop", f(cp * (x - 183)) + " kJ/kg"],
            ],
          };
        },
      },
      {
        title: "Balance the descent",
        goal: "Meter gas for 1250 ± 15 N of full thrust in vacuum. Leave enough gas for steering.",
        input: "Gas flow",
        unit: "kg/s",
        min: 0.12,
        max: 0.85,
        step: 0.005,
        start: 0.2,
        hold: 2,
        limit: 55,
        law: "F = ṁV₂ + (P₂ − Pₐ)A₂",
        target: "1250 ± 15 N",
        hint: "Use A₂ = ṁv₂/V₂. With Pₐ = 0, divide the target force by V₂ + 120000v₂/V₂. Use Pa for pressure and m² for area.",
        explain:
          "This extension adds the momentum and pressure forces. The metering system varies effective outlet area. A slower exhaust needs more flow for the same force, draining the reserve faster.",
        solve(x, h) {
          const a = settings(h[0].temperature, x);
          return {
            ...a,
            ...target(a.thrust - 1250, 15),
            fill: (x - 0.12) / 0.73,
            value: a.thrust,
            unit: "N",
            digits: 1,
            label: "Full thrust",
            sub: f(x, 3) + " × " + f(a.speed) + " + 120000 × " + f(a.area, 7),
            metrics: [
              ["Exit area", f(a.area * 1e4, 2) + " cm²"],
              ["Full burn", f(fuel / x) + " s"],
            ],
          };
        },
      },
    ],
  };
  globalThis.ExamCases.push(mission);
  function start(history) {
    return { rig: history[1], x: -36, y: 131, vx: 0.55, vy: -2, fuel, t: 0, u: 0, side: 0, stop: null };
  }
  function guide(s) {
    const a = s.rig.thrust / (dry + s.fuel) - g;
    const need = Math.max(0, s.vy * s.vy - 2.42 ** 2) / (2 * Math.max(0.001, a));
    const brake = s.y <= need + Math.max(3, Math.abs(s.vy) * 1.26);
    const drift = s.x + (s.vx * Math.abs(s.vx)) / ((2 * 0.4 * s.rig.thrust) / (dry + s.fuel));
    const dir = drift < -2 ? 1 : drift > 2 ? -1 : 0;
    return { need, dir, brake, weak: a <= 0 || need > s.y + 0.8 };
  }
  function advance(s, k, dt) {
    if (s.stop) return;
    const m = dry + s.fuel,
      a = s.rig.thrust / m;
    // A sink-rate governor only reduces a held brake command. Pilot chooses ignition.
    let u = k.w ? clamp((g + (-2.42 - s.vy) * 5) / a) : 0;
    // Paired side jets track demanded lateral speed. Centering uses gas too.
    let side = clamp((((Number(!!k.d) - Number(!!k.a)) * 5.4 - s.vx) * 3) / a, -0.4, 0.4);
    const cost = s.rig.flow * (u + Math.abs(side)) * dt,
      frac = cost ? Math.min(1, s.fuel / cost) : 1;
    s.fuel = Math.max(0, s.fuel - cost * frac);
    s.u = u *= frac;
    s.side = side *= frac;
    const ax = side * a,
      ay = u * a - g;
    s.x += (s.vx + ax * dt * 0.5) * dt;
    s.vx += ax * dt;
    s.y += (s.vy + ay * dt * 0.5) * dt;
    s.vy += ay * dt;
    s.t += dt;
    if (s.y > 0 && s.t < 24 - 1e-8) return;
    const off = Math.abs(s.x) > 7.5,
      hard = Math.abs(s.vy) > 3,
      skid = Math.abs(s.vx) > 2;
    const win = s.y <= 0 && !off && !hard && !skid;
    const reason = win
      ? "Touchdown confirmed."
      : s.y > 0
        ? "Time expired. Coast longer before braking."
        : off
          ? "Missed the pad. Move toward the center as soon as the descent begins."
          : skid
            ? "Too much sideways speed. Release steering earlier."
            : s.fuel < 0.01
              ? "Gas exhausted. Save thrust until the brake cue and increase exhaust speed."
              : s.rig.thrust < 1100
                ? "Too little thrust to arrest the descent. Increase flow and check inlet heat."
                : "Hard landing. Hold W when the brake cue appears.";
    s.stop = {
        time:s.t, readings:{"Descent (m/s)":Math.abs(s.vy),"Drift (m/s)":Math.abs(s.vx),"Offset (m)":Math.abs(s.x)},
      win,
      reason:
        reason +
        " " +
        f(s.t) +
        " s · " +
        f(Math.abs(s.x)) +
        " m off center · " +
        f(Math.abs(s.vy)) +
        " m/s down · " +
        f(Math.abs(s.vx)) +
        " m/s sideways · " +
        f(s.fuel, 2) +
        " kg left.",
      score: win
        ? Math.round(
            clamp(
              1 -
                0.021 * Math.abs(s.x) -
                0.03 * Math.abs(s.vx) -
                0.06 * Math.max(0, -s.vy - 2.42) -
                0.03 * Math.max(0, 2 - s.fuel),
            ) * 1000,
          )
        : 0,
    };
  }
  if (typeof module !== "undefined" && module.exports)
    module.exports = { start, advance, guide, settings, mission };

  const aqua = "#84faea",
    amber = "#ffc172",
    white = "#f0f6fa";
  function drawKit(c) {
    const path = (a, k, style, lw = 1) => {
      c.beginPath();
      for (let j = 0; j < a.length; j += 2) c.lineTo(a[j], a[j + 1]);
      if (k) {
        c.closePath();
        c.fillStyle = k;
        c.fill();
      }
      if (style) {
        c.lineWidth = lw;
        c.strokeStyle = style;
        c.stroke();
      }
    };
    const text = (s, x, y, n, k = white, a = "center") => {
      c.fillStyle = k;
      c.font = "600 " + n + "px Helvetica,Arial,sans-serif";
      c.textAlign = a;
      c.fillText(s, x, y);
    };
    return { path, text };
  }
  globalThis.drawLander = (ctx, C, i, r, t) => {
    const { path, text } = drawKit(ctx);
    const field=ctx.canvas.closest?.(".op")?.querySelector("#command");
    const blank=field&&(!field.value||field.getAttribute("aria-invalid")==="true");
    ctx.save();
    LunarTheater.ship(ctx, 380, 196, 1.40, {load:.28+r.fill*.63,side:0,t,cut:true});
    const label = (s, n, x, y, a, b, col) => {
      const left = x < 380;
      path([x, y + 9, left ? 244 : 516, y + 9, a, b], null, col, 1.5);
      text(s, x, y, 18, col, left ? "left" : "right");
      text(n, x, y + 37, 22, white, left ? "left" : "right");
    };
    label("Gas reservoir", blank&&!i?"— K":f(r.temperature, 0) + " K", 40, 82, 357, 139, amber);
    if(i) label("Metering valve", blank?"— kg/s":f(r.flow, 3) + " kg/s", 720, 117, 390, 180, aqua);
    else label("Gas cₚ", f(cp, 3) + " kJ/(kg·K)", 720, 117, 390, 160, aqua);
    label("Exit velocity", blank&&!i?"— m/s":f(r.speed, 0) + " m/s", 40, 232, 359, 228, aqua);
    if(i) label("Vacuum thrust", blank?"— N":f(r.thrust, 0) + " N", 720, 254, 409, 246, amber);
    else label("Exit state", "183 K · 120 kPa", 720, 254, 409, 246, amber);
    ctx.restore();
  };

  globalThis.landerTrial = function (el, { history, onEnd, paused = () => false, quality }) {
    const root = document.createElement("div");
    root.className = "vf lunarMission";
    root.innerHTML = `<canvas aria-label="Lunar landing pad"></canvas>
      <div class="vfData"><small>Vertical thrust</small><b></b><span>F = ṁV₂ + P₂A₂</span><div class="vfBar"><i></i></div><em></em></div>
      <div class="vfData vfGoal"><small class="vfEvent" role="status">Descent ≤ 3 m/s</small><b></b><em></em><span></span></div>
      <div class="vfCue lmCue" role="status"><b></b><span></span></div>
      <div class="vfIntro lmIntro"><h2>Land on the lit pad</h2>Hold D to drift right. Release on cue. Coast until prompted, then hold W. Touch down in 24 s at ≤ 3 m/s down and ≤ 2 m/s sideways.<strong></strong><button type="button">Begin descent</button></div>
      <div class="vfDeck"><small>Pilot</small><button data-k="a">A ←</button><button data-k="d">D →</button><button data-k="w">W · Brake</button><output><span></span><b></b></output></div>`;
    el.append(root);
    const $ = (q) => root.querySelector(q),
      c = $("canvas").getContext("2d"),
      s = start(history),
      keys = {},
      ac = new AbortController();
    const sound = (k) => globalThis.Radio?.ping(k);
    const listen = (o, k, v) => o.addEventListener(k, v, { signal: ac.signal });
    const clear = () => {
      keys.a = keys.d = keys.w = false;
    };
    let frame,
      live = false,
      ended = false,
      bg = null,
      contact = -1,
      published = false,
      time = 0,
      prev = 0,
      alarm = -12,
      braking = false,
      locked = false,
      slow = false;
    const event = $(".vfEvent");
    $(".lmIntro strong").textContent = s.rig.thrust < 1040 ? "Low thrust. Braking may be insufficient." : "";
    const begin = () => {
      if (!live && !paused()) {
        live = true;
        $(".lmIntro").hidden = true;
        sound("ready");
      }
    };
    listen($(".lmIntro button"), "click", begin);
    for (const b of root.querySelectorAll("[data-k]")) {
      listen(b, "pointerdown", (ev) => {
        if (paused()) return;
        ev.preventDefault();
        b.setPointerCapture(ev.pointerId);
        begin();
        keys[b.dataset.k] = true;
      });
      for (const kind of ["lostpointercapture", "pointercancel", "pointerup"])
        listen(b, kind, () => (keys[b.dataset.k] = false));
    }
    const keyboard = (ev) => {
      if (ev.type === "keydown" && (paused() || ev.altKey || ev.metaKey || ev.ctrlKey)) return;
      const k =
        { arrowup: "w", arrowleft: "a", arrowright: "d" }[ev.key.toLowerCase()] || ev.key.toLowerCase();
      if (!["a", "d", "w"].includes(k)) return;
      ev.preventDefault();
      if (ev.type === "keydown") begin();
      keys[k] = ev.type === "keydown";
    };
    listen(window, "keydown", keyboard);
    listen(window, "keyup", keyboard);
    listen(window, "blur", clear);
    function cleanup() {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(frame);
      ac.abort();
      root.remove();
    }
    function tick(now) {
      if (ended) return;
      const dt = Math.min(0.1, Math.max(0, (now - (prev || now)) / 1000));
      prev = now;
      if (paused() || document.hidden) {
        clear();
        frame = requestAnimationFrame(tick);
        return;
      }
      time += dt;
      if (live && !s.stop) {
        for (let left = dt; left > 1e-9 && !s.stop; left -= 1 / 90) advance(s, keys, Math.min(1 / 90, left));
        if (s.stop) {
          contact = time;
          clear();
          ac.abort();
          for(const panel of root.querySelectorAll(".vfData,.vfDeck,.vfCue"))panel.style.display="none";
          const broken=s.y<=0&&(Math.abs(s.vy)>3||Math.abs(s.vx)>2);
          root.dataset.outcome=s.stop.win?"touchdown":broken?"breakup":s.y>0?"overtime":"missed";
          if(broken)sound("touch");
          else if(s.stop.win)sound("sync");
        }
      }
      const w = Math.max(root.clientWidth, 300),
        h = Math.max(root.clientHeight, 208);
      if (!bg || bg.width !== w || bg.height !== h) {
        const ratio = quality === "eco" || quality === "lite" ? 1 : Math.min(devicePixelRatio || 1, 2);
        c.canvas.width = w * ratio;
        c.canvas.height = h * ratio;
        c.setTransform(ratio, 0, 0, ratio, 0, 0);
        $(".lmCue").style.top = w < 535 ? "114px" : w <= 640 ? "6px" : "";
        $(".lmCue").style.maxWidth = w >= 535 && w <= 640 ? "calc(100% - 290px)" : "";
        bg = {width:w,height:h};
      }
      const q = guide(s);
      const age=contact<0?-1:time-contact;
      LunarTheater.draw(c,w,h,s,time,q,age,live);
      if(s.stop) {
        // The score is committed once. The kinematic state stays frozen while
        // the outpost, beacons, dust and impact fragments continue behind it.
        if(!published && age>=1.55) {
          published = true;
          onEnd(s.stop);
        }
        if(!ended) frame=requestAnimationFrame(tick);
        return;
      }
      const rate = s.rig.flow * s.u;
      braking ||= live && q.brake;
      const speed = -s.vy;
      if (live)
        globalThis.Radio?.vehicle?.("lander", Math.hypot(speed, s.vx), Math.min(1, s.u + Math.abs(s.side)));
      $(".vfData b").textContent = f(s.rig.thrust * s.u, 0) + " N";
      $(".vfBar i").style.width = (100 * s.fuel) / fuel + "%";
      $(".vfBar i").style.background = s.fuel < 1 ? amber : aqua;
      $(".vfData em").textContent = f(s.fuel, 2) + " kg left";
      $(".vfData em").classList.toggle("vfHot", s.fuel < 1);
      $(".vfGoal b").textContent = f(speed) + " m/s";
      $(".vfGoal b").style.color = speed <= 3 ? aqua : q.weak ? "#ff7660" : white;
      $(".vfGoal em").textContent = f(s.y) + " m high";
      $(".vfGoal span").textContent =
        Math.abs(s.vx) < 0.05
          ? "0.0 m/s sideways"
          : f(Math.abs(s.vx)) + " m/s " + (s.vx < 0 ? "left" : "right");
      $("output span").textContent =
        w < 640 ? "F = " : f(rate, 3) + " × " + f(s.rig.speed) + " + " + f(s.rig.pressureForce * s.u) + " = ";
      $("output b").textContent = f(s.rig.thrust * s.u, 0) + " N";
      // Predict the next brake cue from the current vertical state during coasting.
      // The descent governor and pilot inputs are untouched.
      const a = s.rig.thrust / (dry + s.fuel) - g;
      let countdown = "";
      if (live && !braking && !keys.w && a > 0) {
        let lo = 0,
          hi = 2.1;
        for (let i = 0; i < 8; i++) {
          const t = (lo + hi) / 2,
            v = speed + g * t;
          const clearance =
            s.y -
            speed * t -
            (g * t * t) / 2 -
            Math.max(0, v * v - 2.42 ** 2) / (2 * a) -
            Math.max(3, 1.26 * v);
          if (clearance > 0) lo = t;
          else hi = t;
        }
        if (hi <= 2) countdown = "Brake in " + (Math.ceil(hi * 10) / 10).toFixed(1) + " s";
      }
      const pad = Math.abs(s.x) <= 7.5 && Math.abs(s.vx) <= 2;
      const settled = pad && speed <= 3 && braking && live;
      if (settled && !slow) {
        sound("perfect");
        slow = true;
      } else if (pad && !locked && live && !q.weak) {
        sound("sync");
        locked = true;
      }
      const note = settled ? "Soft approach" : pad ? "Pad aligned" : "Descent ≤ 3 m/s";
      if (event.textContent !== note) event.textContent = note;
      if (pad) event.dataset.result = "pass";
      else delete event.dataset.result;
      let cue = !live
        ? f(s.rig.thrust, 0) + " N available"
        : s.fuel <= 0
          ? "Out of gas"
          : q.weak && speed > 3
            ? "W · Brake now"
            : braking
              ? keys.w
                ? "Hold W · steady descent"
                : "Hold W · brake"
              : keys.w
                ? "Release W · save gas"
                : countdown || "Coast · wait to brake";

      const soon = live && 24 - s.t < 3.5 && s.y > 7.5;
      const warning = live && ((braking && !keys.w) || q.weak || s.fuel < 0.65 || soon);
      if (live && braking && s.fuel < 0.65 && s.fuel > 0 && keys.w) cue = "Low gas · Hold W";
      if (warning && s.t - alarm > 4) {
        sound("warn");
        alarm = s.t;
      }
      $(".lmCue").hidden = !live;
      if ($(".lmCue b").textContent !== cue) $(".lmCue b").textContent = cue;
      $(".lmCue").classList.toggle("warning", warning);
      const sideCue =
        q.dir > 0
          ? "D → Move right"
          : q.dir < 0
            ? "A ← Move left"
            : pad && !keys.a && !keys.d
              ? "Centered"
              : "Release steering";
      if ($(".lmCue span").textContent !== sideCue) $(".lmCue span").textContent = sideCue;
      $(".lmCue span").dataset.detail = f(24 - s.t) + " s left";
      for (const b of root.querySelectorAll("[data-k]")) b.classList.toggle("active", !!keys[b.dataset.k]);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return cleanup;
  };
})();
