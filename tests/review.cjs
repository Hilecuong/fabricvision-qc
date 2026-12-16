const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const fs = require('node:fs/promises');

async function verify(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const local = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
  await page.goto(process.argv[2] || local);
  const baseline = require('../model-comparison.json').old;
  assert.equal(await page.textContent('#false-count'), baseline.clean_flags + ' of 138');
  assert.equal(await page.textContent('#recall-count'), baseline.defect_flags + ' of 337');
  assert.equal(await page.locator('.sample').count(), 3);
  assert.ok(await page.evaluate(() => [...document.images].every(img => img.naturalWidth)));
  const threshold = page.locator('#threshold');
  await threshold.fill('60');
  await page.click('#ng');
  assert.ok(await page.isVisible('#defect-error'));
  await page.selectOption('#defect-type', 'Hole');
  await page.click('#ng');
  await page.locator('.sample').last().click();
  await threshold.fill('8');
  await page.click('#ok');
  const rechecks = page.locator('#rechecks button');
  assert.equal(await rechecks.count(), 2);
  await rechecks.first().click();
  assert.equal(await threshold.inputValue(), '60');
  assert.equal(await page.textContent('#sample-name'), 'Sample A');
  assert.equal(await page.textContent('#box-count'), '0 detections');
  await threshold.fill('8');
  await page.click('#ng');
  assert.equal(await rechecks.count(), 1);
  assert.equal(await page.textContent('#reviewed-count'), '2 / 3');
  assert.equal(await page.textContent('#ng-count'), '1');
  for (const id of ['download', 'pareto-excel']) {
    const ready = page.waitForEvent('download');
    await page.click('#' + id);
    const file = await ready;
    const content = await fs.readFile(await file.path());
    if (id === 'download') assert.match(content.toString(), /Flagged OK/);
    else assert.equal(content.subarray(0, 2).toString(), 'PK');
  }
  const budget = page.locator('#budget');
  assert.equal(await page.locator('.within-budget').count(), 1);
  console.log(await page.textContent('#budget-result'));
  await budget.fill('0');
  assert.match(await page.textContent('#budget-result'), /No tested/);
  await budget.fill('');
  assert.equal(await page.locator('#projections tr').count(), 0);
  await budget.fill('200');
  assert.match(await page.textContent('#budget-result'), /threshold 0.05/);
  for (const width of [375, 1280]) {
    await page.setViewportSize({width, height: 800});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at '+width);
  }
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(7000);
    await verify(page);
    console.log('Review, correction, exports, budget and layout passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
