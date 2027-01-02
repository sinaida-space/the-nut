import assert from 'node:assert/strict';

// Run with the WebGL story checks. Dispatch the wheel and open Programme in
// one task so even a slow software renderer has movement left to cancel.
export async function checkWheel(localPage, site) {
  const page = await localPage(960, 720, true, false, { deviceScaleFactor: 0.5 });
  page.setDefaultTimeout(30000);
  try {
    await page.goto(site + '/');
    await page.locator('#tongue a[lang="en"]').click();
    await page.locator('#gate button[value="silence"]').click();
    await page.locator('#hush:not([hidden])').waitFor();
    const opening = await page.evaluate(async () => {
      document.getElementById('continue').click();
      await Promise.resolve();
      const scene = document.querySelector('#prologue .hold');
      let blocked = 0;
      scene.addEventListener('wheel', (event) => {
        if (event.defaultPrevented) blocked++;
      });
      for (let i = 0; i < 16; i++) {
        scene.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
      }
      return { blocked, y: scrollY };
    });
    assert.equal(opening.blocked, 16, 'Continue must intercept the wheel before it reaches the scene');
    await page.locator('#hush[hidden]').waitFor({ state: 'attached' });
    await page.locator('html[data-entry="story"]:not(.flat):not(.waiting)').waitFor();
    await page.waitForFunction(() =>
      performance.getEntriesByType('resource').some((r) => r.name.endsWith('/glide.js')),
    );
    const modal = await page.evaluate(async () => {
      const wheel = (el, deltaY) =>
        el.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
      const scene = document.querySelector('#prologue .hold');
      const before = scrollY;
      const native = wheel(scene, 600);
      document.getElementById('contents').click();
      const menu = document.querySelector('#d-contents[open] details[open] .leafs');
      const inside = wheel(menu, 120);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return { before, after: scrollY, native, inside };
    });
    assert.equal(modal.before, opening.y, 'Wheel motion escaped the opening lock');
    assert.equal(modal.native, false, 'A coarse notch should glide in the animated scene');
    assert.equal(modal.inside, true, 'Programme must keep native scrolling');
    assert.equal(modal.after, modal.before, 'The page moved under Programme');
  } finally {
    await page.close();
  }
}
