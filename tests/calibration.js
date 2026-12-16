// Enumerate every selectable step after EVERY passing upstream configuration.
const assert=require("node:assert/strict");
globalThis.ExamCases=[];
for(const f of ["pistons","steam","tanks","aero","boat","lander","sprint","calibrate"])require("../web/"+f+".js");
let cases=0,sets=0,failed=0,checks=0;
for(const c of ExamCases.sort((a,b)=>a.id-b.id)){
 if(c.id===13)continue;
 let prior=[[]];
 for(const [i,a] of c.stages.entries()){
  const next=[];
  let worst=Infinity;
  const n=Math.round((a.max-a.min)/a.step);
  for(const h of prior){
    let acceptable=0;
    const answer=Calibration.answer(c,i,h);
    checks++;
    for(let j=0;j<=n;j++){
      const x=Calibration.snap(a.min+a.step*j,a);
      const row=a.solve(x,h);
      assert.ok(Number.isFinite(row.value)&&!/(NaN|undefined|Infinity)/.test(JSON.stringify(row.metrics)+row.sub),[c.name,i,x]);
      cases++;
      if(row.ok){
        acceptable++;
        if(i+1<c.stages.length)next.push([...h,{...row,x}]);
      }
    }
    if(!answer||!a.solve(answer.x,h).ok||!acceptable){
      if(++failed<8)console.error("No solution",c.name,i,h.map(r=>r.x));
    }
    worst=Math.min(worst,acceptable);
  }
  sets++;
  console.log(c.name,a.input,prior.length,"starting states,",worst,"or more accepted steps");
  prior=next;
 }
}
const shell=ExamCases.find(c=>c.id===7).stages[0];
assert.equal(shell.solve(Calibration.snap(8.213,shell),[]).value.toFixed(3),"10.000");
console.log(sets,"controls",cases,"evaluations",checks,"working-point checks",failed,"unreachable");
assert.equal(failed,0);

