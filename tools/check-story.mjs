// Open a desktop story first, then resize the window without changing the screen.
import assert from 'node:assert/strict';
import { browser, localPage, site, errors } from './browser.mjs';

async function checkTitles(page, width, height) {
  await page.setViewportSize({ width, height });
  const overlaps = await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const problems = [];
    for (const beat of document.querySelectorAll('.beat.set')) {
      const text = beat.querySelector('.say');
      if (!text) continue;
      // Measure the resting layout, independent of the current scroll transform.
      // Lines on the floor are foreshortened by the camera.
      for (const line of beat.querySelectorAll('.l:not([data-plane="floor"])')) {
        const overlap = (a, b, size) => Math.min(a + line[size], b + text[size]) - Math.max(a, b);
        const dx = overlap(line.offsetLeft, text.offsetLeft, 'offsetWidth');
        const dy = overlap(line.offsetTop, text.offsetTop, 'offsetHeight');
        if (dx > 4 && dy > 4) problems.push(beat.closest('.act').id + ' / ' + line.textContent);
      }
    }
    return problems;
  });
  assert.deepEqual(overlaps, [], page.url() + ' at ' + width + '×' + height + ' ' + overlaps.join(', '));
}

async function checkKeys(page) {
  await page.evaluate(() => {
    const act = document.getElementById('versions');
    scrollTo(0, act.offsetTop + 0.7 * (act.offsetHeight - innerHeight));
  });
  await page.locator('#versions.ready').waitFor();
  await page.locator('#sound').click();
  const level = page.locator('#sound-level');
  const value = Number(await level.inputValue());
  const first = await page.locator('.round span').textContent();
  await level.press(value ? 'ArrowLeft' : 'ArrowRight');
  assert.notEqual(Number(await level.inputValue()), value);
  assert.equal(await page.locator('.round span').textContent(), first);
  const turn = page.locator('.round button').first();
  await turn.focus();
  // Synthetic events expose preventDefault without actually navigating away.
  const allowed = await turn.evaluate((el) =>
    ['altKey', 'metaKey', 'ctrlKey', 'shiftKey'].every((key) =>
      el.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowLeft', [key]: true, bubbles: true, cancelable: true }),
      ),
    ),
  );
  assert.ok(allowed, 'Modified arrows remain available to the browser');
  await turn.press('ArrowRight');
  await page.waitForFunction((before) => document.querySelector('.round span').textContent !== before, first);
}

try {
  for (const path of ['/', '/index.ru.html']) {
    const page = await localPage(1440, 900);
    page.setDefaultTimeout(30000);
    await page.goto(site + path + '#order');
    await page.locator('html.typed #toy .beat.set .say').first().waitFor({ state: 'attached' });
    for (const [w, h] of [
      [800, 560],
      [1024, 600],
      [1280, 640],
      [1366, 650],
      [1366, 768],
      [1440, 700],
    ]) {
      await checkTitles(page, w, h);
    }
    await checkKeys(page);
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('Both WebGL stories passed layout and keyboard checks.');
} finally {
  await browser.close();
}
