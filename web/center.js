/* A single catalogue supplies the home selector, board and next-mission sequence. */
globalThis.Center = (() => {
  const areas = [
    [
      "Engines & pistons",
      [13, 1, 2, 3],
      "Road",
      "V12 coupé",
      "Beat a 40 kW rival over 700 m without overheating.",
    ],
    [
      "Jet aircraft",
      [10, 11, 12],
      "Air",
      "VE–01",
      "Reach 650 K at the compressor outlet, then fly the course.",
    ],
    ["Waterjets", [14], "Marine", "Jetfoil", "Size the nozzle and drive through four buoy gates."],
    ["Lunar propulsion", [15], "Space", "Hopper", "Meter the gas flow for a soft landing on the pad."],
    [
      "Steam & power",
      [6, 4, 5],
      "Power",
      "Steam turbine",
      "Restore 40 MW while protecting the turbine and cooling loop.",
    ],
    ["Gas storage", [7, 8, 9], "Storage", "Air receiver", "Charge the shelter reserve for a cold start."],
  ];
  const units = [
    ["Single devices",[4,5,11,12,15]],
    ["Connected devices",[10,14]],
    ["Transient flow",[7,8,9]],
    ["Closed systems",[1,2,3,13]],
    ["Power cycles",[6]]
  ];
  const play = [
    ["Race or pilot", [13,10,11,12,14,15]],
    ["Run a plant", [6,4,5]],
    ["Operate a lift", [1,2,3]],
    ["Fill a tank", [7,8,9]],
  ];
  const mode={system:areas,play,topic:units};
  const tasks=["","Open the hangar door","Level the runway","Raise the deck lift","Keep the river cool","De-ice the runway","Restore the power","Charge the reserve","Refill the cabin supply","Power the launch tank","Clear the ridge","Keep the intake clear","Reach full thrust","Beat the orange car","Reach the beacon","Land on the pad"];
  const action=(id,built)=> built? (id===13?"Tune engine":id>=10?"Tune "+["intake","diffuser","nozzle","","waterjet","thruster"][id-10]:"Start system")
    : "Build "+["","piston","lift","lift","condenser","mixer","plant","tank","tank","tank","intake","diffuser","nozzle","engine","waterjet","thruster"][id];
  const pad = (i) => String(i).padStart(2, "0"),
    area = (id) => areas.findIndex((a) => a[1].includes(id)),
    item = (id) => ExamCases.find((c) => c.id === id);
  const names = [
    "",
    "Door piston",
    "Spring lift",
    "Steam piston",
    "Condenser",
    "Mixer",
    "Rankine plant",
    "Air tank",
    "Oxygen tank",
    "Heated tank",
    "Compressor",
    "Diffuser",
    "Gas nozzle",
    "V12 engine",
    "Pump & jet",
    "Thruster",
  ];
  const metric = [
    "",
    "18 kJ",
    "700 kPa",
    "600 kPa",
    "10 K",
    "x = 0.80",
    "40 MW",
    "COLD START",
    "O₂",
    "550 K",
    "650 K",
    "5 kJ/kg",
    "2,139 m/s",
    "700 m",
    "210 m",
    "24 s",
  ];
  function photo(id) {
    return `<div class="vProduct sample${areas[area(id)][1][0]}" role="img" aria-label="${areas[area(id)][3]}"></div>`;
  }
  const sigils = [
    "M2 15v-4l4-1 4-4h7l3 4 2 1v4h-2M8 15h8M6 10h14M8 15a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
    "M12 2l2 8 8 6-8-2 1 5 2 2-5-1-5 1 2-2 1-5-8 2 8-6z",
    "M2 11h20l-5 6H6z M6 11l3-5h5l4 5M3 20h17",
    "M8 4h8l2 6-2 4H8l-2-4z M8 12l-5 8h4M16 12l5 8h-4M11 14l-1 4h4l-1-4M9 8h6",
    "M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M14 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0M12 10l2-7m-2 11-2 7m4-9 7 2m-11-2-7-2",
    "M6 7h12a4 4 0 0 1 4 4v2a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4v-2a4 4 0 0 1 4-4z M7 7v12M17 7v12M12 7V4M10 4h4",
  ];
  const glyph = (j) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${sigils[j]}"/></svg>`;
  function hub(main, { records, selection, jump, button, icon, blocked, chooseMission, quality, installed }) {
    let view = 0,
      j = area(selection.id),
      id = selection.id,
      raf;
    const $ = (q) => main.querySelector(q);
    main.innerHTML = `<div class="hq v6Hub">
   <section class="hqPanel">
  
    <div class="hqTitle"><h1>VECTOR</h1></div>
    <div class="hqAll">${jump("missions", `All missions <small>${pad(Object.keys(records).length)} / 15</small>${icon("arrow")}`)}</div>
    <div class="hqFeatured">
    ${areas.map(([name, group], k) => `<button data-show="${k}">${glyph(k)}<b>${name}</b><span>${group.filter((n) => records[n]).length} / ${group.length}</span></button>`).join("")}</div>
    <div class="hqExtra">${jump("professor", icon("help") + "Air lab tour")}${button("settings", icon("settings") + "Settings")}</div>
   </section>
   <section class="hqView"><div class="vBackdrop"></div><div class="vDeck"></div><div class="vHero"></div>
    <div class="vFeature"><button class="rotateModel" title="Drag the model to rotate, or use left and right on this button" hidden><svg viewBox="0 0 24 24"><path d="M14 7c4.6.4 8 2.3 8 5 0 3-4.5 5-10 5S2 15 2 12c0-2.6 3.1-4.6 8-5M6 4l4 3-4 4"/></svg><span>Rotate</span></button><div class="finHost" hidden></div><span class="component"></span><div class="vChoose"><button data-lens="0">Overview</button><button data-lens="1">Cutaway</button></div></div>
    <div class="vVisual"></div>
    <div class="vAdvance"><div class="vCounter"></div><div class="vOther"></div></div>
    <div class="hqInfo" aria-live="polite"></div>
   </section></div>`;
    const palette=Finishes.attach($(".finHost"),()=>j,()=>preview());
    function preview(){
      const node=$(".vVisual"),top=areas[j][1][0];
      Turntable.clear();
      node.innerHTML=photo(id);
      if(j<4)node.querySelector(".vProduct").dataset.paint=Finishes.get(j).id;
      $(".rotateModel span").textContent="Rotate";
      Turntable.attach(node,top,$(".rotateModel"),()=>quality()!=="lite");
    }
    function choose(k, mission, manual = false) {
      cancelAnimationFrame(raf);
      Turntable.clear();
      j = k;
      const [title, ids, code, equipment, goal] = areas[j];
      id = mission ?? ids[0];
      if (!manual) view = id === ids[0] ? 0 : 1;
      chooseMission(id);
      const c = item(id),
        i = ids.indexOf(id),
        showCut = view === 1;
      main.querySelectorAll("[data-show]").forEach((b, n) => b.setAttribute("aria-pressed", String(n === j)));
      main
        .querySelectorAll("[data-lens]")
        .forEach((b, n) => b.setAttribute("aria-pressed", String(n === view)));
      const spin=$(".rotateModel");
      spin.hidden=true;
      $(".component").textContent=showCut?names[id]:"";
      $(".component").hidden=!showCut;
      $(".vHero").textContent=["V12","VE–01","JET","LUNA","40 MW","AIR"][j];
      $(".hqView").classList.toggle("isCut", showCut);
      $(".vCounter").innerHTML=ids.length>1?
        `<span>${i+1} <em>/ ${ids.length}</em></span>${ids.map(n=>`<button title="${item(n).name}" aria-label="${item(n).name}" data-slide="${n}" aria-pressed="${n===id}"><i></i></button>`).join("")}`:
        `<span class="vLimit">${id===14?"210 m · 22 s":"24 s to land"}</span>`;
      $(".vOther").innerHTML=ids.length>1?
        `<button aria-label="Previous mission" data-slide="${ids[(i+ids.length-1)%ids.length]}">${icon("arrow")}</button><button aria-label="Next mission" data-slide="${ids[(i+1)%ids.length]}">${icon("arrow")}</button>`:"";
      main.querySelectorAll("[data-slide]").forEach(b=>b.onclick=(e)=>{
        const focus=b.getAttribute("aria-label");
        choose(j,+b.dataset.slide);
        if(e.detail===0)main.querySelector(`[data-slide][aria-label="${focus}"]`)?.focus({preventScroll:true});
      });
      const record=records[id];
      $(".hqInfo").innerHTML=`<div><h2>${c.name}</h2><p>${i===0?goal:c.story}</p></div>
        <div class="vActions">${button("play:"+id,action(id,!!installed[id])+icon("arrow"),"vPlay")}
        ${button("brief:"+id,"Mission brief"+(record?" · "+record.score:""),"vBrief")}</div>`;
      const v=$(".vVisual");
      palette.update(!showCut && j<4);
      if(!showCut){preview();return;}
      v.innerHTML = `<canvas width="1520" height="780" aria-label="${names[id]}"></canvas>`;
      const ctx = $(".vVisual canvas").getContext("2d"),
        a = c.stages[0],
        st = id === 14 ? 1 : 0,
        r =
          id === 13
            ? Sprint.motor({ pressure: 2.2, volume: 50, rate: 17 })
            : st
              ? { ...c.stages[1].solve(c.stages[1].start, [a.solve(a.start, [])]), x: c.stages[1].start }
              : { ...a.solve(a.start, []), x: a.start };
      let last = -100;
      function update(now) {
        if (now - last >= 40 && !blocked() && !document.hidden) {
          last = now;
          ctx.save();
          ctx.setTransform(2, 0, 0, 2, 0, 0);
          ctx.clearRect(0, 0, 760, 390);
          if (id === 13) drawMotor(ctx, r, now / 1000);
          else
            (id === 14
              ? drawBoat
              : id === 15
                ? drawLander
                : id === 6
                  ? drawCycle
                  : id > 9
                    ? drawDuct
                    : id <= 3 || id >= 7
                      ? drawVessel
                      : drawPlant)(ctx, c, st, r, now / 1000);
          ctx.restore();
        }
        raf = requestAnimationFrame(update);
      }
      update(performance.now());
    }
    main.querySelectorAll("[data-show]").forEach(
      (b, i) =>
        (b.onclick = () => {
          view = 0;
          choose(i);
        }),
    );
    main.querySelectorAll("[data-lens]").forEach(
      (b, i) =>
        (b.onclick = () => {
          view = i;
          choose(j, id, true);
        }),
    );
    choose(j,id);
    function keys(e){
      if(blocked()||e.altKey||e.ctrlKey||e.metaKey||e.target.matches("input,select,textarea"))return;
      const k=e.key;
      if(k==="Enter"&&(!e.target.closest('button')||e.target.closest('[data-show][aria-pressed="true"]'))){
        e.preventDefault(); if(!e.repeat)$(".vPlay").click();return
      }
      if(!k.startsWith("Arrow"))return;
      if(e.target.closest("#mast,.hqExtra,.hqAll,.vActions"))return;
      e.preventDefault();
      if(k==="ArrowDown"||k==="ArrowUp"){
        const n=(j+areas.length+(k==="ArrowUp"?-1:1))%areas.length;
        choose(n);main.querySelector(`[data-show="${n}"]`).focus({preventScroll:true});
      }else if(e.target.closest("[data-lens]")){
        const b=main.querySelector(`[data-lens="${1-view}"]`);b.click();b.focus();
      }else{
        const ids=areas[j][1],i=ids.indexOf(id);
        if(ids.length>1){
          const focus=e.target.closest("[data-slide]")?.getAttribute("aria-label");
          choose(j,ids[(i+ids.length+(k==="ArrowLeft"?-1:1))%ids.length]);
          if(focus)main.querySelector(`[data-slide][aria-label="${focus}"]`)?.focus({preventScroll:true});
        }
      }
    }
    window.addEventListener("keydown",keys);
    return ()=>{palette.dispose();window.removeEventListener("keydown",keys);cancelAnimationFrame(raf);Turntable.clear()};

  }
  return { areas, units, mode, pad, area, item, photo, names, metric, glyph, hub, action, tasks };
})();
