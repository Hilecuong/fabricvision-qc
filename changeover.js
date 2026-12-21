"use strict";

// One style change per shift. Moving work off the line still costs operator time.
function estimateSavings(minutes, {shifts, share, cost, supportRate, investment}) {
  const hours = minutes * shifts / 60;
  const benefit = hours * cost * share / 100;
  const support = hours * supportRate;
  const net = benefit - support;
  const roi = investment && minutes ? (12 * net - investment) / investment : null;
  const paybackMonths = investment && net > 0 ? investment / net : null;
  return {hours, benefit, support, net, investment, roi, paybackMonths};
}

function compareChangeover({breaks, good, failed, target, ideal, steps, losses, costs}) {
  const planned = 480 - breaks;
  const total = good + failed;
  const setup = steps.reduce((sum, task) => sum + task.minutes, 0);
  const saved = steps.reduce((sum, task) => sum + (task.offline ? task.minutes : 0), 0);
  const stops = [["Changeover", setup], ...losses].sort((a, b) => b[1] - a[1]);
  const lost = stops.reduce((sum, [, minutes]) => sum + minutes, 0);
  const run = planned - lost;

  if (run < 0 || (run === 0 && total > 0)) {
    return {error: "Stop minutes exceed available time for this output. Check breaks, downtime and setup tasks."};
  }

  // Compare in tenths of a second, matching the cycle input precision.
  if (Math.round(ideal * 10) * total > run * 600) {
    return {error: "Performance exceeds 100%. Check ideal cycle, counts and stop minutes."};
  }

  const availability = run / planned;
  const performance = run ? ideal * total / (run * 60) : null;
  const quality = total ? good / total : null;
  const oee = ideal * good / (planned * 60);

  // Forecast whole pieces at the observed rate, leaving recorded counts intact.
  const trialOee = run ? oee * (run + saved) / run : null;
  const output = run ? Math.floor(good * (run + saved) / run) : null;
  return {
    planned, good, failed, target, total, steps, setup, saved, stops, lost, run, ideal,
    availability, performance, quality, oee, trialOee, output,
    ...estimateSavings(saved, costs)
  };
}

if (typeof module !== "undefined") module.exports = {compareChangeover, estimateSavings};
