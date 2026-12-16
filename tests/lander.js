// Run from the project folder with node tests/lander.js.
"use strict";
const assert = require("node:assert/strict");
globalThis.ExamCases = [];
const { start, advance, guide, mission, settings } = require("../web/lander.js");
const [s1, s2] = mission.stages;
const near = (x, y, tol = 1e-8) => assert.ok(Math.abs(x - y) <= tol, x + " vs " + y);
const ideal = s1.solve(345);
near(ideal.speed, 2139.29204, 1e-4);
const design = s2.solve(0.5, [ideal]);
near(design.area, (design.flow * 6.289) / design.speed);
near(design.thrust, design.speed * 0.5 + 120000 * design.area);
assert.ok(ideal.ok && design.ok);
assert.ok(!s1.solve(s1.start).ok && !s2.solve(s2.start, [ideal]).ok);
function trial(r, delay = 0, steer = true, now = false, Hz = 90) {
  const state = start([null, r]);
  let ready = Infinity;
  while (!state.stop) {
    const q = guide(state);
    if (q.brake && ready === Infinity) ready = state.t + delay;
    const k = { a: steer && q.dir < 0, d: steer && q.dir > 0, w: now || state.t >= ready };
    advance(state, k, 1 / Hz);
    assert.ok(state.fuel >= 0 && state.fuel <= 6.6);
    assert.ok(Number.isFinite(state.x + state.y + state.vx + state.vy + state.fuel));
  }
  return state.stop;
}
let wins = 0;
for (let x = 240; x <= 355; x++) {
  const a = s1.solve(x);
  let valid = 0;
  for (let step = 24; step <= 170; step++) {
    const b = s2.solve(step / 200, [a]);
    assert.ok(Number.isFinite(b.thrust) && b.fill >= 0 && b.fill <= 1);
    if (!b.ok) continue;
    valid++;
    if (!a.ok) continue;
    const out = trial(b);
    assert.ok(out.win, out.reason);
    wins++;
  }
  assert.ok(valid, "No flow possible at " + x);
}
console.log("All", wins, "accepted tunes landed. All 116 inlet settings allowed a full-thrust solution.");
for (let d of [0, 0.25, 0.5, 0.7]) {
  const out = trial(design, d);
  assert.ok(out.win, out.reason);
  console.log(d, "s reaction delay", out.reason);
}
for (const run of [
  trial(settings(263, 0.2)),
  trial(design, 0, false),
  trial(design, 0, true, true),
  trial(design, 2),
]) {
  console.log("Rejected:", run.reason);
  assert.ok(!run.win);
}
for (const hz of [30, 60, 120, 240]) assert.ok(trial(design, 0.25, true, false, hz).win);
console.log("Passed lunar hopper dynamics.");
