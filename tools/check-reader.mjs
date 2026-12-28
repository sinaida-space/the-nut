// Check the local documents or the staged release with TEST_DIST=1.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { accessibilityIssues, browser, localPage, errors, repo, root, site } from './browser.mjs';
import { checkEntry } from './check-entry.mjs';
import { checkInteractions, checkNoteLinks } from './check-interactions.mjs';
import { checkResearch } from './check-research.mjs';
const pages = readdirSync(root)
  .filter((name) => name.endsWith('.html'))
  .map((name) => (name === 'index.html' ? '' : name));
const venues = JSON.parse(readFileSync(repo + 'data/theatres.json', 'utf8'));
let layouts = 0,
  audits = 0;

async function matrix(width, height, scripts, audit = false) {
  const page = await localPage(width, height, scripts, audit);
  const paths = audit ? [...pages, '#story', 'index.ru.html#atlas'] : pages;
  for (const path of paths) {
    await page.goto(site + '/' + path);
    if (scripts && (path === '' || path.startsWith('index.') || path.startsWith('#'))) {
      await page
        .locator('html:is([data-entry="language"],[data-entry="gate"],[data-entry="story"])')
        .waitFor({ state: 'attached' });
      if (path.includes('#')) await page.locator('main:not([inert])').waitFor();
    }
    await page.evaluate(() => document.fonts.ready);
    if (scripts && !audit && /^(privacy|rights|sources|text)\./.test(path)) {
      const assets = await page.evaluate(() =>
        performance.getEntriesByType('resource').map((r) => [r.name, r.decodedBodySize]),
      );
      const size = (suffix) =>
        assets.filter(([name]) => name.endsWith(suffix)).reduce((sum, [, bytes]) => sum + bytes, 0);
      assert.ok(size('.css') < 36000 && size('.js') < 35000, path + ' exceeded its reading budget');
      assert.ok(
        !assets.some(([url]) => url.endsWith('/variants.css') || url.endsWith('/productions.json')),
        path,
      );
    }
    const overflow = await page.evaluate(() => {
      const bad = [];
      const skip = document.querySelector('.skip:not(:focus)');
      if (skip && getComputedStyle(skip).position !== 'absolute') bad.push('skip link displaces the header');
      if (document.documentElement.scrollWidth > innerWidth) bad.push('document');
      for (const el of document.querySelectorAll('h1,h2,h3,p,li,button,summary,a,nav,header,pre,code')) {
        if (el.closest('dialog:not([open]),.walk .track,.staged .act,.unseen,.skip,[hidden],.strip'))
          continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
        if (
          r.right > innerWidth + 3 ||
          r.left < -3 ||
          (el.clientWidth && el.scrollWidth > el.clientWidth + 6)
        )
          bad.push(el.tagName + ' ' + el.innerText.slice(0, 40));
      }
      return bad;
    });
    if (overflow.length) errors.push(`${width} ${path} — overflow in ${overflow.slice(0, 3).join(', ')}`);
    if (!audit) layouts++;
    if (audit) {
      const issues = await accessibilityIssues(page);
      if (issues.length) errors.push(`${width} ${path} — ${issues.join(', ')}`);
      audits++;
    }
    if (!scripts && width === 320 && path.startsWith('ballet101.')) {
      const ext = path.slice('ballet101'.length);
      assert.equal(
        await page.locator('#mime a[href$="#plot-1892"]').getAttribute('href'),
        'text' + ext + '#plot-1892',
      );
      await page.locator('#feast a[href$="#tunes"]').click();
      await page.locator('#tunes:target').waitFor();
    }
    if (scripts) await page.evaluate(() => sessionStorage.clear());
  }
  await page.close();
}

async function checkReflow(page) {
  for (const [width, height] of [
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(async () => {
      await document.fonts.ready;
      document.querySelectorAll('.chapter')[5].scrollIntoView();
    });
    // Compare the cached position against the actual chapter after rotation.
    await page.waitForFunction(() => {
      const chapters = [...document.querySelectorAll('.chapter')];
      const links = [...document.querySelectorAll('#side li a')];
      const current = chapters.findLastIndex((el) => el.getBoundingClientRect().top <= innerHeight * 0.3);
      const start = chapters[0].getBoundingClientRect().top;
      const end = chapters.at(-1).getBoundingClientRect().bottom;
      const percent = Math.round((-start * 100) / (end - start - innerHeight));
      const meter = document.querySelector('.reading-progress');
      return (
        current === 5 &&
        links[current].getAttribute('aria-current') === 'location' &&
        Number(meter.getAttribute('aria-valuenow')) === percent
      );
    });
  }
}

async function reading(lang) {
  const page = await localPage(390, 844);
  const ext = lang === 'ru' ? '.ru.html' : '.html';
  await page.goto(site + '/index' + ext + '#story');
  const printed = await page.evaluate(async () => {
    const entry = document.querySelector('script[src$="js/entry.js"]').src;
    const props = await import(new URL('./props-gl.js', entry));
    await props.printed();
    const matches = await document.fonts.load('16px "Nut Print"');
    return matches.some((font) => font.status === 'loaded');
  });
  assert.ok(printed, 'Newspaper font did not load');
  await page.locator('#contents').click();
  await page.locator('#d-contents details[data-group="story"] summary').click();
  await page.locator('a.leave[href="#atlas"]').click();
  await page.locator('#atlas:target #where:focus').waitFor();
  assert.equal(await page.locator('#d-contents a[hreflang]').evaluate((a) => a.hash), '#atlas');
  await page.goBack();
  await page.locator('#story:target').waitFor();
  await page.goto(site + '/index' + ext + '#d-lands');
  await page.locator('#d-lands[open] [data-land="ALB"]').click();
  await page.locator('#d-place[open]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#d-place[open]').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('footer .tongue').evaluate((a) => a.hash), '#story');
  await checkNoteLinks(page, site, ext);
  await page.goto(site + '/text' + ext);
  for (const [stop, chapter] of [
    ['plots', lang === 'ru' ? 'балет' : 'the-ballet'],
    ['disputes', lang === 'ru' ? 'любовь' : 'the-love'],
  ]) {
    await page.locator(`.paths a[href="#${stop}"]`).click();
    await page.locator(`#${stop}:target`).waitFor();
    await page.locator(`.chapter:has(#${stop}) .paths a[href="#${chapter}"]`).click();
    await page.locator(`#${chapter}:target`).waitFor();
  }
  await page.goto(site + '/sources' + ext);
  await page.locator('#scope').selectOption('announced');
  const advertised = venues.filter(
    (v) =>
      ['announced', 'excerpts announced'].includes(v.year_means) || v.also?.some((a) => a.when === 'Coming'),
  );
  const shown = await page
    .locator('ul.stages > li:not([hidden])')
    .evaluateAll((elements) => elements.map((li) => li.id));
  assert.deepEqual(shown.sort(), advertised.map((v) => v.id).sort());
  await page.locator('#scope').selectOption('unverified');
  const leads = venues.filter((v) => v.seen === 'search' || v.also?.some((a) => a.seen === 'search'));
  assert.equal(await page.locator('ul.stages > li:visible').count(), leads.length);
  if (!leads.length) {
    assert.match(
      await page.locator('#find [role="status"]').textContent(),
      lang === 'ru' ? /только на результатах поиска/ : /search results alone/,
    );
    assert.ok(await page.locator('#show-results').isDisabled());
  }
  await page.locator('.fine a[hreflang]').click();
  await page.waitForURL(/#type=unverified$/);
  assert.notEqual(await page.locator('html').getAttribute('lang'), lang);
  await page.locator('#reset-search').click();
  await page.locator('#query').fill('Mahiet');
  await page.locator('#query').press('Enter');
  await page.locator('#mahiet .for a').first().click();
  await page.locator('h3:target, h4:target').first().waitFor();
  await page.locator('#side button').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.locator('#side li a:focus').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#side button:focus').count(), 1);
  await page.goto(site + '/text' + ext);
  assert.equal(await page.locator('#bookmark').isChecked(), false);
  await checkReflow(page);
  await page.locator('#bookmark').check();
  await page.locator('#who-made-the-roles').evaluate((el) => el.scrollIntoView());
  await page.waitForFunction(
    () => Number(document.querySelector('[role=progressbar]').getAttribute('aria-valuenow')) > 0,
  );
  await page.goto(site + '/text' + ext);
  assert.equal(await page.locator('.resume').getAttribute('href'), '#who-made-the-roles');
  await page.locator('.resume').click();
  await page.locator('#who-made-the-roles:target').waitFor();
  await page.goto(site + '/privacy' + ext);
  await page.locator('#forget').click();
  assert.equal(await page.evaluate(() => sessionStorage.getItem('the-nut-bookmark')), null);
  await page.goto(site + '/sources' + ext + '#venue-001-b');
  await page.locator('#venue-001-b:target .entry-actions').waitFor();
  assert.equal(
    await page.evaluate(() =>
      performance.getEntriesByType('resource').some((r) => r.name.endsWith('productions.json')),
    ),
    false,
  );
  await page.goto(site + '/sources' + ext + '#compare=venue-001,venue-014');
  await page.locator('#compare table').waitFor();
  const names = await page.locator('#compare table').textContent();
  assert.match(names, /Vainonen/);
  assert.match(names, /Balanchine/);
  await page.locator('.fine a[hreflang]').click();
  await page.waitForURL(/#compare=venue-001,venue-014$/);
  await page.locator('#compare table').waitFor();
  await page.goto(site + '/evening' + ext);
  await page.locator('html.ready').waitFor();
  assert.equal(
    await page.evaluate(
      () => performance.getEntriesByType('resource').filter((r) => r.name.includes('/media/evening/')).length,
    ),
    1,
  );
  await page.locator('.skip').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.locator('main .edition:focus').waitFor();
  await page.keyboard.press('Enter');
  await page.locator(lang === 'ru' ? '#один-вечер:target' : '#one-evening:target').waitFor();
  await page.locator('#map .tongue').click();
  await page.locator(lang === 'ru' ? '#one-evening:target' : '#один-вечер:target').waitFor();

  await page.goto(site + '/study' + ext);
  await page.waitForFunction(() => history.state?.y === 0);
  const overflow = await page.evaluate(async () => {
    await document.fonts.ready;
    const root = document.documentElement;
    root.style.fontSize = '200%';
    const extra = root.scrollWidth - root.clientWidth;
    root.style.removeProperty('font-size');
    return extra;
  });
  assert.equal(overflow, 0, 'Study reflows at double text size');
  await page.locator('#map a[href="#snow"]').click();
  await page.locator('#side button').click();
  const y = await page.evaluate(() => {
    scrollBy(0, 660);
    return scrollY;
  });
  await page.locator('#side a[href="#home"]').click();
  await page.locator('#home:target').waitFor();
  await page.goBack();
  await page.waitForFunction((y) => location.hash === '#snow' && Math.abs(scrollY - y) < 2, y);
  await page.goBack();
  await page.waitForFunction(() => !location.hash && scrollY === 0);
  await page.goForward();
  await page.waitForFunction((y) => location.hash === '#snow' && Math.abs(scrollY - y) < 2, y);
  await page.locator('footer .tongue').click();
  await page.locator('#snow:target').waitFor();
  assert.notEqual(await page.locator('html').getAttribute('lang'), lang);

  // Neither reading mode nor a direct reference should start the film.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const ending of ['?v=2&read#s-atlas', '#sources']) {
    await page.goto(site + '/snowfall' + ext + ending);
    await page.locator('html.plain #read :target').waitFor();
    const scripts = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name));
    assert.ok(!scripts.some((url) => /\/(snowfall|snowfall-sound|cinema|score|volume)\.js$/.test(url)));
    assert.ok((await page.locator('footer .tongue').getAttribute('href')).endsWith(ending));
  }
  await page.close();
}
try {
  if (!process.argv.includes('--flows'))
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [820, 1180],
      [844, 390],
      [1280, 720],
      [1440, 900],
    ]) {
      await matrix(width, height, true);
      if ([390, 1280].includes(width)) await matrix(width, height, true, true);
      if ([320, 820, 1280].includes(width)) await matrix(width, height, false);
    }
  for (const lang of ['en', 'ru']) {
    await reading(lang);
  }
  await checkEntry(localPage, site);
  await checkResearch(localPage, site);
  await checkInteractions(localPage, site);
} finally {
  await browser.close();
  if (errors.length) console.error(errors.join('\n'));
}
assert.equal(errors.length, 0);
console.log(`Passed ${layouts} layout checks, ${audits} axe scans and both reading paths.`);
