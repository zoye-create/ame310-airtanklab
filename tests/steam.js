/* node tests/steam.js — sweep every reachable stage and verify independent balances. */
"use strict";
const assert=require("node:assert/strict");
globalThis.ExamCases=[];
require("../web/steam.js");
const [condenser,mixer,turbine] = globalThis.ExamCases;
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+" ≠ "+b);
const full=condenser.stages[0].solve(20000/3600);
near(full.heat,12446.74166667);
near(full.heat/(4.18*10),297.76893939);
assert(!condenser.stages[1].solve(297,[full]).ok);
assert(condenser.stages[1].solve(298,[full]).ok);
const hot=mixer.stages[0].solve(2938.388);
near(hot.value,280);
const inlet=1.7242082607;
const blend=mixer.stages[1].solve(inlet,[hot]);
near(blend.quality,.8);
near(blend.hout,2444.994);
near(5*hot.hin+inlet*1008.41+10,(5+inlet)*blend.hout);
const steam=turbine.stages[0].solve(450);
near(steam.quality,.831939067);near(steam.maximum,48.4230061564);
near(40000/steam.net,36.9579374476);
near(steam.eta,.35552083);
assert(!steam.lit);
near(steam.h3-steam.h2,steam.net+steam.h4-steam.h1);
// Independent heat-rate balances, including a pump load that must not be
// counted a second time in the net-work fraction.
const tuned=turbine.stages[0].solve(615);
const loaded=turbine.stages[1].solve(30.5,[tuned]);
const running=turbine.stages[2].solve(1034,[tuned,loaded]);
const tripped=turbine.stages[2].solve(1000,[tuned,loaded]);
assert(running.lit && !tripped.lit && tripped.power === running.power);
near(tuned.eta,loaded.eta);
near(running.eta,loaded.eta);
near(running.power,40.019,0.001);
function run(c,inputs) {
  let h=[];
  for (const [i,s] of c.stages.entries()){
    const x=inputs[i];
    const r=s.solve(x,h);
    assert.ok(r.ok,s.title+" at "+x+" gave "+r.value);
    h.push({...r,x});
    console.log(c.id,s.title,x,s.unit,"→",r.value.toFixed(r.digits),r.unit);
  }
}
run(condenser,[5.56,298.5,30]);
run(mixer,[2938.5,1.72]);
run(turbine,[615,30.5,1034]);
let checked=0;
function sweep(c,h=[]) {
  const s=c.stages[h.length];
  if(!s)return;
  assert.ok(!s.solve(s.start,h).ok,s.title+" wins cold");
  const options=[];
  for(let i=0;i<=Math.round((s.max-s.min)/s.step);i++){
    const x=+(s.min+s.step*i).toFixed(8);
    const r=s.solve(x,h);
    assert.ok(Number.isFinite(r.value)&&r.fill>=0&&r.fill<=1);
    assert.equal(r.metrics.length,2);
    assert.equal(r.ok,r.direction===0);
    assert.ok(r.quality>=0&&r.quality<=1);
    if(c.id===6){
      near(r.turbineMW-r.pumpMW,r.power);
      near(r.boilerMW-r.rejectedMW,r.power);
      near(r.water*4.18*r.rise/1000,r.rejectedMW);
      near(r.qIn-r.qOut,r.net);
      near(r.eta,r.power/r.boilerMW);
    }
    assert.ok(!/NaN|Infinity|undefined/.test(r.sub));
    if(r.ok)options.push({...r,x});
    checked++;
  }
  assert.ok(options.length,s.title+" unreachable");
  for(const k of options)sweep(c,[...h,k]);
  assert.equal(s.solve(s.min,h).direction,1);
  assert.equal(s.solve(s.max,h).direction,-1);
}
for(const c of globalThis.ExamCases)sweep(c);
console.log("All steam cases passed.",checked,"settings across all winning histories.");
