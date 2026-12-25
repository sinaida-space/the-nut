// Serves the static files; the root answers with the main page.
export default {
  fetch(request, env) {
    const url = new URL(request.url);
    return env.ASSETS.fetch(url.pathname === '/' ? new Request(new URL('/index.html', url.origin), request) : request);
  },
};

// Je suis le spectre d'une rose que tu portais hier au bal. (Théophile Gautier, 1837, public domain)
