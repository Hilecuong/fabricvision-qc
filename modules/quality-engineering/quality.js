"use strict";
const lots = [[240,6],[320,11],[280,7],[400,14],[200,5],[350,10],
  [250,11],[300,24],[420,15],[270,9],[350,7],[300,10]];

function validateCount(n, ng) {
  if (!Number.isSafeInteger(n) || n < 1 || !Number.isSafeInteger(ng) || ng < 0 || ng > n)
    throw Error("Check inspection counts.");
}
function center(period) {
  if (!period.length) throw Error("Missing reference period.");
  let inspected = 0, failed = 0;
  for (const [n, ng] of period) {
    validateCount(n, ng);
    inspected += n;
    failed += ng;
  }
  return failed / inspected;
}
function limits(n, ng, p = center([[10000,300]])) {
  validateCount(n,ng);
  if (!Number.isFinite(p) || p < 0 || p > 1) throw Error("Invalid reference.");
  const delta = 3 * Math.sqrt(p * (1-p) / n);
  const low = Math.max(0,p-delta), high = Math.min(1,p+delta);
  return {low, high, rate:ng/n, signal:ng/n > high || ng/n < low};
}
function priority({s,o,d,afterO,afterD}) {
  if (![s,o,d,afterO,afterD].every(x => Number.isInteger(x) && x >= 1 && x <= 10))
    throw Error("Enter whole ratings from 1 to 10.");
  return {before:s*o*d, after:s*afterO*afterD, severe:s >= 8};
}
function cost({repair,scrap,minutes,hourly,loss}) {
  if (![repair,scrap].every(Number.isInteger) || repair+scrap > lots[7][1] ||
      ![repair,scrap,minutes,hourly,loss].every(x => Number.isFinite(x) && x >= 0 && x <= 1000000))
    throw Error("Use nonnegative costs and whole counts totalling at most 24. Limit each input to 1,000,000.");
  const labor = Math.round(repair*minutes*hourly*100/60)/100;
  const waste = Math.round(scrap*loss*100)/100;
  return {labor,waste,total:Math.round((labor+waste)*100)/100,pending:lots[7][1]-repair-scrap};
}
function canConfirm(r) {
  return r.whys.some(w => w.trim()) && !!r.evidence.trim();
}
function canVerify(r) {
  return !!r.confirmed && canConfirm(r) &&
    ["hold","action","owner","due","criterion","result"].every(key => !!r[key].trim());
}
if (typeof module !== "undefined") module.exports = {lots,center,limits,priority,cost,canConfirm,canVerify};
