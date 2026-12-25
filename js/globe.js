import { say, ru } from './words.js';
import { capitals } from './capitals.js';
// The magic globe: snow without borders, and a light wherever the ballet has been danced.
const LEVEL = { season: 'Its own staging, in a main theatre', local: 'Its own staging, on a smaller scale', tour: 'Seen on tour only' };
const KIND = { peer_reviewed: 'Peer-reviewed', monograph: 'Scholarly book', thesis: 'Thesis', primary: 'Original document', institutional: 'Theatre or archive', press: 'Press' };
const SHINE = { season: 1, local: 0.6, tour: 0.36 };
const tongue = new Intl.DisplayNames([ru ? 'ru' : 'en'], { type: 'language' });
// Equal Earth, there and back, in the units of world.json
const M = Math.sqrt(3) / 2, A = [1.340264, -0.081106, 0.000893, 0.003796], TAU = 2 * Math.PI, RAD = Math.PI / 180;
const rise = (t) => t * (A[0] + A[1] * t ** 2 + t ** 6 * (A[2] + A[3] * t ** 2)), slope = (t) => A[0] + 3 * A[1] * t ** 2 + t ** 6 * (7 * A[2] + 9 * A[3] * t ** 2);
const UNIT = 1000 / (TAU / (M * A[0])), TOP = rise(Math.asin(M * Math.sin(84 * RAD))), MID = 11 * RAD;
const onSheet = ([lon, lat]) => { const t = Math.asin(M * Math.sin(lat)), l = ((lon - MID + 3 * Math.PI) % TAU + TAU) % TAU - Math.PI; return [500 + l * Math.cos(t) / (M * slope(t)) * UNIT, (TOP - rise(t)) * UNIT]; };
const onEarth = ([x, y]) => { const h = TOP - y / UNIT; let t = h / A[0]; for (let i = 0; i < 6; i++) t -= (rise(t) - h) / slope(t); return [(x - 500) / UNIT * M * slope(t) / Math.cos(t) + MID, Math.asin(Math.sin(t) / M)]; };
const toward = ([lon, lat]) => [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];

export async function atlas({ $, $$, make, globe, canvas, surface, paint, chosen, dive }) {
  const [world, list, places] = await Promise.all(['world', 'countries', 'places'].map((u) => fetch(`data/${u}${ru && u !== 'world' ? '.ru' : ''}.json`).then((r) => r.json())));
  const by = new Map(list.map((c) => [c.id, c])), card = $('#country'), ball = $('#ball'), where = $('#where');
  const home = new Map(list.flatMap((c) => (c.stories ?? []).map((s) => [s.head, c])));
  // a town with a story shines where it stands; a country without one shines at its middle
  const lights = places.map((p) => ({ id: p.head, at: [p.lon * RAD, p.lat * RAD], place: p, country: home.get(p.head), shine: 1 }));
  const told = new Set(lights.map((l) => l.country));
  for (const c of list) if (SHINE[c.level] && !told.has(c) && world.shapes[c.id]) lights.push({ id: c.id, at: onEarth(world.shapes[c.id].at), country: c, shine: SHINE[c.level] });

  // red holds the snow, green the lights
  const wide = innerWidth < 700 ? 2048 : 3072, k = wide / world.w, sheet = Object.assign(document.createElement('canvas'), { width: wide, height: Math.round(world.h * k) });
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, sheet.width, sheet.height); ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = ctx.strokeStyle = '#f00'; ctx.lineWidth = 0.7; ctx.lineJoin = 'round';
  for (const s of Object.values(world.shapes)) { const path = new Path2D(s.d); ctx.fill(path); ctx.stroke(path); }
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    const [x, y] = onSheet(l.at), r = 2.6 + 2.8 * l.shine, glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [stop, a] of [[0, 1], [0.16, 0.8], [0.34, 0.26], [0.65, 0.07], [1, 0]]) glow.addColorStop(stop, `rgba(0,255,0,${a * l.shine})`);
    ctx.fillStyle = glow; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const wrap = () => { surface()?.wrap(sheet, UNIT * k, TOP); paint(); };

  const proof = (sources) => make('ul', { className: 'proof' }, ...sources.map((s) => make('li', {}, make('b', { textContent: `${say(KIND[s.kind] ?? 'Source')}${s.lang === (ru ? 'ru' : 'en') ? '' : ru ? `, ${tongue.of(s.lang)}` : `, in ${tongue.of(s.lang)}`}. ` }), `${s.cite} `, make('a', { href: s.url, textContent: say('Open') }))));
  const plain = (t) => (t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const credit = (c, level) => make('p', { className: 'who', textContent: `${[level && say(LEVEL[c.level]), [c.company, !plain(c.company).includes(plain(c.city)) && c.city].filter(Boolean).join(', '), c.year && say('Documented in {year}', { year: c.year })].filter(Boolean).join('. ')}.` });
  // the longer the name, the smaller its letters
  const fit = (el, name) => el.style.setProperty('--fit', `${Math.min(7, 62 / Math.max(...name.split(/[ -]/).map((w) => w.length), name.length * 0.5)).toFixed(1)}vw`);
  const thanks = (c) => (c?.thanks ? [make('p', { className: 'thanks' }, `${say('With thanks to')} `, make('a', { href: c.thanks.url, textContent: c.thanks.name }), `, ${c.thanks.words}.`)] : []);
  const read = (l) => {
    const c = l.country, p = l.place, name = p ? p.city : c.name;
    const title = capitals(make('h3', { id: 't-place', textContent: p ? p.head : name }));
    const parts = [make('section', {}, title, make('p', { textContent: p ? p.text : c.fact }), make('p', { className: 'who', textContent: p ? [p.city, c && c.name !== p.city && c.name, p.year].filter(Boolean).join(', ') : say(LEVEL[c.level]) }), ...(p ? [] : [credit(c)]), ...thanks(c))];
    if (p && c?.fact) parts.push(make('section', {}, make('h4', { textContent: say('The ballet in this country') }), make('p', { textContent: c.fact }), credit(c, true)));
    parts.push(make('section', {}, make('h4', { textContent: say('Sources') }), proof([...(p?.sources ?? []), ...(c?.sources ?? [])].filter((s, i, all) => all.findIndex((o) => o.url === s.url) === i))));
    $('#d-place .text').replaceChildren(...parts);
    dive('d-place');
  };
  const face = (at) => { const d = at[0] - globe.turn[0]; globe.want = [at[0] - Math.round(d / TAU) * TAU, Math.max(-0.9, Math.min(0.9, at[1] * 0.85))]; globe.mark = toward(at); globe.lit = performance.now(); paint(); };
  function choose(l, turn = true) {
    const { place: p, country: c } = l, name = p ? p.city : c.name;
    if (turn) face(l.at); else { globe.mark = toward(l.at); globe.lit = performance.now(); }
    const more = make('button', { type: 'button', className: 'deep', textContent: say(p ? 'Read the story' : 'Read on') });
    more.addEventListener('click', () => read(l));
    card.replaceChildren(capitals(make('h3', { textContent: name })), make('p', { textContent: p ? [c && c.name !== name && c.name, p.head, p.year].filter(Boolean).join('. ') : [c.company, c.year].filter(Boolean).join(', ') || say(LEVEL[c.level]) }), ...thanks(c), more);
    fit(card, name); chosen();
  }
  // a country chosen from the index opens at once, and the globe turns to it behind the page
  const country = (id) => { if (!by.has(id)) return; const l = lights.find((q) => q.country === by.get(id)) ?? { country: by.get(id), at: globe.turn, shine: 0 }; choose(l); read(l); };

  // turned by hand, it stirs its own glitter; a touch without a drag goes to the nearest light
  let hold = null;
  ball.addEventListener('pointerdown', (e) => { hold = { x: e.clientX, y: e.clientY, turn: [...globe.turn], far: 0 }; ball.setPointerCapture(e.pointerId); });
  ball.addEventListener('pointermove', (e) => {
    if (!hold) return;
    const r = (surface()?.look.ball?.[2] ?? 0.4) * canvas.clientHeight, dx = (e.clientX - hold.x) / r, dy = (e.clientY - hold.y) / r;
    hold.far = Math.max(hold.far, Math.hypot(dx, dy) * r);
    if (hold.far < 5) return;
    globe.want = null; globe.spin = 0;
    globe.stir = Math.min(1, globe.stir + Math.abs(e.movementX) / r * 1.6);
    globe.turn = [hold.turn[0] - dx, Math.max(-1.3, Math.min(1.3, hold.turn[1] + dy))];
    paint();
  });
  ball.addEventListener('pointercancel', () => { hold = null; });
  ball.addEventListener('pointerup', (e) => {
    const still = hold && hold.far < 5, shape = surface()?.look.ball;
    hold = null;
    if (!still || !shape) return;
    const w = canvas.clientWidth, h = canvas.clientHeight, x = ((e.clientX - w / 2) / h - shape[0]) / shape[2], y = (0.5 - e.clientY / h - shape[1]) / shape[2], [lon, lat] = globe.turn;
    const near = lights.map((l) => {
      const v = toward([l.at[0] - lon, l.at[1]]), up = v[1] * Math.cos(lat) - v[2] * Math.sin(lat), front = v[2] * Math.cos(lat) + v[1] * Math.sin(lat);
      return [front > 0.05 ? Math.hypot(v[0] - x, up - y) * shape[2] * h : 1e9, l];
    }).sort((a, b) => a[0] - b[0])[0];
    if (near[0] < 44) choose(near[1]);
  });
  where.addEventListener('click', () => dive('d-lands'));
  for (const b of $$('[data-land]')) b.addEventListener('click', () => { const d = b.closest('dialog'); d.addEventListener('close', () => country(b.dataset.land), { once: true }); d.close(); });
  const members = list.filter((c) => !c.status);
  for (const el of $$('[data-n]')) el.textContent = members.filter((c) => c.level === el.dataset.n).length;
  wrap();
  return wrap;
}
