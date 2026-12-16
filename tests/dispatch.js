/* Run node tests/dispatch.js. No network, DOM or other dependencies. */
"use strict";
const assert=require("node:assert/strict");
globalThis.ExamCases=[];
require("../web/steam.js");
require("../web/tanks.js");
require("../web/calibrate.js");
require("../web/dispatch.js");
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const settings = {
  4:[.06,.595,.33],5:[.315,.674,.468],6:[.32,.67,1],
  7:[.16,.46,.8],8:[.28,.57,.40],9:[.355,.76,.55]
};
function* states(c,h=[]){
  const a=c.stages[h.length];
  if(!a){yield h;return}
  const good=[];
  for(let j=0;j<=Math.round((a.max-a.min)/a.step);j++){
    const x=Calibration.snap(a.min+j*a.step,a);
    const r=a.solve(x,h);
    if(r.ok)good.push(Object.freeze({...r,x}));
  }
  assert(good.length, c.name+" is blocked at "+a.input);
  // Every admissible state must still be playable after installation.
  for(const r of good){
    yield* states(c,[...h,r]);
  }
}
function check(s){
  assert(Number.isFinite(s.read));
  const r=s.final;
  if(s.id===4){
    near(s.heat,s.read*s.coolant*4.18);
    near(s.heat,s.flow*r.quality*2358.33);
  }else if(s.id===5){
    near(s.flow*r.hin+s.water*1008.41+r.fan,(s.flow+s.water)*(1008.41+s.quality*1795.73));
  }else if(s.id===6){
    near(s.flow*(r.h3-r.h2),1000*s.read+s.heat);
    assert(s.rise<=15.000001,"Cooling trip");
    near(s.read*1000,s.flow*r.net);
  }else if(s.id===7){
    near(s.pressure*s.volume,r.mass*.287*r.temperature);
    near(s.work,r.pressure*.2*Math.log(s.volume/.2));
  }else{
    const R=s.id===8?.2598:.287, cv=s.id===8?.662:.717;
    assert(s.mass>0&&s.mass<=r.mass);
    near(s.mass*R*s.temperature,s.pressure*(s.id===8?.8:1));
    near(s.temperature/r.temperature,(s.mass/r.mass)**(R/cv));
  }
}
let count=0;
const tick=Dispatch.step;
for(const c of ExamCases){
  const id=c.id,initial=count;
  for(const history of states(c)){
    const s=Dispatch.state(id,history);
    tick(s,.01);
    assert(s.elapsed===0);
    s.start=true;
    for(let k=0;k<2000&&!s.finished;k++){
      s.command=settings[id][s.sector];
      tick(s,.01);
      if(k%20===0)check(s);
    }
    assert(s.outcome?.win, c.name+" "+history.map(v=>v.x)+" "+s.sector+" "+s.read+" "+s.outcome?.reason);
    assert.equal(s.cleared,3);
    assert(s.outcome.score>0&&s.outcome.score<=1000);
    const frozen=JSON.stringify(s);
    tick(s,.134);
    assert.equal(JSON.stringify(s),frozen,"Score changed after finish");
    // A valid assembly alone cannot clear a trial.
    const idle=Dispatch.state(id,history);
    idle.start=true;
    for(let k=0;k<200&&!idle.finished;k++)tick(idle,.1);
    assert(idle.finished&&!idle.outcome.win&&idle.cleared===0);
    if(id===4){
      const hot=Dispatch.state(id,history);
      hot.start=true;
      hot.command=0;
      for(let k=0;k<140&&!hot.finished;k++)tick(hot,.1);
      assert(!hot.outcome.win&&hot.exposure===4);
    }
    count++;
  }
  console.log(c.name+": "+(count-initial)+" installed states");
}
assert.equal(ExamCases.length,6);
console.log("Dispatch: "+count+" combinations cleared. All balance, timeout, replay isolation and overheat checks passed.");
