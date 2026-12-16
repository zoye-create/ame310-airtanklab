/* Deterministic free flight and bench integration tests. Run with node tests/flight.js. */
"use strict";
const assert = require("node:assert/strict");
for (const script of ["thermo", "world", "flight", "warnings", "equations"])
  require("../web/" + script + ".js");
const STEP = 1 / 60;
const round = (x) => Math.round(1e4 * x) / 1e4;
function init(mode, cfg = {}, controls = {}) {
  const c = { ...Thermo.base, ...cfg },
    u = { ...Thermo.controls, ...controls };
  const f = Flight.start(c, u, mode);
  return { f, u, c };
}
function advance(run, h = STEP) {
  const { c, u, f } = run;
  Flight.step(f, c, u, h, Scenery.height);
  assert(
    Number.isFinite(f.alt + f.speed + f.d.P + f.d.rho + f.fuel + f.heading + f.pitch + f.roll + f.x + f.z),
  );
  assert(f.fuel >= 0 && f.fuel <= c.fuel);
  assert.equal(f.fuel, f.sys.fuel);
  assert(Math.abs(f.d.dm) < 1e-9);
  assert(Math.abs(f.d.err) < 1e-5);
}
function fly(run, seconds, policy = () => {}, h = STEP) {
  for (let i = 0; i < Math.round(seconds / h) && !run.f.crash; i++) {
    policy(run.f, run.u, run.c, i);
    advance(run, h);
  }
  return run.f;
}
const checks = [];
function log(name, values) {
  const row = { test: name, ...values };
  checks.push(row);
  console.log(name, JSON.stringify(values));
}
// Confirm pilot feedback follows the same gas and motion state as the instruments.
const testFlight = init("air", { initial: 250 }, { ap: true, charge: true });
assert.equal(Warnings.read(testFlight), null);
const massRate = EquationHUD.read(testFlight);
assert(massRate.y > 0);
testFlight.u.charge = false;
testFlight.u.sensor = true;
advance(testFlight);
const scanRate = EquationHUD.read(testFlight);
assert(scanRate.y < 0);
const risk = (change) => Warnings.read({ ...testFlight, f: { ...testFlight.f, ...change } });
assert.equal(risk({ stall: true }).key, "stall");
assert.equal(risk({ fuel: 0 }).key, "fuel");
assert.equal(risk({ mach: 0.99 }).key, "mach");
assert.equal(risk({ x: 100, z: -500, agl: 45, vs: -10 }).key, "terrain");
log("Pilot feedback", { chargeGPS: round(massRate.y), sampleGPS: round(scanRate.y), warningChecks: 4 });
// Power-off and empty fuel must not sustain charging or propulsive power.
const empty = fly(init("air", { fuel: 0.005 }, { sensor: true, charge: true }), 3);
assert(
  !empty.crash && !empty.fuel && !empty.d.thrust && !empty.d.fuelRate && !empty.d.mi && !empty.d.collecting,
);
log("Fuel cut", { speed: round(empty.speed), thrust: empty.d.thrust, mi: empty.d.mi });
// Fixed-step restart should match the continuous branch bit-for-bit.
const original = init("air", { wind: 9 }, { ap: true, charge: true, targetHeading: 0.22 });
fly(original, 10);
const snap = JSON.parse(JSON.stringify(Flight.sample(original.f, original.u)));
const branch = { f: Flight.restore(snap), u: { ...snap.u }, c: { ...original.c } };
fly(original, 16);
fly(branch, 16);
assert.deepEqual(Flight.sample(original.f, original.u), Flight.sample(branch.f, branch.u));
log("JSON restart", { time: round(branch.f.time), identical: true });
// An independent bench experiment cannot move or spend fuel.
const bench = fly(init("bench", { wind: 12 }, { charge: true }), 50);
assert(
  !bench.speed && !bench.distance && !bench.d.thrust && bench.d.P > 220 && bench.fuel === Thermo.base.fuel,
);
log("Bench", { pressure: round(bench.d.P), distance: bench.distance, fuelUsed: bench.d.fuelUsed });
// Crosswind drift belongs in ground velocity, not airspeed or the engine map.
const calm = fly(init("air", { wind: 0 }, { ap: true }), 20);
const windy = fly(init("air", { wind: 9 }, { ap: true }), 20);
assert(
  Math.abs(windy.x - calm.x - 180) < 1e-7 && calm.speed === windy.speed && calm.d.thrust === windy.d.thrust,
);
log("Crosswind", { seconds: 20, lateralDrift: round(windy.x), TASchange: windy.speed - calm.speed });
for (const airframe of ["swift", "range"]) {
  const c = { airframe, region: "coast", wind: airframe === "swift" ? 10 : -15 };
  const takeoff = fly(init("runway", c, { ap: true }), 145);
  assert(
    !takeoff.ground &&
      !takeoff.crash &&
      Math.abs(takeoff.alt - 1000) < 2 &&
      Math.abs(takeoff.speed - 120) < 1,
  );
  const landing = fly(init("approach", c, { ap: true }), 110);
  assert(!landing.crash && landing.landed && landing.ground && landing.speed === 0 && landing.sink < 3);
  log("AP " + airframe, {
    takeoffAlt: round(takeoff.alt),
    speed: round(takeoff.speed),
    sink: round(landing.sink),
    stopX: round(landing.x),
    stopZ: round(landing.z),
  });
}
const excursion = fly(init("runway", {}, { yaw: 1, throttle: 1 }), 45);
assert.match(excursion.crash, /Runway excursion/);
const gearUp = fly(init("approach"), 120, (f, u) => {
  u.gear = false;
  u.pitch = -0.18;
  u.throttle = 0.15;
});
assert.match(gearUp.crash, /Gear was not locked/);
log("Landing checks", { excursion: excursion.crash, missedLanding: gearUp.crash });
for (const difficulty of ["assisted", "engineering", "advanced"]) {
  const dynamic = init("air", { difficulty, weather: "storm", wind: 11 }, { throttle: 0.44 });
  let maxLoad = 0,
    bank = 0,
    lateral = 0;
  const f = fly(dynamic, 90, (f, u, c, i) => {
    u.pitch = 0.6 * Math.sin(i / 15);
    u.roll = 0.8 * Math.sin(i / 18);
    u.yaw = 0.5 * Math.sin(i / 9);
    u.throttle = 0.55 + 0.37 * Math.sin(i / 38);
    u.flaps = i % 420 < 30;
    u.gear = i % 510 < 26;
    u.charge = i % 180 < 60;
    u.vent = i % 900 < 20;
    maxLoad = Math.max(maxLoad, Math.abs(f.load));
    bank = Math.max(bank, Math.abs(f.roll));
    lateral = Math.max(lateral, Math.abs(f.x));
  });
  log("Rapid controls " + difficulty, {
    time: round(f.time),
    peakG: round(maxLoad),
    peakBank: round(bank),
    lateral: round(lateral),
    outcome: f.crash || "airborne",
  });
  assert(!f.crash && Math.abs(f.time - 90) < 1e-5 && bank > 0.1 && lateral > 10 && maxLoad > 1.1);
}
// Check convergence against an independent four-times-finer time grid with the same inputs.
function convergence(h) {
  return fly(
    init(
      "air",
      { wind: 5 },
      { ap: true, charge: true, targetHeading: 0.55, targetAlt: 1575, targetSpeed: 141 },
    ),
    45,
    () => {},
    h,
  );
}
const fine = convergence(STEP / 4);
function positionError(h) {
  const f = convergence(h);
  return Math.hypot(f.alt - fine.alt, f.x - fine.x, f.z - fine.z);
}
const errors = [STEP * 2, STEP, STEP / 2].map(positionError);
assert(errors[0] > errors[1] && errors[1] > errors[2] && errors[1] < 3);
log("45 s position error vs 240 Hz in m", {
  Hz30: round(errors[0]),
  Hz60: round(errors[1]),
  Hz120: round(errors[2]),
});
// One uninterrupted half-hour run at native cadence, exercising both payload and AP.
const cruise = fly(
  init(
    "air",
    { region: "arctic", tin: 266, initial: 302, weather: "storm", wind: 5 },
    { ap: true, targetAlt: 2200, targetSpeed: 125, sensor: true },
  ),
  1800,
  (f, u) => {
    if (f.d.P < 210) u.charge = true;
    if (f.d.P > 305) u.charge = false;
  },
);
assert(!cruise.crash && Math.abs(cruise.time - 1800) < 1e-5 && cruise.fuel > 0 && cruise.d.sampleTime > 1790);
assert(Math.abs(cruise.alt - 2200) < 2 && Math.abs(cruise.speed - 125) < 1);
log("30 minute endurance", {
  seconds: round(cruise.time),
  distance: round(cruise.distance),
  height: round(cruise.alt),
  TAS: round(cruise.speed),
  sampleTime: round(cruise.d.sampleTime),
  fuel: round(cruise.fuel),
  massResidualKg: cruise.d.dm,
  energyResidualJ: cruise.d.err,
});
if (process.argv.includes("--record")) {
  require("node:fs").writeFileSync(
    require("node:path").join(__dirname, "../results/flight.json"),
    JSON.stringify({ step: STEP, checks }, null, 2) + "\n",
  );
}
console.log("All flight checks passed.");
