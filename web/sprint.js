/* Midterm 1 Q15 power stroke. 1 MPa cm³ = 1 J.
   Gameplay additions: a rolling start, 12 identical cylinders, constant 
   transmission factor and a lumped cooling reserve. */
globalThis.Sprint = (() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function motor({ pressure, volume, rate }) {
    const p2 = pressure * (volume / 1200) ** 1.5,
      work = (pressure * volume - p2 * 1200) / 0.5,
      power = (work * rate) / 1000;
    return { pressure, volume, rate, work, power, p2, wheels: power * 12 * 0.82 };
  }
  const spec = motor({ pressure: 3, volume: 50, rate: 20 });
  const mass = 510,
    limit = 700;
  function state(set) {
    return {
      d: 0,
      x: 0,
      speed: 20,
      steer: 0,
      brake: false,
      failed: false,
      rivalD: 0,
      rivalX: 5,
      time: 0,
      obstacles: [
        { d: 157, x: 0 },
        { d: 306, x: -5 },
        { d: 483, x: 0 },
        { d: 615, x: -5 },
      ],
      heat: 0.18,
      intro: 0,
      crashTime: 0,
      drive: 0,
      rivalSpeed: 20,
      engine: motor(set),
      win: false,
      over: false,
      reason: "",
      vx: 0,
      warn: "",
    };
  }
  function accelerate(v, p) {
    return ((p * 1000) / Math.max(8, v) - 0.33 * v * v - 62) / mass;
  }
  function step(s, k, dt) {
    if (s.over) {
      s.crashTime += dt;
      return;
    }
    const a = s.engine,
      load = k.brake ? 0 : k.gas ? 1 : 0.08;
    s.steer += (Number(k.right || false) - Number(k.left || false) - s.steer) * Math.min(1, dt * 10);
    s.brake = !!k.brake;
    s.vx += (s.steer * 10 - s.vx) * Math.min(1, dt * 9);
    s.x += dt * s.vx;
    const old = s.d;
    s.time += dt;
    s.drive = a.wheels * load;
    s.speed = clamp(s.speed + dt * (accelerate(s.speed, s.drive) - (s.brake ? 10 : 0)), 0, 90);
    s.rivalSpeed += dt * accelerate(s.rivalSpeed, 40);
    s.d += dt * s.speed;
    s.rivalD += dt * s.rivalSpeed;
    // An effective heat budget, not a material failure temperature or fuel model.
    const lost = a.power * 12 * (1 - 0.82) * load;
    s.cooling = Math.min(8.6, lost + (s.heat * 105) / Math.max(dt, 1e-9));
    s.heat = clamp(s.heat + (dt * (lost - s.cooling)) / 105, 0, 1);
    let obstacle = s.obstacles.find((o) => o.d > s.d - 2.4 && o.d < s.d + 100 && Math.abs(s.x - o.x) < 2.65);
    s.warn =
      s.heat > 0.76
        ? "Overheating · lift off W to cool"
        : obstacle
          ? "Barrier ahead · " + (obstacle.x === 0 ? "move left" : "return to center")
          : s.x > 2.3
            ? "Rival lane · steer left"
            : s.x < -5.8
              ? "Wall · steer right"
              : "";
    function end(reason, failed = false, win = false) {
      s.over = true;
      s.failed = failed;
      if (failed) s.incident = s.heat >= 1 ? "heat" : Math.abs(s.x)>6.55 ? "wall" :
        Math.abs(s.d - s.rivalD) < 4.3 && s.x > 3.05 ? "rival" : "barrier";
      s.reason = reason;
      s.win = win;
      s.score = win ? clamp(Math.round(1000 - (s.time - 16) * 28 - 100 * s.heat), 100, 1000) : 0;
    }
    const impact = s.obstacles.findIndex(
      (o) => old < o.d + 2.4 && s.d > o.d - 2.4 && Math.abs(s.x - o.x) < 2.43,
    );
    if (s.heat >= 1)
      end(
        "Engine seized. Heat built up faster than the cooler could reject it. Reduce pressure or stroke rate, or lift off when the warning appears.",
        true,
      );
    else if (s.x > 6.55 || s.x < -6.55)
      end("You hit the wall. Steer between the center and left lanes with short taps.", true);
    else if (Math.abs(s.d - s.rivalD) < 4.3 && s.x > 3.05)
      end("Contact with the rival. Leave the right lane clear.", true);
    else if (impact >= 0) {
      end(
        "You clipped barrier " +
          (impact + 1) +
          ". " +
          (s.obstacles[impact].x === 0
            ? "Tap A earlier to move into the left lane."
            : "Tap D earlier to return to the center lane."),
        true,
      );
    } else if (s.d >= limit && s.d > s.rivalD)
      end(
        "You beat the rival by " +
          (s.d - s.rivalD).toFixed(1) +
          " m. Your engine stayed inside the thermal limit.",
        false,
        true,
      );
    else if (s.rivalD >= limit)
      end(
        "The rival finished first. " +
          (a.wheels <= 40
            ? "Your peak wheel power was below the rival’s 40 kW. Increase work per stroke or strokes per second."
            : "Brake less and stay on the power between barriers."),
      );
  }
  function moveHeatRisk(s, k) {
    if (s.heat > 0.76) return k.gas ? "Release W · Overheating" : "Cooling · Coast";
    if (!k.gas && !k.brake && s.time > 0.35 && s.heat < 0.53) return "Hold W · Accelerate";
    return "";
  }
  function mount(el, options) {
    let s = state(options.set);
    const trace = TimeSlip.track(),
      down = {},
      scene = createChase(el, options.quality),
      hud = document.createElement("div");
    hud.className = "vf sr";
    hud.innerHTML = `<div class="vfData">
 <button class="srGlass" type="button" aria-expanded="false" aria-controls="srCut" title="Toggle live cylinder view (X)">Wheel power <kbd>X</kbd><i aria-hidden="true"></i></button><b id="wheel"></b><span class="wheelEq"></span>
 <div id="srCut" hidden><div class="boreScope"><canvas width="326" height="390" role="img" aria-label="Slow-motion cylinder at the installed peak pressure and clearance"></canvas>
 <div><strong>Power stroke</strong><em></em><span></span><span></span></div></div><div class="shaftTrace"></div></div>
 <div class="vfBar"><i></i></div><em id="heat"></em></div>
 <div class="vfData vfGoal"><small class="vfEvent" role="status">To finish</small><b id="dist"></b><div class="vfProgress"><i></i><u></u></div><em class="srTiming"></em><span class="srGap"></span></div>
 <div class="vfCue" role="status"></div>
 <div class="vfIntro srReady"><h2>Beat the orange car</h2><span class="srInstructions">Hold W through the countdown. Pass the first barrier with a short tap of A, then D to return to center. Repeat for the next pair. Lift off to cool.</span><strong></strong><button data-start>Launch at full power</button></div>
 <div class="srTree" hidden><div class="srLamps" aria-hidden="true"><i></i><i></i><i></i></div>
 <div class="srBeat"><i></i><b role="status" aria-live="assertive"></b><i></i></div></div>
 <div class="vfDeck"><small>Drive</small><button data-k="left">A ←</button><button data-k="right">D →</button><button data-k="brake">S · Brake</button><button data-k="gas">W · Gas</button><output><strong></strong> km/h &nbsp; <span></span><b></b></output></div>`;
    el.append(hud);
    const ghost=globalThis.RaceGhost?.start(hud);
    const $ = (q) => hud.querySelector(q),
      keyMap = {
        a: "left",
        d: "right",
        s: "brake",
        w: "gas",
        arrowup: "gas",
        arrowdown: "brake",
        arrowleft: "left",
        arrowright: "right",
      };
    // Sample the same single-cylinder animation as the bench at 1/48 speed.
    // The HUD distinguishes the work of one loaded stroke from actual wheel
    // power after partial throttle and the fixed transmission efficiency.
    const scope=$("#srCut"), latch=$(".srGlass");
    const glass=scope.querySelector("canvas").getContext("2d");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let lastScope=-Infinity;
    latch.onclick=()=>{
      if(options.paused())return;
      scope.hidden=!scope.hidden;
      latch.setAttribute("aria-expanded",String(!scope.hidden));
      lastScope=-Infinity;
    };
    function scopeUpdate(load){
      const clock=s.gridTime+s.time;
      if(scope.hidden || clock-lastScope<1/30)return;
      lastScope=clock;
      const seconds=reduced.matches?0:clock;
      glass.clearRect(0,0,326,390);
      drawMotor(glass,motor,seconds,reduced.matches ? .23 : null);
      const v=drawMotor.readout(glass);
      const a=scope.querySelector(".boreScope div");
      a.children[0].textContent=v.expanding?"Expansion":"Return";
      a.children[1].textContent=Math.round(v.volume)+" cm³";
      a.children[2].textContent=v.expanding?v.pressure.toFixed(3)+" MPa":"Reset";
      a.children[3].textContent=v.area.toFixed(1)+" J";
      scope.querySelector(".shaftTrace").textContent="12 × "+motor.rate+" /s × "+motor.work.toFixed(1)+" J × "+Math.round(load*100)+"% load";
    }
    let active = false, cruise = false, disposed = false, reported = false;
    const tree = $(".srTree"), numeral = tree.querySelector("b");
    // An unscored pace run places both cars at 20 m/s at the timing line.
    // Steering, thermal storage and ghost recording begin together on green.
    let staging = 0;
    s.grid = true;
    s.paceSpeed = 0;
    s.gridTime = 0;
    function light(count) {
      if (tree.dataset.count === count) return;
      tree.hidden = false;
      tree.dataset.count = count;
      numeral.textContent = count === "go" ? "GO" : count;
      globalThis.Radio?.ping?.(count === "go" ? "perfect" : "click");
    }
    function stage(dt) {
      if (!active) return 0;
      if (staging >= 3) return dt;
      const passed = staging+dt;
      staging = passed > 3-1e-8 ? 3 : passed;
      s.gridTime = staging;
      s.paceSpeed = 10*Math.max(0,staging-1);
      s.grid = staging<3;
      light(s.grid ? String(3-Math.floor(staging+1e-8)) : "go");
      const phase = staging%1;
      if(!reduced.matches) {
        const pulse = s.grid ? Math.exp(-phase*7) : 1;
        tree.style.setProperty("--kick",String(pulse));
      }
      if (s.grid) {
        const pedal=down.gas&&!down.brake;
        globalThis.Radio?.vehicle?.("car",s.paceSpeed,pedal ? .12+.13*staging : .04);
      }
      return s.grid ? 0 : Math.max(0,passed-3);
    }
    const motor = s.engine,
      gross = motor.power * 12;
    const warmup = gross * 0.18 - 8.6;
    $(".srReady strong").textContent =
      motor.wheels <= 40
        ? "Below 40 kW. The rival has more power."
        : warmup > 0 && 86.1 / warmup < 19
          ? "Full throttle may overheat the engine."
          : "";
    const buttons = [...hud.querySelectorAll("[data-k]")];
    const hint = $(".vfCue");
    const tapLaunch = $("[data-start]");
    // The launch button latches the throttle until the driver takes over.
    tapLaunch.onclick = () => {
      if (options.paused()) return;
      act("gas", true);
      cruise = true;
    };

    function act(key, on) {
      if (s.failed || disposed) return;
      if (options.paused() && on) return;
      if (cruise && on && (key === "gas" || key === "brake")) {
        cruise = false;
        down.gas = false;
      }
      down[key] = on;
      if (on && key === "gas" && !active) {
        active = true;
        $(".srReady").hidden = true;
        light("3");
      }
    }
    function key(e) {
      if (e.type === "keydown" && (e.ctrlKey || e.altKey || e.metaKey)) return;
      if(e.type==="keydown"&&!e.repeat&&e.key.toLowerCase()==="x"&&!options.paused()&&!s.failed) {
        e.preventDefault();
        latch.click();return;
      }
      if(e.target.matches?.("input:not([type=checkbox]),select,textarea") && e.key.startsWith("Arrow") && e.type==="keydown")return;
      const k = keyMap[e.key.toLowerCase()];
      if (k) {
        e.preventDefault();
        act(k, e.type === "keydown");
      }
    }
    for (const k of ["keydown", "keyup"]) window.addEventListener(k, key);
    const release = () => {
      cruise = false;
      Object.keys(down).forEach((k) => act(k, false));
    };
    window.addEventListener("blur", release);
    buttons.forEach((b) => {
      const k = b.dataset.k || "gas";
      b.onpointerdown = (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        act(k, true);
      };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => act(k, false);
    });
    let frame,
      last = 0,
      prev = "",
      nextAlarm = 0,
      cleared = 0,
      until = 0,
      edgeGap = Infinity;
    const event = $(".vfEvent");
    function outcome(){
      return {
        win:s.win, score:s.score, reason:s.reason,
        time:s.time, heat:s.heat, gap:s.d-s.rivalD,
        detail:Math.round(s.d)+" m · "+s.time.toFixed(2)+" s · peak "+
          s.engine.wheels.toFixed(1)+" kW"+(ghost?.caption?" · "+ghost.caption:""),
        rows:trace.rows
      };
    }
    function rollOn(){
      const out = outcome();
      s=Runout.begin(s);
      s.timeAtLine=out.time;
      // Full-power launch assistance hands off to cruise. Physical pedal input stays live.
      if(cruise){cruise=false;down.gas=false}
      hud.classList.add("srAfter");
      $(".vfGoal").hidden=true;
      options.onFinish(out,hud,s);
    }
    function driveOn(){
      const district=globalThis.driveDistrict?.(s.d)||"Night Shift";
      const text = s.afterTime < 2.65 ? (s.win?"1st place · "+s.timeAtLine.toFixed(2)+" s":"Rival finished first") :
        s.limited?"Heat limiter active":s.assist?"Lane assist":district;
      hint.hidden=false;
      hint.classList.toggle("warning",s.limited&&s.afterTime>=2.65);
      hint.classList.toggle("srWin",s.win&&s.afterTime<2.65);
      if(hint.textContent!==text) hint.textContent=text;
      const mode = s.limited?"Limiting power":s.brake?"Braking":down.gas?"Full throttle":"Cruise";
      const status=mode+" · "+Math.floor(s.d)+" m";
      if($(".srOdo").textContent!==status)$(".srOdo").textContent=status;
      
    }
    function loop(t) {
      const dt = Math.max(0, Math.min(0.12, (t - (last || t)) / 1000));
      last = t;
      if (options.paused() || document.hidden) {
        release();
        last = 0;
      } else {
        s.intro = reduced.matches ? 1 : Math.min(1, s.intro + dt / 1.45);
        const driveDt=stage(dt);
        if (s.failed) s.crashTime+=driveDt;
        else if (driveDt>1e-9 && s.intro === 1) {
          const n = Math.ceil(driveDt * 100-1e-8);
          for (let i = 0; i < n; i++) {
            if(s.after){
              Runout.step(s,down,driveDt/n,accelerate);
              continue;
            }
            if (s.over) {
              if(s.failed) s.crashTime+=driveDt*(n-i)/n;
              break;
            }
            step(s, down, driveDt / n);
            trace.sample(s);
            const o = s.obstacles[cleared];
            if (o && Math.abs(s.d - o.d) < 2.4) edgeGap = Math.min(edgeGap, Math.abs(s.x - o.x) - 2.43);
          }
        }
        if(!s.after && !s.failed){
          ghost?.update(s);
          if(s.over) rollOn();
        }
        if (!s.grid && !tree.hidden && s.time>.69) tree.hidden = true;
        const moving = !s.grid && s.time>0;
        if (s.failed) {
          if (prev !== "end") {
            globalThis.Radio?.ping?.("fail");
            hud.classList.add("srDamaged");
            tree.hidden=true;
            prev="end";
          }
          const wreck = Runout.wreck(s);
          scene.draw(wreck,dt);
          if (!reported && s.crashTime > 1.55) {
            reported = true;
            hud.hidden = true;
            options.onEnd(outcome());
          }
          if (!reported) {
            hint.hidden = false;
            hint.classList.add("warning");
            hint.textContent = s.incident==="heat" ? "Engine seized" : s.incident==="wall" ?
              "Wall impact" : s.incident==="rival" ? "Rival contact" : "Barrier strike";
            $("output strong").textContent=Math.round(wreck.speed*3.6);
            $("#dist").textContent=Math.max(0,Math.ceil(limit-s.d))+" m";
            $("#wheel").textContent="0.0 kW";
            $(".wheelEq").textContent="Drive cut";
            $("#heat").textContent="Heat "+Math.round(s.heat*100)+"%";
            $(".vfBar i").style.width=s.heat*100+"%";
            $("output span").textContent="";
            $("output b").textContent="Out";
            scope.hidden=true;
          }
          if (!disposed) frame=requestAnimationFrame(loop);
          return;
        }
        scene.draw(s, dt);
        const drive = moving ? s.drive : motor.wheels;
        const load = motor.wheels ? drive / motor.wheels : 0;
        const lost = gross * load * 0.18;
        const cooling = s.cooling ?? 8.6;
        const heatRate = Math.round(10 * (lost - cooling)) / 10;

        const overheat = s.heat > 0.76,
          ahead = s.d >= s.rivalD;
        if (moving && (!s.over || s.after)) globalThis.Radio?.vehicle?.("car", s.speed, s.drive / 80, s.after && s.view===2);
        scopeUpdate(load);
        $("#wheel").textContent = drive.toFixed(1) + " kW";
        $(".wheelEq").textContent = (gross * load).toFixed(1) + " kW × 0.82";
        // Heat reserve divided by current net heat input gives time left at this throttle.
        const heatTime = heatRate > 0 ? ((1 - s.heat) * 105) / (lost - cooling) : Infinity;
        $("#heat").textContent =
          "Heat " +
          Math.round(s.heat * 100) +
          "%" +
          (s.over && !s.after
            ? ""
            : !s.after && heatTime <= 6
              ? " · " + heatTime.toFixed(1) + " s to limit"
              : heatRate < 0
                ? " · cooling"
                : "");
        $("#heat").classList.toggle("vfHot", overheat);
        $(".vfBar i").style.width = s.heat * 100 + "%";
        $(".vfBar i").style.background = overheat ? "#ff9564" : "#7cf1dc";
        $("output strong").textContent = Math.round(3.6 * (s.grid ? s.paceSpeed : s.speed));
        $("output span").textContent =
          el.clientWidth < 705 ? "" : (s.grid ? "Full power   " : "Heat rate   ") + lost.toFixed(1) + " − " + cooling.toFixed(1) + " = ";
        $("output b").textContent = (heatRate > 0 ? "+" : "") + heatRate.toFixed(1) + " kW";
        $("output b").classList.toggle("vfHot", heatRate > 0);
        for (const b of buttons) b.classList.toggle("active", !!down[b.dataset.k]);
        $('[data-k="gas"]').textContent = cruise ? "W · Take over" : "W · Gas";
        if(s.after){
          driveOn();
          frame=requestAnimationFrame(loop);
          return;
        }
        $("#dist").textContent = Math.max(0, Math.ceil(limit - s.d)) + " m";
        $(".srTiming").textContent = s.time.toFixed(1) + " s";
        ghost?.display(s);
        $(".srGap").textContent =
          Math.abs(s.d - s.rivalD) < 0.05
            ? "Side by side"
            : Math.abs(s.d - s.rivalD).toFixed(1) + (ahead ? " m ahead" : " m behind");
        $(".srGap").classList.toggle("vfHot", !ahead);
        $(".vfProgress i").style.left = Math.min(100, s.d / 7) + "%";
        $(".vfProgress u").style.left = Math.min(100, s.rivalD / 7) + "%";
        // Record the narrowest clearance over the barrier, independent of display refresh.
        const barrier = s.obstacles[cleared];
        if (barrier && moving && !s.over && s.d > barrier.d + 2.4) {
          cleared++;
          const narrow = edgeGap < 0.7;
          event.textContent = narrow ? "Close pass · " + cleared + "/4" : "Clear · " + cleared + "/4";
          event.dataset.result = narrow ? "near" : "pass";
          until = s.time + 1.15;
          edgeGap = Infinity;
          if (!overheat) globalThis.Radio?.ping("sync");
        }
        if (until && s.time >= until) {
          until = 0;
          delete event.dataset.result;
          event.textContent = "To finish";
        }
        const approaching = s.obstacles.find((o) => o.d > s.d - 2.4);
        const danger = approaching && approaching.d - s.d < 110;
        const laneTarget = approaching?.x === 0 ? -5 : 0;
        const delta = laneTarget - s.x - s.vx / 9 - s.steer;
        const wrongLane = danger && Math.abs(delta) > 1.2;
        const cue = wrongLane
          ? delta < 0
            ? "A · Move left"
            : "D · Move right"
          : danger
            ? "Release steering"
            : s.d > 615
              ? "Sprint to finish"
              : "Hold lane";
        const traffic = s.x > 2.3 ? "A · Rival lane" : s.x < -5.8 ? "D · Wall ahead" : "";
        const risk = cruise && overheat ? "Tap W · Cut throttle" : moveHeatRisk(s, down);
        const alert = traffic || (wrongLane ? cue : risk);
        const urgent =
          !!traffic || (wrongLane && approaching.d - s.d < s.speed * 1.35) || (overheat && down.gas);

        const message = alert || cue;
        hint.hidden = !moving || !tree.hidden;
        if (hint.textContent !== message) hint.textContent = message;
        hint.classList.toggle("warning", urgent);
        if (urgent && !s.over && alert !== prev && s.time > nextAlarm) {
          Radio.ping("warn");
          nextAlarm = s.time + 1.3;
        }
        prev = urgent ? alert : "";
      }
      frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      for (const k of ["keydown", "keyup"]) window.removeEventListener(k, key);
      window.removeEventListener("blur", release);
      scene.dispose();
      hud.remove();
    };
  }
  return { state, step, motor, spec, mount, accelerate };
})();
globalThis.ExamCases.push({
  id: 13,
  name: "Night Shift",
  topic: "Polytropic expansion",
  source: "Midterm 1 · Q15",
  page: "p. 11",
  device: "motor",
  story:
    "Your rival puts 40 kW to the pavement. Tune the V12 to beat them over 700 m before the engine overheats.",
  givens:
    "Each cylinder expands from its clearance volume to 1,200 cm³ along PV¹·⁵ = constant. The transmission sends 82% of the twelve cylinders’ power to the wheels. The cooler rejects up to 8.6 kW. Excess heat fills a 105 kJ buffer.",
  stages: [],
});
