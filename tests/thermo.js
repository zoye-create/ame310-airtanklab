/* Execute the actual JS kernel on all 24 Python reference histories. */
'use strict';
const assert=require('node:assert/strict');
require('../web/thermo.js');
require('../web/evidence.js');
let points=0, maxError=0, worst='';
for(const s of Evidence.studies) {
  for(const {value,c,u,alt,speed,bench,dt,rows} of s.runs){
    let y=Thermo.initial(c);
    y.spool=u.throttle;
    let d=Thermo.read(y,c,u,alt,speed,bench);
    let i=0;
    for(const row of rows) {
      while (i<Math.round(row.time/dt)) {
        d=Thermo.advance(y,c,u,alt,speed,bench,dt);
        i++;
      }
      // Branch via ordinary saved JSON at each sample.
      y=Thermo.restore(JSON.parse(JSON.stringify(d)));
      for(const [k,target] of Object.entries(row)) {
        if(k==='time')continue;
        const err=Math.abs(d[k]-target)/Math.max(1,Math.abs(target));
        const key=s.key+'='+value+' at '+row.time+' s '+k;
        assert.ok(err<1e-7,key+' scaled error '+err);
        if(err>maxError){ maxError=err; worst=key; }
        points++;
      }
    }
  }
}
console.log(points+' Python/JS channel comparisons. Max scaled error '+maxError+' for '+worst);
