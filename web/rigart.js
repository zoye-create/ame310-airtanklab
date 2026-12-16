/* Side elevation of the ground rig when WebGL is off. Only the integrated
   state controls this drawing. All the markers describe air, not a liquid level. */
globalThis.RigArt=(()=>{
  const unit=x=>Math.min(1,Math.max(0,x)), tau=2*Math.PI;
  const ice="#ebf6fb",mint="#76efd7",blue="#65ceff",amber="#ffad57",dark="#09151e";
  const gasColor=T=>T>474?"#ff8554":T>372?"#ffc064":T>327?"#b3ebbc":blue;
  const noise=n=>{const a=Math.sin(n*1374.34)*8632.324;return a-Math.floor(a)};
  let styled=false;
  function prepare(){
    if(styled)return;
    styled=true;
    const style=document.createElement("style");
    style.textContent=`
      body:has(#lite:not([hidden])) .v-flight.rig #readout {display:none}
      body:has(#lite:not([hidden])) .v-flight.rig #inspect.on {color:#091821}
      body:has(#lite:not([hidden])) .v-flight.rig #inspect.on svg {stroke:currentColor}
      @media(max-width:1100px) {
       body:has(#lite:not([hidden])) .v-flight.rig.openInspector #station {display:none}
       body:has(#lite:not([hidden])) .v-flight.rig.openInspector #notations {left:8px;max-width:calc(100% - var(--side) - 16px)}
       body:has(#lite:not([hidden])) .v-flight.rig:not(.openInspector) #alarm {left:auto;transform:none;right:calc(var(--margin) * 2 + 223px);max-width:calc(100% - 344px)}
       body:has(#lite:not([hidden])) .v-flight.rig.openInspector #alarm {left:8px;transform:none;max-width:calc(100% - var(--side) - 20px)}
      }
      @media(max-width:740px) and (orientation:portrait) {
       body:has(#lite:not([hidden])) .v-flight.rig.openInspector #inspector {
         top:auto;left:0;bottom:39px;height:54%;width:100% !important;max-width:none;right:0;border-top:1px solid #849fae55
       }
       body:has(#lite:not([hidden])) .v-flight.rig:not(.openInspector) #alarm {
         left:auto;right:7px;max-width:calc(100% - 100px);transform:none;font-size:10px
       }
       body:has(#lite:not([hidden])) .v-flight.rig #notations {display:none}
       body:has(#lite:not([hidden])) .v-flight.rig:not(.openInspector) #rigStats:not([hidden]) {
         top:93px;left:7px;right:7px;max-height:none;width:auto;height:44px;display:flex;
         gap:15px;overflow:auto;scrollbar-width:thin;align-items:center;padding:2px 10px;
       }
       body:has(#lite:not([hidden])) .v-flight.rig #rigStats>div {flex:none;display:flex;flex-direction:column;line-height:1;gap:2px}
       body:has(#lite:not([hidden])) .v-flight.rig #rigStats>strong,
       body:has(#lite:not([hidden])) .v-flight.rig #rigStats>span {display:none}
       body:has(#lite:not([hidden])) .v-flight.rig #station {
         max-height:clamp(92px,calc(100% - var(--graph-h) - 322px),227px);
         width:calc(100% - 14px);left:7px;bottom:calc(var(--floor) + var(--graph-h) + var(--margin));
       }
       body:has(#lite:not([hidden])) .v-flight.rig #graphs {left:7px;right:7px}
      }
      @media(max-height:490px) and (orientation:landscape) {
       body:has(#lite:not([hidden])) .v-flight.rig #station {max-height:33%}
       body:has(#lite:not([hidden])) .v-flight.rig #graphs {height:min(110px,27%)}
      }`;
    document.head.append(style)
  }
  function room(canvas,w,h){
    // The control deck changes size with inspection, the selected tab and reserve mode.
    const origin=canvas.getBoundingClientRect();
    let top=46,bottom=h-39,right=w;
    for(const name of ["alarm","inset","station","inspector","notations","rigStats","graphs"]){
      const r=document.getElementById(name)?.getBoundingClientRect();
      if(!r?.width||!r.height)continue;
      if(name==="alarm"||name==="inset"){top=Math.max(top,r.bottom-origin.y);continue}
      if(name==="inspector"||name==="rigStats"){
        if(r.width<.75*w){right=Math.min(right,r.left-origin.x);continue}
        if(name==="rigStats"){top=Math.max(top,r.bottom-origin.y);continue}
      }
      bottom=Math.min(bottom,r.top-origin.y)
    }
    return {x:right/2,y:(top+bottom)/2,w:right-10,h:Math.max(70,bottom-top-6)}
  }
  function draw(canvas,s,w,h,camera){
    prepare();
    const {f,u,view,component}=s;
    const d=f.d,t=f.time, g=canvas.getContext("2d"),area=room(canvas,w,h);
    const close=view==="isolate"||view==="molecules", exploded=view==="exploded";
    const focus=view==="molecules"?"tank":component, details=close&&focus==="tank";
    const shift=exploded?65:0;
    const molecular=view==="molecules";
    const [cx,cy,sw,sh]=molecular?[603,241,374,300]:close?({
      tank:[600,201,488,384],aux:[221,211,422,363],payload:[913,213,352,352]
    }[focus]||[600,201,488,384]):[527,210,1070+2*shift,398];
    const z=Math.min(area.w/sw,area.h/sh)/camera.zoom;
    const X=area.x-cx*z+Math.min(320,Math.max(-320,-camera.az*142))*z;
    const Y=area.y-cy*z+(camera.el*155+camera.pan*360)*z;
    const fluid=gasColor(d.T),delivery=gasColor(d.hot);
    const inlet=d.mi>1e-9, sample=d.collecting, vent=d.mo>(sample?.001:0)+1e-10;
    const at=t*1.05;
    const small=z<.61, numeral=Math.min(23,Math.max(16,12/z));
    g.save();g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    g.lineCap="round";g.lineJoin="round";
    function grad(a,b,colors,axis=0){
      const f=axis?g.createLinearGradient(a,0,b,0):g.createLinearGradient(0,a,0,b);
      colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));return f
    }
    const metal=(a,b,k=0)=>grad(a,b,["#304c5e","#b8cfda","#eef7fc","#668393","#172c3a","#577686"],k);
    const shell=(a,b)=>grad(a,b,["#6d8395","#f4fbff","#b4cfdb","#8ca3b5","#314a60","#193042","#526e7b"]);
    const amberCoat=(a,b)=>grad(a,b,["#ffdb98","#ed9043","#c8541e","#813111"]);
    const armor=(a,b)=>grad(a,b,["#658091","#324a5e","#162934","#101d2a","#455b69"]);
    function rect(x,y,b,a,c,r=0,stroke,lw=1){
      if(!r&&!stroke){g.fillStyle=c;g.fillRect(x,y,b,a);return}
      g.beginPath();g.roundRect(x,y,b,a,r);
      if(c){g.fillStyle=c;g.fill()}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke()}
    }
    function path(q,c,lw=0){
      const p=typeof q==="string"?new Path2D(q):q;
      if(!lw){g.fillStyle=c;g.fill(p)}
      else{g.strokeStyle=c;g.lineWidth=lw;g.stroke(p)}
    }
    function local(x,y,fn,a=0,sx=1,sy=sx){
      g.save();g.translate(x,y);g.rotate(a);g.scale(sx,sy);fn();g.restore()
    }
    function disk(x,y,r,c,border,lw=1){
      g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill();
      if(border){g.strokeStyle=border;g.lineWidth=lw;g.stroke()}
    }
    function glow(x,y,r,col){
      const f=g.createRadialGradient(x,y,0,x,y,r);
      f.addColorStop(0,col+"97");f.addColorStop(1,col+"00");
      rect(x-r,y-r,r*2,r*2,f)
    }
    function word(x,y,v,n,col=ice){
      g.fillStyle=col;g.font="600 "+n+"px Arial, sans-serif";
      g.textAlign="center";g.textBaseline="middle";g.fillText(v,x,y)
    }
    function bolt(x,y,r=4){
      disk(x,y,r,dark,"#8ca6b9");disk(x,y,r*.58,"#a4c2ca")
    }
    function tube(q,size,color,rate=0){
      path(q,"#030d14",size+5);
      path(q,"#466072",size);
      local(-size*.076,-size*.123,()=>path(q,"#9dbccc",size*.76));
      path(q,"#152d3b",size*.47);
      if(rate){
        path(q,color+"52",size*.35);
        g.save();g.setLineDash([size*.64,size*.87]);
        g.lineDashOffset=-at*rate;path(q,color,size*.26);g.restore()
      }
      local(-size*.24,-size*.31,()=>path(q,"#e8f9ffbc",1.3))
    }
    function rotor(x,y,r,n,angle,tint){
      disk(x,y,r,metal(y-r,y+r),"#7799ab",1.8);
      disk(x,y,r*.904,dark,"#162834",2);
      local(x,y,()=>{
        for(let i=0;i<n;i++)local(0,0,()=>{
          path("M-6 -12Q-11 -27 -4 -45L3 -44Q1 -27 8 -11Z",metal(-8,5,1));
          path("M-4 -15Q-6 -38 2 -43","#edf6fe",.75)
        },i*tau/n)
      },angle,r/50);
      disk(x,y,.29*r,metal(y-r*.31,y+r*.31),dark,1);
      disk(x,y,.17*r,dark);
      disk(x,y,.11*r,tint);
    }
    function valve(x,y,open,color){
      local(x,y,()=>{
        rect(-6,-34,12,27,metal(-6,6,1),2);
        rect(-22,-35,44,7,amberCoat(-35,-28),2);
        rect(-28,-16,56,32,armor(-16,16),7,"#5f7f93");
        for(let j of [-1,1])rect(j*23-3,-20,6,40,metal(-20,20),2);
        disk(0,0,19,metal(-19,19));
        disk(0,0,14,dark);
        path(open?"M-10 0H10":"M0 -10V10",open?color:"#8198a4",5);
        if(open)glow(0,0,18,color)
      })
    }
    function stand(){
      const floor=Y+389*z;
      rect(0,0,w,h,grad(0,h,["#09131b","#132938","#243e52","#102332","#060b11"]));
      local(area.x,area.y,()=>glow(0,0,area.w*.625,"#315d74"),0,1,.68);
      for(let j=-17;j<=21;j++){
        let x=area.x+j*91;
        rect(x,0,1,h,"#a4d9ed18");
        if(j%5===0){
          rect(x-7,0,10,h,"#0a1a244b");
          rect(x+1,0,1,h,"#bbdffa2d")
        }
      }
      for(let j=0;j<34;j++)rect(0,floor-j*52,w,1,"#83a6bc18");
      rect(0,floor-3,w,12,"#091924");
      rect(0,floor,w,1,"#6b96aa");
      rect(0,floor+8,w,h,grad(floor,floor+227,["#364e5d","#142736","#0a161e"]));
      for(let j=-15;j<=15;j++){
        const x=area.x+j*66;
        path("M"+x+" "+(floor+8)+"L"+(x+j*81)+" "+(floor+400),"#c4dced25",1);
      }
      local(area.x,floor,()=>glow(0,0,Math.min(area.w*.63,sw*z*.66),"#010609"),0,1,.09)
    }
    function skid(){
      const l=40-shift,r=1019+shift;
      rect(l,342,r-l,42,armor(342,384),5,"#7995a7",1.6);
      rect(l+10,352,r-l-20,21,dark,3);
      for(let i=0;i<(r-l-39)/34;i++)path("M"+(l+13+i*34)+" 371l17 -17h7l-17 17Z",i<3||i>23?amber:"#39505f");
      for(let x of [88-shift,354,566,941+shift]){
        rect(x,383,71,11,metal(383,394),2);bolt(x+8,387,3);bolt(x+61,387,3)
      }
      rect(l,340,r-l,4,"#adcad8")
    }
    function intake(){
      // Sectional electric drive and axial shaft, with the impeller seen end-on.
      for(let x of [89,256]){
        rect(x,261,50,73,metal(x,x+50,1),4);
        rect(x-11,327,79,14,armor(327,341),3);
        bolt(x+4,333);bolt(x+51,333)
      }
      rect(44,186,174,116,armor(186,302),41,"#91aec0",1.8);
      rect(52,192,42,104,metal(192,296),18);
      for(let j=0;j<10;j++)rect(53,204+j*8.5,24,4,dark,1);
      rect(74,179,108,129,shell(179,308),12);
      rect(81,199,99,88,dark,4);
      rect(94,210,76,66,amberCoat(210,276),8);
      for(let j=0;j<9;j++){
        const a=91+j*9;
        rect(a,208,5,71,metal(a,a+5,1),2)
      }
      rect(87,233,189,19,metal(233,252),3);
      for(let x of [76,177,191])rect(x,181,9,124,metal(181,305),3);
      rect(91,154,78,24,armor(154,178),6,"#89a1ae");
      for(let j=0;j<6;j++)rect(103+j*10,162,4,8,inlet?mint:"#6a818b");
      rect(232,121,78,81,metal(232,310,1),20);
      rect(232,126,79,10,amberCoat(126,136),2);
      disk(271,225,94,shell(131,319),"#98aeba",1.6);
      disk(271,225,81,armor(144,306),"#dae5f0",2);
      for(let j=0;j<13;j++)bolt(271+Math.cos(j*tau/13)*75,225+Math.sin(j*tau/13)*75);
      rotor(271,225,64,17,inlet?t*1.6:0,inlet?amber:"#627787");
      disk(271,225,17,metal(210,240));
      disk(271,225,10,dark);
      if(inlet){
        glow(271,225,34,blue);
        for(let i=0;i<13;i++){
          let a=i*1.51+t*.42,r=(56-i*16-t*16%56+560)%56;
          disk(271+Math.sin(a)*r,225+Math.cos(a)*r,1.7,blue)
        }
      }
      if(!small||close){
        rect(86,207,85,24,dark,3);
        word(128,220,d.kw.toFixed(2)+" kW",15,ice);
        rect(87,255,83,22,dark,3);
        word(128,267,"DRIVE",12,"#b1cbdd")
      }
    }

    function gauge(x,y,r){
      local(x,y,()=>{
        disk(0,0,54,metal(-54,54),"#95b2c4",1.7);
        disk(0,0,48,armor(-48,48),dark,1.7);
        disk(0,0,44,"#081925","#698696",1.3);
        for(let j=0;j<=34;j++)local(0,0,()=>{
          path("M0 -40V"+(j%4?-36:-33),j>=31?amber:"#aac4d2",j%4?1:2)
        },-2.14+j*4.28/34);
        local(0,0,()=>path("M-3 5L0 -37L3 5Z",mint),-2.14+4.28*unit(d.P/850));
        disk(0,0,5,metal(-5,5));disk(0,0,2,"#273a47");
        word(0,17,d.P.toFixed(0),16);
        word(0,31,"kPa",10,"#a5c7d9")
      },0,r/54)
    }
    function tank(){
      for(let q of [487,683]){
        path("M"+q+" 286l-14 52h71l-16 -55Z",metal(q-15,q+55,1));
        rect(q-18,326,77,14,armor(326,340),3);
        bolt(q-9,333);bolt(q+49,333)
      }
      if(!molecular){
        rect(626,103,27,47,metal(626,653,1),4);
        rect(617,112,45,10,armor(112,122),3);
        gauge(640,77,53);
        rect(467,119,42,40,metal(467,509,1),5);
        rect(455,115,66,10,armor(115,125),3);
        rect(693,121,47,41,metal(693,740,1),6);
        rect(687,115,58,10,armor(115,125),3);
      }
      rect(431,136,346,181,shell(136,317),79,"#bdd3e1",2);
      for(let x of [476,716]){
        rect(x,135,14,181,metal(135,316),6);
        rect(x+9,138,3,176,"#1e3746")
      }
      const bore=new Path2D("M510 160H686C714 160 748 188 748 225S714 292 686 292H510C475 292 451 263 451 225S475 160 510 160Z");
      path(bore,armor(160,292));path(bore,dark,8);path(bore,"#afccdf",2.2);
      g.save();g.clip(bore);
      rect(443,160,310,136,grad(160,296,["#082130",fluid+"74","#0b2131"]));
      const count=Math.floor(27+199*unit(d.M/.8));
      for(let j=0;j<count;j++){
        const dir=j*.83, pace=Math.sqrt(d.T/293)*(35+32*noise(j+2));
        const rx=(at*pace*Math.abs(Math.cos(dir))+noise(j+72)*590)%590;
        const ry=(at*pace*Math.abs(Math.sin(dir))+noise(j+110)*260)%260;
        const a=147-Math.abs(rx-295), b=65-Math.abs(ry-130);
        g.globalAlpha=.32+.64*noise(j+36);
        const x=600+a,y=226+b;
        if(molecular)path("M"+(x-(rx<295?7:-7)*Math.abs(Math.cos(dir)))+" "+(y-(ry<130?7:-7)*Math.abs(Math.sin(dir)))+"L"+x+" "+y,fluid,1.2);
        disk(x,y,details?1+1.55*noise(j+69):.9+1.2*noise(j),j%5?fluid:ice)
      }
      g.globalAlpha=1;
      if(inlet)for(let j=0;j<14;j++){
        const v=(j/14+at*.61)%1;
        disk(488+v*(24+44*noise(j)),158+v*75,1.9,delivery)
      }
      path("M447 160H750V185L447 201Z","#e1fafc13");
      if(!molecular){
        rect(519,191,161,70,"#06151fed",8,"#adcbd568");
        word(600,213,d.P.toFixed(1)+" kPa",24);
        word(600,242,d.T.toFixed(1)+" K",21,fluid);
      }
      g.restore();
      for(let j of [0,1])for(let x of [490,539,587,635,683,709])bolt(x,149+j*156,3.2);
      if(details){
        const read=molecular?d.P.toFixed(1)+" kPa   ·   "+d.T.toFixed(1)+" K   ·   "+d.M.toFixed(3)+" kg":(s.c.volume*1000).toFixed(1)+" L    ·    Wall heat "+d.q.toFixed(1)+" W";
        word(598,371,read,15,mint)
      }
    }
    function payload(){
      rect(865,290,123,48,metal(865,988,1),9);
      rect(845,325,162,15,armor(325,340),4);bolt(862,332);bolt(987,332);
      rect(841,172,169,136,armor(172,308),36,"#a6b7c2",1.8);
      rect(821,192,60,94,shell(192,286),19);
      rect(855,185,131,112,dark,23);
      for(let n=0;n<6;n++)rect(953+n*8,177,4,125,metal(177,302),2);
      rotor(925,238,63,9,t*4*u.fan,u.fan>0?mint:"#6893b1");
      rect(852,170,21,139,metal(170,309),4);
      rect(854,182,17,59,dark,5);
      for(let j=0;j<5;j++)rect(857,187+j*10,11,7,u.sensor?amber:"#475965");
      rect(832,201,8,79,dark,2);
      for(let j=0;j<8;j++)rect(834,205+j*9,4,6,sample?mint:"#253849",1);
      if(sample)glow(835,221,24,mint);
      rect(880,298,88,21,dark,2);
      word(924,309,d.payload.toFixed(1)+" K",13,d.payload>315?amber:ice)
    }
    function chargeLine(){
      tube("M271 144V118Q271 88 304 88H462Q488 88 488 114V140",29,delivery,inlet?25+d.mi*4200:0);
      valve(388,87,inlet,delivery);
      if(!small){
        word(306,46,inlet?(d.mi*1000).toFixed(2)+" g/s":"Closed",numeral,inlet?blue:"#a0bccf");
        word(459,48,inlet?d.hot.toFixed(0)+" K":"",numeral,delivery)
      }
    }
    function branches(){
      tube("M716 147V107Q716 88 734 88H806",22,fluid,sample||vent?39:0);
      tube("M806 88H989",22,fluid,vent?72:0);
      tube("M806 88V224Q806 238 824 238H839",18,fluid,sample?37:0);
      valve(891,87,vent,fluid);
      valve(806,177,sample,fluid);
      rect(965,69,12,37,metal(69,106),2);
      rect(986,67,9,42,metal(67,109),3);
      if(vent)for(let j=0;j<12;j++){
        const u=(j*.23+t*.79)%1;
        g.globalAlpha=1-u;
        disk(1000+52*u,88+(noise(j)-.5)*(16+u*48),1.8+u*1.7,fluid)
      }
      g.globalAlpha=1;
      if(!small){
        word(950,48,vent?"Venting":"Vent",numeral,vent?amber:"#b3cee0");
        word(919,140,sample?"Sampling":u.sensor?"Waiting":"Detector",numeral,sample?mint:"#b3cee0")
      }
    }
    stand();
    g.translate(X,Y);g.scale(z,z);

    if(!close)skid();
    const visible=key=>!close||focus===key;
    if(exploded){
      g.save();g.setLineDash([8,8]);
      path("M206 136H490M713 135H920M285 225H928","#6edbcb85",1.8);
      g.restore()
    }
    if(!close&&!exploded){
      chargeLine();branches()
    }else {
      if(visible("tank")&&!molecular){
        tube("M420 87H469Q488 87 488 106V121",24,delivery,inlet?41:0);
        tube("M716 119V98Q716 87 733 87H768",20,fluid,sample||vent?45:0);
        valve(432,86,inlet,delivery)
      }
      if(visible("aux"))local(-shift,0,()=>{
        tube("M271 149V107Q271 91 289 91H382",24,delivery,inlet?47:0);
        valve(350,91,inlet,delivery);
        if(close){
          word(220,56,"Air in   "+d.ambient.toFixed(1)+" K",15,blue);
          word(213,368,inlet?(d.mi*1000).toFixed(2)+" g/s    ·    "+d.hot.toFixed(1)+" K at outlet":"No inlet flow",16,mint)
        }
      });
      if(visible("payload"))local(shift,0,()=>{
        tube("M783 94H984",18,fluid,vent?60:0);
        tube("M811 94V233Q811 239 840 239",17,fluid,sample?35:0);
        valve(906,94,vent,fluid);valve(811,166,sample,fluid);
        if(close)word(905,369,sample?"Sampling air":u.sensor?"Detector waiting":"Detector off",15,mint)
      })
    }
    if(exploded){
      for(let [x,key,label] of [[135,"aux","Compressor"],[511,"tank","Air tank"],[895,"payload","Detector"]]){
        word(x,46,label,numeral,component===key?mint:ice)
      }
    }
    if(visible("aux"))local(-shift,0,intake);
    if(visible("tank"))tank();
    if(visible("payload"))local(shift,0,payload);
    g.restore();
    return (a,b)=>{
      if(close)return;
      const x=(a-X)/z,y=(b-Y)/z;
      if(y<24||y>338)return;
      if(x>=32-shift&&x<392-shift)return "aux";
      if(x>=415&&x<777)return "tank";
      if(x>=784+shift&&x<1018+shift)return "payload"
    }
  }
  return {draw}
})();

