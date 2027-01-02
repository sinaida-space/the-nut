import { arrivalTarget, plain, replaceAddress } from './return.js';
import { ru } from './words.js';

// Keep the catalogue in HTML. Build the search index only on the first search.
const main = document.querySelector('.sources');
const find = main.querySelector('#find');
const query = find.querySelector('#query');
const scope = find.querySelector('#scope');
const clear = find.querySelector('#reset-search');
const broaden = find.querySelector('#all-entries');
const status = find.querySelector('[role="status"]');
const definition = document.createElement('a');
definition.hidden = true;
status.after(definition);
const results = document.createElement('button');
results.type = 'button';
results.id = 'show-results';
results.textContent = ru ? 'К результатам' : 'Jump to results';
clear.before(results);
const jump = document.querySelector('.bar [aria-current]');
const compare = main.querySelector('#compare');
const pairStatus = compare.querySelector('.pair-state');
const fallback = ['venue-001', 'venue-014'];

function fold(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/и\u0306/g, 'й')
    .replace(/\p{M}/gu, '')
    .replace(/ß/g, 'ss')
    .replace(/[’ʻ]/g, "'")
    .replace(/\s+/g, ' ');
}

function venueName(item) {
  const link = item.firstElementChild;
  return link.textContent + link.nextSibling.textContent;
}

// A venue can have several stagings. Share the place, never the date, credit or evidence.
function productions(item, country) {
  const common = [country, venueName(item), item.dataset.alias, item.querySelector('.kind').textContent];
  const primary = item.querySelector('.primary');
  const link = item.firstElementChild;
  const href = link.getAttribute('href');
  const versions = [item, ...item.querySelectorAll('.about[id]')].map((record) => {
    const about = record === item ? item.querySelector('.about:not([id])') : record;
    // Review dates and editorial history do not describe the performance.
    const description = about
      ? Array.from(about.childNodes)
          .filter((n) => n.nodeType === 3)
          .map((n) => n.textContent)
          .join(' ')
      : '';
    const text = fold([...common, record.id, record.dataset.credit, description].join(' '));
    return { record, text };
  });
  return (tier, matches) => {
    let found = false;
    for (const { record, text } of versions) {
      const show =
        (tier !== 'announced' || record.dataset.status === 'announced') &&
        (tier !== 'unverified' || record.dataset.evidence === 'search') &&
        matches(text, record.id);
      if (record !== item) record.hidden = !show;
      else if (primary) {
        primary.hidden = !show;
        // The company name links to the first staging's source.
        if (show) link.setAttribute('href', href);
        else link.removeAttribute('href');
      }
      if (show) found = true;
    }
    return found;
  };
}

function indexLists() {
  const tiers = new Map(Array.from(scope.options, (o) => [o.textContent, o.value]));
  const groups = [];
  let total = 0;
  for (const list of main.querySelectorAll(':scope > ol, :scope > ul, #far ul, details:not(.tool) ul')) {
    const country = list.closest('details');
    const heading = list.previousElementSibling;
    const kind =
      country || list.closest('#far')
        ? 'map'
        : list.tagName === 'OL'
          ? null
          : heading.matches('h3')
            ? 'rooms'
            : 'films';
    const summary = country?.querySelector('summary');
    const name = summary
      ? summary.firstChild.textContent + ' ' + summary.dataset.alias
      : kind === 'rooms'
        ? heading.textContent
        : '';
    const entries = Array.from(list.children, (item) => {
      if (list.classList.contains('stages')) return { item, type: kind, select: productions(item, name) };
      const link = item.querySelector('a[href^="https://doi.org/"]');
      const text = fold([name, item.textContent, item.id, link?.href].join(' '));
      const type = kind || tiers.get(item.querySelector('.tier').textContent);
      return { item, text, type };
    });
    total += entries.length;
    groups.push({ list, heading, entries, country });
  }
  const countries = Array.from(main.querySelectorAll('details:not(.tool)'), (el) => ({
    el,
    count: el.querySelector('.many'),
    venues: el.querySelector('ul.stages')?.children.length,
  }));
  const terms = new Map();
  for (const term of main.querySelectorAll('#glossary dt')) {
    for (const part of term.childNodes) terms.set(fold(part.textContent.trim()), term);
  }
  return { groups, countries, total, terms };
}

let index, first;
results.addEventListener('click', () => {
  const country = first.closest('details');
  const target = country && !country.open ? country.querySelector('summary') : first;
  if (target === first) target.tabIndex = -1;
  target.focus({ preventScroll: true });
  (country?.querySelector('summary') ?? target).scrollIntoView();
});

let linkedTarget;
function filter() {
  if (linkedTarget) {
    linkedTarget.classList.remove('is-target');
    linkedTarget.querySelector('.entry-actions')?.remove();
    linkedTarget.querySelector('.entry-context')?.remove();
    linkedTarget = null;
  }
  const textQuery = fold(query.value)
    .trim()
    .replace(/^#(?=\S)/, '');
  const words = textQuery.split(' ').filter(Boolean);
  const tier = scope.value;
  const narrow = words.length || ['unverified', 'announced'].includes(tier);
  const active = Boolean(words.length || tier);
  const wasFiltered = main.classList.contains('filtering');
  main.classList.toggle('filtering', active);
  clear.disabled = !active;
  first = null;
  if (!active && !wasFiltered) {
    results.disabled = true;
    return;
  }
  index ??= indexLists();
  const term = index.terms.get(textQuery);
  definition.hidden = !term;
  if (term) {
    definition.href = '#' + term.id;
    definition.textContent = (ru ? 'Словарь · ' : 'Glossary · ') + term.firstChild.textContent.trim();
  }
  // The text index is stable. Capture each visitor's expanded countries anew.
  if (!wasFiltered) for (const country of index.countries) country.open = country.el.open;
  const visible = new Set();
  const matches = new Map();
  const includes = (text, id) =>
    words.every((word) => (/^venue-\d{3,}(-[a-z])?$/.test(word) ? id === word : text.includes(word)));
  let found = 0;
  for (const { list, heading, entries, country } of index.groups) {
    let count = 0;
    for (const { item, text, type, select } of entries) {
      const inScope = !tier || tier === type || (select && ['announced', 'unverified'].includes(tier));
      const show = inScope && (select ? select(tier, includes) : includes(text));
      item.toggleAttribute('hidden', !show);
      if (show) {
        first ??= item;
        count++;
        visible.add(type);
      }
    }
    list.toggleAttribute('hidden', !count);
    if (heading.matches('h2, h3, p.stages')) heading.toggleAttribute('hidden', !count);
    if (country && count) matches.set(country, (matches.get(country) || 0) + count);
    found += count;
  }
  for (const id of ['rooms', 'films', 'map']) {
    const heading = document.getElementById(id);
    heading.toggleAttribute('hidden', !visible.has(id));
    heading.nextElementSibling.toggleAttribute('hidden', !visible.has(id));
  }
  main.querySelector('#far').toggleAttribute('hidden', main.querySelector('#far ul').hidden);
  for (const { el, count, venues, open } of index.countries) {
    const hits = matches.get(el) || 0;
    el.toggleAttribute('hidden', !hits);
    // Narrow matches can be read immediately. A broad search still gives a country index.
    el.toggleAttribute('open', narrow ? hits > 0 && matches.size <= 8 : open);
    const label = String(narrow ? hits : venues);
    if (hits && count && count.textContent !== label) count.textContent = label;
  }
  results.disabled = !active || !first;
  broaden.disabled = Boolean(found || !tier || !words.length);
  const empty =
    tier === 'unverified' && !words.length
      ? ru
        ? 'Сейчас нет записей, основанных только на результатах поиска.'
        : 'No entries currently rely on search results alone.'
      : ru
        ? 'Источники не найдены.'
        : 'No matching sources.';
  const message = !active
    ? ''
    : !found
      ? empty
      : ru
        ? `Найдено записей — ${found} из ${index.total}`
        : `Showing ${found} of ${index.total} entries`;
  if (status.textContent !== message) status.textContent = message;
}

// Never share the visitor's filters, query string or story return marker.
async function copyLink(button, fragment) {
  const url = new URL(document.querySelector('link[rel="canonical"]').href);
  url.hash = fragment;
  const actions = button.parentElement;
  actions.querySelector('.copy-result')?.remove();
  const result = document.createElement('span');
  result.className = 'copy-result';
  result.setAttribute('role', 'status');
  actions.append(result);
  try {
    await navigator.clipboard.writeText(url.href);
    result.textContent = ru ? 'Ссылка скопирована' : 'Link copied';
  } catch {
    // Permission may be denied. Keep a plain, selectable address in reach.
    const field = document.createElement('input');
    field.readOnly = true;
    field.value = url.href;
    field.setAttribute('aria-label', ru ? 'Ссылка' : 'Link');
    result.append(ru ? 'Скопируйте ссылку вручную' : 'Copy this address manually', field);
    field.focus();
    field.select();
  }
}

let comparison,
  loading,
  pair = fallback;
async function showComparison() {
  if (loading) return;
  if (comparison) return comparison.choose(pair);
  loading = true;
  compare.setAttribute('aria-busy', 'true');
  pairStatus.textContent = ru ? 'Загружаем постановки…' : 'Loading productions…';
  let reload = false;
  try {
    const [{ prepare }, response] = await Promise.all([
      import('./comparison.js').catch((error) => {
        reload = true;
        throw error;
      }),
      fetch('data/productions.json'),
    ]);
    if (!response.ok) throw new Error('Production list unavailable');
    const { productions } = await response.json();
    comparison = prepare(compare, productions, fold, copyLink, (ids) => {
      if (ids) pair = ids;
      if (main.classList.contains('filtering')) return;
      replaceAddress(ids ? '#compare=' + ids.join(',') : '#compare');
    });
    comparison.choose(pair);
  } catch {
    pairStatus.textContent = ru ? 'Не удалось открыть сравнение. ' : 'Could not open the comparison. ';
    const retry = document.createElement('button');
    retry.type = 'button';
    if (reload) {
      // The module loader remembers a failed import for the life of this page.
      // A fresh document also picks up the new script URLs after a release.
      retry.textContent = ru ? 'Перезагрузить страницу' : 'Reload page';
      retry.addEventListener('click', () => {
        if (!location.hash.startsWith('#compare=')) replaceAddress('#compare');
        location.reload();
      });
    } else {
      retry.textContent = ru ? 'Попробовать ещё раз' : 'Try again';
      retry.addEventListener('click', showComparison);
    }
    pairStatus.append(retry);
  } finally {
    loading = false;
    compare.removeAttribute('aria-busy');
  }
}

compare.addEventListener('toggle', () => {
  if (compare.open && !comparison) showComparison();
});

// Give the current record actions, without adding hundreds of tab stops.
function entryActions(target) {
  const link = target.querySelector('a.source-link, a.permalink');
  if (!link || link.hash !== '#' + target.id) return;
  const actions = document.createElement('span');
  actions.className = 'actions entry-actions';
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = ru ? 'Скопировать ссылку' : 'Copy link';
  copy.addEventListener('click', () => copyLink(copy, target.id));
  actions.append(copy);
  if (target.id.startsWith('venue-')) {
    const venue = target.closest('li');
    if (target !== venue) {
      const context = document.createElement('strong');
      context.className = 'entry-context';
      context.textContent =
        venueName(venue) + ' · ' + venue.closest('details').querySelector('summary').firstChild.textContent;
      target.prepend(context);
    }
    const sibling = target === venue ? venue.querySelector('.about[id]') : venue;
    const other =
      (pair === fallback && sibling?.id) ||
      [...pair, ...fallback].find(
        (id) => id !== target.id && document.getElementById(id)?.matches('ul.stages [id^="venue-"]'),
      );
    const add = document.createElement('a');
    add.href = '#compare=' + target.id + ',' + other;
    add.textContent = ru ? 'Сравнить постановки' : 'Compare productions';
    actions.append(add);
  }
  link.after(actions);
}

// Filters stay in the fragment so links can be shared without sending search terms to the host.
let timer;
function update() {
  clearTimeout(timer);
  filter();
  const params = new URLSearchParams();
  if (query.value.trim()) params.set('q', query.value.trim());
  if (scope.value) params.set('type', scope.value);
  const url = new URL(location.href);
  url.hash = params.toString();
  replaceAddress(url);
}

function restore() {
  clearTimeout(timer);
  const hash = location.hash.slice(1);
  const params = new URLSearchParams(hash);
  query.value = (params.get('q') || '').slice(0, query.maxLength);
  scope.value = params.get('type') || '';
  if (scope.selectedIndex < 0) scope.selectedIndex = 0;
  const wasFiltered = main.classList.contains('filtering');
  filter();
  if (main.classList.contains('filtering') && find.getBoundingClientRect().bottom < 0) find.scrollIntoView();
  const shared = params.get('compare');
  const target = shared ? compare : document.getElementById(hash);
  if (!target) return;
  // Firefox can retain the old :target after the story marker is removed with replaceState.
  linkedTarget = target;
  target.classList.add('is-target');
  const details = target.closest('details');
  if (details) details.open = true;
  if (target === compare && shared) {
    pair = shared.split(',', 3);
    showComparison();
    compare.querySelector('summary').focus({ preventScroll: true });
  }
  if (target.matches('li[id], .about[id]')) entryActions(target);
  if (wasFiltered || target === arrivalTarget || details || target.matches('li[id]')) target.scrollIntoView();
}

jump.href = '#find';
jump.textContent = ru ? 'Поиск' : 'Find';
jump.removeAttribute('aria-current');
jump.addEventListener('click', (event) => {
  if (!plain(event)) return;
  event.preventDefault();
  find.scrollIntoView();
  query.focus({ preventScroll: true });
});
query.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(update, 120);
});
query.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  update();
  if (!results.disabled) results.click();
  else find.scrollIntoView();
});
scope.addEventListener('change', update);
broaden.addEventListener('click', () => {
  scope.value = '';
  query.focus();
  update();
});
clear.addEventListener('click', () => {
  query.value = scope.value = '';
  query.focus();
  update();
});
find.hidden = false;
restore();
// After replaceState Firefox still starts Tab at the top of the document.
if (arrivalTarget && linkedTarget === arrivalTarget && document.activeElement === document.body) {
  if (arrivalTarget.matches('li, .about, h2, h3, dt')) arrivalTarget.tabIndex = -1;
  arrivalTarget.focus({ preventScroll: true });
}
addEventListener('hashchange', restore);
