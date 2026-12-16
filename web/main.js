/* VECTOR • pilot console, route manager and fixed-step scheduler */
(() => {
  "use strict";
  const $ = (q) => document.querySelector(q),
    $$ = (q) => Array.from(document.querySelectorAll(q)),
    main = $("#surface"),
    sheet = $("#sheet");
  const pad = (n) => ("0" + n).slice(-2),
    fix = (x, n = 0) => Number(x).toFixed(n),
    clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
    deg = 180 / Math.PI;
  const iconPaths = {
    home: "M2 21V8L12 3 22 8V21M6 21V11H18V21M8 15H16M8 18H16",
    missions:
      "M5 18L8 8 18 5M2 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M15 5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M12 16H22M17 11V21",
    free: "M12 2L22 21 12 16 2 21Z M12 8V16",
    install: "M3 5V18H21V5M12 2V14M7 9L12 14 17 9",
    assembly: "M3 8L12 3 21 8 12 13Z M3 12L12 17 21 12M3 16L12 21 21 16",
    bench: "M3 17A10 10 0 1 1 21 17M12 14L18 7M10 16A2 2 0 1 1 14 16A2 2 0 1 1 10 16M5 21H19",
    analysis: "M2 19H22M2 15H6L9 6 13 17 16 10 18 13H22",
    investigations: "M9 3H15M10 3V10L3 21H21L14 10V3M7 15H17",
    facility: "M4 7L12 3 20 7V17L12 21 4 17ZM12 3V21M4 7L20 17M4 17L20 7",
    validation: "M12 2L21 6V14L12 22 3 14V6ZM7 11L11 15 17 8",
    professor: "M2 9L12 4 22 9 12 14ZM6 11V17L12 20 18 17V11M22 9V17",
    menu: "M3 5H21M3 12H16M3 19H21",
    settings: "M2 6H12M18 6H22M12 3H18V9H12ZM2 17H6M12 17H22M6 14H12V20H6Z",
    help: "M9 9C9 4 17 5 15 10L12 13V14M12 16V18M12 2A10 10 0 1 0 12 22A10 10 0 1 0 12 2",
    sound: "M2 10H6L12 5V19L6 14H2ZM16 8Q20 12 16 16M19 4Q26 12 19 20",
    mute: "M2 10H6L12 5V19L6 14H2ZM16 9L22 15M22 9L16 15",
    close: "M5 5L19 19M19 5L5 19",
    arrow: "M3 12H21M14 5L21 12 14 19",
    inspect: "M3 8V3H8M16 3H21V8M21 16V21H16M8 21H3V16M8 12H16M12 8V16",
    expand: "M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15",
  };
  const icon = (k) =>
    `<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="${iconPaths[k] || iconPaths.free}"/></svg>`;
  const logo = `<svg class="crest" viewBox="0 0 58 40"><path fill="#fff" d="M0 1h14l15 23L44 1h14L29 40z"/><path fill="var(--orange)" d="M19 1h20L29 16z"/></svg>`;
  const names = {
    home: "Home",
    missions: "Missions",

    assembly: "Air lab",
    install: "Install",
    bench: "Ground test",
    investigations: "Experiments",
    studies: "Mission data",
    facility: "Cycle lab",
    validation: "Validation",
    analysis: "Recorder",
    professor: "Air lab tour",
  };
  const views = {
    chase: "Chase",
    cockpit: "First person",
    orbit: "Orbit",
    wing: "Wing",
    cinema: "Tracking",
    ground: "Observer",
    map: "Mission control",
    xray: "X-ray",
    engine: "Engine",
    exploded: "Exploded",
    thermal: "Thermal",
    energy: "Energy",
    molecules: "Molecules",
    bench: "Rig",
    isolate: "Component",
    parcel: "Follow the air",
  };
  const parts = {
    intake: "Intake",
    compressor: "Jet compressor",
    heater: "Combustor",
    turbine: "Turbine",
    nozzle: "Nozzle",
    aux: "Air compressor",
    tank: "Tank",
    payload: "Detector",
  };
  const button = (a, label, cls = "", extra = "") =>
    `<button class="${cls}" data-act="${a}" ${extra}>${label}</button>`;
  const jump = (k, label = names[k], cls = "") => button("go:" + k, label, cls);
  const tool = (a, k, label) => button(a, icon(k), "tool", `title="${label}" aria-label="${label}"`);
  function get(k, d) {
    try {
      return JSON.parse(localStorage.getItem("ve2." + k)) ?? d;
    } catch {
      return d;
    }
  }
  function save(k, v) {
    try {
      localStorage.setItem("ve2." + k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  }
  const flights = ExamCases;
  let opt = {
      alerts: 70,
      engine: 38,
      air: 42,
      effects: 52,
      music: 15,
      muted: false,
      quality: "high",
      ...get("opt", {}),
    },
    records = get("ops4", {}),
    runs = get("runs", []);
  let page = "home",
    dispose,
    inspector,
    selection = flights.find((m) => m.id === get("current4", 13)) || flights.at(-1),
    setup = {
      ...Thermo.base,
      paint: "mono",
      start: "air",
      auto: true,
      startAlt: 1100,
      startSpeed: 135,
      goal: 0,
    },
    setupTab = "Aircraft";
  const s = {
    c: setup,
    u: { ...Thermo.controls },
    f: null,
    p: null,
    m: null,
    view: "home",
    component: "compressor",
    bench: false,
    rows: [],
    running: false,
    home: true,
    inspection: false,
    quality: opt.quality,
  };
  s.f = Flight.start(setup, s.u, "runway");
  let prev = 0,
    acc = 0,
    lastUI = -1,
    lastDraw = -1,
    toastTimer,
    modal = "",
    pressed = {},
    rate = 1,
    logged = false,
    archive = null,
    index = -1,
    wasPlaying = false,
    tab = "Pilot",
    tour = 0,
    dirty = true;
  function toast(t) {
    $("#toast").textContent = t;
    $("#toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("#toast").classList.remove("show"), 3100);
  }
  // The flight package is a tested hardware configuration. Boundary conditions
  // (particularly the starting air state) still belong to the selected experiment.
  const hardware = ["volume", "eta", "ua", "flow", "cooling"];
  const hardwareData = (c) => Object.fromEntries(hardware.map((k) => [k, c[k]]));
  let serialNo = get("count", 0);
  const kit = get("kitV3", { status: "empty" });
  const sameHardware = (c) => kit.c && hardware.every((k) => c[k] === kit.c[k]);
  const verified = () =>
    kit.c &&
    kit.summary &&
    kit.summary.M > (kit.c.initial * kit.c.volume) / (0.287 * kit.c.temp) &&
    Math.abs(kit.summary.err) < 0.01 &&
    Math.abs(kit.summary.dm) < 1e-8 &&
    hardware.every((k) => Number.isFinite(kit.c[k]));
  if (!verified() || !["tested", "installed"].includes(kit.status)) kit.status = "empty";
  if (kit.status === "installed") Object.assign(setup, hardwareData(kit.c));
  let drawDetail = false,
    installStep = 0,
    installTo = 0,
    installMotion = false;
  function choose(id) {
    selection = flights.find((m) => m.id === id) || flights.at(-1);
    save("current4", selection.id);
  }
  const recent = get("trials4", []);
  function recordTrial(attempt) {
    recent.unshift(attempt);
    recent.length = Math.min(recent.length, 40);
    if(!save("trials4", recent))toast("Recordings are available until you close this tab.");
    header();
  }
  function recorder() {
    const safe = (t) =>
      String(t ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
    let position = 0;
    function render() {
      const a = recent[position],
        c = flights.find((f) => f.id === a.id);
      const prior=recent.slice(position+1).filter(t=>t.id===a.id);
      const b=prior[0];
      function past(label,i){
        if(!b)return null;
        return b.values[i]?.[0]===label?b.values[i]?.[1]:b.values.find(r=>r[0]===label)?.[1];
      }
      main.className = "v-analysis op";
      main.innerHTML = `<section class="opBoard trialLog">
      <aside class="opRail"><h2>Recorder</h2>
      ${recent.map((t, i) => `<button data-recent="${i}" class="${position === i ? "active" : ""}"><span>${flights.find((f) => f.id === t.id)?.name} <em>${new Date(t.when).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"})}</em></span><small>${t.win ? "Won" : "Retry"}</small></button>`).join("")}
      </aside>
      <div class="opPreview"><div><div class="opRow"><span class="vOutcome">${a.win ? "Completed" : "Attempt ended"}</span>${TimeSlip.valid(a.trace)?'<button class="vExport" title="Save the scored race and any previous run at matching distances">Export CSV ↓</button>':""}</div>
      <h1>${c.name}</h1><p>${safe(a.feedback)}</p></div>
      <table><thead><tr><th>Measurement</th><th>Selected</th><th>Previous</th></tr></thead>
      <tbody>${a.values.map(([label, v], i) => `<tr class="${past(label,i)!=null&&v!==past(label,i)?"vChanged":""}"><td>${safe(label)}</td><td>${safe(v)}</td><td>${safe(past(label,i)??"—")}</td></tr>`).join("")}</tbody></table>
      ${a.trace?'<div class="vDriveTrace"></div>':""}
      <div><small>${b ? "PREVIOUS ATTEMPT" : "COMPARISON"}</small><p>${b ? safe(b.feedback) : "Complete another attempt at this mission to compare the two setups."}</p></div></div>
      <aside class="opPaper"><small>${safe(new Date(a.when).toLocaleString())}</small><h2>Test conditions</h2>
      <p>${safe(c.story)}</p><div class="opRule"><small>${c.topic}</small><b>${safe(c.id === 13 ? "W = (P₂V₂ − P₁V₁) / (1 − n)" : c.stages[Math.min(c.stages.length-1,Math.max(0, Math.floor(a.values.length / 2) - 1))].law)}</b></div>
      <div class="opFooter">${button("study:"+a.id+":"+position, "Investigate →")}${button("traces", "Ground test data →")}${button("brief:" + a.id, "Open mission →", "opPrimary")}</div></aside></section>`;
      if(TimeSlip.valid(a.trace)){
        TimeSlip.readout(main.querySelector(".vDriveTrace"),a.trace,b?.trace);
        main.querySelector(".vExport").onclick=()=>TimeSlip.download(a,b);
      }
      main.querySelectorAll("[data-recent]").forEach(
        (btn, i) =>
          (btn.onclick = () => {
            const scroll=btn.parentNode.scrollTop;
            position=i;
            render();
            const selected=main.querySelector(".opRail .active");selected.parentNode.scrollTop=scroll;selected.focus({preventScroll:true});
          }),
      );
    }
    render();
  }
  function traces() {
    dispose = Analytics.mount(main, {
      runs,
      go,
      replay: (r, i) => restore(r, i, false),
      branch: (r, i) => restore(r, i, true),
      toast,
    });
  }

  function study(id,preferred){
    route("studies");
    dispose=MissionStudies.mount(main,{recent,id,go,preferred,choose:id=>{choose(+id);go("missions")}});
  }
  function campaign() {
    dispose = Operations.mount(main, {
      recordTrial,study,
      reserve:()=>reserveMission(),
      kit,
      records,
      selection,
      go,
      choose,
      save,
      get quality() {
        return opt.quality;
      },
      ready: () => kit.status === "installed" && verified(),
      blocked: () => !!modal || !!globalThis.Course?.active || document.hidden,
      get,
    });
  }

  function rememberKit() {
    if (!save("kitV3", kit)) toast("Assembly held in this tab. Browser storage is disabled.");
    header();
  }
  function invalidate() {
    if (kit.status === "empty") return;
    kit.status = "empty";
    kit.c = null;
    kit.summary = null;
    kit.serial = null;
    rememberKit();
  }
  function certify(c, summary) {
    const config = { ...Thermo.base, ...c, paint: "mono", start: "bench", duration: 10 };
    const u = { ...Thermo.controls, fan: 0, charge: true, engine: false, vent: false, sensor: false };
    const f = Flight.start(config, u, "bench"),
      rows = [Flight.sample(f, u)];
    for (let i = 1; i <= 600; i++) {
      Flight.step(f, config, u, 1 / 60, Scenery.height);
      if (i % 15 === 0) rows.push(Flight.sample(f, u));
    }
    if (
      !summary ||
      Math.abs(summary.M - f.d.M) > 1e-7 ||
      !Number.isFinite(summary.M) ||
      !(summary.M > rows[0].M) ||
      Math.abs(summary.err) >= 0.01 ||
      Math.abs(summary.dm) >= 1e-8
    ) {
      invalidate();
      toast("Verification failed. Check flow and pressure.");
      return false;
    }
    if (kit.status === "installed" && sameHardware(config)) return true;
    const count = (serialNo = Math.max(serialNo, get("count", 0)) + 1);
    save("count", count);
    Object.assign(kit, {
      status: "tested",
      serial: "AX-" + String(count).padStart(3, "0"),
      c: { ...config, duration: c.duration || 120 },
      summary: { ...summary },
    });
    rememberKit();
    runs.unshift({
      name: kit.serial + " / Acceptance test",
      c: config,
      rows,
      isBench: true,
      outcome: "10 s flow and balance check passed",
      kit: kit.serial,
    });
    runs.splice(8);
    persist();
    return true;
  }
  function kitTitle() {
    return kit.status === "empty"
      ? "Assembly required"
      : kit.serial + (kit.status === "tested" ? " / Tested" : " / Installed");
  }

  function header() {
    const links = ["home", "missions", "analysis", "assembly", "bench", "investigations"];
    $("#mast").innerHTML =
      `${tool("menu", "menu", "Find a mission (M)")}${jump("home", logo + "<b>VECTOR</b>", "brand")}<nav>${links.map((k) => jump(k==="investigations"&&recent.some(a=>a.complete)?"studies":k, names[k], page === k || (k === "investigations" && ["facility", "validation", "professor","studies"].includes(page)) ? "active" : "")).join("")}</nav><div class="utils">${tool("help", "help", "Controls (H)")}${tool("mute", opt.muted ? "mute" : "sound", opt.muted ? "Enable audio" : "Mute audio")}${tool("settings", "settings", "System settings")}${tool("expand", "expand", "Full screen")}</div>`;
  }
  function clean() {
    if (typeof dispose === "function") dispose();
    dispose = null;
    inspector?.destroy?.();
    inspector = null;
    main.innerHTML = "";
    main.scrollTop = 0;
    pressed = {};
  }
  function route(k) {
    close(false);
    if (page === "flight" && k !== "flight") logRun("Interrupted");
    clean();
    page = k;
    s.home = k === "home";
    s.preview = false;
    s.running = false;
    s.inspection = false;
    dirty = true;
    lastUI = -1;
    $("#stage").hidden = !(s.home || page === "flight" || k === "install");
    main.className = "v-" + k;
    document.body.dataset.page = k;
    if (s.home) {
      s.c = setup;
      s.view = "home";
      s.u = { ...Thermo.controls };
      s.f = Flight.start(setup, s.u, "runway");
      s.p = null;
      s.bench = false;
      s.stand = false;
      s.ended = false;
      Optics.reset();
    }
    header();
  }
  function go(k,focus=null) {
    if (k === "bench" && page === "assembly" && $('[data-l="bench"]')) return $('[data-l="bench"]').click();
    if (k === "bench")
      return bench(
        modal === "Ground test setup" ? setup : kit.status !== "empty" ? { ...setup, ...kit.c } : setup,
      );
    if (k === "studies") return study(recent.find(r=>r.complete)?.id||selection.id);
    if (k === "flight") return launch(setup);
    if (k === "install") return install();
    route(k);
    if (k === "home") home();
    else if (k === "missions") campaign();
    else if (k === "analysis") recent.length ? recorder() : traces();
    else
      dispose = Laboratory.mount(
        main,
        {
          kit,
          certify,
          install,
          invalidate,
          recent, runs, study, reserveMission,
          focus,
          c: setup,
          go,
          bench,
          toast,
          sound: Radio.ping,
        },
        k,
      );
  }
  function home() {
    s.home = false;
    $("#stage").hidden = true;
    dispose = Center.hub(main, { records, selection, button, icon, jump, blocked: () => !!modal, chooseMission:choose, quality:()=>opt.quality, installed:get("installed4",{}) });
  }
  let alertKey = "",
    toneAt = -10000;
  function showAlert() {
    const el = $("#caution");
    if (!el) return;
    const a = index < 0 && !s.ended && !s.bench && globalThis.Warnings?.read(s);
    if (!a) {
      el.hidden = true;
      alertKey = "";
      return;
    }
    el.hidden = false;
    el.dataset.level = a.level;
    el.textContent = (a.level === "critical" ? "▲ WARNING   " : "◆ CAUTION   ") + a.message;
    const t = performance.now(),
      key = a.key + a.level;
    if (s.running && !modal && key !== alertKey && t - toneAt > (a.level === "critical" ? 1900 : 4500)) {
      Radio.ping("warn");
      toneAt = t;
      alertKey = key;
    }
  }

  const stops = [0, 0.42, 0.66, 0.84, 1];
  function install() {
    if (kit.status === "empty" || !verified()) {
      go("assembly");
      toast("Complete assembly and pass the 10 s flow test first.");
      return;
    }
    route("install");
    installStep = kit.status === "installed" ? 4 : 0;
    installTo = stops[installStep];
    installMotion = false;
    const c = { ...setup, ...kit.c, paint: setup.paint },
      u = { ...Thermo.controls, charge: false, engine: false, fan: 0 };
    const f = Flight.start(c, u, "runway");
    f.d = { ...f.d, ...kit.summary, mi: 0, mo: 0 };
    Object.assign(s, {
      view: "install",
      home: false,
      f,
      u,
      c,
      bench: false,
      stand: true,
      installProgress: installTo,
      m: null,
      p: null,
      ended: false,
    });
    Optics.reset();
    installUI();
  }
  function installUI() {
    let complete = installStep === 4;
    const labels = ["Align carrier", "Raise module", "Verify connections", "Close bay", "Ground test"];
    const titles = [
      "Move into position",
      "Lift into the aircraft",
      "Connect the instrument",
      "Secure the bay",
      "Module installed",
    ];
    const captions = [
      "The compressor, check valve, tank and detector move together on the carrier.",
      "Raise the tested assembly into the forward equipment bay.",
      "Confirm the mass and energy balances before connecting the detector.",
      "The flow check passed. Close the panels and lower the aircraft.",
      "Air lab complete. The ground test uses this configuration. Each mission has its own hardware.",
    ];
    const d = kit.summary;
    main.innerHTML = `<div class="instHead"><div><small>MERIDIAN &nbsp; / &nbsp; INTEGRATION BAY</small><b>VE–01 &nbsp; + &nbsp; ${kit.serial}</b></div><div class="instSequence">${["Align", "Lift", "Connect", "Secure"].map((k, i) => `<span class="${i === installStep ? "now" : i < installStep ? "past" : ""}">0${i + 1} &nbsp; ${k}</span>`).join("")}</div></div>
 <div class="instFoot interact"><div class="rail"><i></i></div><section><small>${installStep === 2 ? "MASS ERROR " + d.dm.toExponential(1) + " kg &nbsp; / &nbsp; ENERGY ERROR " + d.err.toExponential(1) + " J" : "10 S TEST &nbsp; / &nbsp; " + fix(d.P, 1) + " kPa &nbsp; / &nbsp; " + fix(d.T, 1) + " K"}</small><h2>${titles[installStep]}</h2><p>${captions[installStep]}</p></section>
 <aside>${button("fitStep", labels[installStep] + icon("arrow"), "hot", 'id="fitStep"')}${complete ? button("preview", "Inspect module", "glass") : jump("assembly", "Return to assembly", "glass")}</aside></div>`;
    $(".rail i").style.width = s.installProgress * 100 + "%";
    dirty = true;
  }
  function advanceInstall() {
    if (page !== "install" || installMotion) return;
    if (installStep === 4) return go("bench");
    if (!verified()) return go("assembly");
    installTo = stops[installStep + 1];
    installMotion = true;
    $("#fitStep").disabled = true;
    $("#fitStep").textContent = ["Aligning…", "Lifting…", "Checking…", "Closing…"][installStep];
    Radio.ping("toggle");
  }
  function service(dt) {
    if (!modal) s.f.time += dt;
    if (!installMotion || modal) return;
    s.installProgress = Math.min(installTo, s.installProgress + dt * (installStep === 0 ? 0.21 : 0.17));
    $(".rail i").style.width = s.installProgress * 100 + "%";
    if (s.installProgress < installTo) return;
    installStep++;
    installMotion = false;
    if (installStep === 4) {
      kit.status = "installed";
      Object.assign(setup, hardwareData(kit.c));
      rememberKit();
      Radio.ping("pass");
    } else Radio.ping("toggle");
    installUI();
  }
  const cfg = {
    Pneumatics: [
      ["inlet", "Inlet · kPa abs", 70, 120, 0.025],
      ["tin", "Supply · K", 250, 330, 0.05],
      ["room", "Room · K", 250, 330, 0.05],
      ["initial", "Initial · kPa abs", 70, 800, 0.025],
      ["temp", "Initial tank · K", 250, 440, 0.05],
      ["volume", "Tank · m³", 0.04, 0.3, 0.005],
      ["flow", "Mass flow · kg/s", 0.001, 0.012, 0.0005],
      ["eta", "Compressor η", 0.55, 1, 0.01],
      ["ua", "Wall UA · W/K", 0, 40, 1],
      ["duration", "Test duration · s", 10, 600, 5],
    ],
  };
  function fields(group) {
    return cfg[group]
      .map(
        ([k, label, lo, hi, step, ...more]) =>
          `<label class="field">${label}${
            typeof lo === "string"
              ? `<select data-cfg="${k}">${[lo, hi, step, ...more]
                  .filter(Boolean)
                  .map((v) => {
                    let [key, n] = v.split("|");
                    return `<option value="${key}" ${String(setup[k]) === key ? "selected" : ""}>${n}</option>`;
                  })
                  .join("")}</select>`
              : `<input type="number" min="${lo}" max="${hi}" step="${step}" data-cfg="${k}" value="${setup[k]}">`
          }</label>`,
      )
      .join("");
  }

  let dialogFrom=null;
  function dialog(title, body, cls = "") {
    if(!modal)dialogFrom=document.activeElement;
    main.inert=true;$("#mast").inert=true;
    if (!modal) wasPlaying = s.running;
    s.running = false;
    modal = title;
    pressed = {};
    sheet.innerHTML = `<div class="scrim" data-act="close"></div><section role="dialog" aria-modal="true" aria-label="${title}" class="dialog ${cls}"><div class="row"><span class="overline">${title}</span>${tool("close", "close", "Close")}</div>${body}</section>`;
    sheet.querySelector("section button")?.focus({ preventScroll: true });
  }
  function close(resume = true) {
    if (modal && resume && page === "flight" && wasPlaying && !s.ended) s.running = true;
    modal = "";
    sheet.innerHTML = "";
    main.inert=false;$("#mast").inert=false;
    if(resume&&dialogFrom?.isConnected)dialogFrom.focus({preventScroll:true});
    dialogFrom=null;
    dirty = true;
  }
  function menu(){
    if(modal==="Search")return close();
    dialog("Search",
    `<input type="search" id="findpage" autocomplete="off" aria-label="Find a mission or tool" placeholder="Find a mission or tool…">
    <div id="found" aria-live="polite"></div>
    <div class="cmd">${[
      ["Play","home","missions","analysis"],
      ["Air lab","assembly","bench","install"],
      ["Explore","studies","investigations","facility","validation","professor"],
    ].map(([label,...items])=>`<div><h4>${label}</h4>${items.map(k=>jump(k,icon(k)+names[k]+icon("arrow"),k===page?"on":"")).join("")}</div>`).join("")}</div>
    <div class="row">${button("help",icon("help")+"Controls","glass")}${button("settings",icon("settings")+"Settings","glass")}</div>`,"wide vFind");
    const input=$("#findpage");
    if(innerWidth>800)input.focus({preventScroll:true});
    input.closest("section").addEventListener("keydown",e=>{
      if(!["ArrowDown","ArrowUp"].includes(e.key))return;
      const items=[input,...sheet.querySelectorAll("#found button,.cmd:not([hidden]) button")];
      const i=items.indexOf(e.target);
      if(i===-1)return;
      e.preventDefault();items[(i+items.length+(e.key==="ArrowDown"?1:-1))%items.length].focus()
    });
  }
  function help() {
    settings("controls");
  }
  function settings(tab = "settings") {
    if (!globalThis.Preferences) return;
    Preferences.open({
      opt,
      dialog,
      close,
      save,
      tab,
      apply: () => {
        s.quality = opt.quality;
        Radio.mix(opt);
        header();
        dirty = true;
      },
    });
  }
  // Cache up to eight sessions. Offline file viewers that deny IndexedDB retain session data in memory.
  let db;
  try {
    const request = indexedDB.open("vector-flights-2", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("log");
    request.onsuccess = () => {
      db = request.result;
      let read = db.transaction("log").objectStore("log").get("latest");
      read.onsuccess = () => {
        if (read.result?.length && !runs.length) runs.push(...read.result);
      };
    };
  } catch {}
  function persist() {
    if (db)
      try {
        const tx = db.transaction("log", "readwrite");
        tx.objectStore("log").put(runs, "latest");
        tx.onabort = () => toast("Archive full. This session stays in memory.");
      } catch {
        toast("Runs available until this window closes.");
      }
  }
  function logRun(outcome, force = false) {
    if (
      page !== "flight" ||
      logged ||
      archive ||
      (index < 0 ? s.f.time : s.rows.at(-1)?.time) < 0.09 ||
      !s.rows.length
    )
      return;
    if (index < 0 && s.rows.at(-1).time < s.f.time) snapshot();
    let name =
      s.name +
      " · " +
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    runs.unshift({
      name,
      c: { ...s.c },
      rows: s.rows.slice(),
      isBench: s.bench,
      outcome,
      mission: s.m?.id,
      kit: s.serial,
    });
    runs.splice(8);
    persist();
    logged = true;
  }
  function snapshot() {
    const d = Flight.sample(s.f, s.u);
    if (s.p) d.progress = { ...s.p, target: s.p.target ? { ...s.p.target } : null };
    if (s.rows.at(-1)?.time === d.time) s.rows.pop();
    s.rows.push(d);
    if (s.rows.length > 4800) {
      s.rows = s.rows.filter((r, i) => !(i % 2));
      s.interval *= 2;
    }
    s.next = s.f.time + s.interval;
  }
  // The mission bottle and test stand have different ratings. Transfer the
  // sealed-volume relation, never the high-pressure setpoint.
  function reserveMission() {
    const previous=recent.find(a=>a.id===7&&a.complete&&a.setup?.length===2);
    let scale="";
    if(previous){
      const [x,t]=previous.setup, [a,b]=flights.find(m=>m.id===7).stages;
      const hot=a.solve(x,[]),cold=b.solve(t,[hot]);
      scale=`<p>Your last shelter fill cooled from ${fix(hot.value,3)} to ${fix(cold.value,3)} MPa. It retained ${fix(100*t/700,1)}% of its hot pressure.</p>`;
    }
    dialog("Reserve test",`<h2>Hold 600 kPa</h2>
    <p>Storm Shelter and Last Launch both lose pressure as the sealed air cools. Try the same problem on the 100 L ground rig.</p>${scale}
    <div class="reserveIntro"><strong>Charge → Isolate → Hold for 30 s</strong>
    <p>Cut power by 120 s. Finish between 600 and 610 kPa. Closing early leaves too little pressure. Closing late wastes compressor work.</p>
    <p>When the valves close, mass and volume stay fixed. P₂ / P₁ = T₂ / T₁.</p></div>
    <div class="row">${button("close","Back","glass")}${button("startReserve:6","6 g/s","glass")}${button("startReserve:4","4 g/s  →","hot")}</div>`);
  }
  function sealReceiver() {
    if(!s.c.reserveTest||index>=0||s.u.cut!=null||s.ended||s.f.time<=0)return;
    s.u.charge=false;
    if(s.u.slowFrom)rate=s.u.slowFrom;
    s.u.cut=s.f.time;
    s.u.hotP=s.f.d.P;
    s.u.hotT=s.f.d.T;
    Radio.ping("toggle");
    snapshot();sync();
  }
  function pressureAfterHold(d,c) {
    // Exact lumped thermal solution for a sealed receiver, seconds and kJ.
    const T=c.room+(d.T-c.room)*Math.exp(-30*c.ua/(1000*d.M*.718));
    return d.P*T/d.T;
  }
  function bench(c) {
    launch({ ...setup, ...c, start: "bench" }, null, false);
  }
  function launch(c, m = null, play = true) {
    if (m) return go("missions");

    if (page === "flight") logRun("Restart");
    route("flight");
    c = { ...c, difficulty: "assisted" };
    s.serial =
      (kit.status === "installed" || (kit.status === "tested" && c.start === "bench")) && sameHardware(c)
        ? kit.serial
        : "";
    drawDetail = false;
    const b = c.start === "bench",
      u = { ...Thermo.controls, ap: !!c.auto, fan: b ? 0 : 0.7, charge: b, ...m?.controls },
      f = Flight.start(c, u, c.start);
    if (!m && !b && c.start === "air") Object.assign(u, { targetAlt: f.alt, targetSpeed: f.speed });
    Object.assign(s, {
      c,
      u,
      f,
      bench: b,
      m,
      p: null,
      name: m?.name || (c.reserveTest ? "Reserve test" : b ? "Ground test" : c.airframe === "range" ? "Range" : "Swift"),
      home: false,
      stand: false,
      running: play,
      ended: false,
      view: b ? "bench" : "chase",
      component: b ? "tank" : "compressor",
      inspection: false,
      interval: 0.25,
      rows: [],
      stop: 0,
    });
    alertKey = "";
    toneAt = -10000;

    rate = b ? 4 : 2;
    tab = b ? "Systems" : m ? "Mission" : "Pilot";
    archive = null;
    index = -1;
    logged = false;
    acc = 0;
    tour = 0;
    snapshot();
    consoleUI();
  }
  function restore(run, i = 0, branch = false) {
    launch(
      { ...run.c, start: run.isBench || run.rows[0].mode === "bench" ? "bench" : run.c.start || "air" },
      null,
      false,
    );
    rate = 1;
    archive = run;
    s.serial = run.kit || "";
    s.rows = run.rows;
    s.name = "Replay";
    consoleUI();
    seek(i);
    if (branch) branchAt();
  }
  function seek(i) {
    s.running = false;
    acc = 0;
    index = clamp(Math.round(i || 0), 0, s.rows.length - 1);
    const d = s.rows[index];
    s.f = Flight.restore(d);
    s.u = { ...d.u };
    s.p = d.progress ? { ...d.progress } : null;
    dirty = true;
    sync();
  }
  function branchAt() {
    if (index < 0) return;
    const f = s.f,
      d = s.rows[index];
    if (f.crash) return toast("Select a frame before contact.");
    if (s.bench && (d.time >= s.c.duration - 1e-7 || d.u.cut!=null && d.time >= d.u.cut+30-1e-7)) return toast("Select a frame before the test ends.");
    const base = s.rows.slice(0, index + 1);
    if (!archive && !logged && s.rows.length > 1) {
      const rewind = index;
      seek(s.rows.length - 1);
      logRun("Original timeline");
      seek(rewind);
    }
    s.rows = base;
    s.name = "Branch";
    s.ended = false;
    s.m = null;
    s.p = null;
    archive = null;
    index = -1;
    logged = false;
    s.c = { ...s.c, goal: 0 };
    s.next = s.f.time + s.interval;
    s.running = false;
    acc = 0;
    consoleUI();
    toast("Independent branch · change inputs, then resume");
  }
  function view(k) {
    s.view = k;
    s.stop = 0;
    tour = 0;
    dirty = true;
    if (k === "molecules") s.component = "tank";
    if (s.stand && ["chase", "wing", "orbit", "map", "ground", "cockpit", "cinema"].includes(k))
      s.stand = false;
    if (s.bench && k === "exploded" && !["tank", "aux", "payload"].includes(s.component))
      s.component = "tank";
    if (["engine", "parcel"].includes(k)) s.component = k === "parcel" ? "intake" : "compressor";
    if (
      ["engine", "xray", "exploded", "thermal", "energy", "isolate", "parcel", "molecules"].includes(k) &&
      !s.inspection
    )
      inspect(true);
    else if (
      ["chase", "cockpit", "wing", "orbit", "ground", "map", "cinema", "bench"].includes(k) &&
      s.inspection
    )
      inspect(false);
    sync();
  }
  function inspect(on) {
    s.inspection = on;
    inspector?.destroy?.();
    inspector = null;
    $("#inspector").hidden = !on;
    $("#inspector").innerHTML = "";
    main.classList.toggle("openInspector", on);
    if (on)
      inspector = Analytics.inspector($("#inspector"), {
        mission: s.m?.id || archive?.mission,
        kit: s.serial,
        c: s.c,
        select: (key) => {
          if (s.bench && !["tank", "aux", "payload"].includes(key)) {
            toast("The turbojet is offline on the ground rig.");
            return;
          }
          s.component = key;
          if (
            ["engine", "molecules", "parcel", "bench"].includes(s.view) &&
            ((["engine", "parcel"].includes(s.view) && ["tank", "aux", "payload"].includes(key)) ||
              (s.view === "molecules" && key !== "tank"))
          ) {
            s.view = "isolate";
            Optics.reset();
          }
          dirty = true;
        },
        seek,
        toast,
      });
    dirty = true;
    sync();
  }
  function consoleUI() {
    const { bench: b, m } = s,
      wasInspect = s.inspection;
    inspector?.destroy?.();
    inspector = null;
    s.inspection = false;
    main.className = "v-flight" + (b ? " rig" : "");
    const list = b
      ? ["bench", "molecules", "isolate", "exploded"]
      : Object.keys(views).filter((k) => k !== "bench");
    main.innerHTML = `<div class="topstrip interact"><div class="callsign">${icon(b ? "bench" : "free")} <b>${m ? pad(m.id) + " / " : ""}${s.name}</b>${s.serial ? `<small class="flSerial">${s.serial}</small>` : ""}</div>
 <span id="timecode"></span>${button("pause", "", "transport", 'id="play"')}${button("rate", "", "transport", 'id="rate"')}
 <select id="camera" aria-label="Camera">${list.map((k) => `<option value="${k}">${views[k]}</option>`).join("")}</select>
 ${button("inspect", icon("inspect") + "<span>Inspect</span>", "transport", 'id="inspect"')}
 ${button("reset", "Reset", "transport")}${button("end", archive ? "Exit replay" : "Finish", "transport finish")}</div>
 <div id="task" class="interact" ${b ? "hidden" : ""}><div id="objective"></div><div class="meter"><i></i></div><div id="guidance"></div></div>

 ${!b ? '<aside class="interact" id="lessonCue"></aside><div id="caution" hidden role="alert"></div>' : ""}
 <div id="readout" class="interact"><section id="flightValues"></section><button class="expandValues" data-act="instrumentList" aria-expanded="false">All readings ＋</button></div><div id="alarm"></div><div id="notations"></div>
 <div id="station" class="interact"></div><div id="rigStats" ${b ? "" : "hidden"}></div>
 <div id="graphs" ${b ? "" : "hidden"}><canvas></canvas></div>
 <div id="inset" class="interact">${b ? (s.c.reserveTest ? button("go:bench","Free test","glass") : button("rigSetup", "Edit test", "glass")) : button("perspective", "First person · 2", "glass", 'id="pov"') + button("view:xray", "X-ray", "glass") + button("view:engine", "Engine", "glass") + button("view:map", "Map", "glass")}${button("view:molecules", "Molecules", "glass")}${button("center", "Recenter", "glass")}</div>
 <div id="inspector" class="interact" hidden></div>
 <div id="timeline" class="interact"><span id="scrubtag">REC</span><input type="range" id="seek" aria-label="Time machine" min="0" max="0" value="0">${button("branch", "Branch", "transport", 'id="branch"')}${button("latest", "Live", "transport", 'id="latest"')}</div>
 <div id="parcel" class="interact" hidden></div>`;
    station();
    if (wasInspect) inspect(true);
    sync();
  }
  function station() {
    let b = s.bench;

    const sw = (k, n) => button("toggle:" + k, n, "switch", `data-switch="${k}"`);
    const range = (k, label) =>
      `<label class="slider">${label}<input type="range" min="0" max="100" step="1" data-u="${k}"><output id="out_${k}"></output></label>`;
    const num = (k, label, max, step) =>
      `<label>${label}<input type="number" data-u="${k}" min="0" max="${max}" step="${step}"></label>`;
    $("#station").innerHTML =
      `<div class="paneltabs">${(b ? ["Systems", "Balance"] : s.m ? ["Mission", "Pilot", "Systems", "Stick"] : ["Pilot", "Systems", "Stick"]).map((n) => button("panel:" + n, n, tab === n ? "on" : "")).join("")}${button("panel:" + (tab === "Hide" ? (b ? "Systems" : "Pilot") : "Hide"), tab === "Hide" ? "+" : "−")}</div>` +
      {
        Pilot: `${range("throttle", "Power")}<div class="switches">${sw("ap", "AP · Z")}${sw("engine", "Jet · I")}${sw("gear", "Gear · G")}${sw("flaps", "Flap · F")}</div><div class="limits">${num("targetAlt", "ALT m", 12000, 50)}${num("targetSpeed", "TAS m/s", 270, 5)}${num("targetHeading", "HDG °", 360, 5)}</div>`,
        Systems: b && s.c.reserveTest ? `<div class="reserveRun"><b>Finish at 600–610 kPa</b><p id="sealHint"></p><output id="sealForecast"></output>
          ${button("seal","Isolate · C","hot",'id="seal"')}</div>` : `<div id="condition"></div>${range("flow", "Flow")}${range("fan", "Fan")}<div class="switches">${sw("charge", "Charge · C")}${sw("vent", "Vent · V")}${sw("sensor", "Sensor · R")}</div>`,
        Stick: `<div class="stick">${[
          ["q", "Yaw L"],
          ["arrowup", "Nose ↑"],
          ["e", "Yaw R"],
          ["a", "Bank L"],
          ["b", "Brake"],
          ["d", "Bank R"],
          ["w", "Climb"],
          ["arrowdown", "Nose ↓"],
          ["shift", "Full power"],
        ]
          .map(([key, n]) => `<button data-hold="${key}">${n}</button>`)
          .join("")}</div>`,
        Balance: '<div id="ledger"></div>',
        Hide: "",
      }[tab];
    if(b && tab==="Systems" && !s.c.reserveTest)$("#station").insertAdjacentHTML("beforeend",button("reserve","Storm Shelter · Reserve test →","reserveLink"));
    if (!b && tab !== "Systems" && tab !== "Hide")
      $("#station").insertAdjacentHTML(
        "beforeend",
        `<div class="quick">${sw("charge", "Charge · C")}${sw("sensor", "Sensor · R")}</div>`,
      );
    sync();
  }
  const values = (a) => a.map(([k, val]) => `<div><span>${k}</span><b>${val}</b></div>`).join("");
  function sync() {
    if (page !== "flight" || !$("#play")) return;
    const { f, u, view: v, p, m, bench: b } = s,
      d = f.d;
    main.classList.toggle("airborne", !b && !s.ended && index < 0 && !s.stand && !s.inspection && s.running);
    main.classList.toggle("inSeat", v === "cockpit");
    main.classList.toggle("mapView", v === "map");
    main.classList.toggle("onCourse", m?.id === 13);
    $("#camera").value = v;
    if ($("#pov")) $("#pov").textContent = v === "cockpit" ? "Chase · 1" : "First person · 2";

    $("#inspect").classList.toggle("on", s.inspection);
    $("#play").textContent = s.running
      ? "Pause"
      : s.ended
        ? "Review"
        : index >= 0
          ? "Replay"
          : b && f.time === 0
            ? "Start"
            : "Resume";
    $("#rate").textContent = rate + "×";
    $("#timecode").textContent = pad(Math.floor(f.time / 60)) + ":" + fix(f.time % 60, 1).padStart(4, "0");
    $("#seek").max = s.rows.length - 1;
    $("#seek").value = index >= 0 ? index : s.rows.length - 1;
    $("#scrubtag").textContent = index >= 0 ? "REPLAY" : s.running ? "REC" : "HOLD";
    $("#branch").disabled = index < 0;
    $("#latest").hidden = !!archive || index < 0;
    for (let x of $$("[data-switch]")) {
      x.classList.toggle("on", !!u[x.dataset.switch]);
      x.setAttribute("aria-pressed", !!u[x.dataset.switch]);
    }
    for (let x of $$("[data-u]")) {
      const k = x.dataset.u,
        slider = x.type === "range";
      let value = Math.round(u[k] * (k === "targetHeading" ? deg : slider ? 100 : 1));
      if (document.activeElement !== x || slider) x.value = value;
      x.disabled = index >= 0;
      if (slider) $("#out_" + k).textContent = value + "%";
    }
    if(b&&s.c.reserveTest&&$("#sealHint")){
      const sealed=u.cut!=null;
      const estimate=sealed?pressureAfterHold({P:u.hotP,T:u.hotT,M:d.M},s.c):pressureAfterHold(d,s.c);
      $("#sealHint").textContent=sealed?"Valves closed · "+fix(Math.max(0,30-f.time+u.cut),1)+" s left":
        !f.time?"Press Start. Isolate before 120 s.":"Charging at "+fix(d.mi*1000,1)+" g/s · "+fix(120-f.time,1)+" s left";
      const meter=$("#sealForecast");
      meter.textContent=(sealed?"Final forecast":"If sealed now")+" · "+fix(estimate,1)+" kPa";
      meter.classList.toggle("reached",estimate>=600&&estimate<=610);
      $("#seal").disabled=sealed||index>=0||s.ended||f.time<=0;
      $("#seal").textContent=sealed?"Holding · "+fix(d.P,1)+" kPa":"Isolate · C";
    }
    if ($("#condition")) $("#condition").textContent = d.status + "  /  " + fix(d.mi * 1000, 2) + " g/s";
    if ($("#ledger"))
      $("#ledger").innerHTML = values([
        ["H in − H out", fix(d.H - d.Out, 3) + " kJ"],
        ["Q wall", fix(d.Q, 3) + " kJ"],
        ["ΔU", fix(d.du, 3) + " kJ"],
        ["Mass residual", d.dm.toExponential(1) + " kg"],
        ["Error", d.err.toExponential(1) + " J"],
      ]);
    $("#task").hidden = b || s.inspection;
    if ($("#lessonCue")) {
      const el = $("#lessonCue");
      el.hidden = s.inspection || s.stand;
      if (!el.hidden) EquationHUD.render(el, s, drawDetail);
    }
    showAlert();
    if (!b) {
      $("#objective").textContent =
        p?.text ||
        (s.c.goal
          ? "Collect " + fix(d.sampleTime, 1) + " / " + s.c.goal + " s"
          : "VE–01  /  " + s.c.region.toUpperCase() + "  •  " + (u.ap ? "Autopilot" : "Manual"));
      $("#task i").style.width =
        100 * (p?.fraction ?? (s.c.goal ? Math.min(1, d.sampleTime / s.c.goal) : 1)) + "%";
      $("#guidance").textContent =
        (m
          ? Math.max(0, Math.ceil(m.limit - f.time)) + " s left · " + (u.ap ? "Autopilot" : "Manual")
          : "") ||
        (u.ap
          ? u.targetAlt
            ? "AP " +
              fix(u.targetAlt) +
              " m / " +
              fix(u.targetSpeed) +
              " m/s / " +
              fix(u.targetHeading * deg) +
              "°"
            : "AP · Auto land"
          : "W/S climb / dive · Shift full power");
      const metrics = [
        ["Speed", fix(f.speed, 1) + " m/s"],
        ["Altitude", fix(f.alt) + " m"],
        ["V/S", fix(f.vs, 1) + " m/s"],
        ["HDG", String(Math.round(f.heading * deg) % 360).padStart(3, "0") + "°"],
        ["FUEL", fix(f.fuel, 1) + " kg"],
        ["THRUST", fix(d.thrust / 1000, 2) + " kN"],
        ["FIELD", fix(d.atm, 1) + " kPa"],
        ["TANK", fix(d.P, 1) + " kPa"],
        ["GAS", fix(d.T, 1) + " K"],
        ["OPTICS", fix(d.payload, 1) + " K"],
        ["BUS", fix(d.E, 1) + " kJ"],
        ["SAMPLE", fix(d.sampleTime, 1) + " s"],
      ];
      const focus = {
        1: [6, 7],
        2: [7, 8],
        3: [6, 7],
        4: [9, 10],
        5: [4, 5],
        6: [7, 9],
        7: [7, 8],
        8: [9, 11],
        9: [4, 10],
        10: [7, 9, 10],
        11: [4, 5],
        12: [7, 8],
        13: [7, 11],
      };
      const info = $("#readout"),
        all = info.classList.contains("all");
      const rows = [0, 1, ...(focus[m?.id] || [4, 7])];
      $("#flightValues").innerHTML = values(all ? metrics : rows.map((i) => metrics[i]));
      info.querySelector("button").textContent = all ? "Key readings −" : "All readings ＋";
    } else {
      $("#rigStats").innerHTML = `<strong>SSSF &nbsp; / &nbsp; AIR COMPRESSOR</strong>${values([
        ["Flow in", fix(d.mi * 1000, 2) + " g/s"],
        ["Outlet", fix(d.hot, 1) + " K"],
        ["Shaft", fix(d.kw, 3) + " kW"],
        ["Work", fix(d.W, 2) + " kJ"],
        ["Bus energy", fix(d.E, 2) + " kJ"],
      ])}<strong>TRANSIENT &nbsp; / &nbsp; TANK</strong>${values([
        ["Flow out", fix(d.mo * 1000, 2) + " g/s"],
        ["Wall heat", fix(d.q, 1) + " W"],
        ["ΔU", fix(d.du, 2) + " kJ"],
        ["H in − H out", fix(d.H - d.Out, 2) + " kJ"],
        ["Wall Q", fix(d.Q, 2) + " kJ"],
        ["Balance", d.err.toExponential(1) + " J"],
      ])}<span>${fix(f.time, 1)} / ${s.c.duration} s</span>`;
    }
    $("#alarm").textContent =
      s.bench && !s.running && f.time === 0
        ? "RIG READY · PRESS START"
        : f.stall
          ? "STALL · LOWER NOSE"
          : u.sensor && !d.collecting
            ? d.P < 180
              ? "SENSOR · CHARGE TO 180 kPa"
              : d.payload > 315
                ? "SENSOR · COOL DETECTOR"
                : "SENSOR · BUS OFF"
            : u.charge && d.mi <= 0
              ? d.status
              : u.vent
                ? "VENT OPEN"
                : d.collecting
                  ? "SAMPLING"
                  : u.charge
                    ? "CHARGING"
                    : !s.running
                      ? b && !f.time
                        ? "RIG READY · PRESS START"
                        : "PAUSED"
                      : "";
    $("#alarm").classList.toggle(
      "normal",
      !!d.collecting || (!u.sensor && (!u.charge || d.mi > 0) && !f.stall),
    );
    $("#parcel").hidden = v !== "parcel";
    if (v === "parcel") {
      let a = d.stages[s.stop];
      $("#parcel").innerHTML =
        `<b>0${s.stop} / ${a.name}</b> &nbsp; ${fix(a.T)} K &nbsp; ${fix(a.P)} kPa &nbsp; ${fix(a.h)} kJ/kg ${button("stop", "Next →", "transport")}`;
    }
    const show =
      v === "thermal"
        ? "220 K — 1350 K · illustrative surfaces"
        : v === "molecules"
          ? "Representative particles · " + fix(d.M, 3) + " kg / " + fix(d.T, 1) + " K"
          : v === "energy"
            ? "Fuel " +
              fix(d.jetKW) +
              " kW  →  thrust power " +
              fix(d.workKW) +
              " kW  +  shaft " +
              fix(d.genKW, 2) +
              " kW + other " +
              fix(d.outKW + d.lossKW) +
              " kW"
            : v === "map"
              ? "North up · horizontal track  /  " + fix(f.distance / 1000, 1) + " km flown"
              : v === "xray"
                ? "Pick machinery to inspect"
                : v === "isolate"
                  ? parts[s.component]
                  : "";
    $("#notations").textContent = show;
    $("#notations").classList.toggle("heatbar", v === "thermal");

    if (inspector) inspector.update(Flight.sample(f, u), s.rows, s.component);
    if (b && !s.inspection) Instruments.traces($("#graphs canvas"), s);
  }

  function debrief(reason = "") {
    const { m, p, f, bench: b } = s,
      d = f.d;
    s.running = false;
    s.ended = true;
    const win = p?.result === "win" && m,
      fail = f.crash || p?.result === "fail";

    const reserve=b && s.c.reserveTest, held=reserve && s.u.cut!=null && f.time-s.u.cut>=30-1e-6;
    const passed=held && d.P>=600-1e-7 && d.P<=610+1e-7;
    if(reserve)reason=held?
      `The sealed tank cooled from ${fix(s.u.hotT,1)} to ${fix(d.T,1)} K. Pressure fell from ${fix(s.u.hotP,1)} to ${fix(d.P,2)} kPa. ${passed?"The reserve meets the door requirement.":d.P<600?"Charge longer before isolating.":"Isolate earlier to save work."}`:
      "Complete the charge and wait 30 seconds after isolation to measure the retained pressure.";
    const title = reserve?(passed?"Reserve held":held?"Outside 600–610 kPa":"Test interrupted"):win
      ? p.medal + " · " + p.score + " / 1000"
      : fail
        ? "Flight ended"
        : b
          ? "Test complete"
          : reason || "Flight recorded";
    logRun(title);
    Radio.ping(win||passed ? "pass" : fail||reserve ? "fail" : "toggle");

    dialog(
      "Debrief",
      `<h2>${title}</h2><p>${f.crash || p?.reason || reason || (b ? "Compare the change in tank energy with the net inlet enthalpy and wall heat." : "Your log is available in the recorder.")}</p>
 <div class="debrief">${values([
   ["Elapsed", fix(f.time, 2) + " s"],
   [b ? "Stored mass" : "Range", b ? fix(d.M, 5) + " kg" : fix(f.distance / 1000, 2) + " km"],
   ["Tank pressure", fix(d.P, 2) + " kPa"],
   ["Tank temperature", fix(d.T, 2) + " K"],
   ["Shaft work", fix(d.W, 3) + " kJ"],
   ["Bus energy", fix(d.E, 3) + " kJ"],
   ["Heat to tank", fix(d.Q, 3) + " kJ"],
   ["ΔU", fix(d.du, 3) + " kJ"],
   ["Balance error", d.err.toExponential(2) + " J"],
   ["Fuel used", fix(d.fuelUsed, 2) + " kg"],
   ["Samples", fix(d.sampleTime, 1) + " s"],
 ])}</div>
 ${m ? `<p>${win ? (p.bonus ? "Bonus earned. " : "Bonus available. ") + m.secondary : m.hint}</p>` : ""}
 <div class="row">${button("reset", "Retry", "glass")}${button("traces", "Recorder", "glass")}${b ? (reserve ? button("brief:7","Storm Shelter →","hot") : button("rigSetup", "Edit test", "hot")) : jump(m ? "missions" : "home", m ? "Campaign" : "Home", "hot")}</div>`,
    );
  }
  function pause() {
    if (s.ended && index < 0) return debrief();
    if (index >= 0 && index === s.rows.length - 1 && !s.running) seek(0);
    s.running = !s.running;
    if (!s.running && index < 0) snapshot();
    sync();
  }
  function change(k) {
    if(s.bench&&s.c.reserveTest){if(k==="charge")sealReceiver();return}
    if (!s.bench || ["charge", "sensor", "vent"].includes(k)) {
      if (index >= 0) return toast("Select Branch to edit recorded controls.");
      s.u[k] = !s.u[k];
      if (k === "ap" && !s.u.ap) s.u.brake = 0;
      Radio.ping("toggle");
      sync();
    }
  }
  function retry() {
    const { c, m, bench: b } = s;
    if (archive) return restore(archive, 0);
    if (b) bench(c);
    else launch(c, m);
  }
  function validateConfig(x) {
    let k = x.dataset.cfg;
    if (x.type === "number") {
      let n = x.value === "" ? setup[k] : clamp(+x.value, +x.min, +x.max);
      setup[k] = n;
      x.value = n;
    } else setup[k] = k === "auto" ? x.value === "true" : x.value;

    dirty = true;
  }
  function action(a) {
    const [key, k] = a.split(":");
    switch (key) {
      case "study": return study(+k,recent[+a.split(":")[2]]);
      case "traces":
        route("analysis");
        return traces();
      case "go":
        return go(k);

      case "fitStep":
        return advanceInstall();

      case "perspective":
        return view(s.view === "cockpit" ? "chase" : "cockpit");

      case "instrumentList": {
        const btn = $("#readout button"),
          full = $("#readout").classList.toggle("all");
        btn.setAttribute("aria-expanded", String(full));
        return sync();
      }
      case "cue":
        drawDetail = !drawDetail;
        return sync();
      case "play":
        choose(+k);
        go("missions");
        main.querySelector(".opFooter [data-op=build],.opFooter [data-op=open]")?.click();
        return;
      case "brief":
        choose(+k);
        return go("missions");

      case "preview":
        launch(
          {
            ...setup,
            ...(kit.status === "installed" ? hardwareData(kit.c) : {}),
            start: "runway",
            auto: false,
          },
          null,
          false,
        );
        s.stand = true;
        view("xray");
        toast("Press Resume for a live power check. Chase enters the runway.");
        break;

      case "panel":
        tab = k;
        station();
        break;
      case "help":
        help();
        break;

      case "menu":
        menu();
        break;
      case "close":
        close();
        break;
      case "mute":
        opt.muted = !opt.muted;
        Radio.mix(opt);
        save("opt", opt);
        header();
        if (modal === "System settings") settings();
        break;
      case "expand":
        if (document.fullscreenElement) document.exitFullscreen();
        else
          document.documentElement
            .requestFullscreen?.()
            .catch(() => toast("Use F11 to enter browser full screen."));
        break;
      case "settings":
        settings();
        break;
      case "pause":
        pause();
        break;
      case "toggle":
        change(k);
        break;
      case "rate": {
        let rates = s.bench ? [1, 2, 4, 8, 16, 0.5] : [2, 1, 0.5, 4, 8];
        rate = rates[(rates.indexOf(rate) + 1) % rates.length];
        sync();
        break;
      }
      case "branch":
        branchAt();
        break;
      case "latest":
        seek(s.rows.length - 1);
        index = -1;
        sync();
        break;
      case "end":
        if (archive) go("analysis");
        else debrief();
        break;
      case "reset":
        retry();
        break;
      case "reserve": return reserveMission();
      case "startReserve":
        return bench({...Thermo.base,flow:(+k===6?.006:.004),duration:150,reserveTest:true});
      case "seal":return sealReceiver();
      case "rigSetup":
        if(s.c.reserveTest)return go("bench");
        Object.assign(setup, s.c);
        if (setup.start === "bench") setup.start = "air";
        dialog(
          "Ground test setup",
          `<h2>Boundary conditions</h2>${fields("Pneumatics")}<div class="row">${button("close", "Cancel", "glass")}${button("go:bench", "Reset with settings", "hot")}</div>`,
        );
        break;
      case "center":
        Optics.reset();
        break;
      case "view":
        view(k);
        break;
      case "stop":
        airStop();
        break;
      case "inspect":
        inspect(!s.inspection);
        break;
    }
  }
  function airStop() {
    s.stop = (s.stop + 1) % 6;
    s.component = ["intake", "intake", "compressor", "heater", "turbine", "nozzle"][s.stop];
    tour = 0;
    sync();
  }
  document.addEventListener("pointerdown", (e) => {
    Radio.open(opt);
    const key = e.target.closest("[data-hold]")?.dataset.hold;
    if (key) {
      pressed[key] = true;
      e.target.setPointerCapture(e.pointerId);
    }
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b || b.disabled || b.closest(".vx-ui,.vl")) return;
    Radio.ping();
    action(b.dataset.act);
    if (document.activeElement === b && e.detail > 0) b.blur();
  });
  document.addEventListener("change", (e) => {
    const x = e.target;
    if (x.dataset.cfg) validateConfig(x);
    if (x.id === "camera") {
      view(x.value);
      x.blur();
    }
    if (x.dataset.u && x.type === "number") {
      if (index >= 0) return toast("Branch the recording to change targets.");
      const k = x.dataset.u,
        n = clamp(+x.value, +x.min, +x.max);
      s.u[k] = n / (k === "targetHeading" ? deg : 1);
      x.value = n;
      sync();
    }
  });
  document.addEventListener("input", (e) => {
    const x = e.target;
    if (x.id === "findpage") {
      const v = x.value.trim().toLowerCase();
      const picks = Object.keys(names)
        .filter((k) => (k + " " + names[k]).toLowerCase().includes(v))
        .map((k) => jump(k, icon(k) + names[k], "glass"))
        .concat(
          flights
            .filter((m) =>
              (pad(m.id) + " " + m.name + " " + m.topic + " " + m.source + " " + Center.names[m.id] + " " + Center.areas[Center.area(m.id)].slice(2,4).join(" ") + " " + Center.tasks[m.id] + " " + (m.id===13?"race car street":m.id===14?"boat":m.id===15?"moon lander":m.id>=10?"plane jet flight":"")).toLowerCase().includes(v),
            )
            .map((m) => button("brief:" + m.id, Center.glyph(Center.area(m.id))+m.name+icon("arrow"), "glass")),
        );
      $(".cmd").hidden = !!v;
      $("#found").innerHTML = v
        ? picks.join("") || "<p>No matches. Try “jet”, “piston” or “tank”.</p>"
        : "";
    }
    if (x.id === "seek") seek(+x.value);
    if (x.dataset.u && x.type === "range" && index < 0) {
      const k = x.dataset.u;
      if (k === "throttle") s.u.ap = false;
      s.u[k] = +x.value / 100;
      sync();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || globalThis.Course?.active) return;
    let k = e.key.toLowerCase();
    Radio.open(opt);
    if (k === "escape") {
      if (modal) {
        e.stopPropagation();
        close();
      } else if (page === "missions") {
        if(main.classList.contains("board")){e.preventDefault();e.stopPropagation();go("home");main.querySelector(".vPlay")?.focus({preventScroll:true})}
        return;
      }
      else if (page === "flight") pause();
      else if (page !== "home") go("home");
      return;
    }
    if(modal&&k==="tab"){
      const controls=[...sheet.querySelectorAll("button:not(:disabled), input, select, a[href], [tabindex='0']")].filter(x=>x.offsetParent&&x.tabIndex>=0);
      const at=controls.indexOf(document.activeElement);
      if(controls.length&&(at<0||(!e.shiftKey&&at===controls.length-1)||(e.shiftKey&&at===0))){
        e.preventDefault();controls[e.shiftKey?controls.length-1:0].focus();return;
      }
    }
    if (e.target.matches("select,input,textarea")) {
      if (k === "enter" && e.target.id === "findpage") return $("#found button")?.click();
      if (k === "enter") e.target.blur();
      if (k !== " " || e.target.type !== "range") return;
    }
    if (k === "m" && !e.repeat) {
      e.preventDefault();
      return menu();
    }
    if (modal) return;
    if (k === "h") return help();
    if (page === "home" && +k >= 1 && +k <= 6)
      return main.querySelector('[data-show="' + (+k - 1) + '"]')?.click();
    if (page !== "flight") return;
    if (k.startsWith("arrow") || k === " ") e.preventDefault();
    pressed[k] = true;
    if (e.repeat) return;
    if (k === " " || k === "p") return pause();

    let sw = { g: "gear", f: "flaps", i: "engine", z: "ap", c: "charge", v: "vent", r: "sensor" }[k];
    if (sw) return change(sw);
    if (s.bench) return;
    if (k === "x" || k === "j") return view(k === "x" ? "xray" : "engine");
    if (+k >= 1 && +k <= 6) view(Object.keys(views)[+k - 1]);
  });
  window.addEventListener("keyup", (e) => {
    delete pressed[e.key.toLowerCase()];
  });
  let drag = null;
  $("#stage").oncontextmenu = (e) => e.preventDefault();
  $("#stage").onpointerdown = (e) => {
    drag = { x: e.clientX, y: e.clientY, right: e.button === 2, n: 0 };
    e.target.setPointerCapture(e.pointerId);
  };
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    let x = e.clientX - drag.x,
      y = e.clientY - drag.y;
    drag.n += Math.abs(x) + Math.abs(y);
    drag.x = e.clientX;
    drag.y = e.clientY;
    Optics.drag(x, y, drag.right);
    dirty = true;
  });
  window.addEventListener("pointerup", (e) => {
    if (drag && drag.n < 5 && !drag.right && page === "flight") {
      let hit = Optics.pick(e.clientX, e.clientY - 60);
      if (hit && parts[hit]) {
        s.component = hit;
        view("isolate");
      }
    }
    drag = null;
    const key = e.target.closest?.("[data-hold]")?.dataset.hold;
    if (key) delete pressed[key];
  });
  window.addEventListener("pointercancel", () => {
    drag = null;
    pressed = {};
  });
  $("#stage").onwheel = (e) => {
    e.preventDefault();
    Optics.dolly(e.deltaY);
    dirty = true;
  };
  function controls(dt) {
    if (s.bench || s.stand) return;

    Handling.control(s.f, s.u, pressed, dt, s.c);
  }
  function tick(dt) {
    if (!s.running || page !== "flight") return;
    if (index >= 0) {
      let time = s.f.time + dt * rate + acc;
      let at = index;
      while (at < s.rows.length - 1 && s.rows[at + 1].time <= time) at++;
      if (at !== index) seek(at);
      acc = Math.max(0, time - s.f.time);
      s.running = at < s.rows.length - 1;
      if (!s.running) acc = 0;
      return;
    }
    acc += dt * rate;
    const h = 1 / 60,
      { f, u, c, m, p } = s;
    // Preserve the physical time step and give the operator a full real-time
    // cutoff window. Restoring the previous replay speed shortens the hold.
    if(s.bench && c.reserveTest && u.cut==null && !u.slowFrom && rate>1 && pressureAfterHold(f.d,c)>=570){
      u.slowFrom=rate;
      rate=1;
      acc=Math.min(acc,dt);
      Radio.ping("toggle");
    }
    while (acc >= h && s.running) {
      controls(h);
      if (s.stand) {
        u.ap = false;
        u.brake = 1;
        u.pitch = u.yaw = u.roll = 0;
      }
      Flight.step(f, c, u, h, Scenery.height);

      acc -= h;
      if(s.bench&&c.reserveTest&&u.cut==null&&f.time>=120-1e-7)sealReceiver();
      if (f.time >= s.next - 1e-8) snapshot();
      if (
        f.crash ||
        p?.result ||
        (s.bench && (f.time >= c.duration - 1e-7 || (c.reserveTest && u.cut!=null && f.time>=u.cut+30-1e-7))) ||
        (!m && !s.bench && c.goal > 0 && f.d.sampleTime >= c.goal)
      ) {
        snapshot();
        debrief(c.goal && f.d.sampleTime >= c.goal ? "Sampling goal met" : "");
        return;
      }
    }
  }
  function frame(now) {
    const dt = clamp((now - prev) / 1000, 0, 0.3);
    prev = now;
    if (!document.hidden) {
      tick(dt);
      if (page === "install") service(dt);
      if (s.view === "parcel" && page === "flight" && s.running) {
        tour += dt;
        if (tour > 3.8) airStop();
      }
      const due = now - lastUI >= 100 || dirty;
      if (due) {
        lastUI = now;
        sync();
        Radio.update(s.f, s.u, s.c, s.view, s.running, s.home);
      }
      if (
        (s.home || page === "flight" || page === "install") &&
        (dirty || (!modal && now - lastDraw >= (s.home ? 41 : opt.quality === "eco" ? 32 : 14)))
      ) {
        let diff = Math.min(0.18, (now - lastDraw) / 1000);
        lastDraw = now;
        Optics.draw(s, diff);
        Instruments.draw(s, now);

        dirty = false;
      }
    }
    requestAnimationFrame(frame);
  }
  window.addEventListener("resize", () => {
    dirty = true;
  });
  window.addEventListener("blur", () => {
    pressed = {};
    drag = null;
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      s.running = false;
      wasPlaying = false;
      pressed = {};
      Radio.quiet();
      sync();
    } else {
      prev = performance.now();
      dirty = true;
    }
  });
  window.addEventListener("pagehide", () => {
    logRun("Session closed");
  });
  if (parent !== window) {
    const send = (type, data) =>
      parent.postMessage({ isStreamlitMessage: true, type: "streamlit:" + type, ...data }, "*");
    window.addEventListener("message", (e) => {
      if (e.source === parent && e.data?.type === "streamlit:render" && e.data.args?.evidence)
        Object.assign(Evidence, e.data.args.evidence);
    });
    send("componentReady", { apiVersion: 1 });
    send("setFrameHeight", { height: 800 });
  }
  globalThis.VectorDeck = { s, go, view, tick, action, launch, seek, runs, records, kit, ready: () => !!db };
  go("home");
  $("#boot").remove();
  requestAnimationFrame(frame);
})();
