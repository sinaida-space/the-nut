// Startup budgets count decoded first-party script bytes, independent of CDN
// compression. The language and sound choices must work without story assets.
import assert from 'node:assert/strict';

async function budget(page, stage, maxCount, maxKiB, forbidden) {
  const { names, bytes, fonts, media } = await page.evaluate(async () => {
    await document.fonts.ready;
    const resources = performance.getEntriesByType('resource');
    const scripts = resources.filter((r) => new URL(r.name).pathname.includes('/js/'));
    return {
      names: scripts.map((r) => new URL(r.name).pathname.split('/').pop()),
      bytes: scripts.reduce((total, r) => total + r.decodedBodySize, 0),
      fonts: resources.filter((r) => r.name.endsWith('.woff2')).reduce((n, r) => n + r.decodedBodySize, 0),
      media: resources.some((r) => new URL(r.name).pathname.includes('/media/')),
    };
  });
  assert.ok(names.includes('entry.js') && bytes > 0, stage + ' has no startup measurements');
  assert.ok(names.length <= maxCount, stage + ' loaded ' + names.length + ' scripts');
  assert.ok(bytes <= maxKiB * 1024, stage + ' loaded ' + bytes + ' script bytes');
  assert.deepEqual(
    names.filter((name) => forbidden.includes(name)),
    [],
    stage + ' loaded deferred code',
  );
  assert.equal(media, false, stage + ' requested story artwork');
  if (stage === 'Language choice')
    assert.ok(fonts > 0 && fonts <= 180 * 1024, stage + ' loaded ' + fonts + ' font bytes');
}

async function choice(page, site, ru) {
  // A delayed import between the click and AudioContext can lose the gesture
  // on mobile. Check the actual click stack, not a browser autoplay setting.
  await page.addInitScript(() => {
    let clicking = false;
    window.addEventListener(
      'click',
      () => {
        clicking = true;
      },
      true,
    );
    window.addEventListener('click', () => {
      clicking = false;
    });
    window.audioClicks = [];
    window.AudioContext = class extends window.AudioContext {
      constructor(...args) {
        super(...args);
        window.audioClicks.push(clicking && navigator.userActivation.isActive);
      }
    };
  });

  await page.goto(site + (ru ? '/index.ru.html' : '/'));
  const deferred = ['variants.js', 'dream.js', 'phone.js', 'prelude.js', 'globe.js'];
  if (!ru) {
    await page.locator('#tongue:not([hidden])').waitFor();
    await budget(page, 'Language choice', 6, 24, [...deferred, 'sound.js', 'score.js']);
  } else {
    await page.locator('#gate:not([hidden])').waitFor();
  }
  await page.locator('.skip').focus();
  await page.keyboard.press('Enter');
  if (!ru) {
    await page.locator('#tongue a[lang="en"]:focus').waitFor();
    await page.keyboard.press('Enter');
  }
  await page.locator('#gate [value="sound"]:focus').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await budget(page, 'Entrance', 19, 120, deferred);
  if (ru) await page.locator('#gate [value="silence"]').focus();
  await page.keyboard.press('Enter');
  await page.locator('html[data-entry="story"]:not(.waiting) main:focus').waitFor();
  assert.deepEqual(await page.evaluate(() => window.audioClicks), ru ? [] : [true]);
  const scripts = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname.split('/').pop()),
  );
  assert.ok(scripts.includes('variants.js'));
  assert.ok(!scripts.includes('dream.js') && !scripts.includes('prelude.js'));
  await page.reload();
  await page.locator('html[data-entry="story"]:not(.waiting)').waitFor();
  assert.deepEqual(
    await page.evaluate(() => window.audioClicks),
    [],
    'Reload started sound without a gesture',
  );
}

export async function checkEntry(localPage, site) {
  for (const [width, height] of [
    [390, 844],
    [820, 1180],
    [1440, 900],
  ]) {
    for (const ru of [false, true]) {
      const page = await localPage(width, height);
      try {
        await choice(page, site, ru);
      } finally {
        await page.close();
      }
    }
  }

  const page = await localPage(390, 844);
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(site + '/');
    await page.locator('#tongue:not([hidden])').waitFor();
    assert.equal(await page.locator('#contents').isVisible(), false, 'The first screens ask one thing');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('#tongue a[lang="en"]').click();
    await page.locator('#gate [value="silence"]').click();
    await page.locator('html[data-entry="story"]:not(.waiting)').waitFor();
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(site + '/index.ru.html#coffee');
    await page.locator('dialog[open] #coffee:focus').waitFor();
  } finally {
    await page.close();
  }

  const restricted = await localPage(390, 844);
  try {
    await restricted.addInitScript(() => {
      Object.defineProperty(window, 'sessionStorage', {
        get() {
          throw new DOMException('Storage disabled', 'SecurityError');
        },
      });
      window.AudioContext = undefined;
    });
    await restricted.goto(site + '/');
    await restricted.locator('#tongue a[lang="en"]').click();
    await restricted.locator('#gate [value="sound"]').click();
    await restricted.locator('html[data-entry="story"]:not(.waiting)').waitFor();
  } finally {
    await restricted.close();
  }

  // An audio device can fail after construction, even near the end of setup.
  for (const fail of ['createDynamicsCompressor', 'createConvolver']) {
    const page = await localPage(390, 844);
    try {
      await page.addInitScript((method) => {
        AudioContext.prototype[method] = () => {
          throw new Error('Device unavailable');
        };
        const close = AudioContext.prototype.close;
        AudioContext.prototype.close = function () {
          window.closedDevice = true;
          return close.call(this);
        };
      }, fail);
      await page.goto(site + '/index.ru.html');
      await page.locator('#gate [value="sound"]').click();
      await page.locator('html[data-entry="story"]:not(.waiting)').waitFor();
      assert.ok(
        await page.evaluate(
          () => window.closedDevice && sessionStorage.getItem('the-nut-mode') === 'silence',
        ),
      );
    } finally {
      await page.close();
    }
  }

  // Hold the response until the reader has actually seen the alternative.
  // This covers both a slow first module and an inert entrance after a tap.
  for (const [path, script, ready] of [
    ['/', 'entry.js', '#tongue:not([hidden])'],
    ['/index.ru.html', 'words.ru.js', '#gate:not([hidden])'],
    ['/index.ru.html', 'variants.js', 'html[data-entry="story"]:not(.waiting) main'],
  ]) {
    const page = await localPage(320, 568);
    let release;
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    try {
      await page.route('**/js/' + script, async (route) => {
        await pending;
        await route.fallback();
      });
      await page.goto(site + path, { waitUntil: 'commit' });
      if (script === 'variants.js') await page.locator('#gate [value="silence"]').click();
      await page.locator('#recovery.loading .delay').waitFor();
      const links = page.locator('#recovery a:visible');
      assert.deepEqual(await links.evaluateAll((items) => items.map((a) => a.getAttribute('href')).sort()), [
        'text.html',
        'text.ru.html',
      ]);
      assert.ok(await links.first().evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight));
      release();
      await page.locator(ready).waitFor();
      if (script === 'words.ru.js') {
        await page.getByRole('button', { name: 'Выбрать тему' }).waitFor();
      }
      await page.locator('#recovery').waitFor({ state: 'hidden' });
    } finally {
      release();
      await page.close();
    }
  }

  // A missing bootstrap leaves the reading layout intact, even if the
  // deferred entry module still arrives and the browser skips <noscript>.
  for (const [path, blocked, text] of [
    ['/#story', 'early', 'text.html'],
    ['/index.ru.html', '*', 'text.ru.html'],
  ]) {
    const page = await localPage(390, 844, true, false, { allowFailure: true });
    try {
      await page.route('**/js/' + blocked + '.js', (request) => request.abort());
      await page.goto(site + path);
      await page.locator('main:not([inert]) #story h2').first().waitFor();
      assert.equal(await page.locator('#contents').isVisible(), false);
      await page.locator('.noscript a[href="' + text + '"]').click();
      await page.waitForURL(site + '/' + text);
    } finally {
      await page.close();
    }
  }

  for (const [route, blocked] of [
    ['/', 'entry.js'],
    ['/', 'tongue.js'],
    ['/index.ru.html', 'entry-gate.js'],
    ['/#story', 'variants.js'],
    ['/index.ru.html', 'variants.js'],
  ]) {
    const page = await localPage(390, 844, true, false, { allowFailure: true });
    try {
      await page.route('**/js/' + blocked, (request) => request.abort());
      await page.goto(site + route);
      if (blocked === 'variants.js' && !route.includes('#')) {
        await page.locator('#gate [value="silence"]').click();
      }
      await page.locator('#recovery a').first().click();
      await page.waitForURL(/\/text(\.ru)?\.html$/);
    } finally {
      await page.close();
    }
  }
}
