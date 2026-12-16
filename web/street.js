// VECTOR • Night Sprint. Distances in metres, world forward is −Z.
globalThis.driveDistrict = distance => distance<768 ? "Night Shift" :
  ["Harbor Bridge","Midtown","Blue Tunnel","Port Meridian"][Math.floor((distance-768)/512)%4];
globalThis.makeStreet = function makeStreet(T, scene) {
  "use strict";
  let seed=310;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(random()*a.length)];
  const color=c=>new T.Color(c);
  function texture(w,h,paint){
    const el=document.createElement('canvas');
    el.width=w;el.height=h;paint(el.getContext('2d'),w,h);
    const t=new T.CanvasTexture(el);
    t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=4;
    return t;
  }
  const add=o=>{scene.add(o);return o};
  const basic=opts=>new T.MeshBasicMaterial(opts);
  const cube=new T.BoxGeometry(1,1,1);
  const panel=new T.PlaneGeometry(1,1);
  // All instances use the same geometry and materials within each batch.
  const solid=basic({}),metal=new T.MeshLambertMaterial({color:0xffffff});
  const batches=new Map();
  function put(mat,x,y,z,w,h,d,tint=0xffffff,rz=0,ry=0,rx=0) {
    let arr=batches.get(mat);
    if(!arr)batches.set(mat,arr=[]);
    arr.push([x,y,z,w,h,d,tint,rz,ry,rx]);
  }
  function box(x,y,z,w,h,d,tint,rz,ry){put(metal,x,y,z,w,h,d,tint,rz,ry)}
  function lit(x,y,z,w,h,d,tint,rz,ry){put(solid,x,y,z,w,h,d,tint,rz,ry)}
  function sign(mat,x,y,z,w,h,angle=0){put(mat,x,y,z,w,h,0,0xffffff,0,angle)}
  const cyan=0x87fff8,white=0xfff9ed,orange=0xff8d51,red=0xff4936;
  const glowMat=basic({map:texture(128,128,(c)=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [p,a] of [[0,1],[.04,.88],[.13,.45],[.32,.18],[.62,.05],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }),blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.62, fog:false});
  function glow(x,y,z,w,h,tint){put(glowMat,x,y,z,w,h,0,tint)}
  // Sunset sky fixed to the driver's position. Mixing in display-space produces
  // the pale atmospheric band and a deep blue zenith without exposure controls.
  const atmosphere=0xad7680;
  scene.background=color(atmosphere);
  scene.fog=new T.FogExp2(atmosphere,.0052);
  const sky=add(new T.Mesh(new T.SphereGeometry(1,32,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:`varying vec3 vDir;
    void main(){
      vDir=position;
      vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=p.xyww;
    }`,
    fragmentShader:`varying vec3 vDir;
    float hash(vec2 p){
      vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
    }
    void main(){
      vec3 d=normalize(vDir);
      float h=max(0.,d.y);
      vec3 col=mix(vec3(1.,.60,.39),vec3(.90,.38,.39),smoothstep(.015,.11,h));
      col=mix(col,vec3(.31,.26,.46),smoothstep(.06,.29,h));
      col=mix(col,vec3(.045,.105,.235),smoothstep(.19,.52,h));
      vec2 q=d.xy*vec2(8.,47.);
      float clouds=noise(q)*.65+noise(q*2.67)*.24+noise(q*6.4)*.11;
      col=mix(col,vec3(.22,.20,.37),.43*smoothstep(.48,.78,clouds)*smoothstep(.035,.21,h));
      col+=vec3(.22,.08,.04)*smoothstep(.57,.86,clouds)*exp(-8.*h);
      float sun=length(d-normalize(vec3(.024,.061,-1.)));
      col+=vec3(1.,.59,.27)*(.43*exp(-sun*8.)+.33*exp(-sun*27.));
      col=mix(col,vec3(1.,1.,.87),1.-smoothstep(.023,.0245,sun));
      col=mix(vec3(.67,.46,.50),col,smoothstep(-.012,.033,d.y));
      gl_FragColor=vec4(col,1.);
    }`
  })));
  sky.frustumCulled=false;sky.renderOrder=-100;
  // White key and cool fill keep dark paintwork readable under the gantries.
  add(new T.HemisphereLight(0xd7e8ff,0xc1acbc,1.43));
  const key=add(new T.DirectionalLight(0xffefe2,2.05));
  key.position.set(-4,8,3);
  const rim=add(new T.DirectionalLight(0xff985e,2.5));
  rim.position.set(3,3,-9);
  const carLight=add(new T.PointLight(0x82eaff,48,14,2));

  // Asphalt and lane paint are a single tiling surface. The wet sheen follows
  // the light poles, with short ripples inherited from the asphalt texture.
  const roadTex=texture(1024,2048,(c,w,h)=>{
    const a=c.createImageData(w,h),p=a.data;
    for(let y=0,k=0;y<h;y++){
      const ripple=(random()-.5)*.22+Math.sin(y*.093)*.03;
      for(let x=0;x<w;x++,k+=4){
        const lateral=(x/w-.5)*18;
        const tread=Math.abs(Math.abs(lateral-5*Math.round(lateral/5))-.92);
        const n=random()*17+random()*14+12-8*Math.max(0,1-tread*1.9);
        p[k]=n;p[k+1]=n+3;p[k+2]=n+12;p[k+3]=Math.round((.6+ripple+.28*(random()-.5))*255);
      }
    }
    c.putImageData(a,0,0);
    c.globalAlpha=.34;
    for(let i=0;i<2700;i++){
      c.fillStyle=random()<.6?'#171821':'#5e6378';
      c.fillRect(random()*w,random()*h,.5+random()*1.4,3+random()*110);
    }
    c.globalAlpha=1;
    c.scale(w/18,h/32);c.translate(9,0);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      c.fillStyle='#192536'; c.fillRect(7.6,0,1.4,32);
      c.fillStyle='#d4ede9';c.fillRect(7.45,0,.16,32);
      c.fillStyle='#63878e'; c.fillRect(7.27,0,.04,32);
      for(let z=0;z<32;z+=8){
        c.fillStyle='#dfebf0';c.fillRect(2.42,z,.16,3.55);
        c.fillStyle='#5c8e99';c.fillRect(2.4,z+3.6,.2,.10);
        c.fillStyle='#9cfffe';c.fillRect(2.4,z+4,.2,.115);
        for(let i=0;i<2;i++){
          c.fillStyle=i?'#243448':'#a6d2d5';
          c.fillRect(7.65,z+i*4,.54,4);
        }
      }
      c.restore();
    }
  });
  roadTex.wrapS=roadTex.wrapT=T.RepeatWrapping;
  const road=add(new T.Mesh(new T.PlaneGeometry(18,960),new T.ShaderMaterial({
    uniforms:{surface:{value:roadTex}},
    vertexShader:`varying vec3 wp;
      void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader:`varying vec3 wp;uniform sampler2D surface;
      void main(){
        vec4 sampleRoad=texture2D(surface,vec2(wp.x/18.+.5,wp.z/32.));
        float grain=sampleRoad.a;
        float dx=wp.x+(grain-.6)*.74;
        float pole=abs(mod(-wp.z+16.,32.)-16.);
        float dist=distance(cameraPosition,wp);
        float light=1.-smoothstep(0.,15.,pole);
        float glint=pow(grain,4.)*3.;
        vec3 col=sampleRoad.rgb*(.72+.34*light);
        col+=vec3(.18,.46,.56)*exp(-abs(abs(dx)-6.25)*1.1)*glint*(light+.09);
        col+=vec3(.10,.70,.71)*exp(-abs(abs(dx)-8.0)*2.25)*glint;
        col+=vec3(.82,.18,.09)*exp(-abs(dx-.9)*.60)*glint*smoothstep(4.,55.,dist);
        col+=vec3(.35,.06,.02)*exp(-abs(abs(dx)-4.5)*1.2)*glint*(1.-light);
        float zone=-wp.z-768.;
        float transit=smoothstep(504.,528.,zone)*(1.-smoothstep(987.,1041.,zone));
        float tunnel=smoothstep(1041.,1090.,zone)*(1.-smoothstep(1472.,1536.,zone));
        float dock=smoothstep(1510.,1558.,zone)*(1.-smoothstep(1977.,2043.,zone));
        col+=vec3(.42,.19,.93)*transit*glint*exp(-abs(abs(dx)-6.8));
        vec3 cold=vec3(.12,.32,.75)*exp(-abs(abs(dx)-4.85)*.56);
        col=mix(col,col*vec3(.46,.79,1.28)+cold*glint*.73,tunnel);
        col+=vec3(1.,.27,.05)*dock*glint*exp(-abs(abs(dx)-6.25)*.81);
        col=mix(col,vec3(.42,.18,.22),1.-exp(-.000025*dist*dist));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })));
  road.rotation.x=-Math.PI/2;road.position.set(0,0,-440);
  box(0,-.28,-364,350,.45,808,0x192031);

  // Facades use four independent floor grids. Each building has a distinct
  // silhouette, crown and vertical mullions while sharing a texture atlas.
  const facades=[0,1,2,3].map(k=>{
    const map=texture(256,512,(c,w,h)=>{
      c.fillStyle=['#141d32','#1a2337','#222037','#101d29'][k];c.fillRect(0,0,w,h);
      const wx=[16,32,16,32][k],wy=[16,32,32,16][k];
      for(let y=0;y<h;y+=wy){
        let odds=random()<.23?.78:.20;
        if(k===2 && y%128===0) odds=.04;
        c.fillStyle='#0e1525';c.fillRect(0,y,w,3);
        for(let x=0;x<w;x+=wx){
          let on=random()<odds;
          c.fillStyle=on?pick(k%2?['#e6a671','#ffdda5','#fff5df','#92b9d2']:['#849bc4','#63c0d2','#bddedf','#ffe1ba']):pick(['#1e2b43','#212637','#313650','#152030']);
          c.globalAlpha=on?.35+.65*random():1;
          c.fillRect(x+2,y+3,wx-4,wy*.67);
          c.globalAlpha=1;c.fillStyle='#080f1f9e';c.fillRect(x+wx*.53,y+3,1,wy*.7);
        }
      }
    });
    return basic({map});
  });
  for(const s of [-1,1]){
    for(let row=0;row<3;row++){
      for(let z=26;z>-746;){
        let depth=13+random()*18,w=11+random()*13;
        const x=s*(12+w/2+row*(21+random()*9)+random()*6);
        const y= row===0?6+Math.pow(random(),2)*26:20+row*9+Math.pow(random(),1.65)*64;
        const c=pick([0xb6d7ef,0xaca6cc,0xa2bfd8,0xfecec9,0xdbefff]);
        z-=depth*.5;
        put(pick(facades),x,y/2,z,w,y,depth,c);
        box(x,y+.28,z,w+.2,.61,depth+.2,0x253144);
        box(x,y+1,z,w*.63,2.5,depth*.7,0x233047);
        if(random()<.53){
          const accent=pick([0x486289,0x8abdf8,0xfa8158,0x565784,0x55dbdc]);
          lit(x,y+.26,z,w+.32,.11,depth+.32,accent);
          if(random()<.55)lit(x-s*w*.5,y/2,z+depth/2,.15,y,.15,accent);
        }
        if(random()<.43){
          const mast=3+random()*8;
          box(x,y+mast/2,z,.18,mast,.18,0x293042);
          lit(x,y+mast,z,.34,.32,.34,red);
        }
        z-=depth*.5+random()*8+1.5;
      }
    }
  }

  // Trackside LED panels, safety fences and striped runoff markers.
  const board=(words,light,dark='#101622')=>basic({map:texture(1024,160,(c,w,h)=>{
    c.fillStyle=dark;c.fillRect(0,0,w,h);
    c.save();c.transform(1,0,-.35,1,50,0);
    for(let x of [25,906])for(let j=0;j<3;j++){
      c.fillStyle=j===0?light:j===1?'#faffff':'#496472';
      c.fillRect(x+26*j,25,17,h-50);
    }
    c.restore();
    c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=light;c.font='italic 900 98px Arial, sans-serif';c.fillText(words,w/2,h*.53,725);
    c.fillStyle='#ffffff0f';for(let y=0;y<h;y+=4)c.fillRect(0,y,w,1);
  })});
  const startSign=board('START    /    700 M','#f1fffd'),finishSign=board('FINISH','#151724','#ecfbf5');
  const ad=[board('VECTOR','#9bfff9'),board('NIGHT SPRINT','#ffd2a8'),board('MERIDIAN','#d8e9ff')];
  const meterSigns=[100,200,300,400,500,600].map(m=>board(m+' M','#effffd'));
  const fenceTex=texture(256,128,(c,w,h)=>{
    c.strokeStyle='#9eacbb';c.lineWidth=1;
    for(let x=-h;x<w+h;x+=16){
      c.beginPath();c.moveTo(x,0);c.lineTo(x+h,h);
      c.moveTo(x,h);c.lineTo(x+h,0);c.stroke();
    }
  });
  const fence=basic({map:fenceTex,transparent:true,opacity:.28,side:T.DoubleSide,depthWrite:false});
  for(const s of [-1,1]){
    box(8.72*s,.56,-363,.7,1.18,810,0x3c4860);
    box(8.66*s,.71,-363,.76,.47,810,0x131c2b);
    lit(8.26*s,1.09,-363,.12,.07,810,0x55dbcf);
    for(let z=32;z>-768;z-=8){
      box(s*8.73,1.95,z,.12,2.5,.12,0x42506a);
      sign(fence,s*8.73,2.13,z-4,8,1.92,-s*Math.PI/2);
      box(s*8.73,3.1,z-4,.09,.08,8.08,0x718ca2);
      lit(s*8.23,.68,z-4,.07,.13,6.3,cyan);
      lit(s*8.23,.68,z-.46,.07,.13,.79,0xf88242);
      lit(s*7.48,.014,z,.19,.018,.34,cyan);
      if(z%24===0)sign(pick(ad),s*8.68,2.06,z-4,7.6,1.27,-s*Math.PI/2);
      if(z%32===0){
        box(s*9.16,3.85,z,.17,7.7,.17,0x657389);
        box(s*8.38,7.63,z,2.12,.13,.15,0x8297ad,-s*.20);
        box(s*6.67,7.83,z,1.89,.2,.65,0x233043);
        lit(s*6.67,7.725,z,1.85,.13,.67,white);
        glow(s*6.67,7.72,z+.38,5.3,2.9,0xffecdc);
        glow(s*6.67,7.72,z+.40,7.1,.29,0xfffffc);
      }
    }
    for(let m=100;m<700;m+=100){
      const x=10.6*s;
      box(x,3.89,-m,5.35,.99,.16,0x070b14);
      sign(meterSigns[m/100-1],x,3.89,-m+.09,5.18,.89);
    }
    // Inward-pointing warning arrows are on the verge, outside the driveable lanes.
    for(let m=80;m<=680;m+=100){
      for(let j=0;j<3;j++){
        const z=-m-j*5;
        box(9.07*s,2.11,z,1.51,1.9,.17,0x111622);
        for(const a of [-1,1]){
          lit(9.04*s,2.1+a*.355,z+.13,1.08,.235,.12,orange,s*a*.81);
        }
        glow(9.05*s,2.1,z+.21,2.35,2.7,0xff5d23);
      }
    }
  }
  const checker=basic({map:texture(1024,96,(c,w,h)=>{
    c.fillStyle='#eef3f6';c.fillRect(0,0,w,h);
    c.fillStyle='#151725';for(let i=0;i<32;i++)for(let j=0;j<3;j++)
      if((i+j)%2===0)c.fillRect(i*32,j*32,32,32);
  })});
  function gate(z,finish){
    const accent=finish?orange:cyan;
    for(const s of [-1,1]){
      box(8.74*s,3.25,z,1.32,6.5,1.65,0x172434);
      lit(8.12*s,3.35,z,.14,6.2,1.72,accent);
      box(7.25*s,5.87,z,3.46,.45,1.47,0x1c2735,s*-.72);
      for(let j=0;j<5;j++){
        lit(8.7*s,1.5+j*.72,z+.86,.86,.22,.11,accent,-s*.36);
      }
      for(const i of [0,1,2]){
        lit(s*(6.09+i*.69),6.9,z+.89,.45,.52,.13,accent);
      }
      glow(s*6.85,6.9,z+1,3.9,1.9,accent);
    }
    box(0,6.87,z,18.88,2.17,1.7,0x192635);
    lit(0,5.85,z,16.4,.13,1.85,accent);
    lit(0,7.92,z,19,.1,1.83,white);
    sign(finish?finishSign:startSign,0,6.89,z+.9,10.45,1.77);
    for(let k=-3;k<=3;k++){
      box(k*2.64,8.23,z,.9,.57,.51,0x223049);
      lit(k*2.64,8.23,z+.27,.78,.45,.11,white);
      glow(k*2.64,8.23,z+.36,3.4,2.6,white);
    }
    const stripe=add(new T.Mesh(panel,checker));
    stripe.rotation.x=-Math.PI/2;stripe.position.set(0,.022,z);stripe.scale.set(15,1.39,1);
  }
  gate(0,false);gate(-700,true);
  // Two underside-lit sky bridges separate the three sprint sectors.
  for(const z of [-232,-474]){
    box(0,9,z,50,3.8,11.5,0x202743);
    box(0,10.94,z,52,.46,12,0x41536a);
    lit(0,10.68,z+5.9,52,.11,.11,cyan);
    for(let i=-14;i<=14;i++){
      lit(i*1.65,9,z+5.77,1.38,1.82,.16,pick([0x466b84,0x587d90,0xb79183,0x24354c]));
    }
    for(let i=-4;i<=4;i+=2)lit(0,7.07,z+i,19,.12,.33,white);
    box(0,8.94,z+5.95,14,2.63,.42,0x141b28);
    sign(z===-232?ad[0]:ad[1],0,8.98,z+6.2,13.8,2.46);
  }
  // Each district is a fixed set of instanced draw calls. The geometry never
  // grows with elapsed time. Move sections while they are beyond the fog.
  const temp=new T.Object3D();
  function flush(parent){
    for(const [mat,arr] of batches){
      const mesh=new T.InstancedMesh(arr[0][5]===0?panel:cube,mat,arr.length);
      parent.add(mesh);
      arr.forEach(([x,y,z,w,h,d,tint,rz,ry,rx],i)=>{
        temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz,'YXZ');temp.scale.set(w,h,d||1);
        temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix);mesh.setColorAt(i,color(tint));
      });
      mesh.computeBoundingSphere();
    }
    batches.clear();
  }
  const approach=add(new T.Group());
  flush(approach);
  const blockLength=512, first=768, lap=4*blockLength;
  const blocks=Array.from({length:4},(_,i)=>{
    const root=add(new T.Group());
    const start=first+i*blockLength;
    root.name=driveDistrict(start);
    return {root,start};
  });
  const ice=0xa4ecff, lilac=0xc4a3ff, violet=0x9a78ff, steel=0x364358, apricot=0xffab5d;
  // Beam with both ends on an X/Y or Y/Z plane.
  function stay(mat,x,y,z,Y,Z,r,tint){
    put(mat,x,(y+Y)*.5,(z+Z)*.5,r,Math.hypot(Y-y,Z-z),r,tint,0,0,Math.atan2(Z-z,Y-y));
  }
  function truss(mat,x,y,z,X,Y,r,tint){
    put(mat,(x+X)*.5,(y+Y)*.5,z,r,Math.hypot(Y-y,X-x),r,tint,Math.atan2(x-X,Y-y));
  }
  function facade(x,y,z,w,d,accent){
    put(pick(facades),x,y/2,z,w,y,d,pick([0xb2c7df,0xe0cbe0,0xbee0fd,0x91bed7]));
    box(x,y+.7,z,w*.74,1.53,d*.84,0x233041);
    box(x,y+2,z,w*.31,2.9,d*.38,0x142537);
    lit(x,y+.08,z,w+.11,.22,d+.11,accent);
    if (random()>.43) {
      box(x,y+5,z,.28,9,.28,steel);
      lit(x,y+9.45,z,.37,.46,.37,red);
    }
  }
  function lamp(s,z,tint){
    box(s*8.79,3.55,z,.16,7.1,.17,steel);
    box(s*8.05,7.06,z,1.69,.19,.19,steel,-s*.23);
    lit(s*6.71,7.18,z,1.44,.14,.31,tint);
    glow(s*6.71,7.17,z+.19,4.8,2.15,tint);
  }
  function railings(start,style,a){
    // Ground level continues exactly across each 512 metre boundary.
    const mid=-start-256;
    box(0,-.42,mid,18,.79,512,0x202334);
    for(const s of [-1,1]){
      box(s*8.63,.39,mid,.69,.82,512,0x313c51);
      box(s*8.6,.43,mid,.74,.36,512,0x141d2b);
      lit(s*8.29,.81,mid,.15,.052,512,a);
      box(s*8.48,1.07,mid,.17,.09,512,0x344459);
      for(let t=0;t<512;t+=8){
        const z=-start-t;
        box(s*8.48,.94,z,.13,.36,.12,steel);
        lit(s*8.21,.49,z-3.57,.08,.078,6.98,a);
        lit(s*7.48,.014,z,.20,.016,.34,white);
        if(style!==2&&t%32===0)lamp(s,z,style===3?apricot:ice);
      }
    }
  }
  // The harbor surface is below the deck. Small perspective ripples stretch
  // the sunset and pier lamps away from the far shore.
  const bay=add(new T.Mesh(new T.PlaneGeometry(480,1280),new T.ShaderMaterial({
    uniforms:{seconds:{value:0}},
    vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader:`varying vec3 wp;uniform float seconds;
      void main(){
        vec3 v=wp-cameraPosition;float d=length(v);v/=d;
        float p=sin(wp.x*1.8+wp.z*.28+seconds)+sin(wp.z*3.3+wp.x*.49-seconds);
        float wave=sin(dot(wp.xz,vec2(3.2,9.1))+p*3.)*.53+.47;
        float spark=pow(max(wave,0.),6.);
        vec3 tint=mix(vec3(.08,.16,.23),vec3(.32,.41,.57),wave*.52);
        tint+=vec3(.77,.32,.10)*(1.-smoothstep(.07,.22,abs(v.x-.024)+.035*p))*spark;
        tint+=vec3(.10,.45,.52)*spark*pow(abs(cos(.084*wp.z+p*.2)),5.);
        gl_FragColor=vec4(mix(tint,vec3(.67,.46,.50),1.-exp(-.000024*d*d)),1.);
      }`
  })));
  bay.rotation.x=-Math.PI/2;bay.position.y=-3.65;
  const {start:bridge}=blocks[0];
  railings(bridge,0,cyan);
  for(const s of [-1,1]){
    // A low skyline opens a view of the sunset between the towers.
    for(let i=0;i<22;i++){
      const x=s*(93+random()*37),z=-bridge-i*24;
      facade(x,10+random()**2*54,z,16+random()*10,18,ice);
      box(s*117,-2.02,z,103,4,24,0x132330);
      lit(s*65.4,-.2,z,1.3,.16,15,apricot);
    }
    for(let i=0;i<12;i++){
      const z=-bridge-i*42;
      box(35*s,-1.4,z,.55,6,.55,0x2d3346);
      lit(35*s,1.83,z,.5,.68,.5,apricot);
    }
  }
  for(const offset of [128,384]){
    const z=-bridge-offset;
    box(0,19,z,20,1.31,3.64,0x354461);
    lit(0,18.42,z,19,.11,3.67,cyan);
    lit(0,19.56,z,19,.1,3.67,ice);
    for(const s of [-1,1]){
      const x=s*10.1;
      box(x,15.7,z,2.45,43.2,3.53,0x455374);
      lit(x-s*1.23,16,z,.11,40,3.25,cyan);
      lit(x,16,z+1.78,.28,42,.1,ice);
      box(x,38,z,2.24,2.39,3.13,0x1c2e46);
      lit(x,39.41,z,.49,.51,.49,red);
      truss(metal,x,17,z,s*6.26,19,.87,0x4f5b74);
      for(const k of [-1,1]) for(let n=1;n<=10;n++){
        const Z=z+11*n*k, top=19.3+n*1.64;
        stay(metal,x+1*s,1.06,Z,top,z,.215,0x6e86a0);
        stay(solid,x+.89*s,1.06,Z,top,z,.07,n%2?0x63c6ce:0xd7f2f5);
        box(10.96*s,.63,Z,.81,1.41,2,0x41516a);
        lit(10.34*s,1.22,Z,.64,.18,.61,ice);
      }
      box(10.5*s,-.21,z,4.7,.7,236,0x223048);
    }
  }
  flush(blocks[0].root);

  const {start:city}=blocks[1];
  railings(city,1,lilac);
  box(0,-.2,-city-256,360,.31,512,0x162036);
  for(const s of [-1,1]){
    for(let j=0;j<2;j++)for(let i=0;i<16;i++){
      const x=s*(25+j*29+random()*5),z=-city-16-i*32,w=17+random()*8, h=13+random()**2*72+j*22;
      const accent=pick([lilac,cyan,ice,violet]);
      facade(x,h,z,w,25,accent);
      for(let k=0;k<2;k++)lit(x-s*w*.5,h*.52,z+12.45-k,.19,h*.87,.19,accent);
      if(!j){
        box(s*12.81,3,z,3,6,29,0x1a2438);
        lit(s*11.24,5.93,z,.2,.15,28,accent);
        for(let k=0;k<9;k++)lit(s*11.28,2.4,z+12-k*3,.15,2.64,2.3,pick([0x273653,0x4f446a,0x7b646a,0x354863]));
        sign(pick(ad),s*11.06,5.11,z,9,1.23,-s*Math.PI/2);
      }
    }
  }
  // Elevated transit line, two lit trains crossing independently of the car.
  for(const i of [0,1]){
    const z=-city-(i?336:112);
    box(0,10,z,172,1.5,5,0x344158);
    lit(0,10.68,z+2.53,172,.14,.12,lilac);
    for(const s of [-1,1]){
      box(s*10.46,4.8,z,1.17,9.6,3,steel);
      truss(metal,s*10.46,6.2,z,s*6.5,9.36,.78,steel);
      lit(s*10.41,5,z+1.58,.13,9,.14,lilac);
    }
    for(let j=-2;j<3;j++){
      lit(0,9.23,z+j,18,.1,.18,white);
    }
  }
  for(const t of [180,426]){
    const z=-city-t;
    for(let i=0;i<6;i++){
      const a=z-i*6;
      box(0,10,a,32,.6,.6,steel);
      lit(0,9.69,a,21,.1,.55,i%2?lilac:ice);
      for(const s of [-1,1]){
        truss(metal,s*11.3,4.54,a,s*8.14,10,.6,steel);
        truss(solid,s*11.19,4.54,a+.31,s*8,10,.129,i%2?lilac:ice);
      }
    }
  }
  flush(blocks[1].root);
  const trains=[-1,1].map((dir,j)=>{
    const root=new T.Group();
    blocks[1].root.add(root);
    root.position.z=-city-(j?336:112);
    for(let k=-2;k<=2;k++){
      const x=k*12;
      box(x,12.3,0,11.91,2.86,2.5,0x9aaabf);
      box(x,12.53,1.28,11.8,1.26,.06,0x111b35);
      lit(x,11.56,1.28,11.68,.15,.07,lilac);
      for(let n=0;n<7;n++)lit(x-4.87+n*1.62,12.56,1.32,1.27,.86,.07,pick([0x8ab7c6,0xe4ccad,0xb6badb]));
    }
    flush(root);return {root,dir};
  });

  const {start:tube}=blocks[2];
  railings(tube,2,ice);
  box(0,-.22,-tube-256,300,.3,512,0x1e2a40);
  // The vault is closed for 384 m, with open ribs at entry and exit.
  box(0,9.26,-tube-256,22.5,.86,384,0x151e32);
  for(const s of [-1,1]){
    box(s*10.76,4.67,-tube-256,.98,9.48,384,0x182441);
    box(s*9.36,8.07,-tube-256,1.84,4.24,384,0x20314d,-s*.81);
    for(let n=0;n<5;n++)box(s*10.21,1.11+n*1.18,-tube-256,.18,.057,384,0x425676);
    for(const delta of [0,448]){
      for(let j=0;j<3;j++)facade(s*(40+12*random()),18+random()*38,-tube-delta-11-j*21,25,19,ice);
    }
    for(const delta of [64,448]){
      const z=-tube-delta;
      box(0,12.54,z,41,6.36,3.1,steel);
      box(s*15.21,4.67,z,9.8,9.35,3.1,steel);
      lit(s*10.23,4.1,z+1.64,.15,8.13,.15,ice);
      lit(0,9.5,z+1.64,21,.19,.15,ice);
    }
  }
  for(let i=0;i<64;i++){
    const z=-tube-i*8-4;
    const open=i<8||i>=56;
    const accent=open?ice:(i%4===0?0x99fbff:0x4785f7);
    box(0,8.82,z,16,.5,.4,0x29395b);
    lit(0,8.59,z,15.4,.09,.49,accent);
    for(const s of [-1,1]){
      truss(metal,s*10.06,5.91,z,s*7.41,8.83,.44,0x364564);
      truss(solid,s*9.85,5.89,z+.21,s*7.30,8.67,.12,accent);
      box(10.05*s,3.01,z,.41,6.02,.41,0x283959);
      lit(9.84*s,3.19,z,.1,5.46,.53,accent);
      lit(9.72*s,1.23,z-3.96,.136,.127,7.99,0x5a98ff);
      lit(4.83*s,8.55,z,.57,.16,6.93,white);
      glow(4.83*s,8.42,z+.51,2.8,1.1,ice);
      if(i%3===0){lit(9.62*s,3.19,z-2,.23,.42,.47,orange);}
    }
  }
  flush(blocks[2].root);
  const {start:port}=blocks[3];
  railings(port,3,apricot);
  box(0,-.27,-port-256,156,.4,512,0x1c2431);
  for(const s of [-1,1]){
    for(let t=0;t<512;t+=32){
      const z=-port-t-16;
      facade(s*(90+random()*21),12+random()*42,z,24,25,orange);
      for(let row=0;row<2;row++)for(let col=0;col<3;col++){
        const n=Math.floor(random()*3)+1;
        for(let k=0;k<n;k++){
          const X=(s*(16+5*row)),Z=z+10-10*col,Y=1.28+k*2.61;
          box(X,Y,Z,3.52,2.58,9.77,pick([0x852c21,0xb45f38,0x294865,0x364555,0x3d536f]));
          for(const side of [-1,1])box(X-s*1.75,Y,Z+side*4.81,.14,2.56,.14,steel);
          lit(X-s*1.806,Y+.69,Z+2.98,.08,.29,1.66,0xddddce);
        }
      }
    }
    // Dock cranes stand beyond the rows of container stacks.
    for(let j=0;j<4;j++){
      const z=-port-37-j*125-(s>0?56:0),x=s*29;
      for(const k of [-1,1]){
        truss(metal,x+s*6*k,0,z,x+s*2.7*k,23,1.24,0xbd643e);
        truss(metal,x+s*2.7*k,23,z,x,34,.71,0xcd7744);
        truss(metal,x,33,z,x+s*24*k,23,.19,0x35445d);
      }
      lit(x,34,z,.58,.63,.59,red);
      box(x,22.21,z,54,1.53,2.9,0xab5432);
      lit(x,21.52,z+1.5,53,.13,.14,apricot);
      box(x-s*11,20.36,z,4.4,2.66,2.71,steel);
      lit(x-s*11,20.84,z+1.39,4.1,1.29,.12,apricot);
      for(const a of [-1,1])box(x-s*(17+a),17.97,z,.075,7.15,.075,0x212735);
      box(x-s*17,14.55,z,2.79,.33,1,0xd48d47);
      glow(x-s*11,20.87,z+1.48,5.7,4.17,apricot);
      glow(x-s*25,21.42,z+1.53,6.42,3.41,apricot);
      lit(x-s*25,21.4,z+1.48,.67,.4,.29,apricot);
    }
  }
  flush(blocks[3].root);
  const tunnelLight=color(0x7fa6ff), sunsetLight=color(0xff985e);
  function update(distance,time){
    // Rebase after complete laps so shader precision and road markings remain
    // stable even at very large odometer readings. The lap is exactly 64 tiles.
    const completed=Math.max(0,Math.floor((distance-first)/lap));
    const local=distance-completed*lap;
    approach.visible=distance<first+48;
    for(const {root,start} of blocks){
      const pass=Math.floor((local-start-48-blockLength)/lap)+1;
      root.visible=pass+completed>=0 && start+pass*lap-local<470;
      root.position.z=-pass*lap;
    }
    if(blocks[1].root.visible){
      for(const {root,dir} of trains)root.position.x=dir*((time*25+(dir===1?0:88))%184-92);
    }
    const shade=local-tube;
    const enclosed=Math.max(0,Math.min(1,(shade-48)/25,(464-shade)/25));
    road.position.z=bay.position.z=-local-395;
    bay.material.uniforms.seconds.value=time%(Math.PI*2);
    rim.color.copy(sunsetLight).lerp(tunnelLight,enclosed);
    carLight.position.set(-1.3,4,2-local);
    carLight.intensity=42+15*Math.cos(local*Math.PI/16)+.7*Math.sin(time*6);
    return -local;
  }
  update(0,0);
  return {update};
};
