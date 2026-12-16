"use strict";
const assert = require("node:assert/strict");
for (const name of ["thermo", "flight", "world", "handling"]) require("../web/" + name + ".js");
const h = 1 / 60;
function start(airframe, mode = "air", controls = {}) {
  const c = { ...Thermo.base, airframe, startSpeed: 146, startHeading: 0.5 };
  const u = { ...Thermo.controls, charge: true, ...controls };
  const f = Flight.start(c, u, mode);
  return { c, u, f };
}
function fly({ f, u, c }, keys, seconds) {
  for (let j = 0; j < Math.round(seconds / h); j++) {
    Handling.control(f, u, keys, h, c);
    const v = f.speed, t = f.time;
    Flight.step(f, c, u, h, Scenery.height);
    assert(!f.crash, f.crash);
    assert(Math.abs(f.time - t - h) < 1e-10 && Math.abs(f.speed - v) < 0.3);
    assert(Math.abs(f.d.err) < 1e-5 && Math.abs(f.d.dm) < 1e-9 && Math.abs(f.d.energyErr) < 1e-5);
  }
  return f;
}
for (const jet of ["swift", "range"]) {
  const r = start(jet, "runway");
  fly(r, { w: true }, 22);
  assert(!r.f.ground && r.u.gear && r.u.flaps && r.u.throttle === 1 && r.f.agl < 70);
  fly(r, { arrowup: true }, 25);
  assert(!r.u.gear && !r.u.flaps && r.f.wheel < 0.01 && r.f.alt > 300);
  console.log(jet, "runway launch after 47 s", r.f.alt.toFixed(1), "m, gear/flaps retracted.");
  const a = start(jet, "air", { throttle: 0.52, ap: true });
  const { f, u, c } = a;
  const original = JSON.stringify(a);
  Handling.control(f, u, {}, h, c);
  assert.equal(JSON.stringify(a), original);
  assert.equal(f.speed, 146);
  fly(a, { d: true, w: true, shift: true }, 1);
  assert(!u.ap && f.roll > 0.9 && f.vs > 25 && f.heading > 0.60 && u.throttle === 1);
  const heading = f.heading;
  fly(a, {}, 2);
  assert(Math.abs(f.roll) < 0.001 && Math.abs(f.vs) < 0.1 && Math.abs(f.heading - heading) < 0.04);
  assert.equal(u.throttle, 0.52);
  console.log(jet, "heading after release", (f.heading * 180 / Math.PI).toFixed(1), "deg, vertical speed", f.vs.toFixed(3), "m/s.");
  fly(a, { arrowleft: true, arrowdown: true }, 1);
  assert(f.roll < -0.9 && f.vs < -25 && f.heading < heading);
  fly(a, {}, 2);
  const az = f.heading;
  fly(a, { q: true }, 1);
  assert(f.heading < az - 0.07);
  fly(a, { e: true }, 1);
  assert(Math.abs(f.heading - az) < 0.001);
  const speed = f.speed;
  fly(a, { b: true }, 5);
  assert(f.speed < speed - 2 && u.throttle === 0 && u.brake === 1);
  fly(a, {}, h);
  assert.equal(u.throttle, 0.52);
  fly(a, { shift: true }, 1);
  u.throttle = 0.63;
  fly(a, { shift: true }, 1);
  fly(a, {}, h);
  assert.equal(u.throttle, 0.63);
  assert(f.d.W > 0 && f.d.fuelUsed > 0);
  const approach = start(jet, "approach", { ap: true, charge: false });
  fly(approach, {}, 120);
  assert(approach.f.landed && approach.f.speed === 0 && approach.u.ap);
  fly(approach, { w: true }, 1);
  assert(!approach.u.ap && approach.u.throttle === 0 && approach.f.ground);
  console.log(jet, "AP landing, manual override, slider recovery, braking, yaw and thermodynamic balances passed.");
}
