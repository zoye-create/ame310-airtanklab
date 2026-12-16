/* The Meridian flight corridor. The river, bridge and runway stay below the
   585 m flight floor. Towers start outside the aircraft's lateral envelope.
   The same landmarks, sun and per-flight atmosphere appear in Lite. */
globalThis.Skyport = (() => {
  "use strict";
  const {PI,sin,cos,abs,min,max,round,floor}=Math, period=6144, water=395;
  const circ=PI*2, wrap=(i,n)=>i-n*floor(i/n);
  const clamp=t=>max(0,min(1,t));
  function rand(seed) {
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }
  function sheet(w,h,paint) {
    const c=document.createElement("canvas");
    c.width=w;c.height=h;
    paint(c.getContext("2d"),w,h);
    return c;
  }
  function grad(c,colors,y0,y1) {
    const g=c.createLinearGradient(0,y0,0,y1);
    colors.forEach((a,i)=>Array.isArray(a)?g.addColorStop(...a):g.addColorStop(i/(colors.length-1),a));
    return g;
  }
  function radial(c,x,y,r,stops) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    for(const a of stops)g.addColorStop(...a);
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  // Warm marine sunset, high-altitude blue hour, and a copper afterglow.
  const air={
    10:{top:"#081939",mid:"#42457c",dusk:"#dc6b83",low:"#ffad71",fog:0xc18892,sky:0xc9eaff,warm:0xffa66b,sun:-.175},
    11:{top:"#051630",mid:"#234d84",dusk:"#709ac2",low:"#efb995",fog:0x7b95bc,sky:0xadcaff,warm:0xffdbb0,sun:.234},
    12:{top:"#101936",mid:"#503a6c",dusk:"#e4525b",low:"#ff9855",fog:0xcf7b75,sky:0xffdce9,warm:0xff733a,sun:.133}
  };
  const palette=s=>air[s.id]||air[10];
  let skySource, lastSky;
  function skyImage(s) {
    const a=palette(s);
    if (a===lastSky)return skySource;
    lastSky=a;
    return skySource=sheet(4096,768,(g,w,h)=>{
      const rng=rand(1452), C=w/circ, base=590, sunX=w*.5+C*a.sun,sunY=base-C*.105;
      g.fillStyle=grad(g,[[0,a.top],[.3,a.top],[.67,a.mid],[.87,a.dusk],[.992,a.low],[1,"#ffd1ad"]],0,base);
      g.fillRect(0,0,w,h);
      radial(g,sunX,sunY,283,[[0,"#ffcc99ed"],[.15,"#ffac66bf"],[.51,"#ff744136"],[1,"#ff755100"]]);
      for(let i=0;i<960;i++){
        const x=rng()*w,y=rng()*412;
        g.fillStyle="rgba(200,227,255,"+(rng()*.64*(1-y/500))+")";
        g.fillRect(x,y,1.45,1.45);
      }
      // Pixel noise is generated once per weather change, never per frame.
      const tex=new Float32Array(512*512);
      for(let i=0;i<tex.length;i++)tex[i]=rng();
      function noise(x,y){
        const u=floor(x),v=floor(y);
        let a=x-u,b=y-v;
        a*=a*(3-2*a);b*=b*(3-2*b);
        const i=u&511,j=(u+1)&511,k=(v&511)*512,l=((v+1)&511)*512;
        return (tex[i+k]*(1-a)+tex[j+k]*a)*(1-b)+(tex[i+l]*(1-a)+tex[j+l]*a)*b;
      }
      const start=340, sky=g.getImageData(0,start,w,base-start);
      const d=sky.data;
      for(let y=start,i=0;y<base;y++){
        const a=(base-y)/(base-start),rise=(1-a)**2,fade=clamp((1-a)*6)*clamp(a*16);
        for(let x=0;x<w;x++,i+=4) {
          const u=x/128,v=3*rise+1.5*noise(u*.5,4*rise);
          const density=noise(u,v*3)*.47+noise(u*2,v*6)*.25+noise(u*4,v*12)*.14+
            noise(u*8,v*24)*.08+noise(u*16,v*48)*.06;
          const c=clamp((density-.46)*5)*fade*.83,rim=clamp((.67-density)*6)*(1-a)**1.4;
          d[i]=d[i]*(1-c)+c*(52+rim*218);
          d[i+1]=d[i+1]*(1-c)+c*(48+rim*87);
          d[i+2]=d[i+2]*(1-c)+c*(98+rim*37);
        }
      }
      g.putImageData(sky,0,start);
      radial(g,sunX,sunY,100,[[0,"#ffedbb"],[.22,"#ffbb69cf"],[.52,"#ffaf6444"],[1,"#ff973e00"]]);
      g.fillStyle="#fff8dc";
      g.beginPath();g.arc(sunX,sunY,15,0,circ);g.fill();
      for(let i=0;i<8;i++) {
        const y=sunY-20+rng()*50;
        g.fillStyle="rgba(255,172,111,"+rng()*.5+")";
        g.fillRect(sunX-50-rng()*60,y,90+rng()*80,.6+rng()*1.3);
      }
      // Ridges at the mouth of the strait. A few illuminated shorelines
      // intentionally remain below the jet's horizontal vanishing point.
      for(let layer=0;layer<3;layer++){
        g.beginPath();g.moveTo(0,h);
        for(let x=0;x<=w;x+=2){
          const n=noise(x/64,13+layer)*.64+noise(x/16,150+layer)*.25+noise(x/4,97+layer)*.11;
          const gap=clamp(abs(x-w/2)/182+.24);
          g.lineTo(x,base+(layer-1)*12-n*(63-layer*12)*gap);
        }
        g.lineTo(w,h);g.closePath();
        g.fillStyle=["#754e6c9e","#453e5cba","#343551de"][layer];g.fill();
      }
      g.fillStyle=grad(g,["#a4829500","#a78396","#415273"],base-20,base+85);
      g.fillRect(0,base-20,w,h);
    });
  }
  const towers=[];
  const rng=rand(260713);
  for(let k=0;k<8;k++)for(const side of [-1,1]){
    for(let row=0;row<3;row++){
      const n=[7,8,11][row];
      for(let j=0;j<n;j++){
        const z=-k*768-(j+.48+.15*(rng()-.5))*768/n;
        const x=side*([331,549,863][row]+[83,207,401][row]*rng());
        const waterfront=row===0&&(-z<1120||(-z>2550&&-z<3080)||(-z>4180&&-z<4460));
        const height=waterfront?33+rng()*61:47+Math.pow(rng(),1.51)*(row===0?431:row===1?468:336);
        const size=(row===2?40:47)+rng()*37;
        towers.push({x,z,w:size,d:32+rng()*30,h:height,k,v:floor(rng()*4),row,trim:rng()});
      }
    }
  }
  const crossings=[-925,-2500,-3865,-5335];
  const runwayZ=-1740, runwayLength=1030, runwayWidth=113;
  function windows(kind) {
    const random=rand(17+kind);
    return sheet(256,1024,(c,w,h)=>{
      const tops=["#45435e","#303755","#61415d","#323854"];
      c.fillStyle=grad(c,[tops[kind],"#132039","#132037","#0c1628"],0,h);
      c.fillRect(0,0,w,h);
      const s=kind===1?4:2;
      for (let i=0; i<w; i+=8) {
        c.fillStyle=random()<.4?"#799dda17":"#08101b28";c.fillRect(i,0,8,h);
      }
      for(let y=9;y<h;y+=12){
        c.fillStyle="#0d1321a6";c.fillRect(0,y,w,2);
        const line=random(),light=random();
        if (kind===3 && y%96===9){
          c.fillStyle="#8dc9fc9a";c.fillRect(0,y,w,2);
        }
        for(let x=0;x<w;x+=s*4){
          if(random()<.75*line+.16)continue;
          const tint=light<.5?["#c0ffff","#81bce5","#d4dfee"]:["#ffdbad","#ffad77","#f79d71"];
          c.globalAlpha=.22+random()*.74;
          c.fillStyle=tint[floor(random()*3)];
          c.fillRect(x+1,y+3,4*s-2,6);
          if(s===4){c.fillStyle="#092039";c.fillRect(x+8,y+3,1.4,6)}
        }
        c.globalAlpha=1;
      }
      for(let x=1;x<w;x+=kind===2?32:64){
        c.fillStyle="#1f2d43";c.fillRect(x,0,4,h);
        c.fillStyle="#b9d1fb55";c.fillRect(x+1,0,1,h);
      }
    });
  }
  function create(){
    const T=THREE,scene=new T.Scene();
    const add=o=>(scene.add(o),o), rng=rand(442);
    const tex=(img)=>{
      const m=new T.CanvasTexture(img);
      m.colorSpace=T.SRGBColorSpace;m.anisotropy=2;
      return m;
    };
    const basic=(options={})=>new T.MeshBasicMaterial(options);
    const skyMap=tex(sheet(2,2,()=>{}));
    skyMap.wrapS=T.RepeatWrapping;
    const sky=add(new T.Mesh(new T.SphereGeometry(1,32,24),new T.ShaderMaterial({
      uniforms:{sky:{value:skyMap}},side:T.BackSide,depthWrite:false,
      vertexShader:`varying vec3 vPos;
      void main(){
        vPos=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
      fragmentShader:`varying vec3 vPos;uniform sampler2D sky;
      void main(){
        vec3 d=normalize(vPos);
        vec2 at=vec2(.5+atan(d.x,-d.z)*.159154943,.23177+asin(d.y)*.84882);
        gl_FragColor=texture2D(sky,at);
        #include <colorspace_fragment>
      }`
    })));
    sky.frustumCulled=false;sky.renderOrder=-100;
    scene.fog=new T.FogExp2(0xad8490,.00072);
    const ambient=add(new T.HemisphereLight(0xb6d4ff,0xccacb4,1.67));
    const key=add(new T.DirectionalLight(0xfff2e9,2.22));
    key.position.set(-4,8,3);
    const edge=add(new T.DirectionalLight(0xff9e6b,3.5));
    edge.position.set(-2,2,-7);
    const shine=add(new T.DirectionalLight(0x99c7ff,1.26));
    shine.position.set(2,2,-2);
    const unit=new T.BoxGeometry(),plate=new T.PlaneGeometry(1,1);
    const lit=basic(),solid=new T.MeshLambertMaterial();
    const lamp=tex(sheet(64,64,c=>radial(c,32,32,32,[[0,"#fff"],[.12,"#fffd"],[.32,"#fff5"],[.64,"#fff1"],[1,"#fff0"]])));
    const glow=basic({map:lamp,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.74});
    const batch=new Map();
    const put=(m,x,y,z,w,h,d,tint=0xffffff,rz=0,ry=0,rx=0)=>{
      if(!batch.has(m))batch.set(m,[]);
      batch.get(m).push([x,y,z,w,h,d,tint,rz,ry,rx]);
    };
    const box=(...x)=>put(solid,...x),neon=(...x)=>put(lit,...x);
    const flare=(x,y,z,r,color)=>put(glow,x,y,z,r,r,0,color);
    const iced=0x9ce6ff,white=0xeaf6ff,amber=0xffb36d,red=0xff3625,navy=0x192333;
    const facade=[0,1,2,3].map(i=>basic({map:tex(windows(i))}));
    for(const {x,z,w,d,h,v,row,trim} of towers){
      const y=water+14+h,col=trim<.4?iced:trim<.68?amber:white;
      put(facade[v],x,y-h/2,z,w,h,d);
      box(x,y+1.5,z,w+1.6,4,d+1.6,0x242e41);
      box(x,y+6,z,w*.54,7,d*.46,navy);
      if(row===2)continue;
      const dx=-Math.sign(x)*(w/2+.58);
      if(h>205){
        const next=h*(.10+trim*.07);
        put(facade[(v+1)%4],x,y+4+next/2,z,w*.75,next,d*.77);
        box(x,y+next+4,z,w*.79,3,d*.81,navy);
        neon(x,y+next,z,w*.76,2.3,d*.79,col);
        const height=y+next+6;
        box(x,height+14,z,2,30,2,0x152337);
        neon(x,height+30,z,2,2,2,red);
        flare(x,height+30,z,19,red);
      }
      if(trim>.27)neon(x,y-8,z,w+.8,2,d+.8,col);
      if(trim>.64||v===0)neon(x+dx,y-h*.45,z+d*.39,1.6,h*.84,1.3,col);
      if(trim<.53&&h>110) {
        box(x+dx,y-h*.45,z,2.2,h*.88,5.6,0x0e1b30);
        neon(x+dx*1.06,y-h*.45,z,1.8,h*.7,1.9,iced);
      }
    }

    // Connect each riverbank by cable-stayed bridges. All bridgework
    // including the mast beacons remains below the lowest flight path.
    const lane=basic({map:tex(sheet(1024,80,(c,w,h)=>{
      c.fillStyle="#27324a";c.fillRect(0,0,w,h);
      for(let j=0;j<6;j++){
        c.fillStyle=j===3?"#9cc4e1":"#71869a";
        for(let x=0;x<w;x+=36)c.fillRect(x,5+j*12,j===3?36:22,1);
        if(j===2)continue;
        for(let x=0;x<w;x+=13+rng()*80) {
          c.fillStyle=j>2?"#ffc3a1":"#fd6f44";c.fillRect(x,10+j*12,7,4);
        }
      }
    }))});
    for(const z of crossings){
      const y=458;
      box(0,y-6,z,1040,11,43,navy);
      put(lane,0,y,z,1040,43,0,0xffffff,0,0,-PI/2);
      for(const j of [-1,1]){
        neon(0,y-1,z+21.8*j,1040,2,1,iced);
        neon(0,y-4,z+21.9*j,1040,1,1,amber);
      }
      for(const side of [-1,1]){
        const x=side*137;
        box(x,water+24,z,25,53,51,0x324359);
        for(const j of [-1,1]){
          const a=z+j*21;
          box(x,y+43,a,10,113,11,0x708398);
          neon(x,y+46,a+j*6,2,106,1.5,iced);
          neon(x,y+101,a,9.5,2.5,11,white);
          neon(x,y+104,a,3,3,3,red);
          flare(x,y+104,a+4,27,red);
          for(let i=0;i<10;i++)for(const r of [-1,1]){
            const dx=(27+i*10.9)*r,dy=46+i*5.2;
            neon(x+dx/2,y+dy/2,a,Math.hypot(dx,dy),1,1,i%3?0xb7d0da:0xffd5ac,Math.atan2(-dy,dx));
          }
        }
        box(x,y+85,z,7,9,45,0x63798a);
        for(let b=0;b<9;b++){
          const u=side*(18+b*32);
          box(u,y+3,z+19,.9,7,.9,navy);
          neon(u,y+7,z+19,2,1.7,1,amber);
          flare(u,y+7,z+19,16,amber);
        }
      }
    }
    const tarmac=basic({map:tex(sheet(448,2048,(g,w,h)=>{
      g.fillStyle="#263349";g.fillRect(0,0,w,h);
      for(let j=0;j<22000;j++){
        g.fillStyle=rng()>.5?"#7ca4db0f":"#05071c14";
        g.fillRect(rng()*w,rng()*h,2,5+rng()*61);
      }
      for(let i=0;i<2;i++){
        g.fillStyle="#deeaff";
        g.fillRect(19,0,4,h);
        for(let j=0;j<8;j++)g.fillRect(36+j*22,33,14,103);
        for(let j=0;j<10;j++){
          for(let k=0;k<max(0,3-j);k++)g.fillRect(48+k*25,341+j*194,13,68);
          g.fillRect(212,356+j*138,13,59);
        }
        for(let j=0;j<104;j++){
          g.fillStyle="#84eeff";
          g.fillRect(3,20*j,9,6);
        }
        g.translate(w,0);g.scale(-1,1);
      }
      g.fillStyle="white";g.font="bold 156px Arial";g.textAlign="center";g.fillText("36",224,298);
    }))});
    box(0,water+9,runwayZ,157,29,runwayLength+14,0x344454);
    put(tarmac,0,water+24,runwayZ,runwayWidth,runwayLength,0,white,0,0,-PI/2);
    for(let side of [-1,1]) {
      neon(64*side,water+24,runwayZ,2,2,runwayLength,iced);
      for(let j=0;j<29;j++){
        const z=runwayZ+(j-14)*34;
        neon(59*side,water+26,z,2,2,2,white);
        flare(59*side,water+27,z+1,16,iced);
      }
    }
    for(let z=-2259;z>=-2410;z-=20){
      for(let i=-2;i<=2;i++) {
        neon(i*6,water+22,z,2,3,3,i===0?white:amber);
        flare(i*6,water+24,z+1,15,amber);
      }
    }
    // Raised city blocks and light trails between the towers. The same
    // 768 m tile is reused down both banks with the streets facing inward.
    const streets=basic({map:tex(sheet(1500,768,(c,w,h)=>{
      c.fillStyle="#121c2f";
      c.fillRect(0,0,w,h);
      const run=(x,y,angle,len)=>{
        c.save();c.translate(x,y);c.rotate(angle);
        c.fillStyle="#384057";c.fillRect(0,-10,len,20);
        c.fillStyle="#1c2940";c.fillRect(0,-8,len,16);
        c.fillStyle="#ac968d";c.fillRect(0,0,len,1);
        for(const side of [-1,1]){
          c.fillStyle=side>0?"#ffd289":"#ff6550";
          for(let i=0;i<len;i+=7+rng()*60)c.fillRect(i,side*5,4+rng()*8,1.8);
        }
        c.restore();
      };
      for(let i=0;i<w;i+=55){
        for(let j=0;j<h;j+=64){
          c.fillStyle=["#222e45","#263348","#182338","#162135"][floor(rng()*4)];
          c.fillRect(i+2,j+2,51,58);
          c.fillStyle="#4c5670";c.fillRect(i+2,j+2,51,1);
          if(rng()<.36){c.fillStyle="#d4b79b";c.fillRect(i+8,j+17,9,3)}
        }
      }
      for(let j=0;j<7;j++)run(0,j*h/7,0,w);
      for(const x of [21,207,545,813,1051,1281])run(x,0,PI/2,h);
    }))});
    // Approach strobes, support barges, illuminated seawalls.
    for(let j=0;j<8;j++)for(let side of [-1,1]){
      const z=-j*768-384;
      box(side*1010,water, z,1500,28,768,0x1c253a);
      put(streets,side*1010,water+14.2,z,1500,768,0,0xffffff,side>0?0:PI,0,-PI/2);
      for(const x of [461,810,1261]){
        box(side*x,water+24,z,14,3,768,navy);
        neon(side*x,water+25.6,z,1.4,.6,768,0xc6a58f);
        for(let i=0;i<14;i++){
          const a=z-356+i*54;
          neon(side*(x+4),water+26,a,2,1.2,9,amber);
          neon(side*(x-4),water+26,a+14,2,1.2,7,red);
        }
      }
      // Low waterfront roofs fill the spaces underneath the larger spires.
      for(let k=0;k<4;k++){
        for(let i=0;i<10;i++){
          const x=side*([314,511,708,916][k]+rng()*64),h=8+rng()*22;
          const t=z-348+i*76;
          box(x,water+14+h/2,t,72,h,42,navy);
          neon(x,water+11+h,t,73,1.4,43,rng()<.6?0xe2b899:0x5e99cd);
          box(x,water+14+h,t,34,4,32,0x353e52);
        }
      }
      box(side*277,water+20,z,23,9,767,0x25324b);
      box(side*259,water+5,z,9,22,767,0x28314a);
      neon(side*254,water+14,z,2,1.4,767,iced);
      neon(side*254,water+6,z,2,1.9,767,amber);
      for(let i=0;i<16;i++){
        const a=z-362+i*48;
        neon(side*257,water+19,a,3,3,3,white);
        flare(side*257,water+19,a,24,iced);
        const b=side*198;
        box(b,water+3,a,4,7,6,navy);
        neon(b,water+7,a,2,2,2,amber);
        flare(b,water+7,a+1,16,amber);
      }
      // Beacons on the long parallel approach masts break up the scale of the shore.
      for(let i=0;i<2;i++){
        const a=z-192+i*384;
        box(side*243,water+77,a,6,137,6,0x293a51);
        box(side*243,water+143,a,12,8,12,0x405169);
        neon(side*243,water+148,a,12,3,12,red);
        flare(side*243,water+149,a,30,red);
        neon(side*240,water+92,a+3,1,83,1,iced);
      }
    }
    const chunks=[];
    const tmp=new T.Object3D();
    for(const [m,list] of batch){
      for(let i=0;i<8;i++) {
        const parts=list.filter(t=>wrap(floor(-t[2]/768),8)===i);
        if(!parts.length)continue;
        const group=add(new T.InstancedMesh(parts[0][5]===0?plate:unit,m,parts.length));
        const center=-i*768-384;
        parts.forEach(([x,y,z,w,h,d,col,rz,ry,rx],j)=>{
          tmp.position.set(x,y,z-center);tmp.rotation.set(rx,ry,rz);tmp.scale.set(w,h,d||1);
          tmp.updateMatrix();
          group.setMatrixAt(j,tmp.matrix);group.setColorAt(j,new T.Color(col));
        });
        chunks.push({center,group});
      }
    }
    // A dark, rippling channel. Reflections stretch along the flight path,
    // banking with the horizon rather than moving with the HUD.
    const waterMat=new T.ShaderMaterial({
      uniforms:{clock:{value:0},sun:{value:0},cold:{value:0}},
      vertexShader:`varying vec3 pt;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main() {
          pt=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`varying vec3 pt; uniform float clock,sun,cold;
      #include <logdepthbuf_pars_fragment>
      float n(vec2 p) {
        vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
        v+=dot(v,v.yzx+19.19);
        return fract((v.x+v.y)*v.z);
      }
      float ripple(vec2 p) {
        vec2 z=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(n(z),n(z+vec2(1,0)),f.x),mix(n(z+vec2(0,1)),n(z+vec2(1)),f.x),f.y);
      }
      void main(){
        #include <logdepthbuf_fragment>
        vec3 delta=pt-cameraPosition;
        vec3 d=normalize(delta);
        float a=ripple(vec2(pt.x*.092,pt.z*.64+clock));
        float b=ripple(vec2(pt.x*.021+clock*.18,pt.z*.15));
        float w=(.66*a+.34*b)-.5;
        float bank=abs(pt.x+w*31.);
        float edge=smoothstep(56.,247.,bank);
        float sunset=pow(max(0.,dot(normalize(d.xz),vec2(sin(sun),-cos(sun)))),27.);
        vec3 low=vec3(.055,.098,.178), high=mix(vec3(.49,.29,.41),vec3(.30,.41,.55),cold);
        vec3 water=mix(low,high,.12+.77*smoothstep(.26,.99,1.+d.y+w*.35));
        water+=vec3(1.,.50,.26)*sunset*pow(clamp(.54+d.y*.4+w,.0,1.),3.)*(1.-cold*.72);
        water+=vec3(.06,.27,.48)*edge*max(0.,b+w-.16);
        water+=vec3(.12,.43,.55)*smoothstep(230.,255.,bank);
        water+=w*.085;
        float farHaze=smoothstep(700.,2600.,length(delta));
        gl_FragColor=vec4(mix(water,mix(vec3(.74,.52,.55),vec3(.47,.56,.71),cold),farHaze),1.);
      }`
    });
    const channel=add(new T.Mesh(new T.PlaneGeometry(6000,8400),waterMat));
    channel.rotation.x=-PI/2;channel.position.y=water;

    // Booster and wingtip lights follow the physical fuselage. At reduced
    // motion only their steady throttle response remains.
    const moving=add(new T.Group());
    const core=new T.Sprite(new T.SpriteMaterial({map:lamp,color:0xff8833,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    moving.add(core);core.position.set(0,0,7.26);
    const plume=new T.Mesh(new T.CylinderGeometry(.01,.45,1,24,18,true),new T.ShaderMaterial({
      uniforms:{clock:{value:0},level:{value:0}},
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      vertexShader:`varying vec2 at;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){ at=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`varying vec2 at;uniform float clock,level;
        #include <logdepthbuf_pars_fragment>
        void main(){
          #include <logdepthbuf_fragment>
          float x=at.y;
          float r=.58+.42*sin(30.*x+sin(23.*clock)*.43);
          vec3 flame=mix(vec3(1.,.24,.025),vec3(.12,.28,1.),smoothstep(.08,.66,x));
          gl_FragColor=vec4(flame,level*pow(1.-x,2.)*(.3+.47*r));
        }`
    }));
    moving.add(plume);plume.rotation.x=PI/2;
    for(const side of [-1,1]){
      const tip=new T.Sprite(new T.SpriteMaterial({map:lamp,color:side<0?0xff4632:0x42ffd1,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
      moving.add(tip);tip.position.set(side*7.775,.8,3.91);tip.scale.setScalar(1.28);
    }
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let previous;
    function update(s,camera){
      const {f,u}=s,a=palette(s);
      if(a!==previous){
        skyMap.image=skyImage(s);skyMap.needsUpdate=true;
        scene.fog.color.setHex(a.fog);ambient.color.setHex(a.sky);edge.color.setHex(a.warm);
        waterMat.uniforms.sun.value=a.sun;
        waterMat.uniforms.cold.value=+(s.id===11);
        previous=a;
      }
      channel.position.z=f.z;
      waterMat.uniforms.clock.value=f.time*.64;
      for(const {center,group} of chunks){
        group.position.z=center+round((f.z-center)/period)*period;
        group.visible=abs(group.position.z-camera.position.z)<2800;
      }
      sky.position.copy(camera.position);
      moving.visible=s.view!=="cockpit";
      moving.position.set(f.x,f.alt,f.z);
      moving.rotation.set(f.pitch,-f.heading,-f.roll,"YXZ");
      const boost=clamp((u.throttle-.39)/.56);
      const strength=reduced.matches?1:1+.034*sin(f.time*26);
      core.scale.setScalar((1.15+2.27*boost)*strength);
      core.material.opacity=.34+.65*boost;
      const length=(.64+4.66*boost**2)*strength;
      plume.scale.y=length;plume.position.z=7.12+length*.5;
      plume.material.uniforms.clock.value=reduced.matches?0:f.time;
      plume.material.uniforms.level.value=.19+.69*boost;
    }
    return {scene,update};
  }
  function lite(c,s,w,h){
    const f=s.f,pilot=s.view==="cockpit", a=palette(s);
    const F=pilot?h/1.35:h*.89,near=pilot?4.2:-30,sky=skyImage(s);
    const horizon=pilot ? .425*h+Math.tan(f.pitch)*F : .449*h;
    const span=sky.width/circ;
    c.save();
    c.translate(w/2,pilot ? .425*h : .449*h);
    if(pilot)c.rotate(-f.roll);
    if(pilot)c.translate(0,horizon-.425*h);
    const sw=F/span;
    c.fillStyle=a.top;c.fillRect(-2*w,-2*h,4*w,4*h);
    c.drawImage(sky,-(sky.width*sw)/2,-590*sw,sky.width*sw,sky.height*sw);
    const base=(f.alt-water),half=max(w,h);
    c.fillStyle=grad(c,[a.dusk,"#3c486c","#1c2b45","#0d1e31"],0,h*.61);
    c.fillRect(-2*half,0,4*half,2*half);
    const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const strip=(x1,x2,y,color)=>{
      const far=F/3100,near=2*half/y;
      c.beginPath();c.moveTo((x1-f.x)*far,y*far);c.lineTo((x2-f.x)*far,y*far);
      c.lineTo((x2-f.x)*near,y*near);c.lineTo((x1-f.x)*near,y*near);
      c.closePath();c.fillStyle=color;c.fill();
    };
    for(const side of [-1,1]){
      strip(side*251,side*2500,base-14,grad(c,[a.dusk,"#37425b","#15233b"],0,h*.36));
      strip(side*247,side*251,base-14,"#9bd7f5");
      strip(side*248,side*251,base-6,"#f7b06d");
      for(const x of [292,461,810,1261])strip(side*(x-7),side*(x+7),base-14,"#253149");
      for(let j=0;j<48;j++){
        const z=wrap(f.z-near+48*j,2304);
        if(z<65)continue;
        const m=F/z;
        rect("#c7faff",(side*248-f.x)*m,(base-15)*m,3*m,3*m);
        rect("#fbb279",(side*294-f.x)*m,(base-15)*m,3*m,6*m);
        const x=side*(203+40*sin(j*27));
        rect("#63cafa4c",(x-f.x)*m,base*m,33*m,max(1,m));
        const sun=(F*a.sun+sin(j)*14*m);
        rect("#ffb57649",sun-8*m,base*m,16*m,max(1,m*(2+sin(j*31))));
      }
    }
    const visited=[];
    for(const t of towers){
      const dz=wrap(f.z-near-t.z+period/2,period)-period/2;
      if(dz<32||dz>2460)continue;
      const m=F/dz,x=(t.x-f.x)*m;
      if(abs(x)>half+t.w*m*.9)continue;
      visited.push({t,x,m,dz});
    }
    visited.sort((a,b)=>b.dz-a.dz);
    for(const {t,x,m,dz} of visited){
      const y=(base-t.h-14)*m,bw=t.w*m,hh=t.h*m;
      c.globalAlpha=1-.83*(dz/2460)**1.65;
      rect(t.v===2?"#41324d":"#233049",x-bw*.5,y,bw,hh+2*m);
      rect("#162337",x-bw*.5,y,bw*.33,hh+2*m);
      rect("#243045",x-bw*.34,y-7*m,bw*.61,7*m);
      const tone=t.trim>.5?"#ffbf84":"#96eafa";
      if(t.h>225){
        rect("#1e2c43",x-m,y-33*m,2*m,32*m);
        rect("#ff473c",x-m,y-34*m,2*m,2*m);
      }
      if(t.trim>.4)rect(tone,x-bw/2,y+5*m,bw,max(1,1.6*m));
      if(t.v===1)rect(tone,x+bw*.36,y+5*m,max(.6,m),hh*.69);
      c.fillStyle=tone;
      for(let j=1;j<min(30,t.h/9);j++){
        const v=sin(j*135+t.z);
        if(v<-.2)continue;
        c.fillRect(x-bw*.35,y+9*m*j,bw*(.28+.36*v),max(.75,m*1.5));
      }
    }
    c.globalAlpha=1;
    for(const z of crossings){
      const dz=wrap(f.z-near-z+period/2,period)-period/2;
      if(dz<100||dz>2000)continue;
      const m=F/dz,y=(f.alt-458)*m;
      rect("#243149",(-255-f.x)*m,y,510*m,13*m);
      rect("#84ecff",(-255-f.x)*m,y,510*m,2*m);
      for(const side of [-1,1]){
        const x=(137*side-f.x)*m;
        rect("#435675",x-4*m,y-98*m,8*m,155*m);
        rect("#ff5543",x-2*m,y-102*m,4*m,4*m);
        c.beginPath();c.strokeStyle="#e2ddc8";c.lineWidth=max(m*.75,.4);
        for(let i=0;i<7;i++)for(const r of [-1,1]){
          c.moveTo(x,y-(45+8*i)*m);c.lineTo(x+r*(35+i*15)*m,y);
        }
        c.stroke();
      }
    }
    const top=wrap(f.z-near-(runwayZ-runwayLength*.5)+period/2,period)-period/2;
    if(top>10&&top<2400){
      const m=F/top,k=F/max(8,top-runwayLength),y=base-22;
      c.beginPath();c.moveTo((-65-f.x)*m,y*m);c.lineTo((65-f.x)*m,y*m);c.lineTo((65-f.x)*k,y*k);c.lineTo((-65-f.x)*k,y*k);
      c.closePath();c.fillStyle="#253449";c.fill();c.strokeStyle="#96f5ff";c.lineWidth=2;c.stroke();
      for(let j=0;j<27;j++){
        const z=top-37*j;
        if(z<=0)break;
        const m=F/z;
        rect("white",(-2-f.x)*m,y*m,4*m,16*y*F/z/z);
        for(let d of [-1,1])rect("#71f9ff",(56*d-f.x)*m,y*m,2*m,2*m);
      }
    }
    c.restore();
  }
  return {create,lite};
})();
