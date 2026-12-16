/* Common airframe coordinates keep inspection and flight in the same scene. */
globalThis.Optics = (() => {
  const T = THREE,
    V = (...a) => new T.Vector3(...a),
    rad = Math.PI / 180;
  const canvas = document.querySelector("#world"),
    lite = document.querySelector("#lite");
  let renderer,
    env,
    port,
    jet,
    cam,
    scene,
    bay,
    focus,
    eye,
    shift = 0,
    last = "",
    az = 0,
    el = 0,
    zoom = 1,
    pan = 0,
    failed = false,
    width = 0,
    height = 0,
    quality = "",
    phase = 0,
    ray = new T.Raycaster(),
    viewState,
    rigPick;
  function init() {
    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) {
      failed = true;
      return;
    }
    renderer = new T.WebGLRenderer({ canvas, context: gl, logarithmicDepthBuffer: true, antialias: true });
    scene = new T.Scene();
    bay = new T.Scene();
    cam = new T.PerspectiveCamera(40, 1, 0.1, 120000);
    // The ground rig and the city use independent lighting and geometry.
    // Build each scene only when its first view is requested.
    jet = Airframe.create();
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      failed = true;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      failed = false;
      last = "";
    });
  }
  function reset() {
    az = el = pan = 0;
    zoom = 1;
  }
  const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  function drag(x, y, right) {
    if (right) pan = clamp(pan + y * 0.004, -0.45, 0.45);
    else {
      az -= x * 0.007;
      el = clamp(el + y * 0.006, -1, 1.1);
    }
  }
  function dolly(v) {
    zoom = clamp(zoom * Math.exp(0.001 * v), 0.46, 2.8);
  }
  // The course and collision check use the aircraft centre, independent of the
  // 1.65 m gear clearance used on the runway. Both renderers use this camera.
  const courseCamera = new T.PerspectiveCamera(),
    courseRotation = new T.Quaternion();
  function setCourseView(s, w, h) {
    const { f, view } = s,
      pilot = view === "cockpit",
      camera = courseCamera;
    const ar = w / h;
    camera.near = pilot ? 0.025 : 0.2;
    camera.far = 120000;
    camera.position.set(f.x, f.alt, f.z);
    camera.up.set(0, 1, 0);
    if (s.runout && !pilot) {
      // Ease around the moving jet once the race is locked. Frame it away
      // from the result card. The scored chase and cockpit cameras stay fixed.
      const t = s.elapsed;
      const k = clamp(t/2.5,0,1), ease = k*k*(3-2*k);
      const a = ease*(.95 + .50*Math.sin(.24*t));
      const d = Math.max(23,30 - 6*ease) + (ar<.79?6*ease:0);
      camera.position.add(V(d*Math.sin(a), 4.9 + ease*(1.4 + 2*Math.cos(.37*t)), d*Math.cos(a)));
      camera.lookAt(f.x,f.alt+.2 + .4*(1-ease),f.z - 45*(1-ease)**3);
      const chaseFov = Math.max(54 + clamp((f.speed - 110) * 0.08, 0, 6),Math.min(90, (2 * Math.atan(0.56 / ar)) / rad));
      camera.fov = chaseFov*(1-ease) + ease*Math.max(43,Math.min(93,2*Math.atan(.71/ar)/rad));
      camera.setViewOffset(w,h,ar>=1? .166*w*ease:0,ar<1? .2*h*ease:0,w,h);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      return;
    }
    if (pilot) {
      courseRotation.setFromEuler(new T.Euler(f.pitch, -f.heading, -f.roll, "YXZ"));
      camera.position.add((jet?.cockpit?.clone() || V(0, 1.03, -4.2)).applyQuaternion(courseRotation));
      camera.quaternion.copy(courseRotation);
      camera.fov = clamp((2 * Math.atan(Math.tan(41 * rad) / ar)) / rad, 68, 94);
    } else {
      // A low chase angle keeps a centred gate near the projected fuselage.
      camera.position.add(V(0, 4.9, 30));
      camera.lookAt(f.x, f.alt + 0.6, f.z - 45);
      camera.fov = Math.max(
        54 + clamp((f.speed - 110) * 0.08, 0, 6),
        Math.min(90, (2 * Math.atan(0.56 / ar)) / rad),
      );
    }
    camera.setViewOffset(w, h, 0, pilot ? 0.075 * h : 0, w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // A bevelled annulus with a fixed inner radius. Every surface uses the
  // scene depth buffer so the fuselage and cockpit can hide the gate.
  function hoopGeometry(active) {
    const positions = [],
      colors = [],
      segments = 128;
    function strip(r1, z1, r2, z2, color) {
      for (let i = 0; i < segments; i++) {
        const a = (i * Math.PI * 2) / segments,
          b = ((i + 1) * Math.PI * 2) / segments;
        const c = new T.Color(typeof color === "function" ? color(i) : color);
        const point = (r, z, angle) => {
          positions.push(Math.cos(angle) * r, Math.sin(angle) * r, z);
          colors.push(c.r, c.g, c.b);
        };
        point(r1, z1, a);
        point(r2, z2, a);
        point(r2, z2, b);
        point(r1, z1, a);
        point(r2, z2, b);
        point(r1, z1, b);
      }
    }
    const dark = active ? 0x041c28 : 0x426579;
    strip(1, -0.024, 1, 0.018, active ? 0x18d6c4 : 0x7b9bb4);
    strip(1, 0.018, 1.037, 0.041, dark);
    strip(1.037, 0.041, 1.128, 0.041, (i) => (active ? (i % 16 < 4 ? 0xfafffd : 0x48ffe0) : 0x9ebdcc));
    strip(1.128, 0.041, 1.165, 0.018, dark);
    strip(1.165, 0.018, 1.165, -0.024, dark);
    strip(1.165, -0.024, 1, -0.024, dark);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    return geometry;
  }
  let arches;
  function gates3D(s, dest) {
    if (!s.pod) {
      if (arches) arches.forEach((m) => (m.visible = false));
      return;
    }
    if (!arches) {
      const material = new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        fog: false,
        toneMapped: false,
      });
      const current = hoopGeometry(true),
        next = hoopGeometry(false);
      arches = [current, next, next].map((geo) => {
        const hoop = new T.Mesh(geo, material);
        hoop.name = "Flight gate";
        dest.add(hoop);
        return hoop;
      });
    }
    arches.forEach((mesh, j) => {
      const gate = s.gates[s.index + j];
      mesh.visible = !!gate && !s.runout;
      if (!gate) return;
      mesh.position.set(gate.x, gate.alt, gate.z);
      mesh.scale.setScalar(gate.radius);
    });
  }

  // Lite uses the same perspective transform and aperture as the 3D hoop.
  // Tessellating the arc avoids approximating a banked ellipse with a circle.
  function gatesLite(s, g) {
    g.save();
    for (let i = Math.min(s.index + 2, s.gates.length - 1); i >= s.index; i--) {
      const gate = s.gates[i],
        active = i === s.index;
      if (courseCamera.position.z <= gate.z) continue;
      const at = (k, r) => {
        const a = (k * Math.PI) / 64;
        return project({
          x: gate.x + Math.cos(a) * gate.radius * r,
          alt: gate.alt + Math.sin(a) * gate.radius * r,
          z: gate.z,
        });
      };
      const strip = (r1, r2, color, start = 0, end = 128) => {
        g.fillStyle = color;
        g.beginPath();
        const first = at(start, r1);
        if (first) {
          g.moveTo(...first);
          let full = true;
          for (let n = start + 1; n <= end; n++) {
            const p = at(n, r1);
            if (!p) {
              full = false;
              break;
            }
            g.lineTo(...p);
          }
          if (full) {
            for (let n = end; n >= start; n--) {
              const p = at(n, r2);
              if (!p) {
                full = false;
                break;
              }
              g.lineTo(...p);
            }
            if (full) {
              g.closePath();
              g.fill();
              return;
            }
          }
        }
        // In the last few metres the cockpit can cut through the plane.
        // Skip only the triangles hidden by its near clipping plane.
        g.beginPath();
        for (let k = start; k < end; k++) {
          const v = [at(k, r1), at(k + 1, r1), at(k + 1, r2), at(k, r2)];
          if (!v.every(Boolean)) continue;
          g.moveTo(...v[0]);
          for (let m = 1; m < 4; m++) g.lineTo(...v[m]);
          g.closePath();
        }
        g.fill();
      };
      strip(1, 1.165, active ? "#041c28" : "#426579");
      strip(1.037, 1.128, active ? "#48ffe0" : "#9ebdcc");
      if (active) for (let n = 0; n < 128; n += 16) strip(1.037, 1.128, "#fafffd", n, n + 4);
    }
    g.restore();
  }

  // Aft elevation, with lift surfaces and a nozzle that responds to throttle.
  function trialJet2D(g, s, line) {
    const { f, u } = s;
    const scale = (height * 0.5 * courseCamera.projectionMatrix.elements[5]) / 30;
    g.rotate(f.roll);
    g.scale(scale, scale);
    const finish = globalThis.Finishes?.get(1);
    const coat = finish?.id ? finish : undefined;
    const chrome = g.createLinearGradient(0, -1, 0, 0.6);
    chrome.addColorStop(0, coat?.accent ?? "#ffffff");
    chrome.addColorStop(0.55, coat?.body ?? "#d0dce4");
    chrome.addColorStop(1, coat?.trim ?? "#617387");
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      line(
        [
          [0.4, -0.45],
          [8.6, 0.1],
          [9.2, -0.44],
          [9.5, -0.44],
          [9, 0.4],
          [1, 0.76],
        ],
        coat?.trim ?? "#142532",
      );
      line(
        [
          [0.45, -0.67],
          [8.7, 0.1],
          [8.5, 0.35],
          [3.1, 0.45],
          [0.65, 0.16],
        ],
        chrome,
      );
      line(
        [
          [0.45, -0.52],
          [2.3, -0.34],
          [1.9, 0.57],
          [0.5, 0.92],
        ],
        coat?.trim ?? "#203244",
      );
      line(
        [
          [0.8, -0.58],
          [2.1, -0.3],
          [1.6, 0.08],
          [0.6, -0.07],
        ],
        coat?.accent ?? "#e1ecef",
      );
      line(
        [
          [0.3, -0.04],
          [5.75, 0.42],
          [5.77, 0.52],
          [0.23, 0.9],
        ],
        coat?.body ?? "#b6c6ce",
      );
      line(
        [
          [2.5, 0.32],
          [4.7, 0.42],
          [4.7, 0.54],
          [2.5, 0.71],
        ],
        coat?.trim ?? "#31414e",
      );
      line(
        [
          [8.96, -0.13],
          [9.2, -0.45],
          [9.48, -0.45],
          [9.24, -0.13],
        ],
        side === 1 ? "#60ffd1" : "#ff7d5d",
      );
      g.restore();
    }
    const tilt = 5 * f.pitch;
    g.translate(0, tilt);
    line(
      [
        [-0.24, -0.3],
        [-0.1, -3.5],
        [0.04, -3.6],
        [0.23, -0.27],
      ],
      coat?.trim ?? "#172736",
    );
    line(
      [
        [-0.1, -3.4],
        [0, -3.5],
        [0.1, -0.4],
        [0, -0.35],
      ],
      coat?.accent ?? "#9eacbc",
    );
    const disc = (x, y, rx, ry, paint) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fillStyle = paint;
      g.fill();
    };
    disc(0, -0.14, 1.02, 1.21, chrome);
    disc(0, -0.5, 0.52, 0.82, "#192637");
    disc(-0.16, -0.62, 0.18, 0.52, "#566e87");
    disc(0, 0.6, 0.94, 0.91, "#0a131e");
    disc(0, 0.63, 0.8, 0.77, "#364454");
    disc(0, 0.66, 0.66, 0.62, "#0c1a27");
    disc(0, 0.67, 0.57, 0.56, u.throttle > 0.9 ? "#ffba70" : "#c06028");
    const glow = 0.17 + 0.07 * Math.sin(47 * f.time);
    disc(0, 0.69, 0.46, 0.48, "#381f19");
    if (u.throttle > 0.9) disc(0, 0.72, glow, glow, "#ffedbd");
  }
  function draw(s, dt) {
    const { f, u, c, view: v, home, inspection, component, quality: q, p, bench } = s;
    const pod = s.pod === true;
    const w = Math.max(2, pod ? canvas.parentElement.clientWidth : innerWidth),
      h = Math.max(2, pod ? canvas.parentElement.clientHeight : innerHeight - 60);
    if (!renderer && !failed && q !== "lite") init();
    const flat = failed || q === "lite";
    lite.hidden = !flat;
    canvas.hidden = flat;
    if (w !== width || h !== height || quality !== q) {
      width = w;
      height = h;
      quality = q;

      if (renderer) {
        renderer.setPixelRatio(q === "high" ? Math.min(1.6, devicePixelRatio) : Math.min(1, 1180 / w));
        renderer.setSize(w, h, false);
      }
    }
    // Give the bench's fine valve markings enough device pixels, and restore
    // the original backing store before switching back to a flight view.
    const rigLite = flat && bench && globalThis.RigArt;
    const density = rigLite ? Math.min(devicePixelRatio || 1, 2, 2400 / w) : 1;
    if (lite.width !== Math.round(w * density) || lite.height !== Math.round(h * density)) {
      lite.width = Math.round(w * density);
      lite.height = Math.round(h * density);
    }
    rigPick = null;
    if (last !== v) reset();
    if (pod) setCourseView(s, w, h);
    if (flat) {
      viewState = pod ? { w, h, camera: courseCamera } : null;
      if (rigLite) {
        rigPick = RigArt.draw(lite, s, w, h, { az, el, pan, zoom });
      } else fallback(s, w, h);
      last = v;
      return;
    }
    const usePort = pod && !!globalThis.Skyport;
    if (usePort) port ??= Skyport.create();
    else env ??= Scenery.create(scene, bay);
    phase += dt;
    const installing = v === "install",
      progress = clamp(s.installProgress || 0, 0, 1),
      installation = installing ? Airframe.installation(progress) : null,
      hang = (home && !s.preview) || bench || s.stand || installing,
      root = jet.root,
      dest = usePort ? port.scene : hang ? bay : scene;
    if (dest !== root.parent) {
      dest.add(root);
      eye = null;
    }
    root.position.set(
      hang ? 0 : f.x,
      (hang ? installation?.rise || 0 : f.alt) + (pod ? 0 : 1.65),
      hang ? 0 : f.z,
    );
    root.rotation.set(hang ? 0 : f.pitch, hang ? 0 : -f.heading, hang ? 0 : -f.roll, "YXZ");
    let look = V(0, 0, 0),
      pos = V(-1, 0.6, 2),
      fov = 47,
      dx = 0,
      local = true;
    const ratio = w / h,
      fit = (hfov) => Math.max(hfov * 0.43, (2 * Math.atan(Math.tan((hfov * rad) / 2) / ratio)) / rad);
    if (installing) {
      // Follow the actual skid centre from the trolley into its cradle,
      // then pull back from the inspection window to the complete airframe.
      const { x, y, pickup } = installation;
      const ease = (a, b) => {
        const t = clamp((progress - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
      };
      const wide = ease(0, 0.24) * (1 - ease(0.36, 0.62)),
        end = ease(0.743, 1),
        high = ease(0.445, 0.652);
      look = V(pickup ? x : 0, y + 0.17 * (1 - high) + 0.23 * wide, -1.74).lerp(V(0, 0.28, -0.2), end);
      pos = look
        .clone()
        .add(V(-4.1 - 3.5 * wide, -0.14 - 0.37 * wide + 0.66 * high, -1.65 + 1.26 * ease(0.08, 0.56)));
      pos.lerp(V(-15.2, 3.02, -12.35), end);
      fov = Math.max(34, fit(58 + 6 * wide + end * 3));
    } else if (s.preview) {
      const a = phase * 0.12;
      pos = f.ground ? V(-10 + 2 * Math.sin(a), 2.3, -25) : V(-6 + 5 * Math.cos(a), 4, 25);
      look.y = 0.15;
      fov = Math.max(38, fit(86));
      dx = -0.05;
    } else if (home) {
      pos = V(-13.6 + Math.sin(phase * 0.17) * 0.65, 3.2 + 0.28 * Math.sin(phase * 0.24), -17.5);
      fov = Math.max(34, fit(66));
      look.y = 0.1;
      dx = w > 790 ? 0.139 : 0.066;
    } else if (v === "chase" || v === "map") {
      pos = V(0, 5.1, 19).applyAxisAngle(V(0, 1, 0), -f.heading);
      look = V(0, 0.05, -5).applyAxisAngle(V(0, 1, 0), -f.heading);
      local = false;
      fov = 54;
      if (v === "chase" && !s.home) {
        // Back up a third of the original longitudinal distance, retaining
        // the look-down angle and the view across the wing tips.
        pos.multiplyScalar(4 / 3);
        look.multiplyScalar(4 / 3);
        fov = 55 + Math.min(7, Math.max(0, (f.speed - 120) * 0.055)) + (u.throttle > 0.94 ? 3 : 0);
        look.y = 4 / 3;
        pos.x += 1.2 * Math.sin(f.roll) * Math.cos(f.heading);
        pos.z += 1.2 * Math.sin(f.roll) * Math.sin(f.heading);
      }
    } else if (v === "cinema" || v === "orbit") {
      let a = (v === "cinema" ? phase * 0.17 : -2.44) - f.heading;
      pos = V(20 * Math.sin(a), 5.2 + 2 * Math.cos(a * 2), 20 * Math.cos(a));
      local = false;
      fov = 44;
    } else if (v === "wing") {
      pos = V(-7.5, 1.6, 3.5);
      look = V(0, 0.25, -1);
      fov = 55;
    } else if (v === "ground") {
      let a = Math.floor(f.time / 10) * 10,
        lead = (a + 5 - f.time) * f.speed;
      pos = V(-95 + Math.sin(f.heading) * lead, -f.alt + 6, -Math.cos(f.heading) * lead);
      pos.y += Scenery.height(f.x + pos.x, f.z + pos.z, c.region);
      local = false;
      fov = clamp(2000 / pos.length(), 0.2, 25);
    } else if (v === "cockpit") {
      pos = jet.cockpit?.clone() || V(0, 1.03, -4.2);
      // Keep the optical axis parallel to the fuselage. An off-centre
      // projection leaves room for the panel below the forward sight.
      az = clamp(az, -1.32, 1.32);
      el = clamp(el, -0.59, 1.03);
      look = pos.clone().add(V(0, 0, -1).applyEuler(new T.Euler(el, az, 0, "YXZ")));
      // The screen's lower edge is 0.66 m below the eye, 1 m forward.
      // Reserve the bottom 94 px for the timeline and view shortcuts.
      const panelFov = (2 * Math.atan((0.33 * h) / Math.max(1, 0.575 * h - (pod ? 0 : 94)))) / rad;
      fov = clamp(Math.max(panelFov, fit(82)), 68, 94) * clamp(zoom, 0.7, 1.18);
    } else if (v === "engine" || v === "exploded" || v === "parcel") {
      look = V(0, 0, 3.3);
      pos = look.clone().add(V(-9, 2.7, -2).multiplyScalar(v === "exploded" ? 1.38 : 1));
      fov = fit(inspection ? 81 : 62);
      if (v === "exploded" && ["aux", "tank", "payload"].includes(component)) {
        look = V(0, 0, -1.71);
        pos = V(-4.9, 1.3, -2.6);
      }
      if (v === "parcel") {
        let e = s.stop ?? 0;
        look.z = [-1, 0, 1.68, 3.5, 4.9, 6.55][e];
        pos = look.clone().add(V(-3.5, 1, -0.7));
        fov = fit(76);
      }
    } else if (v === "bench" || v === "molecules" || v === "isolate") {
      look = jet.points[component]?.clone() || V(0, 0, 0);
      let d = ["aux", "tank", "payload"].includes(component) ? 2.2 : 3.7;
      if (v === "bench" || v === "molecules") {
        look = V(0, 0.04, -1.72);
        d = v === "bench" ? 3.65 : 2.15;
      }
      pos = look.clone().add(V(-d, d * 0.26, -d * 0.21));
      fov = fit(inspection ? 84 : 65);
    } else {
      pos = V(-19, 6.6, -7);
      fov = fit(inspection ? 75 : 59);
    }
    if (!pod && !installing && inspection && w > 760) dx = -Math.min(380, w * 0.39) / w / 2;
    if (pod) dx = 0;
    if (v !== "cockpit") {
      let sphere = new T.Spherical().setFromVector3(pos.sub(look));
      sphere.theta += az;
      sphere.phi = clamp(sphere.phi - el, 0.065, hang ? 1.61 : 3.05);
      sphere.radius *= zoom;
      look.y += sphere.radius * pan;
      pos.setFromSpherical(sphere).add(look);
    }
    if (local) {
      pos.applyQuaternion(root.quaternion);
      look.applyQuaternion(root.quaternion);
    }
    if (hang) {
      pos.clampLength(0, 22.6);
      pos.y = clamp(pos.y, -1.48 - (installation?.rise || 0), 9.4);
    }
    // The pilot's eye cannot lag behind the rigid cockpit in a turn.
    const fixedEye = v === "cockpit" || last === "cockpit";
    let a =
      eye && !fixedEye && !installing && last !== "install"
        ? 1 - Math.exp(-dt * (v === "ground" ? 18 : 7))
        : 1;
    if (!eye) {
      eye = pos;
      focus = look;
    } else {
      eye.lerp(pos, a);
      focus.lerp(look, a);
    }
    shift += (dx - shift) * a;
    cam.fov += (fov - cam.fov) * a;
    cam.position.copy(root.position).add(eye);
    cam.up.copy(V(0, 1, 0));
    if (local) cam.up.applyQuaternion(root.quaternion);
    cam.lookAt(root.position.clone().add(focus));
    cam.near = ["cockpit", "molecules", "isolate", "parcel"].includes(v) ? 0.025 : 0.2;
    cam.far = hang ? 80000 : 120000;
    cam.setViewOffset(w, h, -shift * w, installing ? 0.072 * h : v === "cockpit" ? 0.075 * h : 0, w, h);
    cam.updateProjectionMatrix();
    let av = v === "parcel" ? "engine" : v;
    jet.update(f, c, u, av, component, dt, progress);
    const camera = pod ? courseCamera : cam;
    gates3D(s, dest);
    if (usePort) port.update(s, camera);
    else env.update(f, c, p, dt, q, hang, camera);
    renderer.render(dest, camera);
    viewState = { w, h, root, camera };
    last = v;
  }
  function pick(x, y) {
    if (rigPick && !lite.hidden) return rigPick(x, y);
    if (!renderer || canvas.hidden) return;
    ray.setFromCamera({ x: (2 * x) / width - 1, y: 1 - (2 * y) / height }, cam);
    for (let { object } of ray.intersectObject(jet.root, true)) {
      let ok = true,
        key;
      for (let o = object; o; o = o.parent) {
        if (!o.visible) ok = false;
        key = key || o.userData.component;
      }
      if (ok && key) return key;
    }
  }
  function project(pt) {
    if (!viewState || (!viewState.root && typeof pt === "string")) return null;
    const { root, w, h } = viewState;
    const v =
      typeof pt === "string"
        ? jet.points[pt]?.clone()?.applyMatrix4(root.matrixWorld)
        : V(pt.x, pt.alt, pt.z);
    if (!v) return null;
    v.project(viewState.camera);
    if (v.z > 1 || v.z < -1) return null;
    return [(v.x + 1) * w * 0.5, (1 - v.y) * h * 0.5];
  }
  // Side elevation on the same installation timeline when WebGL is unavailable.
  function installDrawing(s, g, w, h, line) {
    const p = s.installProgress || 0,
      { rise, x, y, pickup, lift, cut, lock } = Airframe.installation(p),
      t = clamp((p - 0.69) / 0.31, 0, 1),
      blend = t * t * (3 - 2 * t),
      scale = Math.min(w / (7 + 12 * blend), h / (6.9 + 4 * blend)),
      shift = pickup ? x * 0.59 : 0,
      floor = 1.65 + rise,
      ink = "#101921",
      paper = "#eeeae1",
      steel = "#8198a9",
      cyan = "#6cf9fd",
      amber = "#ffb953";
    const box = (color, x, y, w, h) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    const disc = (color, x, y, r) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    box("#131f29", 0, 0, w, h);
    g.save();
    g.translate(
      w * 0.5 + scale * (1.74 - shift) * (1 - blend),
      h * 0.45 + scale * (y * 0.67 * (1 - blend) + 0.55 * blend),
    );
    g.scale(scale, scale);
    for (let i = -15; i <= 15; i++) box("#263847", i, -10, 0.018, 22);
    box("#354654", -25, floor, 50, 0.05);
    for (const z of [-4.05, 1.16]) {
      box(steel, z - 0.055, 0.31, 0.11, 1.1);
      disc("#080e13", z, 1.34, 0.31);
      disc(steel, z, 1.34, 0.16);
      box(steel, z - 0.4, 1.65, 0.8, rise);
    }
    line(
      [
        [-8.2, 0.26],
        [-5.4, -0.54],
        [-4.75, -1.08],
        [-3.98, -1.39],
        [-3.02, -1.16],
        [-1, -0.8],
        [2, -0.73],
        [5.66, -3.84],
        [7, -3.84],
        [6.63, 0.56],
        [1, 0.88],
        [-4.42, 0.7],
      ],
      paper,
    );
    line(
      [
        [-5.4, -0.54],
        [-4.75, -1.08],
        [-3.98, -1.39],
        [-3.02, -1.16],
        [-2.39, -0.63],
      ],
      ink,
    );
    line(
      [
        [-8.2, 0.26],
        [-6.94, -0.12],
        [-6.85, 0.39],
      ],
      ink,
    );
    line(
      [
        [-6.87, 0.28],
        [-3, 0.31],
        [4, -0.45],
        [6.65, -0.38],
        [6.63, 0.56],
        [1, 0.88],
        [-4.42, 0.7],
      ],
      ink,
    );
    line(
      [
        [2, -0.73],
        [5.66, -3.84],
        [7, -3.84],
        [6.6, -0.73],
      ],
      ink,
    );
    line(
      [
        [6.66, -0.42],
        [7, -3.84],
        [7, 0.46],
        [6.64, 0.56],
      ],
      ink,
    );
    line(
      [
        [-2.28, -0.34],
        [1.76, -0.5],
        [5.42, -0.24],
        [5.38, 0.21],
        [0.17, 0.58],
        [-2.28, 0.48],
      ],
      paper,
    );
    line(
      [
        [-2.28, 0.25],
        [3.18, 0.02],
        [5.45, -0.24],
        [5.4, 0.24],
        [-2.28, 0.49],
      ],
      ink,
    );
    box(steel, -2.41, -0.35, 0.25, 0.85);
    box(ink, -2.35, -0.31, 0.13, 0.75);
    box(steel, 6.65, -0.54, 0.53, 1.02);
    line(
      [
        [-0.2, 0.068],
        [3.17, -0.1],
        [4.1, -0.23],
        [4.1, 0.19],
        [1.35, 0.26],
      ],
      steel,
    );
    g.fillStyle = ink;
    g.font = "bold 0.25px Arial";
    g.fillText("MERIDIAN", -2.08, 0.015);
    g.fillStyle = paper;
    g.font = "bold 0.44px Arial";
    g.fillText("VE-01", 5.12, -1.99);
    g.fillStyle = ink;
    g.font = "bold 0.27px Arial";
    g.fillText("VE-01", -5.84, 0.09);
    if (cut > 0) {
      g.save();
      g.translate(-1.74, 0);
      g.scale(cut, cut);
      box(cyan, -1.62, -0.77, 3.24, 1.66);
      box(ink, -1.59, -0.74, 3.18, 1.61);
      box(lock > 0.96 ? "#6dffd2" : amber, -1.36, 0.56, 2.72, 0.047);
      g.restore();
    }
    if (p < 0.9) {
      g.save();
      g.translate(-1.74 + x * 0.59, floor);
      box(steel, -1.4, -0.15, 2.8, 0.15);
      box(amber, -1.4, -lift, 2.8, 0.084);
      for (const a of [-1, 1]) {
        line(
          [
            [-1 * a, -0.15],
            [-0.9 * a, -0.15],
            [1 * a, -lift],
            [0.9 * a, -lift],
          ],
          amber,
        );
      }
      g.restore();
    }
    if (p < 0.922) {
      g.save();
      g.translate(-1.74 + shift, -y);
      if (p > 0.848) {
        g.beginPath();
        g.rect(-1.59 * cut, -0.74 * cut, 3.18 * cut, 1.61 * cut);
        g.clip();
      }
      box(steel, -1.32, 0.35, 2.64, 0.1);
      box(amber, -1, -0.069, 2, 0.13);
      for (const z of [-0.92, 0.94]) {
        disc(steel, z, 0, 0.344);
        disc(ink, z, 0, 0.309);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          line(
            [
              [z, 0],
              [z + Math.cos(a) * 0.275, Math.sin(a) * 0.275],
              [z + Math.cos(a + 0.42) * 0.266, Math.sin(a + 0.42) * 0.266],
            ],
            steel,
          );
        }
      }
      box(steel, -0.5, -0.33, 1, 0.66);
      box("#18405d", -0.44, -0.288, 0.88, 0.576);
      for (let i = 0; i < 28; i++)
        disc(cyan, Math.sin(i * 23 + s.f.time) * 0.369, Math.cos(i * 9 + s.f.time) * 0.25, 0.017);
      g.restore();
    }
    g.restore();
  }
  function fallback(s, w, h) {
    const g = lite.getContext("2d"),
      { f, home, view: v, inspection, bench } = s;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#122843");
    sky.addColorStop(0.49, "#efab78");
    sky.addColorStop(0.5, "#41526a");
    sky.addColorStop(1, "#111e2d");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const line = (points, fill) => {
      g.beginPath();
      for (let [x, y] of points) g.lineTo(x, y);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    };
    if (v === "install") return installDrawing(s, g, w, h, line);
    g.save();
    const pilot = v === "cockpit";
    g.translate(w / 2, pilot ? h * 0.425 : h / 2);
    g.rotate(pilot ? -f.roll : s.pod ? 0 : f.roll);
    g.translate(0, pilot ? (Math.tan(f.pitch) * h) / (2 * Math.tan(34 * rad)) : s.pod ? 0 : f.pitch * h);
    if (pilot) {
      const horizon = g.createLinearGradient(0, -h * 0.45, 0, h * 0.55);
      horizon.addColorStop(0, "#122843");
      horizon.addColorStop(0.45, "#efab78");
      horizon.addColorStop(0.451, "#41526a");
      horizon.addColorStop(1, "#111e2d");
      g.fillStyle = horizon;
      const extent = Math.hypot(w, h) * 2;
      g.fillRect(-extent, -extent, extent * 2, extent * 2);
    }
    for (let j = 0; j < 3; j++) {
      let pts = [
        [-w, h],
        [w, h],
      ];
      for (let i = 60; i >= -60; i--)
        pts.push([
          (i * w) / 55,
          h * (0.05 * j - 0.12 * Math.abs(Math.sin(i * 0.32 + j + f.heading * 2) * Math.cos(i * 1.9 + j))),
        ]);
      line(pts, ["#886c70", "#424759", "#27384b"][j]);
    }
    if (f.alt < 200) {
      line(
        [
          [-4, 0],
          [4, 0],
          [0.5 * w, h],
          [-0.5 * w, h],
        ],
        "#182635",
      );
      for (let i = 1; i < 16; i++) {
        let y = (((i + f.distance / 20) % 16) / 16) ** 3 * h;
        g.fillStyle = "#dcdbca";
        g.fillRect(-0.007 * y, y, 0.014 * y, 0.09 * y);
      }
    }
    g.restore();
    g.save();
    if (s.pod && globalThis.Skyport) Skyport.lite(g,s,w,h);
    if (s.pod && !s.runout) gatesLite(s, g);
    const aircraftPoint = s.pod && !pilot ? project(f) : null;
    g.translate(aircraftPoint?.[0] ?? (home ? 0.67 : inspection ? 0.35 : 0.5) * w,
                aircraftPoint?.[1] ?? h * 0.5);
    if (pilot) {
      const size = Math.min(w * 0.9, h * 0.9, Math.max(h * 0.52, (h * 0.36 - 94) * 3.2));
      g.beginPath();
      g.ellipse(0, h * 0.26, w * 0.47, h * 0.65, 0, Math.PI, 2 * Math.PI);
      g.strokeStyle = "#10151b";
      g.lineWidth = h * 0.045;
      g.stroke();
      g.fillStyle = "#11181f";
      g.fillRect(-w / 2, h * 0.11, w, h * 0.39);
      g.save();
      g.translate(-size / 2, h * 0.14);
      g.scale(size / 1024, size / 1024);
      Airframe.display(g, f, f.d, s.u);
      g.restore();
    }
    if (s.pod) {
      if (!pilot) {
        if(s.runout) g.scale(.85,.85);
        trialJet2D(g, s, line);
      }
      g.restore();
      return;
    }
    const distance = v === "chase" && !home ? 0.75 : 1;
    let k = (distance * Math.min(w / 950, h / 540)) / zoom;
    g.scale(k, k);
    if (bench || ["engine", "isolate", "molecules", "exploded", "parcel"].includes(v)) {
      const t = f.d;
      for (let i = 0; i < 5; i++) {
        let x = -245 + 100 * i;
        g.fillStyle = ["#255a75", "#46789a", "#be532c", "#93472d", "#306879"][i];
        g.fillRect(x, -64, 96, 128);
        g.fillStyle = "white";
        g.font = "13px monospace";
        g.fillText(
          bench
            ? ["Inlet", "Motor", "Pump", "Tank", "Load"][i]
            : ["Inlet", "Comp.", "Heater", "Turbine", "Exit"][i],
          x + 12,
          -35,
        );
        g.fillText(
          (bench ? [t.ambient, t.hot, t.hot, t.T, t.payload][i] : t.stages[i + 1].T).toFixed(0) + " K",
          x + 12,
          43,
        );
      }
      g.fillStyle = "#fff";
      for (let i = 0; i < 20; i++)
        g.fillRect(
          -245 + ((i * 25 + f.time * (bench ? t.mi * 18000 : t.rpm * 0.014)) % 490),
          Math.sin(i * 7) * 10,
          8,
          2,
        );
    } else if (v !== "cockpit") {
      g.rotate(home ? -0.26 : -f.roll);
      if (home) g.rotate(-Math.PI / 2);
      for (let sign of [1, -1]) {
        g.save();
        g.scale(sign, 1);
        line(
          [
            [0, -100],
            [260, 65],
            [256, 81],
            [20, 50],
            [0, 140],
          ],
          "#c9d5de",
        );
        line(
          [
            [180, 31],
            [260, 65],
            [256, 81],
            [173, 71],
          ],
          s.c.paint === "orange" ? "#fc672a" : s.c.paint === "blue" ? "#077cdc" : "#17191a",
        );
        line(
          [
            [0, 35],
            [99, 126],
            [12, 115],
          ],
          "#71899b",
        );
        line(
          [
            [0, -192],
            [12, -142],
            [30, 64],
            [17, 124],
            [0, 129],
          ],
          "#e2eef4",
        );
        line(
          [
            [0, -127],
            [11, -94],
            [10, -45],
            [0, -33],
          ],
          "#123450",
        );
        g.restore();
      }
    }
    g.restore();
    g.font = "11px monospace";
    g.fillStyle = "white";
    g.fillText("2D  /  SCHEMATIC VIEW", w - 171, h - 12);
  }
  return {
    draw,
    pick,
    project,
    // Suppress fixed-forward symbology while looking out a side window.
    pilotFocal(h) {
      if (!cam || canvas.hidden) return h / (2 * Math.tan(34 * rad));
      return Math.abs(az) + Math.abs(el) < 0.001 ? h / (2 * Math.tan((cam.fov * rad) / 2)) : 0;
    },
    drag,
    dolly,
    reset,
    get failed() {
      return failed;
    },
  };
})();
