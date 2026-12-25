// Writes the theatres and companies of every country (data/theatres.json) into the map part of sources.html.
// It can run again and again: the old lists are taken out first.
// In the data, seen: "page" means the page was opened and names the ballet, "search" that the site turned the script away and only its search entry was read.
// In the data, version says what marks a version apart, also lists the other versions a theatre dances, proof is the page that names the choreographer when the theatre's own page does not. data/far.json holds the short stories above the list.
// node tools/list-theatres.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => JSON.parse(readFileSync(`data/${f}.json`)), names = new Map(read('countries').map((c) => [c.name.replace(/\u00a0/g, ' '), c.id])), houses = read('theatres');
const safe = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const KIND = { national: 'National, state or city theatre', company: 'Dance company', school: 'Ballet school', amateur: 'Amateur or community group', touring: 'Company on tour' }, order = Object.keys(KIND);
const lands = read('countries'), plain = (s) => s.replace(/\u00a0/g, ' ');
const about = (h) => [
  h.by && `${/^after /.test(h.by) ? 'Choreography ' + h.by : /^[a-z]/.test(h.by) ? h.by[0].toUpperCase() + h.by.slice(1) : 'Choreography by ' + h.by}${h.year_means === 'premiere' && h.year ? `, ${h.year}` : ''}`,
  !h.by && h.year_means === 'premiere' && h.year && `Danced here since ${h.year}`,
  h.year_means === 'performance' && ['school', 'amateur', 'touring'].includes(h.kind) && `On stage in ${h.year}`,
  h.version, h.note, h.seen === 'search' && !h.proof && 'The page did not open, so this comes from its search entry'].filter(Boolean).map((t) => safe(t) + '.').join(' ');
const row = (h) => `<li><a href="${safe(h.url)}">${safe(h.name)}</a>, ${safe(h.city).replace(/\bSt /, 'St&nbsp;')}<span class="kind">${KIND[h.kind]}</span>${about(h) ? `<span class="about">${about(h)}${h.proof ? ` <a href="${safe(h.proof)}">Source</a>` : ''}</span>` : ''}${(h.also ?? []).map((v) => `<span class="about">${v.when}: ${about({ ...v, kind: h.kind })} <a href="${safe(v.url)}">Source</a></span>`).join('')}</li>`;
let page = readFileSync('sources.html', 'utf8'), placed = 0;
const from = page.indexOf('<h2 id="map">'), to = page.indexOf('<h2 id="health">');
let map = page.slice(from, to).replace(/<p class="stages">.*?<\/p><ul class="stages">.*?<\/ul><p class="stages">.*?<\/p>/gs, '').replace(/<span class="many">.*?<\/span>/g, '').replace(/<p id="scale">.*?<\/p>\n/s, '').replace(/<section id="far">.*?<\/section>\n/s, '').replace(/<p id="more">.*?<\/p>\n/s, '');
// a country that has come to the map since the last run gets its own entry, in the order of the alphabet
const first = map.indexOf('<details>'), last = map.lastIndexOf('</details>') + 10, entries = new Map(map.slice(first, last).match(/<details>.*?<\/details>/gs).map((d) => [plain(d.match(/<summary>(.*?)<\/summary>/)[1]), d]));
for (const c of lands) if (c.level !== 'open' && !entries.has(plain(c.name))) entries.set(plain(c.name), `<details><summary>${c.name}</summary><ul>${c.sources.map((s) => `<li>${safe(s.cite)}. <a href="${safe(s.url)}">Open</a></li>`).join('')}</ul></details>`);
map = map.slice(0, first) + [...entries].sort((a, b) => a[0].localeCompare(b[0], 'en')).map((e) => e[1]).join('') + map.slice(last);
map = map.replace(/<details><summary>(.*?)<\/summary>/g, (all, name) => {
  const id = names.get(plain(name)), own = houses.filter((h) => h.country === id).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)); if (!own.length) return all; placed += own.length;
  return `<details><summary>${name}<span class="many">${own.length}</span></summary><p class="stages">Who dances it</p><ul class="stages">${own.map(row).join('')}</ul><p class="stages">Sources</p>`;
});
if (placed !== houses.length) throw new Error(`${houses.length - placed} theatres have no country on the page`);
const many = new Set(houses.map((h) => h.country)).size, far = read('far');
const link = ({ country, name }) => { const h = houses.find((x) => x.country === country && x.name.startsWith(name)); if (!h) throw new Error(`no such theatre: ${name}`); return safe(h.proof ?? h.url); };
map = map.replace('</h2>\n', `</h2>\n<p id="scale">Here are ${houses.length} theatres, companies, schools and amateur groups in ${many} countries and territories. Each has a link, a word on what kind of company it is and, where it is known, the name of the choreographer. The list is far from&nbsp;complete.</p>
<section id="far"><h3>Where you might not expect&nbsp;it</h3><ul>${far.map((f) => `<li><b>${f.place}.</b> ${f.text} <a href="${link(f)}">Source</a></li>`).join('')}</ul></section>\n`);
map = map.trimEnd() + `\n<p id="more"><b>Do you know another Nutcracker?</b> A school show in a small town counts too, and so does a photograph of an old playbill. Write through <a href="https://sinaida.eu">sinaida.eu</a> or leave a note on&nbsp;<a href="https://github.com/sinaida-space/the-nut/issues">GitHub</a>.</p>\n`;
page = page.slice(0, from) + map + page.slice(to);
const cited = lands.reduce((n, c) => n + (c.sources?.length ?? 0), 0);
page = page.replace(/\d+(?:\s|&nbsp;)+for(?:\s|&nbsp;)+the(?:\s|&nbsp;)+map,\s+and(?:\s|&nbsp;)+\d+(?:\s|&nbsp;)+theatres\s+and(?:\s|&nbsp;)+companies/, `${cited} for the map, and ${houses.length} theatres and&nbsp;companies`);
writeFileSync('sources.html', page); console.log(placed, 'theatres,', many, 'countries,', cited, 'map sources');
