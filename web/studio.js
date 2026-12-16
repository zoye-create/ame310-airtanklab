// The live showroom and the offline thumbnails share the same geometry.
window.renderStudio = function (id, g) {
  const T = THREE,
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(25, 2, 0.015, 1000);
  const V = (...args) => new T.Vector3(...args);
  const light = (col, n, x, y, z) => {
    let l = new T.DirectionalLight(col, n);
    l.position.set(x, y, z);
    scene.add(l);
  };
  scene.add(new T.HemisphereLight(0xdceeff, 0x625448, 1.65));
  light(0xfff7ed, 2.25, -6, 8, -6);
  light(0xc9fcff, 3.85, 2, 6, 8);
  light(0x85ccff, 1.15, 7, 1, -3);
  let root = new T.Group();
  const paint = (color, shine = 55) =>
    new T.MeshPhongMaterial({ color, specular: 0x607882, shininess: shine, side: T.DoubleSide });
  const ice = paint(0xe4ebed),
    carbon = paint(0x10191e),
    rubber = paint(0x27353e, 20),
    alloy = paint(0x758a99),
    orange = paint(0xef711d),
    gold = paint(0xb98837),
    glass = paint(0x123143, 85),
    mint = paint(0x12c9b7),
    lamp = new T.MeshBasicMaterial({ color: 0xa2fff3 });
  const finish=globalThis.Finishes?.get(id===14?2:3);
  if((id===14 || id===15)&&finish?.id){
    ice.color.set(finish.body);carbon.color.set(finish.trim);
    mint.color.set(finish.accent);orange.color.set(finish.accent);
  }
  const mesh = (geo, m, x, y, z) => {
    let o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    root.add(o);
    return o;
  };
  const box = (m, x, y, z, a, b, c) => mesh(new T.BoxGeometry(a, b, c), m, x, y, z);
  const cyl = (m, x, y, z, r, h, r2 = r, n = 40) => mesh(new T.CylinderGeometry(r, r2, h, n), m, x, y, z);
  const sphere = (m, x, y, z, r) => mesh(new T.SphereGeometry(r, 36, 20), m, x, y, z);
  function line(m, r, a, b, n = 20) {
    let f = V(...a),
      e = V(...b),
      v = e.clone().sub(f),
      o = cyl(m, ...f.add(e).multiplyScalar(0.5).toArray(), r, v.length(), r, n);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
    return o;
  }
  function pipe(m, r, ...pts) {
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((a) => V(...a))), 40, r, 10, false), m, 0, 0, 0);
  }
  function loft(rows, m) {
    const verts = [];
    for (let i = 1; i < rows.length; i++) {
      const sides = ([z, x, h, k]) => [
        [x, h, z],
        [-x, h, z],
        [-x, k, z],
        [x, k, z],
      ];
      const a = sides(rows[i - 1]),
        b = sides(rows[i]);
      for (let j = 0; j < 4; j++) {
        let k = (j + 1) % 4;
        verts.push(...a[j], ...a[k], ...b[j], ...b[j], ...a[k], ...b[k]);
      }
    }
    const gg = new T.BufferGeometry();
    gg.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    gg.computeVertexNormals();
    mesh(gg, m, 0, 0, 0);
  }
  function label(txt, x, y, z, w, h, rot = 0) {
    let c = document.createElement("canvas");
    c.width = 640;
    c.height = 128;
    let ctx = c.getContext("2d");
    ctx.fillStyle = "#101924";
    ctx.fillRect(0, 0, 640, 128);
    ctx.font = "bold 78px Arial";
    ctx.fillStyle = "#fcffff";
    ctx.textAlign = "center";
    ctx.fillText(txt, 320, 91);
    ctx.fillStyle = "#6bfff5";
    ctx.fillRect(0, 0, 15, 128);
    let tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    let o = mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex }), x, y, z);
    o.rotation.y = rot - Math.PI;
  }
  let view = [-6, 2, -8],
    fill = 0.91;
  if (id === 13) {
    const car = makeCar(T);
    root = car.root;
    car.update({ speed: 0, steer: 0, dt: 0, hood: 0 });
    view = [-7, 2.65, -7.8];
  } else if (id === 10) {
    const jet = Airframe.create();
    root = jet.root;
    jet.update(
      { d: { rpm: 0, T: 300, fuelRate: 0 }, time: 0, wheel: 0 },
      { paint: "mono" },
      { flaps: false },
      "chase",
      null,
      0.02,
    );
    view = [-7.5, 4, -7];
    root.rotation.z = -0.09;
    fill = 0.97;
  } else if (id === 14) {
    const pts = [
      [-3.7, 0.015, 0.69],
      [-3.1, 0.33, 0.68],
      [-2.1, 0.72, 0.64],
      [-1.1, 0.94, 0.61],
      [0.6, 1, 0.58],
      [2.84, 0.96, 0.56],
      [2.95, 0.005, 0.56],
    ];
    loft(
      pts.map(([z, x, h]) => [z, x, h, h - 0.28]),
      ice,
    );
    loft(
      pts.map(([z, x, h]) => [z, x * 1.004, h - 0.23, h - 0.255]),
      mint,
    );
    loft(
      pts.map(([z, x, h]) => [z, x * 0.99, h - 0.255, h - 0.35 - Math.min(1, x) * 0.39]),
      carbon,
    );
    loft(
      pts.map(([z, x, h]) => [z, x * 0.98, h + 0.02, h - 0.05]),
      rubber,
    );
    loft(
      [
        [-2.8, 0.21, 0.7, 0.64],
        [-1.4, 0.63, 0.82, 0.61],
        [-0.25, 0.59, 1.37, 0.57],
        [0.78, 0.56, 1.36, 0.55],
        [1.86, 0.72, 0.72, 0.5],
        [2.5, 0.65, 0.62, 0.5],
      ],
      glass,
    );
    for (let s of [-1, 1]) {
      let leg = box(orange, s * 0.84, 0.62, 0.85, 0.19, 0.19, 3.57);
      leg.rotation.x = 0.035;
      let outrigger = box(ice, s * 0.955, 0.38, 0.88, 0.195, 0.34, 3.8);
      line(ice, 0.055, [s * 0.6, 0.68, -1.53], [s * 0.59, 1.38, -0.24]);
      line(ice, 0.062, [s * 0.565, 1.37, 0.68], [s * 0.715, 0.7, 1.92]);
      line(alloy, 0.032, [s * 0.585, 0.68, 0.06], [s * 0.59, 1.36, 0.06]);
      line(lamp, 0.022, [s * 0.885, 0.4, -1.32], [s * 0.319, 0.454, -3.04]);
      for (let i = 0; i < 8; i++)
        box(carbon, s * 1.057, 0.395, 0.69 + i * 0.17, 0.04, 0.18, 0.08).rotation.x = 0.4;
      cyl(rubber, s * 0.55, 0.12, 2.93, 0.27, 0.59).rotation.x = 1.57;
    }
    box(ice, 0, 1.39, 0.22, 1.24, 0.07, 1.1);
    box(rubber, 0, 1.45, 0.47, 0.59, 0.08, 0.6);
    box(orange, 0, 1.51, 0.47, 0.4, 0.04, 0.59);
    box(lamp, 0, 1.38, -0.34, 1.1, 0.056, 0.04);
    label("VECTOR", -1.061, 0.376, -0.28, 1.18, 0.243, Math.PI / 2);
    view = [-6, 3.55, -8.25];
  } else if (id === 15) {
    cyl(carbon, 0, 1.98, 0, 1.06, 1.27, 1.06, 8);
    cyl(ice, 0, 2.71, 0, 0.79, 0.44, 1.12, 8);
    cyl(rubber, 0, 2.965, 0, 0.69, 0.12, 0.76, 8);
    cyl(ice, 0, 1.48, 0, 1.145, 0.37, 1.1, 8);
    cyl(orange, 0, 1.24, 0, 1.08, 0.13, 1.13, 8);
    cyl(alloy, 0, 0.84, 0, 0.29, 0.57, 0.55);
    cyl(carbon, 0, 0.55, 0, 0.57, 0.06);
    for (let j = 0; j < 5; j++) cyl(alloy, 0, 1.14 - 0.09 * j, 0, 0.39 + j * 0.035, 0.034);
    for (let j = 0; j < 8; j++) {
      let t = ((j + 0.5) * Math.PI) / 4,
        x = Math.sin(t),
        z = Math.cos(t);
      box(glass, x * 0.98, 2.17, z * 0.98, 0.76, 0.48, 0.12).rotation.y = t;
      box(lamp, x * 1.04, 2.39, z * 1.04, 0.53, 0.034, 0.026).rotation.y = t;
      box(ice, x * 1.02, 1.81, z * 1.02, 0.78, 0.19, 0.08).rotation.y = t;
      if (j % 2) continue;
      let a = [x * 2, 0.14, z * 2];
      line(ice, 0.093, [x, 1.57, z], a);
      line(carbon, 0.077, [x, 0.97, z], a);
      line(orange, 0.097, [x * 1.38, 1.03, z * 1.38], [x * 1.68, 0.597, z * 1.68]);
      cyl(rubber, x * 2, 0.09, z * 2, 0.23, 0.13, 0.32);
      cyl(gold, x * 2, 0.2, z * 2, 0.146, 0.1, 0.23);
      for (let s of [-1, 1]) line(alloy, 0.032, [x * 0.58 + z * s * 0.52, 1.32, z * 0.58 - x * s * 0.52], a);
      sphere(gold, x, 1.51, z, 0.21);
      box(ice, x, 2.11, z, 0.23, 0.86, 0.21).rotation.y = t;
    }
    cyl(alloy, 0.48, 3.39, 0, 0.025, 0.81);
    sphere(orange, 0.48, 3.83, 0, 0.083);
    cyl(ice, -0.25, 3.17, 0, 0.24, 0.31, 0.34);
    cyl(mint, -0.25, 3.345, 0, 0.212, 0.06);
    label("VECTOR", -0.428, 1.49, -1.014, 0.76, 0.18, 0.393);
    view = [-2.5, 1.85, -8];
  } else {
    const plant = id === 6;
    for (let s of [-1, 1]) {
      box(rubber, 0, 0.1, s * 0.91, 6, 0.19, 0.21);
      box(alloy, 0, 0.23, s * 0.91, 5.95, 0.084, 0.2);
      box(orange, 0, 0.11, s * 1.02, 1.68, 0.063, 0.015);
    }
    for (let j = -2; j <= 2; j++) box(alloy, j * 1.34, 0.24, 0, 0.17, 0.14, 2.2);
    function drum(x, l, r, y, mat) {
      line(mat, r, [x - l / 2, y, 0], [x + l / 2, y, 0], 72);
      for (let s of [-1, 1]) {
        const u = x + (s * l) / 2;
        line(alloy, r * 1.03, [u, y, 0], [u - s * 0.088, y, 0], 64);
        line(rubber, r * 0.8, [u, y, 0], [u + s * 0.06, y, 0]);
        line(ice, r * 0.68, [u, y, 0], [u + s * 0.088, y, 0]);
        line(alloy, r * 0.4, [u, y, 0], [u + s * 0.12, y, 0]);
        for (let j = 0; j < 16; j++) {
          const t = (j * Math.PI) / 8,
            A = y + Math.sin(t) * 0.92 * r,
            B = Math.cos(t) * 0.92 * r;
          line(carbon, r * 0.047, [u, A, B], [u + s * 0.024, A, B], 6);
        }
        box(rubber, x + s * l * 0.33, (y + 0.26) * 0.5, 0, 0.18, y - 0.26, 1.1);
        box(alloy, x + s * l * 0.33, 0.37, 0, 0.36, 0.13, 1.36);
      }
    }
    if (plant) {
      drum(1.58, 2.14, 0.74, 1.24, ice);
      drum(-1.34, 2.32, 0.94, 1.24, alloy);
      drum(0.16, 0.38, 0.32, 1.24, carbon);
      for (let j = 0; j < 13; j++)
        line(rubber, 0.967, [-1.58 + j * 0.095, 1.24, 0], [-1.55 + j * 0.095, 1.24, 0], 56);
      for (let j = 0; j < 6; j++)
        line(orange, 0.793, [1.98 + j * 0.083, 1.24, 0], [2 + j * 0.083, 1.24, 0], 56);
      pipe(
        orange,
        0.152,
        [-1.9, 1.98, 0],
        [-1.9, 2.69, 0],
        [-1.9, 2.91, 0.27],
        [-1.9, 2.91, 1.32],
        [-1.9, 0.28, 1.38],
      );
      cyl(alloy, -1.9, 2.32, 0, 0.262, 0.15);
      pipe(
        ice,
        0.203,
        [-0.69, 1.9, 0],
        [-0.69, 2.28, 0],
        [0.06, 2.31, 0.01],
        [0.22, 2.22, 0.105],
        [0.22, 0.47, 0.8],
      );
      box(ice, -1.4, 1.28, -0.978, 1.95, 0.33, 0.06);
      label("TURBINE", -1.4, 1.28, -1.014, 1.38, 0.26);
      label("VECTOR", 1.3, 1.3, -0.749, 1.16, 0.23);
    } else {
      drum(0, 5.3, 0.91, 1.28, ice);
      for (let x of [-1.81, 1.81]) {
        line(rubber, 0.948, [x, 1.28, 0], [x + 0.18, 1.28, 0]);
        line(mint, 0.955, [x + 0.054, 1.28, 0], [x + 0.12, 1.28, 0]);
        cyl(alloy, x, 2.32, 0, 0.16, 0.43);
        cyl(orange, x, 2.52, 0, 0.24, 0.07);
      }
      pipe(
        orange,
        0.064,
        [-1.81, 2.6, 0],
        [-1.81, 2.85, 0],
        [-0.9, 2.85, 0],
        [1.81, 2.85, 0],
        [1.81, 2.56, 0],
      );
      box(carbon, 0.4, 1.25, -0.92, 1.32, 0.64, 0.12);
      label("VECTOR", 0.4, 1.25, -0.99, 1.13, 0.226);
    }
    view = [-5.8, 3.52, -9];
  }
  scene.add(root);
  cam.position.set(...view).multiplyScalar(3);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  root.updateMatrixWorld(true);
  let min = V(1e6, 1e6, 1e6),
    max = min.clone().negate(),
    p = V();
  root.traverseVisible((o) => {
    if (!o.isMesh) return;
    let a = o.geometry.attributes.position;
    for (let j = 0; j < a.count; j += 1) {
      p.fromBufferAttribute(a, j).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
      min.min(p);
      max.max(p);
    }
  });
  const d = cam.position.length(),
    factor = Math.min(
      (0.983 * 2 * d * Math.tan(Math.PI / 14.4)) / (max.y - min.y),
      (fill * 4 * d * Math.tan(Math.PI / 14.4)) / (max.x - min.x),
    );
  let center = min.add(max).multiplyScalar(0.5).applyMatrix4(cam.matrixWorld);
  root.position.copy(center).multiplyScalar(-factor);
  root.scale.setScalar(factor);
  cam.updateProjectionMatrix();
  let biggest = 0;
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (!o.isMesh) return;
    let a = o.geometry.attributes.position;
    for (let j = 0; j < a.count; j++) {
      p.fromBufferAttribute(a, j).applyMatrix4(o.matrixWorld).project(cam);
      biggest = Math.max(biggest, Math.abs(p.x), Math.abs(p.y));
    }
  });
  cam.zoom = 0.95 / biggest;
  cam.updateProjectionMatrix();

  const start = cam.position.clone(), zoom = cam.zoom;
  const dispose = new Set();
  const points=[];
  root.traverse((o)=>{
    if(o.geometry)dispose.add(o.geometry);
    if(o.material)for(const m of [o.material].flat()){
      dispose.add(m);
      if(m.map)dispose.add(m.map);
    }
    const pos = o.geometry?.attributes.position;
    if(!pos||!o.isMesh||!o.visible)return;
    for(let j=0;j<pos.count;j+=Math.max(1,Math.ceil(pos.count/260)))
      points.push(V().fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld));
  });
  const vertical = V(0,1,0);
  return {
    paint(angle=0) {
      cam.position.copy(start).applyAxisAngle(vertical, angle);
      cam.lookAt(0,0,0);
      cam.updateMatrixWorld();
      cam.zoom = zoom;cam.updateProjectionMatrix();
      // Keep long wings and the nose in frame without a sudden zoom.
      let span=0.95;
      if(angle){
        for(const pt of points){
          p.copy(pt).project(cam);
          span=Math.max(span,Math.abs(p.x),Math.abs(p.y));
        }
        cam.zoom *= .95/span;cam.updateProjectionMatrix();
      }
      g.render(scene,cam);
    },
    clear(){for(const o of dispose)o.dispose?.();g.renderLists.dispose();}
  };
};

window.Turntable = (()=>{
  let renderer, active, raf, unavailable=false;
  function clear(){
    cancelAnimationFrame(raf);
    active?.clear();active=null;
    renderer?.domElement.remove();
  }
  function attach(host,id,control,allows3D){
    clear();
    const art=host.querySelector(".vProduct");
    let anchor=null,theta=0,start=0;
    const disabled=()=>!allows3D()||unavailable||!globalThis.WebGL2RenderingContext;
    if(disabled()){control.hidden=true;return}
    control.hidden=false;
    art.classList.add("canSpin");
    function show(){
      if(disabled())return;
      try{
        if(!renderer) {
          const canvas=document.createElement("canvas");
          const gl=canvas.getContext("webgl2",{alpha:true,antialias:true});
          if(!gl)throw Error("No WebGL2");
          renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
          renderer.setSize(1280,640,false);
        }
        active??=renderStudio(id,renderer);
        active.paint(theta);
        if(!art.firstChild)art.append(renderer.domElement);
        art.classList.add("turned");
        control.querySelector("span").textContent="Reset view";
      }catch(err){
        clear(); unavailable=true;
        art.classList.remove("turned","canSpin"); control.hidden=true;
      }
    }
    function turn(x){
      theta=x;
      cancelAnimationFrame(raf);
      raf=requestAnimationFrame(show);
    }
    art.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||disabled())return;
      anchor=e.clientX;start=theta;
      art.setPointerCapture(e.pointerId);
    };
    art.onpointermove=e=>{
      if(anchor===null||!art.hasPointerCapture(e.pointerId))return;
      const dx=e.clientX-anchor;
      if(Math.abs(dx)>2)turn(start+dx*5.4/Math.max(240,art.clientWidth));
    };
    art.onlostpointercapture=()=>{anchor=null};
    function reset(){
      clear();theta=0;
      art.classList.remove("turned");
      control.querySelector("span").textContent="Rotate";
    }
    art.ondblclick=reset;
    control.onclick=()=>{if(active)reset();else turn(Math.PI*.60)};
    control.onkeydown=(e)=>{
      if(!["ArrowRight","ArrowLeft"].includes(e.key))return;
      e.stopPropagation();e.preventDefault();
      turn(theta+(e.key==="ArrowRight"?.25:-.25))
    };
  }
  return {attach,clear};
})();