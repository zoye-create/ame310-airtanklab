/* Steam and receiver workbench cutaways. Particles trace working fluid,
   waves mark heat exchange and striped shafts identify mechanical work.
   These short loops illustrate process order, not the rate of the solve. */
globalThis.SteamFlow = function SteamFlow({ctx:g, id, t, on, live, flow, colors, aspect}) {
  const {air, hot, water, steam, work, mint, metal} = colors;
  const dark = "#09141f", seam = "#243c4c", edge = "#9fb9cb";
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const clamp = x => Math.max(0, Math.min(1, x));
  const radial = Math.max(.75, Math.min(1.8, 1000 / (120 * (aspect || 8.33))));
  const time = t * (id <= 6 && live ? 1.15 : 1);
  function tone(x, y, X, Y, ...cs) {
    const ramp = g.createLinearGradient(x,y,X,Y);
    cs.forEach((c,i)=>ramp.addColorStop(i/(cs.length-1), c));
    return ramp;
  }
  const steel = (y,h) => tone(0,y,0,y+h,"#577287","#d7e9ef","#809aaa","#405974","#263a4e","#829bac");
  function box(x,y,w,h,r,c,stroke,lw=2) {
    g.beginPath(); g.roundRect(x,y,w,h,r);
    if (c) { g.fillStyle = c; g.fill(); }
    if (stroke) { g.strokeStyle=stroke; g.lineWidth=lw; g.stroke(); }
  }
  function dot(x,y,r,c) {
    g.beginPath(); g.arc(x,y,r,0,TAU); g.fillStyle=c; g.fill();
  }
  function line(d,c,w=2) {
    g.strokeStyle=c; g.lineWidth=w;
    g.stroke(new Path2D(d));
  }
  function shadow(d,c) { g.fillStyle=c; g.fill(new Path2D(d)); }
  function pipe(d,c,open,width=13,speed=106) {
    if (!open) {
      g.save(); g.setLineDash([6,8]); line(d,"#68869b88",3); g.restore();
      return;
    }
    line(d,"#06111b",width+7); line(d,metal,width+4); line(d,seam,width+1);
    if (speed) flow(d,c,width,speed);
    else line(d,c+"66",width-2);
  }
  function flange(x,y,h=32) {
    box(x-5,y-h/2,10,h,2,steel(y-h/2,h),dark,1.5);
    dot(x,y+10,1.6,seam); dot(x,y-10,1.6,seam);
  }
  function casework(x,y,w,h,r,c) {
    box(x,y,w,h,r,steel(y,h),dark);
    box(x+7,y+6,w-14,h-12,r*.8,c,dark);
  }
  // Only the fitted stage drives its rotor, needle or internal fluid.
  function part(i,draw) {
    g.save();
    if (!on[i]) g.globalAlpha *= .28;
    draw(on[i],on[i] ? time : 0);
    g.restore();
  }
  function wheel(x,y,r,clock,c) {
    g.save(); g.translate(x,y); g.scale(radial,1);
    dot(0,0,r+5,dark); dot(0,0,r+3,steel(-r,2*r)); dot(0,0,r-2,dark);
    dot(0,0,r-4,c+"49");
    g.rotate(clock);
    for (let j=0;j<8;j++) {
      g.rotate(TAU/8);
      shadow(`M0 -6 Q${-r*.4} ${-r*.54} -2 ${-r+4} L5 ${-r+6} Q${-r*.14} ${-r*.51} 4 -6 Z`,
        j%2 ? c : "#d7e8eb");
    }
    dot(0,0,r*.33,dark); dot(0,0,r*.23,steel(-7,15)); dot(0,0,2.5,c);
    g.restore();
  }
  function valve(i,x,y,c,open=true) {
    part(i,(active,clock)=>{
      const a = open ? c : "#fa6c4e";
      box(x-53,y-14,106,28,10,steel(y-14,28),dark);
      flange(x-53,y); flange(x+53,y);
      box(x-5,y-28,10,24,2,edge,dark);
      box(x-29,y-34+(open?0:5),58,9,4,steel(y-33,9),dark);
      if (active) box(x-24,y-32+(open?0:5),48,4,2,a);
      dot(x,y,22,dark); dot(x,y,19,steel(y-19,38)); dot(x,y,15,dark);
      if (active) {
        if (open) flow(`M${x-47} ${y} L${x+47} ${y}`,c,12,135);
        else box(x-5,y-14,10,28,2,a);
        const w = 4.2+1.1*sin(clock*6);
        dot(x,y+30,w+2,dark); dot(x,y+30,w,a);
      }
    });
  }
  function feed(i,x,y,c,open) {
    part(i,(active,clock)=>{
      casework(x-76,y-17,152,34,8,dark);
      for (let k=-60;k<=60;k+=15) box(x+k-3,y-23,6,46,1,steel(y-23,46),dark,1);
      flange(x-76,y,47); flange(x+76,y,47);
      if (active) {
        if (open) flow(`M${x-71} ${y} L${x+71} ${y}`,c,13,120);
        else line(`M${x-71} ${y} L${x+71} ${y}`,c+"66",8);
        dot(x+59,y-15,3+sin(clock*5),open?mint:hot);
      }
    });
  }
  // Only heat crosses the solid wall. Each wave stays distinct from the pipe tracer.
  function heat(x,y,dir,clock,count) {
    for (let j=0;j<count;j++) {
      const u=x+j*20, a=3*sin(clock*7+j);
      line(`M${u} ${y} q${a*2} ${dir*4} 0 ${dir*8} t0 ${dir*8}`,work,3);
      line(`M${u-4} ${y+dir*12} l4 ${dir*5} 4 ${-dir*5}`,work,2);
    }
  }
  function droplets(x,y,w,h,clock,n=15) {
    for (let i=0;i<n;i++) {
      const p=(i*.31+clock*(.83+(i%3)*.2))%1;
      const u=x + w*((i*.618)%1), v=y+h*p*p;
      line(`M${u} ${v} l0 ${2+p*4}`,air,2.8);
    }
  }
  function boiler() {
    part(1,(active,clock)=>{
      casework(283,6,184,83,15,"#332229");
      if (!active) return;
      box(291,13,168,37,8,tone(0,13,0,49,"#ff8139bf","#c1522a50"));
      box(291,49,168,22,2,tone(0,49,0,71,air,"#18679a"));
      for(let j=0;j<19;j++){
        const p=(clock*(.8+(j%4)*.16)+j*.37)%1;
        const a=298+(j*.618%1)*155+sin(p*6+j)*3;
        dot(a,67-46*p,1.5+2.6*p,p>.4 ? "#ffcf8a" : steam);
      }
      for (let i=0;i<15;i++){
        const x=297+i*11,h=9+5*sin(clock*8+i*7);
        shadow(`M${x-5} 81 l5 ${-h} 6 ${h}Z`,i%2?hot:work);
      }
      flow("M292 58 L345 58",water,9,71);
      flow("M369 32 L454 32",hot,10,84);
    });
  }
  function turbine() {
    part(2,(active,clock)=>{
      const shell="M532 31 L689 7 L699 7 L699 91 L689 91 L532 67 Z";
      shadow(shell,steel(6,86)); line(shell,dark,2);
      shadow("M541 36 L690 14 L690 84 L541 62 Z",dark);
      box(516,44,211,10,3,steel(44,10),dark,1);
      for (let i=0;i<7;i++) {
        const x=549+i*21, h=14+3*i;
        box(x-4,49-h,10,h*2,1,i%2 ? "#cc7e41" : steel(49-h,h*2),seam,1);
        if (active) {
          const p=(clock*2+i*.35)%1;
          line(`M${x-3} ${48-h+2*p*h} l7 4`,steam,3);
        }
      }
      if (!active) return;
      for(const side of [-1,1]){
        flow(`M537 ${49+side*9} L610 ${49+side*14}`,hot,7,137);
        flow(`M610 ${49+side*14} L696 ${49+side*25}`,steam,10,139);
      }
      // A separate output collar pulses when the generator is linked.
      box(696,33,12,32,2,steel(33,32),dark);
      box(708,40,19,18,1,live?mint:work,dark);
      line(`M712 ${44+8*(clock*4%1)} l10 -2`,dark,3);
    });
  }
  function rankine(){
    // Feedwater and exhaust are never joined through a vacant device.
    pipe("M875 84 L875 95 Q875 107 862 107 L138 107 Q125 107 125 94 L125 83",water,on[3]&&on[0],11,124);
    pipe("M125 50 L245 50 Q258 50 266 57 L290 57",water,on[0]&&on[1]);
    pipe("M457 32 L511 32 Q522 32 530 39 L546 39",hot,on[1]&&on[2],14,149);
    pipe("M686 24 L769 24 Q778 24 779 30 L799 30",steam,on[2]&&on[3],15,136);
    part(0,(_,clock)=>wheel(125,50,37,clock*4.8,water));
    boiler(); turbine();
    part(3,(active,clock)=>{
      casework(788,4,174,86,16,"#103041");
      if(!active)return;
      box(796,68,158,16,7,water+"9f");
      flow("M798 28 L938 28",steam,11,98);
      droplets(804,34,140,35,clock,18);
      // Coolant remains in its tubes as the vapor condenses outside.
      for(const y of [46,57]){
        box(794,y-5,162,10,4,dark,edge,1);
        flow(`M950 ${y} L800 ${y}`,air,5,112);
      }
      flow("M941 76 L875 76 L875 83",water,8,82);
      flow("M809 76 L875 76",water,8,82);
    });
  }
  function condenser() {
    // Two distinct streams. Steam condenses above the wall while river water
    // flows in the opposite direction inside an independent cooling tube.
    pipe("M11 40 L72 40",hot,on[0]);
    pipe("M178 40 L283 40",hot,on[0]&&on[1]);
    pipe("M468 40 L542 40 L557 35",water,on[1]&&on[2]);
    pipe("M694 57 L756 57 Q766 57 766 67",water,on[2],11,85);
    pipe("M987 87 L876 87",water,on[3]);
    pipe("M876 87 L468 87",water,on[3]&&on[1]);
    pipe("M285 87 L196 87",mint,on[3]&&on[1]);
    valve(0,125,40,hot);
    part(1,(active,clock)=>{
      casework(275,5,200,107,18,"#101e29");
      if(!active)return;
      box(283,13,184,43,8,tone(288,0,455,0,"#7f3e25","#804f3c","#17597f"));
      flow("M285 39 Q307 23 331 23 L382 23",hot,11,109);
      droplets(338,24,114,21,clock);
      flow("M356 49 Q414 49 463 40",water,9,109);
      box(284,54,182,7,2,steel(54,7));
      heat(316,58,1,clock,7);
      box(281,77,188,20,6,dark,edge,1.5);
      flow("M466 87 L375 87",water,13,133);
      flow("M375 87 L284 87",mint,13,133);
    });
    part(2,(active,clock)=>{
      casework(543,7,165,68,27,"#112635");
      if(!active)return;
      box(558,45,135,22,11,tone(0,45,0,69,air,"#144f95"));
      flow("M551 31 L602 31",water,8,74);
      droplets(594,25,75,20,clock,8);
      flow("M604 55 L704 55",water,9,89);
      for(const x of [567,683])flange(x,41,64);
    });
    part(3,(_,clock)=>wheel(875,73,36,-clock*5,water));
  }

  function mixer() {
    // A common chamber receives two inlets. The central shaft transmits work
    // without connecting the two inlet lines or adding mass.
    const chamber = on[3];
    pipe("M10 36 L72 36",hot,on[0]);
    pipe("M175 36 L486 36 Q525 36 552 18 L784 18 L803 32",hot,on[0]&&chamber,11,129);
    pipe("M216 90 L299 90",water,on[1]);
    pipe("M451 90 L490 90 Q525 90 552 105 L784 105 L803 90",water,on[1]&&chamber,11,106);
    pipe("M928 60 L991 60",steam,on[0]&&on[1]&&chamber,15);
    valve(0,125,36,hot); feed(1,375,90,water,true);
    part(2,(active,clock)=>{
      box(639,55,160,12,4,steel(55,12),dark);
      if (active) {
        for(let x=681;x<=776;x+=17){
          const z=(clock*2.6)%1;
          line(`M${x+4*z} 56 l5 10`,live?mint:work,4);
        }
      }
      wheel(625,61,28,clock*6,work);
    });
    part(3,(active,clock)=>{
      casework(786,7,157,106,32,"#0b1d29");
      if(!active)return;
      box(796,16,137,88,25,tone(0,15,0,107,
        on[0]?"#773e2d":seam,"#19415a",on[1]?"#0d54a1":seam));
      if(on[0])flow("M800 32 Q850 19 873 48 Q890 67 912 59",hot,12,91);
      if(on[1])flow("M800 89 Q847 98 873 77 Q898 52 912 59",water,12,94);
      const spin=on[2]?clock*3:clock;
      for(let j=0;j<25;j++) {
        const a=j*2.4+spin, rx=14+(j*7%38);
        dot(857+rx*cos(a),60+rx*.68*sin(a),2+(j%3)*.4,steam);
      }
      if(on[0]&&on[1])flow("M877 60 L937 60",steam,13,120);
    });
  }

  function gauge(reading,isP) {
    part(3,(active,clock)=>{
      g.save(); g.translate(876,60); g.scale(radial,1);
      dot(0,0,53,dark); dot(0,0,51,steel(-51,102)); dot(0,0,44,dark);
      const sweep=q=>TAU*(.375+.75*q);
      for(let k=0;k<=24;k++){
        const a=sweep(k/24), r=k%4 ? 33 : 29;
        line(`M${r*cos(a)} ${r*sin(a)} L${39*cos(a)} ${39*sin(a)}`,k>19?hot:k<6?air:edge,k%4?2:3);
      }
      if(active) {
        const theta=sweep(reading), c=isP?mint:work;
        g.beginPath(); g.arc(0,0,42,sweep(0),theta); g.lineWidth=3; g.strokeStyle=c; g.stroke();
        g.save(); g.rotate(theta); shadow("M-9 -4 L38 0 L-9 4 Z",c); g.restore();
        dot(0,0,8,dark); dot(0,0,5,steam);
        for(let k=0;k<5;k++){
          box(-14+k*6,23,4,5,1,(k+.2)/5<reading?c:seam);
        }
      }
      g.restore();
    });
  }
  function probe(x,active) {
    // Thin solid sensing lead. Mass never exits via the instruments.
    const end=876-49*radial;
    box(x-7,55,end-x+13,10,4,steel(55,10),dark,1);
    if(active) {
      line(`M${x} 60 H${end}`,mint,2);
      dot(x+(end-x)*(time*1.57%1),60,3.8,steam);
    }
    flange(x+5,60,28);
  }
  function receiver() {
    const shelter=id===7, oxygen=id===8, tank=shelter?2:1;
    const phase=(time%6.6)/6.6, q=clamp(phase/.54);
    // A brief return to the starting snapshot separates each preview.
    const repeat=clamp((phase-.93)/.07), cooling=oxygen?0:clamp((phase-.54)/.39);
    const supply=on[0]&&(!shelter||on[1]), filling=supply&&on[tank]&&phase<.54;
    const admitted=supply?q*(1-repeat):0, closed=supply&&on[tank]&&phase>=.54;
    const temp=clamp((oxygen ? .7 : 1)*admitted*(1-.81*cooling));
    const color=oxygen?mint:air;
    if (shelter){
      pipe("M8 60 L49 60",air,on[0],13,closed?0:128);
      feed(0,125,60,air,!closed);
      pipe("M201 60 L322 60",air,on[0]&&on[1],13,closed?0:130);
      valve(1,375,60,air,!closed);
      pipe("M429 60 L508 60",air,on[1]&&on[2],13,filling?125:0);
    } else if(oxygen) {
      pipe("M8 60 L72 60",color,on[0],13,closed?0:125);
      valve(0,125,60,color,!closed);
      pipe("M178 60 L264 60",color,on[0]&&on[1],13,filling?122:0);
    } else {
      pipe("M8 60 L49 60",air,on[0],13,closed?0:116);
      feed(0,125,60,air,!closed);
      pipe("M201 60 L264 60",air,on[0]&&on[1],13,filling?120:0);
    }
    const left=shelter?496:254, right=744;
    part(tank,(active,clock)=>{
      casework(left,17,right-left,86,36,"#0a2030");
      if (!active) return;
      const n=oxygen?58:shelter?38:65, width=right-left-54;
      g.save();
      g.beginPath();g.roundRect(left+8,24,right-left-16,72,29);g.clip();
      box(left+8,24,width+38,72,20,tone(left,0,right,0,color+"58","#194862","#153548"));
      g.globalAlpha*=temp*.67;
      box(left+8,24,width+38,72,20,"#f87138");g.restore();
      if (filling) {
        flow("M"+(left+6)+" 60 l70 0",color,14,141);
        flow("M"+(left+28)+" 60 q25 0 70 -21",color,7,103);
        flow("M"+(left+28)+" 60 q25 0 70 21",color,7,103);
      }
      // Molecule count is fixed after isolation, even as the tank cools.
      const count=Math.round(n*(.23+.77*admitted));
      for(let j=0;j<count;j++){
        const x=left+26+width*(.5+.49*sin(clock*(.58+(j%6)*.09)+j*1.43));
        const y=60+27*cos(clock*(1.2+j%7*.3)+j*2.61);
        const c=j%4===0 ? steam : temp> .2+.7*((j*7)%13)/13 ? work : color;
        dot(x,y,2.5+(j%3)*.5,c);
        if(oxygen)dot(x+4*cos(j+clock*3),y+4*sin(j+clock*3),2.5,c);
      }
      if(!oxygen&&closed&&phase<.93)heat(left+41,20,-1,clock,7);
    });
    if(oxygen) {
      part(2,(active,clock)=>{
        // No heat arrows across this insulated shell.
        for(let j=0;j<11;j++){
          const x=515+j*19;
          box(x,8,16,104,7,steel(8,104),dark,1);
          box(x+2,11,12,98,6,active?"#225f85":seam);
          if(active)box(x+4,16,8,88,4,"#418ab0");
        }
        if(active) {
          for(let i=0;i<11;i++)dot(523+19*i,60,2+1.9*sin(clock*4-i*.6),mint);
          if(on[1])for (const y of [11,103])box(279,y,247,6,3,"#5daed3");
        }
      });
    } else if(!shelter){
      part(2,(active,clock)=>{
        const wired=active&&live&&filling;
        const coil="M724 38 H538 Q522 38 522 45 Q522 52 538 52 H662 Q678 52 678 60 Q678 68 662 68 H538 Q522 68 522 75 Q522 82 538 82 H724";
        line(coil,dark,13);line(coil,active ? "#88412e" : metal,9);
        if(active){
          line(coil,wired ? hot : "#ba704b",6);
          if(wired)flow(coil,work,7,126);
          else dot(723,38,3.5+sin(clock*5),work);
        }
        for(const y of [38,82])box(712,y-6,31,12,2,steel(y-6,12),dark);
      });
    }
    probe(right,on[tank]&&on[3]);
    const pressure=.09+.82*admitted*(1-.5714*cooling);
    const reading=on[tank]&&supply ? (shelter ? pressure : .14+.75*temp) : .18+.08*sin(time*3);
    gauge(reading,shelter);
  }
  g.save();
  g.lineCap=g.lineJoin="round";
  if(id===4)condenser();
  else if(id===5)mixer();
  else if(id===6)rankine();
  else receiver();
  g.restore();
};
