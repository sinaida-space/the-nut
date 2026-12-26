// Serves the static files; the root answers with the main page, and errors are never cached.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // The browser carries the original fragment to a Location without one.
    if (url.pathname === '/index.html' && (request.method === 'GET' || request.method === 'HEAD')) {
      return new Response(null, { status: 308, headers: { Location: '/' + url.search } });
    }
    const response = await env.ASSETS.fetch(url.pathname === '/' ? new Request(new URL('/index.html', url.origin), request) : request);
    if (response.status < 400) return response;
    // A file that is missing for a moment, as during a release, must not be remembered as missing.
    const missing = new Response(response.body, response);
    missing.headers.set('Cache-Control', 'no-store');
    return missing;
  },
};

// Je suis le spectre d'une rose que tu portais hier au bal. (Théophile Gautier, 1837, public domain)
