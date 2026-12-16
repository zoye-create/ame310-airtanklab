"use strict";
const assert = require("node:assert/strict");
globalThis.ExamCases = [];
for (const name of ["thermo", "flight", "aero"]) require("../web/" + name + ".js");
const { flight, advance } = require("../web/flyoff.js");
const picks = { 10: [11.15, 280.3, 4400], 11: [162.5, 101.9], 12: [14.125, 2139, 14.7] };

function trial(c, inputs, boost = true, steer = true) {
  const h = [];
  c.stages.forEach((st, i) => {
    const x = inputs?.[i] ?? st.start;
    h.push({ ...st.solve(x, h), x });
  });
  const s = flight(c.id, h, "lite");
  let keys = {};
  for (let frame = 0; frame < 24 * 60 + 2 && !s.stop; frame++) {
    if (frame % 14 === 0) {
      const g = s.gates[s.index],
        dx = g.x - s.f.x,
        dy = g.alt - s.f.alt;
      keys = {
        a: steer && dx < -13,
        d: steer && dx > 13,
        w: steer && dy > 10,
        s: steer && dy < -10,
        shift: boost,
      };
    }
    advance(s, 1 / 60, keys);
    assert(Number.isFinite(s.f.d.rpm + s.f.speed + s.f.x + s.f.alt));
  }
  assert(s.stop);
  console.log(
    c.id,
    inputs || "defaults",
    boost ? "boost" : "cruise",
    steer ? "manual" : "hands off",
    s.hits,
    "gates",
    s.f.time.toFixed(2),
    "s",
    Math.round(s.f.distance),
    "m",
    s.stop.win ? "WIN" : "FAIL",
  );
  return s;
}
for (const c of ExamCases) {
  const good = picks[c.id];
  const sprint = trial(c, good),
    cruise = trial(c, good, false);
  assert(sprint.stop.win && sprint.hits === 5 && cruise.stop.win && cruise.hits === 5);
  assert(sprint.f.time < cruise.f.time && sprint.f.time >= 18 && cruise.f.time <= 24);
  assert(!trial(c, good, true, false).stop.win);
  const cold = trial(c);
  assert(!cold.stop.win && cold.f.distance < 3000);
  if (c.id === 10) assert(!trial(c, [good[0], good[1], 3650]).stop.win);
  if (c.id === 11) assert(!trial(c, [220, good[1]]).stop.win);
  if (c.id === 12) assert(!trial(c, [good[0], good[1], 5]).stop.win);
}
console.log("All 15 manual flight scenarios passed.");

// Both camera modes share a centre-of-aircraft crossing check. An off-axis
// crossing at the exact aperture limit counts. Just outside is a miss.
const rigCase = ExamCases.find((c) => c.id === 10),
  fixture = [];
for (const [i, stage] of rigCase.stages.entries()) {
  const x = picks[10][i];
  fixture.push({ ...stage.solve(x, fixture), x });
}
for (const hz of [20, 60, 144])
  for (const offset of [0, 33.99, 34, 34.01, 59]) {
    const state = flight(10, fixture, "lite"),
      gate = state.gates[0];
    assert.equal(gate.radius, 34);
    state.f.x = gate.x + offset;
    state.f.z = gate.z + 0.25;
    advance(state, 1 / hz, {});
    assert.equal(state.hits, offset <= gate.radius ? 1 : 0);
    assert.equal(state.index, 1);
    advance(state, 1 / hz, {});
    assert.equal(state.index, 1);
  }
for (const side of [-1, 1]) {
  const state = flight(10, fixture, "lite"),
    gate = state.gates[0];
  // Approach from just inside and end outside. The crossing must use the
  // interpolated centre at the actual plane, before the frame endpoint.
  state.f.x = gate.x + side * (gate.radius - 0.3);
  state.f.z = gate.z + 0.05;
  state.vx = side * 60;
  advance(state, 1 / 60, {});
  assert(Math.abs(state.f.x) > gate.radius);
  assert.equal(state.hits, 1);
}
console.log("17 additional gate boundary and interpolation tests passed.");
