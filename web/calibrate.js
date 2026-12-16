/* One SI control grid shared by manual entry, the notes graph and answer checks.
   Compute against the installed upstream state. A static answer key is wrong if
   the user chose a different valid mass, pressure, or steam condition. */
globalThis.Calibration=(()=>{
  function snap(value,a) {
    const n = Math.max(0,Math.min(Math.round((a.max-a.min)/a.step), Math.round((value-a.min)/a.step)));
    return +Math.min(a.max,a.min+n*a.step).toFixed(8);
  }
  // Select a working reference if it fits the actual stage. Otherwise search the
  // real grid, including the non-monotonic waterjet nozzle thrust curve.
  const reference={
    1:[71.35,1172],2:[1350,500,1000],3:[4.125,268.5,600],4:[5.56,298.5,30],
    5:[2938.5,1.72],6:[615,30.5,1034],7:[8.213,300],8:[294.52,427.1],9:[2.64,354,-545],
    10:[11.15,280.3,4400],11:[162.5,101.9],12:[14.125,2139,14.7],14:[3000,20],15:[345,.5]
  };
  function answer(c,i,h){
    const a=c.stages[i], prev=h.slice(0,i);
    function trial(x){
      const r=a.solve(x,prev);
      return r.ok && Number.isFinite(r.value)?{...r,x}:null;
    }
    const normal=trial(snap(reference[c.id][i],a));
    if(normal)return normal;
    const valid=[];
    for(let n=0;n<=Math.round((a.max-a.min)/a.step);n++){
      const row=trial(snap(a.min+n*a.step,a));
      if(row)valid.push(row);
    }
    return valid[Math.floor(valid.length/2)]||null;
  }
  return {snap,answer};
})();
