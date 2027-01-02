// Use real keyboard navigation in the moving story, including the first Tab
// from a fragment. A scripted focus on arrival would mask skipped links.
import assert from 'node:assert/strict';
import { browser, errors, localPage, site } from './browser.mjs';

async function checkStory(path, width, height, count, large = false) {
  const page = await localPage(width, height);
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(site + path);
    await page.locator('html.staged:not(.waiting) .road').first().waitFor({ state: 'attached' });
    await page.evaluate(async (large) => {
      if (large) document.documentElement.style.fontSize = '200%';
      await document.fonts.ready;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, large);
    const pages = page.locator('.road .page');
    for (const [role, selector] of [
      ['heading', 'h2, h3'],
      ['paragraph', 'p'],
      ['link', 'a[href]'],
      ['button', 'button'],
    ]) {
      const total = await pages.locator(selector).count();
      assert.ok(total > 0);
      assert.equal(await pages.getByRole(role).count(), total, path + ' hidden ' + role);
    }
    const inactive = page.locator('.page.away :is(a, button)');
    assert.ok(await inactive.count());
    assert.ok(
      await inactive.evaluateAll((els) => els.every((e) => getComputedStyle(e).pointerEvents === 'none')),
    );

    const first = await page.evaluate(() => {
      const stops = document.querySelectorAll('.page :is(a[href], button), #where');
      return [...stops].findIndex((el) => el.closest(location.hash));
    });
    assert.ok(first > 0);
    async function step(key, index) {
      await page.keyboard.press(key);
      const result = await page.evaluate(() => {
        const el = document.activeElement;
        const stops = document.querySelectorAll('.page :is(a[href], button), #where');
        let opacity = 1;
        for (let node = el; node; node = node.parentElement) opacity *= getComputedStyle(node).opacity;
        const r = el.getBoundingClientRect();
        const hit = [...el.getClientRects()].some((box) =>
          el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)),
        );
        return {
          index: [...stops].indexOf(el),
          visible:
            opacity > 0.95 &&
            r.top > document.querySelector('#contents').getBoundingClientRect().bottom &&
            r.bottom < innerHeight &&
            r.left >= 0 &&
            r.right <= innerWidth &&
            hit,
        };
      });
      assert.deepEqual(result, { index, visible: true }, path + ' ' + key + ' at ' + index);
    }
    for (let i = first; i < first + count; i++) await step('Tab', i);
    for (let i = first + count - 2; i >= first - 1; i--) await step('Shift+Tab', i);
    await step('Tab', first);
    if (path === '/#story') {
      // Change the system setting while the lights above the story swing.
      // A settled scene would miss the race between drawing and notification.
      await page.evaluate(() => scrollBy(0, 100));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.locator('html.calm:not(.staged)').waitFor({ state: 'attached' });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.locator('html.staged:not(.calm)').waitFor({ state: 'attached' });
    }
    if (path.endsWith('#order')) {
      // A tap on an already visible button should leave a partially scrolled
      // passage where it is, even after the reader has used a keyboard.
      const before = await page.evaluate(() => {
        scrollBy(0, 60);
        return scrollY;
      });
      await page.locator('#order .page button.deep').first().tap();
      await page.locator('dialog[open]').waitFor();
      assert.equal(await page.evaluate(() => scrollY), before);
    }
  } finally {
    await page.close();
  }
}

// Hold the next images back. The words must keep moving, with no redundant
// canvas paints or texture uploads while the same bitmap is on screen.
async function checkEvening() {
  const pending = Promise.withResolvers();
  const page = await localPage(360, 740, true, false, {
    deviceScaleFactor: 2,
    beforeFulfill(file) {
      if (file.includes('/media/evening/') && !file.endsWith('/000.webp')) return pending.promise;
    },
  });
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(() => {
      const counts = (window.work = { draws: 0, blends: 0, uploads: 0 });
      const pen = CanvasRenderingContext2D.prototype;
      const draw = pen.drawImage;
      pen.drawImage = function (...args) {
        if (args[0] instanceof ImageBitmap) {
          counts.draws++;
          if (this.globalAlpha < 1) counts.blends++;
        }
        return draw.apply(this, args);
      };
      const gl = window.WebGL2RenderingContext?.prototype;
      if (!gl) return;
      const upload = gl.texImage2D;
      gl.texImage2D = function (...args) {
        if (args.at(-1) instanceof HTMLCanvasElement) counts.uploads++;
        return upload.apply(this, args);
      };
    });
    await page.goto(site + '/evening.html');
    await page.locator('html.ready').waitFor();
    const initial = await page.evaluate(() => window.work);
    assert.equal(initial.draws, 1);
    if (browser.browserType().name() === 'chromium') {
      assert.equal(initial.uploads, process.env.TEST_WEBGL === '1' ? 1 : 0);
    }
    await page.evaluate(() => scrollTo(0, 1150));
    await page.waitForFunction(
      () => +document.querySelector('[data-ref="seat"]').closest('section').style.opacity > 0.95,
    );
    assert.deepEqual(await page.evaluate(() => window.work), initial);
    await page.setViewportSize({ width: 360, height: 680 });
    await page.waitForFunction(() => window.work.draws > 1);
    pending.resolve();
    await page.waitForFunction(() => window.work.blends > 0);
  } finally {
    pending.resolve();
    await page.close();
  }
}

try {
  await checkStory('/#story', 390, 844, 8);
  await checkStory('/index.ru.html#order', 320, 568, 9);
  await checkStory('/#stage', 844, 390, 6);
  await checkStory('/index.ru.html#versions', 320, 568, 5, true);
  await checkEvening();
  assert.deepEqual(errors, []);
  console.log('Phone story keyboard navigation and evening rendering passed.');
} finally {
  await browser.close();
}
