import { page, ru } from './words.js';
// Wait for a working desktop scene, including a later switch out of reading mode.
if (document.body.classList.contains('story') && matchMedia('(any-pointer: fine)').matches) {
  const root = document.documentElement, watch = new MutationObserver(load);
  function load() {
    if (root.dataset.entry !== 'story' || root.matches('.waiting, .flat, .calm')) return;
    watch.disconnect();
    import('./glide.js').catch(() => {});
  }
  watch.observe(root, { attributeFilter: ['class', 'data-entry'] });
  load();
}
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
      !/^(?:ballet101|lens|evening|adagio|snowfall|versions|study|flight|sources|text|privacy|rights|guide|cards)(?:\.ru)?\.html$/.test(to.pathname.slice(home.pathname.length))) return;
  to.hash += programme ? '~programme' : '~story'; return to;
}

const routeAt = (state) => {
  const r = state?.route; return /^(programme|story)$/.test(r?.way) && Number.isSafeInteger(r.steps) && r.steps > 0 ? r : null;
};
let route = routeAt(history.state);
const found = location.hash.match(mark);
const arrivalHash = found && location.hash.slice(0, found.index);
export const arrivalTarget = arrivalHash && fragmentTarget(arrivalHash);
// A search term can also end in ~story. Only unwrap a page or an actual anchor.
if (found && (arrivalHash === '#' || arrivalTarget)) {
  const to = new URL(location.href), home = new URL(page('index.html'), to);
  const ref = document.referrer && new URL(document.referrer);
  // The referrer authorizes history traversal. The citation works without it.
  if (ref?.origin === home.origin && [home.pathname, new URL('.', home).pathname, new URL('index.html', home).pathname].includes(ref.pathname)) {
    route = { way: found[1], steps: 1 };
  }
  to.hash = arrivalTarget?.id ?? '';
  history.replaceState(route ? { ...history.state, route } : history.state, '', to);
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
// Reading pages only need these two labels from the story interface.
export const backToStory = ru ? '← Назад к истории' : '← Back to the story';
const backToProgramme = ru ? '← Программа' : '← Programme';
export function backLink(a) {
  if (!route) return a;
  a.textContent = route.way === 'programme' ? backToProgramme : backToStory;
  a.addEventListener('click', (e) => { if (plain(e)) { e.preventDefault(); history.go(-route.steps); } });
  return a;
}
for (const a of document.querySelectorAll('a[data-return]')) backLink(a);

// A translated return link or a fallback font can wrap the fixed bar.
// Reserve its height on the scroller so Tab also clears it in Chromium.
const bar = document.querySelector('.paper > .bar');
if (bar && document.querySelector('main.doc')) {
  const measure = () => {
    const height = getComputedStyle(bar).position === 'fixed' ? Math.ceil(bar.getBoundingClientRect().height) : 0;
    document.documentElement.style.setProperty('--bar-height', height + 'px');
  };
  if (location.hash) measure();
  if (window.ResizeObserver) new ResizeObserver(measure).observe(bar, { box: 'border-box' });
}
// The catalogue opens the containing group and reveals search before scrolling.
if (!document.body.classList.contains('catalogue')) arrivalTarget?.scrollIntoView();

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
