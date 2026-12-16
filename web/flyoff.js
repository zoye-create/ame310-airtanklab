/* Manual acceptance flights. Rig states come from aero.js. The power response,
   pilot assistance and 3 km gate geometry are arcade rules, not aircraft ratings. */
(() => {
  "use strict";
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(v, b));
  const soften = (a, b, rate, dt) => a + (b - a) * -Math.expm1(-rate * dt);
  const fromError = (error, free, range) => 1 / (1 + (Math.max(0, Math.abs(error) - free) / range) ** 2);
  const deadline = 24,
    gateRadius = 34;
  function transfer(id, h) {
    const a = h[0],
      b = h[1],
      c = h[2];
    if (id === 10) {
      // Only the part of the requested flow compatible with the motor's
      // heating capacity can be supplied at the design discharge state.
      const capacity = Math.max(0, (c.shaft - 40) / (1.004 * (650 - b.temperature)));
      const supply = Math.min(a.flow, capacity);
      const available =
        clamp(supply / 11.15) * fromError(c.temperature - 650, 2, 32) * fromError(b.value, 0.1, 8);
      const fault =
        Math.abs(b.value) > 8
          ? "Probe error · restore insulation"
          : c.temperature > 652
            ? "Too hot · lower motor power"
            : a.flow < 10.8
              ? "Low air · raise intake flow"
              : "Low boost · raise motor power";
      return {
        available,
        turn: 1,
        fault,
        name: "Compressed air",
        reading: supply.toFixed(2) + " kg/s · " + c.temperature.toFixed(0) + " K",
        law: "ṁcₚΔT = ηẆₑ − Q̇loss = " + (c.shaft - 40).toFixed(0) + " kW",
        advice: "Tune the inlet to 250 m/s and the probe to zero heat, then aim for 650 K discharge.",
      };
    }
    if (id === 11) {
      const protection = fromError(a.q - 5, 0.03, 0.85),
        probe = fromError(b.gap, 0.3, 9),
        available = protection * probe;
      const fault =
        protection < probe
          ? a.q < 5
            ? "Intake icing · raise heater"
            : "Overheat · lower heater"
          : "Probe error · match both temperatures";
      return {
        available,
        turn: 0.42 + 0.58 * available,
        fault,
        name: "Ram heater",
        reading: a.q.toFixed(2) + " kJ/kg · |ΔT| " + Math.abs(b.gap).toFixed(1) + " K",
        law: "q = Q̇ / ṁ = " + a.power.toFixed(1) + " / " + a.flow.toFixed(2) + " kJ/kg",
        advice: "Set the heater for 5 kJ/kg and bring the probe mismatch below 0.30 K to recover steering.",
      };
    }
    const thrust = c.flow * c.outSpeed;
    const available =
      clamp(thrust / 1070) *
      fromError(c.flow - 0.5, 0.005, 0.13) *
      fromError(b.temperature - 183, 0.5, 30) *
      fromError(a.value - 1.186, 0.002, 0.15);
    const fault =
      Math.abs(a.value - 1.186) > 0.05
        ? "Gas mismatch · check cₚ"
        : Math.abs(b.temperature - 183) > 12
          ? "Nozzle loss · retune exit speed"
          : c.flow > 0.505
            ? "Flow overload · narrow the port"
            : "Weak thrust · widen the port";
    return {
      available,
      turn: 1,
      fault,
      name: "Auxiliary thrust",
      reading: Math.round(thrust) + " N · " + c.flow.toFixed(3) + " kg/s",
      law: "F = ṁV₂ = " + c.flow.toFixed(3) + " × " + c.outSpeed.toFixed(0) + " N",
      advice: "Match the gas and exit temperature, then size the nozzle for 0.50 kg/s at about 2,140 m/s.",
    };
  }
  function flight(id, history, quality) {
    const rig = transfer(id, history);
    const c = {
      ...Thermo.base,
      startAlt: 720,
      startSpeed: 105,
      startX: 0,
      startZ: -1600,
      startHeading: 0,
      region: "coast",
      weather: "clear",
      hour: 10,
      paint: "mono",
    };
    const u = { ...Thermo.controls, ap: false, engine: true, throttle: 0.55 };
    const f = Flight.start(c, u, "air");
    f.pitch = 0;
    const paths = {
      10: [
        [0, 0],
        [68, 0],
        [22, 50],
        [-58, 22],
        [4, -26],
      ],
      11: [
        [0, 0],
        [-54, 35],
        [23, 58],
        [54, -7],
        [-18, -37],
      ],
      12: [
        [0, 0],
        [47, -32],
        [-18, -48],
        [-69, 6],
        [0, 49],
      ],
    };
    const gates = paths[id].map(([x, dy], i) => ({
      x,
      radius: gateRadius,
      alt: c.startAlt + dy,
      z: c.startZ - (i + 1) * 600,
    }));
    return {
      rig,
      id,
      c,
      u,
      f,
      quality: quality || "high",
      view: "chase",
      pod: true,
      gates,
      index: 0,
      hits: 0,
      vx: 0,
      caption: "",
      flash: 0,
      stop: null,
    };
  }
  function advance(s, dt, k) {
    if (s.stop) return "";
    const { f, rig, u, c, gates } = s;
    const side = +!!(k.d || k.arrowright) - !!(k.a || k.arrowleft),
      climb = +!!(k.w || k.arrowup) - !!(k.s || k.arrowdown);
    // Feed actual stick and control-surface deflections into both views.
    u.roll = side;
    u.pitch = climb;
    const desired = 100 + rig.available * (k.shift ? 63 : 36);
    u.throttle = 0.32 + (k.shift ? 0.68 : 0.31) * rig.available;
    f.speed = soften(f.speed, desired, 1.8, dt);
    s.vx = soften(s.vx, side * 60 * rig.turn, 5.8, dt);
    f.vs = soften(f.vs, climb * 44 * rig.turn, 5.8, dt);
    f.roll = soften(f.roll, side * 0.48 * rig.turn, 6, dt);
    f.pitch = soften(f.pitch, climb * 0.115 * rig.turn, 6, dt);
    const prev = f.z,
      px = f.x,
      py = f.alt;
    f.x = clamp(f.x + s.vx * dt, -195, 195);
    f.alt = clamp(f.alt + f.vs * dt, 585, 855);
    f.z -= f.speed * dt;
    f.distance = c.startZ - f.z;
    f.groundSpeed = f.speed;
    f.time += dt;
    f.d = Thermo.advance(f.sys, c, u, f.alt, f.speed, false, dt);
    f.fuel = f.sys.fuel;
    const target = gates[s.index];
    let ping = "";
    if (f.z <= target.z) {
      const fraction = (prev - target.z) / (prev - f.z);
      const margin = Math.hypot(
        px + fraction * (f.x - px) - target.x,
        py + fraction * (f.alt - py) - target.alt,
      );
      const hit = margin <= target.radius;
      if (hit) s.hits++;
      s.index++;
      s.flash = f.time + 1.25;
      const centered = margin < target.radius * 0.25;
      s.caption = !hit
        ? "Missed by " + Math.ceil(margin - target.radius) + " m"
        : centered
          ? "Dead center"
          : "Gate " + s.index + " clear";
      ping = hit ? (centered ? "perfect" : "sync") : "miss";
    }
    const done = s.index === gates.length;
    if (done || f.time >= deadline - 1e-7) {
      const win = done && s.hits >= 3;
      const outcome = s.hits + " of 5 gates in " + Math.min(deadline, f.time).toFixed(1) + " s. ";
      const report = rig.reading + " · " + Math.round(100 * rig.available) + "% boost available. ";
      s.stop = {
        time:Math.min(deadline,f.time), readings:{"Gates":s.hits,"Boost (%)":100*rig.available},
        win,
        reason:
          outcome +
          report +
          (win
            ? "Course complete."
            : !done
              ? rig.available < 0.5
                ? rig.advice
                : "Hold Shift longer to make the last gate."
              : "Let go when the sight enters the ring and the cue says Release."),
        score: Math.min(1000, s.hits * 170 + (done ? Math.round(clamp((24 - f.time) / 5) * 150) : 0)),
      };
    }
    return ping;
  }
  const css = `
.fo-flight{position:absolute;inset:0;isolation:isolate;overflow:hidden;background:#111b26;color:#fff;pointer-events:auto;font-family:var(--display);container-type:inline-size;user-select:none}
.fo-flight.fo-finished>:not(#stage){display:none!important}
.fo-flight #stage{position:absolute;inset:0!important;filter:none!important;pointer-events:none;z-index:0}
.fo-flight .fo-hud{position:absolute;inset:0;pointer-events:none;width:100%;height:100%;z-index:1}
.fo-flight .fo-panel{position:absolute;left:14px;top:14px;background:#091219e8;padding:12px 15px;min-width:195px;max-width:43%;z-index:2;font-size:13px;line-height:1.4}
.fo-flight .fo-stats{left:auto;right:14px;text-align:right;min-width:152px}
.fo-flight .fo-panel small,.fo-flight .fo-deck small{display:block;color:#b1c8d2;font:11px var(--mono);letter-spacing:.05em}
.fo-flight .fo-panel b{display:block;font:600 15px/1.6 var(--display)}
.fo-flight .fo-panel em{display:block;font:12px/1.6 var(--mono);font-style:normal;color:#8bf4de}
.fo-flight .fo-bar{height:4px;margin:6px 0;background:#44505c}
.fo-flight .fo-bar i{display:block;height:4px;background:#6febd0}
.fo-flight .fo-deck{position:absolute;inset:auto 0 0;display:flex;gap:6px;padding:9px 14px;align-items:center;background:#070e14f5;z-index:3}
.fo-flight button{border:1px solid #ffffff47;padding:9px 14px;background:#151e26;border-radius:2px;color:white;font:600 13px var(--display);touch-action:none;cursor:pointer;white-space:nowrap}
.fo-flight button:hover,.fo-flight button.active,.fo-flight button:active{background:#c6fbf2;color:#091216}
.fo-flight button[data-go]{background:#c6fbf2;color:#091216;margin-top:14px;min-width:155px}
.fo-flight .fo-ready{position:absolute;z-index:4;left:50%;top:52%;transform:translate(-50%,-50%);width:min(94%,440px);padding:19px 21px;background:#0a1119f5;text-align:center;border-top:3px solid #81e8ce;box-shadow:0 10px 65px #0005}
.fo-flight .fo-ready h2{font:600 24px var(--display);margin:0 0 10px;color:white}
.fo-flight .fo-ready p{font:14px/1.5 var(--display);color:#d5e5e9;margin:0}
.fo-flight .fo-ready strong{display:block;color:#ffbd88;font:600 13px/1.4 var(--display);margin-top:8px}
.fo-flight .fo-view{margin-left:auto}
.fo-flight .fo-alert{position:absolute;z-index:2;left:50%;transform:translateX(-50%);bottom:68px;padding:7px 11px;text-align:center;color:#190d05;background:#ffc483;font:600 14px var(--display);max-width:90%;width:max-content}
@container (max-width:740px){.fo-flight .fo-panel{top:6px;left:6px;min-width:0;padding:6px 8px;font-size:11px}.fo-flight .fo-panel small{font-size:10px}.fo-flight .fo-panel b,.fo-flight .fo-panel em{font-size:11px}.fo-flight .fo-stats{left:auto;right:6px}.fo-flight .fo-deck{padding:7px;gap:3px}.fo-flight button{padding:9px 7px;font-size:11px}.fo-flight .fo-deck small{display:none}.fo-flight .fo-ready{padding:12px}.fo-flight .fo-ready h2{font-size:18px}.fo-flight .fo-ready p{font-size:12px}}
`;
  function paint(hud, s) {
    const { f, index, gates } = s;
    const w = hud.clientWidth,
      h = hud.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 1.5);
    if (hud.width !== Math.round(w * ratio) || hud.height !== Math.round(h * ratio)) {
      hud.width = Math.round(w * ratio);
      hud.height = Math.round(h * ratio);
    }
    const g = hud.getContext("2d");
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    const target = gates[index];
    if (!target) return;
    const remaining = f.z - target.z;
    // Letting go now damps both sideways velocities exponentially. Predict the
    // crossing at the current forward speed instead of using a fixed screen dot.
    const drift = -Math.expm1((-5.8 * remaining) / f.speed) / 5.8;
    const projected = { x: f.x + s.vx * drift, alt: f.alt + f.vs * drift, z: target.z };
    const deltaX = target.x - projected.x,
      deltaY = target.alt - projected.alt;
    const error = Math.hypot(deltaX, deltaY);
    const aligned = error < target.radius * 0.69;
    const arrow = [
      Math.abs(deltaX) > 15 ? (deltaX > 0 ? "D →" : "← A") : "",
      Math.abs(deltaY) > 15 ? (deltaY > 0 ? "W ↑" : "S ↓") : "",
    ]
      .filter(Boolean)
      .join("  ");
    const cue = aligned ? (Math.hypot(s.vx, f.vs) > 4 ? "Release steering" : "On line") : arrow;
    s.cue = cue;
    s.aligned = error <= target.radius;
    const reticle = Optics.project(projected);
    // The predictor is a flight instrument. It vanishes as the jet reaches
    // the opening and the physical ring travels past the camera.
    if (!reticle || remaining <= 70) return;
    const [x, y] = reticle;
    g.globalAlpha = clamp((remaining - 70) / 35);
    g.beginPath();
    g.arc(x, y, 4, 0, 2 * Math.PI);
    g.moveTo(x - 12, y);
    g.lineTo(x - 4, y);
    g.moveTo(x + 4, y);
    g.lineTo(x + 12, y);
    g.moveTo(x, y - 8);
    g.lineTo(x, y - 4);
    g.strokeStyle = "#061521";
    g.lineWidth = 4;
    g.stroke();
    g.strokeStyle = aligned ? "#84ffe4" : "#ffcf77";
    g.lineWidth = 2;
    g.stroke();
    g.globalAlpha = 1;
  }
  function flyoff(el, { id, history, onEnd, quality, paused = () => false }) {
    const stage = document.querySelector("#stage"),
      oldParent = stage.parentNode,
      next = stage.nextSibling,
      hidden = stage.hidden;
    const root = document.createElement("div");
    const s = flight(id, history, quality),
      rig = s.rig,
      available = Math.round(100 * rig.available);
    const $ = (sel) => root.querySelector(sel);
    root.className = "fo-flight";
    root.innerHTML = `<style>${css}</style><canvas class="fo-hud"></canvas>
 <div class="fo-panel"><small>${rig.name.toUpperCase()}</small><b>${rig.reading}</b><div>${rig.law}</div><div class="fo-bar"><i style="width:${available}%;background:${available < 60 ? "#ffad70" : "#6febd0"}"></i></div><em class="fo-power"></em></div>
 <div class="fo-panel fo-stats"><small role="status" class="vfEvent">3 gates needed</small><b class="fo-score"></b><div class="vfGauge">${s.gates.map(() => "<i></i>").join("")}</div><em class="fo-time"></em><span class="fo-distance"></span><em class="fo-energy" title="Change in the aircraft’s forward kinetic energy per kg since launch. (V² − V₀²) / 2000 in kJ/kg."></em></div>
 <div class="vfCue" role="status" hidden></div><div class="fo-alert" role="alert" hidden></div>
 <div class="fo-ready"><h2>Clear 3 of 5 gates in 24 s</h2>
 <p>Fly 3 km. Aim the small sight through each ring with A and D. Use W to climb and S to dive. Let go on the release cue. Hold Shift to boost.</p>
 <strong>${available < 78 ? rig.fault + " · " + available + "% boost available" : ""}</strong>
 <button data-go>Start flight →</button></div>
 <div class="fo-deck"><small>STEER</small>${[
   ["a", "A ←"],
   ["d", "D →"],
   ["w", "W ↑"],
   ["s", "S ↓"],
   ["shift", "Shift · Boost"],
 ]
   .map(([k, label]) => '<button data-dir="' + k + '">' + label + "</button>")
   .join("")}
 <button class="fo-view">Cockpit · 2</button></div>`;
    el.append(root);
    root.prepend(stage);
    stage.hidden = false;
    const event = $(".vfEvent"),
      lamps = root.querySelectorAll(".vfGauge i"),
      direction = $(".vfCue");
    const overlay = stage.querySelector("#overlay");
    if (overlay) overlay.getContext("2d").clearRect(0, 0, overlay.width, overlay.height);
    const keys = {},
      touch = new Map(),
      events = new AbortController();
    let frame,
      started = false,
      closed = false,
      last = 0,
      warning = "",
      lastTone = -9;
    const listen = (dest, name, fn) =>
      dest.addEventListener(name, fn, { signal: events.signal, capture: true });
    const reset = () => {
      Object.keys(keys).forEach((k) => delete keys[k]);
      touch.clear();
    };
    const sound = (kind) => globalThis.Radio?.ping(kind);
    const start = () => {
      if (!started && !paused()) {
        started = true;
        $(".fo-ready").hidden = true;
        last = 0;
        sound("ready");
      }
    };
    const switchView = (v) => {
      s.view = v;
      $(".fo-view").textContent = s.view === "cockpit" ? "Chase · 1" : "Cockpit · 2";
      Optics.reset();
    };
    listen($("[data-go]"), "click", start);
    listen($(".fo-view"), "click", () => switchView(s.view === "cockpit" ? "chase" : "cockpit"));
    listen(window, "blur", reset);
    const keyboard = (e) => {
      const k = e.key.toLowerCase();
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        !["a", "d", "w", "s", "arrowleft", "arrowright", "arrowup", "arrowdown", "shift", "1", "2"].includes(
          k,
        )
      )
        return;
      if (paused() || closed) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type === "keyup") {
        delete keys[k];
        return;
      }
      if (e.repeat) return;
      if (k === "1" || k === "2") {
        switchView(k === "1" ? "chase" : "cockpit");
        return;
      }
      start();
      keys[k] = true;
    };
    listen(window, "keydown", keyboard);
    listen(window, "keyup", keyboard);
    for (const button of root.querySelectorAll("[data-dir]")) {
      listen(button, "pointerdown", (e) => {
        if (paused()) return;
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        touch.set(e.pointerId, button.dataset.dir);
        start();
      });
      for (const type of ["lostpointercapture", "pointerup", "pointercancel"])
        listen(button, type, (e) => touch.delete(e.pointerId));
    }
    const hideAlert = () => {
      $(".fo-alert").hidden = true;
      warning = "";
    };
    function flypast(dt) {
      const r=s.runout;
      r.elapsed+=dt;
      const f=r.f, u=r.u, t=r.elapsed;
      // Present a separate unscored flypast. No changes to the attempt
      // clock, score, thermal state or gates can occur after onEnd.
      f.time+=dt;
      f.speed=soften(f.speed,112+s.rig.available*24,.72,dt);
      f.z-=f.speed*dt;
      if(f.z < -7744) f.z+=6144;
      f.distance+=f.speed*dt;
      f.alt=soften(f.alt,742+26*Math.sin(.25*t),.36,dt);
      f.x=soften(f.x,74*Math.sin(.23*t),.55,dt);
      f.roll=soften(f.roll,.23*Math.sin(.23*t+.24),2.2,dt);
      f.pitch=soften(f.pitch,.018+.035*Math.cos(.25*t),2.2,dt);
      u.throttle=soften(u.throttle,.58,.9,dt);
      u.roll=0;
      u.pitch=0;
      Optics.draw(r,dt);
    }
    function tick(t) {
      if (closed) return;
      const dt = last ? Math.min(0.125, Math.max(0, (t - last) / 1000)) : 0;
      last = t;
      if (paused() || document.hidden) {
        reset();
        last = 0;
        frame = requestAnimationFrame(tick);
        return;
      }
      if(s.runout){
        flypast(dt);
        frame=requestAnimationFrame(tick);
        return;
      }
      const k = { ...keys };
      for (const key of touch.values()) k[key] = true;
      const f = s.f;
      if (started) {
        let remaining = Math.min(dt, deadline - f.time);
        while (remaining > 0 && !s.stop) {
          const step = Math.min(remaining, 1 / 60);
          const p = advance(s, step, k);
          if (p && !s.stop) {
            const miss = p === "miss",
              lamp = lamps[s.index - 1];
            lamp.className = miss ? "miss" : "pass";
            lamp.textContent = miss ? "×" : "✓";
            event.dataset.result = miss ? "miss" : "pass";
            event.textContent = s.caption;
            sound(p);
            if (miss) lastTone = f.time;
          }
          remaining -= step;
        }
        if (s.stop) {
          events.abort();
          reset();
          root.classList.add("fo-finished");
          s.runout={ ...s,view:"chase",f:{...f},u:{...s.u},elapsed:0 };
          s.runout.runout=true;
          flypast(0);
          frame=requestAnimationFrame(tick);
          onEnd(s.stop);
          return;
        }
      }
      if (started) globalThis.Radio?.vehicle?.("jet", f.speed, s.u.throttle, s.view === "cockpit");
      Optics.draw(s, started && dt ? dt : 0.2);
      paint($(".fo-hud"), s);
      if (event.dataset.result && f.time >= s.flash) {
        delete event.dataset.result;
        const need = 3 - s.hits;
        event.textContent =
          need < 1
            ? "Goal met"
            : s.index - s.hits > 2
              ? "Goal missed"
              : need + (need === 1 ? " gate needed" : " gates needed");
      }
      lamps[s.index].className = "next";
      direction.hidden = !started;
      if (s.cue && direction.textContent !== s.cue) direction.textContent = s.cue;
      direction.dataset.detail = Math.ceil(f.z - s.gates[s.index].z) + " m";
      direction.classList.toggle("warning", !s.aligned && f.z - s.gates[s.index].z < f.speed * 0.95);
      const left = deadline - f.time,
        distance = 3000 - f.distance;
      $(".fo-score").textContent = s.hits + " clear · Gate " + (s.index + 1) + "/5";
      $(".fo-time").textContent = left.toFixed(1) + " s  ·  " + Math.round(f.speed) + " m/s";
      $(".fo-distance").textContent = Math.round(distance) + " m to finish";
      // The displayed speed is the vehicle speed, distinct from the bench flow.
      const ke = (f.speed ** 2 - s.c.startSpeed ** 2) / 2000;
      const energy = $(".fo-energy");
      energy.textContent = "Δke = " + (ke > 0 ? "+" : "") + ke.toFixed(2) + " kJ/kg";
      energy.style.color = ke < 0 ? "#ffaf77" : "#82efda";
      $(".fo-power").textContent =
        available +
        "% boost " +
        (k.shift ? "on" : "ready") +
        " · " +
        Math.round(100 + rig.available * (k.shift ? 63 : 36)) +
        " m/s";
      for (const b of root.querySelectorAll("[data-dir]")) b.classList.toggle("active", !!k[b.dataset.dir]);
      if (started) {
        let message = "";
        if (!s.aligned && f.z - s.gates[s.index].z < f.speed * 0.95) message = "Outside ring · adjust now";
        else if (available < 78 && (f.time < 5 || Math.floor(f.time) % 6 < 2))
          message = rig.fault + (id === 11 ? " · steering limited" : " · boost limited");
        else if (distance / left > f.speed - 1 && f.time > 1.5)
          message = k.shift ? "Behind pace · keep boosting" : "Time tight · hold Shift";
        else if (s.index - s.hits > 2) message = "Three missed · fly to the finish";
        else if (s.index - s.hits === 2 && s.hits < 3) message = "Every remaining gate counts";
        if (message) {
          if (warning !== message && f.time - lastTone > 3.8) {
            sound("warn");
            lastTone = f.time;
          }
          warning = message;
          if ($(".fo-alert").textContent !== message) $(".fo-alert").textContent = message;
          $(".fo-alert").hidden = false;
        } else hideAlert();
      }
      frame = requestAnimationFrame(tick);
    }
    function cleanup() {
      if (closed) return;
      closed = true;
      events.abort();
      cancelAnimationFrame(frame);
      stage.hidden = hidden;
      oldParent.insertBefore(stage, next?.parentNode === oldParent ? next : null);
      Optics.reset();
      root.remove();
    }
    Optics.reset();
    frame = requestAnimationFrame(tick);
    return cleanup;
  }
  globalThis.flyoff = flyoff;
  if (typeof module !== "undefined" && module.exports) module.exports = { flight, advance };
})();
