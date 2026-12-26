// The stage of a phone. The same scenes as on a wide screen, told with lighter means: the page moves under the thumb by itself,
// and behind it stands one fixed box with stars at three depths and the thing the chapter is about.
// Every frame only moves and fades layers that are already painted. Places are measured once, never while the page is moving.
import { say } from './words.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const make = (tag, className = '', ...kids) => { const el = Object.assign(document.createElement(tag), { className }); el.append(...kids); return el; };
const dice = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
// one tile of stars, drawn once; the tile repeats, so the sky never ends in any direction
function stars(w, h, seed, n, size, light) {
  const c = document.createElement('canvas'), k = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d'), rnd = dice(seed); c.width = w * k; c.height = h * k; g.scale(k, k);
  for (let i = 0; i < n; i++) {
    const r = size * (0.45 + 0.9 * rnd() ** 3), m = r * 7, x = m + rnd() * (w - 2 * m), y = m + rnd() * (h - 2 * m), a = light * (0.35 + 0.65 * rnd()), tone = rnd() < 0.55 ? '255,226,188' : '226,232,255', halo = g.createRadialGradient(x, y, 0, x, y, m);
    halo.addColorStop(0, `rgba(${tone},${a})`); halo.addColorStop(0.13, `rgba(${tone},${a * 0.75})`); halo.addColorStop(0.24, `rgba(${tone},${a * 0.13})`); halo.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = halo; g.fillRect(x - m, y - m, 2 * m, 2 * m);
    if (rnd() < 0.22) { g.strokeStyle = `rgba(${tone},${a * 0.35})`; g.lineWidth = 0.5; g.beginPath(); g.moveTo(x - m, y); g.lineTo(x + m, y); g.moveTo(x, y - m); g.lineTo(x, y + m); g.stroke(); }
  }
  return `url(${c.toDataURL()})`;
}
// letters are still made of snow: a light ground with grains, laid inside the glyphs
function snow(tone, seed) {
  const c = document.createElement('canvas'), n = 256, g = c.getContext('2d'), rnd = dice(seed); c.width = c.height = n; g.fillStyle = `rgb(${tone})`; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) { const white = rnd() < 0.5; g.fillStyle = white ? `rgba(255,255,255,${0.15 + 0.7 * rnd() ** 2})` : `rgba(40,24,40,${0.05 + 0.2 * rnd() ** 2})`; g.beginPath(); g.arc(rnd() * n, rnd() * n, 0.3 + rnd() ** 4 * 1.5, 0, 7); g.fill(); }
  return `url(${c.toDataURL()})`;
}
// one crystal from the plate of six, cut out of its black ground
async function crystal(col, row, size) {
  const img = new Image(); img.src = 'media/breath/snow.webp'; await img.decode();
  const c = make('canvas', 'crystal'), g = c.getContext('2d', { willReadFrequently: true }), w = img.naturalWidth / 3, h = img.naturalHeight / 2; c.width = c.height = size;
  g.drawImage(img, col * w, row * h, w, h, 0, 0, size, size); const d = g.getImageData(0, 0, size, size);
  for (let i = 0; i < d.data.length; i += 4) { const x = (i / 4) % size / size - 0.5, y = Math.floor(i / 4 / size) / size - 0.5; d.data[i + 3] = Math.max(0, d.data[i] - 22) * 1.1 * (1 - smooth(0.42, 0.5, Math.hypot(x, y))); d.data[i] = 236; d.data[i + 1] = 240; d.data[i + 2] = 255; }
  g.putImageData(d, 0, 0); return c;
}
// a picture drawn in light on black becomes a sheet that can stand in front of another one
async function sheet(name, w, tint, part = 1) {
  const img = new Image(); img.src = `media/breath/${name}.webp`; await img.decode();
  const h = Math.round(w * img.naturalHeight / img.naturalWidth), c = make('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) { const v = d.data[i]; d.data[i + 3] = Math.min(255, v * 1.5) * part; for (let k = 0; k < 3; k++) d.data[i + k] = tint[k] * (0.45 + 0.55 * v / 255); }
  g.putImageData(d, 0, 0); return c;
}
// a hundred candles in the shape of a tree, forty-five of them alight
function candles(w) {
  const c = make('canvas'), k = Math.min(2, devicePixelRatio || 1), h = w * 1.12, g = c.getContext('2d'), all = []; c.width = w * k; c.height = h * k; g.scale(k, k);
  for (let row = 0; row < 10; row++) for (let i = 0; i < 2 * row + 1; i++) all.push([w / 2 + (i - row) * w * 0.049, h * (0.09 + row * 0.095), Math.abs(Math.sin(row * 7.3 + i * 12.9) * 43758.5) % 1]);
  all.sort((a, b) => a[2] - b[2]).forEach(([x, y], n) => {
    const lit = n < 45, s = h * 0.036; g.fillStyle = lit ? '#e8c4b4' : '#4b4048'; g.fillRect(x - 1.6, y, 3.2, s); if (!lit) return;
    const a = g.createRadialGradient(x, y - 5, 0, x, y - 5, s * 1.7); a.addColorStop(0, 'rgba(255,170,110,.6)'); a.addColorStop(0.35, 'rgba(255,90,60,.18)'); a.addColorStop(1, 'rgba(255,60,50,0)'); g.fillStyle = a; g.fillRect(x - s * 2, y - 5 - s * 2, s * 4, s * 4);
    g.fillStyle = '#fff3d6'; g.beginPath(); g.ellipse(x, y - 5, 1.9, 4.6, 0, 0, 7); g.fill();
  });
  return c;
}

// a still picture for each chapter of the calm version
const framePath = (film, n) => `media/${film}/${String(n).padStart(3, '0')}.webp`;
function plates(acts, source) {
  const watch = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) if (isIntersecting) {
      watch.unobserve(target);
      source(target.dataset.src).then((url) => { target.src = url; }, () => target.remove());
    }
  }, { rootMargin: '100% 0px' });
  for (const act of acts) {
    const { film, base, count } = act.dataset, hold = act.querySelector('.hold');
    if (!+count || !hold) continue;
    const plate = new Image(); plate.className = 'plate'; plate.alt = ''; plate.decoding = 'async';
    plate.dataset.src = framePath(film, +base + Math.floor(+count / 2));
    plate.addEventListener('error', () => plate.remove());
    hold.prepend(plate); watch.observe(plate);
  }
}

const span = (a, b, n) => Array.from({ length: n }, (_, i) => Math.round(a + (b - a) * i / (n - 1)));
// What stands behind each chapter. at: the frames; wide: how wide the picture is, in widths of the screen; aside: where its subject stands; pan: how far it travels; tail: how long it is seen with no words at all.
const FILMS = {
  story: { dir: 'nut', at: [0, 2, 4, 6, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 27, 29, 31, 34, 36, 38, 40, 41, 42, 43, 44, 45, 46, 47], wide: 1.9, tail: 1.9, glow: 1 },
  chest: { dir: 'chest', at: span(0, 19, 20), wide: 2.3, pan: 0.25 }, 'chest-2': { dir: 'chest', at: span(20, 39, 20), wide: 2, pan: 0.2 }, 'chest-3': { dir: 'chest', at: span(40, 59, 20), wide: 2, pan: -0.2 },
  toy: { dir: 'toy', at: span(47, 0, 48), wide: 2.3, aside: -0.09, pan: 0.1, glow: 0.7 },
  tale: { dir: 'tulle', at: span(0, 23, 24), wide: 1.75, pan: 0.3, turn: 40 },
  order: { dir: 'frost', at: span(0, 32, 33), wide: 2.5, pan: 0.7, near: 1 },
  memory: { dir: 'candles', at: span(0, 47, 48), wide: 3, aside: -0.04, end: 0.62 },
  stage: { hall: 1 }, invitation: { hall: 1 },
  waltz: { dir: 'waltz', at: span(5, 47, 43), wide: 2.2, pan: 0.35, turn: 24, near: 1 }, adagio: { dir: 'waltz', at: span(24, 47, 24), wide: 2.5, pan: 0.15, turn: -20 },
  papers: { dir: 'frost', at: span(32, 64, 33), wide: 2.5, pan: 0.5, near: 1 }, travel: { dir: 'frost', at: span(64, 95, 32), wide: 2.5, pan: 1, near: 1 },
  school: { dir: 'tulle', at: span(23, 0, 24), wide: 1.6, pan: 0.5, turn: -60 },
  cities: { dir: 'bauble', at: span(0, 29, 30), wide: 2, pan: 0.3 }, change: { dir: 'bow', at: span(0, 38, 39), wide: 1.35, tall: 1, pan: 0.15, bare: true },
  versions: { dir: 'orbit', at: span(0, 114, 58), wide: 2.3, aside: -0.1 },
};
// Where a page comes from. Most pass from right to left; a few do what their words say, and what is said about a death stays where it is.
const FROM = { rise: [0, 1], grow: [0, 1], fall: [0, -1], sweep: [0, 1], back: [-1, 0], hush: [0, 0], vanish: [0, 0], hide: [0, 0] };
// These chapters pass from right to left; all the others are read by plain scrolling.
const ACROSS = ['prologue', 'tale', 'stage', 'travel', 'versions'];
const COLD = ['prologue', 'order', 'waltz', 'papers', 'travel', 'memory'];

export function phone({ still, chapter }) {
  const root = document.documentElement, acts = [...document.querySelectorAll('.act')];
  // Keep the compressed frames for this visit. A chapter can give back its decoded images and still reuse their bytes.
  const reel = new Map(), source = (src) => {
    if (!reel.has(src)) reel.set(src, fetch(src).then((r) => { if (!r.ok) throw Error(src); return r.blob(); }).then((blob) => URL.createObjectURL(blob)));
    return reel.get(src);
  };
  for (const l of document.querySelectorAll('.set h2 > .l:first-child')) if (/^\d/.test(l.textContent)) l.classList.add('year');
  let change = null, plated = false;
  const select = (calm, first = false) => {
    const here = first ? chapter : [...document.querySelectorAll('main > :is(.act, .earth, .atlas, .opening)')].findLast((a) => a.getBoundingClientRect().top <= 1);
    if (calm && !plated) { plates(acts, source); plated = true; }
    if (!calm && !change) change = stage(root, acts, source, here);
    else { change?.(calm); here?.scrollIntoView(); }
  };
  select(still, true);
  return select;
}

const UNIT = 1.15; // the way from one page to the next, in heights of the screen
function stage(root, acts, source, chapter) {
  const box = make('div'); box.id = 'scene'; box.ariaHidden = 'true'; root.classList.add('staged');
  const flakes = document.body.appendChild(make('div', '', make('i'), make('i'))); flakes.id = 'flakes'; flakes.ariaHidden = 'true';
  const T = 420, V = 560, sky = [[11, 70, 0.7, 0.8, 0.05], [23, 26, 1.15, 1, 0.13], [37, 8, 2, 0.95, 0.3]].map(([seed, n, size, light, depth]) => { const el = make('div', 'sky'); el.style.backgroundImage = stars(T, V, seed, n, size, light); el.style.backgroundSize = `${T}px ${V}px`; return { el, depth }; });
  const glow = make('div', 'glow'), films = make('div', 'films'), scrim = make('div', 'scrim'), near = make('div', 'near'), gate = make('div', 'way'), drape = make('div', 'drape');
  box.append(sky[0].el, sky[1].el, glow, films, drape, scrim, near, sky[2].el, gate); document.body.prepend(box);
  root.style.setProperty('--snow-cold', snow('214,219,240', 5)); root.style.setProperty('--snow-warm', snow('240,214,192', 9));
  const ways = [];
  Promise.all([[0, 0], [1, 0], [2, 0]].map(([c, r]) => crystal(c, r, 420))).then((all) => {
    ways.push(...all); gate.append(...all);
    [[0, 0.16, 0.34], [1, 0.62, 0.5], [2, 0.36, 0.22]].forEach(([i, top, size]) => { const c = make('canvas'); c.width = c.height = 200; c.getContext('2d').drawImage(all[i], 0, 0, 200, 200); c.style.cssText = `top:${top * 100}%;width:${size * 100}vw;height:${size * 100}vw`; near.append(c); }); draw();
  }).catch(() => { /* the way is dark without them */ });

  // Some chapters are a screen that stays while its pages pass sideways; in the others the page itself moves, and only the picture stays behind it.
  const opening = document.querySelector('.opening');
  if (opening) { const hold = make('div', 'hold', ...[...opening.children].map((p) => make('div', 'beat verse', p))); opening.append(hold); }
  { const bill = document.querySelector('#bill'), page = make('div', 'beat set'); bill.replaceWith(page); page.append(bill); }
  { const nav = document.querySelector('#chest .ways'), page = make('div', 'beat set many'); nav.closest('.beat').after(page); page.append(nav); }
  const roads = [...(opening ? [opening] : []), ...acts].map((el, i, all) => {
    const id = el.id, hold = el.querySelector('.hold'), film = FILMS[id];
    const pages = [...hold.querySelectorAll('.beat, .tree > li')].map((b) => {
      const li = b.matches('li'), h = b.querySelector('.story-title, h2, h3'), wide = b.matches('.wide'); let say = b.querySelector('.say'), year = null, phrase = h;
      if (li || wide) { say = make('div', 'say'); say.append(...[...b.childNodes].filter((n) => n !== h)); b.append(say); }
      if (h && !li && !wide) { year = h.querySelector('.year'); phrase = make('span', 'phrase'); phrase.append(...[...h.childNodes].filter((n) => n !== year)); h.append(phrase); }
      say ??= h ? null : b.firstElementChild; b.classList.add('page');
      return { el: b, h, year, phrase, say, from: b.matches('.still') ? [0, 0] : id === 'invitation' && b.dataset.sense === 'rise' ? [0, -1] : FROM[b.dataset.sense] ?? [1, 0], extra: 0, cover: 0, fit: 0 };
    });
    const across = ACROSS.includes(id), prev = all[i - 1], crystal = !!film && i < all.length - 1 && !['memory', 'versions'].includes(id) && all[i + 1].id !== 'memory';
    el.classList.add('road', across ? 'across' : 'plain', COLD.includes(id) ? 'cold' : 'warm');
    const lead = i ? 1 : 0, end = pages.length - 1 + (film?.tail ?? 0), before = el.previousElementSibling?.matches('.road, .act, .opening');
    const rules = [], set = (k, v) => rules.push([k, v]);
    if (across) { set('height', (lead + end + 1) * UNIT * 100 + 100); set('margin-top', !i ? 0 : !before ? -60 : ACROSS.includes(prev.id) ? -100 - UNIT * 30 : -25); set('scroll-margin-top', -lead * UNIT * 100); }
    else { set('padding-bottom', ((film?.tail ?? 0) + (crystal ? 0.75 : 0.25)) * UNIT * 100); set('margin-top', before && ACROSS.includes(prev.id) ? -45 : 0); }
    return { el, id, hold, pages, film, lead, end, across, top: 0, on: true, crystal, rules };
  });
  document.querySelector('#versions + .earth')?.classList.add('after'); 

  // Pictures are loaded a little before their chapter and given back after it.
  let W = 1, H = 1, S = 1, U = 1, y = scrollY, turn = 0, last = 0, ready = false, calm = false;
  const mode = (still) => {
    calm = still; root.classList.toggle('staged', !still); box.hidden = flakes.hidden = still;
    for (const r of roads) for (const [k, v] of r.rules) {
      if (still) r.el.style.removeProperty(k);
      else r.el.style.setProperty(k, `${v}${CSS.supports(k, '1svh') ? 'svh' : 'vh'}`, 'important');
    }
    if (still) {
      cancelAnimationFrame(turn); turn = 0;
      for (const r of roads) {
        drop(r);
        r.on = true;
        for (const p of r.pages) {
          p.el.classList.remove('away'); p.gone = false;
          for (const el of new Set([p.h, p.year, p.phrase, p.say])) if (el) {
            el.style.opacity = el.style.visibility = el.style.transform = '';
            delete el.lit; delete el.was;
          }
        }
      }
    } else { y = scrollY; measure(); }
  };
  const picture = (src, onto) => {
    const img = new Image(), f = { img, ready: false, shown: 0 }; img.alt = ''; img.decoding = 'async'; img.style.opacity = 0;
    onto.append(img);
    source(src).then(async (url) => { if (!img.isConnected) return; img.src = url; await img.decode(); if (img.isConnected) { f.ready = true; draw(); } }).catch(() => { /* its neighbour stays */ });
    return f;
  };
  function load(r) {
    if (r.set || !r.film) return; const F = r.film, el = make('div', `film${F.hall ? ' hall' : ''}${F.bare ? ' bare' : ''}`), rock = make('div', 'rock'); el.append(rock); films.append(el); r.set = { el, rock, more: [] };
    if (F.hall) { r.set.room = picture('media/stage/room.webp', rock); r.set.forest = picture('media/stage/forest.webp', rock); return; }
    const w = F.wide * W, h = w * (F.tall ?? 0.625); el.style.cssText = `width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px`;
    r.set.frames = [];
    const own = r.set, add = (name, node) => { if (r.set !== own) return; node.className = `extra ${name}`; films.append(node); own.more.push(node); own[name] = node; draw(); };
    if (r.id === 'memory') { sheet('cross', 1100, [176, 190, 226]).then((c) => add('cross', c)).then(() => sheet('branches', 1500, [120, 140, 190])).then((c) => add('branches', c)).catch(() => { /* the words are enough */ }); }
    if (r.id === 'cities') add('candles', candles(W * 0.9));
  }
  function drop(r) { if (!r.set) return; for (const i of r.set.el.querySelectorAll('img')) i.removeAttribute('src'); r.set.el.remove(); for (const m of r.set.more) { m.width = m.height = 0; m.remove(); } r.set = null; }
  const put = (f, o) => { if (Math.abs(o - f.shown) > 0.004 || (o !== f.shown && (o === 0 || o === 1))) { f.shown = o; f.img.style.opacity = o.toFixed(3); } };
  // every fourth frame is always at hand, the rest only around the moment; between two frames the change is even, so the film has no steps
  function show(r, t) {
    const F = r.film, { frames, rock } = r.set, at = clamp(t) * (F.at.length - 1); let a = -1, b = -1;
    F.at.forEach((n, k) => {
      const far = Math.abs(k - at), base = k % 4 === 0 || k === F.at.length - 1, f = frames[k];
      if (!f && (base || far < 5)) { frames[k] = picture(framePath(F.dir, n), rock); frames[k].img.style.zIndex = k; } else if (f && !base && far > 9) { f.img.removeAttribute('src'); f.img.remove(); frames[k] = null; }
      if (frames[k]?.ready) { if (k <= at) a = k; else if (b < 0) b = k; }
    });
    if (a < 0) { a = b; b = -1; } const part = b < 0 ? 0 : (at - a) / (b - a);
    frames.forEach((f, k) => f && put(f, k === a ? (F.bare ? 1 - smooth(0.5, 1, part) : 1) : k === b ? (F.bare ? smooth(0, 0.5, part) : part) : 0));
  }

  function measure() {
    W = document.documentElement.clientWidth; H = box.clientHeight; S = hall.hold.clientHeight; U = S * UNIT;
    // on a low screen the title gives way before the text does; what is still too long is read by scrolling on
    let left = roads.flatMap((r) => r.pages); const steps = [1, 0.9, 0.8, 0.7, 0.6];
    for (const p of left) p.el.classList.remove('long');
    for (const s of steps) {
      for (const p of left) p.el.style.setProperty('--fit', s);
      const got = left.map((p) => { const css = getComputedStyle(p.el); p.need = parseFloat(css.paddingTop) + parseFloat(css.paddingBottom) + [p.h, p.say].filter(Boolean).reduce((v, e) => v + e.offsetHeight, 0) + (p.h && p.say ? parseFloat(css.rowGap) || 0 : 0); return (p.el.closest('.plain') || p.need <= S + 1) && (!p.h || Math.max(p.phrase.scrollWidth, p.year?.offsetWidth ?? 0) <= p.h.clientWidth + 1); });
      left = left.filter((_, i) => !got[i]); if (!left.length) break;
    }
    for (const r of roads) for (const p of r.pages) { p.extra = r.across ? Math.max(0, p.need - S) : 0; p.cover = p.need / S; }
    for (const r of roads) for (const p of r.pages) p.el.classList.toggle('long', p.extra > 0);
    for (const r of roads) { let v = 0; for (let e = r.el; e; e = e.offsetParent) v += e.offsetTop; r.top = v; if (!r.across) r.rest = r.pages.map((p) => v + p.el.offsetTop + (r.id ? p.el.offsetHeight - S : (p.el.offsetHeight - S) / 2)); }
    if (!ready && chapter) { chapter.scrollIntoView(); y = scrollY; }
    ready = true; draw();
  }
  const move = (el, t, o) => { if (o !== undefined) { const v = o.toFixed(3); if (el.lit !== v) { el.lit = v; el.style.opacity = v; el.style.visibility = o < 0.004 ? 'hidden' : ''; } if (o < 0.004) return; } if (t !== undefined && el.was !== t) { el.was = t; el.style.transform = t; } };
  // a page slows down while it is read and never stops dead
  const ease = (x) => x - 0.85 * Math.sin(2 * Math.PI * x) / (2 * Math.PI);
  // which page of the chapter is being read, as an even number
  function place(r) {
    if (r.across) return (y - r.top) / U - r.lead; const c = r.rest, n = c.length - 1;
    if (y <= c[0]) return (y - c[0]) / U; if (y >= c[n]) return n + (y - c[n]) / U; let i = 0; while (y >= c[i + 1]) i++; return i + (y - c[i]) / (c[i + 1] - c[i]);
  }

  function draw() {
    if (!ready || calm) return;
    let lamp = 0, dark = 0, red = 0, flakes = 0, pass, kind = 0, cloth = 0;
    for (const r of roads) {
      const x = place(r), on = x > -1.02 - S / U && x < r.end + 1.02;
      if (x > -2.6 && x < r.end + 2) load(r); else if (x < -5 || x > r.end + 4) drop(r);
      if (!on && !r.on) continue; r.on = on;
      const at = clamp(x, -1, r.end + 1), pos = r.across ? ease(at) : at;
      if (!r.across) r.pages.forEach((p, i) => { const d = (r.rest[i] - y) / S, o = (1 - smooth(0.12, 0.6, d)) * (1 - smooth(0.55, 0.85, -d)); for (const e of [p.h, p.say]) if (e) move(e, undefined, o); });
      else r.pages.forEach((p, i) => {
        const d = i - pos, off = Math.abs(d); p.el.classList.toggle('away', off > 0.45); if (off > 1.05 && p.gone) return; p.gone = off > 1.05;
        const [vx, vy] = d > 0 ? p.from : r.pages[i + 1]?.from ?? [1, 0], calm = !vx && !vy, rest = p.extra ? -p.extra * smooth(-0.3, 0.3, at - i) : 0;
        const go = (el, k, tilt, a, b) => el && move(el, `${tilt && vx ? 'perspective(900px) ' : ''}translate3d(${(d * vx * W * k).toFixed(1)}px,${(d * vy * S * k + rest).toFixed(1)}px,0)${tilt && vx ? ` rotateY(${clamp(d * vx * tilt, -60, 60).toFixed(2)}deg)` : ''}`, 1 - (calm ? smooth(0.26, 0.47, off) : smooth(a, b, off)));
        go(p.year, 1.7, -46, 0.62, 0.95); go(p.phrase, p.year ? 1.28 : 1.45, p.year ? 0 : -30, 0.5, 0.85); go(p.say, 1.02, 0, 0.24, 0.62);
      });
      if (!r.film || !r.set) continue;
      // the picture only ever goes one way: it does not answer to every page, it passes slowly behind all of them
      const F = r.film, set = r.set, n = r.pages.length, k = clamp(Math.floor(at), 0, n - 1), read = smooth(-0.9, -0.1, x) * (1 - smooth(n - 1 + 0.1, n - 1 + 0.9, x));
      const cover = mix(r.pages[k].cover, r.pages[Math.min(k + 1, n - 1)].cover, smooth(0, 1, clamp(at - k))), full = smooth(0.55, 1, cover);
      const life = smooth(-0.95, -0.3, x) * (1 - smooth(r.end + 0.2, r.end + 0.75, x)), through = clamp((at + 1) / (r.end + 2));
      lamp = Math.max(lamp, life); dark = Math.max(dark, life * read * mix(0.8, 1, full)); red = Math.max(red, (F.glow ?? 0) * life);
      if (F.near) flakes = life * mix(1, 0.4, read); if (F.near && life > 0) near.at = at;
      let dx = ((F.aside ?? 0) * F.wide - (F.pan ?? 0) * (through - 0.5)) * W, dy = H * 0.34, size = mix(0.94, 1.14, through), spin = (F.turn ?? 0) * (through - 0.5), light = life * mix(1, r.across ? mix(0.85, 0.5, full) : mix(0.64, 0.42, full), read);
      if (F.hall) {
        const back = r.id === 'invitation', wood = back ? 1 - smooth(1.3, 2, at) + smooth(3.2, 4, at) : smooth(3.2, 4, at), w = Math.max(W, 1.5 * H), tree = 0.6 * w - W / 2, grow = back ? smooth(2.8, 4.4, at) : smooth(1.8, 4.6, at);
        put(set.room, set.room.ready ? 1 : 0); put(set.forest, set.forest.ready ? clamp(wood) : 0);
        move(set.el, `translate3d(${(-mix(back ? w - W : 0, tree, smooth(-0.8, n - 1, at))).toFixed(1)}px,${(back ? grow * H * 0.16 : 0).toFixed(1)}px,0) scale(${mix(1, 1.3, grow).toFixed(4)})`, light * 0.95);
        if (!back) cloth = x > -1.2 && x < 0.6 ? 1 - smooth(-0.55, 0.3, x) : 0; if (!back) { drape.at = -110 * smooth(-0.5, 0.25, x); } continue;
      }
      let t = through;
      if (r.id === 'story') { const free = clamp((x - (n - 1) - 0.4) / (F.tail - 0.5)); t = free; dy = H * mix(0.34, 0.46, smooth(0, 0.35, free)); size = mix(0.86, 1.02, smooth(-1, 1.4, at)) * mix(1, 1.12, free) * mix(1, 2.3, smooth(0.5, 1, free)); spin = mix(-9, 0, smooth(-1, 2, at)); }
      if (F.end) t = through / F.end; if (r.id === 'versions') t = clamp((pos - 1) / 9.5);
      if (r.id === 'memory') { const last = smooth(1.3, 1.8, at); light *= 1 - last; for (const [m, k, up, o] of [[set.cross, 0.1, 0.3, 0.85], [set.branches, 0.5, 0.37, 0.9]]) if (m) move(m, `translate3d(${(-(at - 2) * W * k).toFixed(1)}px,${(H * up).toFixed(1)}px,0) scale(${(1 + 0.05 * (at - 1.5) * (1 + 3 * k)).toFixed(4)})`, last * life * o); }
      if (set.candles) { const c = smooth(1.35, 1.8, at) * (1 - smooth(2.2, 2.65, at)); light *= 1 - 0.92 * c; move(set.candles, `translate3d(0,${(H * (0.07 - (at - 2) * 0.06)).toFixed(1)}px,0) scale(${mix(0.92, clamp(H * 0.42 / (W * 1.0), 0.5, 1), 1).toFixed(3)})`, c * life); }
      show(r, t); move(set.el, `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) rotate(${spin.toFixed(2)}deg) scale(${size.toFixed(4)})`, light);
      if (r.crystal && Math.abs(x - r.end - 0.6) < 0.45) { pass = (x - r.end - 0.6) / 0.45; kind = roads.indexOf(r) % 3; }
    }
    for (const { el, depth } of sky) move(el, `translate3d(${(-((y / U * W * depth * 1.6) % T)).toFixed(1)}px,${(-((y * depth * 0.25) % V)).toFixed(1)}px,0)`);
    move(glow, `scale(${(1 + 0.2 * red).toFixed(3)})`, red * (1 - 0.4 * dark)); move(scrim, undefined, dark); move(drape, `translate3d(0,${(drape.at ?? 0).toFixed(2)}%,0)`, cloth > 0 ? smooth(0, 0.02, cloth) * smooth(-1.2, -0.75, stageX()) : 0);
    move(near, undefined, flakes); if (flakes) [...near.children].forEach((c, i) => { const k = (((near.at ?? 0) * (0.8 + i * 0.12) + 0.5 + i * 0.37) % 1 + 1) % 1; c.style.transform = `translate3d(${(W * (1.25 - 1.9 * k)).toFixed(1)}px,0,0) rotate(${(k * 60 + i * 40).toFixed(1)}deg)`; });
    // from one chapter to the next the eye goes through a crystal; nothing is written there
    if (pass !== undefined && ways.length) ways.forEach((c, i) => { const v = i === kind ? '' : 'none'; if (c.style.display !== v) c.style.display = v; });
    move(gate, pass === undefined ? undefined : `rotate(${(pass * 34).toFixed(1)}deg) scale(${(0.16 * 34 ** ((pass + 1) / 2)).toFixed(3)})`, pass === undefined ? 0 : 0.8 * smooth(-1, -0.55, pass) * (1 - smooth(0.1, 0.85, pass)));
  }
  const hall = roads.find((r) => r.id === 'stage'), stageX = () => place(hall);
  // the picture follows the thumb with a little weight, and rests when the page rests
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; const gap = scrollY - y;
    y = Math.abs(gap) < 0.4 || Math.abs(gap) > H * 2 ? scrollY : y + gap * (1 - Math.exp(-dt * 10)); draw();
    turn = y === scrollY ? 0 : requestAnimationFrame(frame);
  }
  addEventListener('scroll', () => { if (!calm && !turn) { last = performance.now(); turn = requestAnimationFrame(frame); } }, { passive: true });
  // the address bar comes and goes: only a new width, or a page of another length, is a reason to measure again
  const main = document.querySelector('main'); let wide = innerWidth, long = 0; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; for (const r of roads) drop(r); if (!calm) measure(); } });
  if (window.ResizeObserver) new ResizeObserver(() => { const h = main.offsetHeight; if (h !== long) { long = h; if (!calm) measure(); } }).observe(main);
  document.fonts?.ready.then(() => { if (!calm) measure(); });
  // the keyboard and a screen reader bring the page they are on
  main.addEventListener('focusin', (e) => { const b = e.target.closest('.page.away'), r = b && roads.find((q) => q.el.contains(b)); if (r) scrollTo(0, r.top + (r.pages.findIndex((p) => p.el === b) + r.lead) * U); });
  // a knock on the shell
  const story = roads.find((r) => r.id === 'story'); addEventListener('click', (e) => { if (calm) return; const x = place(story); if (x > -0.5 && x < story.end && story.set && !e.target.closest('a, button, dialog')) story.set.rock.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(3.4deg)' }, { transform: 'rotate(-1.6deg)' }, { transform: 'rotate(0)' }], { duration: 900, easing: 'ease-out' }); });
  if (!chapter && scrollY < innerHeight) source(framePath('nut', 0)).catch(() => { /* the prologue is read without a picture */ });
  mode(false);
  return mode;
}

// The globe of a phone: a small picture inside the page, drawn only while it is on screen.
export function ball(el, globe, calm) {
  const canvas = el.appendChild(document.createElement('canvas')), gl = canvas.getContext('webgl2', { alpha: true, antialias: false }), root = document.documentElement;
  const prompt = document.querySelector('#country > p');
  const none = () => { canvas.remove(); root.classList.add('noball'); prompt?.remove(); return null; };
  if (!gl) return none();
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2[3](vec2(-1), vec2(3, -1), vec2(-1, 3))[gl_VertexID], 0., 1.); }'], [gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; uniform sampler2D map; uniform vec2 size, turn, sheet; uniform vec3 mark; uniform float unit, top, r; out vec4 o;
const float M = .8660254, PI = 3.14159265;
void main() {
  vec2 p = (gl_FragCoord.xy - size * .5) / size.y / r; float d = length(p), halo = exp(-max(0., d - 1.) * 14.) * .32;
  if (d > 1.) { o = vec4(vec3(.42, .54, .82) * halo, halo) * smoothstep(1.16, 1.02, d); return; }
  float z = sqrt(1. - d * d), c = cos(turn.y), s = sin(turn.y); vec3 v = vec3(p.x, p.y * c + z * s, z * c - p.y * s);
  float lat = asin(clamp(v.y, -1., 1.)), lon = atan(v.x, v.z) + turn.x, t = asin(M * sin(lat)), t2 = t * t, t6 = t2 * t2 * t2;
  float slope = 1.340264 - .243318 * t2 + t6 * (.006251 + .034164 * t2), rise = t * (1.340264 - .081106 * t2 + t6 * (.000893 + .003796 * t2));
  float l = mod(lon - .19198622 + 3. * PI, 2. * PI) - PI; vec2 at = vec2(sheet.x * .5 + l * cos(t) / (M * slope) * unit, (top - rise) * unit) / sheet;
  vec4 m = textureLod(map, at, 0.); float grain = fract(sin(dot(floor(at * sheet), vec2(12.9898, 78.233))) * 43758.5453), lit = .35 + .65 * clamp(dot(vec3(p, z), normalize(vec3(-.5, .6, .7))), 0., 1.);
  vec3 col = mix(vec3(.035, .05, .11), vec3(.62, .68, .82) * (.72 + .4 * grain), m.r) * lit + vec3(.3, .42, .7) * pow(1. - z, 3.) * .6;
  col += vec3(1., .72, .38) * m.g * 1.5 + vec3(1., .95, .8) * pow(m.g, 3.); vec3 q = vec3(sin(lon) * cos(lat), v.y, cos(lon) * cos(lat)); float near = distance(q, mark);
  col += vec3(1., .5, .4) * smoothstep(.012, .0, abs(near - .1)) * step(.5, length(mark)); o = vec4(col, 1.) * smoothstep(1., .985, d) + vec4(vec3(.42, .54, .82) * .32, .32) * smoothstep(.985, 1., d);
}`]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return none();
  gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray()); const u = (n) => gl.getUniformLocation(prog, n), look = { ball: [0, 0, 0.44] };
  let got = false, seen = false, going = 0, before = 0, lost = false;
  const draw = () => {
    if (!got || gl.isContextLost()) return; const k = Math.min(2, devicePixelRatio || 1), n = Math.round(canvas.clientWidth * k); if (!n) return; if (canvas.width !== n) canvas.width = canvas.height = n;
    gl.viewport(0, 0, n, n); gl.uniform2f(u('size'), n, n); gl.uniform2f(u('turn'), ...globe.turn); gl.uniform3f(u('mark'), ...(globe.mark ?? [0, 0, 0])); gl.uniform1f(u('r'), look.ball[2]); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const run = (now) => {
    going = 0; if (!seen || document.hidden) return; const dt = Math.min(0.05, (now - before) / 1000 || 0); before = now;
    if (globe.want) globe.turn = globe.turn.map((v, i) => v + (globe.want[i] - v) * (calm() ? 1 : 1 - Math.exp(-dt * 4.5))); else if (!calm()) globe.turn[0] -= 0.066 * dt * globe.spin;
    draw(); if (!calm()) going = requestAnimationFrame(run);
  };
  const wake = () => { if (!lost && !going) { before = performance.now(); going = requestAnimationFrame(run); } };
  const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); });
  watch.observe(canvas); document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); lost = true; cancelAnimationFrame(going); watch.disconnect(); document.removeEventListener('visibilitychange', wake);
    look.ball = null; none(); // the country list stays open to the reader
  }, { once: true });
  return { canvas, look, paint: wake, wrap(sheet, unit, top) {
    if (lost || gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
    gl.uniform2f(u('sheet'), sheet.width, sheet.height); gl.uniform1f(u('unit'), unit); gl.uniform1f(u('top'), top); got = true; wake();
  } };
}

export function pocket(door, open) {
  const b = make('button', '', say('Explore by\u00a0topic')); b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog');
  b.addEventListener('click', () => { b.focus({ preventScroll: true }); open(); }); door.querySelector('.new').before(make('p', 'pocket', b));
}
