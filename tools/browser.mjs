import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');
export const repo = fileURLToPath(new URL('../', import.meta.url));
export const root = process.env.TEST_DIST ? resolve(repo, 'dist') + sep : repo;
export const site = 'https://the-nut.sinaida.eu';
const headers = Object.fromEntries(
  readFileSync(root + '_headers', 'utf8')
    .split('\n\n')[0]
    .split('\n')
    .slice(1)
    .map((line) => {
      const colon = line.indexOf(':');
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
    }),
);
export const errors = [];

const engine = process.env.TEST_ENGINE || 'chromium';
const driver = { chromium, firefox, webkit }[engine];
const motion = process.env.TEST_WEBGL === '1' && driver === chromium;
export const browser = await driver.launch(
  driver === chromium
    ? {
        executablePath: process.env.CHROMIUM_PATH,
        args: motion ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-webgl'],
      }
    : { executablePath: driver === webkit ? process.env.WEBKIT_PATH : process.env.FIREFOX_PATH },
);

export function accessibilityIssues(page) {
  return page.evaluate(async () => {
    const runOnly = {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    };
    const { violations } = await window.axe.run(document, { runOnly });
    return violations.map((v) => v.id + ' ' + v.nodes[0].target.join(' '));
  });
}

export async function localPage(width, height, scripts = true, audit = false, options = {}) {
  const { allowFailure = false, deviceScaleFactor = 1, beforeFulfill } = options;
  const page = await browser.newPage({
    viewport: { width, height },
    screen: { width, height },
    deviceScaleFactor,
    isMobile: driver !== firefox && width <= 900,
    hasTouch: width <= 900,
    javaScriptEnabled: scripts,
    reducedMotion: motion ? 'no-preference' : 'reduce',
    serviceWorkers: 'block',
  });
  // Headless Firefox keeps the host screen dimensions at mobile viewport
  // sizes. The story chooses its renderer using the screen's shorter side.
  if (driver === firefox && scripts && width <= 900) {
    await page.addInitScript(
      ({ width, height }) => {
        Object.defineProperties(screen, { width: { value: width }, height: { value: height } });
      },
      { width, height },
    );
  }
  page.setDefaultTimeout(10000);
  const problem = (message) => errors.push(`${width} ${page.url()} — ${message}`);
  if (!allowFailure) page.on('pageerror', (e) => problem(e.message));
  if (!allowFailure)
    page.on('console', (message) => {
      if (message.type() === 'error') problem(message.text().replace(/data:image\/[^']+/g, 'data:image/…'));
    });
  // Fulfil requests from disk. No server, third-party fetches or analytics.
  await page.context().route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const path = resolve(root, decodeURIComponent(url.pathname.slice(1)) || 'index.html');
    if (url.origin !== site || !path.startsWith(root) || path.includes(sep + '.')) {
      problem('Unexpected request ' + url);
      return route.abort();
    }
    // axe injects temporary measurement styles. Run that pass on the raw
    // documents, separately from the layout checks with deployment headers.
    try {
      if (beforeFulfill) await beforeFulfill(path);
      if (page.isClosed()) return;
      await route.fulfill({ path, headers: audit ? {} : headers });
    } catch (e) {
      if (!page.isClosed() && !route.request().failure()) {
        problem(e.message);
        await route.abort().catch(() => {});
      }
    }
  });
  if (audit) await page.addInitScript({ path: require.resolve('axe-core/axe.min.js') });
  return page;
}
