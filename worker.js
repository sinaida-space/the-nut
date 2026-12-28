// Existing files bypass this Worker except at the two English entry URLs.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const read = request.method === 'GET' || request.method === 'HEAD';
    // The browser carries the original fragment to a Location without one.
    if (url.pathname === '/index.html' && read) {
      // The asset rules in _headers don't apply to a Worker-generated response.
      return new Response(null, { status: 308, headers: {
        Location: '/' + url.search,
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
        'Referrer-Policy': 'same-origin',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      } });
    }
    const response = await env.ASSETS.fetch(url.pathname === '/' ? new Request(new URL('/index.html', url.origin), request) : request);
    if (response.status < 400) return response;
    // The automatic 404 page would inherit the missing URL's long cache lifetime.
    // Fetch our page without the missing file's conditional or range headers.
    let asset = response;
    if (read && response.status === 404) {
      const page = await env.ASSETS.fetch(new Request(new URL('/404.html', url.origin), { method: request.method }));
      if (page.ok) asset = page;
    }
    const missing = new Response(asset.body, { status: response.status, headers: asset.headers });
    missing.headers.set('Cache-Control', 'no-store');
    return missing;
  },
};

// Je suis le spectre d'une rose que tu portais hier au bal. (Théophile Gautier, 1837, public domain)
