/* Distance-based history. Only the scored run is recorded. Each sample is
   [metres, s, km/h, buffer %, wheel kW, heat input kW, heat rejected kW].
   Neither the live drive nor the time-trial ghost reads back from this file. */
globalThis.TimeSlip = (()=>{
  function track(){
    const rows=[];
    let done=false;
    function sample(s){
      if(done || !s.time) return;
      if(!rows.length)rows.push([0,0,72,18,0,0,0]);
      if(!s.over && s.d-rows.at(-1)[0]<4) return;
      const row=[Math.min(700,s.d),s.time,3.6*s.speed,100*s.heat,s.drive,s.drive*.18/.82,s.cooling||0]
        .map(x=>Math.round(x*100)/100);
      if(row[0]===rows.at(-1)[0])rows.pop();
      rows.push(row);
      if(s.over)done=true;
    }
    return {rows,sample};
  }
  function valid(rows){
    return Array.isArray(rows)&&rows.length>1&&rows.length<200&&rows.every((r,i)=>
      Array.isArray(r)&&r.length===7&&r.every(Number.isFinite)&&r[0]>=0&&r[0]<=700&&
      (!i||r[0]>=rows[i-1][0]));
  }
  // The selected run supplies the distance grid. A previous run is only
  // interpolated on the shared part of the course. No extrapolation beyond impact.
  function comparison(rows,d){
    if (!rows || d<rows[0][0] || d>rows.at(-1)[0])return null;
    return RaceGhost.sample(rows,0,d);
  }
  function csv(a,b){
    if(!valid(a?.trace))return "";
    const both=valid(b?.trace);
    const fields=["elapsed_s","speed_kmh","heat_pct","wheel_kW","heat_in_kW","cooling_kW",
      "net_heat_kW","stored_heat_kJ","pressure_MPa","clearance_cm3","strokes_per_s","work_per_stroke_J"];
    function setup(run){
      return [0,1,2,3].map(i=>{
        const value=parseFloat(run?.values?.[i]?.[1]);
        return Number.isFinite(value)?value:"";
      });
    }
    const inputs=setup(a),previous=both&&setup(b);
    function readings(row,settings){
      if(!row)return Array(fields.length).fill("");
      return [...row.slice(1), row[5]-row[6],row[3]*1.05,...settings].map(
        n=>Number.isFinite(n) ? Math.round(n*10000)/10000 : "");
    }
    const data=[["distance_m", ...fields,...(both?[...fields.map(f=>"previous_"+f),"delta_s"]:[])].join(",")];
    for(const r of a.trace){
      const row=[r[0],...readings(r,inputs)];
      if(both){
        const p=comparison(b.trace,r[0]);
        row.push(...readings(p,previous),p?Math.round((r[1]-p[1])*10000)/10000:"");
      }
      data.push(row.join(","));
    }
    return data.join("\r\n")+"\r\n";
  }
  function download(a,b){
    const text=csv(a,b);
    if(!text)return;
    const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));
    const link=document.createElement("a");
    link.href=url;
    link.download="VECTOR_Night_Shift_"+new Date(a.when).toISOString().replace(/[:.]/g,"-")+".csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  function readout(box,rows,prior){
    if(!box||!valid(rows))return;
    const compare=valid(prior);
    const past=compare?prior.filter(r=>r[0]<=rows.at(-1)[0]):[];
    if(past.length && past.at(-1)[0]<rows.at(-1)[0]){
      const end=comparison(prior,rows.at(-1)[0]);
      if(end)past.push(end);
    }
    const topSpeed=Math.max(100,Math.ceil(Math.max(...rows.concat(past).map(r=>r[2]))/25)*25);
    const last=rows.at(-1)[0]||1;
    const x=d=>Number((5+d/last*390).toFixed(2));
    const y=(val,top)=>Math.round(94-84*val/top);
    const line=(k,scale,data=rows)=>data.map((r,i)=>(i?"L":"M")+x(r[0])+" "+y(r[k],scale)).join(" ");
    const path=line(3,100);
    const overlay=compare?
      '<path d="'+line(2,topSpeed,past)+'" stroke="#84f1dd" opacity=".58" stroke-dasharray="4 4" stroke-width="1.6" fill="none"/>'+
      '<path d="'+line(3,100,past)+'" stroke="#ffae76" opacity=".58" stroke-dasharray="4 4" stroke-width="1.6" fill="none"/>':"";
    box.classList.add("splitTrace");
    box.innerHTML=`<div class="trTop"><strong>Speed</strong><strong>Heat</strong><output></output></div>
      <div class="trGraph">
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M5 10H395M5 52H395M5 94H395M102 10V94M200 10V94M298 10V94" stroke="#34464f" stroke-width="1"/>
        <path d="${path} L395 94H5Z" fill="#ff95641a"/>
        ${overlay}
        <path d="${path}" stroke="#ffae76" stroke-width="2.5" fill="none"/>
        <path d="${line(2,topSpeed)}" stroke="#84f1dd" stroke-width="2.5" fill="none"/>
        <g><path stroke="white" d="M0 0V98"/><circle r="4" fill="#ffae76"/><circle r="4" fill="#84f1dd"/></g>
        </svg>
        <input aria-label="Inspect race by distance" min="0" max="${last}" value="${last}" step="any" type="range">
      </div><div class="trValues"><b></b><b></b></div>
      <div class="trPower"></div>`;
    const cursor=box.querySelector("g"), range=box.querySelector("input");
    function select(d){
      let idx=0;
      for(let j=1;j<rows.length;j++)if(Math.abs(rows[j][0]-d)<Math.abs(rows[idx][0]-d))idx=j;
      const [dist,t,speed,heat,w,hot,cold]=rows[idx];
      range.value=dist;
      cursor.setAttribute("transform","translate("+x(dist)+",0)");
      cursor.children[1].setAttribute("cy",y(heat,100));
      cursor.children[2].setAttribute("cy",y(speed,topSpeed));
      const watts=hot-cold;
      const at=compare && dist>0 ? comparison(prior,dist) : null;
      const split=at ? t-at[1] : null;
      box.querySelector("output").textContent=Math.round(dist)+" m · "+t.toFixed(2)+" s";
      box.querySelector(".trValues b").textContent=Math.round(speed)+" km/h · "+w.toFixed(1)+" kW";
      box.querySelector(".trValues b:last-child").textContent=Math.round(heat)+"% heat";
      box.querySelector(".trPower").textContent="Heat in − cooling = "+hot.toFixed(1)+" − "+cold.toFixed(1)+" = "+(watts>0?"+":"")+watts.toFixed(1)+" kW";
      if(compare){
        let prev=box.querySelector(".trCompare");
        if(!prev){prev=document.createElement("div");prev.className="trCompare";box.append(prev)}
        prev.textContent=split==null?(dist>0?"Previous run stopped earlier":"Starting line"):Math.abs(split)<.005?"Level with previous run":Math.abs(split).toFixed(2)+" s "+(split<0?"faster":"slower")+" than previous run";
      }
      range.setAttribute("aria-valuetext",Math.round(dist)+" metres, "+Math.round(speed)+" kilometres per hour, "+Math.round(heat)+" percent heat");
      range.dataset.at=idx;
    }
    range.oninput=()=>select(+range.value);
    range.onkeydown=e=>{
      if (!["ArrowRight","ArrowUp","ArrowLeft","ArrowDown","Home","End"].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      const n=+range.dataset.at + (["ArrowRight","ArrowUp"].includes(e.key)?1:-1)*(e.shiftKey?5:1);
      const idx=e.key==="Home"?0:e.key==="End"?rows.length-1:Math.max(0,Math.min(rows.length-1,n));
      select(rows[idx][0]);
    };
    select(last);
  }
  return {track,valid,readout,csv,download};
})();
