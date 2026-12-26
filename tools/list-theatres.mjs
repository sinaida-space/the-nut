// Writes the theatres and companies of every country (data/theatres.json) into the map part of sources.html.
// Update the Russian source page separately.
// It can run again and again: the old lists are taken out first.
// In the data, seen: "page" means the page names the ballet, "search" means the information comes from a search result.
// In the data, version says what marks a version apart, also lists the other versions a theatre dances, proof is the page that names the choreographer when the theatre's own page does not. data/far.json holds the short stories above the list.
// node tools/list-theatres.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => JSON.parse(readFileSync(`data/${f}.json`)), lands = read('countries'), houses = read('theatres');
const safe = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const url = (s) => {
  if (typeof s !== 'string' || !/^https?:\/\//i.test(s) || !URL.canParse(s)) throw new Error('Expected an HTTP or HTTPS address');
  return safe(s);
};
// The short stories use only citation tags and non-breaking spaces.
const story = (s) => safe(s).replace(/&lt;(\/?cite)&gt;|&amp;nbsp;/g, (_, tag) => tag ? `<${tag}>` : '&nbsp;');
const KIND = { national: 'National, state or city theatre', company: 'Dance company', school: 'Ballet school', amateur: 'Amateur or community group', touring: 'Company on tour' }, order = Object.keys(KIND);
const plain = (s) => s.replace(/\u00a0/g, ' ').replace(/&#39;/g, "'");
const key = (s) => plain(safe(s)), names = new Map(lands.map((c) => [key(c.name), c.id]));
const about = (h) => [
  h.by && `${/^after /.test(h.by) ? 'Choreography ' + h.by : /^(?:Restored by |[a-z])/.test(h.by) ? h.by[0].toUpperCase() + h.by.slice(1) : 'Choreography by ' + h.by}${h.year_means === 'premiere' && h.year ? `, ${h.year}` : ''}`,
  !h.by && h.year_means === 'premiere' && h.year && `Danced here since ${h.year}`,
  h.year_means === 'excerpts announced' && h.year && `Excerpts announced for ${h.year}`,
  h.year_means === 'performance' && ['school', 'amateur', 'touring'].includes(h.kind) && `On stage in ${h.year}`,
  h.version, h.note, h.seen === 'search' && !h.proof && 'The page did not open, so this comes from its search entry'].filter(Boolean).map((t) => safe(t) + '.').join(' ');
const source = (href, label) => `<a href="${url(href)}" aria-label="Source (${label})">Source</a>`;
const row = (h) => {
  const details = about(h);
  const city = safe(h.city).replace(/\bSt /, 'St&nbsp;'), venue = `${safe(h.name)}, ${city}`;
  const other = (h.also ?? []).map((v) => {
    const version = `${safe(v.when)}: ${about({ ...v, kind: h.kind })}`;
    return `<span class="about">${version} ${source(v.url, `${venue}. ${version.replace(/\.$/, '')}`)}</span>`;
  }).join('');
  return `<li><a href="${url(h.url)}">${safe(h.name)}</a>, ${city}<span class="kind">${safe(KIND[h.kind] ?? '')}</span>${details ? `<span class="about">${details}${h.proof ? ` ${source(h.proof, venue)}` : ''}</span>` : ''}${other}</li>`;
};
let page = readFileSync('sources.html', 'utf8'), placed = 0;
const from = page.indexOf('<h2 id="map">'), to = page.indexOf('<h2 id="health">');
let map = page.slice(from, to).replace(/<p class="stages">.*?<\/p><ul class="stages">.*?<\/ul><p class="stages">.*?<\/p>/gs, '').replace(/<span class="many">.*?<\/span>/g, '').replace(/<p id="map-scale">.*?<\/p>\n/s, '').replace(/<section id="far">.*?<\/section>\n/s, '').replace(/<p id="more">.*?<\/p>\n/s, '');
// a country that has come to the map since the last run gets its own entry, in the order of the alphabet
const first = map.indexOf('<details>'), last = map.lastIndexOf('</details>') + 10, entries = new Map(map.slice(first, last).match(/<details>.*?<\/details>/gs).map((d) => [plain(d.match(/<summary>(.*?)<\/summary>/)[1]), d]));
for (const c of lands) if (c.level !== 'open' && !entries.has(key(c.name))) entries.set(key(c.name), `<details><summary>${safe(c.name)}</summary><ul>${c.sources.map((s) => `<li>${safe(s.cite)}. <a href="${url(s.url)}" aria-label="Open: ${safe(s.cite)}">Open</a></li>`).join('')}</ul></details>`);
map = map.slice(0, first) + [...entries].sort((a, b) => a[0].localeCompare(b[0], 'en')).map((e) => e[1]).join('') + map.slice(last);
map = map.replace(/<details><summary>(.*?)<\/summary>/g, (all, name) => {
  const id = names.get(plain(name)), own = houses.filter((h) => h.country === id).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)); if (!own.length) return all; placed += own.length;
  return `<details><summary>${name}<span class="many">${own.length}</span></summary><p class="stages">Who dances it</p><ul class="stages">${own.map(row).join('')}</ul><p class="stages">Sources</p>`;
});
if (placed !== houses.length) throw new Error(`${houses.length - placed} theatres have no country on the page`);
const far = read('far');
const link = ({ country, name }) => { const h = houses.find((x) => x.country === country && x.name.startsWith(name)); if (!h) throw new Error(`no such theatre: ${name}`); return h.proof ?? h.url; };
map = map.replace('</h2>\n', () => `</h2>\n<p id="map-scale">Here are theatres, companies, schools and amateur groups, country by&nbsp;country. Each has a link, a word on what kind of company it is and, where it is known, the name of the choreographer. The map includes performances, excerpts and announcements. The list is far from&nbsp;complete.</p>
<section id="far"><h3>Where you might not expect&nbsp;it</h3><ul>${far.map((f) => `<li><b>${safe(f.place)}.</b> ${story(f.text)} ${source(link(f), safe(f.place))}</li>`).join('')}</ul></section>\n`);
map = map.trimEnd() + `\n<p id="more"><b>Do you know another Nutcracker?</b> A school show in a small town counts too, and so does a photograph of an old playbill. Write through <a href="https://sinaida.eu">sinaida.eu</a> or leave a note on&nbsp;<a href="https://github.com/sinaida-space/the-nut/issues">GitHub</a>.</p>\n`;
page = page.slice(0, from) + map + page.slice(to);
writeFileSync('sources.html', page); console.log(placed, 'theatres');
