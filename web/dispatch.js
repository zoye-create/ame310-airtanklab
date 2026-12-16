/* Post-install operator trials. Stage outputs are copied into local state.
   Steam loads are successive steady states. The cold receiver drives a sealed
   isothermal actuator. The two supply bottles use well-mixed adiabatic blowdown.
   The schedules, valve capacities, duct area and time limits are game parameters. */
globalThis.Dispatch = (() => {
  "use strict";
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const fmt = (x,d=1) => x.toFixed(d);
  const HOLD = 1.1;
  // Each target is a band on the measured output. Controls move the actuator.
  const jobs = {
    4: {
      call: "Protect the river", work: "Steam bypass", read: "River rise", unit: "K", digits: 2,
      brief: "Divert more steam when a cooling pump trips. Keep the water return within 10 K of the intake.",
      zones: ["Main pumps", "Pump failure", "Backup pump"],
      scale: [3,15], direction: -1, start: .82,
      demand: [[9.1,10],[9.1,10],[9.1,10]],
      win: "The condenser kept the river within its 10 K limit through three pump changes.",
      help: "When cooling flow drops, divert more exhaust. Less steam releases less heat into the river.",
    },
    5: {
      call: "Clear the runway", work: "Water valve", read: "Steam quality", unit: "%", digits: 1,
      brief: "Blend water into the steam. Each runway section needs 78–82% vapor by mass.",
      zones: ["Threshold", "Touchdown zone", "Turnoff"],
      scale: [60,100], direction: -1, start: .88,
      demand: [[78,82],[78,82],[78,82]],
      win: "All three runway sections thawed. The mixer held the specified vapor fraction.",
      help: "More water lowers the vapor fraction. Increase the liquid flow when the steam supply rises.",
    },
    6: {
      call: "Restart the airfield", work: "Steam valve", read: "Net power", unit: "MW", digits: 2,
      brief: "Raise the steam flow in three steps. Match each demand after subtracting pump work.",
      zones: ["Approach lights", "Control tower", "Main grid"],
      scale: [0,42], direction: 1, start: .08,
      demand: [[11,15],[25,29],[40,40.2]],
      win: "The airfield is online. The turbine supplied the grid and its own feed pump.",
      help: "Raise the steam flow to meet each load. The last circuit needs the full output of the installed turbine.",
    },
    7: {
      call: "Seal the hangar", work: "Piston travel", read: "Air pressure", unit: "MPa", digits: 2,
      brief: "Extend the actuator to lower pressure. Match three latch pressures as the door closes. The air stays at its cooled temperature.",
      zones: ["Guide rail", "Door seal", "Lock pins"],
      scale: [3,4.4], direction: -1, start: 0,
      demand: [[3.97,4.09],[3.56,3.69],[3.18,3.31]],
      win: "The hangar is sealed. Expanding the trapped air drove each latch as pressure fell.",
      help: "Extend the piston to add volume and reduce pressure. Retract it if you pass the band.",
    },
    8: {
      call: "Supply the cabin", work: "Metering valve", read: "Oxygen flow", unit: "g/s", digits: 1,
      brief: "Match the three oxygen flow demands. The tank cools and loses pressure as it empties.",
      zones: ["Cabin manifold", "Backup line", "Reserve line"],
      scale: [0,150], direction: 1, start: .06,
      demand: [[34,46],[74,88],[49,61]],
      win: "All three oxygen lines received their scheduled flow. The tank cooled during discharge.",
      help: "Open the valve farther as the tank empties. At the same setting, lower pressure gives less flow.",
    },
    9: {
      call: "Test the wing", work: "Air valve", read: "Duct speed", unit: "m/s", digits: 1,
      brief: "Set three tunnel speeds before stored air runs low. Close the valve between high and low loads.",
      zones: ["Low speed", "Takeoff speed", "Approach speed"],
      scale: [0,50], direction: 1, start: .05,
      demand: [[14,19],[31,37],[21,26]],
      win: "The tunnel completed the three-speed test using the air left after cooling.",
      help: "Open the valve for more speed. Staying wide open uses up the air needed for the last pass.",
    }
  };
  function state(id, values) {
    const job=jobs[id], final=values.at(-1);
    const s = {
      id, job, final, values, start: false, finished: false,
      sector: 0, cleared: 0, hold: 0, exposure: 0, error: 0, elapsed: 0,
      limit: 18, u: job.start, command: job.start, mass: final.mass,
      pressure: final.pressure, temperature: final.temperature,
      matched: false, alarm:"", flow:0, quality:0, coolant:0
    };
    measure(s,0);
    return s;
  }
  function measure(s,dt) {
    const r=s.final, k=s.sector, u=s.u;
    if(s.id===4){
      // The installed bypass is the full emergency setting. The actuator
      // has 25 percentage points of extra travel beyond that position.
      const reduced=s.values[1].water;
      s.coolant = [reduced,r.water,reduced*.85][k];
      const steam=s.values[0].flow;
      const diversion=(1-r.flow/steam+.25)*u;
      s.flow=steam*(1-diversion);
      s.heat=s.flow*r.quality*2358.33;
      s.read=s.heat/(s.coolant*4.18);
      s.cmd=fmt(diversion*100)+"%";
      s.law="ΔT = Q̇ / (ṁw cₚ)";
      s.math=fmt(s.heat,0)+" kW / ("+fmt(s.coolant)+" × 4.18)";
      s.aux="Steam   "+fmt(s.flow,2)+" kg/s";
      s.alarm=s.read>10.00001?"River too warm":"";
    } else if(s.id===5){
      s.flow=r.flow*[.70,1.15,.89][k];
      s.water=.55+(r.water*1.55-.55)*u;
      const energy=s.flow*(r.hin-1008.41)+r.fan;
      s.quality=energy/((s.flow+s.water)*1795.73);
      s.read=s.quality*100;
      s.cmd=fmt(s.water,2)+" kg/s";
      s.law="x = [ṁₛ(hₛ − hf) + Ẇᵢₙ] / (ṁout hfg)";
      s.math=fmt(energy,0)+" / ("+fmt(s.flow+s.water,2)+" × 1795.73) × 100%";
      s.aux="Steam   "+fmt(s.flow,2)+" kg/s";
    } else if(s.id===6){
      s.flow=u*r.flow;
      s.heat=s.flow*r.qOut;
      s.coolant=r.water;
      s.rise=s.heat/(s.coolant*4.18);
      s.read=s.flow*r.net/1000;
      s.cmd=fmt(s.flow,2)+" kg/s";
      s.law="Ẇnet = ṁₛ (h₃ − h₄ − wₚ)";
      s.math=fmt(s.flow,2)+" kg/s × "+fmt(r.net)+" kJ/kg ÷ 1000";
      s.aux="Water out   "+fmt(20+s.rise,2)+" °C";
      s.alarm=s.rise>15+1e-6?"Cooling limit":"";
    } else if(s.id===7){
      // One 80 litre, reversible actuator in communication with the
      // 0.20 m³ receiver. Both chambers are kept at the cold setpoint.
      s.volume=.2+.08*u;
      const mRT=r.mass*.287*r.temperature;
      s.pressure=mRT/s.volume;
      s.work=mRT*Math.log(s.volume/.2);
      s.cmd=fmt(u*100,0)+"%";
      s.read=s.pressure/1000;
      s.law="P = mRT / (Vtank + Vpiston)";
      s.math=fmt(mRT,1)+" kJ / "+fmt(s.volume,4)+" m³ ÷ 1000";
      s.aux="Gas work   "+fmt(s.work,1)+" kJ";
    } else {
      // Metered discharge to a low-pressure plenum. The valve is
      // calibrated by rated flow at 100% lift and its reference state.
      const oxygen=s.id===8, R=oxygen?.2598:.287, cv=oxygen?.662:.717;
      const V=oxygen?.8:1, pref=oxygen?1000:382, tref=oxygen?427:350;
      const rate=()=>u*(oxygen?.145:.125)*(s.pressure/pref)*Math.sqrt(tref/s.temperature);
      s.mass=Math.max(.001,s.mass-rate()*dt);
      s.temperature=r.temperature*Math.pow(s.mass/r.mass,R/cv);
      s.pressure=s.mass*R*s.temperature/V;
      s.flow=rate();
      s.read=oxygen ? s.flow*1000 : s.flow/(1.2*.0022);
      s.cmd=fmt(u*100,0)+"%";
      s.law=oxygen?"ṁ = ṁrated × lift × (P/P₀) √(T₀/T)":"Vduct = ṁ / (ρ A)";
      s.math=oxygen?fmt(145*u,1)+" × "+fmt(s.pressure/pref,3)+" × "+fmt(Math.sqrt(tref/s.temperature),3)+" g/s"
        :fmt(s.flow,4)+" kg/s / (1.2 × 0.0022)";
      s.aux=fmt(s.pressure,0)+" kPa   ·   "+fmt(s.temperature,0)+" K";
      s.alarm=s.pressure<245?"Low pressure":"";
    }
    const [lo,hi]=s.job.demand[k];
    s.matched=s.read>=lo-1e-8&&s.read<=hi+1e-8;
    s.need=s.matched?0:s.job.direction*(s.read<lo?1:-1);
  }
  function finish(s,win,reason) {
    if(s.finished)return;
    s.finished=true;
    s.outcome={
        time:s.elapsed, readings:{"Stages":s.cleared,[s.job.read+" ("+s.job.unit+")"]:s.read},
      win, score:win ? Math.round(clamp(1020-11*s.elapsed-5*s.error,500,1000)):0,
      reason:reason||s.job.win,
      detail:s.cleared+"/3 · "+fmt(s.elapsed)+" s · "+s.job.read+" "+fmt(s.read,s.job.digits)+" "+s.job.unit+" · "+s.aux
    };
  }
  function step(s,dt){
    if(!s.start||s.finished||!(dt>0))return;
    s.elapsed+=dt;
    s.u+=clamp(s.command-s.u,-1.28*dt,1.28*dt);
    measure(s,dt);
    if(s.id===4) s.exposure=clamp(s.exposure+(s.alarm?1:-1.5)*dt,0,4);
    if(s.id>=8 && s.pressure<200) return finish(s,false,"The receiver fell below 200 kPa. "+s.job.help);
    if(s.exposure>=4)return finish(s,false,"The river return stayed above 10 K for four seconds. "+s.job.help);
    if(s.elapsed>=s.limit)return finish(s,false,"Time ran out. "+s.job.help);
    if(!s.matched) {
      s.hold=0;
      s.error+=dt;
      return;
    }
    s.hold+=dt;
    if(s.hold+1e-9<HOLD)return;
    s.cleared++;
    if(s.cleared===3)return finish(s,true);
    s.sector++;
    s.hold=0;
    measure(s,0);
  }


  // The bay is drawn in one perspective plane. Static geometry and the
  // distant airport lights are cached at the backing canvas resolution.
  function bay(canvas,s) {
    const g=canvas.getContext("2d"),tau=2*Math.PI;
    const bg=document.createElement("canvas");
    const gold="#ffb263", aqua="#89ffdd", cold="#76cfff", pale="#e9f5ff", danger="#ff886e", voidColor="#08121c";
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let t=0, high=0, width=0, height=0, px=1, boxleft=0, boxright=1340;
    const grad=(x,y,x2,y2,...cs)=>{
      const d=g.createLinearGradient(x,y,x2,y2);
      cs.forEach((c,k)=>d.addColorStop(k/(cs.length-1),c));
      return d;
    };
    const metal=(x,y,L,v=false,dark=false)=>grad(x,y,x+(v?L:0),y+(v?0:L),...(dark?
      ["#101c28","#405669","#263c4c","#101e2a","#08121c","#243747"]:
      ["#52677c","#ecf6ff","#9fb9cc","#466075","#162430","#374e64","#708598"]));
    function rect(x,y,w,h,c,R=0,border) {
      if(R || border){
        g.beginPath();g.roundRect(x,y,w,h,R);g.fillStyle=c;g.fill();
        if(border){g.strokeStyle=border;g.lineWidth=1;g.stroke()}
      }else{g.fillStyle=c;g.fillRect(x,y,w,h)}
    }
    function line(points,c,d=1,closed=false){
      g.beginPath();points.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));
      if(closed){g.fillStyle=c;g.closePath();g.fill()}
      else{g.strokeStyle=c;g.lineWidth=d;g.stroke()}
    }
    function disk(x,y,r,c,k=1){
      g.beginPath();g.ellipse(x,y,r,k*r,0,0,tau);g.fillStyle=c;g.fill();
    }
    function glow(x,y,r,c,intensity=1,k=1){
      g.save();g.translate(x,y);g.scale(1,k);
      const a=g.createRadialGradient(0,0,0,0,0,r);
      a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+"00");
      g.globalAlpha*=clamp(intensity);
      g.fillStyle=a;g.fillRect(-r,-r,2*r,2*r);g.restore();
    }
    function tag(x,y,str,c=pale,size=15,align="center",face="Plex,monospace"){
      g.textAlign=align;g.textBaseline="middle";g.fillStyle=c;g.font="500 "+size+"px "+face;
      g.fillText(str,x,y);
    }
    const ticks=(x,y,w,c)=>{for(let i=0;i<w;i+=12)rect(x+i,y,6,2,c)};
    function status(x,y,txt,col=aqua,w=165){
      rect(x-w/2,y-16,w,32,"#04101cef",3,"#b2d3e752");
      rect(x-w/2+1,y-10,2,20,col);tag(x,y+1,txt,col,17);
    }
    function light(x,y,c,on=true,size=3) {
      if(on){glow(x,y,9*size,c,.4); disk(x,y,size,c);disk(x,y,size*.55,pale)}
      else{disk(x,y,size,"#375261");disk(x,y,size*.61,"#162535")}
    }
    function bolt(x,y,d=3){
      disk(x,y+1,d+1,"#081520");disk(x,y,d,"#829dac");rect(x-d*.7,y-.8,d*1.4,1.6,"#263644");
    }
    function post(x,y,h){
      rect(x-10,y,20,h,metal(x-10,y,20,true,true));
      rect(x-18,y+h-9,36,9,metal(x,y+h-9,9),1);bolt(x-12,y+h-5,2);bolt(x+12,y+h-5,2);
    }
    function flange(x,y,h=42){
      rect(x-7,y-h/2,14,h,metal(x,y-h/2,h),2,"#162531");
      rect(x-4,y-h/2,2,h,"#ccf4ff63");bolt(x,y-h/2+6,2);bolt(x,y+h/2-6,2);
    }
    function fluid(p,c,rate,w=3,offset=0){
      if(rate<=0)return;
      g.save();g.setLineDash([11,16]);g.lineDashOffset=-t*rate+offset;line(p,c,w);g.restore()
    }
    function pipe(p,c,r=80,d=15){
      g.lineJoin="round";
      for(const [color,x] of [["#040910",d+11],["#8998a8",d+8],["#405d76",d+5],["#0b1523",d+2],[c+"5c",d]])line(p,color,x);
      line(p.map(([x,y])=>[x-2,y-d*.35]),"#f4fbff55",1.65);
      fluid(p,c,r,d*.24);
    }
    function valve(x,y,lift,c){
      disk(x,y,31,metal(x,y-30,60));
      disk(x,y,25,"#071521");disk(x,y,23,c+"32");
      g.beginPath();g.arc(x,y,27,-Math.PI*.5,-Math.PI*.5+tau*lift);g.strokeStyle=c;g.lineWidth=4;g.stroke();
      g.save();g.translate(x,y);g.rotate((1-lift)*Math.PI/2);
      rect(-22,-3,44,6,c,2);disk(0,0,8,metal(0,-8,16));g.restore();
    }
    const random=k=>{const v=Math.sin(k*88.316+67.3)*45621.1;return v-Math.floor(v)};
    function base(){
      // Twilight, hangars, lights, coastal hills, wet loading apron.
      const L=boxleft,R=boxright,W=R-L;
      const colors=s.id===7?["#132132","#395366","#84a3b0","#60727f"]:
        s.id===5?["#102031","#264362","#748ca2","#acc7d6"]:
        s.id===8?["#071024","#133854","#3d698a","#ed9c7b"]:
        ["#101731","#2b4162","#915b73","#f9a172"];
      rect(L,-1500,W,1950,grad(0,-74,0,251,...colors));
      glow(930,200,360,"#ffb677",s.id===7?.08:.43,.42);
      if(s.id!==7&&s.id!==5)disk(927,198,23,"#ffdfbf");
      for(let j=0;j<55;j++){
        const x=L+W*random(j),y=24+random(j+231)*169;
        glow(x,y,65+125*random(j+29),j%4?"#17192b":"#ffb485",.08,.05);
      }
      for(let j=0;j<3;j++){
        let ridges=[[L,264]];
        for(let x=L;x<R+15;x+=14)ridges.push([x,200+15*j-(6+random(x+j)*5)*Math.sin(x/80+j*2)-18*random(x+j*23)]);
        line([...ridges,[R,268]],["#433e54","#2b334c","#19293d"][j],1,true);
      }
      for(let x=L;x<R;x+=26){
        const h=12+Math.floor(24*random(x)),bottom=253;
        rect(x,bottom-h,25,h,"#122637");rect(x,bottom-h,25,2,"#4c5968");
        for(let i=4;i<h-3;i+=6)for(let j=3;j<22;j+=6)
          if(random(x+j*158+i)>.6)rect(x+j,bottom-i,4,2,i%4?"#fbc38a":"#a5c9ee");
      }
      for(const x of [380,810,1090]){
        rect(x-9,162,18,92,metal(x-9,162,18,true,true));
        line([[x-29,149],[x+29,149],[x+19,170],[x-19,170]],"#172d3f",1,true);
        for(let i=-2;i<3;i++)rect(x+9*i-4,154,8,5,"#ffc781");
        rect(x-20,139,40,10,"#132132");rect(x-2,119,4,26,"#122232");
        light(x,118,danger,true,2);
      }
      rect(L,250,W,2200,grad(0,250,0,565,"#324254","#233343","#101d2b","#0b141e"));
      for(let x=L-150;x<R+150;x+=40)line([[675+(x-675)*.1,250],[675+(x-675)*4.3,620]],"#91c0dc23",1.5);
      for(let i=0;i<12;i++){
        const y=251+i*i*2.6;
        rect(L,y,W,2,"#070e1a66");rect(L,y+2,W,1,"#7c94ab32");
      }
      for(let x=L;x<R;x+=37){
        const c=random(x)>.6?gold:cold;
        rect(x,255,3,2,c);glow(x,278,4,c,.25,12);
      }
      for(let i=0;i<850;i++)rect(L+random(i+569)*W,258+random(i*37)*265,2+random(i+80)*24,1,"#dfecfa12");
      // Open truss and gantry framing the upper bay.
      const y=74;
      for(let x=L;x<R;x+=104){
        line([[x,y],[x+52,y-37],[x+104,y]],"#07111ce6",9);
        rect(x+20,y+11,63,6,"#080e15");
        rect(x+25,y+13,53,3,"#b5e5fc");
        glow(x+52,y+21,55,cold,.22,.27);
      }
      rect(L,-300,W,337,"#080e19");rect(L,y-5,W,17,"#0e1e2d");
      rect(L,y+3,W,3,"#34475a");
      for(const x of [56,1284]){
        rect(x-16,y,32,372,metal(x-16,0,32,true,true));
        for(let i=0;i<12;i++)rect(x-14,y+30*i,28,5,"#0b1927");
        line([[x,y+90],[x+(x<600?100:-100),y]],"#112536",16);
        light(x,y+67,cold,true,4);
      }
      rect(L,426,W,29,metal(L,426,29,false,true));
      rect(L,425,W,3,"#7e9eab");
      for(let x=L;x<R;x+=46){
        rect(x,431,33,13,"#09151c",2);
        line([[x+6,442],[x+11,433],[x+18,433],[x+13,442]],"#d1a869",1,true);
        line([[x+17,442],[x+22,433],[x+29,433],[x+24,442]],"#d1a869",1,true);
      }
      for(const x of [136,465,850,1196]){
        glow(x,495,19,cold,.12,3);rect(x-26,455,52,3,"#7fb1c7");
        rect(x-20,455,40,3,"#c8f3ff");
      }
    }
    function weather(){
      for(let j=0;j<9;j++){
        const d=(j/9+t*.045)%1;
        const x=100+270*d, y=144+Math.sin(5*d)*13;
        const v=s.id===5?cold:pale;
        if(j<3)light(x,y,v,true,1.4)
      }
      if(s.id!==5&&s.id!==7)return;
      const snow=s.id===5;
      for(let i=0;i<(snow?100:220);i++){
        const x=random(i*21+3)*1540-100, y=85+335*((random(i+90)+t*(snow?.14:1.36))%1);
        if(snow)disk(x+42*Math.sin(i+t),y,.5+random(i+123)*2,"#ebf4ff99");
        else line([[x-(y-85)*.23,y],[x-(y-85)*.23-5,y+22]],"#c1e7ff47",1.3);
      }
      if(!snow && !reduced.matches)glow(1140,165,250,"#daebff",Math.pow(Math.max(0,Math.cos(1.3*t)),200)*.26);
    }
    function runway(x,y,w,h,powered,ice=false) {
      const left=x-w*.5,right=x+w*.5;
      line([[x-27,y],[x+27,y],[right,y+h],[left,y+h]],grad(0,y,0,y+h,"#455668","#0a1420"),1,true);
      for(const d of [-1,1]){
        const lineX=x+d*(w/2-25);
        line([[x+d*21,y],[lineX,y+h]],"#c5d7e5",2);
      }
      for(let j=0;j<21;j++){
        const k=Math.floor(j/7),on=k<powered;
        const u=(j/21)**1.55,Y=y+h*u,X=24+(w/2-24)*u;
        if(ice&&!on)line([[x-X,Y],[x+X,Y],[x+X+8,Y+9],[x-X-8,Y+9]],"#cdeefe95",1,true);
        for(const d of [-1,1])light(x+d*X,Y,ice?gold:cold,on,1.4+3*u);
        if(j%2===0)rect(x-1-1.7*u,Y,2+3.4*u,2+6*u,on?pale:"#62737f");
      }
    }


    function lights(x,y,dist,c=aqua){
      for(let j=0;j<3;j++){
        const d=x+(j-1)*dist;
        rect(d-dist*.42,y-6,dist*.84,12,"#05121d",3);
        const on=s.cleared>j || s.matched&&j===s.sector;
        if(on)glow(d,y,dist*.63,c,.6,.32);
        rect(d-dist*.38,y-3,dist*.76,6,on?c:"#2e404e",1);
      }
    }
    function housing(x,y,w,h){
      post(x+52,y+h-5,431-y-h);post(x+w-52,y+h-5,431-y-h);
      rect(x,y,w,h,metal(x,y,h,false,true),18,"#64849c");
      rect(x+6,y+6,w-12,h-12,"#071320",12,"#91a8bf54");
      rect(x+11,y+11,w-22,h-22,grad(x,y,x+w,y+h,"#152839","#0c1822","#182b3c"),9);
      g.save();g.beginPath();g.roundRect(x+11,y+11,w-22,h-22,9);g.clip();
      for(let k=0;k<w+h;k+=22)line([[x+k-h,y+h],[x+k,y]],"#abc7dd08");
      g.restore();
      for(let j=0;j<4;j++)bolt(x+(j%2?w-9:9),y+(j>=2?h-9:9),2);
    }
    function steam(loadOnly){
      const r=s.final, pump=s.id===6, cool=s.id===4;
      const flow=s.flow,rate=flow/r.flow;
      if(pump){
        runway(1090,245,306,172,s.cleared);
        const gate=[[700,188],[849,188],[849,293],[952,293]];
        pipe(gate,s.matched?aqua:gold,rate*140,9);
        housing(898,126,327,109);
        for(let k=0;k<3;k++){
          const x=931+k*105;
          for(let i=0;i<5;i++){
            const active=s.read/40*15>k*5+i;
            rect(x+i*13,151,9,38,"#06121a",3);
            if(active){
              rect(x+i*13,151,9,38,k<=s.cleared?aqua:gold,3);
              glow(x+i*13+3,170,24,aqua,.18,2);
            }
          }
        }
        lights(1061,208,95);
      }else if(cool){
        // River discharge temperature follows the measured return.
        const waterColor=s.alarm?danger:cold;
        rect(836,339,415,82,grad(0,339,0,421,waterColor+"c8","#0a2336"),4);
        for(let j=0;j<78;j++){
          const x=844+368*((random(j+10)+t*(.03+.08*random(j)))%1);
          rect(x,341+75*random(j*23),8+random(j)*26,1.5,"#d8f7ff84");
        }
        pipe([[710,267],[930,267],[930,304]],waterColor,s.coolant*.35,33);
        flange(851,267,64);
        for(let i=0;i<19;i++){
          const u=(random(i)+t*1.5)%1;
          line([[913+33*random(i),296],[913+33*random(i),337+14*u]],i%3?waterColor:pale,2);
          disk(930+(i-9)*5*u,345-15*Math.sin(u*Math.PI),1.5,waterColor);
        }
        light(925,343,waterColor,true,4);
        housing(983,125,244,203);
        for(let j=0;j<3;j++){
          const off=j===2&&s.sector===1;
          const x=1034+j*71;
          disk(x,198,34,metal(x,162,70));disk(x,198,29,voidColor);
          for(let m=0;m<6;m++){
            g.save();g.translate(x,198);g.rotate(m*tau/6+(off?0:s.coolant*t*.018));
            line([[0,4],[7,6],[4,25],[-10,24]],off?"#324151":"#83c9df",1,true);g.restore();
          }
          bolt(x,198,6);light(x,250,off?danger:aqua,true,4);
        }
        status(1105,291,fmt(s.coolant)+" kg/s",cold,180);
      }else{
        runway(1089,248,337,173,s.cleared,true);
        pipe([[670,271],[871,271],[871,347]],gold,120,18);
        for(let i=0;i<3;i++){
          let y=316+i*25;
          const on=i<s.cleared;
          glow(1040,y,133,gold,on?.33:.035,.18);
          pipe([[873,y],[956+10*i,y]],on?gold:cold,on?100:0,6);
          if(on)for(let m=0;m<12;m++)glow(976+random(m)*240,y-57*((t*.53+random(m))%1),26,pale,.045);
        }
        housing(935,120,296,111);
        lights(1084,199,83);
        tag(1084,161,fmt(s.flow+s.water,2)+" kg/s",pale,25);
      }
      if(loadOnly)return;
      housing(107,108,702,303);
      // Use the tuning bench's physical drawings without duplicating its text.
      // Display the changing command, conversion and outputs on the HUD.
      g.save();g.translate(122,110);g.scale(.884,.75);
      const label=g.fillText;
      g.fillText=()=>{};
      if(pump){
        drawCycle(g,{device:"rankine"},2,{...r,flow,power:s.read,boilerMW:r.boilerMW*rate,
          rejectedMW:s.heat/1000,lit:s.matched,rise:s.rise},t);
      }else{
        drawPlant(g,{device:cool?"condenser":"mixer"},1,{...r,flow,
          water:cool?s.coolant:s.water,quality:cool?r.quality:s.quality,heat:s.heat,rise:s.read},t);
      }
      g.fillText=label;
      g.restore();
      if(pump) {
        status(374,237,fmt(s.flow,2)+" kg/s",gold);
        status(376,278,"x = "+fmt(r.quality,4),aqua);
        status(684,284,"Qout "+fmt(s.heat/1000,1)+" MW",cold,158);
      }else if(cool){
        status(226,165,fmt(s.flow,2)+" kg/s",gold,151);
        status(679,359,"Q "+fmt(s.heat/1000,1)+" MW",aqua,137);
        lights(695,223,35);
      }else{
        status(245,146,fmt(s.flow,2)+" kg/s",gold,145);
        status(248,371,fmt(s.water,2)+" kg/s",cold,145);
        status(694,211,fmt(s.read,1)+"%",aqua,126);
      }
      ticks(129,395,90,cold);
    }
    function receiver(){
      const gate=s.id===7, cabin=s.id===8, v=s.u;
      const col=cabin?aqua:cold, pressure=clamp(s.pressure/s.final.pressure);
      post(205,350,76);post(535,350,76);
      // Tank wall, inspection slit, tie bands and two pressure sensors.
      const height=227, top=144;
      rect(97,top,550,height,metal(97,top,height),110,"#c3ddec");
      rect(132,top-2,489,height+4,metal(132,top,height,false,true),80);
      rect(151,165,440,184,"#0b1822",54,"#b1c6df");
      rect(159,174,424,166,grad(0,175,0,341,"#0c1827","#22618a","#0f3048"),44);
      glow(410,244,244,col,.28*pressure,.43);
      g.save();g.beginPath();g.roundRect(159,174,424,166,44);g.clip();
      for(let j=0;j<135*clamp(s.mass/s.final.mass);j++){
        const a=random(j+134)*tau,p=(.2+random(j)*.75);
        const x=163+411*((random(j*47)+.15*t*p+.07*Math.sin(2*t+a))%1);
        const y=188+136*random(j*37+100)+15*Math.cos(t*2+a);
        disk(x,y,1.4+1.8*p,j%3?col:"#d4fdff");
        if(cabin)disk(x+4,y+3,2.1,"#cef3ff");
      }
      if(s.id===9){
        // Cooling complete. The lower resistor is physically present and off.
        for(let k=0;k<14;k++)rect(232+20*k,312,14,11,"#778791",3);
      }
      line([[272,339],[349,174],[407,174],[330,339]],"#d5f7ff10",1,true);
      line([[350,339],[429,174],[449,174],[370,339]],"#d5f7ff0a",1,true);
      g.restore();
      for(const x of [174,565]){
        flange(x,257,239);
        rect(x+9,151,5,214,"#1b303d");
        for(let j=0;j<4;j++)bolt(x,188+j*46,2.6);
      }
      rect(239,130,137,17,metal(239,130,17),3);
      rect(244,114,128,20,"#132a36",2);
      for(let k=0;k<19;k++)rect(253+6*k,120,4,10,k/19<pressure?col:"#213343");
      status(371,248,fmt(s.pressure/(gate?1000:1),gate?2:0)+(gate?" MPa":" kPa"),col,168);
      status(371,282,fmt(s.temperature,0)+" K",pale,128);
      pipe([[636,258],[gate?752:920,258]],col,gate?Math.abs(s.command-v)*450:s.flow*1340,22);
      flange(635,258,62);valve(715,258,v,col);
      if(gate){
        const open=s.cleared===3?0:Math.max(0,1-v/.82)*158;
        rect(929,121,295,297,"#0c1a28",8,"#a8c1cd");
        rect(945,133,262,257,"#dadcda",2);
        for(let y=151;y<377;y+=29)rect(956,y,239,4,"#344659");
        rect(934,126,285,255,metal(934,126,255,false,true),2);
        const y=400-open;
        rect(944,y,265,open,grad(0,y,0,404,"#87b2cc66","#e0faffba"));
        for(let j=0;j<10;j++)rect(944,137+(y-146)*j/10,265,(y-146)*.085,metal(944,137+(y-146)*j/10,(y-146)*.085,false,true));
        rect(944,y-10,265,15,"#0c1724",2);rect(944,y-7,265,3,aqua);
        for(let x=950;x<1200;x+=34)rect(x,125,16,4,gold);
        const L=783+138*v;
        rect(745,229,190,58,metal(745,229,58),5);rect(751,235,174,46,"#091723",4);
        rect(751,236,L-751,44,col+"6a");rect(L,251,966-L,14,metal(L,251,14));
        flange(L,258,48);
        status(835,178,fmt(80*v)+" L",cold,117);
        lights(1075,174,63);
      }else if(cabin){
        housing(836,126,400,278);
        for(let k=0;k<3;k++){
          const x=916+120*k, live=k===s.sector;
          pipe([[x,317],[x,348]],col,live?s.flow*1400:0,10);
          rect(x-46,159,92,163,metal(x-46,159,92,true),36);
          rect(x-34,170,68,143,"#102734",27);
          const level=k<s.cleared?1:live?clamp(s.read/110):0;
          const h=99*level;
          rect(x-22,294-h,44,h,col+"8c",7);
          for(let j=0;j<8;j++)rect(x-22,206+12*j,12,2,pale);
          light(x,186,live?gold:aqua,k<=s.cleared,4);
          tag(x,262,["A","B","C"][k],pale,23);
        }
        pipe([[857,346],[1155,346]],aqua,s.flow*1430,10);
        lights(1035,379,90);
      }else{
        housing(856,144,391,224);
        g.save();g.beginPath();g.rect(876,163,352,184);g.clip();
        const a=clamp(s.read/51);
        for(let i=-6;i<=6;i++){
          let path=[];
          for(let j=0;j<=36;j++){
            const x=878+j*10, d=(x-1028)/98;
            const y=256+i*13+(i<0?-23:14)*Math.exp(-d*d);
            path.push([x,y]);
          }
          line(path,cold+"25");fluid(path,cold,550*a,1.5,i*4);
        }
        rect(1051,266,12,87,metal(1051,266,12,true));
        g.beginPath();g.moveTo(949,259);g.bezierCurveTo(945,214,1115,255,1177,273);
        g.bezierCurveTo(1104,267,956,286,949,259);
        g.fillStyle=metal(949,237,36);g.fill();g.strokeStyle=pale;g.lineWidth=2;g.stroke();
        g.restore();
        lights(1050,332,70);
      }
    }
    // Stack two live camera crops on tall displays so the installed unit
    // and its load are each wide enough to read.
    function panes(paint) {
      const split=height>width*.64;
      const seam=Math.round(height*.47);
      function view(y,h,center,span,loadOnly=false){
        const z=Math.min(width/span,h/(split?358:438));
        boxleft=center-width/z/2;
        boxright=boxleft+width/z;
        high=260-h/z/2;
        g.save();g.setTransform(px,0,0,px,0,0);
        g.beginPath();g.rect(0,y,width,h);g.clip();
        g.setTransform(px*z,0,0,px*z,-boxleft*px*z,(y-high*z)*px);
        paint(loadOnly);
        g.restore();
      }
      if(!split)return view(0,height,670,1310);
      view(0,seam,s.id<=6?423:386,s.id<=6?822:755);
      view(seam,height-seam,s.id===7?995:1050,s.id===7?586:515,true);
      rect(0,seam*px-2,width*px,4,"#081219");
      rect(0,seam*px+2,width*px,1,"#8fa8b6");
    }
    function dynamic(loadOnly){
      weather();
      if(s.id<=6)steam(loadOnly);else receiver();
      for(let j=0;j<3;j++)light(625+j*45,81,s.cleared>j?aqua:gold,s.cleared>j||s.sector===j&&s.matched,4);
      const shade=grad(0,high,0,520-high,"#07111c85","#070f1b00","#050f1800","#06131b00","#08111ab1");
      rect(boxleft,high-2,boxright-boxleft,524-2*high,shade);
    }
    function draw(time){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      t=reduced.matches?0:time;
      if(w!==width||h!==height){
        width=w;height=h;
        px=Math.min(2,window.devicePixelRatio||1);
        canvas.width=bg.width=Math.ceil(w*px);
        canvas.height=bg.height=Math.ceil(h*px);
        panes(base);
        bg.getContext("2d").drawImage(canvas,0,0);
      }
      g.setTransform(1,0,0,1,0,0);g.drawImage(bg,0,0);
      panes(dynamic);
    }
    return draw;
  }


  function mount(el,options) {
    const s=state(options.mission?.id??options.id, options.values??options.history), job=s.job;
    const root=document.createElement("div");
    root.className="dpGame";
    root.innerHTML=`<div class="dpTop">
      <div class="dpJob"><h2>${job.call}</h2><div class="dpMilestones">${job.zones.map((v,i)=>`<span><b>${i+1}</b>${v}</span>`).join("")}</div></div>
      <div class="dpTime"><b>18.0 s</b><div><i></i></div></div>
    </div>
    <div class="dpWorld">
      <canvas role="img" aria-label="${job.call} cutaway"></canvas>
      <div class="dpPrompt">
        <div class="dpBrief">${job.brief}</div>
        <button type="button" class="dpStart">Start <kbd>Space</kbd></button>
      </div>
    </div>
    <div class="dpPanel">
      <div class="dpReadout"><div><span>${job.read}</span><b class="dpNumber"></b></div>
        <div class="dpMeter"><div class="dpTube"><i></i><div class="dpTarget"></div><div class="dpNeedle"></div></div>
        <div class="dpCaption"><span>Target</span><b class="dpRange"></b></div></div>
        <div class="dpState"><b class="dpCue" role="status"></b><div class="dpHold"><i></i></div></div>
      </div>
      <div class="dpCommand">
        <button type="button" data-shift="-1" aria-label="Decrease ${job.work}"><kbd>A</kbd> −</button>
        <label><b>${job.work}</b><input class="dpControl" type="range" min="0" max="1000" step="1"><output></output></label>
        <button type="button" data-shift="1" aria-label="Increase ${job.work}">+ <kbd>D</kbd></button>
      </div>
      <div class="dpFormula"><span></span><b></b><em></em></div>
    </div>`;
    el.append(root);
    const $=q=>root.querySelector(q), canvas=$("canvas");
    const draw=bay(canvas,s), slider=$(".dpControl"), start=$(".dpStart");
    const blocked=()=>document.hidden||options.paused?.();
    const ping=t=>globalThis.Radio?.ping(t);
    function begin(){
      if(s.start||blocked()||dead)return;
      s.start=true;
      root.classList.add("dpRunning");
      $(".dpPrompt").hidden=true;
      ping("ready");
    }
    const ac=new AbortController(),on=(el,k,h)=>el.addEventListener(k,h,{signal: ac.signal});
    const keys=new Map();
    const buttons=[...root.querySelectorAll("[data-shift]")];
    function clear(){
      keys.clear();
      for(const b of buttons)b.classList.remove("active");
    }
    function adjust(k,dir){
      if(s.finished||blocked()||dead)return;
      begin();keys.set(k,dir);
      s.command=clamp(s.command+dir*.012);
    }
    on(start,"click",begin);
    on(slider,"input",()=>{
      if(s.finished||blocked())return;
      begin();
      s.command=+slider.value/1000;
    });
    for(const b of buttons){
      on(b,"pointerdown",e=>{
        if(blocked()||s.finished)return;
        e.preventDefault();b.setPointerCapture(e.pointerId);
        adjust(e.pointerId,+b.dataset.shift);
      });
      on(b,"click",e=>{if(!e.detail){adjust("click",+b.dataset.shift);keys.delete("click")}});
      for(const ev of ["pointerup","pointercancel","lostpointercapture"])on(b,ev,e=>keys.delete(e.pointerId));
    }
    const direction={a:-1,arrowleft:-1,arrowdown:-1,d:1,arrowright:1,arrowup:1};
    on(window,"keydown",e=>{
      if(s.finished||blocked()||e.metaKey||e.altKey||e.ctrlKey)return;
      const key=e.key.toLowerCase();
      if(key===" "&&!s.start){e.preventDefault();begin();return}
      const dir=direction[key];
      if(!dir)return;
      e.preventDefault();
      if(!e.repeat&&!keys.has(key))adjust(key,dir);
    });
    on(window,"keyup",e=>keys.delete(e.key.toLowerCase()));
    on(window,"blur",clear);
    let raf=0,last=0,dead=false,t=0,drawAt=-1,noticeAt=-5,endAt=Infinity,reported=false;
    const percent=z=>(100*clamp(z)).toFixed(3)+"%";
    const levels=[...root.querySelectorAll(".dpMilestones span")];
    function label(q,v){
      const a=$(q);if(a.textContent!==v)a.textContent=v;
    }
    function update(){
      const [lo,hi]=job.demand[s.sector], [min,max]=job.scale, scale=v=>(v-min)/(max-min);
      const remain=Math.max(0,s.limit-s.elapsed);
      root.dataset.phase=s.finished?(s.outcome.win?"win":"loss"):s.start?"running":"ready";
      root.dataset.stage=s.sector;
      root.dataset.need=s.need;
      root.dataset.stable=+s.matched;
      root.classList.toggle("dpGood",s.matched);
      root.classList.toggle("dpWarn",!!s.alarm || remain<4);
      label(".dpTime b",fmt(remain)+" s");
      $(".dpTime i").style.width=percent(remain/s.limit);
      levels.forEach((a,i)=>{
        a.classList.toggle("done",i<s.cleared);
        a.classList.toggle("next",i===s.sector&&i>=s.cleared);
      });
      // A rounded value just outside the band must not look like a hit.
      const fixed=fmt(s.read,job.digits);
      const edge=s.matched?"":s.read<lo&&+fixed>=lo?"<":s.read>hi&&+fixed<=hi?">":"";
      label(".dpNumber",edge+fixed+" "+job.unit);
      label(".dpRange",lo+"–"+hi+" "+job.unit);
      $(".dpTarget").style.left=percent(scale(lo));
      $(".dpTarget").style.width=percent((hi-lo)/(max-min));
      $(".dpNeedle").style.left=percent(scale(s.read));
      $(".dpTube i").style.width=percent(scale(s.read));
      const d=s.need>0?"D  ·  Increase":"A  ·  Decrease";
      let cue=s.finished?(s.outcome.win?"Complete":"Stopped")
        :!s.start?"Hold green 1.1 s"
        :s.matched?"Steady  "+fmt(Math.max(0,HOLD-s.hold))+" s"
        :s.alarm&&s.id===4?"D  ·  Divert now":d;
      label(".dpCue",cue);
      $(".dpHold i").style.width=percent(s.exposure>0&&s.alarm?s.exposure/4:s.hold/HOLD);
      slider.value=Math.round(s.command*1000);
      slider.setAttribute("aria-valuetext",s.cmd);
      label(".dpCommand output",s.cmd);
      label(".dpFormula span",s.law);
      label(".dpFormula b",s.math);
      label(".dpFormula em",s.alarm||s.aux);
    }
    function frame(stamp){
      if(dead)return;
      const dt=last?clamp((stamp-last)/1000,0,.14):0;last=stamp;
      if(blocked()&&!reported){
        clear();
        last=0;
      }else if(!document.hidden){
        t+=dt;
        if(s.start&&!s.finished){
          const dirs=new Set(keys.values());
          const dir=Number(dirs.has(1))-Number(dirs.has(-1));
          for(const b of buttons)b.classList.toggle("active",dirs.has(+b.dataset.shift));
          const old=s.sector,lock=s.matched;
          // Integrate held keys and mass balance with independent short steps.
          for(let b=dt;b>1e-9&&!s.finished;){
            const h=Math.min(.01,b); b-=h;
            if(dir)s.command=clamp(s.command+dir*h*(s.matched?.34:.48));
            step(s,h);
          }
          if(s.finished){
            endAt=t+.85;clear();
            for(const b of [...buttons,slider])b.disabled=true;
          }else if(old!==s.sector)ping("perfect");
          else if(s.matched&&!lock)ping("sync");
          else if((s.alarm||s.limit-s.elapsed<4)&&t-noticeAt>2.8){ping("warn");noticeAt=t}
        }
        if(!reported)update();
        if(t-drawAt>=1/48||drawAt<0){
          draw(t);drawAt=t;
        }
        if(!reported&&t>=endAt) {
          reported=true;
          root.classList.add("dpEnded");
          options.onEnd(s.outcome);
        }
      }
      if(!dead)raf=requestAnimationFrame(frame);
    }
    update();
    raf=requestAnimationFrame(frame);
    return ()=>{dead=true;ac.abort();cancelAnimationFrame(raf);root.remove()};
  }
  return {mount,state,step,jobs};
})();

