// Fixed Chromium version, viewport, motion preference and local fonts.
// Always inspect actual images before accepting updated baselines.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { browser, localPage, errors, repo, site } from './browser.mjs';

const update = process.argv.includes('--update');
// Each system draws letters its own way, so it has its own baselines; the Mac set is at the root.
const baseline = repo + 'tools/baselines/' + (process.platform === 'darwin' ? '' : process.platform + '/');
const actual = repo + 'test-results/';
if (update) mkdirSync(baseline, { recursive: true });
mkdirSync(actual, { recursive: true });

function difference(before, after) {
  const a = PNG.sync.read(before),
    b = PNG.sync.read(after);
  if (a.width !== b.width || a.height !== b.height) return 1;
  let changed = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    // Ignore small rasterisation differences at the edges of letters.
    for (let j = i; j < i + 3; j++) {
      if (Math.abs(a.data[j] - b.data[j]) > 32) {
        changed++;
        break;
      }
    }
  }
  return changed / (a.width * a.height);
}

function compare(file, png) {
  if (update) writeFileSync(baseline + file, png);
  else {
    const fraction = difference(readFileSync(baseline + file), png);
    if (fraction > 0.006) {
      errors.push(file + ' changed by ' + (fraction * 100).toFixed(2) + '%');
      writeFileSync(actual + file, png);
    }
  }
  count++;
}

const views = [
  ['language', '', '#tongue:not([hidden])'],
  ['gate-ru', 'index.ru.html', '#gate:not([hidden])'],
  ['sources', 'sources.html', '#query'],
  ['compare-ru', 'sources.ru.html#compare=venue-001,venue-014', '#comparison table'],
  ['text-ru', 'text.ru.html', '#bookmark'],
];
let count = 0;
try {
  for (const [width, height] of [
    [390, 844],
    [820, 1180],
    [1440, 900],
  ]) {
    for (const [name, path, selector] of views) {
      const page = await localPage(width, height);
      try {
        await page.goto(site + '/' + path);
        await page.locator(selector).waitFor();
        await page.evaluate(async () => {
          await Promise.all(
            [...document.images].filter((el) => el.loading !== 'lazy').map((el) => el.decode()),
          );
          await document.fonts.ready;
          if (location.hash.startsWith('#compare=')) document.getElementById('compare').scrollIntoView();
        });
        const png = await page.screenshot({ animations: 'disabled', caret: 'hide', scale: 'css' });
        compare(name + '-' + width + '.png', png);
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}
assert.equal(errors.length, 0, errors.join('\n'));
console.log(update ? 'Recorded' : 'Verified', count, 'visual baselines.');
