/* From the project folder run node tests/aero.js. Uses the actual controls from the
   production cases, including every successful prior stage combination. */
"use strict";
const assert = require("node:assert/strict");
globalThis.ExamCases = [];
require("../web/aero.js");

const routes = {
  10: [11.15, 280.3, 4400],
  11: [162.5, 101.9],
  12: [14.125, 2139, 14.7],
};
const near = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) <= tol, a + " vs " + b);
assert.deepEqual(
  ExamCases.map((c) => c.id),
  [10, 11, 12],
);
let checks = 0;
for (const c of ExamCases) {
  const track = [];
  for (const [i, s] of c.stages.entries()) {
    const x = routes[c.id][i];
    const r = s.solve(x, track);
    assert.ok(r.ok, s.title + " nominal failed " + r.value);
    assert.ok(s.goal.length <= 105);
    console.log(c.name, s.title, x, s.unit, "→", r.value.toFixed(r.digits), r.unit, ...r.metrics.flat());
    track.push({ ...r, x });
  }
  const [a, b, d] = track;
  if (c.id === 10) {
    near((a.speed * a.pressure * 0.08) / (0.287 * a.temperature), a.flow);
    near((b.pressure * 0.4 * b.outSpeed) / (0.287 * b.temperature), a.flow);
    near(1.004 * (b.temperature - a.temperature) - (a.speed ** 2 - b.outSpeed ** 2) / 2000, b.value);
    near(d.shaft, 1.004 * d.flow * (d.temperature - b.temperature) + 40);
    near(d.diffuserT, b.temperature);
    near(d.power, d.shaft / 0.95);
    near(d.flow, (d.area * d.outSpeed * 600) / (0.287 * d.temperature));
  }
  if (c.id === 11) {
    near(a.flow, 32.46567, 1e-5);
    near(a.q * a.flow, a.power);
    near(a.temperature, 255 + (a.q + (240 ** 2 - a.outSpeed ** 2) / 2000) / 1.004);
    near((a.flow * 0.287 * a.temperature) / (0.324 * 80), a.outSpeed);
    near((b.massT * 0.287 * b.flow) / (0.324 * 80), b.outSpeed);
    near(b.temperature, 283.4933, 0.02);
    near(b.temperature + b.gap, b.massT);
    near(b.value, b.massT - b.temperature);
    for (const v of [85, 101.9, 120]) {
      const point = c.stages[1].solve(v,[a]);
      assert.equal(point.ok, Math.abs(point.value) <= 0.3);
      assert.equal(point.direction, point.ok ? 0 : -Math.sign(point.value));
    }
  }
  if (c.id === 12) {
    near(a.cp - 10, (1200 * a.value) / 345);
    near(b.outSpeed, Math.sqrt(2000 * a.cp * (345 - b.temperature)));
    near(d.flow, (0.00147 * 2139) / 6.289);
    near(d.thrust, d.flow * d.outSpeed);
  }
  function run(i, history) {
    if (i >= c.stages.length) return 1;
    const s = c.stages[i],
      steps = Math.round((s.max - s.min) / s.step);
    assert.ok(!s.solve(s.start, history).ok, s.title + " start must miss");
    let paths = 0,
      prev = 1;
    for (let j = 0; j <= steps; j++) {
      const x = +(s.min + s.step * j).toFixed(8);
      const r = s.solve(x, history);
      assert.ok(Number.isFinite(r.value) && Number.isFinite(r.temperature) && r.fill >= 0 && r.fill <= 1);
      assert.equal(r.metrics.length, 2);
      assert.equal(r.direction === 0, r.ok);
      assert.ok(r.direction <= prev, s.title + " nonmonotone guidance");
      prev = r.direction;
      checks++;
      if (r.ok) paths += run(i + 1, [...history, { ...r, x }]);
    }
    assert.ok(paths > 0, s.title + " unreachable");
    return paths;
  }
  console.log(c.name, run(0, []), "successful routes");
}
console.log(checks, "flight test settings checked.");
