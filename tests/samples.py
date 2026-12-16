# Only test data. Reuse the real input order, units, stage calculations and recorder precision.
fixture = """() => {
  const tests=[];
  for(const c of ExamCases){
    for(let j=0;j<2;j++){
      const t={id:c.id,when:Date.now()-1000*(j+5),score:j?0:815,win:!j,time:14+j,complete:true,
               readings:{"Checkpoint":j?1:3,"Peak":.4+.8*j},feedback:"Test recording",values:[],setup:[]};
      if(c.id===13){
        const m=Sprint.motor({pressure:j?4.5:3,volume:50,rate:20});
        t.setup=[m.pressure,m.volume,m.rate];
        t.values=[["Peak pressure",m.pressure+" MPa"],["Clearance","50 cm³"],["Stroke rate","20 /s"],
                  ["Work per stroke",m.work.toFixed(1)+" J"],["At wheels",m.wheels.toFixed(1)+" kW"]];
      } else {
        const h=[];
        for(const [i,s] of c.stages.entries()){
          const x=(j?s.start:Calibration.answer(c,i,h).x);
          const r=s.solve(x,h);
          h.push({...r,x});
          t.setup.push(x);
          t.values.push([s.input,x+" "+s.unit],[r.label,r.value.toFixed(r.digits??2)+" "+r.unit]);
        }
      }
      tests.push(t);
    }
  }
  const old=structuredClone(tests.find(t=>t.id===7));delete old.setup;delete old.complete;
  old.when-=100000;
  tests.push(old);
  const partial=structuredClone(tests.find(t=>t.id===6));
  partial.complete=false;partial.setup=partial.setup.slice(0,1);partial.values=partial.values.slice(0,2);
  partial.feedback="Time expired.";
  tests.push(partial);
  localStorage.setItem("ve2.trials4",JSON.stringify(tests));
}"""
