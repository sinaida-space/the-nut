// Local Chromium only. Use --network to share a bandwidth budget across all
// requests, including speculative images. Each profile gets a fresh context.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';
import { browser, errors, localPage, site } from './browser.mjs';

const network = process.argv.includes('--network');
const sizes = new Map();
function size(path) {
  if (!sizes.has(path)) {
    const bytes = /\.(html|css|js|json|svg|txt|xml)$/.test(path)
      ? gzipSync(readFileSync(path)).length
      : statSync(path).size;
    sizes.set(path, bytes);
  }
  return sizes.get(path);
}

async function profile(path, width, height, dpr, cpu, memory, latency, mbps) {
  let available = 0,
    bytes = 0;
  async function beforeFulfill(file) {
    const length = size(file);
    bytes += length;
    if (!network) return;
    const now = performance.now();
    available = Math.max(available, now + latency) + length / (125 * mbps);
    await delay(available - now);
  }
  const page = await localPage(width, height, true, false, { deviceScaleFactor: dpr, beforeFulfill });
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await page.addInitScript((value) => {
      Object.defineProperties(navigator, { deviceMemory: { value }, hardwareConcurrency: { value } });
    }, memory);
    const destination = path === '#story' ? '#toy' : path === '#order' ? '#stage' : null;
    await page.goto(site + '/' + path, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      (destination) =>
        destination
          ? [...document.querySelectorAll('.rock img')].some((img) => !img.hidden && +img.style.opacity > 0)
          : document.documentElement.classList.contains('ready'),
      destination,
    );
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(network ? 500 : 1150);
    const initialKB = Math.round(bytes / 1000);
    const result = await page.evaluate(
      async ({ destination, network }) => {
        const frame = () => new Promise(requestAnimationFrame);
        const from = scrollY,
          to = destination ? document.querySelector(destination).offsetTop : 6500;
        const steps = network ? 240 : 120;
        const times = [];
        let last = await frame(),
          peak = 0,
          visible = 0,
          gaps = 0;
        // Give delayed frames a chance to catch up after the swipe.
        for (let i = 0; i < steps + (network ? 140 : 0); i++) {
          if (i < steps) scrollTo(0, Math.round(from + ((to - from) * i) / (steps - 1)));
          const now = await frame();
          if (i < steps) times.push(now - last);
          last = now;
          if (!destination) continue;
          let pixels = 0;
          for (const film of document.querySelectorAll('.film')) {
            const images = [...film.querySelectorAll('.rock img')];
            for (const img of images) pixels += img.naturalWidth * img.naturalHeight;
            if (+film.style.opacity <= 0.15) continue;
            visible++;
            if (!images.some((img) => !img.hidden && img.naturalWidth && +img.style.opacity > 0.004)) gaps++;
          }
          peak = Math.max(peak, pixels);
        }
        times.sort((a, b) => a - b);
        return {
          p95ms: +times[Math.ceil(steps * 0.95) - 1].toFixed(1),
          maxMs: +times.at(-1).toFixed(1),
          over50ms: times.filter((t) => t > 50.5).length,
          peakImageMiB: destination ? +((peak * 4) / 1048576).toFixed(1) : null,
          gaps: destination ? gaps + '/' + visible : null,
        };
      },
      { destination, network },
    );
    return {
      path,
      width,
      cpu,
      mbps: network ? mbps : 'disk',
      initialKB,
      totalKB: Math.round(bytes / 1000),
      ...result,
    };
  } finally {
    await page.close();
  }
}

try {
  assert.equal(browser.browserType().name(), 'chromium', 'CPU throttling requires Chromium');
  const results = [];
  for (const path of ['#story', process.argv.includes('--story') ? '#order' : 'evening.html']) {
    results.push(await profile(path, 390, 844, 3, 4, 4, 90, 4));
    results.push(await profile(path, 360, 740, 2, 6, 2, 150, 1.5));
  }
  console.table(results);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
