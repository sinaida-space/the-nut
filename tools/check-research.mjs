import assert from 'node:assert/strict';
import { accessibilityIssues } from './browser.mjs';

async function checkSearch(page) {
  const scope = page.locator('#scope');
  const query = page.locator('#query');
  const search = async (term) => {
    await query.fill(term);
    await query.press('Enter');
  };
  const venues = () =>
    page.locator('ul.stages > li:not([hidden])').evaluateAll((items) => items.map((li) => li.id).sort());
  for (const [id, selector] of [
    ['references', 'main > ol .source-link'],
    ['rooms', 'main > h3 + ul > li'],
  ]) {
    assert.equal(
      Number(await page.locator('[data-total="' + id + '"]').textContent()),
      await page.locator(selector).count(),
    );
  }
  await scope.selectOption('map');
  await search('Jakarta');
  const jakarta = await venues();
  assert.ok(jakarta.includes('venue-155') && jakarta.includes('venue-467'));
  await search('Джакарта');
  assert.deepEqual(await venues(), jakarta);
  await search('Toulouse 2025');
  assert.ok((await venues()).includes('venue-034'));
  await search('venue-001 2026');
  assert.deepEqual(await venues(), [], 'A review date cannot stand in for the date of the staging');

  await scope.selectOption('announced');
  await search('Copenhagen Balanchine');
  assert.deepEqual(await venues(), [], 'The announcement concerns another choreographer');
  await page.locator('#all-entries').click();
  assert.equal(await query.inputValue(), 'Copenhagen Balanchine');
  assert.equal(await scope.inputValue(), '');
  assert.ok(await page.locator('#venue-065 .primary').isVisible());
  assert.ok(await page.locator('#venue-065-b').isHidden());
  await search('Gregory Dean Дания');
  assert.deepEqual(await venues(), ['venue-065']);
  assert.ok(await page.locator('#venue-065 .primary').isHidden());
  assert.equal(await page.locator('#venue-065 > a[href]').count(), 0, 'No link to the other staging');
  assert.ok(await page.locator('#venue-065-b a[href^="https"]').isVisible());
  await search('corps de ballet');
  await page.locator('#find a[href="#term-corps"]').click();
  await page.locator('#glossary[open] #term-corps:target').waitFor();
  assert.equal(await page.locator('#venue-065 > a[href]').count(), 1);
}

async function exerciseCatalogue(page, url) {
  // Denied clipboard permission must leave a selectable, clean permalink.
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.goto(url + '?visit=1#q=Mahiet');
  await page.locator('#show-results').focus();
  await page.keyboard.press('Enter');
  await page.locator('#mahiet:focus').waitFor();
  assert.equal(new URL(page.url()).hash, '#q=Mahiet');
  assert.ok(
    await page
      .locator('#mahiet')
      .evaluate(
        (el) =>
          el.getBoundingClientRect().top >= document.querySelector('.bar').getBoundingClientRect().bottom,
      ),
  );
  await page.locator('#mahiet .source-link').click();
  await page.locator('#mahiet .entry-actions button').click();
  const fallback = page.locator('.copy-result input:focus');
  assert.equal(await fallback.inputValue(), url + '#mahiet');
  await checkSearch(page);
  await page.locator('#scope').selectOption('map');
  await page.locator('#query').fill('venue-065-b');
  await page.locator('#query').press('Enter');
  assert.ok(await page.locator('#venue-065:focus').isVisible());
  await page.locator('#venue-065-b .permalink').click();
  assert.match(await page.locator('#venue-065-b .entry-context').textContent(), /Copenhagen|Копенгаген/);
  await page.locator('#venue-065-b .entry-actions a').click();
  await page.locator('#comparison table').waitFor();
  const fields = page.locator('#pickers input');
  const choices = page.locator('#pickers select');
  assert.equal(await choices.first().inputValue(), 'venue-065-b');
  assert.equal(await choices.last().inputValue(), 'venue-065');
  const headers = await page.locator('#comparison thead th').allTextContents();
  assert.notEqual(headers[0], headers[1]);
  const original = await page.locator('#comparison table').elementHandle();
  const ids = await choices.first().evaluate((select) => [...select.options].map((o) => o.value));
  await fields.first().fill('venue-065-b');
  await fields.first().fill('');
  assert.ok(await original.evaluate((table) => table.isConnected), 'Same selection keeps the existing table');
  assert.deepEqual(await choices.first().evaluate((select) => [...select.options].map((o) => o.value)), ids);
  // Read the browser's fragment directly. Playwright's cached URL can lag a
  // synchronous replaceState by one protocol event after fill/selectOption.
  const fragment = () => page.evaluate(() => location.hash);
  await choices.last().selectOption('venue-065-b');
  assert.equal(await fragment(), '#compare');
  assert.ok(await page.locator('#pair .copy').isDisabled());
  await choices.last().selectOption('venue-014');
  assert.equal(await fragment(), '#compare=venue-065-b,venue-014');
  await fields.last().fill('no such staging');
  assert.equal(await fragment(), '#compare', 'No stale pair in the URL after an empty search');
  assert.equal(await choices.last().isDisabled(), true);
  assert.equal(await page.locator('#comparison table').count(), 0, 'No stale pair after an empty search');
  await fields.last().fill('Ballet Academy of Indonesia');
  assert.equal(await choices.last().inputValue(), 'venue-467');
  // Later research may turn a search lead or an announcement into a documented production.
  for (const selector of ['[data-evidence="search"]', '[data-status="announced"]']) {
    const expected = await page.locator(`#venue-065-b${selector}, #venue-467${selector}`).count();
    assert.equal(await page.locator('#comparison ' + selector).count(), expected);
  }
  await page.locator('#pair .copy').click();
  assert.equal(await fallback.inputValue(), url + '#compare=venue-065-b,venue-467');

  await page.locator('#query').fill('Mahiet');
  await page.locator('#query').press('Enter');
  assert.ok(await page.locator('#compare').isHidden());
  await page.locator('#reset-search').click();
  assert.ok(await page.locator('#compare[open]').isVisible());
  assert.equal(await choices.last().inputValue(), 'venue-467');

  await page.locator('#glossary summary').click();
  await page.locator('#downloads summary').click();
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(overflow, false, 'Open research tools fit the viewport');
  const issues = await accessibilityIssues(page);
  assert.deepEqual(issues, [], 'Accessibility checks with the research tools open');

  await page.goto(url + '#compare=missing,venue-014');
  await page.locator('#pair:not([hidden])').waitFor();
  assert.equal(await choices.first().inputValue(), '');
  assert.equal(await page.locator('#pair .copy').isDisabled(), true);
  await page.goto(url + '#term-corps');
  await page.locator('#glossary[open] #term-corps:target').waitFor();
  await page.goto(url + '?visit=1#q=snow~story');
  assert.equal(await page.locator('#query').inputValue(), 'snow~story');
}

export async function checkResearch(localPage, site) {
  for (const [width, height, file] of [
    [320, 568, 'sources.ru.html'],
    [820, 1180, 'sources.html'],
  ]) {
    const page = await localPage(width, height, true, true);
    try {
      await exerciseCatalogue(page, site + '/' + file);
    } finally {
      await page.close();
    }
  }

  const interrupted = await localPage(390, 844, true, false, { allowFailure: true });
  try {
    const url = site + '/sources.ru.html#compare=venue-065-b,venue-014';
    await interrupted.route('**/js/comparison.js', (route) => route.abort(), { times: 1 });
    await interrupted.goto(url);
    await interrupted.getByRole('button', { name: 'Перезагрузить страницу' }).click();
    await interrupted.locator('#comparison table').waitFor();
    assert.equal(interrupted.url(), url);
    assert.equal(await interrupted.locator('#pickers select').first().inputValue(), 'venue-065-b');

    // The Russian return label can take the header to three rows in a fallback font.
    await interrupted.route('**/*.woff2', (route) => route.abort());
    await interrupted.goto(site + '/sources.ru.html?fallback#gutenberg~story', {
      referer: site + '/index.ru.html',
    });
    await interrupted.locator('#gutenberg .entry-actions').waitFor();
    assert.equal(await interrupted.evaluate(() => history.state?.route?.way), 'story');
    assert.ok(
      await interrupted.evaluate(() => {
        const top = document.getElementById('gutenberg').getBoundingClientRect().top;
        return top >= document.querySelector('.bar').getBoundingClientRect().bottom && top < innerHeight;
      }),
      'Fallback font obscured the Russian citation',
    );
  } finally {
    await interrupted.close();
  }

  const page = await localPage(390, 844);
  try {
    // An incomplete index must leave the static records and their links intact.
    await page.route('**/data/productions.json', (route) => route.fulfill({ json: {} }), { times: 1 });
    await page.goto(site + '/sources.html#compare');
    await page.locator('#compare .pair-state button').waitFor();
    assert.equal(await page.locator('#venue-001 > a:first-child').count(), 1);
    await page.locator('#compare .pair-state button').click();
    await page.locator('#comparison table').waitFor();
  } finally {
    await page.close();
  }
}
