"use strict";
const assert = require("node:assert/strict");
globalThis.ExamCases = [];
const { C, pump, run, step, gates } = require("../web/boat.js");
function history(n, d) {
  const b = C.stages[0].solve(n, []);
  return [b, C.stages[1].solve(d, [b])];
}
const [b, j] = history(3000, 20);
for (const [v, y] of [
  [b.flow, 14.11685],
  [b.v, 45.07055],
  [b.pipe, 7.21129],
  [b.pressure, 1204.07362],
  [j.force, 556.89415],
])
  assert.ok(Math.abs(v - y) < 0.0001);
function trial(n, d, drive = true) {
  const s = run(history(n, d));
  while (!s.stop) {
    const delta = gates[s.index].x - s.x - s.vx * 0.145;
    const axis = drive && Math.abs(delta) > 0.35 ? Math.sign(delta) : 0;
    for (let i = 0; i < 6 && !s.stop; i++) step(s, 1 / 60, axis);
  }
  return s;
}
for (let n = 1500; n <= 3900; n += 10) {
  const b = pump(n, 20, 12);
  assert.ok(Math.abs(b.watts - b.flow * ((b.v * b.v) / 2 + 9.81 * 12)) < 1e-7);
  let any = false;
  for (let u = 100; u <= 340; u++) {
    const [a, r] = history(n, u / 10);
    assert.ok(Number.isFinite(r.value));
    assert.ok((r.flow * (r.v * r.v - 100)) / 2 <= r.watts + 1e-7);
    if (r.ok) {
      any = true;
      if (a.ok) assert.ok(trial(n, u / 10).stop.win);
    }
  }
  assert.ok(any);
}
for (const [n, d, pilot, win] of [
  [3000, 20, true, true],
  [3000, 20, false, false],
  [1800, 20, true, false],
  [3000, 31, true, false],
  [3900, 20, true, false],
]) {
  const s = trial(n, d, pilot);
  console.log(n, d, pilot, s.stop.reason);
  assert.equal(s.stop.win, win);
}
