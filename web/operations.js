/* Campaign. A mission's accepted states, never canned answers, supply its next step. */
globalThis.Operations = (() => {
  const pad = (i) => String(i).padStart(2, "0"),
    esc = (s) =>
      String(s)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
  const lookup = (n) => ExamCases.find((c) => c.id === n);
  const tips = {
    14: "Tune pump delivery and nozzle diameter. Steer through four buoy gates in 22 seconds.",
    15: "Tune exhaust speed and thrust. Brake your descent and land on the lit pad in 24 seconds.",
    13: "Drive 700 m against a 40 kW rival. Dodge four barriers and keep engine heat below 100%.",
    10: "Recover compressor capacity. Too little air at 650 K limits boost.",
    11: "Match the intake heat and both outlet readings. An iced intake weakens your steering.",
    12: "Size the nozzle. Too little exhaust momentum means too little thrust.",
  };
  const done = {
    1: "The hangar door is clear of the tail.",
    2: "The runway panel is flush and locked.",
    3: "The lift has reached the flight deck.",
    4: "The condenser stayed online through the pump outage.",
    5: "The de-icing loop is feeding the runway.",
    6: "The turbine is powering the landing lights.",
    7: "The door reserve is charged for cold conditions.",
    8: "The oxygen cutoff is calibrated.",
    9: "The wind tunnel has its test charge.",
  };
  const bt = (a, t, k = "") => `<button data-op="${a}" class="${k}">${t}</button>`;
  const parts = [
    [
      "pressure",
      "Peak pressure",
      "MPa",
      1.8,
      4.8,
      0.1,
      [2.2, 3, 4.5],
      "The cylinder starts its power stroke at this pressure. More pressure raises work and the heat load.",
    ],
    [
      "volume",
      "Clearance",
      "cm³",
      35,
      85,
      1,
      [38, 50, 75],
      "Swap the piston crown to change the initial volume. The cylinder still ends at 1,200 cm³.",
    ],
    [
      "rate",
      "Governor",
      "strokes/s",
      15,
      35,
      1,
      [16, 20, 31],
      "At the same work per stroke, a higher firing rate raises both power and heat per second.",
    ],
  ];
  function mount(el, api) {
    const $ = (s) => el.querySelector(s),
      all = (s) => Array.from(el.querySelectorAll(s));
    let C = api.selection,
      screen = "board",
      i = 0,
      hist = [],
      choices = [],
      current,
      part = 0,
      active = 0,
      hold = 0,
      time = 0,
      alarm = false,
      paused = false,
      sub = null,
      raf = 0,
      last = 0,
      age = 0,
      latest = 0,
      dirty = true,
      dead = false,
      selected = false,
      spent = 0,
      misses = 0,
      drag = null,
      modalOrigin = null,
      resultWon = false,
      changeAt = 0,
      inspectVolume = null;
    const car = () => C.id === 13,
      jet = () => C.id >= 10 && !car(),
      stage = () => C.stages[i];
    const storage = {};
    let entered=new Set(), engineSet=new Set(), invalid=false, installed=false, didScore=false;
    const attended=()=>car()?engineSet.has(part):entered.has(i);
    const setupComplete=()=>car()?engineSet.size===3:attended();
    const planned=()=>C.id<=9;
    const dispatch=()=>C.id>=4 && C.id<=9;
    let built = {};
    const { mode, area, glyph, names, units } = Center;
    let orderBy = api.get("browse6", "system");
    if (!Object.keys(mode).includes(orderBy)) orderBy = "system";
    let groups = mode[orderBy],
      expanded = groups.findIndex((g) => g[1].includes(C.id));
    function notesOpen() {
      if (!["tune", "board", "result"].includes(screen) || api.blocked() || paused) return;
      const step = screen === "board" ? 0 : car() ? part : i;
      Course.open({
        c: C,
        step,
        current,
        history: screen === "board" ? [] : hist,
        go: (id) => {
          C = lookup(id);
          api.choose(C.id);
          expanded = groups.findIndex((g) => g[1].includes(C.id));
          board();
        },
        close: () => {
          last = performance.now();
          dirty = true;
        },
        apply: screen === "tune" ? (x) => set(x) : null,
      });
    }
    function catalog() {
      const line = (id, g) =>
        bt(
          "select:" + id,
          `<span>${lookup(id).name}</span><small>${api.records[id] ? "✓" : built[id] ? "Built" : ""}</small>`,
          C.id === id ? "active" : "",
        );
      const rows = groups
        .map(
          (
            [label, ids],
            g,
          ) => `<div class="vSection"><button class="vFamily" aria-expanded="${expanded === g}" data-op="family:${g}">${orderBy === "system" ? glyph(g) : ""}<b>${label}</b><small>${ids.filter((id) => api.records[id]).length}/${ids.length}</small><em>${expanded === g ? "−" : "+"}</em></button>
      <div class="vCases" ${expanded === g ? "" : "hidden"}>${ids.map((id) => line(id, g)).join("")}</div></div>`,
        )
        .join("");
      return `<aside class="opRail"><div class="opRow"><h2>Missions</h2><span>${Object.keys(api.records).length} / ${ExamCases.length}</span></div>
      <div class="vChoose" aria-label="Group missions">${["System", "Play", "Topic"].map((m) => `<button aria-pressed="${m.toLowerCase() === orderBy}" data-op="group:${m.toLowerCase()}">${m}</button>`).join("")}</div>
      <div class="vFolders">${rows}</div></aside>`;
    }
    try {
      built = JSON.parse(localStorage.getItem("ve2.installed4")) || {};
    } catch {}
    const ready = () => built[C.id] === true;
    const launchText = () => (C.id === 14 ? "Launch boat" : C.id === 15 ? "Begin descent" : "Take off");
    function fit() {
      delete storage[C.id]; if(car())engineSet.clear(); entered.clear();
      screen = "fitting";
      clear();
      el.innerHTML = bar() + '<div class="opTrackArea"></div>';
      sub = Fitting.mount($(".opTrackArea"), C, () => {
        built[C.id] = true;
        api.save("installed4", built);
        Radio.ping("pass");
        begin();
      });
    }

    let motor = { pressure: 2.2, volume: 44, rate: 17 };
    try {
      Object.assign(motor, JSON.parse(localStorage.getItem("ve2.garage4") || "{}"));
    } catch {}
    for (const [key, , , lo, hi] of parts)
      if (!Number.isFinite(motor[key]) || motor[key] < lo || motor[key] > hi) motor[key] = lo;
    const pause = () => paused || api.blocked() || (screen==="tune"&&!!$(".opNotes[open]"));
    const grade = () => api.records[C.id];
    const fmt = (r) => r.value.toFixed(r.digits ?? 2) + " " + r.unit;
    const title = () => "";
    const viewport = () =>
      `<div class="opFigure"><canvas width="1520" height="780" aria-label="Animated cutaway of ${C.device}"></canvas>${car() && screen === "tune" ? parts.map((a, j) => `<button title="Drag up or down to adjust ${a[1]}" class="opPin p${j}" data-pin="${j}" aria-label="Adjust ${a[1]}">${j + 1}</button>`).join("") : ""}</div>`;
    const data = () => screen==="tune" ? `<div class="tHelp">${bt("spec","System data")}${bt("hint","Hint")}</div>` :
      `<details class="opNotes"><summary>Specs &amp; hints</summary><p>${esc(C.givens)}</p>${!car() && screen === "tune" ? `<strong>Hint</strong><p>${esc(stage().hint)}</p>` : ""}</details>`;
    function help(){
      card(car()?"Choosing a tune":stage().input,`<p>${car()?"Find the work from the area under the pressure curve. Multiply by the power strokes each second, twelve cylinders and the transmission efficiency. Check how long your heat reserve will last.":esc(stage().hint)}</p>
       <div class="tSolution" hidden></div>`,bt("solution","Show answer")+bt("resume","Back to tuning","opPrimary"));
    }
    function reveal(){
      const box=$(".tSolution");
      if(!box)return;
      box.hidden=false;
      const sample=car()?null:Calibration.answer(C,i,hist);
      if(car())box.innerHTML=`<p>One working tune</p><b>3 MPa · 50 cm³ · 20 strokes/s</b><p>238.76 J × 20/s × 12 × 0.82 = 46.99 kW at the wheels. Full power fills the thermal reserve in about 50 seconds.</p>`;
      else if(sample)box.innerHTML=`<p>One working setting</p><b>${esc(stage().input)} &nbsp; ${sample.x} ${esc(stage().unit)}</b><p>${esc(stage().law)}</p><p>${esc(sample.sub)} = ${esc(fmt(sample))}</p>${C.id===14&&i===0?`<p>Flow = ${sample.flow.toFixed(3)} kg/s</p>`:""}`;
      else{
        box.innerHTML="<p>Your earlier setting puts this target out of range. Retune the first setting and check its hint.</p>";
        $("[data-op=solution]").outerHTML=bt("revisit","Retune first setting");
        return;
      }
      $("[data-op=solution]").outerHTML=bt(car()?"baseline":"applySample","Apply answer");
      $(".opCover .opRow button").focus();
    }
    function clear() {
      if (sub) {
        sub();
        sub = null;
      }
      drag = modalOrigin = null;
      inspectVolume = null;
      paused = false;
      el.className = "v-missions op " + screen;
      dirty = true;
      el.scrollTop = 0;
    }
    function board() {
      i = 0;
      screen = "board";
      clear();
      const unlock = ready(),
        r = grade();
      current = car()
        ? Sprint.motor(motor)
        : { ...C.stages[0].solve(C.stages[0].start, []), x: C.stages[0].start };
      const route = C.id===13?"700 m":C.id===14?"210 m · 22 s":C.id===15?"24 s":jet()?"3 km · 24 s":"";
      const action=Center.action(C.id,unlock);
      const goal=Center.tasks[C.id];
      el.innerHTML = `<div class="opBoard">${catalog()}
 <section class="opPreview"><div><h1>${C.name}</h1><p>${C.story}</p></div>
 ${viewport()}<div class="opRow opBottom"><span>${names[C.id]}${r?" · Best "+r.score:unlock?" · Built":""}</span><span>${route}</span></div></section>
 <aside class="opPaper"><h2>${goal}</h2>
 ${car()?`<div class="opPlan"><b>1</b><span>Set the pressure, clearance and stroke rate.</span><b>2</b><span>Check the power and heat on the dyno.</span><b>3</b><span>Beat the 40 kW rival without overheating.</span></div>`:`<div class="opPlan">${C.stages.map((a,j)=>`<b>${j+1}</b><span>${a.title}</span>`).join("")}</div>${jet()?`<p>${C.id===14?"Clear four of six gates before the battery runs out.":C.id===15?"Touch down at 3 m/s or less. Keep sideways drift below 2 m/s.":"Clear three of five rings in 24 seconds. "+tips[C.id]}</p>`:""}`}
 <div class="opRule"><b>${car()?"W = (P₂V₂ − P₁V₁) / (1 − n)":esc(C.stages[0].law)}</b>${bt("notes","Class notes & graph  →","classEntry")}</div>
 ${data()}<div class="extraTests">${bt("investigate","Investigate →")}${[7,9].includes(C.id)?bt("reserve","Reserve test →"):""}</div><div class="opFooter">${unlock?bt("refit","Rebuild"):""}${bt(unlock?"open":"build",action+"  →","opPrimary")}</div></aside></div>`;
      const item = $(".opRail button.active");
      if (!item || item.offsetParent === null) return;
      if (item.getBoundingClientRect().bottom > $(".vFolders").getBoundingClientRect().bottom)
        item.scrollIntoView({ block: "nearest" });
    }
    function bar() {
      return `<header class="opBar">${bt("back", "‹ &nbsp; Missions")}<b>${esc(C.name)}</b><div></div>${["tune", "result"].includes(screen) ? bt("notes", "Class notes <kbd>C</kbd>", "learnBtn") : ""}${screen !== "result" ? bt("pause", "Pause <kbd>P</kbd>") : ""}</header>`;
    }
    function solve() {
      if (car()) {
        current = Sprint.motor(motor);
        return;
      }
      hist = [];
      for (let j = 0; j <= i; j++) {
        const x = choices[j];
        hist.push({ ...C.stages[j].solve(x, hist), x });
      }
      current = hist.at(-1);
    }
    function tune() {
      screen = "tune";
      clear();
      invalid=false;
      installed=false;
      active = 0;
      hold = 0;
      alarm = false;
      selected = attended();
      time = car() ? 0 : stage().limit;
      solve();
      const a = stage();
      el.innerHTML =
        bar() +
        `<div class="opWork"><section class="opLab">
 <div id="indicator">${car()?`<div class="strokeStrip"><span>Drag pins to tune. Drag the piston or plot to inspect.</span><label hidden>Volume <input type="range" id="strokeCursor" step="1" min="${motor.volume}" max="1200" value="600"><output></output></label><button type="button" data-op="inspect" aria-pressed="false">Inspect stroke</button></div>`:""}</div>
 ${viewport()}<div class="opEquation"><div><small id="eLabel"></small><b id="law"></b><span id="substitution"></span></div><div class="opReading"><b id="result"></b><span id="secondary"></span></div></div></section>
 <aside class="opPaper">${
   car()
     ? `<h2>V12 engine</h2>
 <p>Beat your rival’s 40 kW without overheating.</p>
 <div class="opParts">${parts.map((p, j) => bt("part:" + j, `<i>${j + 1}</i>${p[1]} <b></b>`)).join("")}</div>
 <p id="pieceInfo"></p>`
     : `<div class="opRow"><small>${i + 1} of ${C.stages.length}</small><small id="time"></small></div><div class="opProgress">${C.stages.map((s, j) => bt("prev:" + j, "", j <= i ? "lit" : "")).join("")}</div>
 <h2>${esc(a.title)}</h2><p>${esc(a.goal)}</p>
 <div class="opMeters"></div>`
 }
 <div class="opSet"><div class="opRow"><label for="command"></label><div><input type="number" id="command" placeholder="Enter" autocomplete="off"><span id="opUnit"></span></div></div>
 <div class="opTrack">${bt("minus", "−")}<input id="slider" type="range" aria-label="Control value">${bt("plus", "+")}</div></div>
 <div id="opState" role="status"></div><div id="opHold"><div></div></div>
 ${data()}
 <div class="opFooter">${car() ? `<div class="opRow">${bt("resetTune", "Reset tune") + bt("dyno", "Run dyno  →")}</div>` : ""}
 ${bt("commit", car() ? "Install engine  →" : i===C.stages.length-1 ? "Install system  →" : jet() ? "Next setting  →" : "Lock setting  →", "opPrimary")}</div>
 </aside></div>`;
      all(".opProgress button").forEach((b, j) => {
        b.disabled = j >= i;
        if (j === i) b.setAttribute("aria-current","step");
        b.title = C.stages[j].title;
        b.setAttribute("aria-label", b.title);
      });
      if (car()) focusPart(part);
      else {
        bindControls([null, a.input, a.unit, a.min, a.max, a.step]);
        if (selected && !jet()) active = 1;
      }
      paint();
    }
    function inspect(v) {
      inspectVolume=v===null?null:Math.min(1200,Math.max(motor.volume,Math.round(v)));
      const strip=$(".strokeStrip");
      if(!strip)return;
      const frozen=inspectVolume!==null;
      strip.querySelector("label").hidden=!frozen;
      strip.querySelector("span").hidden=frozen;
      const btn=strip.querySelector("button");
      btn.textContent=frozen?"Resume":"Inspect stroke";
      btn.setAttribute("aria-pressed",String(frozen));
      dirty=true;
      paint();
    }
    function graphPoint(e) {
      if(screen!=="tune"||!car()||!e.target.matches(".opFigure canvas"))return;
      const rect=e.target.getBoundingClientRect();
      const x=(e.clientX-rect.left)*760/rect.width,
        y=(e.clientY-rect.top)*390/rect.height;
      const axis=drag?.stroke || (x>=82&&x<=271&&y>=35&&y<=226?"bore":x>=380&&x<=741&&y>=72&&y<=284?"plot":null);
      const v = axis==="plot"?(x-392)*1200/330:(y-45)*1200/134;
      return {axis,v};
    }
    function bindControls(p) {
      invalid=false;
      $("#command").removeAttribute("aria-invalid");
      $("label[for=command]").textContent = p[1];
      $("#opUnit").textContent = " " + p[2];
      $("#slider").setAttribute("aria-label",p[1] + " (" + p[2] + ")");
      $("[data-op=minus]").setAttribute("aria-label","Decrease " + p[1]);
      $("[data-op=plus]").setAttribute("aria-label","Increase " + p[1]);
      for (const input of [$("#slider"), $("#command")]) {
        input.min = p[3];
        input.max = p[4];
        input.step = p[5];
        input.value = input.id==="command"&&!attended() ? "" : car() ? motor[p[0]] : choices[i];
      }
    }
    function focusPart(j) {
      part = j;
      const p = parts[j];
      all(".opParts button").forEach((b, k) => {
        b.classList.toggle("lit", j === k);
        b.setAttribute("aria-pressed",String(j===k));
      });
      all(".opPin").forEach((b, k) => b.classList.toggle("lit", j === k));
      $("#pieceInfo").textContent = p[7];
      bindControls(p);
      paint();
    }
    function set(x,typing=false) {
      if(!Number.isFinite(x))return;
      const slider=$("#slider"), field=$("#command");
      invalid=false;
      const a={min:+slider.min,max:+slider.max,step:+slider.step};
      x=Calibration.snap(x,a);
      const changed=!attended() || +slider.value!==x;
      if(car()){
        motor[parts[part][0]]=x;
        engineSet.add(part);
        api.save("garage4",motor);
      }else{
        choices[i]=x;
        entered.add(i);
        active=1;
        selected=true;
        if(jet())storage[C.id]=choices.slice();
      }
      slider.value=x;
      field.removeAttribute("aria-invalid");
      if(!typing)field.value=x;
      solve();
      if(changed||!current.ok)hold=0;
      dirty=true;
      paint();
    }
    function readField(field,typing){
      const x=field.valueAsNumber;
      if(!Number.isFinite(x)||x<+field.min||x>+field.max){
        invalid=true;
        if(car()){
          engineSet.delete(part);
          all(".opParts b")[part].textContent="— "+parts[part][2];
        }else{
          entered.delete(i);
          selected=false;
        }
        active=0;
        hold=0;
        field.setAttribute("aria-invalid","true");
        paint();
        return;
      }
      set(x,typing);
    }
    function paint() {
      if (screen !== "tune") return;
      const r = current,
        a = stage();
      const write = (q, v) => {
        const el = $(q);
        if (el.textContent !== v) el.textContent = v;
      };
      if(invalid){
        const f=$("#command");
        write("#substitution","Check the input range.");
        write("#result","—");
        write("#secondary","");
        write("#opState","Enter "+f.min+" to "+f.max+" "+$("#opUnit").textContent.trim()+".");
        $("#opState").classList.add("bad");
        $("[data-op=commit]").disabled=true;
        if(car())$("[data-op=dyno]").disabled=true;
        $("#opHold div").style.width="0%";
        return;
      }
      if (car()) {
        parts.forEach((p, j) => {
          all(".opParts b")[j].textContent = engineSet.has(j)?motor[p[0]] + " " + p[2]:"— "+p[2];
        });
        $("[data-op=commit]").disabled=$("[data-op=dyno]").disabled=!setupComplete();
        const cursor=$("#strokeCursor");
        cursor.min=r.volume;
        if(inspectVolume!==null){
          inspectVolume=Math.max(inspectVolume,r.volume);
          cursor.value=inspectVolume;
          cursor.setAttribute("aria-valuetext",inspectVolume+" cubic centimetres");
          write(".strokeStrip output",inspectVolume+" cm³");
        }
        write("#eLabel", "Work per stroke · n = 1.5");
        write("#law", "W = (P₂V₂ − P₁V₁) / (1 − n)");
        write("#substitution", `(${r.p2.toFixed(5)} × 1200 − ${r.pressure} × ${r.volume}) / (−0.5)`);
        write("#result", r.work.toFixed(1) + " J");
        write("#secondary", r.wheels.toFixed(1) + " kW at wheels");
        if(inspectVolume!==null){
          const p=r.pressure*(r.volume/inspectVolume)**1.5;
          const work=2*(r.pressure*r.volume-p*inspectVolume);
          write("#eLabel","Work to "+inspectVolume+" cm³");
          write("#law","W = (PV − P₁V₁) / (1 − n)");
          write("#substitution","("+p.toFixed(5)+" × "+inspectVolume+" − "+r.pressure+" × "+r.volume+") / (−0.5)");
          write("#result",work.toFixed(2)+" J");
          write("#secondary",(100*work/r.work).toFixed(1)+"% of stroke work");
        }
        const deficit = r.power * 12 * 0.18 - 8.6;
        const lead = r.wheels - 40;
        write(
          "#opState",
          r.wheels <= 40
            ? Math.abs(lead).toFixed(1) + " kW short. Raise pressure or stroke rate."
            : deficit > 4.3
              ? `Heat limit in ${(86.1 / deficit).toFixed(1)} s at full power. Lift off to cool.`
              : `+${lead.toFixed(1)} kW over your rival. Watch the heat gauge.`,
        );
        $("#opState").classList.toggle("bad", r.wheels <= 40 || deficit > 4.3);
        if(!setupComplete()){
          write("#substitution","Set pressure, clearance and stroke rate to evaluate.");
          write("#result","— J");
          write("#secondary","— kW at wheels");
          write("#opState","Set "+parts.find((_,j)=>!engineSet.has(j))[1].toLowerCase()+" · "+engineSet.size+" of 3 set");
          $("#opState").classList.remove("bad");
        }
        $("#opHold").hidden = true;
        return;
      }
      write("#eLabel", r.label);
      write("#law", a.law);
      write("#substitution", r.sub);
      write("#result", (r.value > 0 ? "+" : "") + fmt(r));
      write("#secondary", "Target  " + a.target);
      if(attended()&&C.id===14&&i===0)write("#secondary","Flow  "+r.flow.toFixed(3)+" kg/s");
      if(attended()&&C.id===14&&i===1)write("#secondary","Peak thrust  "+(100*r.value/r.peak).toFixed(1)+"%");
      if(!attended()){
        write("#substitution","Enter a setting to evaluate.");
        write("#result","— "+r.unit);
      }
      $("#result").style.color = r.value < 0 ? "#ffac6b" : r.value > 0 ? "#72f8e4" : "#fff";
      $(".opEquation").style.setProperty(
        "--intensity",
        0.12 + 0.36 * Math.abs(Math.min(1, Math.max(0, r.fill || 0))),
      );
      const markup = r.metrics
        .map(([label, value]) => `<div><small>${esc(label)}</small><b>${attended()?esc(value):"—"}</b></div>`)
        .join("");
      if ($(".opMeters").dataset.prev !== markup) {
        $(".opMeters").innerHTML = markup;
        $(".opMeters").dataset.prev = markup;
      }
      const locked = hold >= a.hold;
      write("#time", jet() ? "" : Math.ceil(time) + " s");
      $("#time").classList.toggle("opUrgent", !jet() && time < 10 && !locked);
      write("#indicator", "Drag up or down on the model to adjust " + a.input.replace(/^[A-Z]/, c=>c.toLowerCase()));
      write(
        "#opState",
        r.ok
          ? jet()
            ? "Within operating range"
            : locked
              ? "Stable · lock this setting"
              : "Hold steady · " + (a.hold - hold).toFixed(1) + " s"
          : !jet() && time < 10
            ? "Low time · " + (r.direction === 1 ? "increase " : "decrease ") + a.input
            : jet()
              ? "Outside target · performance at risk"
              : !selected
                ? "Adjust the control to start the clock."
                : "Outside target · check the equation",
      );
      if(!attended())write("#opState",jet()?"Enter a setting to test it.":"Enter a setting to start the timer.");
      $("#opState").classList.toggle("bad", attended()&&!r.ok);
      $("#opHold").hidden = jet();
      $("#opHold div").style.width = (100 * hold) / a.hold + "%";
      $("[data-op=commit]").disabled = !attended() || (!jet()&&!locked);
    }

    function card(title, body, buttons) {
      const d = document.createElement("div");
      modalOrigin = document.activeElement;
      d.className = "opCover";
      d.setAttribute("role","dialog");
      d.setAttribute("aria-modal","true");
      d.setAttribute("aria-label",title);
      d.innerHTML = `<section><h2>${title}</h2>${body}<div class="opRow">${buttons}</div></section>`;
      el.append(d);
      paused = true;
      d.querySelector(".opPrimary")?.focus({ preventScroll: true });
    }
    function dismiss() {
      $(".opCover")?.remove();
      paused = false;
      if (modalOrigin?.isConnected) modalOrigin.focus({preventScroll:true});
      modalOrigin = null;
    }
    function stop() {
      if (screen === "board") {
        api.go("home");
        return;
      }
      if (screen === "result") {
        board();
        return;
      }
      if ($(".opCover")) {
        dismiss();
        return;
      }
      card(
        "Paused",
        `<p>${el.classList.contains("opRolling") ? "Your result is saved. Steer with A and D. Use W to accelerate, S to brake and V to change the view." : screen==="dock"?"Fit the tuned module and secure its connections.":screen==="run"&&dispatch()?"Match the target band three times. Drag the valve or use A and D.":screen==="run"&&C.id<=3?"Watch how piston travel changes work. The lift follows your installed settings.":screen === "run" ? ({13:"Beat the orange car over 700 m. Lift off if the engine runs hot.",14:"Reach the beacon in 22 seconds and pass four gates.",15:"Land within 7.5 m of the pad center. Stay under 3 m/s down and 2 m/s sideways."}[C.id] || "Clear three rings and finish 3 km in 24 seconds. Hold Shift to boost.") : screen === "fitting" ? "Fit the four parts, then connect the lead." : car() ? "Aim for more than 40 kW at the wheels and check the heat on the dyno." : esc(stage().goal)}</p>`,
        bt("back", "Missions") + (screen==="run" ? bt("rerun","Restart <kbd>R</kbd>") : "") + bt("resume", "Resume <kbd>P</kbd>", "opPrimary"),
      );
    }
    function dyno() {
      const a = current,
        lost = a.power * 12 * 0.18,
        net = lost - 8.6,
        limit = net>0 ? 86.1 / net : Infinity,
        caution = a.wheels <= 40 || limit < 19;
      card(
        "Dynamometer",
        `<div class="dyPair"><span>Wheel power<b>${a.wheels.toFixed(1)} kW</b></span><span>Rival<b>40.0 kW</b></span></div>
         <div class="opRule dyMath"><b>${a.work.toFixed(1)} J × ${a.rate} /s × 12 × 0.82</b>
         <div>${(a.power * 12).toFixed(1)} kW gross · 82% to the wheels</div></div>
         <div class="dyTrace"><div class="opDyno"><div></div></div><p id="load">Testing at full throttle…</p></div>
         <p>${lost.toFixed(1)} kW of heat against 8.6 kW of cooling. ${net > 0 ? "At full power, heat reaches the limit in " + limit.toFixed(1) + " seconds." : "The cooler can keep up at full throttle."}</p>
         <p class="dyTip ${caution?"warn":""}">${a.wheels <= 40 ? "Your rival has the edge. Raise the pressure or stroke rate." : limit<19 ? "Your rival takes about 19 seconds. Ease off to cool or lower the stroke rate." : "Your rival takes about 19 seconds. You have the power and cooling to beat them."}</p>`,
        bt("resume", "Keep tuning") + bt("commit", "Install engine  →", "opPrimary"),
      );
      latest = performance.now();
    }
    function install() {
      screen="dock";
      clear();
      el.innerHTML=bar()+'<div class="opTrackArea"></div>';
      sub=Dock.mount($(".opTrackArea"),{
        mission:C,values:hist,motor,paused:pause,
        onBack:()=>{if(screen==="dock"&&!pause())tune()},
        onReady:()=>{if(screen==="dock"&&!pause()){installed=true;run()}}
      });
    }
    function run() {
      if(!installed)return;
      didScore=false;
      screen = "run";
      clear();
      el.innerHTML =
        bar() + '<div class="opTrackArea"></div>';
      const job = dispatch() ? Dispatch.mount : C.id<=3 ? Station.mount : car() ? Sprint.mount : C.id === 14 ? boatTrial : C.id === 15 ? landerTrial : flyoff;
      sub = job($(".opTrackArea"), {
        id: C.id,
        mission:C,values:hist,history: hist,
        set: motor,
        quality: api.quality,
        paused: pause,
        onEnd: (out)=>{if(!dead&&screen==="run"&&!didScore)result(out)},
        onFinish: driveOn,
      });
    }
    function saveOutcome(out) {
      const values = car()
        ? [
            ["Peak pressure", motor.pressure + " MPa"],
            ["Clearance", motor.volume + " cm³"],
            ["Stroke rate", motor.rate + " /s"],
            ["Work per stroke", current.work.toFixed(1) + " J"],
            ["At wheels", current.wheels.toFixed(1) + " kW"],
          ]
        : hist.flatMap((r, j) => [
            [C.stages[j].input, r.x + " " + C.stages[j].unit],
            [r.label, fmt(r)],
          ]);
      api.recordTrial?.({
        id: C.id,
        win: out.win,
        when: Date.now(),
        feedback: [out.reason, out.detail].filter(Boolean).join(" "),
        setup:car()?[motor.pressure,motor.volume,motor.rate]:hist.map(r=>r.x),
        score:out.score??0, time:out.time??null, complete:installed, readings:out.readings||{},
        ...(out.rows ? {trace:out.rows} : {}),
        values,
      });
      const previous = grade()?.score;
      const improved = out.win && (previous == null || out.score > previous);
      if (improved) {
        api.records[C.id] = { score: out.score };
        api.save("ops4", api.records);
      }
      resultWon = out.win;
      if(!car() || out.rolling) Radio.ping(out.win ? "pass" : "fail");
      return {previous,improved};
    }
    function driveOn(out,hud,carState) {
      if(dead||didScore||screen!=="run")return;
      didScore=true;
      saveOutcome({...out,rolling:true});
      changeAt=0;
      el.classList.add("opRolling");
      const tools=$(".opBar > div");
      tools.className="srTools";
      tools.innerHTML=bt("camera","View <kbd>V</kbd>")+bt("adjust","Tune <kbd>U</kbd>")+
        bt("rerun","Race again <kbd>R</kbd>")+(out.win?bt("next","Next →"):"");
      const cam=$("[data-op=camera]");
      cam.title="Change view";
      cam.onclick=()=>{
        if(pause())return;
        carState.view=(carState.view+1)%3;
        cam.innerHTML=["Chase","Wide","Hood"][carState.view]+" <kbd>V</kbd>";
      };
      const panel=document.createElement("div");
      panel.className="srFin";
      const time=out.time.toFixed(2)+" s";
      panel.innerHTML=`<button type="button" class="srScore" aria-controls="srReport" aria-expanded="false">
        <span class="srFinishFlag" aria-hidden="true"></span>
        <span><b>${out.win?"Race won":"Rival time"}</b><strong>${time}</strong></span>
        <span>Results <kbd>E</kbd></span></button>
        <output class="srOdo"></output>
        <section id="srReport" aria-label="Race results" class="opReview ${out.win?"passed":"failed"}" hidden>
          <div class="srRank"><h2>${out.win?"Race won":"Race lost"}</h2><span>${out.win?out.score+" / 1000":time}</span></div>
          <p class="opReason">${esc(out.reason)}</p>
          <div class="srTelemetry"></div>
          <p class="srEndData">${esc(out.detail)}</p>
          <div class="srNav">${bt("history","Recorder")}${bt("investigate","Investigate")}${bt("closeReport","Keep driving")}</div>
        </section>`;
      hud.append(panel);
      TimeSlip.readout($(".srTelemetry"),out.rows);
      const badge=$(".srScore"), report=$("#srReport");
      const toggle=()=>{
        if (pause())return;
        report.hidden=!report.hidden;
        badge.setAttribute("aria-expanded",String(!report.hidden));
        hud.classList.toggle("reviewOpen",!report.hidden);
        if(report.hidden)badge.focus({preventScroll:true});
        else report.querySelector("input")?.focus({preventScroll:true});
      };
      badge.onclick=toggle;
      $("[data-op=closeReport]").onclick=toggle;
      // The steering keys stay with the car until the player selects the plot.
      report.hidden=false;
      badge.setAttribute("aria-expanded","true");
      hud.classList.add("reviewOpen");
    }
    function result(out) {
      const live=screen==="run";
      didScore=true;
      screen="result";
      if(!live)clear();
      const {previous,improved}=saveOutcome(out);
      const vehicle=live;
      const miss = hist.findIndex(r => !r.ok);
      changeAt = Math.max(0, miss);
      const setupFault = !out.win && (car() ? current.wheels <= 40 || /seiz/i.test(out.reason) : jet() && miss !== -1);
      const title = out.win
        ? ({13:"Race won",14:"Beacon reached",15:"Touchdown"}[C.id] || (jet() ? "Course cleared" : "Mission complete"))
        : ({13:"Race lost",14:"Run incomplete",15:"Landing failed"}[C.id] || (jet() ? "Course incomplete" : live ? "Test stopped" : "Time expired"));
      const measurements = car()
        ? `<div class="opRule revEngine"><b>${current.wheels.toFixed(1)} kW at the wheels</b><span>${current.work.toFixed(1)} J × ${motor.rate} /s × 12 × 0.82</span>
        <div>${motor.pressure} MPa &nbsp; · &nbsp; ${motor.volume} cm³ &nbsp; · &nbsp; ${motor.rate} strokes/s</div></div>`
        : hist.map((r, j) => {
            const a = C.stages[j];
            return `<details class="opNotes ${!r.ok?"off":""}"><summary>${esc(a.title)}<b>${esc(fmt(r))}</b></summary>
              <p>${esc(a.input)} &nbsp; ${r.x} ${esc(a.unit)} &nbsp; · &nbsp; Target ${esc(a.target)}</p>
              <b>${esc(a.law)}</b><p>${esc(r.sub)} = ${esc(fmt(r))}</p><p>${esc(a.explain)}</p></details>`;
          }).join("");
      const headline = out.win ? `<div class="revScore"><strong>${out.score}</strong> / 1000 ${previous!=null ? `<span>${improved ? "New best&nbsp; +"+(out.score-previous) : "Best&nbsp; "+previous}</span>`:""}</div>` : "";
      const direction = r => r.direction === 1 ? "Increase" : "Decrease";
      let cue = "";
      if (!car() && miss !== -1) {
        const a=C.stages[miss];
        const input = a.input.replace(/^[A-Z]/, c=>c.toLowerCase());
        cue = `${direction(hist[miss])} ${esc(input)}. Aim for ${esc(a.target)}.`;
      } else if (!vehicle && !out.win) cue = `You found the right value. Hold it for ${stage().hold} s on the next try.`;
      const adjust = vehicle ? bt("adjust", (car() ? "Tune engine" : "Retune") + " <kbd>U</kbd>", setupFault ? "opPrimary" : "") : "";
      const retry = bt(vehicle ? "rerun" : "adjust", (out.win ? "Replay" : vehicle ? "Retry" : "Retry step") + " <kbd>R</kbd>", out.win || setupFault ? "" : "opPrimary");
      const actions = (setupFault ? retry + adjust : adjust + retry) + (out.win ? bt("next", "Next mission  →", "opPrimary") : "");
      if(live){
        el.classList.add("afterTrial");
        const panel=document.createElement("div");
        panel.className="opReview floatingReport "+(out.win?"passed":"failed");
        panel.setAttribute("aria-label","Test result");
        panel.setAttribute("role","region");
        panel.innerHTML=`<div class="reviewTop"><h1 tabindex="-1">${title}</h1>${headline}</div>
          <p class="opReason">${esc(out.reason)}</p>
          ${out.detail?`<div class="revDetail">${esc(out.detail)}</div>`:""}
          <div class="revActions">${actions}</div>
          <div class="revSummary">${measurements}</div>
          ${cue?`<p class="revCue">${cue}</p>`:""}
          <div class="revNav">${bt("history","Recorder →")}${bt("investigate","Investigate →")}</div>`;
        $(".opTrackArea").append(panel);
        $("[data-op=pause]")?.remove();
        $(".opBar>div").innerHTML=bt("notes","Model <kbd>C</kbd>","learnBtn");
        if(car()&&out.rows){
          const graph=document.createElement("div");
          panel.querySelector(".revSummary").prepend(graph);
          TimeSlip.readout(graph,out.rows);
        }
      }else{
        el.innerHTML=bar()+`<div class="opTrackArea timeoutView">
          <div class="opReview floatingReport failed"><h1 tabindex="-1">Time expired</h1>
          <p class="opReason">${esc(out.reason)}</p><div class="revActions">${bt("adjust","Retry setting <kbd>R</kbd>","opPrimary")}</div>
          <div class="revSummary">${measurements}</div></div></div>`;
        const canvas=document.createElement("canvas");
        canvas.width=1520;canvas.height=780;
        $(".opTrackArea").prepend(canvas);
        const ctx=canvas.getContext("2d");ctx.scale(2,2);
        const draw=C.device==="tank"||C.device==="piston"?drawVessel:C.id===6?drawCycle:drawPlant;
        let frameId;
        function animate(t){
          if(dead||screen!=="result")return;
          ctx.clearRect(0,0,760,390);ctx.save();draw(ctx,C,i,current,t/1000);ctx.restore();
          frameId=requestAnimationFrame(animate);
        }
        animate(0);sub=()=>cancelAnimationFrame(frameId);
      }
      $(".opReview h1").focus({preventScroll:true});
    }
    function begin(reset = true) {
      if (!ready()) return fit();
      if (reset) {
        i = 0;
        hist = [];
        entered=new Set();
        choices = C.stages.map((a) => a.start);
        if(car() && !engineSet.size){motor={pressure:2.2,volume:44,rate:17};part=0;}
        spent = 0;
        misses = 0;
      }
      tune();
    }
    function commit() {
      if (!ready()) return board();
      if(screen!=="tune"||invalid||!setupComplete())return;
      if (car()) {
        install();
        return;
      }
      if (jet()) {
        if (i < C.stages.length - 1) {
          i++;
          tune();
        } else install();
        return;
      }
      const a = stage();
      if (!current.ok || hold < a.hold) return;
      Radio.ping("stage");
      if (i === C.stages.length - 1) {
        spent += a.limit - time;
        install();
        return;
      }
      card(
        "Setting locked",
        `<div class="opRule"><small>${a.title}</small><b>${esc(a.law)}</b><div>${esc(current.sub)} = ${fmt(current)}</div></div><p>${esc(a.explain)}</p>`,
        bt("resume", "Review") + bt("continue", C.stages[i + 1].title + "  →", "opPrimary"),
      );
    }
    function click(e) {
      const pin=e.target.closest("[data-pin]");
      if(pin && e.detail===0 && screen==="tune" && car() && !pause()){
        focusPart(+pin.dataset.pin);$("#slider").focus({preventScroll:true});return;
      }
      const btn = e.target.closest("[data-op]");
      if (!btn || btn.disabled) return;
      const [k, v] = btn.dataset.op.split(":");
      if(["select","group","family"].includes(k)&&!e.detail){
         const op=btn.dataset.op;
         queueMicrotask(()=>{const next=$('[data-op="'+op+'"]');if(next)next.focus({preventScroll:true})});
      }
      Radio.ping("toggle");
      switch (k) {
        case "spec":
          card("System data",`<p>${esc(C.givens)}</p>`,bt("resume","Back to tuning","opPrimary"));break;
        case "hint":help();break;
        case "solution":reveal();break;
        case "applySample":{
          const answer=Calibration.answer(C,i,hist);
          dismiss();
          if(answer)set(answer.x);
          break;
        }
        case "revisit":i=0;tune();break;
        case "notes":
          notesOpen();
          break;
        case "group": {
          orderBy = v;
          groups = mode[v];
          api.save("browse6", v);
          expanded = groups.findIndex((g) => g[1].includes(C.id));
          board();
          break;
        }
        case "family": {
          if (expanded === +v) {
            expanded = -1;
            $(".opRail").outerHTML = catalog();
            break;
          }
          expanded = +v;
          let ids = groups[expanded][1];
          C = lookup(ids.includes(C.id) ? C.id : (ids.find((id) => !api.records[id]) ?? ids[0]));
          api.choose(C.id);
          board();
          break;
        }
        case "reserve":api.reserve();break;
        case "investigate":
          api.study(C.id);
          break;
        case "history":
          api.go("analysis");
          break;
        case "select":
          C = lookup(+v);
          if (!groups[expanded]?.[1].includes(C.id)) expanded = groups.findIndex((g) => g[1].includes(C.id));
          api.choose(C.id);
          i = 0;
          board();
          break;
        case "back":
          i = 0;
          board();
          break;
        case "refit":
          fit();
          break;
        case "open":
        case "build":
          begin();
          break;
        case "minus":
        case "plus":
          set(+$("#slider").value + (k === "plus" ? 1 : -1) * +$("#slider").step);
          break;
        case "commit":
          commit();
          break;
        case "prev":
          if (+v < i) {
            i = +v;
            tune();
          }
          break;
        case "continue":
          spent += stage().limit - time;
          i++;
          tune();
          break;
        case "resume":
          dismiss();
          break;
        case "pause":
          stop();
          break;
        case "part":
          focusPart(+v);
          break;
        case "swap":
          set(parts[part][6][+v]);
          Radio.ping("sync");
          break;
        case "inspect":{
          const g=$(".opFigure canvas").getContext("2d");
          const at=drawMotor.readout(g);
          inspect(inspectVolume===null?(at?.volume||motor.volume):null);
          if(inspectVolume!==null && !e.detail)$("#strokeCursor").focus({preventScroll:true});
          break;
        }
        case "resetTune":
          engineSet.clear();part=0;motor={pressure:2.2,volume:44,rate:17};
          api.save("garage4",motor);tune();break;
        case "baseline":
          engineSet=new Set([0,1,2]);
          motor = { pressure: 3, volume: 50, rate: 20 };
          api.save("garage4", motor);
          tune();
          break;
        case "dyno":
          dyno();
          break;
        case "adjust":
          if(installed)i=car()?0:changeAt;
          tune();
          break;
        case "rerun":
          run();
          break;
        case "next": {
          const order = [...new Set(groups.flatMap((g) => g[1]))];
          C = lookup(order[(order.indexOf(C.id) + 1) % order.length]);
          expanded = groups.findIndex((g) => g[1].includes(C.id));
          api.choose(C.id);
          i = 0;
          board();
          break;
        }
      }
    }
    function frame(t) {
      if (dead) return;
      const dt = Math.max(0, Math.min(0.2, (t - last) / 1000)) || 0;
      last = t;
      if ($(".opDyno") && !api.blocked()) {
        const sec = Math.max(0, Math.min(20, (t - latest) / 120)),
          heat = Math.min(1, Math.max(0, 0.18 + (sec * (current.power * 12 * 0.18 - 8.6)) / 105));
        $(".opDyno div").style.width = heat * 100 + "%";
        $(".opDyno div").style.background = heat > 0.74 ? "#ff8550" : "#50d4be";
        $("#load").textContent =
          `${sec.toFixed(1)} s at full power  /  ${(heat * 100).toFixed(0)}% heat  ${heat === 1 ? "· Limit exceeded" : ""}`;
      }
      if ((screen === "board" || screen === "tune") && !pause()) {
        age += dt;
        if (active && screen === "tune" && !car() && !jet() && !invalid) {
          const a = stage();
          if (hold < a.hold) {
            time = Math.max(0, time - dt);
            if (current.ok) {
              hold = Math.min(a.hold, hold + dt);
              if (hold >= a.hold) Radio.ping("ready");
            }
            if (time < 10 && !alarm) {
              alarm = true;
              Radio.ping("warn");
            }
            paint();
            if (time <= 0 && hold < a.hold) {
              misses++;
              result({ win: false, reason: a.hint });
            }
          }
        }
        const cv = $(".opFigure canvas");
        if (cv && (dirty || t - (cv._last || 0) > 30)) {
          cv._last = t;
          dirty = false;
          const ctx = cv.getContext("2d");
          ctx.setTransform(2, 0, 0, 2, 0, 0);
          ctx.clearRect(0, 0, 760, 390);
          ctx.save();
          if (car()) drawMotor(ctx, current, age, screen==="tune"&&inspectVolume!==null ? drawMotor.phaseForVolume(current,inspectVolume) : null);
          else
            (C.device === "tank" || C.device === "piston"
              ? drawVessel
              : C.id === 14
                ? drawBoat
                : C.id === 15
                  ? drawLander
                  : C.id === 6
                    ? drawCycle
                    : jet()
                      ? drawDuct
                      : drawPlant)(ctx, C, screen === "board" ? 0 : i, current, age);
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(frame);
    }
    const ac = new AbortController(),
      on = (o, k, f) => o.addEventListener(k, f, { signal: ac.signal });
    on(el, "click", click);
    on(el, "input", (e) => {
      if(e.target.id==="command")readField(e.target,true);
      if (e.target.id === "slider") set(+e.target.value);
      if (e.target.id === "strokeCursor") inspect(+e.target.value);
    });
    on(el, "change", (e) => {
      if(e.target.id==="command")readField(e.target,false);
    });
    on(el, "pointerdown", (e) => {
      const b = e.target.closest("[data-pin]");
      if (!b) {
        const at=graphPoint(e);
        if(at?.axis && !pause()){
          e.preventDefault();e.target.setPointerCapture(e.pointerId);
          drag={stroke:at.axis};
          inspect(at.v);
          return;
        }
        if (screen === "tune" && e.target.matches("canvas") && !car()) {
          e.preventDefault();
          e.target.setPointerCapture(e.pointerId);
          drag = { y: e.clientY, v: +$("#slider").value, canvas: true };
        }
        return;
      }
      e.preventDefault();
      focusPart(+b.dataset.pin);
      b.setPointerCapture(e.pointerId);
      drag = { y: e.clientY, v: +$("#slider").value };
    });
    on(el, "pointermove", (e) => {
      const at=graphPoint(e);
      if(at){
        e.target.style.cursor=at.axis==="plot"?"ew-resize":at.axis?"ns-resize":"auto";
        if(drag?.stroke){
          inspect(at.v);
          return;
        }
      }
      if (drag?.canvas) {
        const n = $("#slider");
        set(drag.v + ((drag.y - e.clientY) * (n.max - n.min)) / 230);
        return;
      }
      if (drag && e.target.closest("[data-pin]")) {
        const p = parts[part];
        set(drag.v + ((drag.y - e.clientY) * (p[4] - p[3])) / 180);
      }
    });
    on(el, "lostpointercapture", () => (drag = null));
    on(window, "keydown", (e) => {
      if (api.blocked() || e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
      const cover = $(".opCover");
      if (cover && e.key === "Tab") {
        const buttons = Array.from(cover.querySelectorAll("button:not([disabled])"));
        const delta = e.shiftKey ? -1 : 1;
        const next = (buttons.indexOf(document.activeElement)+delta+buttons.length) % buttons.length;
        e.preventDefault();
        buttons[next]?.focus();
        return;
      }
      const k = e.key.toLowerCase();
      const rolling=screen==="run"&&el.classList.contains("opRolling")&&!cover;
      if(rolling){
        if(k==="v"||k==="e"||(e.key==="Escape"&&$(".reviewOpen"))){
          e.preventDefault();
          $(k==="v"?"[data-op=camera]":".srScore")?.click();
          return;
        }
      }
      if (screen === "result" || (screen === "run" && cover) || rolling) {
        if (k === "r" || ((screen === "result"||rolling) && k === "u" && installed)) {
          const action = k === "r" && installed ? "rerun" : "adjust";
          e.preventDefault();
          $("[data-op="+action+"]")?.click();
          return;
        }
      }
      if(screen==="board"&&["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.key)){
        const b=e.target.closest("button");
        if(b&&!b.closest(".opRail"))return;
        const horizontal=["ArrowLeft","ArrowRight"].includes(e.key);
        const choices=Array.from(el.querySelectorAll(horizontal?".vChoose button":".vFolders button")).filter(t=>t.offsetParent!==null);
        if(!choices.length)return;
        const selected=b&&choices.includes(b)?b:$(horizontal?".vChoose [aria-pressed=true]":".vCases .active");
        const at=choices.indexOf(selected);
        e.preventDefault();
        const target=choices[(at+choices.length+(/Down|Right/.test(e.key)?1:-1))%choices.length];
        target.focus();
        if(horizontal||target.matches("[data-op^='select:']"))target.click();
        return;
      }
      if(screen==="board"&&e.key==="Enter"&&(!e.target.closest("button,summary,input")||e.target.closest(".vCases button.active"))){
        e.preventDefault();$(".opFooter .opPrimary")?.click();return;
      }
      if (k === "c" && !e.target.matches("input,textarea,select")) notesOpen();
      if (e.key === "Escape" || e.key.toLowerCase() === "p") {
        e.preventDefault();
        stop();
      }
      if (e.key === "Enter" && e.target.id === "command") {
        e.preventDefault();
        readField(e.target,false);e.target.blur();
      }
    });
    on(document, "visibilitychange", () => {
      if (document.hidden && !Course.active && !paused && (screen === "run" || screen === "tune")) stop();
    });
    on(el, "change", () => {
      if (screen === "tune" && jet()) storage[C.id] = choices.slice();
    });
    board();
    raf = requestAnimationFrame(frame);
    return () => {
      dead = true;
      Course.dismiss();
      ac.abort();
      cancelAnimationFrame(raf);
      sub?.();
    };
  }
  return { mount };
})();
