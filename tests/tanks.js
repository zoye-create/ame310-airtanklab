// Run from the project root with node tests/tanks.js.
"use strict";
const assert = require("node:assert/strict");
globalThis.ExamCases = [];
require("../web/tanks.js");
const [reserve, oxygen, heated] = ExamCases;

function close(a, b, tolerance = 1e-6) {
  assert.ok(Number.isFinite(a) && Math.abs(a - b) < tolerance, a + " differs from " + b);
}

// Compare exact reference end states to printed answers with their rounding.
const [r1, r2] = reserve.stages;
const ref1 = r1.solve((10000 * 0.2) / (0.287 * 700) - (1000 * 0.2) / (0.287 * 400), []);
close(ref1.mass, 9.9552, 1e-4);
close(ref1.pressure, 10000);
const ref2 = r2.solve(300, [ref1]);
close(ref2.mass, ref1.mass);
close(ref2.value, 4.2857143);
close(ref2.mass * 0.287 * ref2.temperature, ref2.pressure * 0.2);
const [o1, o2] = oxygen.stages;
const line = o1.solve(294.52, []);
close(line.value, 50, 0.005);
close(line.lineTemperature, 323.15, 0.005);
const refO = o2.solve(427.13252582, [line]);
close(refO.value, 0);
close(refO.deltaU, refO.inletEnergy);
close(refO.pressure * 0.8, 0.2598 * refO.mass * refO.temperature);
assert.equal(o2.solve(422.3, [line]).ok, false); // Different from p. 14's inconsistent second result.
const [a, b, c] = heated.stages;
const plan = a.solve(600 / (0.287 * 550) - 100 / (0.287 * 300), []);
close(plan.admitted, 2.63964, 1e-5);
close(plan.mass, 3.80108, 1e-5);
// A linear temperature profile also integrates exactly via its endpoint mean.
const integral = (1.004 * plan.admitted * (300 + (300 + 40 * plan.admitted))) / 2;
close(integral, 934.97, 0.001);
const E = (0.717 * (600 - 100)) / 0.287 + 40 - integral;
close(E, 354.159, 0.001);
const hot = b.solve(E, [plan]);
close(hot.temperature, 550);
close(plan.inletEnergy, integral);
close(hot.deltaU, hot.inletEnergy + E + hot.heat);
close(hot.pressure, 600);
const cool = c.solve(0.717 * hot.mass * (350 - 550), [plan, hot]);
close(cool.temperature, 350);
close(cool.deltaU, cool.heat);
close(cool.heat, -545.074, 0.001);
close(cool.pressure, 381.81818, 0.00001);
assert.equal(cool.heater, 0);
assert.equal(cool.inlet, false);
console.log(
  "Reference states passed. Q9 cold",
  ref2.value.toFixed(4),
  "MPa. Q11 shutoff",
  refO.temperature.toFixed(2),
  "K. Q15 input",
  E.toFixed(3),
  "kJ, cooling",
  cool.heat.toFixed(3),
  "kJ.",
);

// Check all possible preceding accepted settings, including both ends of every band.
// A continuous slider can also report a sub-step value. Verify its endpoints.
for (const [i, inputs] of [
  [8.21, 300],
  [294.52, 427.1],
  [2.64, 354, -545],
].entries()) {
  const mission = ExamCases[i],
    history = [];
  let rows = [[]],
    checks = 0;
  for (const [k, stage] of mission.stages.entries()) {
    assert.ok(stage.goal.length <= 105);
    const x = inputs[k],
      r = stage.solve(x, history);
    assert.ok(r.ok);
    history.push({ ...r, x });
    const next = [];
    for (const h of rows) {
      assert.ok(!stage.solve(stage.start, h).ok);
      const count = Math.round((stage.max - stage.min) / stage.step);
      let previousDirection = 1,
        won = false;
      for (let n = 0; n <= count; n++) {
        const y = +(stage.min + n * stage.step).toFixed(5);
        const result = stage.solve(y, h);
        assert.ok(result.fill >= 0 && result.fill <= 1);
        assert.ok(result.temperature > 0 && result.pressure > 0);
        assert.ok(result.direction <= previousDirection && Math.abs(result.direction) <= 1);
        assert.equal(result.direction === 0, result.ok);
        assert.equal(result.metrics.length, 2);
        assert.ok(result.sub.length <= 57);
        assert.ok(Number.isFinite(result.value));
        previousDirection = result.direction;
        if (result.ok) {
          won = true;
          next.push([...h, { ...result, x: y }]);
        }
        checks++;
      }
      assert.ok(won, stage.title + " has no solution from " + h.map((s) => s.x));
    }
    rows = next;
  }
  console.log(mission.name, inputs, checks, "slider positions verified,", rows.length, "winning paths.");
}
