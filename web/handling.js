/* Manual arcade controls. Call before each Flight.step at simulation cadence.
   Track overrides on u so restarting a recording preserves the held throttle. */
globalThis.Handling = (() => {
  "use strict";
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function control(f, u, keys, dt, c) {
    if (dt <= 0 || f.crash || f.mode === "bench") return;
    const up = keys.w || keys.arrowup,
      down = keys.s || keys.arrowdown;
    const right = keys.d || keys.arrowright,
      left = keys.a || keys.arrowleft;
    if (u.ap && !(up || down || right || left || keys.q || keys.e || keys.shift || keys.b)) return;
    if (u.ap) {
      delete u.restoreThrottle;
      delete u.overrideThrottle;
    }
    u.ap = false;
    c.difficulty = "assisted";
    const pitch = Number(!!up) - Number(!!down);
    const bank = Number(!!right) - Number(!!left);
    const rudder = Number(!!keys.e) - Number(!!keys.q);
    u.brake = keys.b ? 1 : 0;

    // A takeoff sets persistent climb power. Boost and brakes are momentary,
    // and a slider edit made during either override replaces the saved setting.
    if (f.ground && !f.landed && pitch > 0 && !keys.b) {
      u.throttle = 1;
      delete u.restoreThrottle;
      delete u.overrideThrottle;
    }
    if (keys.b || keys.shift) {
      if (u.throttle !== u.overrideThrottle) u.restoreThrottle = u.throttle;
      u.throttle = u.overrideThrottle = keys.b ? 0 : 1;
    } else if (u.restoreThrottle !== undefined) {
      if (u.throttle === u.overrideThrottle) u.throttle = u.restoreThrottle;
      delete u.restoreThrottle;
      delete u.overrideThrottle;
    }

    if (f.ground) {
      u.launchCleanup = !f.landed;
      u.pitch = keys.b ? 0 : pitch;
      u.roll = 0;
      u.yaw = clamp(rudder + bank, -1, 1);
      return;
    }
    if (u.launchCleanup && f.agl >= 70 && f.vs >= 0 && f.speed > 1.28 * f.stallSpeed) {
      u.gear = u.flaps = u.launchCleanup = false;
    }
    // Blend in full maneuver authority after rotation. Near a stall leave
    // recovery to the lift and drag model instead of forcing the nose up.
    const authority = clamp((f.speed / f.stallSpeed - 1.08) / 0.45, 0, 1);
    u.roll = bank * (0.3 + 0.7 * authority);
    u.yaw = clamp(rudder + 0.95 * bank * authority, -1, 1);
    u.pitch = pitch > 0 ? authority : pitch;
    // Shorten roll and flight-path response, with no absolute heading lock.
    // Flight.step still resolves banked lift, thrust, drag and gravity.
    f.roll += (0.98 * u.roll - f.roll) * -Math.expm1(-dt / 0.32);
    const path = 0.26 * u.pitch;
    const gain = pitch < 0 ? 1 : authority;
    f.gamma += (path - f.gamma) * -Math.expm1((-dt * gain) / 0.34);
    f.vs = f.speed * Math.sin(f.gamma);
  }
  return { control };
})();
