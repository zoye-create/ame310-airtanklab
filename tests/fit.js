// Validate coverage and assembly metadata with node tests/fit.js.
"use strict";
const assert = require("node:assert/strict");
require("../web/fit.js");
const all = Object.values(Fitting.kits);
assert.equal(all.length, 15);
assert.equal(new Set(all.map((k) => k.title)).size, 15);
const connections = [
  "barrel",
  "coil",
  "boiler",
  "pump",
  "fan",
  "turbine",
  "valve",
  "probe",
  "heater",
  "compressor",
  "heater",
  "nozzle",
  "crank",
  "pump",
  "valve",
];
for (const [i, part] of connections.entries()) {
  const k = Fitting.kits[i + 1];
  assert.equal(k.parts.length, 4);
  assert.equal(new Set(k.parts.map(([kind]) => kind)).size, 4);
  assert.equal(k.parts[k.port][0], part);
  assert.ok(k.task.length > 25 && k.why.length > 35);
}
console.log("15 hardware sets, 60 part positions and 15 engineering connection assignments passed.");
for (const k of all) {
  assert.ok(k.equation.includes("=") || k.equation.includes("≈"));
  assert.equal(k.roles.length, k.parts.length);
  assert.equal(new Set(k.roles.map(([role]) => role)).size, 4);
  for (const [role, note] of k.roles) {
    assert.ok(role.length > 6 && note.length > 32);
  }
}
console.log("60 part-specific function labels and field notes, 15 checks on assembly equations passed.");
