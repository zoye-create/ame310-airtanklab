/* A run is eligible only after a clean win. Playback never enters the collision list. */
globalThis.RaceGhost=(()=>{
  const key="ve2.nightShift.best.1";
  let memory;
  function valid(data){
    const rows=data?.rows;
    return Array.isArray(rows)&&rows.length>2&&rows.length<1300&&rows[0][0]===0&&rows[0][1]===0&&
      rows.at(-1)[1]===700&&rows.every(([t,d,x],i)=>
        [t,d,x].every(Number.isFinite)&&t>=0&&t<30&&Math.abs(x)<7&&d>=0&&d<=700&&
        (!i||(t>rows[i-1][0]&&d>=rows[i-1][1])));
  }
  function read(){
    try{
      const data=JSON.parse(localStorage.getItem(key));
      if(valid(data))return data;
    }catch{}
    return memory;
  }
  function sample(rows,k,v){
    let a=0,b=rows.length-1;
    if(v>=rows[b][k])return rows[b];
    if(v<=rows[0][k])return rows[0];
    while(b>a+1){const j=(a+b)>>1;if(rows[j][k]<=v)a=j;else b=j}
    const f=(v-rows[a][k])/(rows[b][k]-rows[a][k]||1);
    return rows[a].map((x,i)=>x+f*(rows[b][i]-x));
  }
  function start(hud){
    const pb=read()?.rows, rows=[[0,0,0]];
    const ready=hud.querySelector(".srReady"), timing=hud.querySelector(".srTiming");
    let check,finished=false,caption="";
    if(pb){
      const label=document.createElement("label");
      label.className="raceGhost";
      label.innerHTML=`<input type="checkbox" checked> Race my best <b>${pb.at(-1)[0].toFixed(2)} s</b>`;
      ready.insertBefore(label,ready.querySelector("[data-start]"));
      check=label.firstElementChild;
      try{check.checked=localStorage.getItem("ve2.ghost.hide")!=="yes"}catch{}
      check.onchange=()=>{try{localStorage.setItem("ve2.ghost.hide",check.checked?"no":"yes")}catch{}};
    }
    function update(s){
      if(finished||!s.time)return;
      if(s.time-rows.at(-1)[0]>=0.04||s.over)rows.push([s.time,s.d,s.x]);
      if(check?.checked){
        const [,d,x]=sample(pb,0,s.time);
        const dt=s.time-sample(pb,1,s.d)[0];
        s.ghost={x,d,alpha:Math.min(1,Math.max(0,(Math.hypot(d-s.d,x-s.x)-1.6)/2.4)),delta:dt};
      }else s.ghost=null;
      if(!s.over)return;
      finished=true;
      if(!s.win)return;
      rows[rows.length-1]=[s.time,700,s.x];
      const t=pb?.at(-1)[0];
      const faster=!pb||s.time<t;
      if(faster){
        memory={rows};
        try{localStorage.setItem(key,JSON.stringify(memory))}catch{}
      }
      caption=!pb?"First win · Race your ghost next time":Math.abs(s.time-t)<0.005?"Matched your best":faster?"New best · "+(t-s.time).toFixed(2)+" s faster":(s.time-t).toFixed(2)+" s behind your best";
    }
    function display(s){
      if(!s.ghost)return;
      const dt=s.ghost.delta;
      timing.textContent=Math.abs(dt)<.005?"Level with best":Math.abs(dt).toFixed(2)+(dt<0?" s faster":" s slower");
      timing.title="Against your best run at this distance";
      timing.style.color=dt>.005?"#ffcea1":"#8ef8e0";
    }
    return {update,display,get caption(){return caption}};
  }
  return {start,read,sample};
})();
