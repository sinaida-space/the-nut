// TEST_ENGINE=chromium TEST_WEBGL=1 node tools/check-chapters.mjs
import assert from 'node:assert/strict';
import { browser, errors, localPage, site } from './browser.mjs';

async function desktop(path, plates) {
  const page = await localPage(960, 720, true, false, { deviceScaleFactor: 0.5 });
  page.setDefaultTimeout(30000);
  // Count starts as well as completions. A slow, eager download must not
  // pass the entry check just because it hasn't finished yet.
  page.on('request', (request) => {
    const match = new URL(request.url()).pathname.match(/\/breath\/(snow|ice|branches)\.webp$/);
    if (match) plates.push(match[1]);
  });
  // Keep the software renderer from switching layouts during a slow CI run.
  await page.addInitScript(() => sessionStorage.setItem('the-nut-motion', 'alive'));
  await page.goto(site + path);
  await page.locator('html.typed[data-entry="story"]').waitFor({ state: 'attached' });
  return page;
}

async function readable(page, chapter, index, focused = false) {
  await page.waitForFunction(
    ({ chapter, index, focused }) => {
      const beat = document.getElementById(chapter).querySelectorAll('.beat')[index];
      // :focus-within forces computed opacity to 1 even when the camera is
      // on a different title. Check what the renderer actually drew.
      if (beat.classList.contains('away') || +beat.style.opacity < 0.99) return false;
      const action = focused ? document.activeElement : beat.querySelector('a,button');
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      };
      return beat.contains(action) && visible(beat.querySelector('h2 .l')) && visible(action);
    },
    { chapter, index, focused },
  );
}

async function checkStage(path) {
  const plates = [];
  const page = await desktop(path + '#stage', plates);
  await readable(page, 'stage', 0);
  assert.deepEqual(plates.sort(), ['branches', 'ice', 'snow']);
  const actions = page.locator('#stage .beat a, #stage .beat button');
  const stops = await actions.evaluateAll((items) =>
    items.map((el) => [...document.querySelectorAll('#stage .beat')].indexOf(el.closest('.beat'))),
  );
  for (const [i, index] of stops.entries()) {
    await page.keyboard.press('Tab');
    assert.ok(await actions.nth(i).evaluate((el) => el === document.activeElement), `Tab ${i} in ${path}`);
    if (stops[i - 1] !== index) await readable(page, 'stage', index, true);
  }
  // Return from a note after the viewport change invalidates its saved pixel position.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await page.locator('#d-gauze[open]').waitFor();
  await page.setViewportSize({ width: 750, height: 610 });
  await page.keyboard.press('Escape');
  await page.locator('#stage [data-deep="d-gauze"]:focus').waitFor();
  await readable(page, 'stage', 4, true);
  await page.locator('footer a[href="#stage"]').click();
  await readable(page, 'stage', 0);
  await page.close();
}

async function checkStorm() {
  const plates = [];
  const page = await desktop('/#story', plates);
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((r) => r.name.endsWith('/breath/snow.webp')),
  );
  assert.deepEqual(plates, ['snow']);
  await page.route(/\/breath\/(ice|branches)\.webp$/, (route) =>
    route.fulfill({ contentType: 'image/webp', body: 'truncated' }),
  );
  await page.locator('#contents').click();
  await page.locator('a.leave[href="#stage"]').click();
  await readable(page, 'stage', 0);
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((r) => r.name.endsWith('/breath/branches.webp')),
  );
  // A normal scroll into the storm still hides the titles. Even with both
  // photos missing the WebGL scene must remain usable in both directions.
  await page.evaluate(() => scrollTo(0, document.getElementById('stage').offsetTop + innerHeight * 0.8));
  await page.waitForFunction(() => document.querySelector('#stage .beat').style.opacity === '0');
  assert.equal(await page.evaluate(() => document.getElementById('film').getContext('webgl2').getError()), 0);
  await page.locator('#lamps a[href="#stage"]').click();
  await readable(page, 'stage', 0);
  assert.deepEqual(plates.sort(), ['branches', 'ice', 'snow']);
  for (const [chapter, index] of [
    ['papers', 1],
    ['memory', 2],
    ['invitation', 2],
  ]) {
    const target = page.locator(`#${chapter} .beat`).nth(index).locator('a,button').first();
    await target.focus();
    await readable(page, chapter, index, true);
  }
  await page.close();
}

async function checkMusic(width, height, reducedMotion) {
  const page = await localPage(width, height);
  await page.emulateMedia({ reducedMotion });
  await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T11:00:00Z'));
  await page.goto(site + '/#order');
  await page.locator('html[data-entry="story"]').waitFor({ state: 'attached' });
  await page.evaluate(async () => {
    const script = document.querySelector('script[src$="js/entry.js"]').src;
    const { hall } = await import(new URL('./story-sound.js', script));
    window.cues = [];
    hall.choose = (track, manual = false) => window.cues.push([track, manual]);
    hall.set = () => {}; // Test selection without creating a player.
  });
  const calls = () => page.evaluate(() => window.cues);
  const move = async (id) => {
    await page.evaluate((id) => {
      document.getElementById(id).scrollIntoView();
      dispatchEvent(new Event('scroll')); // Native scroll events run outside Playwright's clock.
    }, id);
    await page.clock.runFor(64);
    assert.equal(await page.locator('#lamps a[aria-current]').getAttribute('href'), '#' + id);
  };
  await move('papers');
  await page.clock.fastForward(1100);
  await move('stage');
  await page.clock.fastForward(1100);
  assert.deepEqual(await calls(), []);
  await page.clock.fastForward(800);
  assert.deepEqual(await calls(), [['march', false]]);

  await move('papers');
  await page.evaluate(() => document.getElementById('contents').click());
  await page.clock.fastForward(2500);
  assert.deepEqual(await calls(), [['march', false]]);
  await page.keyboard.press('Escape');
  await page.locator('html:not(.under)').waitFor({ state: 'attached' });
  await page.clock.fastForward(2000);
  assert.deepEqual(await calls(), [
    ['march', false],
    ['coffee', false],
  ]);

  await move('stage');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.fastForward(2000);
  assert.equal((await calls()).length, 2);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.fastForward(2000);
  assert.deepEqual((await calls()).at(-1), ['march', false]);

  await move('papers');
  await page.evaluate(() => document.querySelector('a.note[href="#d-tunes"]').click());
  await page.clock.fastForward(2500);
  assert.equal((await calls()).length, 3);
  await page.evaluate(() => document.querySelector('#d-tunes [data-play="flowers"]').click());
  await page.keyboard.press('Escape');
  await page.clock.fastForward(500);
  // The browser delivers history.back() on its own clock. Run the pending
  // restoration frame after the real navigation event.
  await page.waitForURL(site + '/#order');
  await page.clock.runFor(64);
  await page.locator('html:not(.lidded)').waitFor({ state: 'attached' });
  await page.clock.fastForward(3000);
  assert.deepEqual((await calls()).slice(3), [['flowers', true]]);
  await move('stage');
  await page.clock.fastForward(2000);
  assert.deepEqual((await calls()).slice(4), [['march', false]]);
  await page.close();
}

try {
  await checkMusic(390, 844, 'no-preference');
  await checkMusic(960, 720, 'reduce');
  console.log('Phone and reduced-motion cues passed.');
  for (const path of ['/', '/index.ru.html']) await checkStage(path);
  console.log('Both stage chapters passed.');
  await checkStorm();
  assert.deepEqual(errors, []);
  console.log('Chapter links, keyboard stops, storm artwork and music cues passed.');
} finally {
  await browser.close();
}
