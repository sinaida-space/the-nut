// Device-sized touch viewports in the selected rendering engine.
// Hardware GPU, audio routing and assistive technology still need separate checks.
import assert from 'node:assert/strict';
import { browser, localPage, site, errors } from './browser.mjs';
import { checkMemoryLayers, checkNoteLinks } from './check-interactions.mjs';

async function smoke(width, height, suffix) {
  const page = await localPage(width, height);
  const check = async () => {
    await page.evaluate(() => document.fonts.ready);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Horizontal overflow at ' + width + ' ' + page.url(),
    );
  };
  try {
    await page.goto(site + '/');
    await page.locator('#tongue a[lang="' + (suffix ? 'ru' : 'en') + '"]').click();
    await page.locator('#gate:not([hidden])').waitFor();
    await check();
    await page.locator('#gate [value="silence"]').click();
    await page
      .locator('html[data-entry="story"]:not(.waiting), #hush:not([hidden])')
      .first()
      .waitFor({ state: 'attached' });
    if (await page.locator('#continue').isVisible()) await page.locator('#continue').click();
    await page.locator('html[data-entry="story"]:not(.waiting) main').waitFor();
    await check();
    await page.goto(site + '/sources' + suffix + '.html#compare=venue-001,venue-014');
    await page.locator('#comparison table').waitFor();
    assert.match(await page.locator('#comparison table').textContent(), /Vainonen/);
    const selector = page.locator('#pickers select').first();
    const filter = page.locator('#pickers input').first();
    const total = await selector.locator('option').count();
    await filter.fill('venue-065-b');
    assert.equal(await selector.inputValue(), 'venue-065-b');
    await filter.fill('');
    assert.equal(await selector.locator('option').count(), total);
    assert.equal(await selector.inputValue(), 'venue-065-b');
    if (width <= 760) {
      await page.locator('.jump-pair').click();
      await page.locator('#comparison:focus').waitFor();
    }
    await check();
    await page.goto(site + '/text' + suffix + '.html#who-made-the-roles');
    await page.locator('#who-made-the-roles:target a').first().waitFor();
    await check();
    await page.goto(site + '/versions' + suffix + '.html#plots-later');
    await page.locator('#plots-later:target').waitFor();
    assert.equal(await page.locator('#plots .plot-card').count(), 12);
    await page.locator('a[href="#plot-balanchine"]').click();
    await page.locator('#plot-balanchine:target .plot-more summary').click();
    await page.locator('#plot-balanchine .plot-more[open] p').waitFor();
    await page.locator('#plot-enb .plot-src a[href$="#enbfairy"]').scrollIntoViewIfNeeded();
    await check();
    await page.locator('.plots-head a[hreflang]').click();
    await page.locator('#plot-balanchine:target').waitFor();
    await check();
    if (width <= 760) await checkNoteLinks(page, site, suffix + '.html');
    if (width <= 760 && !suffix) {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(site + '/#memory');
      await checkMemoryLayers(page);
    }
  } finally {
    await page.close();
  }
}

try {
  for (const [width, height] of [
    [390, 844],
    [820, 1180],
    [1440, 900],
  ]) {
    for (const suffix of ['', '.ru']) await smoke(width, height, suffix);
  }
} finally {
  await browser.close();
  if (errors.length) console.error(errors.join('\n'));
}
assert.equal(errors.length, 0);
console.log(browser.browserType().name(), 'passed both languages at phone, tablet and desktop widths.');
