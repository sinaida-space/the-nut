import { say, ru } from './words.js';
import { capitals } from './capitals.js';
// The magic globe: snow without borders, and a light for each place with a source.
const LEVEL = { season: 'Main theatre or company', local: 'Smaller-scale event', tour: 'On tour' };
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

async function load(file) {
  const response = await fetch(`data/${file}.json`);
  if (!response.ok) throw Error(`${file}: ${response.status}`);
  return response.json();
}

export async function atlas(options) {
  const { $, make, globe, surface, paint, chosen, dive } = options;
  const by = new Map(), card = $('#country');
  const ready = load(ru ? 'countries.ru' : 'countries').then((list) => {
    for (const country of list) {
      const cities = (country.stories ?? []).map((place) => ({
        country, place, at: [place.lon * RAD, place.lat * RAD], shine: 1,
      }));
      by.set(country.id, { country, cities });
    }
  });

  const proof = (sources) => make('ul', { className: 'proof' }, ...sources.map((s) => make('li', {}, make('b', { textContent: `${say(KIND[s.kind] ?? 'Source')}${s.lang === (ru ? 'ru' : 'en') ? '' : ru ? `, ${tongue.of(s.lang)}` : `, in ${tongue.of(s.lang)}`}. ` }), `${s.cite} `, make('a', { href: s.url, ariaLabel: `${say('Open')}: ${s.cite}`, textContent: say('Open') }))));
  const plain = (t) => (t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const credit = (c, level) => make('p', { className: 'who', textContent: `${[level && say(LEVEL[c.level]), [c.company, !plain(c.company).includes(plain(c.city)) && c.city].filter(Boolean).join(', '), c.year && say('Documented in {year}', { year: c.year })].filter(Boolean).join('. ')}.` });
  // the longer the name, the smaller its letters
  const fit = (el, name) => el.style.setProperty('--fit', `${Math.min(7, 62 / Math.max(...name.split(/[ -]/).map((w) => w.length), name.length * 0.5)).toFixed(1)}vw`);
  const thanks = (c) => (c?.thanks ? [make('p', { className: 'thanks' }, `${say('With thanks to')} `, make('a', { href: c.thanks.url, textContent: c.thanks.name }), `, ${c.thanks.words}.`)] : []);
  const read = (l) => {
    const c = l.country, p = l.place, { cities } = by.get(c.id);
    const title = capitals(make('h2', { id: 't-place', tabIndex: -1, textContent: p ? p.head : c.name }));
    const parts = [make('section', {}, title, make('p', { textContent: p ? p.text : c.fact }), make('p', { className: 'who', textContent: p ? [p.city, c && c.name !== p.city && c.name, p.year].filter(Boolean).join(', ') : say(LEVEL[c.level]) }), ...(p ? [] : [credit(c)]), ...thanks(c))];
    if (cities.length > 1) {
      const heading = make('h3', { textContent: ru ? 'Выберите город' : 'Choose a city' });
      const options = make('ul', { className: 'cities' }, ...cities.map((city) => {
        const button = make('button', { type: 'button' }, make('b', { textContent: city.place.city }), ' ', city.place.head);
        if (city === l) button.setAttribute('aria-current', 'true');
        button.addEventListener('click', () => visit(city));
        return make('li', {}, button);
      }));
      if (p) parts.push(make('section', {}, heading, options));
      else title.after(heading, options);
    }
    if (p && c?.fact) parts.push(make('section', {}, make('h3', { textContent: say('The ballet in this country') }), make('p', { textContent: c.fact }), credit(c, true)));
    parts.push(make('section', {}, make('h3', { textContent: say('Sources') }), proof([...(p?.sources ?? []), ...(c?.sources ?? [])].filter((s, i, all) => all.findIndex((o) => o.url === s.url) === i))));
    const switching = $('#d-place').open;
    $('#d-place .text').replaceChildren(...parts);
    dive('d-place');
    if (switching) {
      $('#d-place .inside').scrollTop = 0;
      title.focus({ preventScroll: true });
    }
  };
  const face = (at) => { const d = at[0] - globe.turn[0]; globe.want = [at[0] - Math.round(d / TAU) * TAU, Math.max(-0.9, Math.min(0.9, at[1] * 0.85))]; globe.mark = toward(at); globe.lit = performance.now(); paint(); };
  let selected;
  function choose(l) {
    selected = l;
    const { place: p, country: c } = l, name = p ? p.city : c.name;
    if (index.wrap && l.at) face(l.at);
    const more = make('button', { type: 'button', className: 'deep', textContent: say(p ? 'Read the story' : 'Read on') });
    more.addEventListener('click', () => read(l));
    card.replaceChildren(capitals(make('h3', { textContent: name })), make('p', { textContent: p ? [c && c.name !== name && c.name, p.head, p.year].filter(Boolean).join('. ') : [c.company, c.year].filter(Boolean).join(', ') || say(LEVEL[c.level]) }), ...thanks(c), more);
    fit(card, name); chosen();
  }
  function visit(l) {
    choose(l);
    read(l);
  }
  const country = (id) => {
    const land = by.get(id);
    if (!land) return;
    if (land.cities.length > 1) read(land);
    else visit(land.cities[0] ?? land);
  };
  const index = { country };
  // The larger coastline file can arrive after the reader opens a city.
  const coast = options.nearGlobe.then(() => surface() ? load('world') : null);
  Promise.all([coast, ready]).then(([world]) => {
    if (!world) return;
    index.wrap = render(world, by, choose, options);
    if (selected?.at) face(selected.at);
  }).catch(() => {
    document.documentElement.classList.add('noball');
    if (!selected) card.replaceChildren();
  });
  await ready;
  return index;
}

function render(world, by, choose, { $, globe, canvasFor, surface, paint }) {
  const lights = [], ball = $('#ball');
  for (const land of by.values()) {
    // Keep the original draw and hit-test order even where the lights overlap.
    for (const city of land.cities) lights[city.place.order] = city;
  }
  for (const land of by.values()) {
    const c = land.country;
    if (!land.cities.length && SHINE[c.level] && world.shapes[c.id]) {
      land.at = onEarth(world.shapes[c.id].at);
      land.shine = SHINE[c.level];
      lights.push(land);
    }
  }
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

  // turned by hand, it stirs its own glitter; a touch without a drag goes to the nearest light
  let hold = null;
  ball.addEventListener('pointerdown', (e) => { hold = { x: e.clientX, y: e.clientY, turn: [...globe.turn], far: 0 }; ball.setPointerCapture(e.pointerId); });
  ball.addEventListener('pointermove', (e) => {
    if (!hold) return;
    const r = (surface()?.look.ball?.[2] ?? 0.4) * canvasFor().clientHeight, dx = (e.clientX - hold.x) / r, dy = (e.clientY - hold.y) / r;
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
    const canvas = canvasFor(), w = canvas.clientWidth, h = canvas.clientHeight, edge = canvas.getBoundingClientRect(), x = ((e.clientX - edge.left - w / 2) / h - shape[0]) / shape[2], y = (0.5 - (e.clientY - edge.top) / h - shape[1]) / shape[2], [lon, lat] = globe.turn;
    const near = lights.map((l) => {
      const v = toward([l.at[0] - lon, l.at[1]]), up = v[1] * Math.cos(lat) - v[2] * Math.sin(lat), front = v[2] * Math.cos(lat) + v[1] * Math.sin(lat);
      return [front > 0.05 ? Math.hypot(v[0] - x, up - y) * shape[2] * h : 1e9, l];
    }).sort((a, b) => a[0] - b[0])[0];
    if (near[0] < 44) choose(near[1]);
  });
  wrap();
  return wrap;
}
