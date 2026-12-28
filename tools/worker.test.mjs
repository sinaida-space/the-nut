// Run with node --experimental-default-type=module --test tools/worker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../worker.js';

const origin = 'https://the-nut.sinaida.eu';
async function forwardedRequest(request) {
  let forwarded;
  const asset = new Response(null, { status: 304, headers: { ETag: '"old"' } });
  const response = await worker.fetch(request, { ASSETS: { fetch(value) {
    forwarded = value;
    return asset;
  } } });
  assert.equal(response, asset);
  return forwarded;
}
const headers = readFileSync(new URL('../_headers', import.meta.url), 'utf8').split('\n\n')[0];

test('only English entry URLs need the Worker before matching assets', () => {
  const { assets } = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
  assert.deepEqual(assets.run_worker_first, ['/', '/index.html']);
  assert.equal(assets.html_handling, 'none');
  // An automatic 404 page would bypass the Worker's no-store response.
  assert.equal(assets.not_found_handling, 'none');
});

for (const method of ['GET', 'HEAD']) {
  test(`${method} serves a fresh 404 page for a missing asset`, async () => {
    const request = new Request(origin + '/media/gone.webp', {
      method, headers: { 'If-None-Match': '"old"', Range: 'bytes=0-8' },
    });
    const response = await worker.fetch(request, { ASSETS: { fetch(asset) {
      if (asset === request) return new Response(null, { status: 404 });
      assert.equal(asset.url, origin + '/404.html');
      assert.equal(asset.method, method);
      assert.equal(asset.headers.has('If-None-Match'), false);
      assert.equal(asset.headers.has('Range'), false);
      return new Response(method === 'GET' ? 'missing' : null, { headers: {
        'Content-Type': 'text/html', 'Content-Security-Policy': "default-src 'self'",
      } });
    } } });
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('Content-Type'), 'text/html');
    assert.equal(response.headers.get('Content-Security-Policy'), "default-src 'self'");
    assert.equal(await response.text(), method === 'GET' ? 'missing' : '');
  });
  test(`${method} redirects the English filename and preserves the query`, async () => {
    const response = await worker.fetch(new Request(origin + '/index.html?lang=en', { method }), {});
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('Location'), '/?lang=en');
    assert.equal(response.body, null);
    for (const name of ['Strict-Transport-Security', 'Referrer-Policy', 'X-Content-Type-Options']) {
      assert.ok(headers.includes(name + ': ' + response.headers.get(name)));
    }
    assert.match(response.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  });
  test(`${method} serves the root document with the original request headers`, async () => {
    const request = new Request(origin + '/', { method, headers: { 'If-None-Match': '"old"' } });
    const asset = await forwardedRequest(request);
    assert.equal(asset.url, origin + '/index.html');
    assert.equal(asset.method, method);
    assert.equal(asset.headers.get('If-None-Match'), '"old"');
  });
}
test('other assets and methods pass through unchanged', async () => {
  for (const [path, method] of [['index.ru.html', 'GET'], ['sources.html', 'GET'], ['index.html', 'POST']]) {
    const request = new Request(origin + '/' + path, { method });
    assert.equal(await forwardedRequest(request), request);
  }
});

test('asset failures cannot be cached even on immutable paths', async () => {
  for (const status of [404, 503]) {
    const failed = new Response('missing', { status, headers: { 'Cache-Control': 'immutable', 'Content-Type': 'text/plain' } });
    const reply = await worker.fetch(new Request(origin + '/static/version/js/entry.js'), { ASSETS: { fetch: () => failed } });
    assert.equal(reply.status, status);
    assert.equal(reply.headers.get('Cache-Control'), 'no-store');
    assert.equal(reply.headers.get('Content-Type'), 'text/plain');
    assert.equal(await reply.text(), 'missing');
  }
});
