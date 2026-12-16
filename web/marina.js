/* The Jetfoil course. One metre per scene unit, -Z downrange. Decorative
   water, spray and bank never enter the pump model or gate scoring. */
(() => {
  "use strict";
  const tau = Math.PI * 2;
  const saturate = x => Math.min(1,Math.max(0,x));
  const smooth = x => saturate(x)**2 * (3-2*saturate(x));
  const rand = i => {const r = Math.sin(873.181*i+43.23)*8973.1; return r-Math.floor(r)};
  function art(w,h,draw){
    const c = document.createElement("canvas");
    c.width=w; c.height=h;
    draw(c.getContext("2d"),w,h);
    return c;
  }
  // Periodic derivatives. The texture stores slopes in two directions and
  // uncorrelated foam density so the high and low passes stay continuous.
  function noise(){
    const size=256, mask=size-1, count=size**2;
    const f=new Float32Array(count);
    for(let oct=1;oct<=5;oct++){
      const n=4 << oct, data=Float32Array.from({length:n*n},(_,i)=>rand(i*n+oct));
      const height=2**(-0.85*oct);
      const h=(x,y)=>data[(y%n)*n+(x%n)];
      for(let i=0;i<count;i++){
        const u=(i%size)*n/size, v=(i>>8)*n/size;
        const x=u|0,y=v|0,k=smooth(u-x),l=smooth(v-y);
        f[i]+=height*((1-l)*((1-k)*h(x,y)+k*h(x+1,y))+l*((1-k)*h(x,y+1)+k*h(x+1,y+1)));
      }
    }
    return art(size,size,c=>{
      const p=c.createImageData(size,size);
      for(let i=0;i<count;i++){
        const x=i&mask,y=i>>8,j=4*i;
        p.data[j]=128+2100*(f[y*size+((x+1)&mask)]-f[y*size+((x-1)&mask)]);
        p.data[j+1]=128+2100*(f[((y+1)&mask)*size+x]-f[((y-1)&mask)*size+x]);
        p.data[j+2]=255*f[i];p.data[j+3]=255;
      }
      c.putImageData(p,0,0);
    });
  }
  function studio(T){
    const group=p=>{const g=new T.Group(); if(p)p.add(g);return g};
    const point=(x,y,z)=>new T.Vector3(x,y,z);
    const metal=(color,shininess=44,specular=0x324761)=>new T.MeshPhongMaterial({color,shininess,specular,side:T.DoubleSide});
    const flat=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide});
    const ink=(w,h,draw)=>{const t=new T.CanvasTexture(art(w,h,draw));t.colorSpace=T.SRGBColorSpace;return t};
    const graphic=(map,alphaTest=0)=>new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest});
    const colors={
      porcelain:metal(0xe6ecf1,66,0xa1b8c6), trim:metal(0x8395a7,58,0x92a6be),
      glass:metal(0x07314f,87,0x879db8), seal:metal(0x102131), black:metal(0x05070d,9,0x191921),
      carbon:metal(0x1e2734,37,0x203451), bronze:metal(0xb68548), orange:metal(0xf95c0b),
      tail:flat(0xff3c28), work:flat(0xff9437), ice:flat(0x8fffea), white:flat(0xeaffff), blue:metal(0x00a4ad)
    };
    // Combine fixed geometry by finish before rendering. The moving vessel
    // and each pair of floating markers have their own local coordinate frame.
    function solid(root){
      const sheets=new Map();
      function packet(m){
        if(!sheets.has(m))sheets.set(m,{p:[],uv:[]});
        return sheets.get(m);
      }
      function face(m,pts){
        const b=packet(m);
        for(let i=2;i<pts.length;i++){
          b.p.push(...pts[0],...pts[i-1],...pts[i]);
          b.uv.push(0,0,1,i===2?0:1,i===2?1:0,1);
        }
      }
      function push(m,g){
        const b=packet(m);
        const a=g.attributes.position,u=g.attributes.uv,idx=g.index;
        for(let j=0;j<(idx?idx.count:a.count);j++){
          const i=idx?idx.getX(j):j;
          b.p.push(a.getX(i),a.getY(i),a.getZ(i));b.uv.push(u.getX(i),u.getY(i));
        }
        g.dispose();
      }
      function box(m,x,y,z,w,h,d,rx=0,ry=0,rz=0){
        const g=new T.BoxGeometry(w,h,d);
        if(rx)g.rotateX(rx); if(ry)g.rotateY(ry); if(rz)g.rotateZ(rz);
        push(m,g.translate(x,y,z));
      }
      function rail(m,a,b,r,r2=r,n=8){
        const p=point(...a),q=point(...b),mid=p.clone().lerp(q,.5);
        const g=new T.CylinderGeometry(r2,r,p.distanceTo(q),n);
        const quat=new T.Quaternion().setFromUnitVectors(point(0,1,0),q.sub(p).normalize());
        push(m,g.applyQuaternion(quat).translate(...mid.toArray()));
      }
      function label(m,x,y,z,w,h,ry=0,rx=0){
        push(m,new T.PlaneGeometry(w,h).rotateY(ry).rotateX(rx).translate(x,y,z));
      }
      function loft(m,rows){
        for(let n=1;n<rows.length;n++){
          const a=rows[n-1],b=rows[n];
          for(let i=0;i<a.length;i++){
            const j=(i+1)%a.length;
            face(m,[a[i],a[j],b[j],b[i]]);
          }
        }
        face(m,rows[0]);face(m,rows[rows.length-1]);
      }
      function finish(){
        for(const [mat,a] of sheets){
          const g=new T.BufferGeometry();
          g.setAttribute("position", new T.Float32BufferAttribute(a.p,3));
          g.setAttribute("uv",new T.Float32BufferAttribute(a.uv,2));
          g.computeVertexNormals();
          const obj=new T.Mesh(g,mat);
          root.add(obj);
        }
        sheets.clear();
        return root;
      }
      return {box,face,loft,label,rail,finish};
    }
    return {group,point,solid,metal,flat,ink,graphic,colors};
  }

  function jetfoil(S){
    const root=S.group(), {box,rail,face,loft,label,finish}=S.solid(root);
    const palette=globalThis.Finishes?.get(2), custom=palette?.id;
    const {glass,seal,trim,black,carbon,bronze,tail,white,ice}=S.colors;
    // Paint is local to the moving craft. Shared gates and course markings
    // keep their navigation colors even when a finish changes.
    const p=custom ? S.metal(palette.body,64,0x91abbd) : S.colors.porcelain;
    const orange=custom ? S.metal(palette.accent,64,0x84939f) : S.colors.orange;
    const blue=custom ? S.metal(palette.trim,46) : S.colors.blue;
    const skirt=custom ? blue : carbon;
    // Variable beam, chine and rake. The show car and this prototype share
    // a satin white deck, a carbon underbody and a thin rear running light.
    const outline=[
      [-3.28,.022,.69],[-2.78,.4,.66],[-2.1,.78,.62],[-1,.96,.6],
      [.2,1.01,.59],[1.6,1,.58],[2.36,.94,.57]
    ];
    function band(m,t,b,bw,tw){
      loft(m,outline.map(([z,w,y])=>[[-tw*w,y+t,z],[tw*w,y+t,z],[bw*w,y+b,z],[-bw*w,y+b,z]]));
    }
    band(p,0,-.19,1,.97);band(black,-.19,-.27,1.01,1.01);
    band(blue,-.27,-.314,1,.99);
    band(skirt,-.314,-.63,.66,1);
    const shell=(m,rows)=>loft(m,rows.map(([z,x,y,lo,roof])=>[
      [-x,lo,z],[-x,y-.1,z],[-roof,y,z],[roof,y,z],[x,y-.1,z],[x,lo,z]]));
    shell(seal,[[-2.83,.11,.7,.64,.04],[-2.2,.52,.76,.62,.41],[-.4,.72,.87,.56,.48],[1.55,.78,.72,.54,.55],[2.23,.67,.69,.55,.59]]);
    shell(glass,[[-1.97,.51,.8,.69,.39],[-.62,.6,1.32,.68,.47],[-.36,.62,1.37,.68,.5],[.55,.6,1.35,.68,.5],[1.65,.71,.72,.65,.57]]);
    shell(p,[[-.57,.53,1.36,1.29,.42],[-.3,.55,1.414,1.32,.42],[.49,.54,1.38,1.28,.44],[.74,.53,1.304,1.23,.41]]);
    box(carbon,0,1.411,.06,.34,.034,.94,.03);
    box(orange,0,1.432,.06,.13,.023,.94,.03);
    box(white,0,1.33,-.575,.95,.04,.035);
    box(black,0,.455,2.376,1.8,.29,.08);
    for(const side of [-1,1]){
      const x=side;
      for(let j=0;j<4;j++)box(trim,x*(.51+.052*j),.418,2.426,.017,.142,.027,0,0,-.15*x);
      box(trim,x*.604,.285,2.431,.28,.027,.03);
      box(black,x*.857,.694,1.35,.115,.024,.68);
      for(let j=0;j<5;j++)box(trim,x*.854,.706,1.065+.131*j,.085,.02,.046,.24);
      // Fins catch warm sky reflections as the hull banks.
      face(blue,[[x*.921,.657,.12],[x*.933,.866,1.942],[x*.922,.641,2.243]]);
      rail(trim,[x*.89,.676,-.26],[x*.94,.836,1.922],.015);
      for(let i=0;i<5;i++)rail(trim,[x*1.157,.19,.42+i*.42],[x*1.173,.19,.42+i*.42],.016);
    }
    box(carbon,0,.707,1.985,1.23,.055,.62,.065);
    for(let i=0;i<5;i++)box(trim,0,.74,1.726+i*.113,.96,.027,.046,.27);
    box(black,0,.555,2.437,1.89,.1,.049);
    box(tail,0,.574,2.464,1.83,.04,.019);
    const word=S.graphic(S.ink(512,128,(c,w,h)=>{
      c.fillStyle="#111a23"; c.fillRect(0,0,w,h);c.textAlign="center";
      c.font="bold 78px Arial";c.fillStyle="#f4fcff";c.fillText("V E C T O R",w/2,91);
      c.fillStyle="#68ffec";for(const x of [0,500]) c.fillRect(x,0,12,h);
    }));
    label(word,0,.455,2.423,1.064,.126);
    const numeral=S.graphic(S.ink(256,128,(c,w,h)=>{
      c.fillStyle="#082227";c.fillRect(0,0,w,h);c.fillStyle="#e9fffa";
      c.font="italic bold 106px Arial";c.textAlign="center";c.fillText("14",w/2,101);
    }));
    for(const side of [-1,1]){
      const x=side;
      for(const [[v,y,z],[w,a,b],r] of [
        [[.58,.73,-1.93],[.54,1.34,-.52],.036],
        [[.57,1.332,.52],[.68,.71,1.67],.05],
        [[.614,1.29,-.11],[.68,.71,.08],.024],
      ])rail(p,[x*v,y,z],[x*w,a,b],r);
      const pod=[[-1.85,.72,.015,.45],[-.92,.99,.125,.59],[.22,1,.16,.59],[1.98,.99,.165,.58],[2.49,.959,.154,.53]];
      loft(p,pod.map(([z,o,r,y])=>[[x*(o-r),.09,z],[x*(o-r),y,z],[x*(o+r*.5),y,z],[x*(o+r),y-.14,z],[x*(o+r),.11,z],[x*o,-.1,z]]));
      loft(orange,[[-1.82,.75,.01,.53],[-.52,.85,.1,.66],[.94,.854,.105,.67],[2.05,.85,.14,.64],[2.38,.85,.105,.56]].map(
        ([z,o,r,y])=>[[x*(o-r),y,z],[x*(o+r),y,z],[x*(o+r),y-.08,z],[x*(o-r),y-.08,z]]));
      rail(ice,[x*.706,.5,-1.95],[x*.14,.61,-3.08],.025);
      rail(ice,[x*1.162,.31,.15],[x*1.167,.31,1.98],.016);
      box(carbon,x*.99,.59,1.8,.055,.12,.78,.02);
      label(numeral,1.169*x,.285,.05,.54,.22,Math.PI*x*.5);
      for(let j=0;j<7;j++)box(black,1.161*x,.302,.58+.16*j,.026,.182,.077,.43);
      // Stern sponsors, lift strakes, winglets and rear diffusers.
      box(carbon,x*.96,.354,2.495,.307,.286,.049);
      for(let j=0;j<3;j++)box(j===0?ice:tail,x*.96,.423-j*.07,2.523,.228,.036,.032);
      rail(trim,[x*.7,.62,1.84],[x*.81,.82,2.34],.036);
      face(p,[[1.046*x,.57,2.06],[1.046*x,1.015,2.53],[1.046*x,.91,2.55],[1.046*x,.57,2.39]]);
      box(black,x*.81,.15,2.424,.13,.355,.23);
      box(blue,.58*x,.652,-1.93,.047,.021,.85,.15,-.25*x);
    }
    box(carbon,0,.804,2.25,2.14,.062,.36,-.089);
    box(ice,0,.805,2.432,2.05,.021,.018);
    box(orange,0,.839,2.25,.136,.022,.376,-.089);
    for(const [z,r,m] of [[2.5,.29,black],[2.62,.255,trim],[2.72,.219,bronze],[2.77,.208,seal],[2.803,.165,trim],[2.816,.137,black]])
      rail(m,[0,.156,z-.11],[0,.156,z],r*1.09,r,28);
    for(let k=0;k<12;k++){
      const a=tau*k/12;
      rail(trim,[.20*Math.cos(a),.156+.20*Math.sin(a),2.65],[.16*Math.cos(a),.156+.16*Math.sin(a),2.791],.016);
    }
    return finish();
  }
  // The same mesh is available to installation views without creating a renderer.
  globalThis.makeJetfoil = T => jetfoil(studio(T));

  function port(T,S,scene){
    const {box,rail,label,face,finish}=S.solid(scene);
    const {carbon,seal,porcelain:p,black,ice,white,tail,work,trim,orange}=S.colors;
    const decks=S.metal(0x364c60,12), concrete=S.metal(0xa0b7c8,15);
    const dock=S.graphic(S.ink(512,128,(c,w,h)=>{
      c.fillStyle="#172432";c.fillRect(0,0,w,h);c.fillStyle="#263a45";
      c.fillRect(0,0,w,18);c.fillStyle="#85fff5";c.fillRect(0,18,w,3);
      for(let j=0;j<6;j++){
        c.fillStyle="#121d2a";c.fillRect(86*j,36,82,86);
        c.fillStyle="#10202b";c.fillRect(86*j,36,82,8);
        c.fillStyle="#fc893a";c.fillRect(86*j,41,33,3);
        for(let i=0;i<8;i++){
          c.fillStyle="#32414f";c.fillRect(86*j+3,52+i*8,76,3);
        }
      }
    }));
    const towers=[0,1,2,3].map((j)=>S.graphic(S.ink(256,640,(c,w,h)=>{
      const glass=c.createLinearGradient(0,0,w,0);
      glass.addColorStop(0,["#486183","#617484","#503c59","#27415c"][j]);
      glass.addColorStop(.7,["#20344b","#344d68","#323142","#22304b"][j]);
      glass.addColorStop(1,"#101f36");
      c.fillStyle=glass;c.fillRect(0,0,w,h);
      for(let i=0;i<30;i++)for(let a=0;a<12;a++){
        const k=rand(77*j+50*i+a);
        c.fillStyle=k<.12?"#ffd99e":k<.29?"#bacddf":k<.55?"#0c1c32":"#182b45";
        c.globalAlpha=.26+.64*rand(892*i+74*a+310);
        c.fillRect(4+a*21,8+21*i,17,11);
      }
      c.globalAlpha=1;c.fillStyle=j%2?"#bffff1":"#fcafa6";c.fillRect(0,0,w,4);
      c.fillStyle="#132637";c.fillRect(0,5,w,5);
      if(j%2){c.fillStyle="#99e5ff";c.fillRect(7,0,2,h*.73)}
    })));
    const route=S.graphic(S.ink(512,128,(c,w,h)=>{
      c.fillStyle="#172838";c.fillRect(0,0,w,h);c.font="bold 64px Arial";
      c.fillStyle="#eef9ff";c.fillText("M E R I D I A N",30,86);
      c.fillStyle="#7afff1";c.fillRect(0,0,w,6);
    }));
    // Repeating breakwaters, docks and navigation lights.
    for(const s of [-1,1]){
      box(decks,19.4*s,.48,-155,5,2.36,366);
      box(black,16.84*s,1.425,-155,.27,.46,366);
      box(ice,16.68*s,1.47,-155,.065,.082,366);
      for(let i=-1;i<=17;i++){
        const z=-18*i;
        box(dock,16.86*s,.695,z,.19,1.21,17.86);
        box(concrete,16.65*s,1.08,z-8.62,.52,2.18,.52);
        box(white,16.59*s,2.19,z-8.62,.63,.12,.64);
        if(i%3===0){
          rail(trim,[s*16.65,1.24,z],[s*16.65,6.1,z],.14,.077);
          rail(trim,[s*16.65,6.1,z],[s*14.65,6.46,z],.076);
          box(white,s*14.84,6.38,z,.986,.065,.295);
          box(carbon,18.4*s,2.76,z,2.7,2.1,14);
          label(route,17.04*s,2.78,z,7.9,1.86,-Math.PI*s/2);
        }
        for(const dz of [0,9]){
          const x=s*12.28;
          rail(carbon,[x,-.036,z+dz],[x,.38,z+dz],.235,.17,7);
          rail(trim,[x,.38,z+dz],[x,.785,z+dz],.056,.045,7);
          box(white,x,.86,z+dz,.126,.17,.126);
        }
      }
      for(let i=0;i<53;i++){
        const near=i%2===0,
          z=38-7.9*i,
          x=(near?29+rand(i*4+s)*18:52+rand(i*12+s)*112)*s,
          h=near?4+rand(i+27*s)*10:8+rand(2*i+s)*45,
          w=near?7+rand(i*3)*8:16+rand(i)*14,
          m=towers[(i+(s<0?1:0))%4];
        box(m,x,h*.5-.06,z,w,h,w*.8);
        box(decks,x,h+.31,z,w*.85,.53,w*.75);
        if(!near){
          box(m,x,h*.54,z,w*.57,h*1.113,w*.5);
          rail(black,[x,h,z],[x,h+7,z],.12);
          box(tail,x,h+7,z,.29,.33,.29);
        }
      }
      for(let i=0;i<10;i++){
        const z=36-40*i,x=(24+8*rand(i*s))*s;
        if(i%4===0)continue;
        box(concrete,x,2.62,z,6.2,1.93,27);
        for(let k=0;k<9;k++){
          box(black,x-s*3.14,2.67,z+2.94*k-11.7,.11,1.5,2.67);
          box(trim,x-s*3.26,2.73,z+2.94*k-11.7,.14,.093,2.58);
          box(work,x-s*3.27,3.26,z+2.94*k-11.7,.14,.074,1.87);
        }
        box(seal,x,5.1,z,6.6,3.12,25);
        box(ice,x,5.88,z,6.8,.14,25.17);
        for(let k=0;k<5;k++){
          box(trim,x-s*3.37,5.11,z+4.18*k-8.4,.24,3.03,.23,-.17);
          box(trim,x-s*3.37,5.11,z+4.18*k-8.4,.24,3.03,.23,.17);
        }
        box(p,x,6.88,z,7.76,.6,26.4);
        box(trim,x,7.24,z,6,.15,24);
      }
    }
    // Bridge and service viaduct. Span exceeds the steerable width.
    function span(z,h,main){
      box(carbon,0,h,z,183,.64,4.9);
      box(p,0,h+.41,z,184,.28,5);
      for(const edge of [-2.52,2.52])box(ice,0,h+.43,z+edge,184,.079,.058);
      for(const x of [-19,19]){
        box(decks,x,h*.5,z,2.46,h,6.4);
        for(const u of [-1,1]){
          const a=z+u*2.31;
          box(concrete,x,h/2,a,1.3,h,.83);
          if(!main)continue;
          rail(p,[x,h+.4,a],[x,h+18,z+u*.44],.73,.42,4);
          rail(work,[x,h+16.75,z+u*.58],[x,h+17.35,z+u*.49],.506,.478,4);
          box(tail,x,h+18.21,z+u*.44,.29,.47,.29);
          for(let j=1;j<=9;j++){
            const end=x-Math.sign(x)*j*2.02;
            rail(trim,[x,h+17-j*.46,z+u*(.58+.05*j)],[end,h+.57,a],.054);
            rail(trim,[x,h+16-j*.48,z+u*(.58+.05*j)],[2*x-end,h+.57,a],.046);
          }
        }
      }
      for(let x=-28;x<30;x+=4) box(white,x,h-.36,z+.12,.13,.043,3.29);
    }
    span(-106,8.35,true);
    span(-248,10.3,true);
    span(27,7.5,false);
    // Faceted silhouettes behind the towers.
    const ridge=S.flat(0x485776), ridge2=S.flat(0x69678a);
    for(const l of [0,1]){
      for(let i=0;i<126;i++){
        const hill=k=>{
          const a=tau*k/126;
          return [Math.sin(a)*(415+l*60),16+(Math.abs(Math.sin(3*a+.8))*39+Math.abs(Math.sin(8*a))*21+rand(k+29*l)*38)*(l?1.23:.7),Math.cos(a)*(415+l*60)-160]
        };
        const a=hill(i),b=hill(i+1);
        face(l?ridge2:ridge,[a,b,[b[0],-.07,b[2]],[a[0],-.07,a[2]]]);
      }
    }
    finish();
  }

  function sky(T,S,scene,noiseTex){
    const mesh=new T.Mesh(new T.SphereGeometry(760,32,24),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,
      uniforms:{clouds:{value:noiseTex}},
      vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      }`,
      fragmentShader:`
      uniform sampler2D clouds;
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float y=max(0.,d.y);
        vec3 top=vec3(.055,.11,.24),low=vec3(.98,.57,.36);
        vec3 col=mix(low,vec3(.42,.37,.57),smoothstep(.015,.26,y));
        col=mix(col,top,smoothstep(.17,.69,y));
        vec2 v=d.xz/(abs(d.y)+.07)*vec2(.058,.16);
        float m=texture2D(clouds,v).b*.78+texture2D(clouds,v*2.9).b*.22;
        col=mix(col,vec3(.92,.62,.55),smoothstep(.52,.84,m)*smoothstep(.02,.13,y)*.54);
        float l=distance(d,normalize(vec3(.087,.103,-1.)));
        col+=vec3(1.,.53,.18)*(.22*exp(-4.*l)+.63*exp(-13.*l));
        col=mix(col,vec3(1.,.98,.84),1.-smoothstep(.024,.025,l));
        gl_FragColor=vec4(col,1.);
      }`
    }));
    mesh.frustumCulled=false;
    mesh.renderOrder=-2;
    scene.add(mesh);
  }

  function ocean(T,scene,ripples,reflection,low){
    // Project the reflected city through the underside camera. The two
    // counter-moving normal fields provide microstructure over broader swells.
    const uniform={
      ripples:{value:ripples}, reflection:{value:reflection.texture},
      mirrorPV:{value:new T.Matrix4()},clock:{value:0},
      stern:{value:new T.Vector3()},velocity:{value:new T.Vector2()}
    };
    const surf=new T.Mesh(new T.PlaneGeometry(560,700,low?52:104,low?120:230).rotateX(-Math.PI/2),new T.ShaderMaterial({
      side:T.DoubleSide, uniforms:uniform,
      vertexShader:`
      varying vec3 pos;
      varying vec4 proj;
      uniform float clock;
      uniform mat4 mirrorPV;
      void main(){
        pos=position;
        pos.z-=136.;
        pos.y=.018*sin(dot(pos.xz,vec2(.82,.6))+clock*1.7)
              +.012*cos(dot(pos.xz,vec2(-.31,.95))-clock*1.3);
        proj=mirrorPV*vec4(pos.x,0.,pos.z,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
      fragmentShader:`
      varying vec3 pos;
      varying vec4 proj;
      uniform float clock;
      uniform vec3 stern;
      uniform vec2 velocity;
      uniform sampler2D ripples;
      uniform sampler2D reflection;
      void main(){
        vec3 v=cameraPosition-pos;
        float r=length(v);
        vec3 e=v/r;
        vec2 w=pos.xz;
        vec3 a=texture2D(ripples,w*vec2(.047,.118)+clock*vec2(.007,-.026)).rgb;
        vec3 b=texture2D(ripples,w.yx*vec2(-.31,.15)+clock*vec2(.012,.033)).rgb;
        vec3 c=texture2D(ripples,w*vec2(.75,1.24)+clock*vec2(-.057,-.18)).rgb;
        float high=1.-smoothstep(10.,65.,r);
        vec2 N=(a.rg-.5)+.64*(b.gr-.5)+high*.32*(c.rg-.5);
        vec3 n=normalize(vec3(N.x*.14,1.,N.y*.18));
        vec2 p=proj.xy/proj.w*.5+.5;
        float fresnel=pow(max(0.,1.-dot(n,e)),2.7);
        vec2 q=p+N*mix(vec2(.014,.091),vec2(.003,.023),smoothstep(12.,55.,r));
        vec3 ref=texture2D(reflection,clamp(q,.001,.999)).rgb;
        // Base water is deep blue at steep angles and warm at the horizon.
        vec3 base=mix(vec3(.042,.19,.265),vec3(.055,.41,.49),.58*a.b+.42*b.b);
        base+=.042*high*(c.b-.52);
        vec3 col=mix(base,pow(ref,vec3(.56)),.32+.55*fresnel);
        vec3 l=normalize(vec3(.087,.103,-1.));
        float spec=clamp(dot(reflect(-e,n),l),0.,1.);
        col+=vec3(1.,.61,.23)*(.39*pow(spec,150.)+1.36*pow(spec,1100.));
        col+=vec3(.36,.74,.91)*smoothstep(.96,1.,dot(reflect(-e,n),normalize(vec3(-.72,.32,.89))))*.18;
        col+=vec3(.01,.065,.1)*smoothstep(.77,1.,c.b);
        // The twin strake wakes widen as the boat planes. Steering curves
        // the wake, while the center plume fades when the battery cuts out.
        vec2 d=w-stern.xz;
        float astern=d.y;
        d.x+=velocity.x*min(astern*.074,.42);
        float speed=velocity.y;
        float body=1.-smoothstep(.3,1.,length((w-stern.xz)*vec2(.61,.329)));
        col*=1.-body*.79;
        float side=abs(d.x+.26*(b.b-.5));
        float foam=b.b*.35+c.b*.65;
        side+=(c.g-.5)*.27+(a.b-.5)*.63;
        float bubbles=texture2D(ripples,d*vec2(.29,.52)-vec2(0.,clock*1.18)).b;
        float sideBand=abs(side-.92-.36*astern);
        float wings=(1.-smoothstep(.03,.24+max(astern*.24,0.),sideBand))*
          smoothstep(-1.,.65,astern)*(1.-smoothstep(1.,10.,astern));
        float jet=(1.-smoothstep(.01,.38+max(0.,astern)*.31,side))*
          smoothstep(2.6,2.94,astern)*(1.-smoothstep(3.,12.,astern));
        float trail=max(wings,jet*stern.y);
        float mist=clamp(.46+1.12*(foam-.47)+(bubbles-.53)*.91+.41*(c.g-.49),0.,1.);
        float streaks=smoothstep(.04,.44,trail)*(.27+.8*mist);
        col=mix(col,vec3(.86,.98,1.),clamp(streaks*speed,0.,1.));
        col+=vec3(.045,.13,.15)*trail*speed;
        gl_FragColor=vec4(col,1.);
      }`
    }));
    surf.frustumCulled=false;
    scene.add(surf);
    return {surf,uniform};
  }

  // Real gate positions are shared with the race solver, including the
  // center of the last gate. Markers sit outside the clear aperture.
  function course(T,S,scene,gates,rocks,span){
    const {carbon,black,seal,trim,porcelain:p,work,orange,white,tail,ice}=S.colors;
    const dim=S.flat(0x407d91), active=S.flat(0x66ffde);
    const lights=S.ink(96,96,(c,w,h)=>{
      const f=c.createRadialGradient(48,48,0,48,48,48);
      f.addColorStop(0,"#fff");f.addColorStop(.23,"#ffffff88");
      f.addColorStop(.62,"#ffffff27");f.addColorStop(1,"#ffffff00");
      c.fillStyle=f;c.fillRect(0,0,w,h);
    });
    const gatelist=gates.map((o,i)=>{
      const root=S.group(scene); root.position.set(o.x,0,-o.d);
      const {rail,box,label,finish}=S.solid(root);
      for(const s of [-1,1]){
        const x=s*(span+.14);
        rail(black,[x,-.05,0],[x,.14,0],.43,.49,12);
        rail(trim,[x,.14,0],[x,.32,0],.49,.34,12);
        rail(carbon,[x,.31,0],[x,1.18,0],.345,.16,12);
        rail(active,[x,.52,0],[x,.69,0],.31,.292,12);
        rail(p,[x,1.15,0],[x,1.39,0],.17,.124,12);
        box(black,x,1.9,0,.202,2.56,.21);
        box(active,x,2.16,.074,.142,2.38,.11);
        rail(active,[x,3.33,0],[x-.47*s,3.8,0],.071);
        rail(white,[x,3.35,0],[x-.47*s,3.82,0],.025);
        box(white,x,2.95,.089,.23,.38,.128);
        const flare=new T.Sprite(new T.SpriteMaterial({map:lights,color:0x51ffd9,transparent:true,
           blending:T.AdditiveBlending,depthWrite:false}));
        flare.position.set(x,2.87,.18);flare.scale.set(1.4,1.4,1);root.add(flare);
      }
      box(active,0,3.8,0,2*span-.63,.07,.055);
      box(active,0,.045,0,2*span,.029,.086);
      const name=S.graphic(S.ink(512,194,(c,w,h)=>{
        c.fillStyle="#183237";c.fillRect(0,0,w,h);
        c.fillStyle="#94ffe3";c.fillRect(0,0,w,12);
        c.fillStyle="#fff"; c.font="bold 137px Arial"; c.textAlign="center";
        c.fillText(i===5?"SOS":"0"+(i+1),w/2,148);
        c.strokeStyle="#83ffd6";c.lineWidth=15;
        for(const x of [-1,1]){
          c.beginPath();
          c.moveTo(256+212*x,56);c.lineTo(256+161*x,102);
          c.lineTo(256+212*x,149);c.stroke();
        }
      }));
      label(name,0,4.213,.05,2.43,.9);
      const beam=new T.Mesh(new T.PlaneGeometry(span*2,3.74),new T.MeshBasicMaterial({
        color:0x6cffe6,transparent:true,opacity:.083,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
      }));
      beam.position.y=1.91;root.add(beam);
      finish();
      const led=root.children.find(thing=>thing.material===active);
      return {o,root,led,beam};
    });
    const flags=rocks.map(o=>{
      const root=S.group(scene),{rail,finish}=S.solid(root);
      root.position.set(o.x,0,-o.d);
      for(const [lo,hi,r,r1,m] of [[0,.25,.64,.64,black],[.25,.45,.63,.56,tail],[.45,.8,.56,.465,orange],
        [.8,.98,.465,.42,white],[.98,1.2,.42,.36,tail],[1.2,1.38,.36,.31,white],[1.38,1.55,.31,.25,tail],
        [1.55,1.99,.11,.059,carbon],[1.99,2.2,.148,.144,tail]])rail(m,[0,lo,0],[0,hi,0],r,r1,12);
      const sprite=new T.Sprite(new T.SpriteMaterial({map:lights,color:0xff492d,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
      sprite.scale.set(1.33,1.33,1);sprite.position.y=2.15;root.add(sprite);
      return {o,root:finish(),sprite};
    });
    // Keep the last gate lit while the boat slides through the opening.
    return (s,clock,after)=>{
      for(let i=0;i<gatelist.length;i++){
        const {o,root,led,beam}=gatelist[i];
        const dz=o.d-s.d;
        root.visible=dz>-3.35&&dz<74&&!after;
        if(!root.visible)continue;
        root.position.y=.026*Math.sin(clock*2.4+i);
        led.material=i===s.index||i===s.index-1&&s.tagged?active:dim;
        beam.visible=i===s.index && dz>1;
        root.children[0].visible=root.children[1].visible=(i===s.index);
      }
      for(const {o,root,sprite} of flags){
        const dz=o.d-s.d;
        root.visible=dz>-2.6&&dz<60&&!after;
        if(!root.visible)continue;
        root.position.y=.055*Math.sin(clock*3+o.x);
        root.rotation.z=.039*Math.sin(clock*3+o.d);
        sprite.material.opacity=.55+.3*Math.sin(clock*6);
      }
    };
  }

  function spray(T,scene,low){
    const n=low?410:980;
    const g=new T.BufferGeometry(),p=new Float32Array(n*3);
    for(let i=0;i<p.length;i++)p[i]=rand(i);
    g.setAttribute('position',new T.BufferAttribute(p,3));
    const uniforms={clock:{value:0},speed:{value:0},power:{value:0},size:{value:600},turn:{value:0}};
    const plume=new T.Points(g,new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,
      vertexShader:`
      uniform float clock,speed,power,size,turn;
      varying float f;
      void main(){
        float side=sign(position.x-.5);
        float jet=1.-step(.26,position.z);
        float age=fract(position.y+clock*(.4+.87*speed+.75*abs(position.y-.5)));
        float range=mix(.65,1.,speed);
        float t=age*range;
        vec3 pt;
        if(jet<.5){
          pt=vec3(side*(.94+t*(.73+position.z*2.64)),.034+4.13*t*(1.-t)*abs(position.x-.5),-.29+position.y*2.1+5.6*t);
          pt.x+=turn*t*t*.32;
        } else {
          pt=vec3((position.x-.5)*(.16+t*2.05),.161+t*(1.17-1.41*t)*position.z,2.81+t*4.78);
        }
        vec4 eye=modelViewMatrix*vec4(pt,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size*(.02+.074*position.y+.071*t)/max(.05,-eye.z),1.,38.);
        f=(1.-t)*min(1.,speed*2.1)*mix(.575,.66*power,jet);
      }`,
      fragmentShader:`
      varying float f;
      void main(){
        vec2 d=gl_PointCoord-.5;
        float k=max(0.,1.-dot(d,d)*4.);
        gl_FragColor=vec4(.88,.98,1.,k*k*f);
      }`
    }));
    plume.frustumCulled=false;
    scene.add(plume);
    return (s,clock,H)=>{
      plume.position.set(s.x,0,-s.d);plume.rotation.y=-s.vx*.012;
      plume.visible=s.u>.13;
      uniforms.clock.value=clock;uniforms.speed.value=saturate(s.u/12);uniforms.size.value=H;
      uniforms.power.value=s.E>0?1:0;uniforms.turn.value=s.vx;
    };
  }

  globalThis.createMarina=function(c,quality,gates,rocks,span){
    const T=globalThis.THREE;
    if(!T||quality==="lite")return null;
    const low=quality==="eco";
    const gl=c.getContext("webgl2",{alpha:false,antialias:!low,powerPreference:"high-performance"});
    if(!gl)return null;
    const renderer=new T.WebGLRenderer({canvas:c,context:gl,antialias:!low,alpha:false});
    renderer.outputColorSpace=T.SRGBColorSpace;
    const scene=new T.Scene(), S=studio(T);
    const cam=new T.PerspectiveCamera(53,1,.09,1000),mirror=new T.PerspectiveCamera(53,1,.09,1000);
    const reflection=new T.WebGLRenderTarget(512,296,{depthBuffer:true});
    const ripples=new T.CanvasTexture(noise());
    ripples.wrapS=ripples.wrapT=T.RepeatWrapping;
    const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bottomPanel=matchMedia("(max-width:730px) and (orientation:portrait)");
    const {point}=S;
    scene.fog=new T.FogExp2(0xd09694,.00369);
    scene.add(new T.HemisphereLight(0xf0f5ff,0x407b98,1.54));
    const direct=(color,power,x,y,z)=>{
      const lamp=new T.DirectionalLight(color,power);
      lamp.position.set(x,y,z);scene.add(lamp);
    };
    direct(0xffd2ab,2.35,.7,1.4,-3);
    direct(0x93cfff,1.12,-2,.85,2);
    sky(T,S,scene,ripples);
    port(T,S,scene);
    // A light-weight harbor reflection on the wraparound cockpit glass.
    S.colors.glass=new T.ShaderMaterial({side:T.DoubleSide,
      vertexShader:`varying vec3 n;varying vec3 v;
        void main(){vec4 p=modelMatrix*vec4(position,1.);
          n=(modelMatrix*vec4(normal,0.)).xyz;v=p.xyz-cameraPosition;
          gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader:`varying vec3 n;varying vec3 v;
        void main(){
          vec3 r=reflect(normalize(v),normalize(n));
          float t=clamp(r.y+.13,0.,1.);
          float rim=pow(max(0.,1.-abs(dot(normalize(v),normalize(n)))),3.);
          vec3 blue=mix(vec3(.031,.071,.114),vec3(.116,.222,.312),t);
          float windowRow=step(.89,fract(r.x*16.));
          blue+=vec3(.10,.085,.056)*windowRow*max(0.,.77-t);
          blue+=vec3(.61,.67,.71)*rim;
          blue+=vec3(.24,.14,.063)*pow(max(0.,dot(r,normalize(vec3(.1,.24,-1.)))),13.);
          gl_FragColor=vec4(blue,1.);
        }`
    });
    const player=jetfoil(S);
    scene.add(player);
    const buoys=course(T,S,scene,gates,rocks,span), drawSpray=spray(T,scene,low);
    const {surf,uniform}=ocean(T,scene,ripples,reflection,low);
    let W=0,H=0,frame=0;
    const look=point(0,0,0);
    function draw(s,w,h,clock,after){
      const scale=Math.min(devicePixelRatio||1,low?.84:1.4,(low?1050:1920)/w);
      if(W!==w||H!==h){
        W=w;H=h;frame=0;
        renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
        const m=Math.min((low?344:646)/w,(low?256:460)/h,1);
        reflection.setSize(Math.ceil(w*m),Math.ceil(h*m));
        cam.aspect=mirror.aspect=w/h;
      }
      const v=saturate(s.u/14),turn=s.vx/9;
      const bob=reduce?0:Math.sin(clock*4.2)*.019;
      player.position.set(s.x,.018+.075*v+bob,-s.d);
      player.rotation.set(.007+v*.023+bob*.28,-turn*.182,-turn*.121+bob*.34,"YXZ");
      const narrow=saturate((1.34-w/h)*1.32);
      const reveal=reduce?0:1-smooth(s.t/1.28);
      const orbit=after?smooth(after/2.15):0;
      const sway=reduce?0:Math.sin(clock*.27)*.08;
      const a=-(.69+sway)*reveal+(.86+(reduce?0:.22*Math.sin(.4*after)))*orbit;
      const distance=8.61+v*.61+narrow*3.75-(.8-.46*Math.cos(clock*.44))*reveal-1.13*orbit;
      const hit=reduce?0:Math.exp(-Math.max(0,s.t-s.bump)*7)*Math.sin(clock*37);
      cam.position.set(s.x+distance*Math.sin(a)-turn*.51+hit*.12,
        3.28+.18*v+.78*narrow+bob*.56+hit*.14-.8*reveal-.91*orbit,-s.d+distance*Math.cos(a));
      look.set(s.x+turn*.28,-.34-narrow*.93,-s.d-11.7);
      cam.fov=mirror.fov=49+v*4.36+narrow*7.6;
      look.lerp(point(s.x-1.12*(1-narrow),.74+(bottomPanel.matches?1.91:0),-s.d-.84),reveal);
      // Keep the craft in the unobstructed part of the result screen, even
      // as the camera sweeps from the stern to the starboard side.
      const shift=bottomPanel.matches?0:Math.min(4,.318*distance*(w/h)*Math.tan(cam.fov*Math.PI/360));
      look.lerp(point(s.x+shift*Math.cos(a),bottomPanel.matches?-1.73:.63,-s.d-shift*Math.sin(a)),orbit);
      cam.updateProjectionMatrix();mirror.updateProjectionMatrix();
      cam.lookAt(look);
      mirror.position.copy(cam.position);mirror.position.y*=-1;
      mirror.lookAt(look.x,-look.y,look.z);
      mirror.updateMatrixWorld();
      buoys(s,clock,after);
      drawSpray(s,clock,h*scale);
      uniform.clock.value=clock;
      uniform.velocity.value.set(s.vx,saturate(s.u/10));
      uniform.stern.value.set(s.x,s.E>0?1:.22,-s.d);
      if(!low||frame%2===0){
        uniform.mirrorPV.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
        surf.visible=false;
        renderer.setRenderTarget(reflection);
        renderer.render(scene,mirror);
        renderer.setRenderTarget(null);
        surf.visible=true;
      }
      renderer.render(scene,cam);frame++;
    }
    function dispose(){
      const free=new Set();
      scene.traverse(o=>{
        if(o.geometry)free.add(o.geometry);
        for(const m of [].concat(o.material||[])){
          free.add(m);if(m.map)free.add(m.map);
        }
      });
      free.forEach(x=>x.dispose());
      ripples.dispose();reflection.dispose();
      renderer.dispose();renderer.forceContextLoss?.();
    }
    return {draw,dispose};
  };

})();
