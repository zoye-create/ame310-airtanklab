// Jetfoil. SI internally (Pa, W, m). The course fluid model is kept separate
// from the sprint's battery, drag, steering and marker penalties.
(() => {
  "use strict";
  const tau = Math.PI * 2,
    rho = 997,
    g = 9.81,
    area = (d) => Math.PI * (d / 2000) ** 2,
    clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    fmt = (x, n = 2) => x.toFixed(n);
  // The design flow limit gives peak thrust with a 20 mm port at U = 10 m/s.
  // Above the pump's delivery limit a bypass dissipates unused shaft power.
  const cap = 14.865753677208618;
  function pump(rpm, d, z, u = 0) {
    const ratio = rpm / 3000,
      watts = 16000 * ratio ** 3,
      k = rho * area(d),
      term = 2 * g * z - u * u;
    let v = Math.cbrt((2 * watts) / k) + u;
    for (let j = 0; j < 8; j++) v -= (v * (v * v + term) - (2 * watts) / k) / (3 * v * v + term);
    const maxFlow = cap * ratio,
      peak = maxFlow * (Math.sqrt(u * u + (2 * watts) / maxFlow) - u);
    const limited = !z && k * v > maxFlow;
    if (limited) v = maxFlow / k;
    const flow = k * v,
      pipe = flow / (rho * area(50)),
      force = flow * (v - u);
    const pressure = 100 + (rho * (g * z + (v * v - pipe * pipe) / 2)) / 1000;
    return {
      rpm,
      d,
      z,
      u,
      watts,
      flow,
      pipe,
      v,
      force,
      peak,
      pressure,
      limited,
      maxFlow,
      fill: clamp(flow / 18),
    };
  }
  const C = {
    id: 14,
    name: "Jetfoil",
    source: "Midterm 2 · Q5",
    page: "p. 3",
    device: "boat",
    topic: "Pump and nozzle • steady flow",
    story:
      "A distress beacon has 22 seconds of power left. Test the pump on the 12 m tower, then fit the nozzle and race through the buoy gates.",
    givens:
      "The reference pump supplies 16 kW through a 50 mm pipe and 20 mm nozzle. Both ends are at 100 kPa. Water density is 997 kg/m³ at 25°C. Use g = 9.81 m/s². Ignore friction, heat and changes in internal energy. Drive power is 2(n/1500)³ kW with speed n in rpm. Afloat the lift is zero, intake speed is boat speed U and the pump caps flow at 14.866(n/3000) kg/s.",
    stages: [
      {
        title: "Test the tower pump",
        goal: "Set the pump speed for 14.12 ± 0.14 kg/s through the 20 mm nozzle, 12 m above the reservoir.",
        input: "Pump speed",
        unit: "rpm",
        min: 1500,
        max: 3900,
        step: 10,
        start: 2050,
        hold: 2,
        limit: 50,
        law: "Ẇᵢₙ = ṁ(V₃²/2 + gΔz)",
        target: "14.12 ± 0.14 kg/s",
        hint: "Use ṁ = ρAV₃, where A = πd²/4 and d is in metres. Add the lifting and kinetic energy rates to get shaft power in W. Match that power with the drive speed.",
        explain:
          "The rig uses some shaft work to lift the water. At 16 kW the jet exits at 45.07 m/s. The larger pipe carries the same mass per second at only 7.21 m/s.",
        solve(x) {
          const r = pump(x, 20, 12),
            ok = Math.abs(r.flow - 14.12) <= 0.14;
          return {
            ...r,
            ok,
            direction: ok ? 0 : r.flow < 14.12 ? 1 : -1,
            law: "Ẇᵢₙ = ṁ(V₃²/2 + gΔz)",
            sub: fmt(r.flow, 3) + " × (" + fmt(r.v, 2) + "²/2 + 9.81 × 12) / 1000",
            value: r.watts / 1000,
            unit: "kW",
            digits: 2,
            label: "Shaft input",
            metrics: [
              ["Mass flow", fmt(r.flow, 3) + " kg/s"],
              ["Pump exit", fmt(r.pressure, 1) + " kPa"],
            ],
          };
        },
      },
      {
        title: "Fit the stern nozzle",
        goal: "Remove the lift. Reach at least 98% of peak thrust at a boat speed of 10 m/s.",
        input: "Nozzle bore",
        unit: "mm",
        min: 10,
        max: 34,
        step: 0.1,
        start: 28,
        hold: 2,
        limit: 50,
        law: "F = ṁ(Vⱼ − U)",
        target: "≥ 98% of peak",
        hint: "With equal pressures, use Ẇ = ṁ(Vⱼ² − U²)/2 and ṁ = ρAVⱼ. Enlarge a narrow port to pass more mass. After the flow cap, a larger port only slows the jet.",
        explain:
          "The boat takes in moving water. Net thrust is the difference in momentum flow. Once the pump hits its delivery limit, a bypass absorbs any surplus shaft power.",
        solve(x, [bench]) {
          const r = pump(bench.rpm, x, 0, 10),
            eff = r.force / r.peak,
            ok = eff >= 0.98;
          return {
            ...r,
            ok,
            direction: ok ? 0 : r.limited ? -1 : 1,
            sub: fmt(r.flow, 3) + " × (" + fmt(r.v, 2) + " − 10)",
            value: r.force,
            unit: "N",
            digits: 1,
            label: "Net thrust",
            metrics: [
              ["Peak", fmt(r.peak, 1) + " N"],
              ["Thrust achieved", fmt(100 * eff, 2) + "%"],
            ],
          };
        },
      },
    ],
  };
  globalThis.ExamCases.push(C);
  const gates = [0, -5.6, 4.5, 7, -5, 1].map((x, i) => ({ x, d: 35 * (i + 1), gate: true })),
    rocks = [
      { x: 4.6, d: 54 },
      { x: -5, d: 90 },
      { x: -1.5, d: 126 },
      { x: 7, d: 161 },
      { x: -7, d: 193 },
    ],
    objects = [...gates, ...rocks].sort((a, b) => b.d - a.d),
    deadline = 22,
    span = 3.25;
  function run(history) {
    const tune = history[1];
    return {
      rpm: tune.rpm,
      bore: tune.d,
      x: 0,
      vx: 0,
      d: 0,
      u: 0,
      t: 0,
      E: 312000,
      bump: -9,
      tag: -9,
      index: 0,
      hits: 0,
      strikes: 0,
      inletU: 0,
      flow: 0,
      force: 0,
      v: 0,
      stop: null,
      tagged: false,
    };
  }
  function step(s, dt, axis) {
    if (s.stop) return;
    const p = pump(s.rpm, s.bore, 0, s.u),
      on = clamp(s.E / (dt * p.watts));
    s.inletU = p.u;
    s.force = p.force * on;
    s.flow = p.flow * on;
    s.v = p.v;
    s.E = Math.max(0, s.E - dt * p.watts);
    s.t += dt;
    const old = s.d,
      oldX = s.x;
    s.u = Math.max(0, s.u + (dt * (s.force - 3.1 * s.u * s.u)) / 150);
    s.d += dt * s.u;
    s.vx += (axis * (4 + 0.35 * s.u) - s.vx) * (1 - Math.exp(-dt * 7));
    s.x = clamp(oldX + dt * s.vx, -10, 10);
    let sound = "";
    for (const o of objects)
      if (old < o.d && s.d >= o.d) {
        const offset = Math.abs(oldX + ((s.x - oldX) * (o.d - old)) / (s.d - old) - o.x);
        if (o.gate) {
          s.index++;
          s.tag = s.t;
          s.tagged = offset <= span;
          s.offset = offset;
          if (s.tagged) s.hits++;
          sound = s.tagged ? "sync" : "miss";
        } else if (offset < 1.65) {
          s.u *= 0.58;
          s.strikes++;
          s.bump = s.t;
          sound = "warn";
        }
      }
    if (s.d >= 210 || s.t >= deadline - 1e-8) {
      const win = s.d >= 210 && s.hits >= 4 && s.t <= deadline + 1e-8;
      const tip =
        s.hits < 4 && s.d >= 210
          ? "Turn toward each lit gate as soon as you clear the last one."
          : s.rpm > 3100
            ? "High rpm drained the power pack early. Back off toward 16 kW."
            : s.rpm < 2950
              ? "Restore the tower flow before launching."
              : Math.abs(s.bore - 20) > 1
                ? "Tune the nozzle near peak thrust."
                : "Avoid red buoys to preserve speed.";
      s.stop = {
        time:s.t, readings:{"Gates":s.hits,"Buoy hits":s.strikes,"Distance (m)":Math.min(210,s.d)},
        win,
        reason:
          s.hits +
          "/6 gates · " +
          Math.min(210, Math.round(s.d)) +
          " m in " +
          fmt(s.t, 1) +
          " s · " +
          s.strikes +
          (s.strikes===1?" buoy hit. ":" buoy hits. ") +
          (win ? "Beacon recovered." : tip),
        score: Math.max(
          0,
          Math.min(
            1000,
            120 * s.hits + Math.round(180 * clamp(s.d / 210) + 100 * clamp((22 - s.t) / 3)) - s.strikes * 35,
          ),
        ),
      };
    }
    return sound;
  }
  // Shared vector drawing utilities. Cutaway and pilot view have independent scales.
  function brushes(c) {
    const path = (p, fill, line, w = 1) => {
      c.beginPath();
      for (const [x, y] of p) c.lineTo(x, y);
      if (fill) {
        c.closePath();
        c.fillStyle = fill;
        c.fill();
      }
      if (line) {
        c.strokeStyle = line;
        c.lineWidth = w;
        c.stroke();
      }
    };
    const rect = (x, y, w, h, k) => {
      c.fillStyle = k;
      c.fillRect(x, y, w, h);
    };
    const dot = (x, y, r, k) => {
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fillStyle = k;
      c.fill();
    };
    const grad = (y, h, ...colors) => {
      const g = c.createLinearGradient(0, y, 0, y + h);
      colors.forEach((k, i) => g.addColorStop(i / (colors.length - 1), k));
      return g;
    };
    const text = (s, x, y, k = "#ffffff", size = 16, align = "center", weight = 600) => {
      c.fillStyle = k;
      c.font = weight + " " + size + "px Arial, sans-serif";
      c.textAlign = align;
      c.fillText(s, x, y);
    };
    return { path, rect, dot, grad, text };
  }
  const teal = "#72f7e3",
    gold = "#ffb172";
  globalThis.drawBoat = function (c, _, i, r, t) {
    c.save();
    const { path, rect, dot, grad, text } = brushes(c);
    const field=c.canvas.closest?.(".op")?.querySelector("#command");
    const blank=field&&(!field.value||field.getAttribute("aria-invalid")==="true");
    const steel = (y, h) => grad(y, h, "#2a4651", "#b1c0ca", "#f9feff", "#586c7b", "#263440", "#7892a8"),
      water = (y, h) => grad(y, h, "#103a56", "#148bb2", "#174764"),
      face = i ? 205 : 116,
      radius = r.d * 0.7;
    rect(0, 0, 760, 390, grad(0, 390, "#0d1c26", "#071116"));
    for (let x = 0; x < 760; x += 32) rect(x, 0, 1, 390, "#99d7ed09");
    for (let y = 0; y < 390; y += 32) rect(0, y, 760, 1, "#99d7ed09");
    if (!i) {
      rect(28, 201, 143, 105, water(201, 115));
      rect(28, 200, 143, 2, teal);
      for(let k=0;k<11;k++){
        const x=34+(10*k+t*r.pipe*4)%102;
        rect(x,206+Math.sin(t*2+4*k)*2,6+(k%5)*4,1,"#a2f2ff9d");
      }
      path(
        [
          [28, 158],
          [28, 307],
          [171, 307],
          [171, 188],
        ],
        null,
        "#658191",
        5,
      );
      path(
        [
          [405, 116],
          [405, 205],
        ],
        null,
        gold,
        1.5,
      );
      for (const y of [116, 205]) rect(397, y, 17, 1.5, gold);
      text("12 m", 377, 165, gold, 16);
    } else {
      const coat=globalThis.Finishes?.get(2);
      const hull=coat?.id?coat.body:"#cfdae6", line=coat?.id?coat.accent:"#ff792e";
      rect(0, 206, 760, 102, grad(206, 102, "#124362", "#0b2032", "#071116"));
      for(let k=0;k<31;k++) {
        const x=(k*121+t*117)%810-50;
        rect(x,214+k*2.91,8+k%7*5,1.2,k%3?"#4093b670":"#7fffea90");
      }
      path(
        [
          [22, 168],
          [103, 137],
          [168, 134],
          [249, 79],
          [287, 69],
          [371, 69],
          [462, 126],
          [565, 134],
          [580, 204],
          [540, 230],
          [108, 231],
        ],
        grad(68,164,hull,"#1a303e","#0a1924"),
        hull,
        2,
      );
      path(
        [
          [185, 131],
          [254, 83],
          [278, 78],
          [364, 78],
          [442, 127],
        ],
        grad(78,56,"#446782","#122739","#09101d"),
        "#688599",
        3,
      );
      path([[195,129],[256,86],[278,80],[306,80],[252,129]],"#bceaff20");
      path([[356,78],[382,128],[369,128],[349,78]],hull);
      path([[25,168],[148,132],[564,130],[567,141],[147,143]],line);
      path([[25,168],[150,146],[563,146]],null,hull,2);
      for(let j=0;j<5;j++)path([[448+12*j,111],[480+12*j,119]],null,"#73899a",3);
      path([[458,123],[483,122],[518,87],[549,87],[530,129]],hull);
      path([[473,122],[519,89],[533,89],[503,125]],"#111f2d");
      path([[507,88],[560,88],[557,81],[514,81]],line);
      rect(558,146,6,20,"#ff644d");
    }
    const tube = [
      [i ? 108 : 86, i ? 248 : 245],
      [165, i ? 205 : 245],
      [202, 205],
      [456, 205],
      [480, face],
      [516, face],
    ];
    c.lineJoin = "round";
    path(tube, null, steel(168, 88), 78);
    path(tube, null, water(161, 123), 56);
    path(
      [
        [509, face - 37],
        [550, face - 37],
        [588, face - radius - 7],
        [615, face - radius - 7],
        [615, face + radius + 7],
        [588, face + radius + 7],
        [550, face + 37],
        [509, face + 37],
      ],
      steel(face - 38, 76),
    );
    path(
      [
        [508, face - 28],
        [550, face - 28],
        [588, face - radius],
        [616, face - radius],
        [616, face + radius],
        [588, face + radius],
        [550, face + 28],
        [508, face + 28],
      ],
      water(face - 33, 66),
    );
    for (const x of [351, 433, 520]) {
      let y = x === 520 ? face : 205;
      rect(x, y - 43, 10, 86, steel(y - 43, 86));
    }
    path(
      [
        [615, face - radius],
        [740, face - radius * 1.7],
        [740, face + radius * 1.7],
        [615, face + radius],
      ],
      "#3acbef44",
    );
    for (let k = 0; k < 80; k++) {
      const f = (k * 0.17831 + t * r.v * 0.022) % 1,
        x = 615 + f * 130;
      rect(
        x,
        face + Math.sin(k * 31) * (radius - 1) * (1 + f * 0.6),
        3 + (k % 13),
        1.6,
        k % 3 ? "#b7fff5cc" : "#6adbff",
      );
    }
    // Follow the inlet, riser and nozzle. The same volume rate passes
    // each section. Water accelerates through the narrowing outlet.
    const points=[...tube,[550,face],[588,face],[615,face]];
    for(let j=1;j<points.length;j++) {
      const [ax,ay]=points[j-1], [bx,by]=points[j], L=Math.hypot(bx-ax,by-ay);
      const widen=j<7?28:radius;
      const speed=j<7?r.pipe*12:Math.min(r.v*6,350);
      c.save();c.translate(ax,ay);c.rotate(Math.atan2(by-ay,bx-ax));
      for(let k=0;k<Math.ceil(L/5.5);k++) {
        const x=(k*42.31+t*speed)%L;
        const half=j===7?28+(widen-28)*x/L:widen;
        const y=Math.sin(k*31.69+j*17)*Math.max(1,half-4);
        const len=Math.min(L-x,5+speed*.045);
        rect(x,y,len,1.5,k%2?"#b3ffef":"#72ddffac");
      }
      c.restore();
    }
    for (const [rad, k] of [
      [83, steel(122, 166)],
      [74, "#192f3c"],
      [66, "#76ddfa"],
      [63, "#164060"],
    ])
      dot(256, 205, rad, k);
    for (let j = 0; j < 12; j++) {
      let a = (tau * j) / 12;
      dot(256 + 78 * Math.cos(a), 205 + 78 * Math.sin(a), 3, "#223440");
      c.save();
      c.translate(256, 205);
      c.rotate(a + (t * r.rpm) / 750);
      path(
        [
          [10, -9],
          [46, -20],
          [61, -6],
          [48, -9],
          [11, 6],
        ],
        grad(-20, 26, "#aa7231", "#ffc778", "#93512f"),
        "#ffe4a5",
        1,
      );
      c.restore();
    }
    dot(256, 205, 20, steel(185, 40));
    dot(256, 205, 8, "#344851");
    text(i ? "Stern nozzle" : "Tower pump", 26, 36, teal, 17, "left");
    text(i ? "Level discharge   •   U = 10 m/s" : "Reservoir   •   100 kPa", 730, 36, "#dcebf0", 17, "right");
    text("Ø " + (i&&blank?"—":fmt(r.d, 1)) + " mm", i?635:595, i ? 110 : face - 53, gold, 17);
    if (!i) text("100 kPa", 670, face + 44, "#c9dbe7", 16);
    rect(24, 319, 712, 1, "#87a9bb66");
    for (const [j, title, value] of [
      [0, "Drive", fmt(r.watts / 1000, 2) + " kW"],
      [1, "50 mm pipe", fmt(r.pipe) + " m/s"],
      [2, "Jet speed", fmt(r.v) + " m/s"],
      [3, "Water flow", fmt(r.flow) + " kg/s"],
    ]) {
      text(title, 106 + j * 182, 343, "#9fbac7", 15);
      text(blank&&(!i||j>0)?"—":value, 106 + j * 182, 371, teal, 20);
    }
    c.restore();
  };
  // The Lite path draws the same bridge spans, lights and buoy positions
  // directly on the canvas. No WebGL context or network assets required.
  function paint(c, s, w, h, eco, clock, after) {
    const { path, rect, dot, grad, text } = brushes(c),
      profile=Math.min(1,(after||0)/1.7),
      bottom=!!after&&matchMedia("(max-width:730px) and (orientation:portrait)").matches,
      rise=bottom?profile:0,
      H=h*(.31-.14*rise), Y=h*(.732-.394*rise), F=Math.min(w*1.39,h*1.025),
      z0=Math.max(7.8,F*3.52/(Y-H)),
      X=w*(.5-(bottom?0:.198)*profile);
    const rand=i=>{const m=Math.sin(i*128.671+4)*1739.234;return m-Math.floor(m)};
    function project(x,d) {
      const q=F/Math.max(.8,d-s.d+z0);
      return [X+(x-s.x)*q,H+(Y-H)*z0*q/F,q];
    }
    const sun=X+.068*w-s.x*1.2;
    rect(0,0,w,H+2,grad(0,H,"#3b456e","#a57792","#ff9d73","#ffbd8b"));
    const glow=c.createRadialGradient(sun,H*.66,0,sun,H*.66,H*.81);
    glow.addColorStop(0,"#fff8c2fa");glow.addColorStop(1,"#ff975200");
    rect(0,0,w,H,glow);
    dot(sun,H*.66,H*.128,"#fffadc");
    for(let layer=0;layer<3;layer++){
      const points=[[0,H]];
      for(let j=0;j<=86;j++){
        const x=j/86,y=(1-Math.abs(.5-x)*(.81+Math.sin(23*x)*.31+rand(j)*.68)-.29+.096*layer)*H;
        points.push([x*w,y]);
      }
      points.push([w,H]);
      path(points,grad(0,H,...[["#8b7ba5","#e4968a"],["#6e6799","#c38789"],["#243c64","#a8798e"]][layer]));
    }
    rect(0,H,w,h-H,grad(H,h-H,"#a58184","#406780","#1d475f","#10283e"));
    // Rippling horizon reflection. Each strip reads only from the sky.
    c.save();
    c.globalAlpha=.52;c.translate(0,2*H);c.scale(1,-1);
    const scale=c.getTransform().a;
    c.drawImage(c.canvas,0,0,w*scale,H*scale,0,0,w,H);
    c.restore();
    const front=s.d-5;
    for(let j=28;j>=0;j--){
      const d=11*j;
      if(d<front)break;
      for(const side of [-1,1]){
        const d0=d-6,d1=d+6;
        const projectSide=(x,y,d)=>{
          const [u,v,q]=project(x*side,d);return [u,v-y*q];
        };
        function slab(x,y,a,b,col){
          path([projectSide(x,a,d0),projectSide(x,a,d1),projectSide(x,b,d1),projectSide(x,b,d0)],col);
          path([projectSide(x,a,d0),projectSide(y,a,d0),projectSide(y,b,d0),projectSide(x,b,d0)],"#101f36");
        }
        const e=rand(j*3+side*7),x=25+14*e,m=10+25*rand(side*4+j*13);
        slab(x,x+12,0,m,["#23324e","#43354a","#2d3346","#263146"][j%4]);
        slab(x-.05,x+12,m-.21,m,"#c6d9e7");
        const [u,v,q]=project(x*side,d0);
        if(u>-q*16&&u<w+q*16)for(let k=1;k<m;k+=1.65){
          const length=8+rand(j)*3, y=v-k*q;
          if(y<0)break;
          rect(u-side*.025*q,y,side*length*q,.13*q,"#2f4054");
          for(let a=0;a<6;a++){
            const r=rand(j+k*7+a*88);
            if(r<.25)continue;
            rect(u+(a+.21)*side*1.72*q,y+.2*q,side*1.15*q,.52*q,r<.34?"#ffd4a4ba":"#55748fa9");
          }
        }
        if(j%4){
          slab(20,27,1.5,7.7,"#192736");
          slab(19.93,27,7.16,7.62,"#a9b9cf");
          slab(19.81,27,5.52,5.62,"#79f8ea");
          slab(19.91,27,2.3,2.44,"#708697");
        }
        slab(16.75,21,0,1.62,"#1a293c");
        slab(16.64,21,1.29,1.38,"#92f9e9");
        const [a,b,g]=project(12.28*side,d);
        rect(a-.175*g,b-.38*g,.35*g,.41*g,"#192633");
        rect(a-.085*g,b-.98*g,.17*g,.68*g,"#7f94ac");
        rect(a-.11*g,b-1.05*g,.22*g,.24*g,"#c5fff6");
        rect(a-.07*g,b,.14*g,.82*g,"#8ac5d977");
      }
    }
    for(const [z,hb] of [[248,10],[106,8.35]]){
      if(z<front)continue;
      const [u,v,q]=project(0,z);
      const color=grad(v-(hb+18)*q,20*q,"#c8c6cd","#475e75");
      rect(0,v-(hb+.72)*q,w,q,color);
      rect(0,v-(hb+.5)*q,w,.1*q,teal);
      for(const sign of [-1,1]){
        const x=u+sign*q*19;
        path([[x-1.1*q,v],[x-.47*q,v-(hb+18)*q],[x+.47*q,v-(hb+18)*q],[x+1.1*q,v]],color);
        for(let j=-9;j<=9;j+=1)if(j){
          path([[x,v-(hb+17-Math.abs(j)*.45)*q],[x+j*2.02*q,v-(hb+.58)*q]],null,"#41536c",Math.max(.66,.087*q));
        }
        dot(x,v-(hb+18)*q,.18*q,"#ff835d");
      }
    }
    // Reflect waterfront silhouettes into long bands, then break them with
    // short wave highlights whose texture is anchored to world distance.
    const surface=c.marinaSky||(c.marinaSky=document.createElement("canvas"));
    const sy=c.getTransform().a;
    if(surface.width!==c.canvas.width||surface.height!==Math.ceil(H*sy)){
      surface.width=c.canvas.width;surface.height=Math.ceil(H*sy);
    }
    surface.getContext("2d",{willReadFrequently:true}).drawImage(c.canvas,0,0);
    c.save();c.globalAlpha=.32;
    for(let j=0;j<76;j++){
      const y=j/76, lh=H*(1-y);
      c.drawImage(surface,0,lh*sy,w*sy,Math.max(1,H/78*sy),Math.sin(j*4+clock*3)*3,H+y*H*1.57,w,1.57*H/76+.8);
    }
    c.restore();
    for(let j=0;j<(eco?1450:2400);j++){
      const u=rand(j)*w,k=(rand(j+114)+s.d*.001+clock*.003)%1;
      const f=k*k;
      const shimmer=Math.abs(u-sun)<12+rand(j+233)*f*w*.38;
      const x=u+Math.sin(j+clock*2)*2;
      rect(x,H+f*(h-H),f*21+2,.67+f*2,shimmer?(j%2?"#ffdb97c9":"#ffe0ab7c"):(j%2?"#7cc3e855":"#09243977"));
    }
    for(let i=0;i<180;i++){
      const dz=(220+i*.831-s.d+80)%69;
      const [x,y,q]=project((rand(i)-.5)*31,s.d+dz-2.9);
      rect(x,y,.28*q,.016*q,"#97e6f86d");
    }

    const next = gates[s.index] || gates[5];
    for (const o of objects) {
      if (after || o.d < s.d - 1.15 || o.d > next.d + 56) continue;
      let [x, y, q] = project(o.x, o.d);
      c.save();
      c.translate(x, y);
      c.scale(q, q);
      const k = o.gate ? teal : "#ff6438";
      if (o.gate) {
        c.globalAlpha = o === next ? 1 : 0.45;
        rect(-span, -2.72, 2 * span, 2.72, "#69ffda1a");
        rect(-span, -2.77, span * 2, 0.12, k);
        rect(-span, 0, span * 2, 0.045, k);
        rect(-0.87, -3.48, 1.74, 0.69, "#08232e");
        c.scale(0.01, 0.01);
        text(o === gates[5] ? "SOS" : "0" + (gates.indexOf(o) + 1), 0, -298, k, 49);
        c.scale(100, 100);
      }
      for (const u of o.gate ? [-span, span] : [0]) {
        const scale = o.gate ? 1 : 1.35;
        c.save();
        c.translate(u, Math.sin(clock * 4 + o.d) * 0.045);
        c.scale(scale, scale);
        rect(-0.32, 0.04, 0.64, 1.42, o.gate ? "#58fbe43c" : "#ff592b90");
        path(
          [
            [-0.53, 0],
            [-0.31, -0.88],
            [0.31, -0.88],
            [0.53, 0],
          ],
          k,
          "#092633",
          0.035,
        );
        rect(-0.39, -0.51, 0.78, 0.17, "white");
        rect(-0.51, -0.13, 1.02, 0.16, "#0e202a");
        if (o.gate) {
          rect(-0.065, -2.76, 0.13, 1.9, k);
          dot(0, -2.7, 0.13, "white");
        } else {
          rect(-0.075, -1.67, 0.15, 0.8, "#363740");
          dot(0, -1.76, 0.4, k);
          rect(-0.28, -1.82, 0.56, 0.12, "white");
        }
        c.restore();
      }
      c.restore();
    }
    const steer=s.vx/9, sw=Math.min(w*.38,h*.32);
    const paint=globalThis.Finishes?.get(2);
    const body=paint?.id?paint.body:"#e9f3fa",
      stripe=paint?.id?paint.accent:"#ff760d", edge=paint?.id?paint.trim:"#142536";
    const speed=clamp(s.u/11);
    c.save();
    c.translate(X,Y+Math.sin(clock*4)*1.5);
    c.scale(sw/224,sw/224);
    // Outboard strake wash stays when the pack cuts out. The nozzle plume stops.
    if(speed>.01){
      for(const side of [-1,1]){
        c.save();c.scale(side,1);c.globalAlpha=speed*.7;
        const push=steer*side*55;
        path([[82,-19],[100,-27],[320+push,218],[160+push,218]],
          grad(-25,230,"#f7fffdc7","#d2faffdd","#92dae855"));
        for(let i=0;i<160;i++){
          const f=(rand(i)+clock*(.22+.12*s.u))%1;
          const x=89+f*(54+rand(i+37)*168+push)+(rand(i+18)-.5)*37;
          dot(x,-26+f*228+rand(i+72)*20,1+6*rand(i+97),i%3?"#deffff8b":"#a8e6f372");
        }
        c.restore();
      }
    }
    c.rotate(steer*.098);
    const dark=grad(-105,110,"#3d576c","#253b4d","#111e2e","#0b1624");
    const shadow=grad(-106,135,"#ffffff26","#ffffff05","#3e556745","#141f2d7e");
    const outline=[[-87,15],[-87,-46],[-56,-76],[56,-76],[87,-46],[87,15]];
    path(outline,body,"#12212a",2);path(outline,shadow);
    path([[-83,0],[-76,-44],[76,-44],[83,0]],edge);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      const pod=[[59,-62],[68,-70],[96,-34],[102,-6],[98,31],[75,31],[68,8]];
      path(pod,body,"#121d2c",2);path(pod,shadow);
      path([[69,-55],[76,-54],[95,-2],[75,-2]],stripe);
      rect(75,4,24,24,dark);
      for(let n=0;n<3;n++)rect(77,6+6*n,20,3,n?"#ff5749":"#9cfff1");
      path([[63,-13],[65,-55],[71,-46],[75,-14]],"#0f2532");
      for(let n=0;n<5;n++)rect(65,-44+n*6,6,2,"#6a8495");
      c.restore();
    }
    path([[-65,-22],[-48,-87],[48,-87],[65,-22]],grad(-89,89,"#31506a","#122d46","#06162c"),body,4);
    path([[-48,-87],[-32,-100],[32,-100],[48,-87]],body);
    path([[-48,-88],[-13,-87],[-33,-22],[-64,-22]],"#a8cee41a");
    rect(-13,-101,26,13,dark);rect(-5,-101,10,13,stripe);
    rect(-98,-21,196,9,edge);rect(-101,-13,202,2,teal);
    rect(-7,-21,14,8,stripe);
    rect(-74,-5,148,34,"#0a1726");
    rect(-75,-6,150,3,"#ff5541");
    text("V E C T O R",0,11,"#e7f6ff",11);
    for(const sgn of [-1,1])for(let k=0;k<5;k++)
      rect(sgn*(46+5*k),2,2,17,"#677a85");
    const steel=grad(12,48,"#cfe0dd","#8998a3","#38495b","#abb6bd");
    dot(0,33,22,"#09141e");dot(0,35,20,steel);
    dot(0,36,16,"#9c7144");dot(0,37,14,"#263443");
    dot(0,39,12,"#101a28");
    if(speed>.01&&s.E>0){
      c.globalAlpha=clamp(speed*2);
      path([[-9,41],[-42,222],[41,222],[9,41]],grad(41,181,"#8ee3f688","#e2ffffff","#70d5f377"));
      for(let n=0;n<89;n++){
        const f=(rand(n)+clock*1.65)%1;
        dot((rand(n+72)-.5)*(22+84*f),41+f*201,rand(n+24)*5+.5,"#d9ffffaa");
      }
    }
    c.restore();
  }

  globalThis.boatTrial = function (el, { history, onEnd, paused = () => false, quality }) {
    const s = run(history),
      root = document.createElement("div"),
      events = new AbortController(),
      keys = new Set();
    const listen = (e, n, fn) => e.addEventListener(n, fn, { signal: events.signal }),
      $ = (q) => root.querySelector(q),
      sound = (n) => globalThis.Radio?.ping(n);
    root.className = "vf jf14";
    root.innerHTML = `<canvas aria-label="Jetfoil course"></canvas>
      <section class="vfData"><small>Launch thrust</small><b></b><span></span><div class="vfBar"><i></i></div><em></em></section>
      <section class="vfData vfGoal"><small class="vfEvent" role="status">To beacon</small><b></b><div class="vfGauge">${gates.map(() => "<i></i>").join("")}</div><em></em><span></span></section>
      <div class="vfCue" role="status"></div>
      <div class="vfDeck"><small>Steer</small><button data-turn="-1">A ←</button><button data-turn="1">D →</button><output><strong></strong> m/s &nbsp; <span></span><b></b></output></div>
      <aside class="vfIntro"><h2>Reach the beacon</h2>Steer through 4 of 6 gates and cover 210 m in 22 s. Striped buoys cost 42% of your speed.<strong></strong><button>Launch · W</button></aside>`;
    el.append(root);
    let cv=$("canvas"), marina=null, c=null;
    // Never request 2D on the racing canvas before trying WebGL. A lost or
    // unavailable context falls back to the same course, clock and controls.
    function fallback(){
      const next=cv.cloneNode(false),old=marina;
      cv.replaceWith(next);
      marina=null;
      old?.dispose();
      cv=next;
      c=cv.getContext("2d",{alpha:false,willReadFrequently:true});
    }
    try {marina=globalThis.createMarina?.(cv,quality,gates,rocks,span)}
    catch (err) { console.warn("Jetfoil switched to Lite",err); }
    if(!marina)fallback();
    else cv.addEventListener("webglcontextlost",()=>{
      if(marina&&!dead)fallback();
    },{once:true});
    const launchPoint={...pump(s.rpm,s.bore,0),inletU:0},
      bottomPanel=matchMedia("(max-width:730px) and (orientation:portrait)");
    let clock=0,glide=null,after=0;
    const panels = root.querySelectorAll("section b"),
      labels = root.querySelectorAll("span"),
      mark = $(".vfCue"),
      lamps = root.querySelectorAll(".vfGauge i"),
      eco = quality === "eco" || quality === "lite";
    $("aside strong").textContent = history.every((r) => r.ok)
      ? ""
      : "Off target · low thrust or early power loss likely.";
    let raf = 0,
      last = 0,
      dead = false,
      start = false,
      lastTone = -10;
    function launch() {
      if (!paused() && !start) {
        start = true;
        last = 0;
        $("aside").remove();
        $(".vfData small").textContent="Waterjet thrust";
        sound("ready");
      }
    }
    listen($("aside button"), "click", launch);
    listen(window, "keydown", (e) => {
      if (paused() || e.ctrlKey || e.altKey || e.metaKey) return;
      const key = e.key.toLowerCase();
      if (["w", "arrowup", "arrowleft", "arrowright", "a", "d"].includes(key)) {
        e.preventDefault();
        if (key === "w" || key === "arrowup") launch();
        keys.add(key);
      }
    });
    listen(window, "keyup", (e) => keys.delete(e.key.toLowerCase()));
    listen(window, "blur", () => keys.clear());
    for (const b of root.querySelectorAll("[data-turn]")) {
      const key = b.dataset.turn === "1" ? "d" : "a";
      listen(b, "pointerdown", (e) => {
        if (paused()) return;
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        keys.add(key);
      });
      for (const k of ["pointerup", "pointercancel", "lostpointercapture"])
        listen(b, k, () => keys.delete(key));
    }
    function cleanup() {
      if (dead) return;
      dead = true;
      events.abort();
      cancelAnimationFrame(raf);
      marina?.dispose();
      root.remove();
    }
    function tick(t) {
      if (dead) return;
      let dt = last ? clamp((t - last) * 0.001, 0, 0.15) : 0;
      last = t;
      if (paused() || document.hidden) {
        keys.clear();
        last = 0;
        raf = requestAnimationFrame(tick);
        return;
      }
      const elapsed=dt;
      clock+=dt;
      const axis =
        Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
      if (start)
        while (dt > 0 && !s.stop) {
          const delta = Math.min(dt, 1 / 60),
            ping = step(s, delta, axis);
          dt -= delta;
          if (ping) {
            if (ping === "sync" || ping === "miss") {
              const lamp = lamps[s.index - 1];
              lamp.className = s.tagged ? "pass" : "miss";
              lamp.textContent = s.tagged ? "✓" : "×";
            }
            if (ping === "warn") lastTone = s.t;
            if (!s.stop) sound(ping === "sync" && s.offset < 0.8 ? "perfect" : ping);
          }
        }
      if(s.stop&&!glide){
        // Retain the scene, but disconnect controls and report exactly once.
        // The launch battery and scored result belong to s, never to this glide.
        glide={...s,E:0};
        events.abort();
        keys.clear();
        for(const node of root.children)if(node!==cv)node.style.display="none";
        onEnd(s.stop);
        if(dead)return;
      }
      if(glide){
        after+=elapsed;
        glide.u*=Math.exp(-elapsed*.276);
        glide.vx*=Math.exp(-elapsed*3);
        glide.x=clamp(glide.x+elapsed*glide.vx,-10,10);
        glide.d+=elapsed*glide.u;
        glide.t+=elapsed;
      }
      const w=cv.clientWidth,h=cv.clientHeight,display=glide||s;
      if (!w || !h) {
        raf = requestAnimationFrame(tick);
        return;
      }
      if(!start){
        const intro=$("aside"),compact=bottomPanel.matches&&h>480;
        intro.style.top=compact?"121px":"";
        intro.style.transform=compact?"translateX(-50%)":"";
      }
      if(marina)marina.draw(display,w,h,clock,after);
      else {
        const scale=Math.min(eco?1:1.5,devicePixelRatio||1);
        if (cv.width!==Math.round(w*scale)||cv.height!==Math.round(h*scale)){
          cv.width=Math.round(w*scale);
          cv.height=Math.round(h*scale);
        }
        c.setTransform(scale,0,0,scale,0,0);
        paint(c,display,w,h,eco,clock,after);
      }
      if(glide){
        raf=requestAnimationFrame(tick);
        return;
      }
      const dx=gates[s.index].x-s.x-s.vx/7;
      const cue=Math.abs(dx)<1.4?"On line":dx<0?"A ←":"D →";
      if (start) globalThis.Radio?.vehicle?.("boat", s.u, s.E > 0 ? (s.rpm / 3000) ** 3 : 0);
      const nozzle=s.t?s:launchPoint;
      panels[0].textContent = Math.round(nozzle.force) + " N";
      $(".vfData em").classList.toggle("vfHot", s.E < 50000);
      labels[0].textContent = "F = ṁ (Vⱼ − U)";
      $(".vfBar i").style.width = s.E / 3120 + "%";
      $(".vfBar i").style.background = s.E < 50000 ? "#ffbd76" : "#7cf1dc";
      $(".vfData em").textContent = fmt(s.E / 1000, 1) + " kJ left";
      panels[1].textContent = Math.ceil(210 - s.d) + " m";
      lamps[s.index].className = "next";
      const event = $(".vfEvent");
      if (event.dataset.gate !== String(s.index)) {
        event.dataset.gate = s.index;
        if (s.index) {
          event.dataset.result = s.tagged ? "pass" : "miss";
          event.textContent = !s.tagged
            ? "Missed by " + (Math.ceil((s.offset - span) * 10) / 10).toFixed(1) + " m"
            : s.offset < 0.8
              ? "Dead center"
              : "Gate " + s.index + " clear";
        }
      }
      if (s.t - s.tag > 1.25 && event.dataset.result) {
        delete event.dataset.result;
        event.textContent = "To beacon";
      }
      $(".vfGoal em").textContent =
        s.hits +
        " clear · " +
        (s.hits >= 4 ? "goal met" : s.index - s.hits > 2 ? "goal missed" : 4 - s.hits + " needed");
      $(".vfGoal span").textContent = fmt(deadline - s.t, 1) + " s left";
      $("output strong").textContent = fmt(s.u, 1);
      $("output span").textContent =
        w < 600 ? "F = " : fmt(nozzle.flow, 2) + " × (" + fmt(nozzle.v, 1) + " − " + fmt(nozzle.inletU, 1) + ") = ";
      $("output b").textContent = Math.round(nozzle.force) + " N";
      $("output b").classList.toggle("vfHot", s.E === 0);
      for (const b of root.querySelectorAll("[data-turn]"))
        b.classList.toggle("active", Number(b.dataset.turn) === axis);
      // Use the same coast prediction as the direction cue. The full 3.25 m aperture counts.
      const releaseX = s.x + s.vx / 7;
      const hazard = rocks.find(
        (o) => o.d > s.d && o.d - s.d < s.u * 1.15 && Math.abs(o.x - releaseX) < 1.65,
      );
      const obstacleDir = hazard && (gates[s.index].x < hazard.x ? "A ←" : "D →");
      const left = gates[s.index].d - s.d,
        late = left < Math.max(s.u, 3) && Math.abs(gates[s.index].x - releaseX) > span;
      const alert = hazard
        ? obstacleDir + " · Buoy ahead"
        : s.t - s.bump < 0.75
          ? "Buoy hit · −42% speed"
          : late
            ? cue + " · Gate at risk"
            : s.E <= 0
              ? "Pack empty · coasting"
              : s.E < 50000 && 210 - s.d > s.u * 3
                ? "Low power · dodge buoys"
                : "";
      if (start && alert && s.t - lastTone > 3) {
        sound("warn");
        lastTone = s.t;
      }
      mark.classList.toggle("warning", !!alert);
      mark.hidden = !start;
      const direction = cue === "On line" && axis ? "Release steering" : cue;
      const primary = hazard || late || s.t - s.bump < 0.75;
      const message = primary ? alert : direction;
      if (mark.textContent !== message) mark.textContent = message;
      mark.dataset.detail = primary ? "" : alert || Math.ceil(left) + " m";
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return cleanup;
  };
  if (typeof module !== "undefined" && module.exports) module.exports = { C, pump, run, step, gates };
})();
