// The night before the story: under a few stars the opening words come up, and snow settles on them.
import { power } from './power.js';
import { air } from './air.js';

const P_START = [1.8, 5.2, 8.6], P_DUR = 2.6, P_FADE = 0.35, END_T = 11.55;
// a movement brings one paragraph, never faster than this; the whole text then stays a while before the way opens
const STEP = 1.7, STAY = 3.2, LEAVE = 3.2;
// while the menu or a note is open, or its button has the focus, the keys belong to it
const busy = (el) => !!document.querySelector('dialog[open]') || !!el?.closest?.('header');
const control = (el) => el?.closest?.('a, button');
const KEYS = new Set([' ', 'Enter', 'ArrowDown', 'PageDown', 'Escape']);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rng = (s) => () => ((s = (s + 0x6d2b79f5) | 0), (s = Math.imul(s ^ (s >>> 15), 1 | s)), (s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s), ((s ^ (s >>> 14)) >>> 0) / 4294967296);

function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }

// Soft radial sprite used for snow, warm window glow and faint chimney smoke.
function sprite(size, r, g, b, mid, peak = 1) {
  const c = makeCanvas(size, size), x = c.getContext('2d'), h = size * 0.5;
  const gr = x.createRadialGradient(h, h, 0, h, h, h);
  gr.addColorStop(0, `rgba(${r},${g},${b},${peak})`);
  gr.addColorStop(mid, `rgba(${r},${g},${b},${(peak * 0.42).toFixed(3)})`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, size, size); return c;
}

// Measures real DOM lines with Range, renders each paragraph to an offscreen canvas and samples snow landing points.
function measureWords(ps, dpr, r) {
  const targetPerP = power.phone || power.light ? 700 : 1500, PAD = 16;
  const canvases = [], boxes = [], lineList = [], ptChunks = [];
  const range = document.createRange();
  for (let pi = 0; pi < ps.length; pi++) {
    const p = ps[pi], node = p.firstChild;
    if (!node || node.nodeType !== 3) return null;
    const str = node.data, len = str.length, cs = getComputedStyle(p), pSize = parseFloat(cs.fontSize) || 19;
    const pFont = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, pLines = [];
    let start = str.search(/\S/); if (start < 0) continue;
    let flFont = pFont, flSize = pSize, flColor = '#ffd9a6';
    if (pi === 0) {
      const fl = getComputedStyle(p, '::first-letter');
      flSize = parseFloat(fl.fontSize) || pSize * 5; flColor = fl.color || '#ffd9a6';
      flFont = `${fl.fontStyle} ${fl.fontWeight} ${fl.fontSize} ${fl.fontFamily}`;
      range.setStart(node, start); range.setEnd(node, start + 1);
      const rc = range.getClientRects()[0] || range.getBoundingClientRect();
      if (!rc || rc.width < 1 || rc.height < 1) return null;
      pLines.push({ text: str[start], x: rc.left, y: rc.top, w: rc.width, h: rc.height, cap: true });
      start++;
    }
    const lineTol = pSize * 0.55;
    for (let i = start; i < len;) {
      while (i < len && (str[i] === ' ' || str[i] === '\n' || str[i] === '\t')) i++;
      if (i >= len) break;
      range.setStart(node, i); range.setEnd(node, i + 1);
      const y0 = range.getBoundingClientRect().top;
      let lo = i + 1, hi = len;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1; range.setStart(node, i); range.setEnd(node, mid);
        const rs = range.getClientRects(); let spilled = false;
        for (let k = 0; k < rs.length; k++) if (rs[k].width > 0.5 && rs[k].height > 0.5 && rs[k].top - y0 > lineTol) { spilled = true; break; }
        if (spilled) hi = mid - 1; else lo = mid;
      }
      let end = lo; while (end > i && (str[end - 1] === ' ' || str[end - 1] === '\n')) end--;
      if (end > i) {
        range.setStart(node, i); range.setEnd(node, end);
        const lr = range.getBoundingClientRect();
        if (lr.width > 0.5 && lr.height > 0.5) pLines.push({ text: str.slice(i, end), x: lr.left, y: lr.top, w: lr.width, h: lr.height, cap: false });
      }
      i = Math.max(lo, i + 1);
    }
    if (!pLines.length) return null;
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, bodyW = 0;
    for (const l of pLines) { minX = Math.min(minX, l.x); minY = Math.min(minY, l.y); maxX = Math.max(maxX, l.x + l.w); maxY = Math.max(maxY, l.y + l.h); if (!l.cap) bodyW += l.w; }
    const bx = Math.floor(minX - PAD), by = Math.floor(minY - PAD), bw = Math.ceil(maxX - minX + PAD * 2), bh = Math.ceil(maxY - minY + PAD * 2);
    const pc = makeCanvas(Math.ceil(bw * dpr), Math.ceil(bh * dpr)), g = pc.getContext('2d', { willReadFrequently: true });
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textBaseline = 'alphabetic';
    for (const l of pLines) {
      g.font = l.cap ? flFont : pFont; g.fillStyle = l.cap ? flColor : cs.color;
      // the page may set its letters a little wider than a canvas does: the line is brought to the same width
      const fs = (l.cap ? flSize : pSize) * (l.cap ? 1 : clamp(l.w / Math.max(1, g.measureText(l.text).width), 0.7, 1.4));
      if (!l.cap) g.font = pFont.replace(cs.fontSize, `${fs}px`);
      const m = g.measureText(l.text);
      const asc = m.fontBoundingBoxAscent ?? fs * 0.78, desc = m.fontBoundingBoxDescent ?? fs * 0.22;
      g.fillText(l.text, l.x - bx, l.y + (l.h + asc - desc) * 0.5 - by);
    }
    const img = g.getImageData(0, 0, pc.width, pc.height).data, pw = pc.width, ph = pc.height;
    let total = 0; for (let k = 3; k < img.length; k += 4) if (img[k] > 72) total++;
    if (!total) return null;
    // Schedule line reveal intervals sequentially across the paragraph duration.
    const tBase = P_START[pi] ?? 1.2 + pi * 3.2, hasCap = pLines[0].cap, capShare = hasCap ? 0.14 : 0;
    let cur = tBase + P_DUR * capShare;
    const pLineStart = lineList.length;
    for (const l of pLines) {
      let t0, t1;
      if (l.cap) { t0 = tBase; t1 = tBase + P_DUR * capShare + 0.14; }
      else { const dur = (l.w / Math.max(1, bodyW)) * P_DUR * (1 - capShare); t0 = Math.max(tBase, cur - dur * 0.12); t1 = cur + dur; cur += dur; }
      lineList.push({ pi, x: l.x, y: l.y, w: l.w, h: l.h, t0, t1, cap: l.cap });
    }
    const pLineEnd = lineList.length;
    // Uniformly select target points across opaque letter pixels.
    let acc = 0, glit = 0; const chunk = [];
    for (let iy = 0; iy < ph; iy++) for (let ix = 0; ix < pw; ix++) {
      if (img[(iy * pw + ix) * 4 + 3] <= 72) continue;
      acc += targetPerP; if (acc < total) continue; acc -= total;
      const vx = bx + ix / dpr, vy = by + iy / dpr;
      let match = pLineStart, bestD = 1e9;
      if (hasCap && vx <= pLines[0].x + pLines[0].w + 3 && vy <= pLines[0].y + pLines[0].h + 5) match = pLineStart;
      else for (let li = pLineStart + (hasCap ? 1 : 0); li < pLineEnd; li++) {
        const ln = lineList[li], d = Math.abs(vy - (ln.y + ln.h * 0.5));
        if (d < bestD) { bestD = d; match = li; }
      }
      const ln = lineList[match], arrive = tBase + P_DUR * (0.12 + 0.8 * r());
      const top = (iy === 0 || img[((iy - 1) * pw + ix) * 4 + 3] < 28) && glit < 28 && r() < 0.09;
      if (top) glit++;
      chunk.push(vx, vy, arrive, (ln.cap ? 1 : 0) | (top ? 2 : 0) | (pi << 2));
    }
    canvases.push(pc); boxes.push(bx, by, pc.width / dpr, pc.height / dpr); ptChunks.push(chunk);
  }
  const n = ptChunks.reduce((s, c) => s + c.length / 4, 0); if (!n) return null;
  const px = new Float32Array(n), py = new Float32Array(n), sx = new Float32Array(n), sy = new Float32Array(n);
  const arr = new Float32Array(n), flt = new Float32Array(n), ph = new Float32Array(n), sz = new Float32Array(n);
  const scx = new Float32Array(n), scy = new Float32Array(n), flg = new Uint8Array(n);
  let k = 0;
  for (const ch of ptChunks) for (let i = 0; i < ch.length; i += 4, k++) {
    px[k] = ch[i]; py[k] = ch[i + 1]; arr[k] = ch[i + 2]; flg[k] = ch[i + 3];
    sx[k] = -(50 + r() * 78); sy[k] = -(85 + r() * 145); flt[k] = 0.65 + r() * 0.45;
    ph[k] = r() * 6.283; sz[k] = (flg[k] & 1 ? 1.4 : 0.95) + r() * 0.9;
    scx[k] = (r() - 0.35) * 75; scy[k] = 42 + r() * 95;
  }
  return { canvases, boxes: new Float32Array(boxes), pts: { n, x: px, y: py, sx, sy, arr, flt, ph, sz, scx, scy, flg } };
}

// On a phone the words are not drawn by snow: whole paragraphs come up out of the dark, and nothing runs in between.
function plain(ps, canvas, { night, on, ac, done, ready, next }) {
  if (canvas) canvas.style.display = 'none';
  const born = performance.now(); let shown = ready, left = false, y0 = null;
  if (!ready) {
    ps.forEach((p, i) => { p.style.opacity = '0'; p.style.transition = `opacity 0.9s ease ${0.2 + i * 1.1}s`; });
    void night.offsetHeight;
  }
  for (const p of ps) p.style.opacity = '1';
  const all = () => { shown = true; for (const p of ps) p.style.transition = 'opacity 0.3s'; };
  function move(force = false) {
    if (left) return;
    if (!force && !shown && performance.now() - born < 3300) return all();
    left = true; ac.abort();
    for (const p of ps) { p.style.transition = 'opacity 0.6s'; p.style.opacity = '0'; }
    done();
  }
  // one swipe or tap is one step
  on(night, 'touchstart', (e) => { if (!control(e.target)) y0 = e.touches[0].clientY; }, { passive: true });
  on(night, 'touchend', (e) => { if (y0 !== null && Math.abs(e.changedTouches[0].clientY - y0) > 24) { e.preventDefault(); move(); } y0 = null; });
  on(next, 'click', () => move(true));
  on(night, 'click', (e) => { if (!control(e.target)) move(); });
  on(night, 'wheel', (e) => { e.preventDefault(); move(); }, { passive: false });
  on(window, 'keydown', (e) => { if (busy(e.target) || control(e.target) || e.repeat || e.metaKey || e.ctrlKey || e.altKey || !KEYS.has(e.key)) return; e.preventDefault(); move(); });
  return { go: move, stop: () => ac.abort() };
}

export function prelude(night, { calm, done, ready }) {
  const canvas = night.querySelector('canvas'), ctx = canvas?.getContext('2d'), ps = [...night.querySelectorAll('.told p')], next = night.querySelector('#continue');
  const ac = new AbortController(), on = (t, e, f, o) => t.addEventListener(e, f, { signal: ac.signal, ...o });
  if (canvas) canvas.style.display = '';
  for (const p of ps) p.style.transition = '';
  if (!ctx || (!calm && (power.phone || power.tablet || power.light))) return plain(ps, canvas, { night, on, ac, done, ready: ready || calm || !ctx, next });
  // the sky lies under the words
  const sheet = document.createElement('canvas'); sheet.ariaHidden = 'true'; canvas?.after(sheet); const haze = air(sheet);
  const pOp = new Float32Array(ps.length).fill(-1);
  const setP = (i, v) => { const r = Math.round(v * 1000) / 1000; if (pOp[i] !== r) { pOp[i] = r; ps[i].style.opacity = r; } };
  const showAll = () => { for (let i = 0; i < ps.length; i++) setP(i, 1); };
  let alive = true, left = false, leaving = false, raf = 0, lastNow = 0, elapsed = 0, wTime = 0, goal = 0, rate = 1, asked = false, steps = 0, deep = 0, allWritten = false, invStart = 0, leaveT = 0, cleanTimer = 0;
  let W = 0, H = 0, dpr = 1, words = null;
  let lastPush = -1e9, ptrX = 0, ptrY = 0, tPtrX = 0, tPtrY = 0, lastWheel = -1e9, lastTouch = -1e9, touchX = 0, touchY = 0, touching = false;

  const spSnow = sprite(32, 207, 220, 242, 0.44, 0.95), spGold = sprite(32, 255, 217, 166, 0.44, 0.95);
  const spGlow = sprite(48, 255, 196, 120, 0.34, 0.85);

  function build(immediate) {
    W = innerWidth; H = innerHeight; dpr = power.light ? 1 : Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.ceil(W * dpr); canvas.height = Math.ceil(H * dpr); canvas.style.opacity = '1'; haze?.fit();
    if (!calm) {
      words = null; try { words = measureWords(ps, dpr, rng(1893)); } catch { words = null; }
      if (!words || immediate) { showAll(); wTime = END_T; allWritten = true; invStart = elapsed; }
      else for (let i = 0; i < ps.length; i++) setP(i, 0);
    } else { showAll(); elapsed = 12; wTime = END_T; allWritten = true; }
  }

  function paint(dt) {
    if (!W) return;
    if (dt > 0) {
      elapsed += dt;
      if (!leaving) {
        wTime += dt * (wTime < goal ? rate : 1); deep += (steps - deep) * (1 - Math.exp(-1.6 * dt));
        if (!allWritten && wTime >= END_T) { allWritten = true; invStart = elapsed; }
        if (asked && allWritten && elapsed - invStart >= STAY && !busy()) leave();
      } else { leaveT += dt; }
      const damp = 1 - Math.exp(-3.2 * dt); ptrX += (tPtrX - ptrX) * damp; ptrY += (tPtrY - ptrY) * damp;
    }
    const lu = leaving ? clamp(leaveT / 3, 0, 1) : 0, le = lu * lu * (3 - 2 * lu);
    const invT = allWritten && !calm ? elapsed - invStart : 0, invMix = allWritten && !calm ? Math.min(1, invT) : 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    // stars and a little snow in depth: the hand turns them, going on flies through them
    haze?.draw(calm ? 3 : performance.now() / 1000, [ptrX * 0.5, ptrY * 0.5], 1, calm ? 0 : deep * 0.12 + le * 0.9);

    // Words written by falling snow, masked canvas letters, DOM handoff and scattering on leave.
    if (words && !calm) {
      const { canvases, boxes, pts } = words;
      for (let pi = 0; pi < canvases.length; pi++) {
        const bx = boxes[pi * 4], by = boxes[pi * 4 + 1], bw = boxes[pi * 4 + 2], bh = boxes[pi * 4 + 3];
        if (leaving) {
          setP(pi, 0);
          if (wTime > (P_START[pi] ?? 0)) { const a = Math.max(0, 1 - leaveT / 0.9); if (a > 0.005) { ctx.globalAlpha = a; ctx.drawImage(canvases[pi], bx, by, bw, bh); } }
        } else {
          // a paragraph comes out of the dark whole, never in strips; the snow only settles on it
          const a = clamp((wTime - (P_START[pi] ?? 0)) / (P_DUR * 0.8), 0, 1); setP(pi, a * a * (3 - 2 * a));
        }
      }
      for (let i = 0; i < pts.n; i++) {
        const sp = pts.flg[i] & 1 ? spGold : spSnow;
        if (leaving) {
          if (wTime < pts.arr[i] - pts.flt[i]) continue;
          const dtL = Math.max(0, leaveT - (pts.ph[i] % 1) * 0.24), a = Math.min(0.86, leaveT / 0.14) * Math.max(0, 1 - dtL / 2.3);
          if (a <= 0.01) continue;
          const x = pts.x[i] + pts.scx[i] * dtL + Math.sin(dtL * 2.6 + pts.ph[i]) * 18 * dtL;
          const y = pts.y[i] - pts.scy[i] * dtL * (0.6 + 0.5 * dtL), d = pts.sz[i] * 3.2;
          ctx.globalAlpha = a; ctx.drawImage(sp, x - d * 0.5, y - d * 0.5, d, d);
        } else {
          const t0 = pts.arr[i] - pts.flt[i]; if (wTime < t0) continue;
          if (wTime < pts.arr[i]) {
            const p = (wTime - t0) / pts.flt[i], rem = (1 - p) ** 3, d = pts.sz[i] * (3.1 + rem * 1.4);
            const x = pts.x[i] + pts.sx[i] * rem + Math.sin(p * 4.5 + pts.ph[i]) * 8 * rem, y = pts.y[i] + pts.sy[i] * rem;
            ctx.globalAlpha = (p < 0.2 ? p * 5 : 1) * 0.88; ctx.drawImage(sp, x - d * 0.5, y - d * 0.5, d, d);
          } else {
            const after = wTime - pts.arr[i];
            if (after < 0.42) {
              const d = pts.sz[i] * 3; ctx.globalAlpha = (1 - after / 0.42) * 0.65;
              ctx.drawImage(sp, pts.x[i] - d * 0.5, pts.y[i] - d * 0.5, d, d);
            } else if (pts.flg[i] & 2) {
              const g1 = 0.9 + (pts.ph[i] % 1) * 2.5, g2 = g1 + 3.2 + ((pts.ph[i] * 2.3) % 1) * 2.6;
              const gl = Math.exp(-(((after - g1) / 0.22) ** 2)) + 0.85 * Math.exp(-(((after - g2) / 0.26) ** 2));
              const d = pts.sz[i] * (2.2 + gl * 2.6);
              ctx.globalAlpha = Math.min(1, 0.24 + gl * 0.76); ctx.drawImage(sp, pts.x[i] - d * 0.5, pts.y[i] - d * 0.5, d, d);
            }
          }
        }
      }
    } else if (leaving && !calm) {
      const a = Math.max(0, 1 - leaveT / 0.7); for (let i = 0; i < ps.length; i++) setP(i, a);
    }
    if (leaving) { const f = clamp(1 - Math.max(0, leaveT - 1.5) / 1.6, 0, 1); canvas.style.opacity = (f * f * (3 - 2 * f)).toFixed(3); }
  }

  function cleanup() { alive = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } clearTimeout(cleanTimer); ac.abort(); sheet.remove(); }

  function frame(now) {
    if (!alive || document.hidden) { raf = 0; return; }
    const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0; lastNow = now;
    paint(dt);
    if (leaving && leaveT >= LEAVE) { cleanup(); return; }
    raf = requestAnimationFrame(frame);
  }

  function move() {
    if (!alive || leaving) return;
    if (calm) { if (!left) { left = true; cleanup(); done(); } return; }
    if (wTime < goal) return;
    steps = Math.min(4, steps + 1);
    const next = P_START.findIndex((t) => wTime < t + P_DUR + P_FADE);
    if (next < 0) { asked = true; return; }
    goal = P_START[next] + P_DUR + P_FADE + 0.05; rate = Math.max(1, (goal - wTime) / STEP);
  }

  function leave() {
    if (!alive || leaving) return;
    leaving = true; leaveT = 0; left = true; done();
    cleanTimer = setTimeout(cleanup, LEAVE * 1000 + 200);
  }

  on(night, 'wheel', (e) => { e.preventDefault(); const now = performance.now(), gap = now - lastWheel; lastWheel = now; if (gap >= 350 || now - lastPush > 1000) { lastPush = now; move(); } }, { passive: false });
  on(night, 'touchstart', (e) => { if (!control(e.target) && e.touches.length === 1) { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; touching = true; } }, { passive: true });
  on(night, 'touchmove', (e) => { if (touching && e.touches.length === 1 && Math.hypot(e.touches[0].clientX - touchX, e.touches[0].clientY - touchY) > 24) { touching = false; lastTouch = performance.now(); move(); } }, { passive: true });
  on(night, 'touchend', () => { if (touching) { touching = false; lastTouch = performance.now(); move(); } }, { passive: true });
  on(next, 'click', () => { if (calm) move(); else leave(); });
  on(night, 'click', (e) => { if (control(e.target) || performance.now() - lastTouch < 500 || getSelection()?.toString()) return; move(); });
  on(window, 'keydown', (e) => { if (busy(e.target) || control(e.target) || e.repeat || e.metaKey || e.ctrlKey || e.altKey || !KEYS.has(e.key)) return; e.preventDefault(); if (e.key === 'Escape' && !calm) leave(); else move(); });
  on(window, 'pointermove', (e) => { if (e.pointerType !== 'touch' && W && H) { tPtrX = (e.clientX / W) * 2 - 1; tPtrY = (e.clientY / H) * 2 - 1; } }, { passive: true });
  on(window, 'resize', () => { if (!alive || leaving || (Math.abs(innerWidth - W) < 2 && Math.abs(innerHeight - H) < 2)) return; build(true); if (calm) paint(0); });
  on(document, 'visibilitychange', () => {
    if (!alive || calm) return;
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    else { lastNow = 0; if (!raf) raf = requestAnimationFrame(frame); }
  });

  build(calm || ready);
  if (calm) paint(0); else if (!document.hidden) raf = requestAnimationFrame(frame);
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (!alive || leaving) return; build(calm || allWritten); if (calm) paint(0); });
  return { go: move, stop: cleanup };
}
