/* VECTOR / VE–01. SI point-mass dynamics. See docs/Flight.md for assumptions. */
(() => {
  "use strict";
  const G = 9.80665,
    RAD = Math.PI / 180,
    TAU = 2 * Math.PI;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const approach = (v, target, dt, tau) => v + (target - v) * -Math.expm1(-dt / tau);
  const norm = (a) => ((a % TAU) + TAU) % TAU;
  const delta = (a) => norm(a + Math.PI) - Math.PI;
  const AIRFRAMES = {
    swift: { empty: 4200, area: 26, cd: 0.0195, k: 0.053 },
    range: { empty: 4900, area: 33, cd: 0.0185, k: 0.045 },
  };
  function start(c, u, mode = "runway") {
    const bench = mode === "bench",
      final = mode === "approach",
      air = mode === "air" || final;
    if (air) {
      u.gear = u.flaps = final;
      u.throttle = u.throttle > 0 ? u.throttle : final ? 0.28 : 0.44;
      u.brake = 0;
    } else if (!bench) {
      u.gear = u.flaps = true;
    } else {
      u.engine = u.ap = false;
      u.throttle = 0;
    }
    const alt = final ? 240 : air ? clamp(c.startAlt ?? 1100, 150, 9000) : 0;
    const speed = final ? 74 : air ? clamp(c.startSpeed ?? 135, 60, 260) : 0;
    if (final) Object.assign(u, { targetAlt: 0, targetHeading: 0, targetSpeed: 74 });
    const sys = Thermo.initial(c);
    if (air && u.engine) sys.spool = u.throttle;
    const d = Thermo.read(sys, c, u, alt, speed, bench);
    const f = {
      mode,
      sys,
      d,
      x: c.startX ?? 0,
      z: final ? 4500 : air ? (c.startZ ?? -1500) : -100,
      alt,
      speed,
      heading: norm(air ? (c.startHeading ?? 0) : 0),
      pitch: 0,
      roll: 0,
      vs: 0,
      time: 0,
      distance: 0,
      ground: !air,
      crash: "",
      fuel: sys.fuel,
      lift: 0,
      drag: 0,
      mach: 0,
      gamma: final ? -0.05 : 0,
      alpha: 0,
      load: 0,
      mass: 0,
      agl: alt,
      stall: false,
      stallSpeed: 0,
      sink: 0,
      landed: false,
      flap: +u.flaps,
      wheel: +u.gear,
      trim: u.throttle || 0.44,
      groundSpeed: speed,
      turnRate: 0,
      wind: c.wind || 0,
    };
    const a = airfoil(f, c);
    if (air) {
      f.alpha = clamp(((f.mass * G) / a.qS - a.zero) / 5.45, -0.06, 0.21);
      f.pitch = f.alpha + f.gamma;
      f.vs = speed * Math.sin(f.gamma);
    }
    forces(f, a);
    return f;
  }
  function airfoil(f, c) {
    const design = AIRFRAMES[c.airframe] || AIRFRAMES.swift;
    f.mass = design.empty + f.fuel + f.d.M;
    f.mach = f.speed / Math.sqrt(1.4 * 287.05 * f.d.ambient);
    const zero = 0.18 + 0.34 * f.flap;
    const slope = 5.45;
    const peak = zero + slope * 0.24;
    const factor = 0.5 * f.d.rho * design.area;
    f.stallSpeed = Math.sqrt((f.mass * G) / (factor * peak));
    return { design, zero, slope, peak, qS: factor * f.speed * f.speed };
  }
  function forces(f, a) {
    // A smooth loss of lift past the positive stall, with extra separated-flow drag.
    const excess = Math.max(0, f.alpha - 0.24);
    const CL = Math.max(-1.05, a.zero + a.slope * Math.min(0.24, f.alpha) - 3.6 * excess);
    const CD =
      a.design.cd +
      a.design.k * CL * CL +
      0.024 * f.wheel +
      0.034 * f.flap +
      1.6 * excess +
      1.1 * Math.max(0, f.mach - 0.73) ** 2;
    f.lift = CL * a.qS;
    f.drag = CD * a.qS;
    f.load = f.lift / (f.mass * G);
    f.stall = !f.ground && (excess > 0.001 || f.speed < f.stallSpeed * 0.98);
  }
  function flightDirector(f, c, u, dt, a) {
    const ap = u.ap,
      final = ap && u.targetAlt <= 0;
    const assisted = c.difficulty !== "advanced" && c.difficulty !== "engineering";
    const rotation = f.stallSpeed * 1.15;
    let desiredBank = 0,
      climb = 0;
    if (ap) {
      let target = u.targetHeading,
        goal = u.targetAlt,
        speed = u.targetSpeed;
      const runway = final && f.z > -2850 && Math.abs(f.x) < 2500;
      if (runway) {
        // Intercept the centreline, then track a 3° descent to the aiming marks.
        const east = clamp(-0.22 * f.x, -26, 26) - f.wind;
        target = Math.asin(clamp(east / Math.max(50, f.speed), -0.54, 0.54));
        goal = Math.max(0, (f.z + 200) * 0.0524);
        speed = 74;
        if (f.z < 6500) {
          u.gear = true;
          u.flaps = true;
        }
      } else if (!f.ground && f.agl > 65) {
        u.gear = false;
        u.flaps = false;
      }
      const error = delta(target - f.heading);
      desiredBank = clamp(error * 2.3, -0.56, 0.56);
      if (runway) desiredBank = clamp(desiredBank, -0.34, 0.34);
      climb = runway
        ? clamp(0.36 * (goal - f.alt) - 0.0524 * f.speed, -12, 8)
        : clamp(0.15 * (goal - f.alt), -28, 24);
      if (runway && f.alt < 11) climb = clamp(-1.05 - 0.24 * f.alt, -4, 0);
      if (!f.ground) {
        const e = clamp(Math.max(1.28 * f.stallSpeed, speed) - f.speed, -40, 40);
        const drive = f.trim + 0.045 * e + 0.012 * climb;
        if ((drive < 1 || e < 0) && (drive > 0 || e > 0))
          f.trim = clamp(f.trim + 0.003 * e * dt, 0.035, 0.99);
        u.throttle = clamp(drive, 0, 1);
        if (runway && f.alt < 12) u.throttle = 0;
      } else {
        const stop = final || f.landed;
        u.throttle = stop ? 0 : 1;
        u.brake = stop ? 0.85 : 0;
      }
    } else {
      desiredBank = assisted ? u.roll * 0.98 : clamp(f.roll + u.roll * 0.43, -1.21, 1.21);
      climb = clamp(f.speed * 0.29, 12, 42) * u.pitch;
    }
    if (ap && !final) climb = Math.min(climb, Math.max(2, 0.48 * (f.speed - 49)));
    f.roll = approach(f.roll, f.ground ? 0 : desiredBank, dt, 0.47);
    let alpha;
    if (f.ground) {
      const rotate = ap ? (!final && !f.landed ? 1 : 0) : Math.max(0, u.pitch);
      alpha = clamp((f.speed / rotation - 0.83) * 6, 0, 1) * rotate * 0.203;
    } else if (!ap && c.difficulty === "advanced") {
      // A fixed incidence trim leaves speed stability to the pilot. Limit requested load.
      const weightRatio = (f.mass * G) / Math.max(1, a.qS);
      const low = (-1.6 * weightRatio - a.zero) / a.slope;
      const high = (3.6 * weightRatio - a.zero) / a.slope;
      alpha = clamp(0.005 + 0.3 * u.pitch, Math.max(-0.14, low), Math.min(0.305, high));
    } else {
      // Translate requested vertical speed or g increment into lift demand.
      let accel = clamp((climb - f.vs) * 0.57, -12, 15);
      if (!ap && !assisted) accel = u.pitch * 13;
      if (f.speed < 1.2 * f.stallSpeed) {
        const safe = f.agl < 8 && f.vs >= 0 && f.d.thrust > f.drag ? 0 : -8;
        accel = Math.min(accel, Math.max(safe, 1.3 * (f.speed - 1.15 * f.stallSpeed)));
      }
      let lift =
        clamp((G * Math.cos(f.gamma) + accel) / Math.max(0.34, Math.cos(f.roll)), -1.6 * G, 3.6 * G) * f.mass;
      lift -= f.d.thrust * Math.sin(f.alpha);
      alpha = clamp((lift / Math.max(1, a.qS) - a.zero) / a.slope, -0.105, 0.238);
    }
    f.alpha = approach(f.alpha, alpha, dt, 0.23);
  }
  function step(f, c, u, dt, terrain = () => 0) {
    if (f.crash || dt <= 0) return f;
    const bench = f.mode === "bench";
    if (!bench && [7, 12].includes(u.cycle)) c = { ...c, ratio: u.cycle };
    f.time += dt;
    if (!bench) {
      f.wind = (c.wind || 0) + (c.weather === "storm" ? 3.1 * Math.sin(0.37 * f.time) : 0);
      if (f.ground) u.gear = true;
      f.wheel = approach(f.wheel, +u.gear, dt, 1);
      f.flap = approach(f.flap, +u.flaps, dt, 0.85);
      flightDirector(f, c, u, dt, airfoil(f, c));
    }
    f.d = Thermo.advance(f.sys, c, u, f.alt, f.speed, bench, dt);
    f.fuel = f.sys.fuel;
    if (!bench && f.fuel <= 0) u.engine = false;
    if (bench) return f;
    const a = airfoil(f, c);
    forces(f, a);
    const T = f.d.thrust,
      m = f.mass;
    const normal = f.lift + T * Math.sin(f.alpha);
    const tangential = (T * Math.cos(f.alpha) - f.drag) / m - G * Math.sin(f.gamma);
    const oldSpeed = f.speed;
    if (f.ground) {
      const contact = Math.max(0, G - normal / m);
      const friction = (0.019 + 0.46 * u.brake) * contact;
      f.speed = Math.max(0, f.speed + (tangential - friction) * dt);
      f.turnRate = u.ap
        ? clamp(-delta(f.heading) * 1.5, -0.22, 0.22)
        : (u.yaw * clamp(f.speed * 0.04, 0, 0.54)) / (1 + f.speed * 0.048);
      if (normal > m * G && f.alpha > 0.02 && u.brake < 0.2) {
        f.ground = false;
        f.landed = false;
      }
    } else {
      // Resolve the applied forces along, normal to and across the velocity vector.
      const V = Math.max(12, f.speed);
      const normalAccel = (normal / m) * Math.cos(f.roll) - G * Math.cos(f.gamma);
      f.turnRate =
        ((normal / m) * Math.sin(f.roll)) / (V * Math.max(0.24, Math.cos(f.gamma))) +
        (u.ap ? 0 : u.yaw) * 0.075;
      f.gamma = clamp(f.gamma + (normalAccel / V) * dt, -1.28, 1.16);
      f.speed = Math.max(0, f.speed + tangential * dt);
    }
    f.heading = norm(f.heading + f.turnRate * dt);
    f.pitch = f.gamma + f.alpha;
    const avg = 0.5 * (oldSpeed + f.speed);
    const horizontal = avg * Math.cos(f.gamma);
    const vx = horizontal * Math.sin(f.heading) + (f.ground ? 0 : f.wind);
    const vz = -horizontal * Math.cos(f.heading);
    f.groundSpeed = Math.hypot(vx, vz);
    f.distance += f.groundSpeed * dt;
    f.x += vx * dt;
    f.z += vz * dt;
    f.vs = f.speed * Math.sin(f.gamma);
    f.alt += f.vs * dt;
    const height = terrain(f.x, f.z, c.region);
    f.agl = f.alt - height;
    const paved = Math.abs(f.x) <= 35 && f.z <= 0 && f.z >= -3200;
    if (!f.ground && f.agl < 0) {
      f.sink = Math.max(0, -f.vs);
      if (!paved)
        f.crash = "Terrain contact outside the runway. Monitor clearance and aim inside the edge lights.";
      else if (f.wheel < 0.95) f.crash = "Gear was not locked. Extend it several seconds before touchdown.";
      else if (f.sink > 5.2)
        f.crash = "Hard landing. Ease the nose up in the last 10 m to reduce sink below 5 m/s.";
      else if (Math.abs(f.roll) > 0.17) f.crash = "Wing strike. Level the wings before touchdown.";
      else if (f.speed > 96) f.crash = "Touchdown was too fast. Slow to 74 m/s on final.";
      f.ground = true;
      f.landed = !f.crash;
      f.gamma = f.vs = 0;
    }
    if (f.ground) {
      f.alt = height;
      f.agl = 0;
      if (!paved && f.speed > 18 && !f.crash)
        f.crash = "Runway excursion. Steer on the centerline and rotate before the far threshold.";
    }
    if (f.mach > 1.02 && !f.crash)
      f.crash = "Above the research airframe speed envelope. Reduce throttle before descending.";
    if (f.alt > 14500 && !f.crash) f.crash = "Above the 14.5 km research ceiling. Level off earlier.";
    // Match the reference engine and instruments at the new altitude and airspeed.
    // Read only, so fuel and the energy ledger advance exactly once per step.
    f.d = Thermo.read(f.sys, c, u, f.alt, f.speed, false);
    return f;
  }
  function sample(f, u) {
    const { sys, d, ...flight } = f;
    return { ...flight, ...d, u: { ...u } };
  }
  function restore(row) {
    const { sys, u, ...data } = row;
    const f = { sys: sys ? { ...sys } : Thermo.restore(row), d: {} };
    // Preserve the original readout and all integrator state for deterministic branches.
    for (const k of Object.keys(data)) {
      if (FLIGHT_FIELDS.has(k)) f[k] = data[k];
      else f.d[k] = data[k];
    }
    f.d.fuel = f.fuel;
    return f;
  }
  const FLIGHT_FIELDS = new Set(
    "mode x z alt speed heading pitch roll vs time distance ground crash fuel lift drag mach gamma alpha load mass agl stall stallSpeed sink landed flap wheel trim groundSpeed turnRate wind".split(
      " ",
    ),
  );
  globalThis.Flight = { start, step, sample, restore };
})();
