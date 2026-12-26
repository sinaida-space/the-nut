import { page, say } from './words.js';
export const plain = (e) => !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0;
// Only the arrival label travels in the fragment. The place itself stays in the story's history entry.
const mark = /~(programme|story)$/;
export function excursion(a, programme) {
  const to = new URL(a.href), home = new URL('.', location.href);
  if (a.target && a.target !== '_self' || to.origin !== home.origin || !to.pathname.startsWith(home.pathname) ||
      !/^(?:ballet101|lens|evening|adagio|snowfall|versions|study|flight|sources|text|privacy)(?:\.ru)?\.html$/.test(to.pathname.slice(home.pathname.length))) return;
  to.hash += programme ? '~programme' : '~story'; return to;
}

const routeAt = (state) => {
  const r = state?.route; return /^(programme|story)$/.test(r?.way) && Number.isSafeInteger(r.steps) && r.steps > 0 ? r : null;
};
let route = routeAt(history.state);
const found = location.hash.match(mark), home = new URL(page('index.html'), location.href), ref = document.referrer && new URL(document.referrer);
if (found && ref?.origin === home.origin && [home.pathname, new URL('.', home).pathname, new URL('index.html', home).pathname].includes(ref.pathname)) {
  const to = new URL(location.href), id = to.hash.slice(1, found.index);
  const target = document.getElementById(id); to.hash = target?.id ?? '';
  route = { way: found[1], steps: 1 }; history.replaceState({ ...history.state, route }, '', to);
  target?.scrollIntoView();
}
const onward = () => ({ way: route.way, steps: route.steps + 1 });
export const nextAnchor = () => route ? { route: (route = onward()) } : null;
if (route) {
  const anchor = () => {
    const here = routeAt(history.state); route = here ?? onward();
    if (!here) history.replaceState({ ...history.state, route }, '');
  };
  addEventListener('popstate', anchor); addEventListener('hashchange', anchor);
}
export function backLink(a) {
  if (!route) return a;
  a.textContent = say(route.way === 'programme' ? '← Programme' : '← Back to the story');
  a.addEventListener('click', (e) => { if (plain(e)) { e.preventDefault(); history.go(-route.steps); } });
  return a;
}
for (const a of document.querySelectorAll('a[data-return]')) backLink(a);
