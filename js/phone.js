import { clamp, frameSeconds, mix, smooth } from './math.js';
// The stage of a phone. The same scenes as on a wide screen, told with lighter means: the page moves under the thumb by itself,
// and behind it stands one fixed box with stars at three depths and the thing the chapter is about.
// Every frame only moves and fades layers that are already painted. Places are measured once, never while the page is moving.
import { power } from './power.js';
import { covered, resumeOnReturn } from './entry-state.js';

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
// Reading canvas pixels after img.decode() can still force a second, synchronous
// decode. Start with a bitmap and release the full-size source once drawn.
async function artwork(name, decode = window.createImageBitmap) {
  const src = `media/breath/${name}.webp`;
  if (window.createImageBitmap) {
    const response = await fetch(src, { priority: 'low' });
    if (!response.ok) throw new Error(`Missing artwork: ${name}`);
    return decode(await response.blob());
  }
  const img = new Image(); img.src = src; await img.decode(); return img;
}
const nextFrame = () => new Promise(requestAnimationFrame);

// one crystal from the plate of six, cut out of its black ground
function crystal(img, col, size) {
  const c = make('canvas', 'crystal'), g = c.getContext('2d', { willReadFrequently: true }), w = img.width / 3, h = img.height / 2; c.width = c.height = size;
  g.drawImage(img, col * w, 0, w, h, 0, 0, size, size); const d = g.getImageData(0, 0, size, size);
  for (let i = 0; i < d.data.length; i += 4) {
    const value = d.data[i] - 22;
    if (value <= 0) { d.data[i + 3] = 0; continue; }
    const x = (i / 4) % size / size - 0.5, y = Math.floor(i / 4 / size) / size - 0.5;
    d.data[i + 3] = value * 1.1 * (1 - smooth(0.42, 0.5, Math.sqrt(x * x + y * y)));
    d.data[i] = 236; d.data[i + 1] = 240; d.data[i + 2] = 255;
  }
  g.putImageData(d, 0, 0); return c;
}
// a picture drawn in light on black becomes a sheet that can stand in front of another one
async function sheet(img, w, tint, current) {
  if (!current()) { img.close?.(); return; }
  const h = Math.round(w * img.height / img.width), c = make('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  c.width = w; c.height = h;
  try { g.drawImage(img, 0, 0, w, h); } finally { img.close?.(); }
  // There are only 256 possible light levels. Copy each resulting RGBA pixel in one go.
  const palette = new Uint8ClampedArray(256 * 4);
  for (let v = 0; v < 256; v++) {
    for (let k = 0; k < 3; k++) palette[4 * v + k] = tint[k] * (0.45 + 0.55 * v / 255);
    palette[4 * v + 3] = v * 1.5;
  }
  // Process a strip per frame while this chapter is still approaching.
  const colours = new Uint32Array(palette.buffer), rows = 128;
  for (let y = 0; y < h; y += rows) {
    await nextFrame();
    if (!current()) return;
    const d = g.getImageData(0, y, w, Math.min(rows, h - y)), pixels = new Uint32Array(d.data.buffer);
    for (let i = 0; i < pixels.length; i++) pixels[i] = colours[d.data[4 * i]];
    g.putImageData(d, 0, y);
  }
  return c;
}
// These two 3072 × 1536 pictures share a worker for the duration of one visit.
// WebKit can stall decoding a Blob in a worker. Decode it here and transfer
// the bitmap for resizing, which can block the caller even with a promise.
async function memorySheets(current, add) {
  let worker;
  const options = { resizeWidth: 1536, resizeHeight: 768, resizeQuality: 'medium' };
  async function resize(blob) {
    const source = await createImageBitmap(blob);
    if (!current()) return source;
    try {
      worker ??= new Worker(new URL('./phone-worker.js', import.meta.url));
      const bitmap = await new Promise((resolve) => {
        worker.onmessage = ({ data }) => resolve(data);
        worker.onerror = (e) => { e.preventDefault(); resolve(null); };
        worker.onmessageerror = () => resolve(null);
        worker.postMessage({ source, options }, [source]);
      });
      if (bitmap) return bitmap;
    } catch { /* Workers can be disabled. */ }
    worker?.terminate(); worker = null;
    // If transfer failed we still own the original bitmap.
    if (source.width) return source;
    return createImageBitmap(blob, options);
  }
  try {
    for (const [name, width, tint] of [['cross', 1100, [176, 190, 226]], ['branches', 1500, [120, 140, 190]]]) {
      const img = await artwork(name, resize);
      const node = await sheet(img, width, tint, current);
      if (!node || !current()) return;
      add(name, node);
    }
  } finally { worker?.terminate(); }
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

// One still per chapter for the calm version and for browsers without the film.
export const stageRoom = 'media/stage/room.webp?v=881defb6';
const framePath = (film, n) => `media/${film}/${String(n).padStart(3, '0')}.webp`;
export function plates(acts) {
  const images = [];
  for (const act of acts) {
    const { film, base, count } = act.dataset, hold = act.querySelector('.hold');
    const src = +count ? framePath(film, +base + Math.floor(+count / 2))
      : film === 'stage' ? (act.id === 'invitation' ? 'media/stage/forest.webp' : stageRoom)
      : film === 'change' ? framePath('bow', 19) : null;
    if (!src || !hold) continue;
    const plate = new Image(); plate.className = 'plate'; plate.alt = ''; plate.decoding = 'async'; plate.loading = 'lazy';
    plate.addEventListener('error', () => plate.remove());
    plate.src = src; hold.prepend(plate); images.push(plate);
  }
  return () => { for (const image of images) image.remove(); };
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
  for (const l of document.querySelectorAll('.set h2 > .l:first-child')) if (/^\d/.test(l.textContent)) l.classList.add('year');
  let change = null, removePlates = null;
  const select = (calm, first = false) => {
    const here = first ? chapter : [...document.querySelectorAll('main > :is(.act, .earth, .atlas, .opening)')].findLast((a) => {
      const top = Math.max(0, parseFloat(getComputedStyle(a).scrollMarginTop) || 0);
      return a.getBoundingClientRect().top <= top + 1;
    });
    if (calm) removePlates ??= plates(acts);
    else { removePlates?.(); removePlates = null; }
    if (!calm && !change) change = stage(root, acts, here);
    else { change?.(calm, here); if (calm) here?.scrollIntoView(); }
  };
  select(still, true);
  return select;
}

const UNIT = 1.15; // the way from one page to the next, in heights of the screen
function stage(root, acts, chapter) {
  const box = make('div'); box.id = 'scene'; box.ariaHidden = 'true'; root.classList.add('staged');
  const flakes = document.body.appendChild(make('div', '', make('i'), make('i'))); flakes.id = 'flakes'; flakes.ariaHidden = 'true';
  const T = 420, V = 560, sky = [[11, 70, 0.7, 0.8, 0.05], [23, 26, 1.15, 1, 0.13], [37, 8, 2, 0.95, 0.3]].map(([seed, n, size, light, depth]) => { const el = make('div', 'sky'); el.style.backgroundSize = `${T}px ${V}px`; return { el, depth, seed, n, size, light }; });
  const glow = make('div', 'glow'), films = make('div', 'films'), scrim = make('div', 'scrim'), near = make('div', 'near'), gate = make('div', 'way');
  box.append(sky[0].el, sky[1].el, glow, films, scrim, near, sky[2].el, gate); document.body.prepend(box);
  root.style.setProperty('--snow-cold', snow('214,219,240', 5)); root.style.setProperty('--snow-warm', snow('240,214,192', 9));
  const ways = [];
  // Give the opening picture a head start. The first crystal appears between chapters.
  let preparingSnow = false;
  function prepareSnow() {
    if (preparingSnow) return;
    preparingSnow = true;
    artwork('snow').then(async (snowflakes) => {
      const all = [];
      try {
        for (let i = 0; i < 3; i++) {
          await nextFrame();
          all.push(crystal(snowflakes, i, 420));
        }
      } finally { snowflakes.close?.(); }
      ways.push(...all); gate.append(...all);
      [[0, 0.16, 0.34], [1, 0.62, 0.5], [2, 0.36, 0.22]].forEach(([i, top, size]) => { const c = make('canvas'); c.width = c.height = 200; c.getContext('2d').drawImage(all[i], 0, 0, 200, 200); c.style.cssText = `top:${top * 100}%;width:${size * 100}vw;height:${size * 100}vw`; near.append(c); }); wake();
    }).catch(() => { /* the way is dark without them */ });
  }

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
  let focused = null;
  const mode = (still, target) => {
    calm = still; root.classList.toggle('staged', !still); box.hidden = flakes.hidden = still;
    for (const r of roads) for (const [k, v] of r.rules) {
      if (still) r.el.style.removeProperty(k);
      else r.el.style.setProperty(k, `${v}${CSS.supports(k, '1svh') ? 'svh' : 'vh'}`, 'important');
    }
    if (still) {
      cancelAnimationFrame(turn); turn = 0;
      focused = null;
      for (const r of roads) {
        drop(r);
        r.on = true;
        for (const p of r.pages) {
          p.el.classList.remove('away'); p.gone = false;
          for (const el of new Set([p.h, p.year, p.phrase, p.say])) if (el) {
            el.style.opacity = el.style.transform = '';
            delete el.lit; delete el.was;
          }
        }
      }
    } else { y = scrollY; measure(target); }
  };
  const picture = (src, onto) => {
    const img = new Image(), f = { img, ready: false, shown: 0 };
    img.alt = ''; img.decoding = 'async'; img.hidden = true; img.style.opacity = 0;
    // Let the browser cache the WebPs and release them under memory pressure.
    // Blob URLs previously held every frame visited for the life of the tab.
    onto.append(img); img.src = src;
    img.decode().then(() => { f.ready = true; }, () => { f.failed = true; })
      .then(() => { if (img.isConnected) wake(); });
    return f;
  };
  function load(r, x) {
    if (r.set || !r.film) return; const F = r.film, el = make('div', `film${F.hall ? ' hall' : ''}${F.bare ? ' bare' : ''}`), rock = make('div', 'rock'); el.append(rock); films.append(el); r.set = { el, rock, more: [] };
    if (F.hall) { r.set.room = picture(stageRoom, rock); r.set.forest = picture('media/stage/forest.webp', rock); return; }
    const w = F.wide * W, h = w * (F.tall ?? 0.625); el.style.cssText = `width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px`;
    r.set.frames = [];
    if (x < -1) show(r, 0, true);
    const own = r.set, current = () => r.set === own;
    const add = (name, node) => {
      node.className = `extra ${name}`; films.append(node); own.more.push(node); own[name] = node;
    };
    if (r.id === 'memory') memorySheets(current, (name, node) => { add(name, node); wake(); })
      .catch(() => { /* the words are enough */ });
    if (r.id === 'cities') add('candles', candles(W * 0.9));
  }
  function drop(r) { if (!r.set) return; for (const i of r.set.el.querySelectorAll('img')) i.removeAttribute('src'); r.set.el.remove(); for (const m of r.set.more) { m.width = m.height = 0; m.remove(); } r.set = null; }
  // Keep the decoded neighbours available without laying them out until the fade.
  function put(f, opacity) {
    if (opacity === f.shown || (opacity > 0 && opacity < 1 && Math.abs(opacity - f.shown) <= 0.004)) return;
    if (!opacity || !f.shown) f.img.hidden = opacity === 0;
    f.shown = opacity;
    f.img.style.opacity = opacity.toFixed(3);
  }
  // Request the nearest frame first. During a fast swipe the last decoded
  // picture stays up until a nearer one is available, even on a slow link.
  function show(r, t, preview = false) {
    const F = r.film, { frames, rock } = r.set, at = clamp(t) * (F.at.length - 1); let a = -1, b = -1;
    const near = Math.round(at), radius = preview ? 0 : power.light ? 1 : 2;
    // Let in-flight requests finish, even if the thumb outruns the network.
    // Cancelling and replacing them on each scroll can starve the whole chapter.
    const pending = (f) => f && !f.ready && !f.failed;
    let slots = 2 - frames.filter(pending).length;
    for (let d = 0; slots && d <= radius; d++) for (const k of d ? [near - d, near + d] : [near]) {
      if (!slots) break;
      if (frames[k] || F.at[k] === undefined) continue;
      frames[k] = picture(framePath(F.dir, F.at[k]), rock);
      frames[k].img.style.zIndex = k;
      slots--;
    }
    frames.forEach((f, k) => {
      if (!f?.ready) return;
      if (k <= at) a = k; else if (b < 0) b = k;
    });
    if (a < 0) { a = b; b = -1; } const part = b < 0 ? 0 : (at - a) / (b - a);
    frames.forEach((f, k) => {
      if (!f || pending(f)) return;
      if (k !== a && k !== b && Math.abs(k - near) > radius) {
        f.img.removeAttribute('src'); f.img.remove(); frames[k] = null;
      } else put(f, k === a ? (F.bare ? 1 - smooth(0.5, 1, part) : 1) : k === b ? (F.bare ? smooth(0, 0.5, part) : part) : 0);
    });
  }

  function measure(target) {
    W = document.documentElement.clientWidth; H = box.clientHeight; S = hall.hold.clientHeight; U = S * UNIT;
    // on a low screen the title gives way before the text does; what is still too long is read by scrolling on
    let left = roads.flatMap((r) => r.pages); const steps = [1, 0.9, 0.8, 0.7, 0.6];
    for (const p of left) p.el.classList.remove('long');
    for (const s of steps) {
      for (const p of left) p.el.style.setProperty('--fit', s);
      const got = left.map((p) => { const css = getComputedStyle(p.el); p.need = parseFloat(css.paddingTop) + parseFloat(css.paddingBottom) + [p.h, p.say].filter(Boolean).reduce((v, e) => v + e.offsetHeight, 0) + (p.h && p.say ? parseFloat(css.rowGap) || 0 : 0); return (p.el.closest('.plain') || p.need <= S + 1) && (!p.h || Math.max(p.phrase.scrollWidth, p.year?.offsetWidth ?? 0) <= p.h.clientWidth + 1); });
      left = left.filter((_, i) => !got[i]); if (!left.length) break;
    }
    for (const r of roads) for (const p of r.pages) { p.extra = Math.max(0, p.need - S); p.cover = p.need / S; p.lift = 0; }
    for (const r of roads) for (const p of r.pages) p.el.classList.toggle('long', r.across && p.extra > 0);
    for (const r of roads) { let v = 0; for (let e = r.el; e; e = e.offsetParent) v += e.offsetTop; r.top = v; if (!r.across) r.rest = r.pages.map((p) => v + p.el.offsetTop + (r.id ? p.el.offsetHeight - S : (p.el.offsetHeight - S) / 2)); }
    // Restore the chapter before drawing, so the previous layout's scroll
    // offset never starts a download for an unrelated part of the story.
    if (target) { target.scrollIntoView(); y = scrollY; }
    ready = true;
    // Fonts and the globe fallback can change the height above a focused link.
    if (!target && focused && focused === document.activeElement) reveal(focused);
    else draw();
  }
  // Fade the words without removing them from the accessibility tree or Tab
  // order. Inactive pages ignore taps and release their 3D transforms.
  const move = (el, t, o, text = false) => {
    if (o !== undefined) {
      const faded = o < 0.004, v = faded ? '0' : o.toFixed(3);
      if (el.lit !== v) {
        el.lit = v; el.style.opacity = v;
        if (!text) el.style.visibility = faded ? 'hidden' : '';
      }
      if (faded) {
        if (!text) return;
        t = '';
      }
    }
    if (t !== undefined && el.was !== t) { el.was = t; el.style.transform = t; }
  };
  // a page slows down while it is read and never stops dead
  const ease = (x) => x - 0.85 * Math.sin(2 * Math.PI * x) / (2 * Math.PI);
  // which page of the chapter is being read, as an even number
  function place(r) {
    if (r.across) return (y - r.top) / U - r.lead; const c = r.rest, n = c.length - 1;
    if (y <= c[0]) return (y - c[0]) / U; if (y >= c[n]) return n + (y - c[n]) / U; let i = 0; while (y >= c[i + 1]) i++; return i + (y - c[i]) / (c[i + 1] - c[i]);
  }

  function draw() {
    if (!ready || calm) return;
    let lamp = 0, dark = 0, red = 0, flakes = 0, pass, kind = 0;
    for (const r of roads) {
      // The first upright page may already be in view several screens
      // before its resting position when the reader enlarges the text.
      const x = place(r), on = (x > -1.02 - S / U || (!r.across && y + S > r.top)) && x < r.end + 1.02;
      if (x > -2.6 && x < r.end + 2) load(r, x); else if (x < -5 || x > r.end + 4) drop(r);
      if (on && (r.film?.near || (r.crystal && x > r.end - 2))) prepareSnow();
      if (!on && !r.on) continue; r.on = on;
      const at = clamp(x, -1, r.end + 1), pos = r.across ? ease(at) : at;
      if (!r.across) r.pages.forEach((p, i) => {
        // A tall page stays readable from its first screen to its last.
        const d = (r.rest[i] - y) / S, o = (1 - smooth(0.12, 0.6, d - p.extra / S)) * (1 - smooth(0.55, 0.85, -d));
        p.el.classList.toggle('away', o < 0.004);
        for (const e of [p.h, p.say]) if (e) move(e, undefined, o, true);
      });
      else r.pages.forEach((p, i) => {
        const d = i - pos, off = Math.abs(d); p.el.classList.toggle('away', off > 0.45); if (off > 1.05 && p.gone) return; p.gone = off > 1.05;
        const [vx, vy] = d > 0 ? p.from : r.pages[i + 1]?.from ?? [1, 0], calm = !vx && !vy;
        // Blend any keyboard adjustment back into the ordinary scroll path
        // at both ends of a tall page, so resuming by touch never jumps.
        const slide = p.extra ? smooth(-0.3, 0.3, at - i) : 0;
        if (p.lift && (slide === 0 || slide === 1)) p.lift = 0;
        const rest = -p.extra * slide - p.lift * (1 - Math.abs(2 * slide - 1));
        const go = (el, k, tilt, a, b) => el && move(el, `${tilt && vx ? 'perspective(900px) ' : ''}translate3d(${(d * vx * W * k).toFixed(1)}px,${(d * vy * S * k + rest).toFixed(1)}px,0)${tilt && vx ? ` rotateY(${clamp(d * vx * tilt, -60, 60).toFixed(2)}deg)` : ''}`, 1 - (calm ? smooth(0.26, 0.47, off) : smooth(a, b, off)), true);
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
        continue;
      }
      let t = through;
      if (r.id === 'story') { const free = clamp((x - (n - 1) - 0.4) / (F.tail - 0.5)); t = free; dy = H * mix(0.34, 0.46, smooth(0, 0.35, free)); size = mix(0.86, 1.02, smooth(-1, 1.4, at)) * mix(1, 1.12, free) * mix(1, 2.3, smooth(0.5, 1, free)); spin = mix(-9, 0, smooth(-1, 2, at)); }
      if (F.end) t = through / F.end; if (r.id === 'versions') t = clamp((pos - 1) / 9.5);
      if (r.id === 'memory') { const last = smooth(1.3, 1.8, at); light *= 1 - last; for (const [m, k, up, o] of [[set.cross, 0.1, 0.3, 0.85], [set.branches, 0.5, 0.37, 0.9]]) if (m) move(m, `translate3d(${(-(at - 2) * W * k).toFixed(1)}px,${(H * up).toFixed(1)}px,0) scale(${(1 + 0.05 * (at - 1.5) * (1 + 3 * k)).toFixed(4)})`, last * life * o); }
      if (set.candles) { const c = smooth(1.35, 1.8, at) * (1 - smooth(2.2, 2.65, at)); light *= 1 - 0.92 * c; move(set.candles, `translate3d(0,${(H * (0.07 - (at - 2) * 0.06)).toFixed(1)}px,0) scale(${mix(0.92, clamp(H * 0.42 / (W * 1.0), 0.5, 1), 1).toFixed(3)})`, c * life); }
      if (on && x < r.end + 0.8) show(r, t);
      move(set.el, `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) rotate(${spin.toFixed(2)}deg) scale(${size.toFixed(4)})`, light);
      if (r.crystal && Math.abs(x - r.end - 0.6) < 0.45) { pass = (x - r.end - 0.6) / 0.45; kind = roads.indexOf(r) % 3; }
    }
    for (const { el, depth } of sky) move(el, `translate3d(${(-((y / U * W * depth * 1.6) % T)).toFixed(1)}px,${(-((y * depth * 0.25) % V)).toFixed(1)}px,0)`);
    move(glow, `scale(${(1 + 0.2 * red).toFixed(3)})`, red * (1 - 0.4 * dark)); move(scrim, undefined, dark);
    move(near, undefined, flakes); if (flakes) [...near.children].forEach((c, i) => { const k = (((near.at ?? 0) * (0.8 + i * 0.12) + 0.5 + i * 0.37) % 1 + 1) % 1; c.style.transform = `translate3d(${(W * (1.25 - 1.9 * k)).toFixed(1)}px,0,0) rotate(${(k * 60 + i * 40).toFixed(1)}deg)`; });
    // from one chapter to the next the eye goes through a crystal; nothing is written there
    if (pass !== undefined && ways.length) ways.forEach((c, i) => { const v = i === kind ? '' : 'none'; if (c.style.display !== v) c.style.display = v; });
    move(gate, pass === undefined ? undefined : `rotate(${(pass * 34).toFixed(1)}deg) scale(${(0.16 * 34 ** ((pass + 1) / 2)).toFixed(3)})`, pass === undefined ? 0 : 0.8 * smooth(-1, -0.55, pass) * (1 - smooth(0.1, 0.85, pass)));
  }
  const hall = roads.find((r) => r.id === 'stage');
  // the picture follows the thumb with a little weight, and rests when the page rests
  function frame(now) {
    const dt = frameSeconds(now, last); last = now;
    const target = scrollY, gap = target - y;
    if (gap) focused = null;
    y = Math.abs(gap) < 0.4 || Math.abs(gap) > H * 2 ? target : y + gap * (1 - Math.exp(-dt * 10));
    draw();
    turn = y === target ? 0 : requestAnimationFrame(frame);
  }
  function wake(scrolling = false) {
    if (calm || (turn && !scrolling)) return;
    // Queue writes after the chapter tracker has read the current geometry.
    // The scroll event can arrive later than this frame's timestamp.
    if (turn) cancelAnimationFrame(turn); else last = 0;
    turn = requestAnimationFrame(frame);
  }
  addEventListener('scroll', () => wake(true), { passive: true });
  // the address bar comes and goes: only a new width, or a page of another length, is a reason to measure again
  const main = document.querySelector('main'); let wide = innerWidth, long = 0; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; for (const r of roads) drop(r); if (!calm) measure(); } });
  if (window.ResizeObserver) new ResizeObserver(() => { const h = main.offsetHeight; if (h !== long) { long = h; if (!calm) measure(); } }).observe(main);
  document.fonts?.ready.then(() => { if (!calm) measure(); });
  // The browser chooses the next stop in either direction. Show its page
  // immediately, without easing through intervening chapters or moving taps.
  function reveal(target) {
    focused = target;
    if (target.id === 'where') {
      target.scrollIntoView({ block: 'center' });
      y = scrollY;
      draw();
      return;
    }
    const page = target.closest('.page');
    const r = roads.find((q) => q.el.contains(page)), i = r.pages.findIndex((p) => p.el === page), p = r.pages[i];
    const inset = document.getElementById('contents').getBoundingClientRect().bottom + 10;
    // A long upright page can scroll normally. Leave space for the fixed header.
    const top = r.across ? r.top + (i + r.lead) * U : Math.min(r.rest[i], scrollY + target.getBoundingClientRect().top - inset);
    scrollTo(0, top);
    y = scrollY;
    p.lift = 0;
    draw();
    // A sideways page is clipped by its sticky frame. Bring the focused line
    // inside that frame even when the passage is taller than a short screen.
    if (r.across && p.extra) {
      const rect = target.getBoundingClientRect();
      p.lift = Math.max(0, rect.bottom - S + 12) + Math.min(0, rect.top - inset);
      if (p.lift) draw();
    }
  }
  main.addEventListener('focusin', ({ target }) => {
    if (calm || !ready) return;
    if (target.closest('.page.away') || (target.matches(':focus-visible') && target.closest('.page, #where'))) reveal(target);
  });
  // a knock on the shell
  const story = roads.find((r) => r.id === 'story'); addEventListener('click', (e) => { if (calm) return; const x = place(story); if (x > -0.5 && x < story.end && story.set && !e.target.closest('a, button, dialog')) story.set.rock.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(3.4deg)' }, { transform: 'rotate(-1.6deg)' }, { transform: 'rotate(0)' }], { duration: 900, easing: 'ease-out' }); });
  mode(false, chapter);
  long = main.offsetHeight;
  // Let the words and first frame through before encoding the three sky tiles.
  function paintSky(i) {
    const { el, seed, n, size, light } = sky[i];
    el.style.backgroundImage = stars(T, V, seed, n, size, light);
    if (i + 1 < sky.length) setTimeout(paintSky, 0, i + 1);
  }
  setTimeout(paintSky, 0, 0);
  return mode;
}

// The globe of a phone: a small picture inside the page, drawn only while it is on screen.
export function ball(el, globe, calm) {
  const canvas = el.appendChild(document.createElement('canvas')), root = document.documentElement;
  // Keep a country already selected through the programme if the globe fails.
  const prompt = document.querySelector('#country > p:last-child');
  const none = () => { canvas.remove(); root.classList.add('noball'); prompt?.parentElement?.replaceChildren(); return null; };
  let gl;
  try { gl = canvas.getContext('webgl2', { alpha: true, antialias: false }); } catch { return none(); }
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
  const texture = gl.createTexture();
  const draw = () => {
    if (!got || gl.isContextLost()) return; const k = Math.min(2, devicePixelRatio || 1), n = Math.round(canvas.clientWidth * k); if (!n) return; if (canvas.width !== n) canvas.width = canvas.height = n;
    gl.viewport(0, 0, n, n); gl.uniform2f(u('size'), n, n); gl.uniform2f(u('turn'), ...globe.turn); gl.uniform3f(u('mark'), ...(globe.mark ?? [0, 0, 0])); gl.uniform1f(u('r'), look.ball[2]); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const run = (now) => {
    going = 0; if (!seen || !got || covered()) return; const dt = frameSeconds(now, before); before = now;
    if (globe.want) globe.turn = globe.turn.map((v, i) => v + (globe.want[i] - v) * (calm() ? 1 : 1 - Math.exp(-dt * 4.5))); else if (!calm()) globe.turn[0] -= 0.066 * dt * globe.spin;
    draw(); if (!calm()) going = requestAnimationFrame(run);
  };
  const wake = () => { if (!lost && !going) { before = 0; going = requestAnimationFrame(run); } };
  const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); });
  watch.observe(canvas);
  const stop = resumeOnReturn(wake);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); lost = true; cancelAnimationFrame(going); watch.disconnect(); stop();
    look.ball = null; none(); // the country list stays open to the reader
  }, { once: true });
  return { canvas, look, paint: wake, wrap(sheet, unit, top) {
    if (lost || gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
    gl.uniform2f(u('sheet'), sheet.width, sheet.height); gl.uniform1f(u('unit'), unit); gl.uniform1f(u('top'), top); got = true; wake();
  } };
}
