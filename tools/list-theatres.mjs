// Run with --check to detect drift without changing the working tree.
import { readFileSync, writeFileSync } from 'node:fs';
import { catalogue, kinds, link } from './catalogue.mjs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const data = (file) => JSON.parse(read('data/' + file + '.json'));
const houses = data('theatres');
const sources = data('catalogue-sources');
const stories = data('far');
const output = catalogue(houses);
const records = new Map(output.map((p) => [p.id, p]));
const houseById = new Map(houses.map((h) => [h.id, h]));
const order = Object.keys(kinds);
const otherLanguage = { en: 'ru', ru: 'en' };
const countriesByLanguage = { en: data('countries'), ru: data('countries.ru') };

const labels = {
  en: {
    who: 'Who dances it',
    sources: 'Sources',
    open: 'Open',
    source: 'Source',
    search: 'Search results only',
    permalink: 'Link to this entry',
  },
  ru: {
    who: 'Кто его танцует',
    sources: 'Источники',
    open: 'Открыть',
    source: 'Источник',
    search: 'Только по результатам поиска',
    permalink: 'Ссылка на запись',
  },
};

function escape(text) {
  if (typeof text !== 'string') throw new Error('Missing catalogue text');
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function source(href, title, label) {
  return `<a href="${escape(link(href))}" aria-label="${escape(title)} (${escape(label)})">${escape(title)}</a>`;
}

function permalink(record, lang) {
  const { name, city } = record[lang];
  const label = `${labels[lang].permalink} (${name}, ${city}, ${record.id})`;
  return `<a class="permalink" href="#${record.id}" aria-label="${escape(label)}">§</a>`;
}

function history(record, lang) {
  return record.history
    .map(
      (event) =>
        `<span class="history"><time datetime="${event.date}">${event.date}</time> · ${escape(event[lang])}</span>`,
    )
    .join('');
}

function status(record) {
  return (
    (record.seen === 'search' ? ' data-evidence="search"' : '') +
    (record.announced ? ' data-status="announced"' : '')
  );
}

function warning(record, lang) {
  return record.seen === 'search' ? `<strong class="uncertain">${labels[lang].search}</strong>` : '';
}

function furtherSource(entry, lang, context) {
  if (!entry.proof) return '';
  const title = (lang === 'ru' ? entry.ru : entry).proof_label ?? labels[lang].source;
  return ' ' + source(entry.proof, title, context);
}

function row(house, lang) {
  const record = records.get(house.id);
  const { name, city, description } = record[lang];
  const alternate = record[otherLanguage[lang]];
  const alias = escape(alternate.name + ' ' + alternate.city);
  const text = labels[lang],
    venue = name + ', ' + city;
  const kind = lang === 'ru' ? (house.ru.kind ?? kinds[house.kind][1]) : kinds[house.kind][0];
  const proof = furtherSource(house, lang, venue);
  const main = description || proof ? `<span class="about">${escape(description)}${proof}</span>` : '';
  const other = (house.also ?? [])
    .map((entry) => {
      const { id } = entry;
      const version = records.get(id),
        about = version[lang].description;
      const context = venue + '. ' + about.replace(/\.$/, '');
      const citation = source(version.url, text.source, context) + furtherSource(entry, lang, context);
      return `<span class="about" id="${id}"${status(version)}${credit(version, lang)}>${warning(version, lang)}${escape(about)} ${citation} ${permalink(version, lang)}${history(version, lang)}</span>`;
    })
    .join('');
  const place = lang === 'en' ? city.replace(/\bSt /, 'St ') : city;
  const primary = permalink(record, lang) + warning(record, lang) + main + history(record, lang);
  return `<li id="${record.id}"${status(record)} data-alias="${alias}"${credit(record, lang)}><a href="${escape(record.url)}">${escape(name)}</a>, ${escape(place)}<span class="kind">${escape(kind)}</span> ${other ? '<span class="primary">' + primary + '</span>' : primary}${other}</li>`;
}

function credit(record, lang) {
  return lang === 'ru' && record.by ? ` data-credit="${escape(record.by)}"` : '';
}

function highlights(lang) {
  return stories
    .map((story) => {
      const house = houseById.get(story.venue);
      if (!house) throw new Error('Unknown featured venue ' + story.venue);
      const { place, text } = story[lang];
      // The editorial miniatures allow titles in italics. Everything else is text.
      const copy = escape(text).replace(/&lt;(\/?cite)&gt;/g, '<$1>');
      return `<li><b>${escape(place)}.</b> ${copy} ${source(house.proof ?? house.url, labels[lang].source, place)}</li>`;
    })
    .join('\n');
}

function countries(lang, lands) {
  const text = labels[lang];
  const alt = otherLanguage[lang];
  const names = new Map(countriesByLanguage[alt].map(({ id, name }) => [id, name]));
  const lists = new Map();
  for (const { id, level, name, sources: citations } of lands) {
    if (level === 'open') continue;
    const entry = sources[id];
    if (!/^[A-Z]{3}$/.test(id) || !entry || lists.has(id)) throw new Error('Invalid country ' + id);
    if (!citations.every((c) => entry.sources.some((s) => s.url === c.url))) {
      throw new Error('Missing globe citation in ' + id);
    }
    lists.set(id, {
      id,
      name: entry[lang] ?? name,
      alias: entry[alt] ?? names.get(id),
      sources: entry.sources,
      venues: [],
    });
  }
  if (lists.size !== Object.keys(sources).length) throw new Error('Unexpected country in catalogue sources');
  for (const house of houses) {
    const list = lists.get(house.country);
    if (!list) throw new Error(house.id + ' has no country on the map');
    list.venues.push(house);
  }
  return [...lists.values()]
    .sort((a, b) => a.name.localeCompare(b.name, lang))
    .map(({ id, name, alias, sources, venues }) => {
      const total = venues.length ? `<span class="many">${venues.length}</span>` : '';
      venues.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
      const directory = venues.length
        ? `<p class="stages">${text.who}</p><ul class="stages">\n${venues.map((h) => row(h, lang)).join('\n')}\n</ul><p class="stages">${text.sources}</p>`
        : '';
      const evidence = sources
        .map((s) => `<li>${escape(s[lang])} ${source(s.url, text.open, s[lang])}</li>`)
        .join('\n');
      return `<details><summary id="land-${id}" data-alias="${escape(alias)}">${escape(name)}${total}</summary>${directory}<ul>\n${evidence}\n</ul></details>`;
    })
    .join('\n');
}

function replaceBlock(page, key, content) {
  const start = `<!-- ${key}:start -->`,
    end = `<!-- ${key}:end -->`;
  const from = page.indexOf(start),
    to = page.indexOf(end);
  if (from < 0 || to < from || from !== page.lastIndexOf(start) || to !== page.lastIndexOf(end)) {
    throw new Error('Expected exactly one ' + key + ' block');
  }
  return page.slice(0, from + start.length) + '\n' + content + '\n' + page.slice(to);
}

// Prepare both languages before writing anything, so malformed data cannot update just one.
const files = new Map();
for (const [lang, suffix] of [
  ['en', ''],
  ['ru', '.ru'],
]) {
  const path = `sources${suffix}.html`;
  const page = replaceBlock(read(path), 'far', highlights(lang));
  const rooms = page.match(/<h2 id="rooms">([\s\S]*?)<h2 id="films">/)[1];
  if (rooms.includes('class="source-link"')) throw new Error('File labelled references in the bibliography');
  const totals = {
    references: page.split('<a class="source-link"').length - 1,
    rooms: rooms.split(/<li(?:\s|>)/).length - 1,
  };
  const counted = page.replace(
    /(<span data-total="(references|rooms)">)\d+/g,
    (_, tag, key) => tag + totals[key],
  );
  files.set(path, replaceBlock(counted, 'countries', countries(lang, countriesByLanguage[lang])));
}
const check = process.argv.includes('--check');
for (const [path, content] of files) {
  if (read(path) === content) continue;
  if (check) throw new Error(path + ' is stale. Run npm run generate');
  writeFileSync(new URL('../' + path, import.meta.url), content);
}
if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(output));
else console.log(`${houses.length} venues and ${records.size} production records in two languages.`);
