import { page, say } from './words.js';
// A wheel needs an easing of its own. A finger and a keyboard already have theirs, so a phone never asks for it.
if (matchMedia('(any-pointer: fine)').matches) for (const type of ['pointermove', 'wheel']) addEventListener(type, () => { import('./glide.js').catch(() => {}); }, { once: true, passive: true });
export const plain = (e) => !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0;
// Only the arrival label travels in the fragment. The place itself stays in the story's history entry.
const mark = /~(programme|story)$/;
export function fragmentTarget(hash = location.hash) {
  try { return document.getElementById(decodeURIComponent(hash.slice(1))); }
  catch { return null; }
}
export function excursion(a, programme) {
  const to = new URL(a.href), home = new URL('.', location.href);
  if (a.target && a.target !== '_self' || to.origin !== home.origin || !to.pathname.startsWith(home.pathname) ||
      !/^(?:ballet101|lens|evening|adagio|snowfall|versions|study|flight|sources|text|privacy|rights)(?:\.ru)?\.html$/.test(to.pathname.slice(home.pathname.length))) return;
  to.hash += programme ? '~programme' : '~story'; return to;
}

const routeAt = (state) => {
  const r = state?.route; return /^(programme|story)$/.test(r?.way) && Number.isSafeInteger(r.steps) && r.steps > 0 ? r : null;
};
let route = routeAt(history.state);
const found = location.hash.match(mark), home = new URL(page('index.html'), location.href), ref = document.referrer && new URL(document.referrer);
if (found && ref?.origin === home.origin && [home.pathname, new URL('.', home).pathname, new URL('index.html', home).pathname].includes(ref.pathname)) {
  const to = new URL(location.href);
  const target = fragmentTarget(to.hash.slice(0, found.index)); to.hash = target?.id ?? '';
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

// Keep the initial chooser independent. The English home link defaults to
// #en on the Russian page so a reader never has to choose twice.
const switches = Array.from(document.querySelectorAll('a[lang][hreflang]:not(#tongue a)'), a => [a, a.hash]);
function translatedFragment() {
  const { classList } = document.body;
  if (classList.contains('catalogue') && /^#(q|type|compare)=/.test(location.hash)) return location.hash;
  const target = fragmentTarget();
  if (!target) return '';
  // Only the text edition translates chapter slugs. Study shares its IDs.
  const chapter = target.closest('[data-translation]');
  if (chapter) {
    if (target === chapter) return chapter.dataset.translation;
    return target.matches('h2') ? 't-' + chapter.dataset.translation : target.id;
  }
  // Match destinations that can be opened on arrival. Controls and transient
  // dialogs such as the programme and a selected country have no shared URL.
  if (classList.contains('story')) {
    return target.matches('main, main section') || target.closest('dialog.lid:not(#d-place)') ? target.id : '';
  }
  if (classList.contains('paper') || target.matches('main, section, article, h1, h2, #words, #programme') ||
      target.closest('#read, #lights, #plots, .study-note, #programme .refs')) return target.id;
  return '';
}
function syncLanguage() {
  const fragment = translatedFragment();
  for (const [link, initial] of switches) link.hash = fragment || initial;
}
// History API writes don't dispatch hashchange.
export function replaceAddress(url, state = history.state) {
  history.replaceState(state, '', url);
  syncLanguage();
}
export function pushAddress(url, state) {
  history.pushState(state, '', url);
  syncLanguage();
}
addEventListener('hashchange', syncLanguage);
syncLanguage();
