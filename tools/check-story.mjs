// Open a desktop story first, then resize the window without changing the screen.
import assert from 'node:assert/strict';
import { browser, localPage, site, errors } from './browser.mjs';
import { checkSlowGlobe } from './check-atlas.mjs';
import { checkWheel } from './check-wheel.mjs';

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

// Changing stills copies the opaque canvas for a dissolve. A failed copy
// leaves the captions working while the picture fades in from black.
async function checkDissolve(room) {
  const page = await localPage(350, 610, true, false, { deviceScaleFactor: 0.5 });
  page.setDefaultTimeout(45000);
  try {
    await page.goto(site + '/' + room + '.html?still');
    await page.waitForFunction(() => document.querySelector('main section').style.visibility === 'visible');
    await page.evaluate(() => scrollBy(0, innerHeight * 4.5));
    await page.waitForFunction(() => document.querySelector('main section').style.visibility === 'hidden');
    const error = await page
      .locator('html.ready #flight, html.ready #snow')
      .evaluate((canvas) => canvas.getContext('webgl2').getError());
    assert.equal(error, 0, room + ' could not transition to its next still');
  } finally {
    await page.close();
  }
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
      [1536, 720],
      [1536, 721],
      [1536, 730],
      [1536, 760],
      [1920, 730],
    ]) {
      await checkTitles(page, w, h);
    }
    await checkKeys(page);
    await page.close();
  }
  await checkWheel(localPage, site);
  await checkSlowGlobe(localPage, site);
  for (const room of ['flight', 'snowfall']) await checkDissolve(room);
  assert.deepEqual(errors, []);
  console.log('Both WebGL stories passed layout and keyboard checks. Flight and Snowfall stills passed.');
} finally {
  await browser.close();
}
