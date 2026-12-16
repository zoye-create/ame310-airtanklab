// Meridian Research Field. SI coordinates, +Y up, north is -Z.
(function (root) {
  "use strict";
  const { sin, cos, abs, floor, max, min, PI } = Math;
  const clamp = (t) => max(0, min(1, t));
  const ramp = (a, b, x) => {
    let t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  function hash(i, j) {
    let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, z) {
    let i = floor(x),
      j = floor(z),
      u = x - i,
      v = z - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
  }
  // The north valley stays low through the survey course. The southern inlet
  // gives pilots a clear approach. Below zero represents the submerged shelf.
  function shoreDistance(x, z, region) {
    if (region !== "coast" && region !== "arctic") return 1e5;
    return (
      x + 1500 + 1700 * (noise(x * 0.00032, z * 0.0004) - 0.5) + 620 * (noise(x * 0.0014, z * 0.0015) - 0.5)
    );
  }
  function bed(x, z, region, shore = shoreDistance(x, z, region)) {
    const d = max(abs(x) - 510, -3700 - z, z - 600);
    if (d < 0) return 0;
    if (shore < -10) return -5;
    let u = x * 0.00032 + 1.42,
      v = z * 0.00032 + 0.49;
    let r = u + noise(v, u) * 0.6,
      s = v + noise(-u, v) * 0.65;
    let a = 1 - abs(noise(r, s) * 2 - 1),
      b = 1 - abs(noise(2.22 * r, 2.22 * s) * 2 - 1);
    let mass = clamp(0.55 * a + 0.24 * b + 0.15 * noise(r * 6, s * 6) + 0.06 * noise(r * 18, s * 18));
    let h = region === "mountain" ? 3200 : region === "desert" ? 900 : 1600;
    h = mix(560, h, ramp(3000, 4900, abs(x)));
    let hills = h * mass * mass * (0.2 + 0.8 * noise(0.57 * r, 0.57 * s));
    let valley = ramp(250, 1500, abs(x)) * ramp(20500, 18000, z) + ramp(18000, 20500, z);
    if (z < 0) valley = max(valley, 0.53 * ramp(3700, 7100, -z));
    return min(h, 6 + hills) * valley * ramp(0, 1650, d) * ramp(0, 1500, shore) - 5 * ramp(0, -10, shore);
  }
  function height(x, z, region = "coast") {
    return max(0, bed(x, z, region));
  }
  function create(scene, hangarScene) {
    const T = root.THREE,
      V = T.Vector3;
    let seed = 2056;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function canvas(w, h, draw, wrap = false) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      draw(c.getContext("2d"), w, h);
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping;
      return t;
    }
    function mesh(g, geo, mat, x = 0, y = 0, z = 0) {
      let obj = new T.Mesh(geo, mat);
      obj.position.set(x, y, z);
      g.add(obj);
      return obj;
    }
    function group(g, x = 0, y = 0, z = 0) {
      const o = new T.Group();
      o.position.set(x, y, z);
      g.add(o);
      return o;
    }
    function plane(g, w, h, mat, x, y, z, rot = -PI / 2) {
      let o = mesh(g, new T.PlaneGeometry(w, h), mat, x, y, z);
      o.rotation.x = rot;
      return o;
    }
    // Static architectural steel, fixtures, lights and buildings are instanced.
    const cube = new T.BoxGeometry(),
      rod = new T.CylinderGeometry(1, 1, 1, 12);
    function batch(g, geo = cube, mat = new T.MeshStandardMaterial({ roughness: 0.65, metalness: 0.29 })) {
      const parts = [],
        tmp = new T.Object3D();
      function add(col, x, y, z, a, b, c, rx = 0, ry = 0, rz = 0) {
        tmp.position.set(x, y, z);
        tmp.scale.set(a, b, c);
        tmp.rotation.set(rx, ry, rz);
        tmp.updateMatrix();
        parts.push([new T.Color(col), tmp.matrix.clone()]);
      }
      add.finish = () => {
        const o = new T.InstancedMesh(geo, mat, parts.length);
        parts.forEach(([c, m], i) => {
          o.setMatrixAt(i, m);
          o.setColorAt(i, c);
        });
        g.add(o);
        return o;
      };
      return add;
    }
    const basic = (a = {}) => new T.MeshBasicMaterial(a);
    const halo = canvas(128, 128, (c) => {
      const k = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [t, a] of [
        [0, 0.98],
        [0.08, 0.62],
        [0.25, 0.28],
        [0.63, 0.07],
        [1, 0],
      ])
        k.addColorStop(t, "rgba(255,255,255," + a + ")");
      c.fillStyle = k;
      c.fillRect(0, 0, 128, 128);
    });
    function sprite(g, x, y, z, width, color, opacity = 1) {
      const o = new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          color,
          opacity,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      o.position.set(x, y, z);
      o.scale.set(width, width, 1);
      g.add(o);
      return o;
    }
    // A seamless packed texture. Red gives billows, green grain, blue ripples.
    const nt = canvas(
      512,
      512,
      (c, w) => {
        let img = c.createImageData(w, w),
          a = img.data;
        const fields = [8, 16, 32, 64, 128, 256].map((n) => ({
          n,
          d: Float32Array.from({ length: n * n }, random),
        }));
        for (let i = 0; i < w * w; i++) {
          let x = (i % w) / w,
            y = floor(i / w) / w,
            sum = 0,
            water = 0;
          for (const { n, d } of fields) {
            let u = x * n,
              v = y * n,
              I = floor(u),
              J = floor(v),
              ii = (I + 1) % n,
              jj = (J + 1) % n;
            u -= I;
            v -= J;
            u *= u * (3 - 2 * u);
            v *= v * (3 - 2 * v);
            let k = mix(mix(d[I + n * J], d[ii + n * J], u), mix(d[I + n * jj], d[ii + n * jj], u), v);
            sum += (k * 4) / n;
            water += k / 6;
          }
          a[i * 4] = 255 * sum;
          a[i * 4 + 1] = 255 * random();
          a[i * 4 + 2] = 255 * water;
          a[i * 4 + 3] = 255;
        }
        c.putImageData(img, 0, 0);
      },
      true,
    );
    nt.colorSpace = T.NoColorSpace;
    nt.anisotropy = 1;
    const us = (v) => ({ value: v });
    const world = {
      noiseMap: us(nt),
      sun: us(new V(0.52, 0.1, 0.85).normalize()),
      clock: us(0),
      dusk: us(0.98),
      day: us(1),
      cover: us(0.35),
      wind: us(0),
      cloudLevel: us(1810),
      eclipse: us(0),
      solar: us(0),
      zone: us(new V(0, 0, 0)),
      biome: us(0),
      haze: us(1),
      storm: us(0),
      eco: us(0),
    };
    const common = `
    uniform sampler2D noiseMap,paint;
    uniform vec3 sun,zone;
    uniform float day,dusk,cover,clock,wind,eclipse,solar,biome,haze,storm,cloudLevel,eco;
    varying vec3 P,N;
    varying vec2 tex;
    vec3 amber(){return mix(vec3(1.,.98,.9),vec3(1.,.58,.28),dusk);}
    vec3 horizon(vec3 d){
      float a=pow(max(0.,dot(d,sun)),3.);
      vec3 c=mix(vec3(.71,.85,.92),mix(vec3(.67,.69,.81),vec3(1.,.74,.5),a),dusk);
      c=mix(c,vec3(.55,.64,.72),storm*.87);
      return mix(mix(vec3(.07,.125,.215),c,day),vec3(.095,.173,.281),eclipse);
    }
  `;
    function shader(fragment, extras = {}) {
      return new T.ShaderMaterial({
        uniforms: { ...world, ...extras },
        toneMapped: false,
        vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec3 P,N;
        varying vec2 tex;
        void main(){
          P=(modelMatrix*vec4(position,1.)).xyz;
          N=normal; tex=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          #include <logdepthbuf_vertex>
        }`,
        fragmentShader: `#include <common>
        #include <logdepthbuf_pars_fragment>
        ${common}
        void main(){
          #include <logdepthbuf_fragment>
          vec3 d=normalize(P-cameraPosition);
          vec3 col=vec3(0.);
          ${fragment}
          gl_FragColor=vec4(clamp(col,0.,1.),1.);
        }`,
      });
    }
    const skyMat = shader(`
    float mu=max(dot(d,sun),0.);
    float alt=smoothstep(0.,13500.,cameraPosition.y);
    vec3 zenith=mix(vec3(.014,.035,.09),mix(vec3(.095,.38,.68),vec3(.11,.21,.41),dusk),day);
    zenith=mix(zenith,vec3(.22,.32,.40),storm*.6*day);
    zenith=mix(zenith,vec3(.014,.022,.080),eclipse);
    col=mix(horizon(d),zenith*(1.-alt*.75),1.-exp(-max(0.,d.y)*(3.3+4.*alt)));
    col+=amber()*day*(1.-eclipse)*(.25*pow(mu,9.)+.53*pow(mu,110.));
    vec2 stars=d.xz/(.15+abs(d.y))*850.;
    float st=fract(52.982*fract(dot(floor(stars),vec2(.06711056,.00583715))));
    col+=max(1.-day,eclipse)*smoothstep(.03,.31,d.y)*step(.997,st)*max(0.,1.-2.*length(fract(stars)-.5));
    float r=mix(.023,.049,solar);
    float dist=length(d-sun)/r;
    vec3 moon=normalize(sun+vec3(2.15*r*(1.-eclipse),0.,0.));
    float lunar=smoothstep(.94,1.01,length(d-moon)/r);
    col+=mix(vec3(1.,.75,.40),vec3(1.,.95,.86),solar)*exp(-abs(dist-1.)*3.)*.56;
    col=mix(col,vec3(1.38,1.28,1.09),1.-smoothstep(.93,1.04,dist));
    col=mix(col,vec3(.022,.027,.049),solar*(1.-lunar)*smoothstep(0.,.07,eclipse));
    col+=solar*eclipse*vec3(.7,.88,1.)*exp(-abs(dist-1.)*23.);
    // Perspective projection of cloud sheets from above and below.
    for(int i=0;i<2;i++){
      float k=float(i);
      if(i==0&&eco>.5)continue;
      float y=mix(6650.,cloudLevel,k)-cameraPosition.y;
      float t=y/(abs(d.y)+.001)*sign(d.y);
      if(t>0. && t<70000.){
        vec2 q=(cameraPosition.xz+t*d.xz-clock*vec2(wind+4.,-2.))/(16000.-6000.*k);
        q.y*=mix(2.7,1.,k);
        float a=texture2D(noiseMap,q).r;
        float detail=texture2D(noiseMap,q*3.87).r;
        float f=.80*a+.20*detail;
        float den=smoothstep(.71-cover*.59,.89-cover*.59,f)*(1.-smoothstep(15500.,70000.,t));
        float high=step(y,0.);
        vec3 shadow=mix(vec3(.49,.54,.65),vec3(.79,.85,.93),high);
        vec3 lit=mix(vec3(.99),vec3(1.,.72,.52),dusk);
        vec3 puff=mix(lit,shadow,smoothstep(.02,.20,f-.71+cover*.59));
        puff+=.17*mu*amber()+.09*(detail-.5);
        puff*=mix(.18,1.,day)*(1.-.81*eclipse)*(1.-.43*storm);
        col=mix(col,puff,den*mix(.29,.59,k)*(1.-solar*.88*pow(mu,22.)));
      }
    }
  `);
    // Background is rendered first without a depth test. Pin projected Z to
    // the middle of the clip range so near-plane changes cannot clip sky faces.
    skyMat.vertexShader = skyMat.vertexShader.replace(
      "#include <logdepthbuf_vertex>",
      "#include <logdepthbuf_vertex>\n gl_Position.z=0.0;",
    );
    skyMat.side = T.BackSide;
    skyMat.depthWrite = false;
    skyMat.depthTest = false;
    function sky(g) {
      const s = mesh(g, new T.SphereGeometry(1, 32, 20), skyMat);
      s.frustumCulled = false;
      s.renderOrder = -100;
      return s;
    }
    const hangarSky = sky(hangarScene),
      flightSky = sky(scene);
    // Analytic studio reflection cards for PBR finishes. Fresnel and roughness are
    // evaluated by Three's built-in PMREM and the aircraft materials.
    let studio = canvas(512, 256, (c, w, h) => {
      let gr = c.createLinearGradient(0, 0, 0, 256);
      for (let [p, v] of [
        [0, "#9cbbdc"],
        [0.38, "#e8efff"],
        [0.49, "#ffffff"],
        [0.5, "#3f4852"],
        [1, "#92969c"],
      ])
        gr.addColorStop(p, v);
      c.fillStyle = gr;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        c.fillStyle = "#253750";
        c.fillRect(i * 64 + 6, 34, 58, 77);
        c.fillStyle = "#fff";
        c.fillRect(i * 64 + 9, 51, 52, 11);
      }
    });
    studio.mapping = T.EquirectangularReflectionMapping;
    hangarScene.environment = studio;
    const ambient = new T.HemisphereLight(0xc5d9ff, 0x91867e, 1.35),
      key = new T.DirectionalLight(0xffddae, 2.15);
    scene.add(ambient, key);
    // VE-01 service bay
    function buildBay(g) {
      g.fog = new T.FogExp2(0xbdc5d6, 0.0036);
      g.add(new T.HemisphereLight(0xb9daff, 0x737488, 1.02));
      for (const [col, power, x, y, z] of [
        [0xffc485, 3.05, 6, 3, 10],
        [0xd1e8ff, 1.42, -2, 5, -4],
        [0x94bdff, 0.57, 9, 2, -3],
      ]) {
        let lamp = new T.DirectionalLight(col, power);
        lamp.position.set(x, y, z);
        g.add(lamp);
      }
      const wall = 0x233346,
        dark = 0x121c29,
        iron = 0x344960,
        rail = 0xc06425;
      const box = batch(g),
        glow = batch(g, cube, basic()),
        pipes = batch(g, rod);
      let mark = canvas(2048, 2048, (c, w) => {
        c.fillStyle = "#000";
        c.fillRect(0, 0, w, w);
        c.translate(w / 2, w / 2);
        c.scale(32, 32);
        c.strokeStyle = "#1a1a1a";
        c.lineWidth = 0.04;
        for (let a = -30; a < 32; a += 4) {
          c.beginPath();
          c.moveTo(a, -32);
          c.lineTo(a, 32);
          c.moveTo(-32, a);
          c.lineTo(32, a);
          c.stroke();
        }
        for (let k of [-1, 1]) {
          c.fillStyle = "#b00000";
          c.fillRect(9.15 * k, -25, 0.1, 53);
          c.fillRect(9.45 * k, -25, 0.1, 53);
          c.fillRect(-0.18, -27, 0.36, 15.6);
          c.fillRect(-0.18, 8, 0.36, 21);
          c.fillStyle = "#00b000";
          for (let j = -26; j < 28; j += 1.7) c.fillRect(11 * k, j, 0.12, 0.88);
          c.fillRect(-9.15, 9 * k, 18.3, 0.11);
          for (let j = -24; j < 26; j += 4) c.fillRect(9.45 * k, j, 1.05 * k, 0.09);
          c.save();
          c.translate(14 * k, 0);
          c.rotate(PI / 2);
          for (let i = -9; i < 9; i += 0.56) {
            c.beginPath();
            c.moveTo(i, 0);
            c.lineTo(i + 0.24, 0);
            c.lineTo(i + 0.84, 1.2);
            c.lineTo(i + 0.6, 1.2);
            c.fill();
          }
          c.restore();
        }
        c.strokeStyle = "#008800";
        c.lineWidth = 0.073;
        c.beginPath();
        c.arc(0, 0, 8.35, 0, 2 * PI);
        c.stroke();
        c.lineWidth = 0.17;
        for (let i = 0; i < 24; i++) {
          c.beginPath();
          c.arc(0, 0, 8.1, (i * PI) / 12, (i * PI) / 12 + 0.136);
          c.stroke();
        }
        c.scale(-1, -1);
        c.font = "bold 1.1px Arial";
        c.textAlign = "center";
        c.fillText("B A Y    0 1", 0, 10.5);
      });
      mark.colorSpace = T.NoColorSpace;
      let floorMat = shader(
        `
      vec2 p=P.xz;
      vec3 n=texture2D(noiseMap,p/8.).rgb;
      float scratch=texture2D(noiseMap,p*vec2(.4,1.6)).b;
      vec2 lines=texture2D(paint,tex).rg;
      float q=p.x-.75*p.y;
      float beam=(1.-smoothstep(2.,4.7,q))*smoothstep(-29.,-25.,q)*smoothstep(-11.,4.,p.y);
      float occlusion=1.-.48*smoothstep(14.,25.,abs(p.x));
      col=mix(vec3(.133,.192,.251),vec3(.32,.38,.45),.55*n.r+.25*n.b);
      col*=occlusion*(.83+.23*n.g+.16*scratch);
      if(lines.r>.2)col=mix(col,vec3(.91,.54,.16),lines.r*.86);
      else col*=1.-lines.r*2.3;
      col=mix(col,vec3(.66,.75,.77),lines.g*.78);
      vec3 ref=reflect(d,normalize(vec3(.032*(n.b-.5),1.,.04*(scratch-.5))));
      float facing=pow(1.-abs(d.y),4.);
      vec2 hit=p+ref.xz*(27.-p.y)/max(.0001,ref.z);
      float windows=smoothstep(-19.,-3.,hit.x)*(1.-smoothstep(14.,23.,hit.x))*smoothstep(.01,.25,ref.z);
      windows*=1.-smoothstep(9.,21.,(27.-p.y)*ref.y/max(.001,ref.z));
      float rays=pow(max(0.,dot(ref,sun)),85.);
      col+=vec3(1.,.67,.37)*(.16*beam+.45*rays*windows)*(.71+.36*n.b);
      col+=vec3(.68,.76,.93)*facing*(windows*.59+.13);
      float orient=step(.09,abs(ref.x));
      float hitZ=p.y+ref.z*(sign(ref.x)*24.-p.x)/max(abs(ref.x),.001)*sign(ref.x);
      col+=vec3(.61,.79,1.)*facing*pow(max(cos(hitZ*1.0472),0.),18.)*.43*orient*(1.-windows);
      vec2 tool=vec2(abs(p.x)-15.8,min(abs(p.y+8.),min(abs(p.y-7.),abs(p.y-17.))));
      col*=.24+.76*smoothstep(0.,1.52,length(tool*vec2(1.,.7)));
      col+=vec3(.044,.046,.055)*(1.-smoothstep(2.,7.,abs(p.x)));
    `,
        { paint: us(mark) },
      );
      plane(g, 64, 64, floorMat, 0, 0, 0);
      plane(g, 600, 600, new T.MeshLambertMaterial({ color: 0x898789 }), 0, -0.025, 0);
      box(dark, 0, 12.65, 0, 50, 0.65, 57);
      box(wall, 0, 6, -28, 49, 12, 0.45);
      for (let x = -23; x <= 23; x += 1.2) box(iron, x, 12, 0, 0.095, 0.18, 56);
      function sign(txt, x, y, z, turn, w, h) {
        const map = canvas(1024, 256, (c, W, H) => {
          c.fillStyle = "#f5a04c";
          c.fillRect(0, 26, 15, 204);
          c.fillStyle = "#f8f3df";
          c.font = "900 184px Arial";
          c.fillText(txt, 56, 179, W - 64);
          c.fillStyle = "#b3cad6";
          c.font = "bold 38px monospace";
          c.fillText("MERIDIAN   /   RESEARCH   FIELD", 65, 230);
        });
        let face = plane(g, w, h, basic({ map, transparent: true, depthWrite: false }), x, y, z, 0);
        face.rotation.y = turn;
      }
      sign("VECTOR", -22.94, 5.95, -6, PI / 2, 10, 2.8);
      sign("VECTOR", 0, 6, -27.5, 0, 11, 3);
      for (let side of [-1, 1]) {
        box(wall, side * 24.3, 6, 0, 0.6, 12.5, 56);
        box(iron, side * 24, 1.35, 0, 0.5, 2.7, 55.9);
        for (let y of [2.65, 2.88, 3.1, 7.8, 10.82]) {
          box(y === 3.1 ? rail : dark, side * 23.5, y, 0, 0.42, 0.14, 56);
        }
        for (let z = -27; z <= 27; z += 6) {
          box(dark, side * 23.6, 6, z, 0.81, 12, 0.52);
          box(iron, side * 23.12, 6, z, 0.15, 12, 0.64);
          box(rail, side * 23.08, 1, z, 0.24, 2, 0.71);
          box(iron, side * 21.6, 9.43, z, 0.28, 5.5, 0.39, 0, 0, side * 0.69);
          for (let t = 0; t < 4; t++) box(iron, side * 23.86, 5.5, z + t * 1.5, 0.16, 8, 0.07);
          if (z < 27) {
            for (let u = 0; u < 5; u++)
              for (let v = 0; v < 2; v++) {
                glow(
                  side > 0 ? 0xafc5d5 : 0x517395,
                  side * 23.69,
                  8.69 + v * 1.3,
                  z + 0.88 + 1.06 * u,
                  0.06,
                  1.16,
                  0.98,
                );
              }
            glow(0xffebb6, side * 22.98, 3.9, z, 0.065, 1.34, 0.135);
          }
        }
        // Door pockets, corrugation and warning lamps
        box(wall, side * 20.65, 5.45, 27, 7, 10.9, 0.65);
        for (let i = 0; i < 15; i++) box(iron, side * (17.4 + i * 0.47), 5.42, 26.6, 0.065, 10.7, 0.12);
        box(iron, side * 17, 5.45, 26.55, 0.5, 10.9, 0.8);
        box(rail, side * 16.7, 2, 26.55, 0.22, 4, 0.67);
        glow(0xff7634, side * 16.6, 5, 26.55, 0.2, 0.38, 0.26);
        sprite(g, side * 16.56, 5, 26.2, 2, 0xff7722, 0.75);
        for (let i = 0; i < 7; i++)
          box(dark, side * 16.59, 0.25 + i * 0.55, 26.2, 0.28, 0.21, 0.07, 0, 0, -0.47);
        for (let i = 0; i < 5; i++) {
          let z = -22 + i * 9;
          box(dark, side * 20.75, 1.14, z, 3.5, 2.28, 5.6);
          box(iron, side * 20.7, 2.38, z, 3.8, 0.16, 5.8);
          for (let j = 0; j < 8; j++)
            glow(j === 2 ? 0x68cdef : 0x203143, side * 18.98, 1.55, z - 2.3 + 0.63 * j, 0.08, 0.36, 0.5);
          for (let j = 0; j < 4; j++) box(wall, side * 18.98, 0.72, z - 2.1 + 1.3 * j, 0.12, 1.22, 1.23);
        }
        for (let z of [-8, 7, 17]) {
          let x = side * 15.8;
          for (let a of [-1, 1])
            for (let b of [-1, 1])
              pipes(dark, x + 0.57 * a, 0.21, z + b * 0.84, 0.18, 0.23, 0.18, 0, 0, PI / 2);
          box(rail, x, 0.81, z, 1.48, 1.04, 2.36);
          box(dark, x, 1.39, z, 1.52, 0.12, 2.4);
          for (let i = 0; i < 7; i++)
            box(dark, x - 0.75 * side, 0.82, z - 0.81 + 0.17 * i, 0.029, 0.67, 0.092);
          glow(0x87f7ff, x - 0.76 * side, 1.08, z + 0.74, 0.032, 0.08, 0.52);
        }
      }
      for (let z = -27; z <= 27; z += 6) {
        for (let y of [10.8, 12.12]) box(iron, 0, y, z, 48, 0.19, 0.47);
        for (let i = 0; i < 40; i++)
          box(iron, -23.4 + i * 1.2, 11.48, z, 0.13, 1.8, 0.15, 0, 0, i % 2 ? 0.769 : -0.769);
        for (let x of [-18, -9, 0, 9, 18]) {
          box(dark, x, 10.47, z, 4, 0.25, 0.7);
          glow(0xd8f6ff, x, 10.3, z, 3.83, 0.1, 0.45);
          if (z >= 3 && abs(x) < 15) sprite(g, x, 10.2, z, 5, 0x9bdcff, 0.22);
        }
      }
      box(wall, 0, 11.57, 27, 48, 2, 0.86);
      box(rail, 0, 10.31, 25.8, 46, 0.65, 0.75);
      box(dark, 0, 9.91, 25.8, 46, 0.16, 0.8);
      glow(0xffe7ab, 0, 9.78, 25.8, 33, 0.12, 0.28);
      box(iron, 0, 11.83, 26, 48, 0.18, 0.2);
      for (let x = -24; x < 25; x += 1.5) box(iron, x, 11.15, 26, 0.07, 1.45, 0.07);
      for (let i = 0; i < 48; i++) {
        let x = -260 + random() * 520,
          z = 260 + random() * 160,
          h = 3 + random() * 8;
        box(0x3a3642, x, h / 2, z, 10 + random() * 18, h, 18);
      }
      for (let z of [45, 52, 72, 74]) box(0xc29e61, 0, 0.003, z, 450, 0.04, 0.33);
      for (let x = -80; x <= 80; x += 7) glow(0xffda97, x, 0.19, 76, 0.33, 0.27, 0.32);
      // Control tower and radome silhouette beyond the apron
      pipes(0x778799, 73, 15, 246, 3.9, 30, 3.9);
      pipes(dark, 73, 28.8, 246, 7.55, 5.8, 7.55);
      pipes(0x879bab, 73, 32, 246, 8.8, 0.87, 8.8);
      pipes(0x6d7b82, 73, 26, 246, 8.42, 0.93, 8.42);
      pipes(dark, 73, 36, 121, 0.26, 9, 0.26);
      glow(0xff5142, 51, 40.7, 246, 0.55, 0.67, 0.55);
      for (let i = 0; i < 3; i++) {
        let pos = [],
          idx = [];
        for (let j = 0; j < 201; j++) {
          let x = (j - 100) * 34;
          let y =
            (10 + noise(j * 0.065, i * 3.2) * 100 + noise(j * 0.21, i) * 32 + random() * 11) *
            (0.6 + i * 0.49) *
            (0.42 + 0.58 * ramp(0, 600, abs(x - (900 + i * 520) * 0.55)));
          pos.push(x, 0, 900 + i * 520, x, y, 900 + i * 520);
          if (j) {
            let n = 2 * j;
            idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
          }
        }
        let geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        mesh(g, geo, basic({ color: [0x9a898d, 0xc6a49b, 0xe6bfaa][i], fog: false, side: T.DoubleSide }));
      }
      box.finish();
      glow.finish();
      pipes.finish();
      sprite(g, 14.2, 4.7, 25, 25, 0xffb369, 0.24);
      // Local dust in the backlighting, sparse enough to leave inspection clear.
      let pts = new T.BufferGeometry(),
        data = [];
      for (let i = 0; i < 540; i++) data.push(random() * 34 - 17, random() * 10, random() * 25 - 2);
      pts.setAttribute("position", new T.Float32BufferAttribute(data, 3));
      let dust = new T.Points(
        pts,
        new T.PointsMaterial({
          color: 0xffe6ba,
          size: 0.026,
          opacity: 0.52,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      g.add(dust);
      return dust;
    }
    const dust = buildBay(hangarScene);
    function shadow(hangar) {
      let t = canvas(512, 512, (c, w, h) => {
        c.translate(256, 256);
        c.scale(21, 21);
        function lobe(x, y, a, b, alpha) {
          c.save();
          c.translate(x, y);
          c.scale(a, b);
          let k = c.createRadialGradient(0, 0, 0, 0, 0, 1);
          k.addColorStop(0, "rgba(5,12,21," + alpha + ")");
          k.addColorStop(1, "rgba(5,12,21,0)");
          c.fillStyle = k;
          c.fillRect(-1, -1, 2, 2);
          c.restore();
        }
        lobe(0, 0, 7, 10, 0.6);
        lobe(0, 0.1, 2.75, 9.9, 0.96);
        lobe(0, 1.2, 9, 3.5, 0.75);
        lobe(0, 5.8, 4.5, 1.86, 0.68);
        for (let [x, z] of [
          [1.62, 1.16],
          [-1.62, 1.16],
          [0, -4.05],
        ]) {
          lobe(x, z, 1.4, 1.2, 0.75);
          lobe(x, z, 0.41, 0.53, 0.95);
        }
      });
      return plane(
        hangar ? hangarScene : scene,
        512 / 21,
        512 / 21,
        basic({ map: t, transparent: true, depthWrite: false }),
        0,
        0.014,
        0,
      );
    }
    shadow(true);
    const jetShadow = shadow(false);
    const groundMat = shader(`
    float dist=distance(cameraPosition,P);
    vec2 p=P.xz;
    vec3 n=normalize(N);
    vec3 coarse=texture2D(noiseMap,p/6200.).rgb;
    vec3 small=texture2D(noiseMap,p/640.).rgb;
    vec3 grit=texture2D(noiseMap,p/49.).rgb;
    float v=clamp(.64*coarse.r+.29*small.r+.07*grit.r,0.,1.);
    float b=clamp(.27+.8*v+.15*grit.g+.18*small.b,0.,1.);
    float incidence=max(0.,dot(sun,n));
    float snow=smoothstep(1050.,1440.,P.y+coarse.r*270.+115.*small.r);
    float rock=smoothstep(.03,.23,1.-n.y+small.r*.07);
    if(biome<1.5){
      col=mix(vec3(.083,.206,.174),vec3(.60,.63,.33),smoothstep(.32,.68,v));
      col=mix(col,mix(vec3(.23,.25,.275),vec3(.59,.54,.47),small.r),rock);
      col=mix(col,vec3(.93,.98,1.),snow*(1.-.64*rock));
    }else if(biome<2.5){
      float strata=sin(P.y*.23+v*4.);
      col=mix(vec3(.61,.305,.177),vec3(1.,.84,.58),v+.04*strata);
      col=mix(col,vec3(.53,.21,.10),rock*.64);
    }else{
      col=mix(vec3(.62,.76,.875),vec3(1.),v);
      col=mix(col,vec3(.235,.32,.41),rock*.8);
    }
    vec2 street=abs(mod(p-vec2(710.,-3780.),vec2(58.,74.))-vec2(29.,37.));
    float town=(1.-smoothstep(705.,814.,abs(p.x-1435.)))*(1.-smoothstep(854.,1000.,abs(p.y+4668.)));
    vec3 blocks=mix(vec3(.24,.265,.274),vec3(.49,.48,.43),smoothstep(3.,7.,min(street.x,street.y)));
    col=mix(col,blocks,town*.93);
    float road=(1.-smoothstep(7.,10.,abs(p.x-456.-max(0.,-p.y-3190.)*.47)))*(1.-smoothstep(1250.,1440.,p.y));
    col=mix(col,vec3(.315,.314,.30),road*smoothstep(-6390.,-4850.,p.y));
    float skyLight=.4+.18*n.y;
    float sunlight=incidence+.155;
    col*=b*(skyLight*vec3(.73,.83,1.)+sunlight*amber()*.82);
    float beach=tex.x+(grit.b-.5)*15.+(small.r-.5)*39.;
    if(biome<.5)col=mix(vec3(.75,.655,.502)*(.8+.37*grit.r),col,smoothstep(27.,82.,beach));
    if(beach<0.){
      vec2 uv=p*vec2(.003,.015);
      float waves=texture2D(noiseMap,uv+vec2(.011,.016)*clock).b;
      float a=texture2D(noiseMap,uv*2.3-vec2(.012,.021)*clock).r;
      vec3 up=normalize(vec3(.16*(waves-.5),1.,.13*(a-.5)));
      vec3 reflected=reflect(d,up);
      float shine=pow(max(0.,dot(reflected,sun)),264.);
      float fresnel=pow(1.-max(0.,-d.y),3.);
      col=mix(vec3(.013,.16,.245),vec3(.09,.524,.52),v*.82);
      col=mix(col,horizon(d),fresnel*.72);
      col+=shine*amber()*(.64+waves*.68);
      col+=.039*(a+waves-1.);
      col=mix(vec3(.22,.63,.61),col,smoothstep(0.,148.,-beach));
      float surf=(1.-smoothstep(0.,18.,-beach))*(.5+.46*waves);
      col=mix(col,vec3(.7,.85,.88),surf);
      if(biome>2.5)col=mix(col,vec3(.81,.94,.99),smoothstep(.52,.55,coarse.r));
    }
    vec2 shade=(p-vec2(wind+4.,-2.)*clock)/10000.;
    float cl=texture2D(noiseMap,shade).r;
    float shadow=smoothstep(.71-cover*.59,.91-cover*.59,cl);
    float penumbra=length(p-zone.xz);
    float total=solar*(1.-smoothstep(1100.,3400.,penumbra));
    col*=1.-shadow*.23;
    col*=mix(vec3(.16,.205,.32),vec3(1.),day)*(1.-storm*.38);
    col*=mix(vec3(1.),vec3(.10,.16,.29),total);
    float air=exp(-dist*.000062*haze);
    col=mix(horizon(d),col,air);
    if(cover>.05&&cameraPosition.y>cloudLevel && d.y<0.){
      float t=(cloudLevel-cameraPosition.y)/d.y;
      vec2 q=(cameraPosition.xz+t*d.xz-clock*vec2(wind+4.,-2.))/10000.;
      float e=.80*texture2D(noiseMap,q).r+.20*texture2D(noiseMap,q*3.87).r;
      float a=smoothstep(.71-cover*.59,.89-cover*.59,e)*smoothstep(0.,260.,dist-t);
      vec3 puff=mix(vec3(.94,.98,1.),vec3(.69,.79,.89),smoothstep(.02,.2,e-.71+cover*.59));
      col=mix(col,puff*(1.-.67*eclipse)*(.12+.87*day)*(1.-.38*storm),a*.62);
    }
  `);
    // A moving grid with a uniform central section. Grid spacing increases
    // geometrically towards the horizon, where haze suppresses distant detail.
    let terrain = null,
      previousRegion = "",
      gx = 1e8,
      gz = 1e8,
      ecoGrid = false;
    function refreshTerrain(x, z, region, eco) {
      x = 192 * Math.round(x / 192);
      z = 192 * Math.round(z / 192);
      if (x === gx && z === gz && region === previousRegion && eco === ecoGrid) return;
      gx = x;
      gz = z;
      previousRegion = region;
      ecoGrid = eco;
      const mid = eco ? 58 : 96,
        n = 2 * mid + 1,
        step = eco ? 64 : 32;
      if (!terrain || terrain.geometry.attributes.position.count !== n * n) {
        if (terrain) {
          scene.remove(terrain);
          terrain.geometry.dispose();
        }
        const g = new T.PlaneGeometry(1, 1, n - 1, n - 1);
        terrain = mesh(scene, g, groundMat);
        terrain.frustumCulled = false;
      }
      const g = terrain.geometry,
        a = g.attributes.position,
        uv = g.attributes.uv;
      let ds = [];
      for (let i = -mid; i <= mid; i++) {
        const j = abs(i),
          r = max(0, j - (eco ? 30 : 54));
        ds.push(Math.sign(i) * (j * step + Math.pow(r / (eco ? 28 : 42), 3.6) * 62500));
      }
      for (let j = 0, k = 0; j < n; j++)
        for (let i = 0; i < n; i++, k++) {
          const px = x + ds[i],
            pz = z + ds[j],
            shore = shoreDistance(px, pz, region),
            h = bed(px, pz, region, shore);
          a.setXYZ(k, px, max(0, h) - 0.29, pz);
          uv.setX(k, shore);
        }
      a.needsUpdate = true;
      uv.needsUpdate = true;
      g.computeVertexNormals();
    }
    // Runway paint and the tire-worn apron. A pair of texture atlases keeps
    // markings legible without layering coplanar geometry.
    function paving(number) {
      const t = canvas(384, 4096, (c, w, h) => {
        c.fillStyle = "#505761";
        c.fillRect(0, 0, w, h);
        for (let j = 0; j < h; j += 20) {
          c.fillStyle = random() > 0.5 ? "#454a54" : "#414755";
          c.fillRect(0, j, w, 1);
          c.fillStyle = "rgba(255,255,255," + random() * 0.04 + ")";
          c.fillRect(0, j, w, 20);
        }
        for (let x = 0; x <= w; x += 48) {
          c.fillStyle = "#404650";
          c.fillRect(x, 0, 1, h);
        }
        for (let i = 0; i < 125000; i++) {
          c.fillStyle = random() > 0.5 ? "#ffffff14" : "#00000024";
          c.fillRect(floor(random() * w), floor(random() * h), 1, 1 + random() * 2);
        }
        c.fillStyle = "#ecf1f2";
        c.fillRect(10, 0, 4, h);
        c.fillRect(w - 14, 0, 4, h);
        for (let j = 0; j < 24; j++) c.fillRect(188, j * 160, 8, 77);
        c.fillRect(10, h - 12, w - 20, 6);
        c.font = "bold 100px Arial";
        c.textAlign = "center";
        c.fillText(number, 192, h - 159);
        for (let a of [-1, 1]) {
          for (let i = 0; i < 7; i++) c.fillRect(183 + a * (12 + i * 21), h - 127, 13 * a, 96);
          c.fillRect(192 + a * 80, h - 925, 43 * a, 141);
          for (let j of [412, 1244, 1676, 2108]) {
            for (let i = 0; i < (j === 412 ? 3 : j === 1244 ? 2 : 1); i++)
              c.fillRect(192 + a * (80 + i * 18), h - j, 11 * a, 65);
          }
        }
        for (let i = 0; i < 1100; i++) {
          c.fillStyle = "rgba(9,11,18," + 0.054 * random() + ")";
          c.fillRect(
            192 + (random() > 0.5 ? 1 : -1) * (7 + random() * 43),
            h - 350 - random() * 1010,
            1 + random() * 2,
            40 + random() * 370,
          );
        }
      });
      return new T.MeshLambertMaterial({ map: t });
    }
    const airport = group(scene);
    plane(airport, 70, 1600, paving("36"), 0, 0, -800);
    const south = plane(airport, 70, 1600, paving("18"), 0, 0, -2400);
    south.rotation.z = PI;
    const staticMat = new T.MeshLambertMaterial();
    const geo = batch(airport, cube, staticMat),
      beacon = batch(airport, cube, basic()),
      pipe = batch(airport, rod, staticMat);
    const asphalt = 0x646972,
      line = 0xdaaf5a,
      concrete = 0x9298a0,
      glass = 0x29465b,
      navy = 0x24384a,
      red = 0xf06033;
    geo(asphalt, 0, -0.135, -1600, 81, 0.16, 3200);
    geo(asphalt, 134, -0.075, -1600, 32, 0.12, 3070);
    geo(line, 134, 0.014, -1600, 0.36, 0.045, 3070);
    geo(concrete, 284, -0.126, -950, 272, 0.12, 1720);
    for (let z of [-85, -600, -1370, -2100, -3110]) {
      geo(asphalt, 85, -0.051, z, 95, 0.096, 31);
      geo(line, 85, 0.028, z, 96, 0.047, 0.43);
      for (let i = 0; i < 8; i++)
        for (let k of [-1, 1]) beacon(0x50a9ff, 44 + i * 11, 0.16, z + k * 14, 0.5, 0.24, 0.5);
    }
    for (let j = 0; j <= 100; j++) {
      let z = -32 * j;
      for (let k of [-1, 1]) {
        geo(navy, k * 36, 0.17, z, 0.45, 0.33, 0.57);
        beacon(j < 83 ? 0xfff6cc : 0xff9f3a, k * 36, 0.39, z, 0.82, 0.32, 0.8);
        if (j % 5 === 0) geo(red, k * 43, 0.62, z, 0.25, 1.22, 1.3);
      }
      if (j % 2 === 0) beacon(0xfff9d7, 0, 0.018, z, 0.43, 0.036, 0.6);
    }
    for (let i = 1; i <= 18; i++) {
      for (let k of [-1, 0, 1]) beacon(0xfff6da, k * 2.6, 0.34, 24 * i, 1.7, 0.5, 0.84);
    }
    for (let i = -12; i <= 12; i++) {
      beacon(0x62ff91, i * 2.87, 0.24, 0.45, 1.55, 0.46, 0.7);
      beacon(0xff5540, i * 2.87, 0.24, -3200.45, 1.55, 0.46, 0.7);
    }
    for (let i = 0; i < 6; i++) {
      let z = -170 - 149 * i;
      geo(0xa2a6a6, 325, 12, z, 96, 24, 111);
      for (let a of [-1, 1]) geo(0xc3c8ca, 325, 26.81, z + a * 28, 103, 2.5, 58, a * 0.091);
      geo(i % 3 === 2 ? navy : 0x687984, 276.91, 10.4, z, 1, 20, 93);
      geo(red, 276, 21.36, z, 2, 1.72, 102);
      for (let j = -4; j <= 4; j++) {
        geo(glass, 275.32, 14, z + j * 10, 0.49, 3, 9.2);
        beacon(0xffe39c, 274.96, 18.63, z + j * 10, 0.39, 0.42, 4);
      }
      geo(line, 219, 0.01, z, 115, 0.06, 0.48);
    }
    // The observation deck and a stepped terminal with glazed curtain wall.
    let tx = 203,
      tz = -340;
    pipe(concrete, tx, 28, tz, 5.5, 56, 5.5);
    pipe(navy, tx, 54, tz, 11, 3, 11);
    pipe(glass, tx, 60, tz, 10, 10, 10);
    pipe(concrete, tx, 66, tz, 12, 2, 12);
    pipe(navy, tx, 73, tz, 0.55, 15, 0.55);
    beacon(red, tx, 81, tz, 1.3, 1.2, 1.3);
    for (let i = 0; i < 12; i++) {
      let a = (i * PI) / 6;
      pipe(0xb2bac1, tx + 9.91 * cos(a), 60, tz + 9.91 * sin(a), 0.34, 10, 0.34);
      beacon(0xffdea3, tx + 10.07 * cos(a), 59, tz + 10.07 * sin(a), 0.43, 0.54, 0.5);
    }
    for (let i = 0; i < 6; i++) {
      let z = -1170 - 95 * i;
      geo(glass, 294, 10, z, 112, 20, 94);
      geo(0xd0d5de, 294, 20, z, 128, 3, 94);
      geo(navy, 294, 9, z, 114, 2, 94);
      geo(concrete, 211, 6, z, 72, 6, 9);
      for (let j = 0; j < 14; j++) {
        geo(concrete, 237, 9.5, z - 43 + j * 6.5, 1, 19, 1);
        beacon(0xffd79c, 237.76, 13, z - 40 + j * 6.5, 0.7, 1.75, 4.7);
      }
    }
    for (let i = 0; i < 36; i++) {
      let z = -120 - 84 * i;
      pipe(navy, -83, 4, z, 0.23, 8, 0.23);
      for (let j = 0; j < 4; j++) geo(j % 2 ? 0xffffff : red, -83, 4 + j * 1.15, z, 0.72, 1.2, 0.72);
      beacon(red, -83, 8.8, z, 0.71, 0.58, 0.73);
    }
    geo.finish();
    beacon.finish();
    pipe.finish();
    // Meridian's northern township. Local terrain samples anchor the buildings,
    // and the ground shader adds street grids and the access road.
    const township = group(scene);
    const buildings = batch(township, cube, staticMat),
      streetlights = batch(township, cube, basic());
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 25; j++) {
        let x = 710 + i * 58,
          z = -3780 - j * 74;
        let l = 1 - ramp(0, 830, Math.hypot(1490 - x, -4650 - z));
        if (random() > 0.52 + l * 0.41) continue;
        let h = 10 + random() * 21 + random() * l * l * 147,
          r = 21 + random() * 15,
          s = 25 + random() * 19;
        let y = height(x, z, "mountain");
        let color = [0x637787, 0x9ba5ae, 0x546578, 0x9c9187, 0x6d757f][floor(random() * 5)];
        buildings(color, x, y + (h - 15) / 2, z, r, h + 15, s);
        buildings(navy, x, y + h, z, r * 0.82, 3.5, s * 0.89);
        if (h > 46) buildings(glass, x, y + 0.75 * h, z, r * 1.02, h * 0.32, s * 1.02);
        streetlights(0xffda91, x + 24, y + 6, z + 31, 1.8, 1.8, 1.8);
        if (h > 90) streetlights(red, x, y + h + 2, z, 2.7, 2.7, 2.7);
      }
    buildings.finish();
    streetlights.finish();
    const grove = batch(scene, new T.ConeGeometry(1, 1, 5), staticMat);
    for (let j = 0; j < 108; j++) {
      let x = -(115 + random() * 510),
        z = 470 - random() * 4400;
      if (j % 3 === 1) x = 500 + random() * 310;
      if (j % 6 === 0) {
        x = 470 + random() * 1450;
        z = -5600 - random() * 7600;
      }
      for (let i = 0; i < 24; i++) {
        let a = x + random() * 130 - 65,
          b = z + random() * 210 - 105;
        if (abs(a) < 105 || (a > 0 && a < 449) || bed(a, b, "coast") < 0) continue;
        let h = random() * 14 + 7,
          y = height(a, b, "coast");
        grove(
          [0x15342f, 0x24483b, 0x305049, 0x485a38][i % 4],
          a,
          y + h * 0.43 - 3,
          b,
          h * 0.32,
          h + 7,
          h * 0.32,
        );
      }
    }
    const forest = grove.finish();
    // Translucent cumulus billboards complement the two projected cloud decks.
    // All banks share one instanced draw, advected with the wind in world space.
    const puffTexture = canvas(512, 256, (c) => {
      for (let i = 0; i < 210; i++) {
        let a = random() * 2 - 1,
          x = 256 + a * 196,
          y = 183 - random() * (104 - 84 * abs(a)),
          r = 18 + random() * 41;
        const gr = c.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, "#ffffff63");
        gr.addColorStop(0.57, "#ffffff43");
        gr.addColorStop(1, "#ffffff00");
        c.fillStyle = gr;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    });
    const puffs = new T.InstancedMesh(
      new T.PlaneGeometry(),
      new T.ShaderMaterial({
        uniforms: { ...world, puff: us(puffTexture) },
        transparent: true,
        depthWrite: false,
        vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 U;
      varying float fade;
      uniform float clock,wind,cover;
      void main(){
        U=uv;
        vec3 center=instanceMatrix[3].xyz;
        center.xz+=vec2(wind+4.,-2.)*clock;
        center.xz=cameraPosition.xz+mod(center.xz-cameraPosition.xz+13500.,27000.)-13500.;
        vec4 v=viewMatrix*vec4(center,1.);
        float t=length(v.xyz);
        fade=(1.-smoothstep(9200.,13480.,t))*smoothstep(80.,590.,t);
        v.xy+=position.xy*vec2(instanceMatrix[0][0],instanceMatrix[1][1]);
        gl_Position=projectionMatrix*v;
        #include <logdepthbuf_vertex>
      }`,
        fragmentShader: `#include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 U;
      varying float fade;
      uniform float day,dusk,storm;
      uniform sampler2D puff,noiseMap;
      void main(){
        #include <logdepthbuf_fragment>
        float mottled=texture2D(noiseMap,U*1.55).r;
        float a=texture2D(puff,U).a*fade;
        vec3 bright=mix(vec3(1.),vec3(1.,.755,.58),dusk);
        vec3 color=mix(vec3(.48,.57,.66),bright,smoothstep(.07,.7,U.y+.25*(mottled-.5)));
        color*=.90+.17*mottled;
        gl_FragColor=vec4(color*(.18+.82*day)*(1.-.44*storm),a*.84);
      }`,
      }),
      240,
    );
    const m = new T.Matrix4();
    for (let i = 0; i < 240; i++) {
      let w = 1300 + random() * 2500;
      m.makeScale(w, w * (0.17 + random() * 0.22), 1);
      m.setPosition(random() * 27000 - 13500, 1590 + random() * 690, random() * 27000 - 13500);
      puffs.setMatrixAt(i, m);
    }
    puffs.frustumCulled = false;
    scene.add(puffs);
    const drops = new T.BufferGeometry(),
      dropArray = [];
    for (let i = 0; i < 710; i++) {
      let x = random() * 70 - 35,
        y = random() * 48 - 24,
        z = random() * 70 - 35;
      dropArray.push(x, y, z, x + 0.064, y - 0.65, z + 0.04);
    }
    drops.setAttribute("position", new T.Float32BufferAttribute(dropArray, 3));
    const rain = new T.LineSegments(
      drops,
      new T.LineBasicMaterial({ color: 0xcfe4f7, opacity: 0.24, transparent: true, depthWrite: false }),
    );
    scene.add(rain);
    const fog = new T.FogExp2(0xaaccde, 0.000108);
    scene.fog = fog;
    let elapsed = 0;
    const moonlight = new T.Color(0x607aac),
      hazeDusk = new T.Color(0xcebbc6),
      hazeNight = new T.Color(0x112036),
      sunDusk = new T.Color(0xffb37e);
    function update(f, c, p, dt, quality, hangar, camera) {
      const s = hangar ? hangarSky : flightSky;
      s.position.copy(camera.position);
      s.scale.setScalar(2400);
      const eco = quality === "eco";
      world.eco.value = +eco;
      if (hangar) {
        elapsed += dt;
        dust.position.y = 0.46 * sin(elapsed * 0.23);
        dust.position.x = 0.54 * sin(elapsed * 0.17);
        world.sun.value.set(0.478, 0.077, 0.88).normalize();
        world.day.value = 1;
        world.dusk.value = 0.98;
        world.cover.value = 0.35;
        world.clock.value = elapsed;
        world.wind.value = 0;
        world.solar.value = world.eclipse.value = world.storm.value = 0;
        return;
      }
      let { x, z, alt, time, heading } = f;
      const solar = !!p?.solar,
        eclipse = p?.eclipse || 0;
      const region = c.region || "coast",
        storm = c.weather === "storm" ? 1 : c.weather === "rain" ? 0.65 : c.weather === "haze" ? 0.24 : 0;
      const hour = (c.hour ?? 7) + time / 3600;
      let a = ((hour - 6) * PI) / 12,
        day = ramp(-0.18, 0.15, sin(a)),
        dusk = 1 - ramp(0.08, 0.68, sin(a));
      if (solar) {
        world.sun.value.set(0.22, 0.119, -1).normalize();
        dusk = 0.55;
        day = 1;
      } else world.sun.value.set(0.64 * cos(a), 0.7 * sin(a), -0.7 - 0.09 * cos(a)).normalize();
      world.day.value = day;
      world.dusk.value = dusk;
      world.solar.value = +solar;
      world.eclipse.value = eclipse;
      world.storm.value = storm;
      world.cover.value = max(c.clouds ?? 0.4, storm * 0.93);
      world.wind.value = c.wind || 0;
      world.clock.value = time;
      world.biome.value = ["coast", "mountain", "desert", "arctic"].indexOf(region);
      world.haze.value = 1 + storm * 2.93 + (c.weather === "haze" ? 1.22 : 0);
      if (p?.target) world.zone.value.set(p.target.x, 0, p.target.z);
      fog.color
        .set(0xb5daee)
        .lerp(hazeDusk, dusk)
        .lerp(hazeNight, 1 - day)
        .multiplyScalar(1 - 0.89 * eclipse);
      fog.density = 0.000105 * world.haze.value;
      key.position.copy(world.sun.value);
      key.color.set(0xfff8e5).lerp(sunDusk, dusk);
      key.intensity = day * (1 - 0.84 * storm) * (1 - 0.96 * eclipse) * 2.45;
      ambient.intensity = (0.75 + day * 0.88) * (1 - 0.57 * eclipse);
      ambient.color.set(0xc8deff).lerp(moonlight, 1 - day);
      refreshTerrain(x, z, region, eco);
      township.visible = abs(x - 1400) < 18500 && abs(z + 4650) < 18500;
      forest.visible =
        !eco && region !== "desert" && region !== "arctic" && abs(x) < 10000 && abs(z + 6400) < 16000;
      puffs.visible = !solar && world.cover.value > 0.025;
      puffs.count = floor(world.cover.value * (eco ? 68 : 235));
      rain.visible = storm > 0.4 && camera.position.y < 1900;
      if (rain.visible) {
        rain.position.set(camera.position.x, camera.position.y + 8 - ((time * 26) % 16), camera.position.z);
        rain.material.opacity = day * 0.22 + 0.047;
      }
      airport.visible = abs(x) < 26000 && abs(z + 1600) < 26000;
      const h = height(x, z, region),
        gap = max(0, alt - h);
      jetShadow.visible = gap < 67;
      if (jetShadow.visible) {
        jetShadow.position.set(x - world.sun.value.x * gap, h + 0.058, z - world.sun.value.z * gap);
        jetShadow.rotation.order = "YXZ";
        jetShadow.rotation.y = -(heading || 0);
        jetShadow.material.opacity = 1 - ramp(2, 67, gap);
      }
    }
    return { update };
  }
  root.Scenery = { height, create };
})(globalThis);
