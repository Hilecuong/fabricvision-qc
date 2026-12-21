const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const source = fs.readFileSync(require.resolve("../flow.js"), "utf8");

function simulate(volume = 574, pitch = 3, speed = 1, queue = [12,32,16,8,12]) {
  const context = {
    sum: xs => xs.reduce((a,b) => a+b,0),
    read: () => queue,
    value: key => ({pitch,speed,bundle:20})[key],
    state: {volume,times:[32,48,36,40,35]}
  };
  return vm.runInNewContext(source + "\nflowModel(state)", context);
}

test("original, U and reduced queues isolate travel and wait", () => {
  const {cases:[a,b,c],throughput,trips} = simulate();
  assert.equal(trips,29);
  assert.equal(throughput,71.75);
  assert.equal(a.travel,1566);
  assert.equal(b.travel,522);
  assert.equal(a.wait,b.wait);
  assert.equal(b.transport,c.transport);
  for (const [plan,seconds,count] of [[a,54,80],[b,18,80],[c,18,60]]) {
    assert.equal(plan.meters,seconds);
    assert.ok(Math.abs(plan.lead - (count*480/574 + (191+seconds)/60)) < 1e-9);
  }
});
test("changed pitch, speed, volume and odd queues", () => {
  const {cases:[a,b,c]} = simulate(480,4,2,[1,0,0,0,0]);
  assert.equal(a.meters,72);
  assert.equal(b.transport,12/60);
  assert.equal(c.wait,.75);
  assert.equal(c.wip[0],.75);
});
test("no output leaves lead undefined, empty queues at positive flow do not", () => {
  for (const p of simulate(0).cases) {
    assert.equal(p.wait,null);
    assert.equal(p.lead,null);
  }
  assert.equal(simulate(480,3,1,[0,0,0,0,0]).cases[2].wait,0);
});
