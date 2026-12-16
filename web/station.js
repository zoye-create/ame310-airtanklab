/* Lifts. A five-second visual replay of a solved path. Presentation time
   has no physical meaning. Every moving state uses the closed-system solver. */
globalThis.Station=(()=>{
  const unit=f=>Math.max(0,Math.min(1,f));
  const blend=(x,y,f)=>x+(y-x)*f;
  const phase=(s,a,b)=>{const f=unit((s-a)/(b-a));return f*f*(3-2*f)};
  const goals=[[],[[600,5],[18,.2]],[[1.5,.02],[200,2],[700,5]],[[2,.01],[0,.003],[371.4,3]]];
  function state(m,h,t){
    let r,work,lift,action;
    const s=m.stages,id=m.id;
    if(id===1){
      r=s[1].solve(blend(293,h[1].x,phase(t,.3,4.04)),h);
      work=r.value;
      lift=(r.volume-h[0].volume)/(h[1].volume-h[0].volume);
      action=lift>=1?"Tail clear":"Constant pressure";
    }else if(id===2){
      // A calibration within tolerance can be just off first contact. Keep
      // moving in one direction through that reading and the physical stop.
      if(t<2.1)r=s[0].solve(blend(300,h[0].x,phase(t,.08,2.1)));
      else if(t<3.74){
        const heatContact=Math.max(h[0].x,1350);
        const u=phase(t,2.1,3.74);
        if(u<.06)r=s[0].solve(blend(h[0].x,heatContact,u/.06));
        else if(u<.94)r=s[1].solve(blend(s[0].solve(heatContact).pressure,h[1].x,(u-.06)/.88));
        else r=s[1].solve(blend(h[1].x,500,(u-.94)/.06));
      } else r=s[2].solve(h[2].x*phase(t,3.74,4.63));
      work=r.work;lift=r.volume-1;
      action=t>=4.63?"Panel locked":lift===1?"Fixed volume":r.volume>=1.5?"Spring engaged":lift>0?"Free travel":"Lower stops";
    }else{
      if(t<=1.36){
        // Interpolate only pressure along the isochore. No intermediate
        // temperature or quality can be inferred from two table readings.
        const p=blend(h[0].pressure,h[1].pressure,phase(t,.15,1.36));
        r={volume:h[0].volume,pressure:p,path:[[h[0].volume,h[0].pressure],[h[0].volume,p]]};
        if(t<.15)r.quality=h[0].quality;
        work=lift=0;
      }else{
        r=s[2].solve(blend(h[1].pressure,h[2].x,phase(t,1.36,4.13)),h);
        work=r.value;lift=(r.volume-h[0].volume)/(h[2].volume-h[0].volume);
      }
      action=t>=4.13?"Deck level":lift>0?"Spring engaged":"Fixed volume";
    }
    return {r,lift:unit(lift),action,work};
  }
  function outcome(m,h){
    const id=m.id,win=h.every(v=>v.ok);
    const distance=h.reduce((sum,v,i)=>{
      const [center,tolerance]=goals[id][i];
      return sum+Math.abs(v.value-center)/tolerance;
    },0)/h.length;
    const result=state(m,h,5);
    const score=win?Math.round(1000-100*unit(distance)):0;
    return {
      win,score,time:5,readings:{"Work (kJ)":result.work,"Pressure (kPa)":result.r.pressure,"Volume (m³)":result.r.volume},
      reason:win?["","The hangar door cleared the jet’s tail.","The runway panel locked level before touchdown.","The lift brought the medical team to the flight deck."][id]:"One of the settings was outside the operating range.",
      detail:result.work.toFixed(2)+" kJ of boundary work. "+["","The air expanded at constant pressure.","Heating at the upper stop raised pressure without doing more work.","Work began only after steam pressure reached 300 kPa."][id]
    };
  }

  function scene(c,m){
    const id=m.id, craft=Dock.airframe(c);
    const mint="#80f7db",gold="#ffae56",ink="#101d26",white="#dce9f2";
    function band(top,bottom,...colors){
      const g=c.createLinearGradient(0,top,0,bottom);
      colors.forEach((x,i)=>g.addColorStop(i/(colors.length-1),x));return g
    }
    function metal(y,h){
      return band(y,y+h,"#b6c8d9","#72889a","#314858","#162838","#496378")
    }
    function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
    function path(d,col,lw){
      const q=new Path2D(d);
      if(lw){c.strokeStyle=col;c.lineWidth=lw;c.stroke(q)}
      else{c.fillStyle=col;c.fill(q)}
    }
    function circle(x,y,r,col){
      c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
    }
    function lamp(x,y,r,col){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,col+"cc");g.addColorStop(1,col+"00");rect(x-r,y-r,r*2,r*2,g)
    }
    function local(x,y,s,f){
      c.save();c.translate(x,y);c.scale(s,s);f();c.restore()
    }
    function label(x,y,word,size,color=white){
      c.fillStyle=color;c.font="700 "+size+"px Arial";c.textAlign="center";c.fillText(word,x,y)
    }
    function horizon(t,left,width,top){
      rect(left,top,width,402-top,band(Math.min(-110,top),388,"#081325","#204464","#7696ab",id===3?"#e2aaa2":"#ffd9a8","#8f7690"));
      const sunY=id===3?144:221;
      lamp(695,sunY,241,"#ffc486");circle(695,sunY,34,"#fff4cb");
      for(let n=0;n<24;n++){
        const x=470+590*Math.sin(n*201.2)+t*1.1;
        const y=161+104*Math.sin(3.2*n);
        path("M"+x+" "+y+"l67 -3 36 1 96 4Z","#ffe8d32d");
      }
      for(let k=0;k<3;k++){
        let d="M"+left+" 361";
        for(let j=left;j<left+width+72;j+=70)d+="L"+j+" "+(272+22*k+Math.sin(j*69.1+k*103)*21+9*Math.cos(j/54));
        path(d+"V405H"+left+"Z",["#866f87","#655f79","#374a60"][k])
      }
      if(id===3){
        rect(left,161,width,152,band(161,301,"#71acbe","#24516a","#091923"));
        rect(left,161,width,2,"#cfe9f8");
        path("M60 153H102L118 139H165L171 149H243L232 163H89Z","#4b586b");
        rect(132,124,5,16,"#45596d");rect(126,129,20,4,"#45596d");
        for(let i=0;i<6;i++)rect(123+6*i,142,4,3,"#ffde8c");
        for(let n=0;n<190;n++){
          const x=480+525*Math.sin(n*17.1)+5*Math.sin(n+t);
          const y=163+Math.abs(Math.cos(n*9.23))*80;
          rect(x,y,5+n%25,1.7,Math.abs(x-695)<53?"#ffce956d":"#8fcfe849")
        }
      }else {
        for(let j=-4;j<18;j++){
          let x=55*j,h=19+25*Math.sin(3.61*j)**2;
          rect(x,337-h,52,h,"#26394e");
          rect(x-1,335-h,54,3,"#152536");
          for(let k=0;k<4;k++)rect(x+3+10*k,344-h,6,3,"#efce85aa")
        }
        rect(137,208,30,128,"#273546");
        path("M109 196L194 196L179 234H125Z","#182636");
        rect(114,188,76,10,metal(188,10));rect(150,143,3,47,ink);
        rect(119,202,65,7,"#5f93ad");
        if(Math.sin(t*4)>0)lamp(151,143,11,"#f7582b");
        rect(left,333,width,121,band(333,454,"#162839","#536777","#2e3c4d"));
        for(let j=-24;j<25;j++){
          const x=480+53*j;
          rect(x,344,25,1.8,"#acbfd3");
          rect(x,350,6,3,"#feb764")
        }
      }
    }
    function jet(x,y,t,s,roll){
      local(x,y,s,()=>{
        c.save();c.scale(1,.045);lamp(0,0,459,"#030911");c.restore();
        local(-500,-463,1,()=>craft(t,false,roll));
        lamp(-283,-117,30,"#acf2fe");
        if(Math.cos(t*5)>.65)lamp(398,-329,13,"#ff5230")
      })
    }
    function pistonBar(x,y,a,b,w){
      const d="M"+x+" "+y+"L"+a+" "+b;
      path(d,ink,w+7);path(d,metal(Math.min(y,b),Math.abs(b-y)),w);
      circle(x,y,w*.82,"#223543");circle(x,y,w*.45,"#8aa0ac");
      circle(a,b,w*.82,"#223543");circle(a,b,w*.45,"#8aa0ac")
    }
    function beam(x,y,w,stripes=false){
      rect(x,y,w,44,metal(y,44));rect(x,y,w,5,white);
      rect(x,y+11,w,24,ink);
      for(let n=0;n<w-31;n+=30)path("M"+(x+5+n)+" "+(y+33)+"l15 -20h10l-15 20Z",stripes?gold:"#617888");
      for(let n=0;n<w;n+=76)rect(x+n,y+5,8,4,"#bbe5ff")
    }
    function hangar(f,t,ok,left,width,top,bottom){
      const gate=451-303*f;
      const roll=phase(t,3.36,13);
      jet(463-roll*970,451,t,.792,-roll*44);
      c.save();c.beginPath();c.rect(58,116,834,338);c.clip();
      for(let j=0;j<12;j++){
        const y=gate-29*(j+1);
        rect(58,y,844,29,band(y,y+29,"#819bac","#3d5569","#2b4355","#1b3447"));
        rect(58,y+25,844,4,"#122431")
      }
      for(let j=0;j<6;j++)rect(86+j*151,gate-330,10,330,"#0a233751");
      path("M387 "+(gate-220)+"l62 87h28l-60 -87Zm51 0 43 62 46 -62h-25l-21 29 -20 -29Z","#e4f2fe87");
      beam(52,gate-44,858,true);
      c.restore();
      rect(left,top,width,136-top,band(top,136,"#101c29","#344c5d","#102130"));
      rect(left,109,105-left,357,"#1a2b39");
      rect(854,109,width+left-854,357,"#1a2b39");
      for(let x of [23,852]){
        rect(x,102,86,353,metal(102,353));rect(x+17,105,52,343,"#122437");
        for(let j=0;j<11;j++){
          rect(x+20,126+j*29,46,5,"#5c768a")
        }
        rect(x+27,157,32,89,ink);rect(x+36,168,14,67,ok?mint:gold);
        lamp(x+43,200,46,ok?mint:gold)
      }
      beam(left,88,width);label(480,80,"A   0 1",24);
      rect(left,452,width,bottom-452,band(452,bottom,"#5a6d78","#203141","#08131c"));
      for(let j=-9;j<=9;j++){
        const x=480+j*93;
        path("M"+x+" 453L"+(x+j*296)+" "+bottom,"#0d203077",2);
        rect(x,461,35,3,"#daf1f7")
      }
      for(let x of [170,771]){
        rect(x,469,32,4,mint);lamp(x+14,471,23,"#4ee1f6")
      }
    }
    function medic(x,y,t,walk){
      local(x,y,1,()=>{
        const d=Math.sin(t*10)*walk*6;
        for(let k of [-1,1]){
          const q=k*(7+d);
          path("M"+(k*6)+" -37L"+q+" -5",white,11);
          rect(q-6,-8,16,8,ink)
        }
        path("M-14 -32L-17 -68L-10 -76L10 -76L16 -52L13 -32Z",metal(-76,44));
        rect(-14,-65,28,18,"#edf1ed");
        rect(-3,-63,6,14,"#d04926");rect(-7,-59,14,6,"#d04926");
        rect(-25,-70,10,35,"#e57a31");
        circle(-1,-84,15,white);rect(-8,-91,22,14,ink);rect(-6,-89,18,3,"#7ac5ea");
        path("M-15 -67L-19 -46L1 -38",white,8);circle(2,-37,4,ink);
        path("M15 -67L23 -42L26 -33",white,8);circle(26,-32,4,ink)
      })
    }
    function runway(f,t,ok,left,width,bottom){
      const ship=id===3;
      const deck=ship?255:287,mid=deck+(ship?196:144)*(1-f);
      rect(left,deck,width,bottom-deck,band(deck,bottom,"#395165","#162837","#0c131c"));
      rect(246,deck,468,bottom-deck,"#08121e");
      for(let k of [0,1]){
        const x=265+402*k;
        rect(x,deck+9,24,bottom-deck,"#344858");rect(x+10,deck+9,3,bottom-deck,"#91b2be");
        for(let j=0;j<9;j++){
          rect(x+4,deck+14+j*32,16,8,"#121f29");
          rect(x+5,deck+15+j*32,14,1,"#b2c1ce")
        }
      }
      for(let j=0;j<8;j++)rect(311+j*48,deck,8,bottom-deck,"#111e2b");
      for(let x of [302,513]){
        pistonBar(x,535,x+143,mid+34,21);
        pistonBar(x+143,535,x,mid+34,21);
        circle(x+71,(569+mid)/2,13,ink);circle(x+71,(569+mid)/2,7,white);
      }
      rect(461,mid,39,530-mid,metal(mid,530-mid));
      rect(446,480,68,111,metal(480,111));rect(440,472,80,19,metal(472,19));
      beam(261,mid,438,true);
      beam(left,deck,260-left);beam(701,deck,left+width-700);
      for(let k of [0,1]){
        const x=k?725:4;
        rect(x,deck+65,226,226,"#132332");
        rect(x+8,deck+76,210,16,metal(deck+76,16));
        for(let j=0;j<8;j++)rect(x+22,deck+117+j*10,185,4,"#4a6579");
        for(let j=0;j<4;j++)rect(x+55*j,deck-10,36,5,white);
        const h=k?731:231;
        rect(h-9,deck-3,18,5,ok?mint:gold);lamp(h,deck,28,ok?mint:gold)
      }
      if(ship){
        const run=phase(t,4.27,11);
        medic(518+run*561,mid,t,run>0&&run<1?1:0);
        medic(411+run*561,mid,t+.3,run>0&&run<1?1:0);
        rect(464+run*561,mid-38,44,22,white);
        rect(482+run*561,mid-36,7,17,"#d95839");rect(477+run*561,mid-31,17,7,"#d95839");
        for(let j of [319,633]){
          rect(j,mid-62,7,62,metal(mid-62,62));rect(j,mid-64,28,5,gold)
        }
        rect(319,mid-61,320,3,"#809aa5");rect(319,mid-24,320,3,"#809aa5");
        for(let u of [89,852]){
          rect(u,deck-92,5,94,ink);circle(u+2,deck-92,6,white);lamp(u+2,deck-92,31,"#87e0e9")
        }
      }else{
        const x=1335-Math.max(0,t-2.81)*344;
        const last=phase(t,3.35,4.65);
        if(x>-418)jet(x,deck-140*(1-last),t,.546,-t*26);
        if(t>4.54&&t<5.85){
          c.save();c.globalAlpha=.6*(1-phase(t,4.54,5.85));
          for(let j=0;j<8;j++)lamp(x+j*19,deck-j*3,21,"#fefeff");
          c.restore()
        }
      }
    }
    return (W,H,t,status)=>{
      const left=480-W/2,top=270-H/2,bottom=270+H/2;
      c.save();c.lineJoin="round";c.lineCap="round";
      horizon(t,left,W,top);
      const ok=t>=(id===2?4.63:id===1?4.04:4.13);
      if(id===1)hangar(status.lift,t,ok,left,W,top,bottom);
      else runway(status.lift,t,ok,left,W,bottom);
      rect(left,top,W,75,band(top,top+75,"#050f1aa8","#0b141f00"));
      c.restore()
    }
  }

  function mount(el,{mission:m,values:h,paused=()=>false,onEnd}){
    const host=document.createElement("section");
    host.className="vStation";
    host.style.cssText="position:absolute;inset:0;overflow:hidden;background:#0b141e";
    host.innerHTML=`<canvas style="position:absolute;inset:0;width:100%;height:100%" role="img" aria-label="Piston displacement and boundary work during the lift"></canvas>
      <output style="position:absolute;left:2%;top:4%;padding:8px 12px;background:#06101dda;color:#ecf6fa;font:600 clamp(13px,1.25vw,22px) var(--display);border-left:3px solid #77ecd7"></output>`;
    el.append(host);
    const id=m.id, cv=host.firstElementChild,c=cv.getContext("2d"),heading=host.lastElementChild;
    const drawScene=scene(c,m),reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let frameId,disposed=false,last=0,t=0,done=false,prev=-1,W=1,H=1,dpr=1;
    function display(){
      const at=reduced.matches?Math.floor(t*2)/2:t;
      const status=state(m,h,at);
      if(status.action!==heading.textContent)heading.textContent=status.action;
      const portrait=H>W*.96;
      const cardW=portrait?W:Math.min(.36*W,448,Math.max(194,H*.76));
      const cardH=portrait?Math.min(H*.44,W*.65):H;
      const w=portrait?W:W-cardW, height=portrait?H-cardH:H;
      c.setTransform(dpr,0,0,dpr,0,0);
      c.save();c.beginPath();c.rect(0,0,w,height);c.clip();
      const s=Math.min(w/960,height/550);
      c.translate(w/2-480*s,height/2-270*s);c.scale(s,s);
      drawScene(w/s,height/s,at,status);c.restore();
      c.save();c.translate(W-cardW,H-cardH);
      c.fillStyle="#101c27";c.fillRect(0,0,cardW,cardH);
      const cw=portrait?.48*cardW:cardW,ch=portrait?cardH:.60*cardH;
      c.save();c.beginPath();c.rect(0,0,cw,ch);c.clip();
      const k=Math.min(cw/388,ch/415);
      c.translate(cw*.5-185*k,ch*.5-185*k);c.scale(k,k);
      c.beginPath();c.rect(0,0,359,397);c.clip();
      if(!done)drawVessel(c,m,1,status.r,at);
      c.restore();
      const pad=portrait?8:cardW*.09;
      const x=portrait?cw+pad:pad;
      const rowsH=portrait?cardH*.76:Math.min(H*.385,cardW*.82);
      const Y=portrait?(cardH-rowsH)/2:ch+(cardH-ch-rowsH)*.35;
      const font=Math.min(19,(cardW-pad-x)/12.2,rowsH/8.5);
      c.textBaseline="middle";
      const rows=[
        ["Pressure",status.r.pressure.toFixed(1)+" kPa"],
        ["Volume",id===1?(status.r.volume*1000).toFixed(1)+" L":status.r.volume.toFixed(3)+" m³"],
        ["Work",status.work.toFixed(2)+" kJ"]
      ];
      rows.forEach(([key,value],n)=>{
        const y=Y+n*rowsH/4;
        c.fillStyle="#354552";c.fillRect(x,y,cardW-x-pad,1);
        c.font=font+"px Arial";c.fillStyle="#b5c8d5";c.textAlign="left";
        c.fillText(key,x,y+rowsH/8);
        c.fillStyle=n===2?"#7ef2d6":"#e8f5fa";c.font="bold "+font+"px monospace";c.textAlign="right";
        c.fillText(value,cardW-pad,y+rowsH/8)
      });
      c.fillStyle="#18343e";c.fillRect(x,Y+.77*rowsH,cardW-x-pad,.22*rowsH);
      c.fillStyle="#a7efeb";c.font="bold "+font+"px Arial";c.textAlign="center";
      c.fillText(["","W = P ΔV","W = ∫ P dV","W = ½ (P₂ + P₃) ΔV"][id],(x+cardW-pad)/2,Y+.883*rowsH);
      c.restore();prev=t
    }
    function size(){
      const box=host.getBoundingClientRect();
      W=Math.max(1,box.width);H=Math.max(1,box.height);
      dpr=Math.min(2,devicePixelRatio||1,2096/W);
      cv.width=W*dpr;cv.height=H*dpr;display()
    }
    function tick(now){
      if(disposed)return;
      if(paused()||document.hidden)last=0;
      else{
        if(last)t+=Math.max(0,Math.min(.255,(now-last)/1000));
        last=now;
        if(t-prev>(reduced.matches?.49:1/42)||(!done&&t>=5))display();
        if(t>=5&&!done){
          done=true;
          onEnd(outcome(m,h))
        }
      }
      if(!disposed)frameId=requestAnimationFrame(tick)
    }
    const observer=new ResizeObserver(size);
    observer.observe(host);size();frameId=requestAnimationFrame(tick);
    return ()=>{disposed=true;observer.disconnect();cancelAnimationFrame(frameId);host.remove()}
  }
  return {mount}
})();

