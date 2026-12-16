/* Mission studies. Saved readings stay at recorder precision. For each hypothetical
   setting, replay the stage functions in order using A's remaining controls. */
globalThis.MissionStudies = (() => {
  const esc=v=>String(v??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[x]);
  const num=v=>Number.isFinite(v);
  const fmt=(v,n=2)=>num(v)?v.toFixed(n):"—";
  const sign=(v,n=2)=>num(v)?(v>0?"+":"")+fmt(v,n):"—";
  const precision=s=>(String(s.step).split(".")[1]||"").length;
  const carInputs=[
    {input:"Peak pressure",unit:"MPa",min:1.8,max:4.8,step:.1},
    {input:"Clearance",unit:"cm³",min:35,max:85,step:1},
    {input:"Governor",unit:"strokes/s",min:15,max:35,step:1}
  ];
  const ideas=[
    "",
    "How much work can the door cylinder deliver at a lower charge?",
    "Where does the spring lift run out of travel?",
    "How does the initial steam volume change lift work?",
    "Can more river water compensate for a pump outage?",
    "How does liquid flow change the steam fraction after mixing?",
    "How much extra cooling does the turbine need at higher steam flow?",
    "How much pressure survives cooling in the sealed tank?",
    "Which shutoff temperature closes the tank energy balance?",
    "What happens to the sealed gas when the heater supplies less energy?",
    "How does a higher mass flow affect the compressor discharge temperature?",
    "Which probe speed makes the energy and continuity estimates agree?",
    "How sensitive is nozzle flow to a change in port area?",
    "How much wheel power can the cooler sustain at full throttle?",
    "Why does widening the nozzle eventually reduce thrust?",
    "How does the gas flow change the lander’s full thrust?"
  ];
  // Two inputs can share a display label. Preserve stage order in the table and CSV.
  const defaults=[null,[0,1],[1,1],[0,2],[1,2],[1,1],[1,2],[0,1],[1,1],[1,2],
    [0,2],[1,1],[2,2],[0,1],[1,1],[1,1]];
  function solve(c,xs){
    if(c.id===13){
      const [pressure,volume,rate]=xs;
      const m=Sprint.motor({pressure,volume,rate});
      const loss=m.power*12*.18;
      const heat=loss-8.6;
      const ok=m.wheels>40;
      const note=heat>0 ? fmt(86.1/heat,1)+" s to the heat limit at full throttle." :
        "The cooler can reject the full heat load.";
      return [
        {value:m.work,label:"Work per stroke",unit:"J",digits:1,
          law:"W = (P₁V₁ − P₂V₂) / 0.5",sub:"P₂ = "+fmt(m.p2,5)+" MPa at 1,200 cm³",
          note:"Cylinder work before transmission losses."},
        {value:m.wheels,label:"Wheel power",unit:"kW",digits:1,
          law:"P = 12 × 0.82 × W × f / 1000",
          sub:"12 × 0.82 × "+fmt(m.work,2)+" × "+rate+" / 1000",
          note:(ok?"Above":"At or below")+" the rival’s 40 kW. "+fmt(loss,1)+" kW of heat against 8.6 kW of cooling. "+note}
      ];
    }
    const rows=[];
    xs.forEach((x,i)=>{
      const row=c.stages[i].solve(x,rows);
      row.x=x;
      rows.push(row);
    });
    return rows;
  }
  function read(c,t){
    const car=c.id===13, spec=car?carInputs:c.stages, xs=[], ys=[];
    // Earlier builds stored formatted pairs, with only partial pairs after a timeout.
    for(let i=0;i<spec.length;i++){
      const x=t.setup?.[i]??parseFloat(t.values?.[car?i:2*i]?.[1]);
      if(!num(x)||x<spec[i].min||x>spec[i].max)break;
      xs.push(x);
      if(!car||i<2)ys.push(parseFloat(t.values?.[car?3+i:2*i+1]?.[1]));
    }
    return {t,xs,ys,usable:car?xs.length===3:xs.length>0};
  }
  // Only compare compatible mission settings. Each study makes one additional
  // assumption explicit and holds the two records fixed while a shared input varies.
  const links=[[1,13],[2,13],[3,13],[4,6],[4,5],[6,5],[7,9],[7,8],[8,9],[10,11],[10,14],[12,15]];
  function sharedExperiment(records) {
    const ids=Object.keys(records).map(Number), has=i=>ids.includes(i);
    const names=ids.map(i=>records[i].name);
    const row=i=>records[i].rows.at(-1);
    // The lift work and the engine power use kJ and kW. No time is inferred
    // from the five-second view of the lift.
    if(has(13)){
      const i=ids[0],w=i===2?row(i).work:row(i).value,p=row(13).value;
      return {question:"How fast could the V12 supply the lift work?",
        desc:names[0]+" needs "+fmt(w,2)+" kJ. The V12 delivers "+fmt(p,2)+" kW at the wheels. Assume steady full power through an additional lift drive. This is an energy estimate only.",
        law:"t = W / (η P)     ·     P lost = (1 − η) P", label:"Lift drive efficiency",range:[40,100,1,85],unit:"%",
        outputs:["Minimum time · s","Drive loss · kW"],calc:x=>[w/(p*x/100),p*(1-x/100)]};
    }
    if(has(4)||has(6)){
      const load=ids.map(i=>i===4?records[4].rows[1].heat:i===6?row(6).rejectedMW*1000:
        (row(5).flow+row(5).water)*(row(5).hout-1008.41));
      const supply=has(4)?records[4].rows[1].water:row(6).water;
      return {question:"Could the same cooling loop handle either load?",
        desc:names.map((n,j)=>n+" rejects "+fmt(load[j]/1000,2)+" MW").join(". ")+". "+
        (has(5)?"For Ice Line, condense the mixed stream to saturated liquid at 3 MPa. ":"")+
        "Compare the required flows with "+fmt(supply,1)+" kg/s from "+(has(4)?"River Watch before its pump trip.":"Black Start."),
        law:"ṁw = Q̇ / (4.18 ΔT)",label:"Allowed water temperature rise",range:[5,20,.5,10],unit:"K",
        outputs:names.map(n=>n+" · kg/s"),calc:x=>load.map(q=>q/(4.18*x)),threshold:supply};
    }
    if(has(7)||has(8)){
      const hot=ids.map(i=>i===7?records[i].rows[0]:i===9?records[i].rows[1]:row(i));
      return {question:"What pressure would each sealed tank keep?",
        desc:names.map((n,j)=>n+" starts at "+fmt(hot[j].pressure,1)+" kPa and "+fmt(hot[j].temperature,1)+" K").join(". ")+". Keep each gas sealed in its own rigid vessel and bring both to the same temperature.",
        law:"P₃ = P₂ T₃ / T₂",label:"Final gas temperature",range:[260,370,1,300],unit:"K",
        outputs:names.map(n=>n+" · kPa"),calc:x=>hot.map(h=>h.pressure*x/h.temperature)};
    }
    if(has(11)){
      const flow=[records[10].rows[0].flow,row(11).flow],heater=records[11].xs[0];
      return {question:"Which airflow would the same heater warm more?",
        desc:"Intake Surge moves "+fmt(flow[0],2)+" kg/s and Thin Air moves "+fmt(flow[1],2)+" kg/s. Apply a fraction of the recorded "+fmt(heater,1)+" kW heater to each stream. Compare only the heating contribution at fixed velocities.",
        law:"ΔT = Q̇ / (ṁ cₚ)     ·     cₚ = 1.004 kJ/(kg K)",label:"Heater command",range:[0,100,1,100],unit:"%",
        outputs:names.map(n=>n+" · K"),calc:x=>flow.map(m=>heater*x/(100*m*1.004))};
    }
    if(has(14)){
      const power=[row(10).shaft,records[14].rows[0].watts/1000];
      return {question:"How much electrical power would the two drives draw?",
        desc:"At the recorded settings, the compressor needs "+fmt(power[0],2)+" kW at its shaft and the tower pump needs "+fmt(power[1],2)+" kW. Keep shaft demand fixed and give each drive the same motor efficiency.",
        law:"P electric = P shaft / η",label:"Motor efficiency",range:[65,100,1,95],unit:"%",
        outputs:names.map(n=>n+" · kW"),calc:x=>power.map(p=>p*100/x)};
    }
    const exit=[row(12),row(15)],area=[records[12].xs[2]/10000,row(15).area];
    return {question:"How much thrust does vacuum add?",
      desc:"Frost Line uses a "+fmt(area[0]*10000,2)+" cm² port and Lunar Hopper uses "+fmt(area[1]*10000,2)+" cm². Hold the recorded exit states fixed at 120 kPa. Change only the surroundings.",
      law:"F = ṁV₂ + (P₂ − Pₐ) A₂     ·     pressure in Pa",label:"Ambient pressure",range:[0,120,1,0],unit:"kPa",
      outputs:names.map(n=>n+" · N"),calc:x=>exit.map((s,j)=>s.flow*s.outSpeed+(120-x)*1000*area[j])};
  }
  function pairedStudy(slot,A,c,recent,byId,date){
    const ids=links.filter(p=>p.includes(c.id)).map(p=>p.find(id=>id!==c.id));
    const complete=(m,r)=>r.t.complete&&r.xs.length===(m.id===13?3:m.stages.length);
    if(!ids.length||!complete(c,A))return;
    const sources=ids.flatMap(id=>recent.filter(t=>t?.id===id).map(t=>read(byId(id),t)).filter(r=>complete(byId(id),r)));
    if(!sources.length)return;
    const solveRun=(m,r)=>({rows:solve(m,r.xs),xs:r.xs,name:m.name,when:r.t.when});
    slot.hidden=false;
    slot.innerHTML=`<summary>Compare with another mission</summary><div class="msCross">
      <div><label>Pair run A with<select aria-label="Other mission recording">${sources.map((r,j)=>`<option value="${j}">${esc(byId(r.t.id).name)} · ${esc(date(r.t))}</option>`).join("")}</select></label>
      <h3></h3><p></p><div class="msLaw"></div></div>
      <div><label class="msControl"><span></span><output></output></label><input type="range">
      <div class="msResults" aria-live="polite"></div><button type="button">Export predictions ↓</button></div></div>`;
    const q=s=>slot.querySelector(s),sel=q("select"),slider=q("input");
    const renderPair=()=>{
      const B=sources[+sel.value],bid=B.t.id;
      const pair={[c.id]:solveRun(c,A),[bid]:solveRun(byId(bid),B)};
      const m=sharedExperiment(pair);
      const [min,max,step,start]=m.range;
      q("h3").textContent=m.question;q("p").textContent=m.desc;q(".msLaw").textContent=m.law;
      q(".msControl span").textContent=m.label;
      slider.setAttribute("aria-label",m.label+" in "+m.unit);
      Object.assign(slider,{min,max,step,value:start});
      const update=()=>{
        const x=+slider.value,vals=m.calc(x);
        q("output").textContent=x+" "+m.unit;
        slider.setAttribute("aria-valuetext",q("output").textContent);
        q(".msResults").innerHTML=vals.map((v,j)=>`<div><span>${esc(m.outputs[j])}</span>
          <strong>${fmt(v,2)}</strong>${m.threshold?`<small>${v>m.threshold?"Flow short":"Within flow"}</small>`:""}</div>`).join("");
      };
      slider.oninput=update;update();
      q("button").onclick=()=>{
        const describe=(id,xs)=>(id===13?carInputs:byId(id).stages).map((p,i)=>p.input+" "+xs[i]+" "+p.unit).join(" | ").replace(/,/g," ");
        const out=[["source","A","A_time_ms","A_inputs","paired","paired_time_ms","paired_inputs",m.label+" ("+m.unit+")",...m.outputs]];
        for(let x=min;x<=max;x+=step)out.push(["predicted",c.name,Number(A.t.when),describe(c.id,A.xs),pair[bid].name,Number(B.t.when),describe(bid,B.xs),x,...m.calc(x)]);
        const link=document.createElement("a");
        link.href=URL.createObjectURL(new Blob(["\ufeff",out.map(row=>row.join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
        link.download="VECTOR_"+c.id+"_"+bid+"_predictions.csv";link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),5000);
      };
    };
    sel.onchange=renderPair;renderPair();
  }
  function mount(el,{recent=[],id,go,choose,preferred}){
    const missions=globalThis.ExamCases;
    const byId=i=>missions.find(c=>c.id===i);
    let c=byId(+id)||byId(recent[0]?.id)||missions[0];
    let runs,a,b,ix,iy,probe,baseline,inputs;
    let observer,plot;
    const root=document.createElement("section");
    root.className="msWorkspace";
    root.setAttribute("aria-label","Mission studies");
    el.replaceChildren(root);
    const $=s=>root.querySelector(s);
    const option=(v,name,sel)=>`<option value="${v}" ${sel?"selected":""}>${esc(name)}</option>`;
    const count=i=>recent.filter(t=>t?.id===i).length;
    root.innerHTML=`<div class="msWrap">
      <header class="msHead"><h1>Mission studies</h1>
        <button data-study-air>Air rig →</button><button data-study-check>Checks →</button>
        <select id="msMission" aria-label="Study mission">
        ${Center.areas.map(([name,ids])=>`<optgroup label="${esc(name)}">${ids.map(i=>option(i,byId(i).name+(count(i)?"  ·  "+count(i):""),i===c.id)).join("")}</optgroup>`).join("")}
        </select><button class="msPrimary" data-study-open>Open mission →</button>
      </header>
      <div class="msBody"></div></div>`;
    $("[data-study-air]").onclick=()=>go("investigations");
    $("[data-study-check]").onclick=()=>go("validation");
    $("[data-study-open]").onclick=()=>choose(c.id);
    $("#msMission").onchange=e=>load(+e.target.value);
    const date=t=>new Date(t.when).toLocaleString([],{
      month:"short",day:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit"
    });
    const result=t=>t.complete===false?"Timed out":t.win?"Passed":"Failed";
    const tag=(r,i)=>`Run ${runs.length-i} · ${date(r.t)}`;
    const readingKeys=(A,B)=>[...new Set([...Object.keys(A?.t.readings||{}),...Object.keys(B?.t.readings||{})])];
    const release=()=>{observer?.disconnect();plot=null};
    function load(id){
      c=byId(id);
      $("#msMission").value=id;
      runs=recent.filter(t=>t?.id===id).map(t=>read(c,t));
      a=Math.max(0,runs.findIndex(r=>r.t===preferred));
      b=runs.length<2?-1:(a+1<runs.length?a+1:0);
      preferred=null;
      render();
    }
    function empty(){
      const others=missions.filter(m=>m.id!==c.id&&count(m.id));
      $(".msBody").innerHTML=`<div class="msEmpty">
        <div class="msEmblem">${Center.glyph(Center.area(c.id))}</div>
        <div><small>${esc(c.topic)}</small><h2>${esc(ideas[c.id])}</h2>
        <p>No recorded trials for ${esc(c.name)}. Finish one attempt to test a setting here. Run it again to compare the results.</p>
        <button class="msPrimary" data-study-start>Start ${esc(c.name)} →</button></div></div>
        ${others.length?`<section class="msOthers"><h3>Available recordings</h3>
        ${others.map(m=>`<button data-ms-id="${m.id}">${esc(m.name)} <b>${count(m.id)}</b></button>`).join("")}</section>`:""}`;
      $("[data-study-start]").onclick=()=>choose(c.id);
      root.querySelectorAll("[data-ms-id]").forEach(btn=>btn.onclick=()=>load(+btn.dataset.msId));
    }
    function render(keep=false){
      release();
      if(!runs.length)return empty();
      const A=runs[a],B=runs[b];
      inputs=(c.id===13?carInputs:c.stages).slice(0,A.xs.length);
      baseline=A.usable?solve(c,A.xs):[];
      if(!keep)[ix,iy]=defaults[c.id];
      ix=Math.max(0,Math.min(ix,inputs.length-1));
      iy=Math.max(0,Math.min(iy,baseline.length-1));
      probe=A.xs[ix];
      const pick=(which,n)=>`<div class="msRun ms${which}">
        <label><b>${which}</b><select aria-label="Recording ${which}" id="ms${which}">
          ${runs.map((r,j)=>which==="B"&&j===a?"":option(j,tag(r,j),j===n)).join("")}
        </select></label>
        <div class="msState"><strong>${result(runs[n].t)}</strong>
          ${num(runs[n].t.score)?`<span>${runs[n].t.score} pts</span>`:""}
          ${num(runs[n].t.time)?`<span>${fmt(runs[n].t.time)} s</span>`:""}</div>
        <p>${esc(runs[n].t.feedback)}</p></div>`;
      $(".msBody").innerHTML=`<h2 class="msQuestion">${esc(ideas[c.id])}</h2>
       <div class="msLayout"><aside class="msRecords">
        <div class="msRecordHead"><h3>Recorded trials</h3><button data-study-export title="Download selected recordings and the full model sweep">CSV ↓</button></div>
        ${pick("A",a)}${B?pick("B",b):`<p>Repeat this mission to compare another recording.</p>`}
        <div class="msHistory"></div>
        ${[13,6,10,7].includes(c.id)&&runs.some(r=>r.t.complete)?`<button class="msRelated">Test ${({13:"stroke work",6:"another cycle",10:"two-stage compression",7:"a second tank"})[c.id]} with the latest run →</button>`:""}
       </aside>
       <div class="msModel">${A.usable?`<div class="msChoices">
        <label>Vary<select id="msInput">${inputs.map((s,i)=>option(i,s.input+" · "+s.unit,i===ix)).join("")}</select></label>
        <label>Observe<select id="msOutput"></select></label></div>
        <div class="msProbe"><div><span>Prediction</span><strong></strong></div><p></p>
          <div class="msNumber"><label><input type="number" id="msExact"><em></em></label>
          <button data-study-reset>Reset to A</button></div></div>
        <div class="msChart"></div>
        <div class="msAdjust"><input type="range" id="msRange"></div>
        <div class="msKey"><span><i></i>Model</span><span class="msA">● Run A</span><span class="msB">◆ Run B</span><em></em></div>
        <div class="msRead"><strong></strong><span></span><p></p></div>`:
        `<p>This recording has no reusable settings. Select a different run or finish another attempt.</p>`}</div>
        <details class="msPair" hidden></details><section class="msCompare"></section></div>`;
      pairedStudy($(".msPair"),A,c,recent,byId,date);
      if($(".msRelated"))$(".msRelated").onclick=()=>go("facility",{name:c.name,station:({13:0,6:5,10:4,7:8})[c.id]});
      $("#msA").onchange=e=>{
        const old=a;a=+e.target.value;if(b===a)b=old;
        render(true);$("#msA").focus({preventScroll:true});
      };
      if(B)$("#msB").onchange=e=>{b=+e.target.value;render(true);$("#msB").focus({preventScroll:true})};
      $("[data-study-export]").onclick=download;
      if(!A.usable){$("[data-study-export]").disabled=true;return}
      const range=$("#msRange");
      $("#msInput").onchange=e=>{
        ix=+e.target.value;probe=A.xs[ix];
        if(c.id!==13)iy=ix;
        else if(ix===2)iy=1;
        refresh();
      };
      $("#msOutput").onchange=e=>{iy=+e.target.value;refresh()};
      $("[data-study-reset]").onclick=()=>setProbe(A.xs[ix]);
      range.oninput=()=>setProbe(+range.value);
      const exact=$("#msExact");
      exact.onchange=()=>setProbe(num(exact.valueAsNumber)?exact.valueAsNumber:probe);
      exact.onkeydown=e=>{
        if(e.key==="Enter"){e.preventDefault();exact.onchange();exact.blur()}
      };
      const chart=$(".msChart");
      chart.onpointerdown=e=>{
        if(e.button!==0)return;
        chart.setPointerCapture(e.pointerId);
        atPointer(e);
      };
      chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))atPointer(e)};
      function atPointer(e){
        if(!plot)return;
        const f=(e.clientX-chart.getBoundingClientRect().left-plot.left)/plot.width;
        const s=inputs[ix];
        setProbe(s.min+f*(s.max-s.min));
      }
      refresh();
      observer=new ResizeObserver(()=>{if(chart.isConnected)draw()});
      observer.observe(chart);
    }
    function prediction(v){
      const xs=runs[a].xs.slice();xs[ix]=v;
      return solve(c,xs);
    }
    function inputAt(j){const s=inputs[ix];return Calibration.snap(s.min+j*s.step,s)}
    function steps(){const s=inputs[ix];return Math.round((s.max-s.min)/s.step)}
    function measured(r){return !!r&&num(r.xs[ix])&&num(r.ys[iy])}
    function refresh(){
      const s=inputs[ix], A=runs[a],B=runs[b],car=c.id===13;
      const label=(r,i)=>r.label+(baseline.some((z,j)=>i!==j&&z.label===r.label)?" · "+(i+1):"");
      $("#msOutput").innerHTML=baseline.map((r,i)=>{
        if(car?(ix===2&&i===0):i<ix)return "";
        return option(i,label(r,i)+" · "+r.unit,i===iy);
      }).join("");
      const range=$("#msRange");
      range.min=s.min;range.max=s.max;range.step=s.step;
      range.setAttribute("aria-label","Predicted "+s.input+" in "+s.unit);
      const exact=$("#msExact");
      exact.min=s.min;exact.max=s.max;exact.step=s.step;
      exact.setAttribute("aria-label",s.input+" in "+s.unit);
      $(".msNumber em").textContent=s.unit;
      let note="Only "+s.input.toLowerCase()+" varies from run A.";
      if(A.xs.length<c.stages.length)note="Partial run. Only the recorded stages are shown.";
      else if(measured(B)&&A.xs.some((x,i)=>i!==ix&&num(B.xs[i])&&x!==B.xs[i]))
        note="Other settings also changed in B.";
      $(".msKey em").textContent=note;
      $(".msKey .msA").hidden=!measured(A);
      $(".msKey .msB").hidden=!measured(B);
      const val=(v,d)=>num(v)?fmt(v,d):"—";
      const row=(name,unit,v,w,d,active)=>`<tr ${active?'class="msPick"':""}>
        <th scope="row">${esc(name)} <span>${esc(unit)}</span></th><td>${val(v,d)}</td>
        ${B?`<td>${val(w,d)}</td><td>${num(w)&&num(v)?sign(+(v-w).toFixed(d),d):"—"}</td>`:""}</tr>`;
      const outcomes=readingKeys(A,B);
      const recorded=outcomes.length?`<thead><tr><th>Outcome</th><th class="msA">A</th>${B?'<th class="msB">B</th><th>A − B</th>':""}</tr></thead>
        <tbody>${outcomes.map(name=>{
          const v=A.t.readings?.[name],w=B?.t.readings?.[name];
          const d=Math.min(4,Math.max(...[v,w].map(x=>(String(x).split(".")[1]||"").length)));
          return row(name,"",v,w,d,false);
        }).join("")}</tbody>`:"";
      $(".msCompare").innerHTML=`<table>
        <caption>Recorded settings and readings</caption>
        <thead><tr><th>Setting</th><th class="msA">A</th>${B?'<th class="msB">B</th><th>A − B</th>':""}</tr></thead>
        <tbody>${inputs.map((p,i)=>row(p.input,p.unit,A.xs[i],B?.xs[i],precision(p),i===ix)).join("")}</tbody>
        <thead><tr><th>Reading</th><th class="msA">A</th>${B?'<th class="msB">B</th><th>A − B</th>':""}</tr></thead>
        <tbody>${baseline.map((p,i)=>row(label(p,i),p.unit,A.ys[i],B?.ys[i],p.digits??2,i===iy)).join("")}</tbody>${recorded}</table>`;
      history();
      draw();
    }
    function history(){
      const box=$(".msHistory"),r=baseline[iy];
      const points=runs.map((s,j)=>({j,y:s.ys[iy]})).filter(p=>num(p.y)).reverse();
      if(points.length<2){box.replaceChildren();return}
      const ys=points.map(p=>p.y),lo=Math.min(...ys),span=Math.max(...ys)-lo;
      box.innerHTML=`<div><span>${esc(r.label)} · ${esc(r.unit)}</span><output></output></div>
        <div class="msDots" aria-label="Choose run A">
          ${points.map(({j,y})=>`<button data-trial="${j}" class="${j===a?"msA":j===b?"msB":""}"
             aria-pressed="${j===a}" aria-label="Run ${runs.length-j} · ${fmt(y,r.digits)} ${esc(r.unit)}">
             <i style="height:${span?12+76*(y-lo)/span:50}%"></i></button>`).join("")}
        </div><div><span>First</span><span>Latest</span></div>`;
      const display=j=>box.querySelector("output").textContent="Run "+(runs.length-j)+" · "+fmt(runs[j].ys[iy],r.digits);
      display(a);
      box.querySelectorAll("button").forEach(button=>{
        const j=+button.dataset.trial;
        button.onpointerenter=button.onfocus=()=>display(j);
        button.onpointerleave=button.onblur=()=>display(a);
        button.onclick=()=>{
          $("#msA").value=j;$("#msA").dispatchEvent(new Event("change"));
          $('[data-trial="'+j+'"]')?.focus({preventScroll:true});
        };
      });
    }
    function draw(){
      const chart=$(".msChart");
      const W=chart.clientWidth,H=chart.clientHeight;
      if(!W||!H)return;
      const s=inputs[ix],r=baseline[iy];
      const n=steps(),count=Math.min(200,n);
      const records=[runs[a],runs[b]].filter(measured);
      const samples=Array.from({length:count+1},(_,j)=>inputAt(Math.round(j*n/count)));
      samples.push(runs[a].xs[ix]);samples.sort((u,v)=>u-v);
      const curve=samples.map(x=>[x,prediction(x)[iy].value]);
      const ys=curve.map(p=>p[1]).concat(records.map(p=>p.ys[iy])).filter(num);
      const low=Math.min(...ys),high=Math.max(...ys);
      const pad=(high-low)*.11||Math.max(.02,Math.abs(low)*.05);
      const bottom=low-pad,top=high+pad;
      const ticks=Array.from({length:5},(_,i)=>bottom+(top-bottom)*i/4);
      const digits=Math.max(0,Math.min(6,1-Math.floor(Math.log10((top-bottom)/4))));
      const labels=ticks.map(v=>fmt(v,digits));
      const left=Math.max(44,12+7*Math.max(...labels.map(t=>t.length))),right=24;
      const width=W-left-right,height=H-46;
      $(".msAdjust").style.paddingInline=(left-8)+"px "+(right-8)+"px";
      const X=x=>left+width*(x-s.min)/(s.max-s.min);
      const Y=y=>13+height*(top-y)/(top-bottom);
      const path=curve.filter(p=>num(p[1])).map(([x,y],i)=>(i?"L":"M")+fmt(X(x),1)+" "+fmt(Y(y),1)).join("");
      const nx=W>560?6:W>350?4:2;
      // The cooling line is a steady, full-load limit. A short race may draw
      // more power by storing the excess heat in the thermal buffer.
      const continuous=8.6*.82/.18;
      const showLimit=c.id===13&&iy===1&&continuous>bottom&&continuous<top;
      const marker=(rec,k)=>{
        if(!measured(rec))return "";
        const x=X(rec.xs[ix]),y=Y(rec.ys[iy]);
        return `<g transform="translate(${x} ${y})" class="ms${k}">
          <title>Run ${k} · ${rec.xs[ix]} ${esc(s.unit)} · ${rec.ys[iy]} ${esc(r.unit)}</title>
          ${k==="A"?'<circle r="5.5"/>':'<path d="M0 -8L8 0L0 8L-8 0Z"/>'}</g>`;
      };
      chart.innerHTML=`<svg viewBox="0 0 ${W} ${H}" aria-label="${esc(r.label)} in ${esc(r.unit)} against ${esc(s.input)} in ${esc(s.unit)}" role="img">
        <defs><linearGradient id="msWash" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#9aaeff" stop-opacity=".19"/>
          <stop offset="100%" stop-color="#9aaeff" stop-opacity="0"/>
        </linearGradient></defs>
        ${ticks.map((v,i)=>`<path class="msGrid" d="M${left} ${Y(v)}h${width}"/>
          <text x="${left-9}" y="${Y(v)+3}" text-anchor="end">${labels[i]}</text>`).join("")}
        ${Array.from({length:nx+1},(_,i)=>{
          const v=inputAt(Math.round(n*i/nx));
          return `<path class="msGrid" d="M${X(v)} 13v${height}"/>
            <text x="${X(v)}" y="${H-11}" text-anchor="middle">${v}</text>`;
        }).join("")}
        <path fill="url(#msWash)" d="${path}V${Y(bottom)}H${left}Z"/>
        ${showLimit?`<path class="msThreshold" d="M${left} ${Y(continuous)}h${width}"/>
          <text class="msThreshold" text-anchor="end" x="${W-right-5}" y="${Y(continuous)+(Y(continuous)<H-62?16:-8)}">Cooling limit · ${fmt(continuous,1)} kW</text>`:""}
        <path class="msLine" d="${path}"/>
        <g class="msCursor"><path d="M0 13v${height}"/><circle r="11"/></g>
        ${marker(runs[b],"B")}${marker(runs[a],"A")}</svg>`;
      plot={left,width,X,Y};
      setProbe(probe);
    }
    function setProbe(x){
      const s=inputs[ix];
      probe=Calibration.snap(x,s);
      const rows=prediction(probe),r=rows[iy];
      const d=r.digits??2;
      const input=$("#msRange");
      input.value=probe;
      $("#msExact").value=probe;
      const v=fmt(probe,precision(s))+" "+s.unit;
      const answer=fmt(r.value,d)+" "+r.unit;
      input.setAttribute("aria-valuetext",v+", "+r.label+" "+answer);
      $(".msProbe strong").textContent=answer;
      const delta=+(r.value-baseline[iy].value).toFixed(d);
      $(".msProbe p").textContent=(delta?sign(delta,d)+" "+r.unit+" vs A":"No change from A");
      $(".msCursor").setAttribute("transform","translate("+plot.X(probe)+" 0)");
      $(".msCursor circle").setAttribute("cy",plot.Y(r.value));
      $(".msRead strong").textContent=r.law||c.stages[iy].law;
      $(".msRead span").textContent=(r.sub||"")+(c.id===13&&iy===0?"":" = "+answer);
      const note=$(".msRead p");
      const off=rows.findIndex(row=>row.ok===false);
      const first=c.stages[off];
      const extra=c.id===14&&iy===0?"Tower flow "+fmt(rows[0].flow,3)+" kg/s. ":"";
      note.textContent=r.note||extra+(first?first.title+" is outside its target of "+first.target+".":"All displayed stages meet their setup targets.");
      note.classList.toggle("msOff",!!first||(c.id===13&&iy===1&&r.value*.18/.82>8.6+86.1/19));
    }
    function download(){
      const A=runs[a],B=runs[b],s=inputs[ix];
      if(!A.usable)return;
      const outcomes=readingKeys(A,B);
      const rows=[["source","mission","recording","recorded_at","outcome","score","elapsed_s",
        ...outcomes,...inputs.map(p=>p.input+" ("+p.unit+")"),
        ...baseline.map((r,i)=>(i+1)+" · "+r.label+" ("+r.unit+")"),
        "varied_control","model_setting_in_range"]];
      function actual(rec,k){
        if(!rec)return;
        const t=rec.t, stamp=new Date(t.when);
        rows.push(["recorded",c.name,k,num(stamp.getTime())?stamp.toISOString():"",result(t),t.score,t.time,
          ...outcomes.map(m=>t.readings?.[m]),
          ...inputs.map((p,j)=>rec.xs[j]),...baseline.map((p,j)=>rec.ys[j]),"",""]);
      }
      actual(A,"A");actual(B,"B");
      // CSV exports every permitted increment, even if the drawing samples fewer.
      const n=steps();
      for(let j=0;j<=n;j++){
        const xs=A.xs.slice();
        xs[ix]=inputAt(j);
        const r=solve(c,xs);
        rows.push(["predicted",c.name,"A","","","","",...outcomes.map(()=>""),...xs,
          ...r.map(p=>+p.value.toPrecision(12)),s.input,c.id===13?"":r.every(p=>p.ok)]);
      }
      const quote=v=>{
        if(num(v))return String(v);
        if(typeof v==="number"||v==null)return "";
        const str=String(v).replaceAll('"','""');
        return '"'+(/^[\s]*[=+\-@]/.test(str)?"'":"")+str+'"';
      };
      const text=rows.map(r=>r.map(quote).join(",")).join("\r\n")+"\r\n";
      const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));
      const anchor=document.createElement("a");
      anchor.href=url;
      anchor.download="VECTOR_"+c.name.replaceAll(" ","_")+"_study.csv";
      root.append(anchor);anchor.click();anchor.remove();
      setTimeout(()=>URL.revokeObjectURL(url),3000);
    }
    load(c.id);
    return ()=>{release();root.remove()};
  }
  return {mount};
})();

