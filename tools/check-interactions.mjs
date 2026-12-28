// Count browser work instead of timing a shared test runner. These probes are
// attached to the local page only, after the initial layout has settled.
import assert from 'node:assert/strict';

async function measure(page, path, ready, scroll = false) {
  await page.goto(path);
  await page.locator(ready).waitFor();
  return page.evaluate(async (scroll) => {
    const frame = () => new Promise(requestAnimationFrame);
    await document.fonts.ready;
    await frame();
    await frame();
    const previous = Element.prototype.getBoundingClientRect;
    let reads = 0;
    Element.prototype.getBoundingClientRect = function () {
      reads++;
      return previous.call(this);
    };
    try {
      for (let i = 0; i < 36; i++) {
        if (scroll) scrollTo(0, 2000 + i * 90);
        await frame();
      }
      await frame();
      return reads;
    } finally {
      Element.prototype.getBoundingClientRect = previous;
    }
  }, scroll);
}

export async function checkMemoryLayers(page) {
  await page.locator('#scene .extra.branches').waitFor({ state: 'attached' });
  assert.equal(await page.locator('#scene .extra.cross').count(), 1);
}

export async function checkNoteLinks(page, site, ext) {
  await page.goto(site + '/evening' + ext + '#ref-snow');
  const citation = page.locator('#programme[open] #ref-snow:target:focus');
  await citation.waitFor();
  await page.locator('#programme a[hreflang]').click();
  await citation.waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), ext === '.html' ? 'ru' : 'en');
  await page.locator('#ref-two .source-link').click();
  await page.locator('#ref-two:target:focus').waitFor();
  await page.goBack();
  await citation.waitFor();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !location.hash && !document.querySelector('dialog[open]'));

  await page.goto(site + '/adagio' + ext + '#d-cry');
  await page.locator('#d-cry[open] .shut').click();
  await page.waitForFunction(() => !location.hash);
  await page.locator('footer .tongue').click();
  // Let the translated page load its fonts before the next navigation.
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('dialog[open]').count(), 0);
}

// Exercise the desktop scene manager without a GPU. The optional renderer
// exists before its artwork is available and must leave the background visible.
async function checkPapers(page) {
  await page.route(
    '**/js/papers.js',
    (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `export function create() {
        window.flights = Promise.withResolvers();
        return Object.assign(() => {}, { ready: window.flights.promise });
      }`,
      }),
    { times: 1 },
  );
  await page.evaluate(async () => {
    const entry = document.querySelector('script[src$="js/entry.js"]').src;
    const { scenery } = await import(new URL('./story-scenes.js', entry));
    const versions = { el: document.querySelector('#versions'), through: 0 };
    const scenes = scenery({ redraw() {}, busy: () => false, versions, tour: { at: 0, to: 0 } });
    const act = { id: 'papers', through: 0.35, eased: 0.35 };
    window.cover = () => {
      scenes.read(act, 1, [], 200, 1.8);
      return scenes.paint();
    };
    scenes.build(act);
  });
  await page.waitForFunction(() => window.flights);
  assert.equal(await page.evaluate(() => window.cover()), 0);
  await page.evaluate(() => window.flights.reject(new Error('Missing artwork')));
  await page.locator('.fall').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.cover()), 0);
}

export async function checkInteractions(localPage, site) {
  const page = await localPage(390, 844);
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const entrance = await measure(page, site + '/', '#tongue:not([hidden])');
    assert.ok(entrance <= 4, 'Language links measured repeatedly during animation');
    await checkPapers(page);
    // One bad image must leave a slot free for a visible neighbour.
    await page.route(
      '**/media/nut/000.webp',
      (route) => route.fulfill({ contentType: 'image/webp', body: 'truncated' }),
      { times: 1 },
    );
    await page.goto(site + '/#story');
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.rock img')].some(
        (img) => !img.hidden && img.naturalWidth && +img.style.opacity > 0,
      ),
    );
    assert.ok((await page.locator('#scene .rock img').count()) <= 3, 'Story opened too many frames');
    const crystals = page.locator('#scene .way .crystal');
    assert.equal(await crystals.count(), 0);
    // Sample a background layer across two short swipes. It should follow the
    // page monotonically from rest, including the very first animated frame.
    const motion = await page.evaluate(async () => {
      await document.fonts.ready;
      const sky = document.querySelector('#scene .sky');
      const offset = () => -new DOMMatrixReadOnly(sky.style.transform).m42;
      const steps = [];
      for (const direction of [1, -1]) {
        let last = offset();
        scrollBy(0, direction * 300);
        const deltas = [];
        for (let i = 0; i < 10; i++) {
          await new Promise(requestAnimationFrame);
          const current = offset();
          deltas.push(direction * (current - last));
          last = current;
        }
        steps.push(deltas);
      }
      return steps;
    });
    for (const deltas of motion) {
      assert.ok(
        deltas.some((d) => d > 0),
        'Story layer did not follow the scroll',
      );
      assert.ok(
        deltas.every((d) => d >= 0),
        'Story layer moved against the scroll',
      );
    }
    await page.evaluate(() => document.getElementById('order').scrollIntoView());
    await crystals.first().waitFor({ state: 'attached' });
    assert.equal(await crystals.count(), 3);
    await page.evaluate(() => document.getElementById('memory').scrollIntoView());
    await checkMemoryLayers(page);
    // The same artwork should load if the browser blocks the resize worker.
    await page.route('**/js/phone-worker.js', (route) => route.abort());
    await page.goto(site + '/index.ru.html#memory');
    await checkMemoryLayers(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const text = await measure(page, site + '/text.html', '#side', true);
    assert.ok(text <= 16, 'Text scroll repeatedly measured chapters');
    const story = await measure(page, site + '/#story', 'html[data-entry="story"]:not(.waiting) main', true);
    assert.ok(story <= 64, 'Story scroll repeatedly measured scenes');

    await page.goto(site + '/sources.html#compare=venue-001,venue-014');
    await page.locator('#comparison table').waitFor();
    const { size, changes } = await page
      .locator('#pickers input')
      .first()
      .evaluate(async (input) => {
        const size = document.querySelector('#pickers select').options.length;
        let changes = 0;
        const observer = new MutationObserver((records) => {
          for (const r of records) changes += r.addedNodes.length + r.removedNodes.length;
        });
        observer.observe(document.querySelector('#pair'), { childList: true, subtree: true });
        for (const query of ['a', 'an', 'ang', 'ange', 'ang', 'an', 'a', '']) {
          input.value = query;
          input.dispatchEvent(new Event('input'));
          await new Promise(requestAnimationFrame);
        }
        observer.disconnect();
        return { size, changes };
      });
    // Narrowing and widening once should detach and reinsert each option
    // at most once, plus room for changes to the chosen pair and its labels.
    assert.ok(size && changes <= 2 * size + 96, 'Comparison rebuilt unchanged options or table rows');
    console.log(
      `Geometry reads over 36 frames (language, text, story) ${entrance}, ${text}, ${story}. Comparison node changes ${changes}.`,
    );
  } finally {
    await page.close();
  }
}
