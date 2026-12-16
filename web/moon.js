/* Side-view lunar theater. The sky, globe, lit heightfields and regolith are
   generated once, including for non-WebGL browsers. Vehicle parts are modeled in
   local 3D coordinates and projected individually so one simulation can animate
   flight, touchdown, or separation and ballistic debris. SI motion in lander.js. */
globalThis.LunarTheater = (() => {
  "use strict";
  const TAU = Math.PI * 2, clamp = (a, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, a)),
    mix = (a, b, n) => a + (b - a) * n, smooth = a => a * a * (3 - 2 * a);
  const rng = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function surface(w,h){
    const layer=document.createElement("canvas");
    layer.width=w; layer.height=h;
    return layer.getContext("2d");
  }
  function glow(c,x,y,r,rgb,amp=1) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    for(const [k,a] of [[0,.97],[.18,.52],[.39,.2],[.69,.06],[1,0]])g.addColorStop(k,"rgba("+rgb+","+amp*a+")");
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function linear(c,x,y,w,h,...palette){
    const g=c.createLinearGradient(x,y,x+w,y+h);
    palette.forEach((v,i)=>g.addColorStop(i/(palette.length-1),v));
    return g;
  }
  function poly(c,pts,fill,stroke,width=1) {
    c.beginPath();
    for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    if(fill){c.closePath(); c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  function oval(c,x,y,r,b,k,angle=0) {
    c.fillStyle=k;c.beginPath();c.ellipse(x,y,r,b,angle,0,TAU);c.fill();
  }
  const ice="#94fff0",gold="#ffaf60", aqua="79,237,255";
  const noise=(()=>{
    const rand=rng(2019), field=Float32Array.from({length:65536},rand);
    return (x,y)=>{
      let i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
      const row=(j&255)<<8,next=((j+1)&255)<<8;
      return mix(mix(field[row+(i&255)],field[row+((i+1)&255)],u),
        mix(field[next+(i&255)],field[next+((i+1)&255)],u),v);
    }
  })();
  function detail(x,y,bands,ratio=.53){
    let n=0,scale=1,total=0;
    for(let i=0;i<bands;i++){
      n+=scale*noise(x,y);total+=scale;scale*=ratio;
      let tx=1.79*x+1.07*y; y=1.79*y-1.07*x;x=tx;
    }
    return n/total;
  }
  let assets;
  function earth(){
    // Light and atmosphere along a spherical limb. Warp the projected field
    // before sampling to curl cloud bands across the darker land and ocean.
    const R=176,N=2*R+4,c=surface(N,N),image=c.createImageData(N,N),rand=rng(48292);
    let i=0;
    for(let j=0;j<N;j++)for(let k=0;k<N;k++,i+=4){
      const x=(k-N*.5)/R,y=(j-N*.5)/R,d=x*x+y*y;
      if(d>=1)continue;
      const z=Math.sqrt(1-d),u=x*7-z*4,v=y*9+z*2;
      const light=clamp(-.69*x-.58*y-.41*z,-1,1);
      const day=smooth(clamp(.5+light*4.5));
      const scatter=Math.pow(1-z,4)*clamp(light*1.9+.76);
      const cloud=detail(u*1.2+noise(u,v)*1.3+Math.sin(4*v+x)*.28,v*2.4+noise(u+9,v+1)*1.8,7,.66);
      const land=detail(u*.35-8,v*.38+3,6,.61);
      const ground=clamp((land-.54)*48);
      const white=clamp((cloud-.46)*6.8+(Math.abs(y)-.81)*.36+rand()*.11);
      const diffuse=day*(.43+clamp(light)*.74);
      const glitter=clamp((ground-.88)*6)*(1-day)*(rand()>.981?1:0)*clamp(1-white*1.6);
      const sea=clamp(.5+.4*noise(u,v)+.2*(1-day));
      image.data[i]=5+(20+ground*95+white*166)*diffuse+128*scatter+glitter*186;
      image.data[i+1]=14+(72*sea+ground*69+white*151)*diffuse+215*scatter+glitter*107;
      image.data[i+2]=32+(202*sea-ground*45+white*102)*diffuse+266*scatter+glitter*29;
      image.data[i+3]=255*clamp((1-d)*R*.65);
    }
    c.putImageData(image,0,0);
    return c.canvas;
  }
  function cosmos(){
    const W=1920,H=950,c=surface(W,H),rand=rng(105);
    c.fillStyle=linear(c,0,0,0,H,"#030712","#081732","#1d3654");
    c.fillRect(0,0,W,H);
    const mist=surface(560,270),img=mist.createImageData(560,270);
    let i=0;
    for(let y=0;y<270;y++)for(let x=0;x<560;x++,i+=4) {
      const n=detail(x*.031,y*.039,6,.65);
      const lane=v=>Math.exp(-v*v*.00033);
      const density=lane(y-214+x*.39+36*n);
      img.data[i]=122;img.data[i+1]=157;img.data[i+2]=255;
      img.data[i+3]=clamp((n-.29)*.97)*(.15+density)*81;
    }
    mist.putImageData(img,0,0);
    c.drawImage(mist.canvas,0,0,W,H);
    for(let j=0;j<4100;j++){
      const x=W*rand(),y=H*rand(),r=.28+1.1*rand()**9;
      c.globalAlpha=.25+.7*rand();
      if(r>1.34)glow(c,x,y,6,"135,185,250",.42);
      oval(c,x,y,r,r,rand()<.12?"#f7d4be":"#daeaff");
    }
    return c.canvas;
  }
  function ridge(seed,far){
    // Horizon scan of a 3D terrain strip. Traces from far to near provide
    // proper self-occlusion. Cast light from the left across fractured slopes.
    const W=1810,H=432,c=surface(W,H),img=c.createImageData(W,H),rand=rng(seed);
    const hmap=new Float32Array(W+1),prior=new Float32Array(W+1),span=new Uint16Array(W+1);
    const bands=far?5:6;
    for(let row=0;row<148;row++){
      const z=row*.017;
      for(let x=0;x<=W;x++){
        const u=(x+seed)*.0032+z*.32;
        const big=noise(u,z*.63);
        const rough=detail(3.3*u+big*1.7,z*2.21+big, bands,.57);
        const ridge=.5-Math.abs(rough-.49);
        const height=(.26+.95*big)*(.43+.77*ridge+.32*rough);
        hmap[x]=Math.max(0,(height-.29)*(.8+.51*noise(u*4+z,z*3))*310);
      }
      let sun=0;
      for(let x=0;x<W;x++){
        const h=hmap[x];
        sun=Math.max(h,sun-.95);
        const dx=(hmap[x+1]-h)*.67, dz=(prior[x]-h)*.36;
        const lambert=clamp((.59+dx+.25*dz)/Math.sqrt(1+dx*dx+dz*dz));
        const occ=clamp(1-(sun-h)*.13);
        const front=clamp(dz*.12+.08);
        const highlight=lambert*occ*(.64+.36*rand());
        const base=(far?34:12)+(far?12:24)*front;
        const value=base+(far?116:172)*highlight+rand()*10;
        const y=clamp(Math.floor(H-78+row*1.5-h),0,H);
        let end=row===0?H:Math.max(y+1,span[x]+1);
        for(let j=y;j<Math.min(H,end);j++){
          const i=(j*W+x)*4,tone=value+rand()*7;
          img.data[i]=tone*(far?.92:1);
          img.data[i+1]=tone+(far?12:8);
          img.data[i+2]=tone+(far?30:18)+10*(1-highlight);
          img.data[i+3]=255;
        }
        span[x]=y;prior[x]=h;
      }
    }
    c.putImageData(img,0,0);
    return c.canvas;
  }
  function regolith(){
    const W=1800,H=390,c=surface(W,H),img=c.createImageData(W,H),rand=rng(460);
    let i=0;
    for(let y=0;y<H;y++){
      const p=y/H;
      for(let x=0;x<W;x++,i+=4){
        const n=detail(x/(46+221*p),y/(9+55*p),5,.61);
        const tone=90+41*(1-p)+92*(n-.5)+34*(rand()-.5);
        img.data[i]=tone;img.data[i+1]=tone+9;img.data[i+2]=tone+19;
        img.data[i+3]=255;
      }
    }
    c.putImageData(img,0,0);
    for(let k=0;k<300;k++){
      const x=W*rand(),p=rand(),y=p*H,r=(4+81*p)*rand()**2+2;
      oval(c,x+1,y+1,r,r*.20,"#eef3ff66");
      oval(c,x,y,r,.19*r,linear(c,x-r,y,2*r,0,"#151f2eee","#34456188","#9faabfaa","#ebf2ff55"));
      oval(c,x-.14*r,y+.018*r,r*.91,r*.11,"#101c2c66");
    }
    for(let k=0;k<13500;k++){
      const x=rand()*W,y=rand()*H,r=.25+(1.3+20*y/H)*rand()**7;
      const h=r*(.22+rand()*.54),d=rand();
      poly(c,[x-r,y,x+r*.4,y+h*.44,x+r*(1.3+d*3),y+h*.07,x+r*.5,y-h*.12],"#101727b0");
      poly(c,[x-r,y,x-r*.5,y-h,x+r*.48,y-h*.7,x+r,y+.14*h,x-r*.3,y+h*.2],d>.3?"#2a3240":"#36404f");
      poly(c,[x-r,y,x-r*.5,y-h,x+.28*r,y-h*.8,x-r*.3,y-h*.51],d>.3?"#c8d1d9":"#a2afbc");
    }
    return c.canvas;
  }


  function station(){
    // A small pressure habitat, power wing, antenna and radio mast.
    const c=surface(960,370);
    const rect=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)};
    const run=(pts,col,s=2)=>poly(c,pts,null,col,s);
    const white=linear(c,0,213,0,96,"#faf8e8","#b7c1d3","#7d899e","#313848");
    const black="#121e30",light="#dde6ec",dark="#425168";
    oval(c,570,328,395,26,"#02091292");
    function dome(x,y,r) {
      rect(x-r*.74,y,r*1.48,r*.29,black);
      c.save();c.translate(x,y);
      c.beginPath();c.arc(0,0,r,Math.PI,TAU);
      c.fillStyle=linear(c,-r,-r,1.7*r,.45*r,"#fdf8eb","#a1adbd","#465068","#19233a");c.fill();
      c.clip();
      for(let i=0;i<4;i++)
        run([-r+i*r*.5,0,-r+i*r*.5+.2*r,-r*.44,-r+i*r*.5,-r,-r+i*r*.5+.5*r,-r*.69,-r+i*r*.5+.2*r,-r*.44,-r+i*r*.5+.5*r,0],"#12203a80",1.5);
      rect(-r,-12,r*2,6,black);
      c.restore();
    }
    function hab(x,y,w,h){
      for(let at=x+12;at<x+w;at+=38){
        rect(at,y+h,10,31,black);
        rect(at-3,y+h+21,16,10,dark);
      }
      poly(c,[x,y+8,x+12,y,x+w-11,y,x+w,y+8,x+w,y+h-9,x+w-10,y+h,x+12,y+h,x,y+h-9],white);
      rect(x+8,y+15,w-16,21,black);
      rect(x+8,y+15,w-16,2,"#1f304b");
      for(let j=15;j<w-15;j+=20){
        rect(x+j,y+19,9,9,(j+7)%3?"#ffd995":"#a4d7f4");
        glow(c,x+j+4,y+22,23,"243,153,66",.42);
      }
      for(let j=8;j<w;j+=55){
        rect(x+j,y,5,h,"#202e46");
        rect(x+j+5,y,2,h,light);
      }
      rect(x+10,y+h-13,w-21,6,"#ef7428");
      rect(x+15,y+h-5,w-30,9,"#192639");
    }
    // Lattice tower.
    for(let i=0;i<8;i++){
      const dx=5+i*1.7, y=45+i*30;
      run([373-dx,y,373+dx,y,375+dx,y+30,371-dx,y+30,373-dx,y,375+dx,y+30],"#9cabbc",2.5);
      run([373+dx,y,371-dx,y+30],black,1.5);
    }
    rect(371,12,4,70,light);rect(358,44,30,4,"#e9e6d3");rect(354,75,43,4,dark);
    rect(352,50,4,37,white);rect(393,41,4,48,dark);
    rect(361,91,27,10,"#d7dee6");rect(378,91,9,10,"#324054");
    rect(349,164,49,8,"#151e32");rect(349,165,32,4,"#ff984b");
    glow(c,373,14,22,"255,63,35");
    oval(c,373,14,4,4,"#fff7d2");
    // Dish.
    run([151,286,189,162,222,286],"#a7afb9",12);run([151,286,189,162,222,286],black,5);
    c.save(); c.translate(181,166);c.rotate(.65);
    c.fillStyle=linear(c,0,-26,0,60,"#f2f4f3","#9ea7b8","#3e4861");
    c.beginPath();c.arc(0,-84,119,.68,Math.PI-.68);c.fill();
    oval(c,0,-9,93,10,black);oval(c,-20,-8,68,6,dark);
    for(let j=-1;j<=1;j++)run([j*78,-9,0,-72],light,3);
    rect(-6,-77,12,10,"#ffa355");c.restore();
    dome(257,282,100);dome(435,271,54);
    hab(95,244,194,64);hab(279,228,181,74);
    for(let j=0;j<4;j++){
      const x=434+j*125,y=215;
      rect(x+30,y,8,118,black);rect(x+30,y,3,118,light);
      rect(x,y+66,82,5,dark);
      c.save();c.translate(x,y);c.transform(1,0,-.41,1,0,0);
      rect(0,0,116,72,light);
      rect(1,2,114,70,linear(c,0,0,22,72,"#122642","#244e7a","#12263c"));
      for(let n=6;n<115;n+=8)rect(n,2,1,70,"#8198a880");
      for(let n=11;n<68;n+=12)rect(0,n,116,1,"#a2c8f4a0");
      rect(56,1,3,71,dark);
      c.restore();
    }
    return c.canvas;
  }
  function terrain(c,W,H,t,x,zoom,gy,photo,portrait) {
    const {sky,globe,back,near,ground,post}=assets;
    const drift=clamp(x,-105,105),space=Math.min(W/1180,H/650),v=Math.max(space,.5);
    c.drawImage(sky,0,0,W,H*.9);
    // The planet and hills recede at different rates as the chase camera descends.
    const R=Math.min(W*.107,H*.154);
    const u=W*mix(.751,portrait?.751:H<470?.42:.50,photo)-drift*v*.031;
    const y=H*(.335-.036*zoom-photo*(portrait?.11:.045));
    glow(c,u,y,R*1.61,"53,148,255",.72);
    c.drawImage(globe,u-R,y-R,R*2,R*2);
    const sunX=W*.099+.008*W*zoom;
    glow(c,sunX,gy-H*.078,H*.61,"255,178,128",.35);
    const plane=gy-H*.112;
    const h=Math.min(H,W*1.02);
    c.drawImage(back, -W*.063-drift*.053,plane-h*(.353+.071*zoom), W*1.126,h*(.403+.071*zoom));
    c.drawImage(near, -W*.08-drift*.12,plane-h*(.234+.045*zoom),W*1.16,h*(.300+.045*zoom));
    // Very distant rock texture blends into the foothills.
    const gz=1+.22*zoom;
    c.drawImage(ground,W*(.5-.62*gz)-drift*.25,plane,W*1.24*gz,Math.max(H*.34,H-plane+4)*gz);
    const s=v*(.378+.115*zoom);
    c.save();
    c.translate(W*.156-drift*.31,plane+H*.045);
    c.drawImage(post,-379*s,-328*s,960*s,370*s);
    glow(c,-6*s,-314*s,11*v,"255,84,47",.55+.4*Math.sin(t*5));
    c.restore();
    // A small distant array opposite the radio hill.
    c.save();c.translate(W*.94-drift*.16,plane+H*.02);c.scale(-1,1);
    c.drawImage(post,-379*s*.62,-328*s*.62,960*s*.62,370*s*.62);c.restore();
    const shade=linear(c,0,plane,0,H-plane,"#03102a00","#03102a35","#020717dd");
    c.fillStyle=shade;c.fillRect(0,plane,W,H-plane);
  }

  function deck(c,x,y,r,t,landed) {
    const core="#0a1724";
    const s=clamp(r/174,.4,1.34), glowTint=landed?"84,255,136":aqua;
    c.save(); c.translate(x,y); c.scale(s,s);
    const b=r/s,h=b*.113;
    const rect=(x,y,w,h,style)=>{c.fillStyle=style;c.fillRect(x,y,w,h)};
    const edge=linear(c,-b,0,b*2,0,"#dbe6ee","#56657c","#4c5d74","#96a8bc","#3a4454");
    oval(c,25,16,b+73,h+18,"#020810cd");
    poly(c,[-b,-h*.76,b,-h*.76,b+28,h+24,-b-28,h+24],core);
    poly(c,[-b-15,h+2,-b,-h*.76,b,-h*.76,b+15,h+2],edge);
    rect(-b-16,h+1,b*2+32,19,core);
    rect(-b-16,h+2,b*2+32,3,edge);
    poly(c,[-b+6,-h*.58,b-6,-h*.58,b+4,h-2,-b-4,h-2],"#172637");
    for(let j=-3;j<=3;j++)rect(j*b*.28-3,-h*.52,2,h*1.42,"#8c9aae55");
    oval(c,0,1,b*.71,h*.65,"#8399a6");
    oval(c,0,1,b*.65,h*.59,"#182936");
    for(const sign of [-1,1]){
      rect(sign*b-2,-41,5,44,"#141e2a");
      rect(sign*b-2,-41,1.5,44,"#fafbfd");
      rect(sign*b-3,-30,7,7,ice);
      rect(sign*b-5,-41,12,7,"#253344");
      rect(sign*b-2,-47,6,7,"#bcfffa");
      glow(c,sign*b,-43,31,glowTint,.65+.27*Math.sin(t*5));
      poly(c,[sign*(b-43),h+5,sign*(b-36),h+21,sign*(b+15),h+21,sign*(b+8),h+5],edge);
      for(let j=0;j<6;j++){
        let xx=(b+1-8*j)*sign;
        poly(c,[xx,h+7,xx+sign*4,h+7,xx+sign*9,h+18,xx+sign*5,h+18],core);
      }
      for(let j=0;j<3;j++){
        let X=sign*(b+18+13*j),a=(t*1.1+j/3)%1;
        c.globalAlpha=.3+.7*a;
        poly(c,[X+8*sign,-18,X,-10,X+8*sign,-2],null,ice,3.5);
      }
      c.globalAlpha=1;
    }
    for(let j=-4;j<=4;j++){
      const u=j*.22*b;
      rect(u-6,-h*.76,12,3,ice);
      glow(c,u,-h*.76,14,glowTint,.66);
      if(Math.abs(j)<3)rect(u-7,h+10,14,3,ice);
    }
    rect(-b,h-2,b*2,3,landed?"#9bffbd":"#8dfffc");
    c.restore();
  }


  // Project a faceted capsule shell and four independent strut assemblies.
  // Each piece can be released at impact with its own angle and launch speed.
  const stock={
    hull:[220,229,238], alloy:[124,152,180], black:[26,40,52], glass:[18,68,104],
    gold:[212,150,57], orange:[241,101,18], carbon:[15,22,33],bright:[238,247,249]
  };
  let palette=stock, paintId=0;
  function paint(){
    const skin=globalThis.Finishes?.get(3), id=skin?.id||0;
    if(id===paintId)return;
    const rgb=k=>[1,3,5].map(i=>parseInt(k.slice(i,i+2),16));
    palette=id?{...stock,hull:rgb(skin.body),bright:rgb(skin.body).map(v=>v*1.14+9),
      black:rgb(skin.trim),orange:rgb(skin.accent)}:stock;
    paintId=id;
  }
  function tint(name,light){
    const col=palette[name];
    return "rgb("+Math.floor(col[0]*light)+","+Math.floor(col[1]*light)+","+Math.floor(col[2]*light)+")";
  }
  function projectile(age,v,h=0,bounce=.2) {
    // Integrate 1.62 m/s² exactly between contacts, with bounded restitution.
    let t=age;
    const g=1.62;
    for(let i=0;i<5;i++){
      const impact=Math.sqrt(v*v+2*g*h),at=(v+impact)/g;
      if(t<at)return h+v*t-g*t*t*.5;
      t-=at;h=0;v=bounce*impact;
      if(v<.1)break;
    }
    return 0;
  }
  function ship(c,x,y,size,opts={}){
    const {yaw=.19,t=0,load=0,side=0,cut=false,roll=0,collapse=0,wreck=null}=opts;
    paint();
    c.save();c.translate(x,y);c.scale(size,size);c.rotate(roll);
    const pitch=.076, Y=(h,z)=>h+z*pitch,
      local=(a,r,h)=>[Math.sin(a)*r,Y(h,Math.cos(a)*r)];
    function piece(id,ox,oy,r,v,draw){
      if(wreck){
        c.save();
        const {age,force,slide}=wreck;
        const z=.5+.5*Math.sin(id*19+.2),j=id%2===0?1:-1;
        const dir=ox?Math.sign(ox):j;
        const vel=v*force*(1+z)*dir+slide;
        const height=(75-oy-r)/22;
        const alt=projectile(age,force*(.4+1.5*z)*v,Math.max(0,height),.22);
        const dist=(1-Math.exp(-.52*age))/.52;
        c.translate(ox+vel*dist*34,75-r-alt*22);
        c.rotate(dist*(j*(.9+1.85*z)*v+slide*.32));
        c.translate(-ox,-oy);
      }
      draw();
      if(wreck)c.restore();
    }
    function band(y1,r1,y2,r2,mat,n=8,decal){
      const step=TAU/n;
      for(let i=0;i<n;i++){
        const a=yaw+step*i,b=a-step*.5,d=a+step*.5;
        const depth=Math.cos(a),across=Math.sin(a);
        if(depth<-.001)continue;
        const shade=.54+.52*Math.max(0,-.83*across+.52*depth)+.29*Math.pow(Math.max(0,across),5);
        const A=local(b,r1,y1),B=local(d,r1,y1),C=local(d,r2,y2),D=local(b,r2,y2);
        const k=tint(mat,shade);
        poly(c,[...A,...B,...C,...D],k,k,.55);
        if(decal)decal(A,B,C,D,shade);
      }
    }
    function shaft(A,B,r,mat){
      poly(c,[...A,...B],null,"#081321",r*2.7);
      poly(c,[...A,...B],null,tint(mat,.86),r*2);
      poly(c,[A[0]-r*.46,A[1],B[0]-r*.46,B[1]],null,tint(mat,1.5),r*.59);
    }
    function rivet(x,y,r){
      oval(c,x,y,r,r,"#141f32");
      oval(c,x,y,r*.77,r*.77,linear(c,x-r,y-r,r*1.42,r*1.42,"#adbbcf","#e9f4ff","#465e7f"));
      oval(c,x,y,r*.36,r*.36,"#1b2232");
    }
    function leg(a,i){
      const joint=local(a,51,3), pad=local(a,112,67-collapse*8),end=local(a,47,22);
      const pos=t=>[mix(joint[0],pad[0],t),mix(joint[1],pad[1],t)];
      piece(i,pad[0]*.66,37,18,2.36,()=>{
        const [px,py]=pad;
        shaft(end,pad,2.1,"alloy");
        shaft(local(a+.47,34,14),pos(.87),1.14,"hull");
        shaft(local(a-.44,34,14),pos(.87),1.14,"hull");
        shaft(joint,pad,3.64,"hull");shaft(pos(.15),pos(.64),5.27,"bright");
        shaft(pos(.24),pos(.53),5.44,"orange");shaft(pos(.70),pos(.81),3.98,"black");
        const [j,k]=joint;
        rivet(j,k,8.1);
        oval(c,px,py+3,12.7,3.42,"#101721");
        poly(c,[px-14,py+4,px-8,py-4,px+8,py-4,px+14,py+4],linear(c,px-9,py,18,0,"#96aabc","#364454","#101c26"));
        oval(c,px,py-2,9,2.5,"#d89535");
        rivet(px,py-5,4.2);
      });
    }
    const angles=[0,1,2,3].map((i)=>yaw+TAU*(i+.5)/4);
    angles.forEach((a,i)=>{if(Math.cos(a)<0)leg(a,i)});
    if(load>.003&&!wreck){
      const L=45+load*(119+8*Math.sin(73*t));
      c.save();
      c.translate(0,42);c.globalCompositeOperation="lighter";
      glow(c,0,14,42+26*load,"43,145,239",.76);
      for(let i=0;i<4;i++){
        const w=17.8-2*i,R=(.9-i*.135)*L,spread=(.25+load*.4)*R;
        const col=i<2?"#61deff":"#efffff";
        poly(c,[-w,0,w,0,w+spread,R*.90,0,R,-w-spread,R*.90],
          linear(c,0,0,0,R,col+"d1",i<2?"#268aff47":"#edffff70","#0e81fa00"));
      }
      for(let i=0;i<24;i++){
        const d=(i*.317+t*3.3)%1,j=(Math.sin(i*12.39))*(d*32+12);
        c.globalAlpha=(1-d)*.74;
        poly(c,[j,d*L,j*1.2,d*L+8],null,"#a8ecff",.9);
      }
      c.restore();
    }
    piece(8,0,27,15,1.29,()=>{
      band(8,16,50,29,"black",18);band(13,16,46,26,"alloy",18);
      for(let i=0;i<6;i++){
        const u=17+1.72*i;
        band(15+i*5,u,17+i*5,u+.52,i%3?"black":"hull",18);
      }
      band(43,24,48,29,"black",18);
      oval(c,0,48,29,2.8,load>.02&&!wreck?"#d3ffff":"#081321");
      if(load>.03&&!wreck)glow(c,0,47,29,aqua,.84);
    });
    for(const dir of [-1,1]){
      piece(dir<0?5:6,52*dir,-13,12,2,()=>{
        c.save(); c.scale(dir,1);
        poly(c,[41,-39,57,-39,66,-31,66,-9,58,5,42,5],
          linear(c,42,0,24,0,"#1a293b","#c07824","#ffdb8c","#a25f19","#40220e"),"#172533",2);
        c.fillStyle="#1d283b"; c.fillRect(43,-31,23,4);c.fillRect(43,-13,22,4);
        poly(c,[53,-26,65,-26,76,-30,76,-11,65,-15,53,-15],"#303e52","#afc0cb",1.5);
        if(dir*side<-.005&&!wreck){
          const ext=55+97*Math.abs(side);
          poly(c,[75,-28,75,-13,75+ext,-6,75+ext,-36],linear(c,75,0,ext,0,"#eaffff","#65d7ff65","#2693ff00"));
          glow(c,82,-20,18,aqua,.88);
        }
        c.restore();
      });
    }
    piece(9,0,-29,29,.83,()=>{
      band(-58,46,11,52,"carbon");
      band(-55,50,-21,51,"black");
      band(-52,51,-26,52,"glass",8,(A,B,C,D,L)=>{
        const span=B[0]-A[0];
        if(span<5)return;
        poly(c,[...A,...B,...C,...D],linear(c,A[0],A[1],0,26,
          "#56bce942","#18547c22","#091b3ab2","#010e20ed"));
        poly(c,[D[0]+2,D[1]-3,C[0]-1,C[1]-4],null,"#b5e1f450",1.1);
        poly(c,[...A,...B,B[0]-span*.46,B[1]+7,A[0],A[1]+15],"#ffffff27");
        poly(c,[A[0]+3,A[1]+1,B[0]-3,B[1]+1],null,ice,1.5);
        poly(c,[...A,...D],null,"#0c1925",3.2);
      });
      band(-26,52,-19,53,"bright");
      band(-18,53,5,54,"hull",8,(A,B,C,D,L)=>{
        if(B[0]-A[0]<10)return;
        poly(c,[...A,...D],null,"#182535",1.5);
        poly(c,[A[0]+1,A[1]+1,B[0]-1,B[1]+1],null,"#ffffff77",1.1);
        for(const [x,y] of [B,C]) oval(c,x-3,y<0?y+4:y-3,1,1,"#07182092");
        for(let i=0;i<3;i++)poly(c,[A[0]+4,A[1]+4+3*i,A[0]+9,A[1]+4+3*i],null,"#334558",1.4);
      });
      c.save();c.translate(Math.sin(yaw)*51,-4);c.rotate(-yaw*.07);
      c.fillStyle="#0f1a23"; c.fillRect(-16,-6,32,11);
      c.font="bold 7.25px Helvetica,Arial,sans-serif";c.textAlign="center";c.fillStyle="#eff6fa";c.fillText("VECTOR",0,2);
      c.restore();
      band(5,54,11,52,"orange");band(11,53,16,48,"black");
      for(const d of [-1,1]){
        const k=local(d*.88+yaw*.45,52,-15);
        oval(c,...k,2.5,1.74,d<0?"#ffe5bc":ice);
        glow(c,...k,12,d<0?"255,142,36":aqua,.54);
      }
    });
    piece(10,0,-64,15,1.75,()=>{
      band(-78,33,-59,51,"bright");band(-59,51,-55,51,"alloy");
      band(-84,29,-78,36,"black");
      oval(c,0,-84,29,2.2,"#9eafbe");
      c.fillStyle="#e4edf3";c.fillRect(-24,-104,2,30);
      const led=(.6+.38*Math.sin(t*5))*(wreck?0:1);
      oval(c,-23,-104,2.8,2.8,led>.12?gold:"#283241");
      glow(c,-23,-104,16,"255,147,67",led);
      c.save();c.translate(11,-6);band(-89,9,-78,14,"hull"); oval(c,0,-89,10,1.8,ice);c.restore();
    });
    angles.forEach((a,i)=>{if(Math.cos(a)>=0)leg(a,i)});
    if(cut){
      c.fillStyle="#0b1826";
      poly(c,[-21,-61,19,-61,19,-13,10,-6,10,9,24,44,-24,44,-10,9,-10,-6,-21,-13],"#081827","#e6f1f6",1.4);
      c.fillStyle=linear(c,0,-56,0,44,"#ff7b3c","#ffcc5d","#57d1ff");
      c.fillRect(-17,-57,34,42);
      poly(c,[-6,-15,6,-15,6,9,20,43,-20,43,-6,9],linear(c,0,-15,0,58,"#ffc077","#ffefc9","#64daf8"));
      c.fillStyle=ice;c.fillRect(-11,-9,22,5);
      for(let i=0;i<25;i++){
        const p=(i*.312+t*.86)%1;
        oval(c,Math.sin(i*17)*Math.max(4,Math.abs(p-.65)*22),-54+p*94,1.4,1.4,"#fff");
      }
    }
    c.restore();
  }


  function puff(c,x,y,t,scale,kick,hard,touch){
    // Dust is a spray of ballistic grains. There is no atmospheric smoke.
    if(kick<=0)return;
    c.save();c.translate(x,y); c.scale(scale,scale);
    for(let j=0;j<(hard?164:62);j++){
      const dir=j%2?1:-1,phase=(j*.132787)%1,seed=(j*17.173)%1;
      const d=touch?t:(t+phase*1.95)%1.95;
      const v=(.9+phase*1.3)*(hard?1.54:.7);
      const h=v*d-.81*d*d;
      if(h<=0)continue;
      const span=dir*(5+23*d*(1.9+seed*(hard?4.9:2.3)));
      c.globalAlpha=(.16+seed*.37)*kick*clamp(1-d/(hard?4.4:1.95));
      const r=(.82+4*seed+6*d);
      oval(c,span,-h*23,r*1.7,r*.72,j%3?"#c6d5ed":"#f1e7d6",dir*.25);
    }
    c.restore();
  }
  function debris(c,x,y,t,sz,wreck){
    c.save(); c.translate(x,y);c.scale(sz,sz);
    if(t<.6){
      glow(c,0,-41,150,"255,113,42",Math.pow(1-t/.6,3));
      glow(c,0,-41,67,"255,246,198",Math.pow(1-t/.6,2));
    }
    const rnd=rng(42581);
    for(let j=0;j<64;j++){
      const vx=(rnd()-.5)*18*wreck.force+wreck.slide,vy=rnd()*4.4*wreck.force;
      const h=projectile(t,vy,rnd()*4,.22),dist=1.79*(1-Math.exp(-t*.56));
      const cx=34*(rnd()-.5)+vx*dist*24,cy=-h*24-1,r=rnd()*4.8+.7,rot=(j+dist*7)*Math.sin(rnd()*12);
      const color=j%7===0?"#e57c35":j%2?"#32405a":"#d5e4ec";
      if(t<1.2&&j%4===0){
        glow(c,cx,cy,11,"255,127,42",1-t/1.2);
        poly(c,[cx-.9*vx,cy+1.3*(vy-1.62*t),cx,cy],null,"#ffe3a0",1.4);
      }
      oval(c,cx,cy,r,r*.5,color,rot);
    }
    c.restore();
  }
  function type(c,x,y,msg,k,size=13){
    c.font="600 "+size+"px 'IBM Plex Mono',monospace";
    c.textAlign="center";c.textBaseline="middle";
    const w=c.measureText(msg).width;
    c.fillStyle="#061322e8";c.fillRect(x-w/2-9,y-12,w+18,24);
    c.fillStyle=k;c.fillText(msg,x,y+1);
  }
  function draw(c,W,H,s,t,q,age,live){
    assets ||= {sky:cosmos(),globe:earth(),back:ridge(811,true),near:ridge(144,false),ground:regolith(),post:station()};
    const ended=age>=0, surfaceHit=ended&&s.y<=0,hard=surfaceHit&&(Math.abs(s.vy)>3||Math.abs(s.vx)>2);
    const frac=clamp((112-Math.max(0,s.y))/112),drop=smooth(frac);
    const photo=ended?smooth(clamp((age-.32)/1.22)):0;
    const narrow=W<=640, portrait=W<=730&&(globalThis.matchMedia?.("(orientation:portrait)").matches??W<H), low=H<410;
    const base=Math.min(.79*H,H-(low?82:105));
    const touchdown=portrait?Math.max(H*.34,Math.min(base,H*.49)):base-H*.04;
    const gy=mix(base,touchdown,photo);
    const scale=clamp(Math.min(H/674,W/910),.30,1.51);
    const z=scale*(.62+.40*drop+.16*photo);
    const size=210*z;
    const top=W<535?Math.min(176,gy*.70):W<=900?74:98;
    const sy=Math.max(18,base-top-size*.9);
    // Horizontal separation stays legible at high altitude. Keep a common
    // horizontal and vertical scale as the camera closes on the pad.
    const xzoom=Math.min(H*.036,W*.0206, (W*.38)/(Math.abs(s.x)+9));
    const zoom=xzoom/(1+Math.max(0,s.y)*(xzoom/sy-1/131));
    const horizontal=Math.min(xzoom,Math.max(zoom, Math.min(H*.0135,W*.0078)));
    const plane=horizontal*7.5;
    // Keep the ship and the goal in view, even with a large lateral error.
    const center=mix(W*.50,portrait?W*.50:W*.338,photo);
    const d=s.x*horizontal,px=center-d*(.48+.52*photo),lx=px+d;
    let fy=gy-clamp(s.y*zoom,0,sy);
    const rot=-(s.side||0)*.13;
    const tilt=clamp(s.vx*.032,-.14,.14);
    const wreck=hard?{age,force:clamp(Math.hypot(s.vy,s.vx*.81)/14,.68,1.72),slide:s.vx*.46}:null;
    const canBurn=!ended&&!s.stop, load=canBurn?s.u:0, side=canBurn?s.side:0;
    const landing=surfaceHit&&!hard?Math.sin(Math.min(age*4,Math.PI))*Math.exp(-age*.82):0;
    const flash=hard?Math.exp(-age*5)*scale*6:0;
    const compact=portrait&&photo>.8;
    c.save();
    c.translate(Math.sin(97*age)*flash,Math.cos(84*age)*flash);
    terrain(c,W,H,t,s.x,drop,gy,photo,portrait);
    // Under-glow from the exhaust and a projected feet-to-surface range line.
    const cast=clamp(1-s.y/44);
    if(!ended){
      c.save();c.setLineDash([3,9]);
      poly(c,[lx,fy+2,lx,gy],null,"#a9fcfa9f",1.1);
      c.restore();
    }
    const padLive=ended&&s.stop?.win;
    deck(c,px,gy,plane,t,padLive);
    c.globalAlpha=.22+.54*cast;
    oval(c,lx+16,gy+2,z*(58+51*cast),6*z+2,"#010815");
    c.globalAlpha=1;
    if(load>0&&cast>0){
      c.save();c.translate(lx,gy);c.scale(1,.17);
      glow(c,0,0,z*210,"72,191,255",.91*load*cast);
      c.restore();
    }
    c.save();
    if(!hard){
      c.beginPath();c.rect(-12,0,W+24,gy+6);c.clip();
    }
    if(!surfaceHit&&ended){
      // A missed time window is an aborted attempt, not an impact.
      fy-=Math.min(88,age*13)*z;
    }
    const anchor=fy-z*(75-landing*6);
    const yaw=.165+tilt+.037*Math.sin(.86*(surfaceHit?t-age:t));
    ship(c,lx,anchor,z,{yaw,load,side,t,roll:hard?0:rot,collapse:landing,wreck});
    c.restore();
    if(hard)debris(c,lx,gy,age,z,wreck);
    if(surfaceHit)puff(c,lx,gy,age,z,1,hard,true);
    else if(load>0)puff(c,lx,gy,t,z,cast*load,false,false);
    // The landing strobes switch to a scanning green pair after touchdown.
    if(padLive){
      for(const dir of [-1,1]){
        const dot=px+dir*plane*(.15+.80*((t*.73)%1));
        glow(c,dot,gy+3,18*scale,"91,255,176",.8);
      }
    }
    const aligned=Math.abs(s.x)<=7.5&&Math.abs(s.vx)<=2;
    if(!ended){
      if(s.y>5&&live&&!narrow&&!low){
        const ax=lx+size*.64+32 < W-80?lx+size*.64+32:lx-size*.64-32;
        type(c,ax,clamp(fy-size*.21,135,gy-29),s.y.toFixed(1)+" m","#e6f9ff",13);
      }
      const status=aligned?"PAD LOCK":q.dir<0?"← "+Math.abs(s.x).toFixed(1)+" m":
        q.dir>0? Math.abs(s.x).toFixed(1)+" m →":"CENTER";
      type(c,clamp(px,69,W-69),gy+(low?20:34),status,aligned?ice:gold,low?11:14);
    }else if(age<1.62&&!compact){
      type(c,clamp(lx,80,W-80),gy+(low?19:32),s.stop.win?"TOUCHDOWN":hard?"IMPACT":"OUT OF RANGE",s.stop.win?ice:gold,13);
    }
    c.restore();
  }
  return {draw,ship};
})();

