"use strict";
const assert = require("node:assert/strict");
globalThis.ExamCases = [];
require("../web/pistons.js");

const solutions = [
  [71.35, 1172],
  [1350, 500, 1000],
  [4.125, 268.5, 600],
];
let checks = 0,
  wins = 0;
const near = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) < tol, a + " vs " + b);
const area = (path) =>
  path.slice(1).reduce((w, [v, p], i) => w + ((v - path[i][0]) * (p + path[i][1])) / 2, 0);
function walk(c, history = []) {
  const index = history.length,
    st = c.stages[index];
  if (!st) {
    wins++;
    return;
  }
  assert.ok(!st.solve(st.start, history).ok, st.title + " start in target");
  let reachable = false,
    previousDirection = 1;
  for (let n = 0; n <= Math.round((st.max - st.min) / st.step); n++) {
    const x = Number((st.min + n * st.step).toFixed(6));
    const r = st.solve(x, history);
    checks++;
    assert.ok([r.pressure, r.volume, r.fill, r.value].every(Number.isFinite));
    assert.ok(r.fill >= 0 && r.fill <= 1);
    assert.ok(!/NaN|undefined|Infinity/.test(r.sub));
    assert.equal(r.metrics.length, 2);
    assert.ok([-1, 0, 1].includes(r.direction) && r.direction <= previousDirection, st.title);
    assert.equal(r.direction === 0, r.ok);
    previousDirection = r.direction;
    near(r.path.at(-1)[0], r.volume);
    near(r.path.at(-1)[1], r.pressure);
    if (c.id === 1 && index === 1) near(area(r.path), r.value);
    if (c.id === 2) near(area(r.path), r.work);
    if (c.id === 3 && index === 2) near(area(r.path), r.value);
    if (r.ok) {
      reachable = true;
      walk(c, [...history, { ...r, x }]);
    }
  }
  assert.ok(reachable, st.title + " unreachable");
}

for (const c of ExamCases) {
  const h = [];
  c.stages.forEach((stage, i) => {
    const x = solutions[c.id - 1][i],
      r = stage.solve(x, h);
    assert.ok(r.ok, stage.title + " fails at " + x);
    h.push({ ...r, x });
    console.log(c.name, stage.title, x, stage.unit, "=>", r.value.toFixed(r.digits), r.unit);
  });
  walk(c);
}

// Check nominal solutions independently of grid resolution.
const [air, panel, water] = ExamCases.map((c) => c.stages);
const air1 = air[0].solve(((600 * 0.01) / (0.287 * 293)) * 1e3, []);
near(air1.pressure, 600);
near(air[1].solve(1172, [air1]).value, 18);
near(air[1].solve(1172, [air1]).volume, 0.04);
near(panel[0].solve(900).work, 0);
near(panel[0].solve(1350).work, 150);
near(panel[1].solve(500).work, 350);
assert.equal(panel[1].solve(501).ok, false);
near(panel[2].solve((2 * 200 * 0.717) / 0.287).value, 700);
near(panel[2].solve(1500).work, 350);
const wet = water[0].solve(4.127096);
near(wet.value, 2);
near(wet.quality, 0.6);
const dry = water[1].solve(250 + (50 * (4.127096 / 5 - 0.79636)) / (0.87529 - 0.79636), [wet]);
near(dry.value, 0);
assert.equal(dry.quality, undefined);
near(water[2].solve(600, [wet, dry]).value, 371.43864);
console.log(
  checks + " slider states checked. " + wins + " winning paths. All reachable prefixes can finish.",
);
