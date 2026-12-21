const test = require("node:test");
const assert = require("node:assert/strict");
const {compareChangeover, estimateSavings} = require("../changeover.js");

const costs = {shifts: 24, share: 50, cost: 240000, supportRate: 45000, investment: 1800000};
const shift = {
  breaks: 30, good: 556, failed: 18, target: 640, ideal: 36, costs,
  losses: [["Other", 28]],
  steps: [
    {name: "Prepare kit", minutes: 20, offline: true},
    {name: "Fit and approve", minutes: 12, offline: false}
  ]
};

test("offline preparation increases forecast without changing recorded OEE", () => {
  const result = compareChangeover(shift);
  assert.equal(result.run, 390);
  assert.equal(result.oee, 556 * 36 / (450 * 60));
  assert.equal(result.output, 584);
  assert.equal(result.net, 600000);
  assert.equal(result.roi, 3);
  assert.equal(result.paybackMonths, 3);
});

test("fixed pay leaves the full support cost", () => {
  const result = estimateSavings(20, {...costs, share: 0});
  assert.equal(result.net, -360000);
  assert.equal(result.paybackMonths, null);
  assert.equal(estimateSavings(20, {...costs, investment: 0}).roi, null);
});

test("a stopped line has no measured pace", () => {
  const result = compareChangeover({...shift, breaks: 420, good: 0, failed: 0});
  assert.equal(result.performance, null);
  assert.equal(result.output, null);
  assert.equal(result.quality, null);
});

test("accept exactly 100% performance and reject impossible counts", () => {
  assert.equal(compareChangeover({...shift, good: 632}).performance, 1);
  assert.match(compareChangeover({...shift, good: 633}).error, /100%/);
  assert.match(compareChangeover({...shift, breaks: 421}).error, /Stop minutes/);
});
