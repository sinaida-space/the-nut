// A string of old glass lamps over the whole site. One lamp is one chapter; it stays lit once the chapter has been visited.
import { say } from './words.js';
import { quiet } from './power.js';
import { frameSeconds } from './math.js';
export const SCENES = [['story', '1816', 'The nut'], ['toy', '1816', 'Marie and the mice'], ['tale', '1816', 'The land in the wardrobe'], ['order', '1890', 'The order'], ['memory', '1891–1892', 'Sasha and Evgenia'], ['stage', '1892', 'First night'], ['waltz', '1892', 'Snow and flowers'], ['adagio', '1892', 'The scale that falls'], ['papers', '1892', 'The critics'], ['travel', '1908', 'The hidden tree'], ['school', '1921', 'A school of steps'], ['cities', '1954', 'New York'], ['change', 'today', 'Colours and questions'], ['versions', '1934 to 2022', 'Ten stagings'], ['atlas', 'today', 'The globe'], ['invitation', 'tonight', 'The end']];
// peach, garnet, pine, ice: the glass is coloured, the light inside is always warm
const GLASS = [[255, 186, 140], [255, 104, 98], [122, 214, 178], [150, 198, 255]], KEY = 'the-nut-lamps';
// inside some chapters the year moves on
const YEARS = { order: ['1890', '1891', '1892'], papers: ['1892', '1893', '1893'], travel: ['1908', '1920s', '1934', '1935'] };
export function garland(home = '') {
  const nav = Object.assign(document.createElement('nav'), { id: 'lamps', ariaLabel: say('Chapters by year') }), canvas = document.createElement('canvas'), pen = canvas.getContext('2d'); canvas.ariaHidden = 'true'; nav.append(canvas);
  // under the lamp of this chapter: the year, and the part of the menu this moment belongs to
  const mark = Object.assign(document.createElement('button'), { type: 'button', id: 'mark', hidden: true }), when = document.createElement('span'), part = document.createElement('b'); mark.append(when, ' ', part);
  if (!home) {
    mark.setAttribute('aria-haspopup', 'dialog');
    mark.setAttribute('aria-controls', 'd-contents');
    nav.append(mark);
  }
  let seen; try { seen = new Set(JSON.parse(sessionStorage.getItem(KEY)) ?? []); } catch { seen = new Set(); }
  const lamps = SCENES.map(([id, y, n], i) => { const year = say(y), name = say(n); const a = Object.assign(document.createElement('a'), { href: `${home}#${id}`, ariaLabel: `${year}, ${name}` }); nav.append(a); const l = { id, year, name, a, tone: GLASS[(i * 3 + (i >> 2)) % 4], x: 0, y: 0, swing: 0, push: 0, warm: seen.has(id) ? 1 : 0 }; for (const [on, off] of [['pointerenter', 'pointerleave'], ['focus', 'blur']]) { a.addEventListener(on, () => { over = l; l.push += 1.6; wake(); }); a.addEventListener(off, () => { over = null; wake(); }); } return l; });
  let W = 0, over = null, here = null, label = 0, said = '', spot = 0, last = 0, running = false, lastY = scrollY;
  const H = 104, small = () => W <= 760, sag = () => (small() ? 9 : 27);
  const size = () => {
    W = document.documentElement.clientWidth; const d = Math.min(2, devicePixelRatio || 1); canvas.width = W * d; canvas.height = H * d; pen.setTransform(d, 0, 0, d, 0, 0);
    const a = small() ? 0.03 : 0.2, b = small() ? 0.97 : 0.8;
    lamps.forEach((l, i) => { const t = (i + 0.5) / lamps.length, u = (t * 3) % 1; l.x = W * (a + (b - a) * t); l.y = 4 + 4 * sag() * u * (1 - u); l.a.style.left = `${l.x}px`; l.a.style.top = `${l.y + 8}px`; }); wake();
  };
  const wire = () => {
    const a = W * (small() ? 0.03 : 0.2), b = W * (small() ? 0.97 : 0.8), w = (b - a) / 3; pen.beginPath(); pen.moveTo(a - w * 0.16, -4);
    for (let k = 0; k < 3; k++) { pen.lineTo(a + k * w, 4); pen.quadraticCurveTo(a + (k + 0.5) * w, 4 + 2 * sag(), a + (k + 1) * w, 4); } pen.lineTo(b + w * 0.16, -4); pen.strokeStyle = 'rgba(214, 190, 176, 0.34)'; pen.lineWidth = 0.9; pen.stroke();
  };
  const draw = (now) => {
    pen.clearRect(0, 0, W, H); wire(); const r = small() ? 2.6 : 4.4;
    for (const l of lamps) {
      const [R, G, B] = l.tone, on = l.warm * (quiet.matches || l.warm > 0.98 ? 1 : 0.72 + 0.28 * Math.sin(now / 37 + l.x)), big = l === here || l === over ? 1.35 : 1;
      pen.save(); pen.translate(l.x, l.y); pen.rotate(l.swing);
      if (on > 0.01) { pen.globalCompositeOperation = 'lighter'; const g = pen.createRadialGradient(0, r * 2, 0, 0, r * 2, r * 6.4 * big); g.addColorStop(0, `rgba(${R}, ${G}, ${B}, ${0.62 * on})`); g.addColorStop(0.24, `rgba(${R}, ${G}, ${B}, ${0.2 * on})`); g.addColorStop(1, `rgba(${R}, ${G}, ${B}, 0)`); pen.fillStyle = g; pen.fillRect(-r * 9, -r * 7, r * 18, r * 18); pen.globalCompositeOperation = 'source-over'; }
      pen.fillStyle = '#33272a'; pen.fillRect(-r * 0.36, 0, r * 0.72, r * 0.8);
      pen.beginPath(); pen.moveTo(-r * 0.42, r * 0.8); pen.bezierCurveTo(-r * 1.25, r * 1.7, -r * 0.9, r * 2.9, 0, r * 3.5); pen.bezierCurveTo(r * 0.9, r * 2.9, r * 1.25, r * 1.7, r * 0.42, r * 0.8); pen.closePath();
      const f = pen.createRadialGradient(0, r * 2.1, 0, 0, r * 2, r * 1.7), k = 0.24 + 0.76 * on; f.addColorStop(0, on > 0.05 ? `rgba(255, 246, 230, ${0.98 * on + 0.1})` : `rgba(${R}, ${G}, ${B}, 0.22)`); f.addColorStop(1, `rgba(${R * k | 0}, ${G * k | 0}, ${B * k | 0}, 0.86)`); pen.fillStyle = f; pen.fill();
      pen.restore();
    }
    if (label > 0.01 && said && !(home && small())) { pen.font = `440 ${small() ? 19 : 23}px Stahlbaum, Georgia, serif`; pen.textAlign = 'center'; pen.shadowColor = 'rgba(6, 4, 10, 0.95)'; pen.shadowBlur = 8; pen.fillStyle = `rgba(255, 238, 224, ${label})`; pen.fillText(said, spot, (small() ? 39 : 58)); pen.shadowBlur = 0; }
  };
  const frame = (now) => {
    const dt = frameSeconds(now, last); last = now; let busy = 0;
    const gust = quiet.matches ? 0 : Math.max(-60, Math.min(60, scrollY - lastY)); lastY = scrollY;
    for (const l of lamps) {
      if (quiet.matches) l.push = l.swing = 0;
      else { l.push += (-l.swing * 46 - l.push * 2.1) * dt + gust * 0.0022 * (0.7 + 0.6 * Math.sin(l.x)); l.swing = Math.max(-0.7, Math.min(0.7, l.swing + l.push * dt)); busy += Math.abs(l.push) + Math.abs(l.swing); }
      if (seen.has(l.id) && l.warm < 1) { l.warm = quiet.matches ? 1 : Math.min(1, l.warm + dt / 1.1); busy += 1; }
    }
    mark.classList.toggle('under-hand', !!over && !small()); const show = over ?? here, text = show ? (over && !small() ? `${show.year}, ${show.name}` : '') : '', at = small() ? W / 2 : show ? show.x : spot;
    if (text !== said || Math.abs(at - spot) > 0.5) { label = quiet.matches ? 0 : Math.max(0, label - dt * 5); if (label <= 0) { said = text; spot = at; label = quiet.matches ? 1 : 0.02; } busy += 1; } else if (label < 1) { label = quiet.matches ? 1 : Math.min(1, label + dt * 2.4); busy += 1; }
    draw(now); if (!quiet.matches && busy > 0.02) requestAnimationFrame(frame); else running = false;
  };
  // the word waits until the hand slows down, so nothing flickers in a long scroll
  let word = '', due = '', timer = 0, past = scrollY;
  const lay = () => {
    if (home || !here || !word) return; when.textContent = here.year; part.textContent = word; mark.hidden = false; mark.classList.remove('bare');
    let x = here.x;
    // on a phone the word stands between the two buttons, and the year only when there is room for it
    if (small()) { const [a, b] = ['#contents', '#sound'].map((q) => document.querySelector(q)?.getBoundingClientRect()), l = a?.right ?? 0, r = b?.left ?? W; x = (l + r) / 2; mark.classList.toggle('bare', mark.offsetWidth + 16 > r - l); }
    mark.setAttribute('aria-description', document.getElementById('d-contents').ariaLabel);
    const w = mark.offsetWidth / 2; mark.style.left = `${Math.max(w + 8, Math.min(W - w - 8, x)).toFixed(1)}px`;
  };
  function wake() { if (running) return; running = true; last = 0; requestAnimationFrame(frame); }
  quiet.addEventListener('change', wake);
  let moved = -1e9; addEventListener('scroll', () => { const step = Math.abs(scrollY - past); past = scrollY; if (step > innerHeight * 0.06) moved = performance.now(); wake(); }, { passive: true }); addEventListener('resize', () => { size(); lay(); }); size(); document.fonts?.ready.then(() => { wake(); lay(); });
  return { nav, mark, tell(w) { if (w === due) return; due = w; clearTimeout(timer); const set = () => { if (performance.now() - moved < 120) { timer = setTimeout(set, 130); return; } word = due; lay(); }; timer = setTimeout(set, word ? 130 : 0); }, at(id, part = 0) {
    const l = lamps.find((x) => x.id === id), years = YEARS[id]; if (!l) return; if (years) { const y = say(years[Math.round(part * (years.length - 1))]); if (y !== l.year) { l.year = y; wake(); if (l === here) lay(); } } if (l === here) return; here?.a.removeAttribute('aria-current'); here = l; l.a.setAttribute('aria-current', 'true'); lay(); canvas.style.opacity = id === 'memory' ? 0.28 : 1; seen.add(id); if (!quiet.matches) l.push += 2.2;
    try { sessionStorage.setItem(KEY, JSON.stringify([...seen])); } catch { /* the lamps then last as long as the page */ } wake();
  } };
}
