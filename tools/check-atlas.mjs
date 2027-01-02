import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { root } from './browser.mjs';

async function checkStory(dialog, country, story, place) {
  const actual = await dialog.evaluate((d) => ({
    title: d.querySelector('h2').textContent,
    text: d.querySelector('p').textContent,
    credit: d.querySelector('.who').textContent,
    sources: [...d.querySelectorAll('.proof a')].map((a) => [
      a.getAttribute('href'),
      a.parentNode.textContent,
    ]),
    overflow: d.querySelector('.inside').scrollWidth - d.querySelector('.inside').clientWidth,
  }));
  assert.equal(actual.title, story.head);
  assert.equal(actual.text, story.text);
  assert.ok(actual.credit.includes(place.city) && actual.credit.includes(place.year), story.city);
  assert.equal(actual.overflow, 0, story.city);
  // When the same link appears twice, the city's more specific citation wins.
  const expected = new Map([...country.sources, ...story.sources].map((s) => [s.url, s.cite]));
  const sources = new Map(actual.sources);
  assert.equal(actual.sources.length, expected.size, story.city);
  for (const [url, cite] of expected) assert.ok(sources.get(url)?.includes(cite), story.city + ' ' + url);
}

export async function checkAtlas(localPage, site) {
  for (const suffix of ['', '.ru']) {
    const data = (file) => JSON.parse(readFileSync(root + 'data/' + file + suffix + '.json', 'utf8'));
    const countries = data('countries').filter((c) => c.stories?.length);
    const places = data('places');
    const page = suffix ? await localPage(390, 844) : await localPage(1100, 720);
    const requests = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith('/data/')) requests.push(path);
    });
    try {
      await page.goto(site + '/index' + suffix + '.html#atlas');
      const where = page.locator('html.noball #where');
      await where.focus();
      const search = page.locator('#land-search');
      const count = page.locator('#land-count[role="status"]');
      const total = await page.locator('[data-land]').count();
      const dialog = page.locator('#d-place[open]');
      const press = (key) => page.keyboard.press(key);
      const visited = [];
      for (const country of countries) {
        await press('Enter');
        await page.locator('#d-lands[open]').waitFor();
        await press('Tab');
        assert.ok(await search.evaluate((el) => el.matches(':focus')));
        if (!visited.length) {
          await search.fill('zzz');
          assert.match(await count.textContent(), suffix ? /Ничего не найдено/ : /Nothing found/);
        }
        await search.fill(country.name);
        assert.equal(
          (await count.textContent()).replace(/\s+/g, ' '),
          suffix ? `Страны: 1 из ${total}` : `1 of ${total} countries`,
        );
        await press('Tab');
        assert.equal(await page.locator(':focus').getAttribute('data-land'), country.id);
        await press('Enter');
        await dialog.waitFor();
        const multiple = country.stories.length > 1;
        const choices = dialog.locator('.text').getByRole('button');
        assert.equal(await choices.count(), multiple ? country.stories.length : 0, country.name);
        if (multiple) assert.equal(await dialog.locator('h2').textContent(), country.name);
        for (const [i, story] of country.stories.entries()) {
          if (multiple) {
            for (let j = 0; j <= i; j++) await press('Tab');
            const button = dialog.getByRole('button', { name: story.city + ' ' + story.head, exact: true });
            assert.ok(await button.evaluate((el) => el.matches(':focus-visible')), story.city);
            await press(i % 2 ? 'Space' : 'Enter');
            await dialog.locator('h2:focus').waitFor();
            assert.equal(await button.getAttribute('aria-current'), 'true');
          }
          const place = places.find((p) => p.city === story.city);
          await checkStory(dialog, country, story, place);
          visited.push(story.city);
        }
        await press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        assert.ok(await where.evaluate((el) => el.matches(':focus')));
      }
      assert.deepEqual(visited.sort(), places.map((p) => p.city).sort());
      assert.deepEqual(requests, ['/data/countries' + suffix + '.json']);
    } finally {
      await page.close();
    }
  }
}

// The programme can open a country before the reader reaches the globe.
export async function checkSlowGlobe(localPage, site) {
  const page = await localPage(390, 844);
  const release = Promise.withResolvers();
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(site + '/#d-lands');
    const argentina = page.locator('#d-lands[open] [data-land="ARG"]');
    await argentina.click();
    const title = page.locator('#d-place[open] h2');
    const story = await title.textContent();
    assert.equal(await page.locator('#ball canvas').count(), 0);
    await page.keyboard.press('Escape');
    await title.waitFor({ state: 'hidden' });
    await page.locator('#atlas').evaluate((el) => el.scrollIntoView());
    await page.waitForFunction(() => document.querySelector('#ball canvas')?.width > 300);
    assert.equal(await page.locator('#country h3').textContent(), 'Buenos Aires');

    // On a fresh visit, hold the map until a story opens, then truncate the response.
    await page.route('**/data/world.json', async (route) => {
      await release.promise;
      await route.fulfill({ contentType: 'application/json', body: '{' });
    });
    await page.goto(site + '/?visit=2#atlas');
    await page.locator('#where').click();
    await argentina.click();
    assert.equal(await title.textContent(), story);
    release.resolve();
    await page.locator('html.noball').waitFor({ state: 'attached' });
    assert.equal(await title.textContent(), story);
    assert.equal(await page.locator('#country h3').textContent(), 'Buenos Aires');
  } finally {
    release.resolve();
    await page.close();
  }
}
