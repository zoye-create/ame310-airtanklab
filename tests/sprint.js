/* Run node tests/sprint.js from the project root. No WebGL or browser required.
   All outcomes come from Sprint.step. No writes to position, speed or heat. */
"use strict";
const assert = require("node:assert/strict");
globalThis.ExamCases = [];
require("../web/sprint.js");
const base = { pressure: 3, volume: 50, rate: 20 };
const hot = { ...base, rate: 30 };
const max = { pressure: 4.8, volume: 85, rate: 35 };
const min = { pressure: 1.8, volume: 35, rate: 15 };
const { motor, state, step } = Sprint;
const close = (x, y, e = 1e-8) => assert.ok(Math.abs(x - y) < e, x + " vs " + y);
const spec = motor(base);
assert.equal(ExamCases.find((c) => c.id === 13).device, "motor");
close(spec.p2, 3 / Math.sqrt(24 ** 3));
close(spec.work, 238.76275643042055);
close(spec.power, (spec.work * 20) / 1000);
close(spec.wheels, spec.power * 12 * 0.82);
for (const s of [min, base, max]) {
  const a = motor(s);
  // Numerical midpoint quadrature is independent of the analytic work expression.
  let area = 0;
  const n = 24000,
    h = (1200 - s.volume) / n;
  for (let j = 0; j < n; j++) area += h * s.pressure * (s.volume / (s.volume + (j + 0.5) * h)) ** 1.5;
  close(area, a.work, 1e-4);
  close(a.p2 * 1200 ** 1.5, a.pressure * a.volume ** 1.5);
}
console.log("Expansion: pressure law and integrated work passed at three settings.");
console.log(
  "Reference: " +
    spec.work.toFixed(3) +
    " J, " +
    spec.power.toFixed(4) +
    " kW per cylinder, " +
    spec.wheels.toFixed(3) +
    " kW at wheels.",
);

// One steering pulse per barrier. The driver reads distance, heat and time once
// every 100 ms. Keys stay down between decisions, as in the browser controls.
function run(set, mode = "floor", ticks = 10, hold = 5) {
  const s = state(set),
    changes = [70, 210, 370, 530];
  const events = {};
  let steering = "",
    remaining = 0,
    next = 0,
    cooling = false,
    lifts = 0;
  for (let j = 0; j < 400 && !s.over; j++) {
    const keys = {};
    if (next < changes.length && s.d >= changes[next]) {
      steering = next++ % 2 === 0 ? "left" : "right";
      remaining = hold;
    }
    if (mode === "left" || mode === "right") keys[mode] = true;
    else if (mode !== "straight" && remaining-- > 0) keys[steering] = true;
    if (mode === "manage") {
      if (!cooling && s.heat > 0.78) {
        cooling = true;
        lifts++;
      } else if (cooling && s.heat <= 0.62) cooling = false;
    }
    keys.gas = !cooling;
    keys.brake = mode === "brake" && s.time < 5;
    for (let k = 0; k < ticks && !s.over; k++) {
      step(s, keys, 0.1 / ticks);
      if (s.warn) events[s.warn.split(" · ")[0]] ??= s.time;
      assert.ok(Number.isFinite(s.d + s.rivalD + s.x + s.heat + s.speed));
      assert.ok(s.heat >= 0 && s.heat <= 1 && s.speed >= 0);
    }
  }
  assert.ok(s.over);
  const end = [s.time, s.d, s.heat, s.score];
  step(s, { gas: true }, 0.01);
  assert.deepEqual([s.time, s.d, s.heat, s.score], end);
  if (s.win)
    assert.ok(!s.failed && s.d >= 700 && s.d > s.rivalD && s.heat < 1 && s.score > 0 && s.score <= 1000);
  else assert.equal(s.score, 0);
  return { s, events, lifts };
}
function check(name, data, result) {
  const { s } = data;
  if (result === "win") assert.ok(s.win, s.reason);
  else {
    assert.equal(s.win, false);
    assert.match(s.reason, result);
  }
  console.log(
    name.padEnd(24) +
      " " +
      s.time.toFixed(2) +
      " s | " +
      s.d.toFixed(1) +
      " m | margin " +
      (s.d - s.rivalD).toFixed(1) +
      " m | heat " +
      (100 * s.heat).toFixed(1) +
      "% | " +
      (s.win ? "win" : s.reason.split(".")[0]),
  );
  return data;
}
const nominal = check("Reference", run(base), "win");
const low = check("Minimum power", run(min), /rival finished first/i);
assert.equal(low.s.failed, false);
const seized = check("30 strokes/s", run(hot), /seized/i);
const recovery = check("30 strokes/s, lift", run(hot, "manage"), "win");
assert.ok(seized.events.Overheating < seized.s.time && recovery.lifts >= 1);
assert.ok(recovery.s.time < nominal.s.time);
const extreme = check("Maximum power", run(max), /seized/i);
assert.ok(extreme.events.Overheating < extreme.s.time);
check("Maximum, lift", run(max, "manage"), "win");
const straight = check("No steering", run(base, "straight"), /barrier/i);
assert.ok(straight.events["Barrier ahead"] < straight.s.time);
check("Left held", run(base, "left"), /wall/i);
check("Right held", run(base, "right"), /rival/i);
check("Braking first 5 s", run(base, "brake"), /rival finished first/i);
for (const hold of [4, 5, 6]) {
  const trial = run(base, "floor", 10, hold);
  assert.ok(trial.s.win, trial.s.reason);
}
const fine = run(base, "floor", 40);
assert.ok(fine.s.win);
close(nominal.s.time, fine.s.time, 0.03);
console.log("Steering pulses from 0.4 to 0.6 s passed. Finish times at 100 and 400 Hz agree within 0.03 s.");
