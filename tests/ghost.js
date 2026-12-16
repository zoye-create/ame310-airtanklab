/* Deterministic split timing and persistence, independent of driving difficulty. */
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const code = readFileSync(require.resolve("../web/ghost.js"), "utf8");
const store = new Map();
const api = { getItem:k=>store.get(k), setItem:(k,v)=>store.set(k,v) };
const load = (localStorage=api) => vm.runInNewContext(code, {
  localStorage,
  document: { createElement:()=>({ firstElementChild:{} }) }
});
const key = "ve2.nightShift.best.1";
const hud = {
  querySelector:()=>hud, style:{},
  insertBefore(label){ this.check=label.firstElementChild; }
};
const drive = (g,t,win=true) => {
  const run=g.start(hud), s={ time:t/2, d:350, x:1 };
  run.update(s); run.display(s);
  run.update({time:t,d:700,x:0,over:true,win});
  return {run,s};
};
const g = load();
drive(g,16,false);
assert.equal(g.read(),undefined);
assert.match(drive(g,18).run.caption,/First win/);
assert.equal(drive(g,20).s.ghost.delta,1);
assert.equal(load().read().rows.at(-1)[0],18);
assert.equal(hud.textContent,"1.00 s slower");
assert.equal(drive(g,16,false).s.ghost.delta,-1);
assert.equal(g.read().rows.at(-1)[0],18);
assert.match(drive(g,17).run.caption,/New best/);
assert.equal(load().read().rows.at(-1)[0],17);
hud.check.checked=false;hud.check.onchange();
assert.equal(drive(load(),22).s.ghost,null);
store.set(key,"malformed");assert.equal(load().read(),undefined);
store.set(key,'{"rows":[[0,0,0],[4,705,0],[15,700,0]]}');assert.equal(load().read(),undefined);
const blocked = load({getItem(){throw Error()},setItem(){throw Error()}});
drive(blocked,19);
assert.equal(blocked.read().rows.at(-1)[0],19);
console.log("Won, lost, tied-distance splits, faster and slower wins, hidden playback, invalid data and storage denial passed.");
