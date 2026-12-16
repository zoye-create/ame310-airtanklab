/* Street race camera, hazards and effects. The game supplies all kinematics. */
globalThis.createChase = function createChase(el, quality) {
  const T = globalThis.THREE;
  const reduceMotion = !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const canvas = () => {
    const c = document.createElement("canvas");
    c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block";
    return c;
  };
  const clamp = (v) => Math.min(1, Math.max(0, v)),
    smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
  const lerp = (a, b, t) => a + (b - a) * t;
  // The start gate is the 0 m timing line. Roll both cars up together on
  // the last two lights, reaching the exact game speed as the light goes green.
  function approach(s) {
    if (!s.grid) return s;
    const v = s.paceSpeed || 0, start = -20+v*v/20;
    return {...s, d:start, rivalD:start, speed:v, rivalSpeed:v, time:s.gridTime || 0};
  }
  // Show the loss of thermal margin only on a hot build. A rapid rise
  // warrants notice earlier than a slow rise. Lifting fades the plume.
  function vapour(s) {
    if (s.failed) return 1;
    if (s.grid || s.after || s.heat < .5) return 0;
    const rate=(s.drive || 0)*.18/.82 - (s.cooling || 0);
    const urgency=clamp(rate/18);
    return smooth((s.heat-.69+.19*urgency)/.27) * (.44+.56*clamp(rate/3));
  }
  const rand = (k) => {
    const x = Math.sin(k * 174.139 + 285.11) * 32653.152;
    return x - Math.floor(x);
  };
  function billboard(w, h, paint) {
    const c = canvas();
    c.width = w;
    c.height = h;
    paint(c.getContext("2d"), w, h);
    return c;
  }
  const stripe = billboard(512, 192, (g, w, h) => {
    g.fillStyle = "#343039";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#ff4214";
    g.fillRect(2, 2, w - 4, h - 4);
    g.fillStyle = "#fff4d9";
    for (let i = -2; i < 5; i++) {
      const x = i * 140;
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + 68, h);
      g.lineTo(x + 176, 0);
      g.lineTo(x + 108, 0);
      g.fill();
    }
    for (let k = 0; k < 1600; k++) {
      g.fillStyle = "rgba(45,21,7," + rand(k) * 0.28 + ")";
      g.fillRect(rand(k + 7) * w, rand(k + 9) * h, rand(k + 4) * 6, 2);
    }
    for (const y of [0, 16, 164, 183]) {
      g.fillStyle = "#0c10224b";
      g.fillRect(0, y, w, 7);
      g.fillStyle = "#ffffff8a";
      g.fillRect(0, y + 5, w, 3);
    }
    g.fillStyle = "#272832";
    g.fillRect(184, 61, 144, 70);
    g.fillStyle = "#ffbc49";
    g.fillRect(198, 89, 116, 15);
    for (const x of [15, 496])
      for (const y of [35, 152]) {
        g.fillStyle = "#323440";
        g.fillRect(x - 5, y - 5, 10, 10);
      }
  });
  if (!T || quality === "lite") return lite();
  const c = canvas(),
    low = quality === "eco";
  const gl = c.getContext("webgl2", { alpha: false, antialias: !low, powerPreference: "high-performance" });
  if (!gl) return lite();
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas: c, context: gl, antialias: !low });
  } catch (e) {
    return lite();
  }
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(52, 1, 0.05, 1700),
    track = globalThis.makeStreet(T, scene);
  const player = globalThis.makeCar(T),
    rival = globalThis.makeCar(T, 0xff4d13);
  scene.add(player.root, rival.root);
  let shadow, shade;
  function replay(s,z){
    const t=s.ghost;
    if(shadow)shadow.visible=false;
    if(!t||t.alpha<=0||t.d<s.d-1.8||t.d>s.d+170)return;
    if(!shadow){
      // Clone only the visual geometry. A flat translucent finish distinguishes it from traffic.
      shadow=player.root.clone();
      shade=new T.MeshBasicMaterial({color:0x59f5de,transparent:true,opacity:.16,depthWrite:false,side:T.FrontSide});
      shadow.traverse(o=>{if(o.isMesh)o.material=shade;else if(o!==shadow&&(o.isLight||o.isSprite||o.isLine))o.visible=false});
      scene.add(shadow);
    }
    shadow.visible=true;shade.opacity=t.alpha*.13;
    shadow.rotation.y=0;
    shadow.position.set(t.x,0,z+s.d-t.d);
  }
  el.append(c);
  const texture = (source) => {
    const p = new T.CanvasTexture(source);
    p.colorSpace = T.SRGBColorSpace;
    return p;
  };
  // Ground the tires in the asphalt. Soft contact decals sit above lane
  // paint but below the chassis and use no realtime shadow render target.
  const footprint = texture(billboard(96,184,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const x=Math.abs((i%w+.5)/w*2-1),z=Math.abs((Math.floor(i/w)+.5)/h*2-1);
      const edge=Math.pow(x**6 + z**6,1/6);
      pixels.data[i*4+3]=231*(1-smooth((edge-.49)/.51));
    }
    ctx.putImageData(pixels,0,0);
  }));
  const shadowMat = new T.MeshBasicMaterial({map:footprint,transparent:true,depthWrite:false});
  const patch = new T.PlaneGeometry(3.45,5.94);
  const contacts=[player,rival].map(()=>{
    const o=new T.Mesh(patch,shadowMat);
    o.rotation.x=-Math.PI/2;
    scene.add(o);
    return o;
  });
  const hazard = new T.MeshBasicMaterial({ map: texture(stripe) });
  const shoe = new T.MeshStandardMaterial({ color: 0x292734, roughness: 0.85 });
  const amber = new T.MeshBasicMaterial({ color: 0xffb82d });
  const wheel = new T.BoxGeometry(1, 1, 1);
  function barrier() {
    const rig = new T.Group();
    const box = (x, y, z, w, h, d, m) => {
      const b = new T.Mesh(wheel, m);
      b.position.set(x, y, z);
      b.scale.set(w, h, d);
      rig.add(b);
    };
    box(0, 0.64, 0, 3, 1.03, 0.48, hazard);
    for (const x of [-1.14, 1.14]) {
      box(x, 0.085, 0, 0.55, 0.17, 0.76, shoe);
      box(x, 1.168, 0, 0.28, 0.04, 0.23, shoe);
      box(x, 1.244, 0, 0.18, 0.13, 0.13, amber);
    }
    scene.add(rig);
    return rig;
  }
  const obstacles = [];
  function flare(color, alpha) {
    return texture(
      billboard(128, 128, (g) => {
        const grad = g.createRadialGradient(64, 64, 1, 64, 64, 64);
        color.forEach((c, j) => grad.addColorStop(j / (color.length - 1), c + alpha[j]));
        g.fillStyle = grad;
        g.fillRect(0, 0, 128, 128);
      }),
    );
  }
  // The flame texture narrows into a wavering tip. Hot cores stay low
  // while larger smoke billboards drift up from the engine.
  const fireTexture = texture(
    billboard(96, 144, (g) => {
      const im = g.createImageData(96, 144);
      for (let y = 0; y < 144; y++)
        for (let x = 0; x < 96; x++) {
          const u = y / 143,
            v = (x - 47.5) / 48;
          const center = Math.sin(u * 13) * 0.19 * (1 - u) + Math.cos(u * 21) * 0.04;
          const ripple = Math.sin(43 * u + 6 * v) * 0.05 + Math.sin(25 * u - 13 * v) * 0.065;
          const taper = Math.max(0.06, (0.12 + u * 1.25) * (1 - u ** 5.4));
          const b = Math.max(0, 1 - Math.abs(v - center) / taper + ripple);
          const intensity = b * Math.sin(Math.PI * u * 0.85);
          const k = (y * 96 + x) * 4;
          im.data[k] = 255;
          im.data[k + 1] = 40 + 221 * intensity * intensity;
          im.data[k + 2] = 16 + 110 * intensity ** 6;
          im.data[k + 3] = 255 * clamp(1.32 * b) * clamp(5 * u) * clamp((1 - u) * 7);
        }
      g.putImageData(im, 0, 0);
    }),
  );
  const maps = [
    flare(["#181722", "#211f27", "#312e35", "#382f35"], ["fc", "dd", "90", "00"]),
    fireTexture,
    flare(["#ffffff", "#fff897", "#ff950e", "#ef3a06"], ["ff", "fd", "c9", "00"]),
  ];
  // Soft cloudlets are generated once. The same texture is used for
  // translucent coolant mist and, after a seizure, darker oil smoke.
  maps.push(texture(billboard(128,128,(g)=>{
    for(let k=0;k<33;k++){
      const theta=rand(4*k+53)*Math.PI*2, r=rand(4*k+54)*34;
      const x=64+Math.cos(theta)*r, y=64+Math.sin(theta)*r;
      const size=12+rand(4*k+56)*(38-r*.68);
      const m=g.createRadialGradient(x,y,0,x,y,size);
      m.addColorStop(0,"#ffffff78");m.addColorStop(.5,"#f8f8ff4b");m.addColorStop(1,"#f8f8ff00");
      g.fillStyle=m; g.fillRect(0,0,128,128);
    }
  })));
  const fireGroup = new T.Group();
  scene.add(fireGroup);
  const light = new T.PointLight(0xff6b14, 0, 9, 2);
  fireGroup.add(light);
  light.position.set(0, 1.5, -1.5);
  const sprites = [];
  for (let k = 0; k < (low ? 46 : 91); k++) {
    const kind = k % 3;
    const b = new T.Sprite(
      new T.SpriteMaterial({
        map: kind===0 ? maps[3] : maps[kind],
        transparent: true,
        depthWrite: false,
        blending: kind === 2 ? T.AdditiveBlending : T.NormalBlending,
      }),
    );
    fireGroup.add(b);
    sprites.push({ b, kind, u: rand(k), v: rand(k + 99), w: rand(k + 812), a: rand(k + 129) * Math.PI * 2 });
  }
  function plume(s) {
    const hot = vapour(s), age = Math.max(0, s.crashTime || 0);
    const seized = s.failed && (s.heat>=1 || s.incident==="heat");
    fireGroup.visible = s.failed || hot > 0;
    if (!fireGroup.visible) return;
    fireGroup.position.copy(player.root.position);
    fireGroup.rotation.copy(player.root.rotation);
    const flash = Math.exp(-age * 2.5);
    const burn = seized ? Math.exp(-age*.32):0;
    light.intensity = s.failed ? (22*burn + 55*flash) *
      (1 + (reduceMotion?0:.17*Math.sin(age * 8))) : 0;
    const time = s.failed ? age : s.time;
    for (const { b, kind, u, v, w, a } of sprites) {
      b.visible = kind===0 || (s.failed && (kind===1 ? burn>.08 : age<1.8));
      if (!b.visible) continue;
      if (kind === 0) {
        const n = (time * (0.37 + 0.18 * w + (s.failed ? 0 : .57)) + u) % 1;
        const wake = Math.min(1,s.speed/26);
        const y = n * (s.failed ? (seized?5.2:3.8) : 2.85);
        const side = v > .5 ? 1 : -1;
        b.position.set(
          side*(.45+n*(.48+w*1.14)) + Math.sin(3*time+a)*n*.24,
          0.83 + y,
          -1.36 + n*(1.08+wake*5.88),
        );
        const size = (.72+n*2.88)*(s.failed?1.12:.83);
        b.scale.set(size, size * .88, 1);
        b.material.rotation = a + time * 0.4;
        if(seized) b.material.color.set(w>.5?0x413f49:0x191923);
        else b.material.color.set(w>.52?0xf0efe5:0x9eacb8);
        const buildup = seized?1:smooth(age*1.55+.10-n)*(.33+.55*flash);
        b.material.opacity = Math.min(.95,(1-n)* (low?1.08:.78)*(s.failed?buildup:hot));
      } else if (kind === 1) {
        const n = (time * (1.12 + w) + u) % 1;
        const width = (1.23 - n * 0.94) * (0.83 + 0.25 * w) + 0.68 * flash;
        b.position.set(
          (v - 0.5) * 1.35 + 0.16 * Math.sin(n * 6 + a),
          0.84 + n * (1.8 + 0.95 * flash),
          -1.48 + 0.84 * w + 0.54 * n,
        );
        b.scale.set(width, width * (1.78 + n), 1);
        b.material.opacity = (1 - n * n)*burn;
        b.material.rotation = 0.22 * Math.sin(a + time * 6);
      } else {
        const n = age - u*.18;
        const speedY = 1.65+w*4.1;
        const x = (v - 0.5) * n * 7.1, y = .91+n*speedY-4.905*n*n;
        b.visible = n>0 && y>.03;
        b.position.set(x, y, -1.48 + Math.sin(a) * n * 4);
        b.material.rotation = -Math.atan2((v-.5)*7.1,speedY-9.81*n);
        b.scale.set(.045, .13+.19*w, 1);
        b.material.opacity = clamp(1-n*.63);
      }
    }
  }
  // A fixed pool of loose trim. Fragments leave the point of impact,
  // bounce once and come to rest. They are visual only.
  const chips = new T.InstancedMesh(wheel, new T.MeshStandardMaterial({roughness:.58}), low?15:28);
  const chip = new T.Object3D();
  chips.frustumCulled = false;
  for (let j=0;j<chips.count;j++) chips.setColorAt(j,new T.Color([0xa1bbcb,0x172736,0x141620,0xff7538][j%4]));
  scene.add(chips);
  let chipSource=null;
  function debris(s,z){
    chips.visible=!!s.failed && s.incident!=="heat" && !reduceMotion;
    if(!chips.visible) return;
    const age=s.crashTime;
    if(chipSource===null) chipSource={z:z-1.95,x:s.x};
    for(let j=0;j<chips.count;j++){
      const seed=11*j+88;
      const vx=(rand(seed)-.5)*10,vz=rand(seed+3)*8-4,vy=rand(seed+2)*4.4;
      const t=Math.max(0,age-rand(seed+4)*.1), t1=(vy+Math.sqrt(vy**2+9.81*1.28))/9.81;
      const v1=(9.81*t1-vy)*.32;
      const bounce=Math.min(t1+2*v1/9.81,t);
      const t2=Math.max(0,bounce-t1), run=Math.min(t,t1)+.65*t2;
      const y=t<t1 ? .64+t*vy-4.905*t*t:t2*v1-4.905*t2*t2;
      chip.position.set(Math.min(7.55,Math.max(-7.55,chipSource.x+vx*run)),.061+Math.max(0,y),chipSource.z+vz*run);
      const fold=1-smooth((t-t1)*3);
      chip.rotation.set(7*run*fold,8*run+rand(seed+6),vx*run*fold);
      chip.scale.set(.045+.19*rand(seed+1),.032,.056+.10*rand(seed+5));
      chip.updateMatrix();chips.setMatrixAt(j,chip.matrix);
    }
    chips.instanceMatrix.needsUpdate=true;
  }
  const target = new T.Vector3();
  let prevW = 0,
    prevH = 0,
    camX = null,
    roll = 0,
    emergency = null,
    done = false;
  c.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    if (!done && !emergency) {
      c.remove();
      emergency = lite();
    }
  });

  function draw(s, dt = 0.016) {
    if (done) return;
    if (emergency) return emergency.draw(s, dt);
    s=approach(s);
    const w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    if (w !== prevW || h !== prevH) {
      prevW = w;
      prevH = h;
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, low ? 1 : 1.4, Math.sqrt((low ? 960000 : 2000000) / (w * h))),
      );
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
    }
    const z = track.update(s.d,s.time);
    const intro = clamp(s.intro ?? 1),
      u = smooth(intro);
    const follow = 1 - Math.exp(-Math.min(0.12, dt) * 8.5);
    if (camX == null || intro < 0.98 || Math.abs(camX - s.x) > 3.8) camX = s.x;
    camX += (s.x - camX) * follow;
    const lean = (s.steer || 0) * clamp(s.speed / 12);
    const age = s.failed ? Math.max(s.crashTime || 0, 0) : 0;
    const bounce=s.failed&&!reduceMotion ? Math.exp(-age*5)*Math.sin(age*20) : 0;
    roll += (lean - roll) * follow;
    player.root.position.set(s.x, 0, z);
    player.root.rotation.y = -lean * 0.108-(s.yaw||0);
    player.root.rotation.x = -.036*bounce;
    player.root.rotation.z = .023*bounce;
    player.update({
      speed: s.time === 0 ? 0 : s.speed,
      steer: s.steer,
      brake: s.brake,
      failed: s.failed,
      dt,
      hood: s.failed ? (.12 + .11*Math.sin(age*13)*Math.exp(-2.3*age))*smooth(age*8)
        : 1 - smooth((intro - 0.07) * 3),
    });
    rival.root.visible = !s.rivalGone && s.rivalD>s.d-15 && s.rivalD<s.d+435;
    rival.root.position.set(s.rivalX, 0, z + (s.d - s.rivalD));
    rival.update({
      speed: s.time === 0 ? 0 : (s.rivalSpeed ?? s.speed),
      steer: 0,
      brake: false,
      failed: false,
      dt,
      hood: 0,
    });
    contacts[0].position.set(s.x,.033,z);
    contacts[0].rotation.z=player.root.rotation.y;
    contacts[1].visible=rival.root.visible;
    contacts[1].position.set(s.rivalX,.033,rival.root.position.z);
    replay(s,z);

    const slots = s.obstacles || [];
    for (let j = 0; j < Math.max(slots.length, obstacles.length); j++) {
      const b = obstacles[j] ?? (obstacles[j] = barrier()),
        slot = slots[j];
      b.visible = !!slot && slot.d - s.d > -9 && slot.d - s.d < 285;
      if (b.visible) b.position.set(slot.x, 0, z + s.d - slot.d);
    }
    amber.color.set(Math.sin(s.time * 10) > 0 ? 0xffdf76 : 0xf67516);
    plume(s);
    debris(s,z);
    const hood = s.after && s.view===2;
    // First-person view is mounted over the windshield on the actual car.
    if (hood) {
      cam.fov = 65 + 4 * clamp(s.speed/52) + Math.max(0, 1.3-cam.aspect)*15;
      cam.updateProjectionMatrix();
      const yaw = -player.root.rotation.y;
      const sway = Math.sin(s.time*39) * .005*clamp(s.speed/52);
      cam.position.set(s.x+.66*Math.sin(yaw),1.16+sway,z-.66*Math.cos(yaw));
      target.set(s.x+16*Math.sin(yaw),.08,z-16*Math.cos(yaw));
      cam.lookAt(target);
      cam.rotateZ(roll*.012);
      renderer.render(scene,cam);
      return;
    }
    const shake = reduceMotion ? 0 : s.failed ? .18*Math.exp(-age*3) : .003*clamp(s.speed / 40);
    const turbo = clamp(s.speed / 48),
      end = s.failed ? smooth(age * 0.76) : 0;
    const pulse=!reduceMotion && s.gridTime ? (s.grid?smooth(s.gridTime/3):1-smooth(s.time/.66)):0;
    cam.fov = lerp(47, 51 + 10 * turbo, u) + Math.max(0, 1.3 - cam.aspect) * 18 - 3.8*pulse;
    cam.updateProjectionMatrix();
    const arc = Math.sin(u * Math.PI);
    const orbit = reduceMotion?0:smooth((age-1)*.55)*Math.sin(.34*age);
    const pan = s.failed ? smooth((age-.75)*1.12) : 0;
    const portrait = cam.aspect<.88;
    const bearing=s.x < -3 ? -1:1;
    cam.position.set(
      camX - .57*(1-u) - arc*5.6 - end*(4.32+orbit*.69)*bearing + Math.sin(age*69)*shake,
      lerp(2.02,2.27,u)+arc*.57+end*(1.13+orbit*.23)+shake*Math.sin((age||s.time)*87)-.31*pulse,
      z+lerp(-2.74,7.3,u)+arc*.8-end*(portrait ? .4:2.72)-.41*pulse,
    );
    target.set(s.x+.11*roll,lerp(.61,.8,u)+end*.44,z+lerp(-1.4,-4,u*u)+end*3.72);
    if (s.after) {
      const wide = s.view===1;
      const glide = s.win && !reduceMotion ? Math.min(smooth((s.d-700)/58),1-smooth((s.d-765)/70)) : 0;
      const shift = wide ? 1 : glide*.56;
      const yaw = Math.max(-7.62,Math.min(7.62,camX-4.8));
      // Keep the near rear corner and wing inside the narrow phone frame.
      const portrait = smooth((.9-cam.aspect)/.5);
      cam.position.x=lerp(cam.position.x,yaw,shift);
      cam.position.y=lerp(cam.position.y,2.02+Math.max(0,glide)*.68,shift);
      cam.position.z=lerp(cam.position.z,z+5.6+portrait*1.85,shift);
      target.z=lerp(target.z,z-.69+portrait*.85,shift);
      target.y=lerp(target.y,1.24,shift);
    }
    cam.lookAt(target);
    // Make room for the score card without moving the simulated car.
    if(pan){
      if(portrait)cam.projectionMatrix.elements[9] -= pan*.32;
      else cam.projectionMatrix.elements[8] += pan*.32;
    }
    cam.rotateZ(0.022 * roll + shake * 0.12);
    renderer.render(scene, cam);
  }
  function dispose() {
    if (done) return;
    done = true;
    emergency?.dispose();
    const resources = new Set([...maps, hazard, hazard.map, amber, wheel, shoe]);
    scene.traverse((obj) => {
      if (obj.geometry) resources.add(obj.geometry);
      if (obj.material)
        for (const m of [].concat(obj.material)) {
          resources.add(m);
          for (const v of Object.values(m)) if (v?.isTexture) resources.add(v);
        }
      if (obj.isLight) resources.add(obj);
    });
    if (scene.background?.isTexture) resources.add(scene.background);
    if (scene.environment?.isTexture) resources.add(scene.environment);
    for (const item of resources) item.dispose?.();
    track.dispose?.();
    renderer.dispose();
    renderer.forceContextLoss();
    c.remove();
  }
  return { draw, dispose };
  function lite() {
    const c = canvas(),
      g = c.getContext("2d");
    // Keep the painted surfaces, trim and racing stripe consistent with the
    // showroom. Windows, tires, lamps and the rival keep their own finishes.
    const finish=globalThis.Finishes?.get(0);
    const paint=finish?.id ? finish : null;
    const tint=(color,to,fraction)=> {
      const hex=parseInt(color.slice(1),16);
      return "rgb("+[16,8,0].map(n=>Math.round(lerp((hex>>n)&255,to,fraction))).join(",")+")";
    };
    const shade=paint ? tint(paint.body,0,.23) : "#b5cde1";
    const lining=paint ? tint(paint.body,0,.36) : "#839cb5";
    const glint=paint ? tint(paint.body,255,.24) : "#fef2e2";
    el.append(c);
    const poly = (color, ...points) => {
      g.fillStyle = color;
      g.beginPath();
      points.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
    };
    const grad = (y, h, ...cs) => {
      const a = g.createLinearGradient(0, y, 0, y + h);
      cs.forEach((col, k) => a.addColorStop(k / (cs.length - 1), col));
      return a;
    };
    const rect = (x, y, w, h, col) => {
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
    };
    const disc = (x, y, r, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    const mist=["#e9eff7","#9fa8b7","#191724","#ff9c36"].map(color=>billboard(96,96,ctx=>{
      for(let j=0;j<15;j++){
        const theta=rand(7*j)*6.28, radius=rand(7*j+3)*25;
        const x=48+Math.sin(theta)*radius, y=48+Math.cos(theta)*radius;
        const cloud=ctx.createRadialGradient(x,y,0,x,y,30-radius*.38);
        cloud.addColorStop(0,color+"bc");cloud.addColorStop(.51,color+"52");cloud.addColorStop(1,color+"00");
        ctx.fillStyle=cloud;ctx.fillRect(0,0,96,96);
      }
    }));
    function car(x, y, w, red, brake, steer) {
      g.save();
      g.translate(x, y);
      g.scale(w / 200, w / 200);
      g.rotate(steer * 0.037);
      const body = red ? "#f64518" : "#ebf5fb",
        shell = red ? "#992e1a" : "#90a8bb";
      poly("#0b0f1c88", [-120, 2], [-82, -72], [82, -72], [121, 2]);
      for (const a of [-1, 1]) {
        rect(a * 77 - 17, -46, 34, 46, "#0b0e16");
        rect(a * 81 - 5, -84, 18, 7, shell);
      }
      poly(
        grad(-119, 108, body, body, shell),
        [-101, -26],
        [-100, -66],
        [-75, -88],
        [-59, -113],
        [-45, -120],
        [45, -120],
        [59, -113],
        [75, -88],
        [100, -66],
        [101, -26],
        [75, -12],
        [-75, -12],
      );
      poly(grad(-107, 32, "#334d69", "#101827"), [-51, -109], [51, -109], [68, -78], [-68, -78]);
      poly(
        "#1c2935",
        [-100, -58],
        [-63, -62],
        [63, -62],
        [100, -58],
        [94, -40],
        [58, -34],
        [-58, -34],
        [-94, -40],
      );
      poly(
        "#111728",
        [-92, -31],
        [-37, -32],
        [-21, -26],
        [21, -26],
        [37, -32],
        [92, -31],
        [72, -10],
        [-72, -10],
      );
      rect(-93, -77, 186, 6, "#101723");
      rect(-12, -47, 24, 11, "#e4e3cb");
      for (const k of [-1, 1]) {
        const p = k * 70;
        rect(p - 24, -55, 48, 7, brake ? "#fff1a1" : "#ff3338");
        rect(p - 20, -46, 40, 3, "#ff4644");
        disc(p, -21, 7, "#758897");
        disc(p, -21, 5, "#070c15");
      }
      g.restore();
    }
    // The fallback renderer shares the districts and view switches. Cache the
    // skyline and facade art, then project only the next few hundred metres.
    const blocks=Array.from({length:5},(_,i)=>billboard(128,272,(ctx)=>{
      ctx.fillStyle=["#1b273d","#26283c","#142434","#25213a","#242e47"][i];
      ctx.fillRect(0,0,128,272);
      for(let y=5;y<272;y+=10){
        ctx.fillStyle="#0a101c";
        ctx.fillRect(0,y-2,128,1);
        for(let x=3;x<128;x+=12){
          const n=rand(i*20+x+311*y);
          ctx.fillStyle=n<.15?"#e1ac8494":n<.3?"#89bcda8c":n<.5?"#3b4a68":"#2a3550";
          ctx.fillRect(x,y,9,5);
        }
      }
    }));
    const sky=billboard(1600,480,(ctx,W,H)=>{
      const skyFill=ctx.createLinearGradient(0,0,0,H);
      ["#141c36","#493954","#ad5361","#ff9666","#ffe7b0"].forEach((v,i)=>skyFill.addColorStop(i/4,v));
      ctx.fillStyle=skyFill;
      ctx.fillRect(0,0,W,H);
      const halo=ctx.createRadialGradient(815,385,0,815,385,207);
      halo.addColorStop(0,"#ffda83e3");halo.addColorStop(1,"#ff9f7700");
      ctx.fillStyle=halo;ctx.fillRect(0,0,W,H);
      for(let k=0;k<90;k++){
        const x=k*18,height=(.06+rand(k)*.33)*Math.min(1,Math.abs(x-816)/240);
        ctx.globalAlpha=.66;
        ctx.drawImage(blocks[k%5],x,H-H*height,19,H*height);
      }
      ctx.globalAlpha=1;
    });
    function bonnet(w,h,roll) {
      const low=h*.713, high=h*.98;
      const mid=w*.5, a=Math.min(w*.42,h*.63);
      g.save();g.translate(mid,low+roll*.005*h);
      const edge=a*.65, end=high-low;
      poly(grad(0,end,paint ? lining : "#819bb4",glint,paint?.body || "#b4c8d6"),[-w/2,end*1.4],[-w/2,end*.61],[-edge,-3],[-a*.47,-8],[a*.47,-8],[edge,-3],[w/2,end*.61],[w/2,end*1.4]);
      for(const side of [-1,1]){
        g.save();g.scale(side,1);
        poly("#0e1d2a",[a*.42,14],[a*.57,21],[a*.86,end*.68],[a*.57,end*.62]);
        for(let i=1;i<=5;i++) {
          const t=i/6;
          const y=lerp(14,end*.62,t);
          poly("#364254",[a*(.42+.15*t),y],[a*(.57+.29*t),y+7],[a*(.57+.29*t),y+10],[a*(.42+.15*t),y+3]);
        }
        poly("#0d202d",[edge,-3],[edge+4,-3],[a*1.16,end],[a*1.14,end]);
        g.restore();
      }
      for(const [x1,x2,tint] of [[-.267,-.11,paint?.trim || "#0d1927"],[-.09,-.045,paint?.accent || "#00b9b5"]])
        poly(tint,[a*x1,-8],[a*x2,-8],[a*x2*1.92,end*1.45],[a*x1*1.92,end*1.45]);
      g.restore();
    }
    function draw(s) {
      s=approach(s);
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      const hood=s.after && s.view===2, wide=s.after && s.view===1;
      const glide=s.after && s.win && !reduceMotion ? Math.min(smooth((s.d-700)/58),1-smooth((s.d-765)/70)):0;
      const age = s.failed ? Math.max(s.crashTime || 0, 0) : 0;
      const pan=s.failed?smooth((age-.75)*1.12):0;
      const q=hood?0:wide?1:s.failed?pan*(.81+(reduceMotion?0:.125)*Math.sin(.45*age)):glide*.4;
      const horizon=h*(hood ? .442:.37)-(w/h<.88?pan*.18*h:0),
        zoom=(hood ? .815:1-.112*q)*Math.min(h,w*1.44)*(1+.19*(1-smooth(s.intro??1))),
        camH=hood?1.18:2.45+.17*q,
        follow=hood?-1.23:5.30+.95*q,
        offset=q*Math.max(0,Math.min(3.65,7.65+s.x,2.09*w/h)),
        vx=w*(.5-(w/h>=.88 ? .18*pan:0))-(offset/8.54+(hood?(s.steer||0)*.08:0))*zoom;
      const point=(x,d,y=0)=>[vx+((x-s.x+offset)*zoom)/d,horizon+(camH-y)*zoom/d];
      const lane=(x,y,a,b,col)=>poly(col,point(x,a),point(y,a),point(y,b),point(x,b));
      const beam=(p,t,width,col)=>{
        g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(t[0],t[1]);g.lineWidth=width;g.strokeStyle=col;g.stroke();
      };
      const cityAt=m=>m<768?-1:Math.floor((m-768)/512)%4;
      const which=cityAt(s.d), zone=which===2 ? smooth(Math.min((s.d-768)%512-46,468-(s.d-768)%512)/26) : 0;
      const colors=["#87fff2","#c1a3ff","#81daff","#ffa35c"];
      const span=w+Math.abs(vx-w*.5)*2;
      g.drawImage(sky,vx-span/2,0,span,horizon+2);
      disc(vx+.025*zoom,horizon-.063*zoom,.024*zoom,"#fff0cb");
      rect(0,horizon,w,h,grad(horizon,h-horizon,"#8c6676","#243045","#172230"));
      lane(-8.3,8.3,.5,400,grad(horizon,h-horizon,"#926469","#2d2b3a","#1d2432","#101620"));
      if(zone) rect(0,0,w,h,"rgba(13,29,50,"+zone*.71+")");
      const eye=s.d-follow;
      const start=Math.floor(eye/8)*8;
      for(let slice=43;slice>=0;slice--){
        const m=start+slice*8,d=m-eye, a=Math.max(.47,d),b=d+8, id=cityAt(m), t=(m-768)%512;
        if(b<=.47)continue;
        const tint=colors[id]||"#62ddd9";
        g.globalAlpha=1-.82*smooth((a-90)/270);
        const X=zoom/a, Y=zoom/b;
        const tunnel=id===2&&t>=64&&t<448;
        if(tunnel){
          poly("#101a32",point(-10,a,9),point(10,a,9),point(10,b,9),point(-10,b,9));
          for(const k of [-1,1]){
            poly("#172445",point(k*10,a),point(k*10,a,9),point(k*10,b,9),point(k*10,b));
            for(const y of [1.5,3.5,6.5])beam(point(k*10,a,y),point(k*10,b,y),.048*Y,"#415979");
            beam(point(k*5,a,8.9),point(k*5,b,8.9),.42*Y,"#fffde3");
          }
        }
        if (id===2){
          const line=(m%32===0)?tint:"#578be2";
          beam(point(-7.5,b,8.6),point(7.5,b,8.6),Math.max(.7,Y*.13),line);
          for(const k of [-1,1]){
            beam(point(k*10,b,1),point(k*10,b,6),Math.max(.8,Y*.17),line);
            beam(point(k*10,b,6),point(k*7.5,b,8.6),Math.max(.8,Y*.17),line);
          }
        }
        if(id===1&&(t===112||t===336)){
          const yy=point(0,b,10)[1];
          rect(0,yy,w,1.1*Y,"#212d43");
          rect(0,yy,w,.15*Y,tint);
          const xx=point((t===112?-1:1)*((s.time*25+(t===112?88:0))%184-92),b)[0];
          rect(xx-30*Y,yy-3*Y,60*Y,3*Y,"#8b96ac");
          for(let j=0;j<30;j++)rect(xx+(j*2-29.75)*Y,yy-2.55*Y,1.54*Y,1.39*Y,"#bed8ee");
        }
        if(id===0&&(t===128||t===384)){
          for(const k of [-1,1]){
            const [x,y]=point(k*10.1,b,38);
            rect(x-Y,y,2*Y,38*Y,"#425876");
            rect(x-.1*Y,y,.2*Y,38*Y,tint);
            disc(x,y,.32*Y,"#ff6131");
          }
          const [x,y]=point(-10,b,19);
          rect(x,y,Y*20,Y*1.38,"#3c5877");rect(x,y+Y*1.28,Y*20,Y*.14,tint);
        }
        for(const k of [-1,1]){
          if(id===0) {
            const pylon=t<256?128:384, up=d+pylon-t;
            if(d>1&&up>1&&Math.abs(pylon-t)<=112)
              beam(point(k*10.8,d,1.1),point(k*10.8,up,19+Math.abs(pylon-t)*.14),Math.max(.7,.13*Y),m%16===0?tint:"#37536a");
          }
          if(id===3){
            if(t%128===32){
              const [x,y]=point(k*30,b,23);
              rect(x-27*Y,y,54*Y,1.31*Y,"#8b4334");rect(x-27*Y,y+1.1*Y,54*Y,.19*Y,tint);
              rect(x-1.4*Y,y,2.8*Y,Y*23,"#bc6844");
              for(const arm of [-1,1])beam([x,y-11*Y],[x+arm*25*Y,y],Math.max(1,.15*Y),"#242c47");
              disc(x,y-11*Y,.38*Y,"#ff4940");
            }
            const n=1+Math.floor(rand(m+3*k)*3);
            for(let j=0;j<n;j++){
              const pt=(D,h)=>point(k*15,D,(j+h)*2.6);
              poly(["#aa5231","#384960","#532630","#263447"][Math.floor(rand(m/8+j+5*k)*4)],pt(a,0),pt(a,.98),pt(b,.98),pt(b,0));
              beam(pt(b,.98),pt(b,0),Math.max(1,.1*Y),"#111d32");
              beam(pt((a+b)*.5,.77),pt(b,.77),.087*Y,"#d6dce5");
            }
          }
          if((id===1||id===-1)&&m%16===0&&d>1){
            const num=Math.floor(rand(m*.5+k)*5);
            const A=14+rand(m+k)*4, B=A+18;
            const height=10+rand(m*3+k+21)**2*(id===1?60:40);
            const [x,y]=point(A*k,d,height),[end,ground]=point(B*k,d);
            if(Math.min(x,end)<w && Math.max(x,end)>0){
              g.drawImage(blocks[num],Math.min(x,end),y,Math.abs(end-x),ground-y);
              rect(x,y,.145*X,ground-y,tint);
              const far=d+15.8;
              poly("#19243a",point(A*k,d,0),point(A*k,d,height),point(A*k,far,height),point(A*k,far,0));
              for(let f=2;f<height && f<=14;f+=2.5)
                beam(point(k*A,d,f),point(k*A,far,f),Math.max(.7,.21*Y),f===2?tint:"#3e4e6b");
            }
          }
          const side=(x,y,col)=>poly(col,point(k*8.32,a,x),point(k*8.32,a,y),point(k*8.32,b,y),point(k*8.32,b,x));
          side(0,1,"#283246");side(.23,.71,"#101c31");side(.89,.98,tint);
          if(id!==2&&m%32===0&&d>1) {
            const [x,y]=point(k*8.69,a,7.24);
            rect(x,y,X*.16,7.24*X,"#2b374e");
            rect(x+(k>0?-2.79*X:0),y-.12*X,2.95*X,.2*X,tint);
          }
          lane(k*7.32,k*7.49,a,b,tint);
          const paint=Math.max(.47,d+3.55);
          if(paint>a) lane(k*2.42,k*2.58,a,paint,"#d0e4e9");
          if(m%16===0)lane(k*7.45,k*7.8,a,b,tint+"7f");
          if(d>1) lane(k*6.9,k*7.08,d,d+.32,"#baf5fb");
        }
      }
      g.globalAlpha=1;
      const fd=s.d<9?-eye:700-eye;
      if(fd>1&&fd<310) {
        for(let j=0;j<30;j++)
          for(let k=0;k<3;k++)lane(j*.5-7.5,j*.5-7,fd+k*.5,fd+k*.5+.5,(k+j)%2?"#151b2c":"#f5f8fb");
        const z=zoom/fd;
        const [x,y]=point(0,fd,7.82);
        for(const k of [-1,1]) {
          const xx=x+(8.63*k-.54)*z;rect(xx,y,1.08*z,7.82*z,"#1e2839");
          rect(xx+.42*z,y,.24*z,7.6*z,"#ff9d5d");
        }
        rect(x-9.15*z,y,18.3*z,2*z,"#171e2d");
        if(s.d<9){
          for(const side of [-1,1]){
            for(let n=0;n<4;n++){
              const dx=(6.04+n*.61)*z;
              rect(x+side*dx-.23*z,y+.67*z,.46*z,.66*z,"#86fff0");
            }
          }
          rect(x-9.15*z,y+1.93*z,18.3*z,.09*z,"#86fff0");
        } else rect(x-5.2*z,y,10.4*z,1.85*z,"#e3eeeb");
        if(fd<140){g.fillStyle=s.d<9?"#e3eeeb":"#18212e";g.font="bold italic "+(1.4*z)+"px Arial";g.textAlign="center";g.textBaseline="middle";g.fillText(s.d<9?"START    /    700 M":"FINISH",x,y+.99*z);}
      }
      const ahead = [...(s.obstacles || []), { x: s.rivalX, d: s.rivalD, rival: true }].sort(
        (a, b) => b.d - a.d,
      );
      if(s.ghost?.alpha>0&&s.ghost.d>s.d-1.8){
        const a=s.ghost.d-s.d+5.3;
        const [x,y]=point(s.ghost.x,a);
        g.save();g.globalAlpha=s.ghost.alpha*.38;
        g.filter="sepia(1) hue-rotate(110deg) saturate(3)";
        car(x,y,2.2*zoom/a,false,false,0);g.restore();
      }
      for (const item of ahead) {
        if (item.rival && s.rivalGone) continue;
        const d = item.d - s.d + follow;
        if (d < 1 || d > 330) continue;
        const [x, y] = point(item.x, d),
          z = zoom / d;
        if (item.rival) car(x, y, 2.2 * z, true, false, 0);
        else g.drawImage(stripe, x - z * 1.5, y - z * 1.25, 3 * z, 1.25 * z);
      }
      if(hood) {
        bonnet(w,h,s.steer||0);
        return;
      }
      const carW = (2.2 * zoom) / follow;
      const [cx,base]=point(s.x,follow);
      // Project a low-poly coupe from chassis stations. The three cameras
      // share one travel direction, tire contact plane and rear axle.
      const yaw=(s.steer||0)*.11+(s.yaw||0);
      const P=(x,y,z=0)=>point(s.x+x+(z-2.28)*yaw,follow+z-x*yaw,y);
      const line=(a,b,weight,col)=>beam(P(...a),P(...b),weight*zoom/follow,col);
      const face=(tint,...v)=>poly(tint,...v.map(a=>P(...a)));
      const white=paint?.body || "#f1f9fb", graphite=paint?.trim || "#0c1726",
        ink="#131e32", pearl=shade, teal=paint?.accent || "#34dbd7";
      face("#0206118e",[-1.24,0,-.17],[1.24,0,-.17],[1.04,0,4.73],[-1.04,0,4.73]);
      const stations=[
        [4.57,.84,.49],[4.06,1.01,.69],[3.12,1.01,.806],[2.46,.68,1.28],
        [1.68,.69,1.30],[.59,.95,.84],[0,1,.82],
      ];
      for(const side of [-1,1]){
        // Side glazing above a continuous shoulder line.
        face(ink,[side,.18],[side,.18,4.16],[.84*side,.25,4.57],
             ...stations.map(([d,x,y])=>[x*side,y,d]));
        face(lining,[side,.18],[side,.18,4.39],[.87*side,.58,4.48],[side,.81,3.07],[side,.82,.19]);
        line([side,.19],[side,.19,4.41],.049,teal);
        line([side,.77],[side,.71,4.14],.056,white);
        line([side,.77,.59],[side*.69,1.3,1.68],.081,pearl);
        if(side*offset<-.98)for(const d of [.77,3.74]){
          const [x,y]=P(side,.36,d);
          const r=.37*zoom/(follow+d), scale=(offset-1)/(follow+d);
          g.save();g.translate(x,y);g.scale(scale,1);
          disc(0,0,r,"#070e1b");disc(0,0,r*.79,"#98acbc");disc(0,0,r*.64,"#101722");
          g.rotate(-s.d/.345);
          for(let j=0;j<7;j++) {g.rotate(Math.PI*2/7);rect(-r*.082,0,r*.164,r*.68,"#b4c7d5");}
          g.restore();
        }
      }
      for(let i=1;i<stations.length;i++){
        const [d0,w0,y0]=stations[i-1], [d1,w1,y1]=stations[i];
        const roof=i===5||i===3, skin=roof ? grad(P(0,y0,d0)[1],P(0,y1,d1)[1]-P(0,y0,d0)[1],"#475e79","#0e1a2c") : i===4?graphite:white;
        face(skin,[-w0,y0,d0],[w0,y0,d0],[w1,y1,d1],[-w1,y1,d1]);
        for(const k of [-1,1])line([k*w0,y0,d0],[k*w1,y1,d1],.047,white);
        if(!roof)line([-.34,y0,d0],[-.34,y1,d1],.045,teal);
      }
      for(const k of [-1,1]){
        for(let n=0;n<2;n++){
          const [x,y]=P(.789*k,.378,n ? .19:.09);
          const width=.33*zoom/follow;
          rect(x-width*.5,y,width,.37*zoom/follow,graphite);
        }
      }
      face(pearl,[-1,.82],[1,.82],[1,.27],[.8,.12],[-.8,.12],[-1,.27]);
      face(graphite,[-.95,.72],[.95,.72],[1,.36],[.83,.11],[-.83,.11],[-1,.36]);
      line([-.99,.78],[.99,.78],.067,white);
      line([-.87,.691],[.87,.691],.033,"#ff252d");
      for(const k of [-1,1]){
        line([.42*k,.63],[.95*k,.63],.067,s.brake?"#ffc786":"#f53948");
        line([.47*k,.56],[.87*k,.56],.026,"#eb2638");
        for(const p of [.62,.78]){
          const [x,y]=P(k*p,.274),r=.069*zoom/follow;
          disc(x,y,r,"#a8aaba");disc(x,y,r*.69,s.speed>42?"#e9572c":"#070c15");
        }
        line([k*.39,.79,.11],[k*.39,1.11,.1],.046,graphite);
      }
      line([-.95,1.13,.1],[.95,1.13,.1],.065,graphite);
      line([-.96,1.18,.1],[.96,1.18,.1],.021,teal);
      line([-.235,.46],[.235,.46],.155,pearl);
      line([-.197,.46],[.197,.46],.106,ink);
      line([-.13,.46],[.13,.46],.022,white);
      const hot=vapour(s);
      if (hot>0) {
        const seized=s.heat>=1, power=s.failed?(seized?1:.53):hot;
        g.save();
        const t=s.time;
        for(let i=0;i<27;i++){
          const k=(rand(i)+t*((s.failed ? .24:.85)+rand(i+12)*.31))%1;
          const burst=i%5===0 && seized;
          const r=carW*(.24+.75*k);
          const x=cx+carW*((i%2?1:-1)*(.21+.45*k)+.08*Math.sin(3*t+i));
          const y=base-carW*(.49+k*(s.failed?1.57:.64));
          g.globalAlpha=power*(1-k)*(s.failed?smooth(age*2+.055-k):.74)*(burst?Math.exp(-age*.42):1);
          g.drawImage(mist[burst?3:seized?2:i%2],x-r*.5,y-r*.5,r,r*.97);
        }
        if(s.failed&&age<1.48&&!reduceMotion){
          g.globalAlpha=1;
          for(let j=0;j<30;j++){
            const n=age-.19*rand(j+11);
            const y=base-carW*(.52+n*(.83+rand(j)*1.95)-n*n*2.09);
            if(n<0||y>base)continue;
            const x=cx+carW*(rand(j+7)-.5)*(2.4*n+.4);
            beam([x,y],[x+carW*(rand(j+7)-.5)*.084,y+carW*(n-.48)*.057],.01*carW,"#ffd28a");
          }
        }
        g.restore();
      }
    }
    return {
      draw,
      dispose() {
        c.remove();
      },
    };
  }
};
