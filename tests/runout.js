/* Four six-hour numerical road tests, plus adversarial governor and lane tests.
   Run from project root with node tests/runout.js. */
const assert = require("node:assert/strict");
globalThis.ExamCases=[];
require("../web/sprint.js");
require("../web/runout.js");
require("../web/timeslip.js");
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,[a,b]);
const drive = (s,k,dt)=>Runout.step(s,k,dt,Sprint.accelerate);
function run(set){
  const finish=Sprint.state(set);
  const trace=TimeSlip.track();
  let next=0,key,count=0;
  for(let n=0;!finish.over&&n<4000;n++){
    if(finish.d>=[70,210,370,530][next]){
      key=next++%2?"right":"left";count=50;
    }
    const state={gas:finish.heat<.82,[key]:count-->0};
    Sprint.step(finish,state,.01);
    trace.sample(finish);
  }
  assert.ok(finish.over&&!finish.failed,finish.reason);
  assert.ok(TimeSlip.valid(trace.rows));
  const snapshot=JSON.stringify([finish,trace.rows]);
  const road=Runout.begin(finish);
  assert.equal(road.ghost,null);
  assert.equal(road.after,true);
  // Collisions are disabled after a classified result. The lane assist should
  // still clear the remaining obstacles if the rival reached the line first.
  let prev=road.d,nearGate=0;
  for(let n=0;n<2000;n++){
    drive(road,{},.01);
    assert.ok(road.d>prev);prev=road.d;
    for(const h of finish.obstacles)if(Math.abs(road.d-h.d)<2.4&&Math.abs(road.x-h.x)<2.43)nearGate++;
  }
  assert.ok(road.d>700);
  assert.equal(nearGate,0);
  assert.equal(snapshot,JSON.stringify([finish,trace.rows]));
  assert.equal(road.score,finish.score);
  if(set===Sprint.spec){
    const steer=Runout.begin(finish);
    for(let j=0;j<62;j++)drive(steer,{right:true},.01);
    assert.ok(steer.x>4.0 && steer.rivalGone);
  }
  const dt=.01;
  const k={};
  let heatMax=0;
  for(let j=0;j<6*3600/dt;j++){
    k.gas=j%9500<4000;
    k.left=j%6000<500;
    k.right=j%6000>5400;
    k.brake=j%9500>=8600&&j%9500<8750;
    const heat=road.heat;
    drive(road,k,dt);
    heatMax=Math.max(heatMax,road.heat);
    const balance=(road.heat-heat)*105-dt*(road.drive*.18/.82-road.cooling);
    assert.ok(Math.abs(balance)<1e-8);
    assert.ok(road.d>=prev&&road.heat<1&&road.heat>=0&&Math.abs(road.x)<=6.16);
    prev=road.d;
  }
  assert.equal(snapshot,JSON.stringify([finish,trace.rows]));
  assert.ok(heatMax<.88);
  console.log(set.pressure+" MPa, "+set.volume+" cm³, "+set.rate+" /s, "+(finish.win?"win":"loss")+
    " preserved for 6 simulated hours, "+Math.round(road.d/1000)+" km, peak "+(100*heatMax).toFixed(1)+"% heat.");
}
for(const set of [Sprint.spec,{pressure:4.8,volume:85,rate:35},{pressure:1.8,volume:35,rate:15},{pressure:3.5,volume:45,rate:30}])run(set);
assert.equal(Runout.begin({over:true,failed:true}),null);
console.log("Total 24 simulated hours at 100 Hz. No score, trace or ghost changes. Damage keeps its own failure state.");
