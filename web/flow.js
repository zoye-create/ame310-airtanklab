/* Assembly cutaways are qualitative previews. A fitted component can be
   inspected on its own. A continuous path requires adjacent fitted parts.
   No mass is transported across the boundaries of the closed-system lifts. */
globalThis.AssemblyFlow = (() => {
  const colors = {
    air: "#61d8f7",
    hot: "#ff8658",
    water: "#4fafff",
    steam: "#cceafa",
    work: "#ffcb73",
    metal: "#8399a9",
    mint: "#6ce8ca",
  };
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b));
  const mix = (a, b, f) => a + (b - a) * f;
  // One path gives a transparent carrier, a bright streamline and a train of
  // short streaks. Dash offset follows arc length even around tight bends.
  function tracer(ctx, clock) {
    return function flow(path, color, width = 12, speed = 85) {
      const stroke = typeof path === "string" ? new Path2D(path) : path;
      const dist = Math.max(26, width * 2.9);
      ctx.save();
      ctx.lineCap = ctx.lineJoin = "round";
      const a = ctx.globalAlpha;
      const pass = (paint, w, opacity) => {
        ctx.globalAlpha = opacity * a;
        ctx.strokeStyle = paint;
        ctx.lineWidth = w;
        ctx.stroke(stroke);
      };
      ctx.setLineDash([]);
      pass(color, width, 0.28);
      pass(color, width * 0.52, 0.56);
      pass(color, Math.max(1, width * 0.14), 0.88);
      for (let i = 2; i >= 0; --i) {
        const length = dist * (0.08 + i * 0.13);
        ctx.setLineDash([length, dist - length]);
        ctx.lineDashOffset = -clock.t * speed + (speed > 0 ? length : 0);
        pass(i ? color : "#f6ffff", Math.min(6, width * (0.29 + i * 0.08)), i ? 0.49 : 0.98);
      }
      ctx.restore();
    };
  }

  function piston({ ctx: c, id, t, on, live, aspect, flow }) {
    const { air, hot, water, steam, work, mint } = colors;
    const engine = id === 13,
      ramp = id === 2,
      wet = id === 3;
    const ang = t * (engine ? 4.4 : 1.76);
    // Keep the pressure on the hot side for the whole crank revolution.
    // A cylinder on stops dwells at the beginning and end of its travel.
    const travel = clamp((0.5 - Math.cos(ang) * 0.5) * (ramp || wet ? 1.5 : 1) - (ramp || wet ? 0.25 : 0));
    const fix = clamp(1000 / 120 / aspect, 0.7, 1.8);
    const head = wet ? 2 : 1;
    const fill = !wet || on[1];
    // Keep the throw circular and the connecting rod rigid in screen space.
    const axle = 860,
      radius = 36,
      length = 438;
    const cx = axle - radius * fix * Math.cos(ang),
      cy = 60 - radius * Math.sin(ang);
    const pin = cx - Math.sqrt(length ** 2 - ((cy - 60) * fix) ** 2);
    // Match 4×, 2× and 1.2× swept gas volumes of the three lift cases.
    const x0 = engine ? 203 : ramp || wet ? 48 : 211;
    const left = engine ? 375 - radius * fix : ramp ? 295 : wet ? 528 : 271;
    const right = engine ? 375 + radius * fix : ramp ? 542 : wet ? 624 : 451;
    const x = engine && on[1] ? pin - 47 : mix(left, right, on[head] ? travel : 0.5);
    const finish = x + 34;
    const caseEnd = wet ? 725 : ramp ? 806 : 534;
    const energy = engine ? hot : wet ? steam : air;
    const steel = c.createLinearGradient(0, 20, 0, 100);
    ["#5a7988", "#d2e9ee", "#668498", "#2c4655", "#83a4b4"].forEach((color, i) =>
      steel.addColorStop(i / 4, color),
    );
    const solid = (col, x, y, w, h) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    };
    const stroke = (d, col, w) => {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke(new Path2D(d));
    };
    const ring = (x, y, r, col, w = 0) => {
      c.beginPath();
      c.ellipse(x, y, r * fix, r, 0, 0, TAU);
      if (w) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.stroke();
      } else {
        c.fillStyle = col;
        c.fill();
      }
    };
    const part = (n, draw) => {
      c.save();
      c.globalAlpha = on[n] ? 1 : 0.28;
      draw(on[n]);
      c.restore();
    };
    c.lineJoin = "round";
    // Cylinder shell, shoulders and stroke markings.
    solid("#0a1721", x0, 19, caseEnd - x0, 82);
    for (const y of [13, 99]) {
      solid(on[0] ? "#7493a6" : "#3a535f", x0 - 4, y, caseEnd - x0 + 8, 8);
      solid(on[0] ? "#d3e3ed" : "#577484", x0 - 4, y, caseEnd - x0 + 8, 1.4);
    }
    for (let i = 0; i <= 20; i++)
      solid("#557889", left + ((right - left) * i) / 20, i % 5 ? 8 : 4, 1.5, i % 5 ? 4 : 8);
    const wall = (center) => {
      solid(steel, center - 10, 9, 20, 102);
      solid("#415c68", center - 7, 12, 3, 96);
      for (const y of [23, 97]) ring(center, y, 3, "#102535");
    };
    part(0, (fitted) => {
      wall(x0 - 8);
      if (engine) {
        // External regulator, then a sealed chamber. No jet through the crown.
        solid(steel, 36, 40, 52, 40);
        solid("#325368", 86, 45, 63, 30);
        solid(steel, 144, 40, 18, 40);
        solid("#7595a2", 162, 50, 26, 20);
        for (let i = 0; i < 4; i++) solid("#192d39", 44 + i * 9, 40, 3, 40);
        if (fitted) {
          flow("M11 60 H183", hot, 15, 98);
          for (let j = 0; j < 4; j++)
            solid(j / 4 < 1 - travel * 0.65 ? work : "#605149", 95 + j * 11, 34, 7, 8);
        }
      }
      if (id === 1) {
        // Charge is sealed during the working stroke. Heat enters through
        // the wall while the same parcel count expands to four times V₁.
        solid(steel, 41, 39, 152, 42);
        solid("#123c52", 50, 47, 93, 26);
        for (let i = 0; i < 4; i++) solid("#455c66", 152 + i * 10, 39, 5, 42);
        if (fitted) {
          for (let j = 0; j < 8; j++) solid(j < 7 ? air : "#385867", 56 + j * 11, 53, 7, 14);
          if (on[1]) {
            for (let j = 0; j < 4; j++) {
              const x = 221 + j * 12;
              c.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.sin(ang));
              stroke(`M${x} 117 V106 l-4 4 m4 -4 l4 4`, hot, 2.5);
            }
            c.globalAlpha = 1;
          }
        }
      }
      if (!fitted) return;
      // Missing rings or crown leave a short unpressurised chamber preview.
      const end = on[head] && fill ? x : wet ? 229 : ramp ? 215 : 247;
      const grad = c.createLinearGradient(x0, 0, end, 0);
      grad.addColorStop(0, engine ? "#f05634" : wet ? "#4589bb" : "#236994");
      grad.addColorStop(0.72, engine ? "#982e27" : wet ? "#255275" : "#143e55");
      grad.addColorStop(1, on[head] && fill ? (engine ? "#ffaf5c" : "#419eba") : "#0a1721");
      solid(grad, x0, 21, end - x0, 78);
      if (wet) {
        for (let i = 0; i < 3; i++) {
          const x = 78 + i * 46;
          flow(`M${x} 115 V100`, hot, 7, 55);
        }
        const surface = 66 + 11 * travel;
        solid("#1566ab", x0, surface, end - x0, 99 - surface);
        solid(water, x0, surface, end - x0, 2);
      }
      // Fixed number of moving parcels. They spread with the gas and stay
      // on the gas side of the piston across the entire stroke.
      for (let i = 0; i < 42; i++) {
        const ux = (i * 0.618034) % 1;
        const uy = wet ? (i * 0.381966 + 1 - ((t * (0.26 + (i % 4) * 0.02)) % 1)) % 1 : (i * 0.295) % 1;
        const px = mix(x0 + 5, end - 5, clamp(ux + 0.046 * Math.sin(t * 3.3 + i * 4.5)));
        const py = wet ? 26 + 68 * uy : 27 + 66 * clamp(uy + 0.11 * Math.sin(t * 3.1 + i * 0.92));
        c.globalAlpha = 0.58 + 0.27 * Math.sin(i + t * 4);
        ring(px, py, wet ? 2.35 : engine ? 1.85 : 2.3, engine ? "#ffe4ad" : "#cdffff");
      }
      c.globalAlpha = 1;
      if (on[head] && fill) {
        c.globalAlpha = 0.48 + 0.42 * Math.max(0, Math.sin(ang));
        for (const dy of [42, 60, 78])
          stroke(`M${x - 31} ${dy} h22 m-8 -5 l8 5 -8 5`, engine ? "#fff0c3" : "#bbfaff", 2.6);
        c.globalAlpha = 1;
      }
    });
    if (ramp || wet) {
      part(wet ? 1 : 0, () => {
        for (const y of [22, 86]) {
          solid(steel, left - 28, y, 28, 12);
          solid("#f6bc6f", left - 4, y, 4, 12);
        }
        if (wet && on[1] && !on[0]) {
          for (let i = 0; i < 4; i++) solid(work, left - 42 - 9 * i, 52, 4, 16);
        }
      });
    }
    part(head, (fitted) => {
      solid(steel, x, 21, 34, 78);
      for (const dx of [4, 11, 27]) solid("#112533", x + dx, 21, 3, 78);
      solid(fitted ? energy : "#9fb8bd", x, 22, 3, 76);
      solid(steel, x + 34, 42, 16, 36);
    });
    if (engine) {
      // Connecting rod, eccentric journal and flywheel.
      const px = on[3] ? cx : axle - radius * fix;
      const py = on[3] ? cy : 60;
      part(3, (fitted) => {
        ring(axle, 60, 53, "#4f7182");
        ring(axle, 60, 48, "#0d2535");
        ring(axle, 60, 43, "#7494a2", 3);
        c.save();
        c.translate(axle, 60);
        c.scale(fix, 1);
        c.rotate(on[3] ? ang : 0);
        for (let i = 0; i < 8; i++) {
          c.rotate(TAU / 8);
          solid("#628697", 14, -3, 28, 6);
          solid(i === 1 && fitted ? work : "#bfe3ec", 44, -4, 7, 8);
        }
        c.restore();
        if (fitted && live) flow(`M${axle + 54 * fix} 60 H985`, work, 10, 92);
        ring(axle, 60, 15, steel);
        ring(axle, 60, 8, "#1b3548");
        stroke(`M${axle} 60 L${px} ${py}`, "#8eabba", 12);
        ring(px, py, 10, steel);
      });
      part(2, (fitted) => {
        const a = on[1] && fitted ? finish + 13 : 513;
        const b = on[3] && fitted ? px : 731;
        const by = !fitted ? 60 : on[3] ? py : 60 + 18 * Math.sin(ang);
        const d = `M${a} 60 L${b} ${by}`;
        stroke(d, "#465d6b", 25);
        stroke(d, steel, 20);
        stroke(d, "#1f3645", 10);
        if (fitted) flow(d, work, 5, 155);
        for (const [i, j] of [
          [a, 60],
          [b, by],
        ]) {
          ring(i, j, 17, "#93aab8");
          ring(i, j, 13, "#162e3d");
          ring(i, j, 6, steel);
        }
      });
    } else if (ramp || wet) {
      const idx = wet ? 3 : 2;
      const stop = wet ? 960 : 810;
      const springStart = wet ? finish + 16 : Math.max(finish + 16, (left + right) / 2 + 50);
      const a = on[head] && on[idx] ? springStart : wet ? 767 : 555;
      part(idx, (fitted) => {
        const pressed = wet || (on[1] && travel >= 0.5);
        solid(steel, a, 26, 12, 68);
        const tail = stop - 16;
        let path = `M${a + 12} 60`;
        for (let i = 0; i < 18; i++) path += ` L${mix(a + 12, tail, (i + 0.5) / 18)} ${i % 2 ? 88 : 32}`;
        path += ` L${tail} 60 H${stop}`;
        stroke(path, "#2c4859", 11);
        stroke(path, steel, 7);
        if (pressed && fitted) stroke(path, work, 3);
        if (wet && fitted) wall(stop);
      });
      if (ramp)
        part(3, (fitted) => {
          wall(stop + 10);
          for (const y of [22, 84]) {
            solid(steel, right + 34, y, stop - right - 34, 14);
            solid("#143246", right + 55, y, stop - right - 55, 4);
            solid(fitted ? work : "#aac1ce", right + 34, y, 6, 14);
          }
          if (fitted) {
            const limit = travel >= 0.99 && on[1];
            for (let i = 0; i < 4; i++) solid(limit ? mint : "#638495", 856 + i * 23, 45, 13, 30);
          }
        });
    } else {
      const side = on[3] ? 707 + 180 * travel : 856;
      part(2, (fitted) => {
        const a = on[head] && fitted ? finish + 14 : 533;
        const b = on[3] && fitted ? side : 723;
        solid(steel, a, 43, b - a, 34);
        solid("#294856", a, 53, b - a, 14);
        if (fitted) flow(`M${a} 60 H${b}`, work, 7, 125);
        wall(caseEnd);
      });
      part(3, (fitted) => {
        wall(side);
        solid(steel, side + 8, 24, 43, 72);
        for (let i = 0; i < 5; i++) solid("#163044", side + 9, 28 + i * 14, 42, 5);
        if (fitted) {
          for (let i = 0; i < 3; i++) stroke(`M${side + 59 + i * 14} 46 l10 14 -10 14`, work, 4);
          if (live) {
            const start = 707,
              span = 180;
            solid("#395865", start, 3, span, 3);
            solid(mint, start, 3, span * travel, 3);
          }
        }
      });
    }
  }

  function attach(canvas, id) {
    const ctx = canvas.getContext("2d");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const clock = {
      ctx,
      id,
      on: [false, false, false, false],
      t: 0,
      since: 0,
      live: false,
      colors,
      aspect: 8,
    };
    clock.flow = tracer(ctx, clock);
    const shell = canvas.parentNode;
    let dirty = true,
      raf,
      last,
      disposed = false,
      focus = -1;
    const lit = [-1, -1, -1, -1];
    const root = canvas.closest(".op");
    // Clip the previews to their own surface. Nothing here advances the
    // mission clock, updates a tune, or consumes a vehicle's stored charge.
    function paint() {
      ctx.save();
      ctx.setTransform(canvas.width / 1000, 0, 0, canvas.height / 120, 0, 0);
      ctx.clearRect(0, 0, 1000, 120);
      for (let j = 0; j < 4; j++) {
        if (j === focus) {
          ctx.fillStyle = "#93dfed12";
          ctx.fillRect(j * 250, 0, 250, 120);
        }
        const age = clock.t - lit[j];
        if (!reduced.matches && lit[j] >= 0 && age < 0.54) {
          const x = 250 * (j + age / 0.54);
          const shine = ctx.createLinearGradient(x - 85, 0, x + 22, 0);
          shine.addColorStop(0, "#6eeccb00");
          shine.addColorStop(0.77, "#6eeccb25");
          shine.addColorStop(1, "#6eeccb00");
          ctx.fillStyle = shine;
          ctx.fillRect(j * 250, 0, 250, 120);
        }
      }
      ctx.save();
      const view = id === 13 || id <= 3 ? piston : id <= 9 ? SteamFlow : AirFlow;
      view(clock);
      ctx.restore();
      ctx.restore();
      dirty = false;
    }
    function frame(now) {
      raf = 0;
      if (disposed || !canvas.isConnected) return;
      const progress = !reduced.matches && clock.on.includes(true);
      if (progress && !document.hidden && !root?.inert && !root?.querySelector(".opCover")) {
        if (last !== undefined && now - last >= 1000 / 36) {
          const dt = clamp((now - last) * 0.001, 0, 0.12);
          clock.since += dt;
          clock.t += dt;
          dirty = true;
          last = now;
        } else last ??= now;
      } else last = undefined;
      if (dirty) paint();
      if (progress) raf = requestAnimationFrame(frame);
    }
    function refresh() {
      dirty = true;
      if (!raf && !disposed) raf = requestAnimationFrame(frame);
    }
    function resize() {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const scale = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(width * scale),
        h = Math.round(height * scale);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        clock.aspect = width / height;
        paint();
      }
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    reduced.addEventListener("change", refresh);
    return {
      show(fitted, live, selected) {
        focus = selected;
        if (live !== clock.live || fitted.size !== clock.on.filter(Boolean).length) {
          clock.since = 0;
          clock.live = live;
          if (!fitted.size) clock.t = 0;
          for (let j = 0; j < 4; j++) {
            if (fitted.has(j) && !clock.on[j]) lit[j] = clock.t;
            if (!fitted.has(j)) lit[j] = -1;
            clock.on[j] = fitted.has(j);
          }
          if (reduced.matches) clock.t = 1.75;
          shell.classList.toggle("charged", live);
        }
        for (const n of shell.querySelectorAll("[data-fit-map]")) {
          const i = +n.dataset.fitMap;
          n.classList.toggle("filled", clock.on[i]);
          n.classList.toggle("armed", i === focus);
        }
        refresh();
      },
      destroy() {
        disposed = true;
        cancelAnimationFrame(raf);
        observer.disconnect();
        reduced.removeEventListener("change", refresh);
      },
    };
  }
  return { attach };
})();
