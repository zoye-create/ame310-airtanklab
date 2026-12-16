/* Re-evaluate saved inputs and compare to the numbers shown by the original
   instruments. This is a reproducibility check. Python conservation tests
   and the sealed receiver solution are separate, independent comparisons. */
globalThis.MissionChecks=(()=>{
  function replay(attempt){
    const {setup,values}=attempt;
    const mission=ExamCases.find(m=>m.id===attempt.id);
    if(!mission||!attempt.complete||!Array.isArray(setup)||!Array.isArray(values)||!setup.every(Number.isFinite))return;
    const rows=[];
    if(attempt.id===13&&setup.length===3){
      const [pressure,volume,rate]=setup;
      const x=Sprint.motor({pressure,volume,rate});
      rows.push([3,x.work,1],[4,x.wheels,1]);
    }else if(attempt.id!==13&&setup.length===mission.stages.length){
      const h=[];
      for(const [j,x] of setup.entries()){
        const r=mission.stages[j].solve(x,h);
        h.push({...r,x});
        rows.push([j*2+1,r.value,r.digits??2]);
      }
    }
    if(!rows.length)return;
    const check=rows.map(([j,v,d])=>{
      const old=parseFloat(values[j]?.[1]);
      return Number.isFinite(old)&&Number.isFinite(v)&&Math.abs(old-v)<=0.5*10**(-d)+1e-8;
    });
    return {id:mission.id,name:mission.name,pass:check.filter(Boolean).length,n:rows.length};
  }
  function analyze(run){
    const last=run.rows.at(-1);
    if(!run.isBench||!run.c.reserveTest||!last?.u?.hotP||last.time-last.u.cut<29.999)return;
    const t=last.time-last.u.cut, c=run.c;
    const estT=c.room+(last.u.hotT-c.room)*Math.exp(-c.ua*t/(1000*last.M*.718));
    const prediction=last.u.hotP*estT/last.u.hotT;
    const err=Math.abs(prediction-last.P);
    return {prediction,err,p:last.P,hot:last.u.hotP,cut:last.u.cut,passed:err<.001};
  }
  function panel(api){
    const checks=api.recent.map(replay).filter(Boolean);
    const items=new Set();
    const verified=checks.filter(c=>c.pass===c.n).length;
    const rig=api.runs.map(analyze).filter(Boolean)[0];
    return `<details class="auditShelf"><summary>Saved runs <span>${checks.length?verified+" / "+checks.length+" reproduced":"No complete mission runs"}${rig?" · Hold "+(rig.passed?"verified":"mismatch"):""}</span></summary>
      <div><p>Replay the original settings through each mission model. A match means that every reading agrees within half its last displayed digit. A failed mission can still have reproducible readings.</p>
      <div class="auditPairs">${checks.map(c=>{
          if(items.has(c.id))return "";items.add(c.id);
          const jobs=checks.filter(j=>j.id===c.id);
          return `<button data-l="recordStudy:${c.id}">${c.name} <b>${jobs.filter(j=>j.pass===j.n).length}/${jobs.length} →</b></button>`;
        }).join("")||`<button data-l="go:missions">Open missions →</button>`}</div>
      <p><b>Sealed receiver</b> · Independent 30 s check</p>
      ${rig?`<p>After ${rig.cut.toFixed(2)} s charging, the pressure fell from ${rig.hot.toFixed(3)} to ${rig.p.toFixed(4)} kPa. The exact cooling solution predicts ${rig.prediction.toFixed(4)} kPa. Absolute error ${rig.err.toExponential(2)} kPa, tolerance 0.001 kPa.</p>`:""}
      <p>With both valves closed, T(t) = Tᵣ + (T₀ − Tᵣ) exp[−UA t / (1000 m cᵥ)]. At fixed mass and volume, P(t) = P₀ T(t) / T₀.</p>
      <button data-l="reserve">Run reserve test →</button></div></details>`;
  }
  return {panel,analyze,replay};
})();
