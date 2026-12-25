// The night before the story: snow falls onto a paper-cut town and writes the opening words.
import { power } from './power.js';
import { flurry } from './flurry.js';

const P_START = [1.8, 5.2, 8.6], P_DUR = 2.6, P_FADE = 0.35, END_T = 11.55;
// a movement brings one paragraph, never faster than this; the whole text then stays a while before the way opens
const STEP = 1.7, STAY = 3.2, LEAVE = 3.2;
const FLAKES = 160, SMOKES = 24, KEYS = new Set([' ', 'Enter', 'ArrowDown', 'PageDown', 'Escape']);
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

// Uneven ribbon of snow resting along a roof edge, hill crest or bough.
function snow(c, x1, y1, x2, y2, thick, alpha, r) {
  const len = Math.hypot(x2 - x1, y2 - y1); if (len < 3) return;
  const n = Math.max(3, Math.ceil(len / 8)), nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const up = ny < 0 ? 1 : -1;
  c.fillStyle = `rgba(207,220,242,${alpha})`; c.beginPath(); c.moveTo(x1, y1 + 0.5);
  for (let i = 1; i <= n; i++) { const t = i / n; c.lineTo(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + 0.7); }
  for (let i = n; i >= 0; i--) {
    const t = i / n, w = Math.sin(t * Math.PI) * thick * (0.45 + 0.75 * r());
    c.lineTo(x1 + (x2 - x1) * t + nx * up * w, y1 + (y2 - y1) * t + ny * up * w);
  }
  c.closePath(); c.fill();
}

// Paper-cut fir tree with drooping asymmetrical boughs and dusted upper edges.
function fir(c, x, y, h, w, col, sa, r) {
  const tiers = 6 + ((r() * 4) | 0), lean = (r() - 0.5) * w * 0.14, edges = [];
  c.fillStyle = col;
  c.fillRect(x - w * 0.055, y - h * 0.25, w * 0.11, h * 0.28);
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), ty = y - h + t * h * 0.86, bh = h * (0.19 + 0.07 * t);
    const cx = x + lean * (1 - t), tw = w * (0.16 + 0.84 * (t ** 0.85)) * (0.86 + 0.28 * r());
    const wl = tw * (0.44 + 0.14 * r()), wr = tw * (0.44 + 0.14 * r()), dl = bh * (0.78 + 0.28 * r()), dr = bh * (0.78 + 0.28 * r());
    c.beginPath(); c.moveTo(cx, ty);
    c.lineTo(cx - wl * 0.55, ty + dl * 0.52); c.lineTo(cx - wl * 0.36, ty + dl * 0.56); c.lineTo(cx - wl, ty + dl);
    c.lineTo(cx - wl * 0.25, ty + dl * 0.86); c.lineTo(cx, ty + bh * 0.94); c.lineTo(cx + wr * 0.25, ty + dr * 0.86);
    c.lineTo(cx + wr, ty + dr); c.lineTo(cx + wr * 0.36, ty + dr * 0.56); c.lineTo(cx + wr * 0.55, ty + dr * 0.52);
    c.closePath(); c.fill();
    if (sa > 0 && r() < 0.78) { edges.push(cx, ty, cx - wl * 0.9, ty + dl * 0.92, cx, ty, cx + wr * 0.9, ty + dr * 0.92); }
  }
  for (let i = 0; i < edges.length; i += 4) snow(c, edges[i], edges[i + 1], edges[i + 2], edges[i + 3], 1.7 + r() * 1.1, sa, r);
}

// Far silhouette layer: rolling hills and distant fir ridges.
function buildFar(LW, LH, baseY, H, dpr, r) {
  const cv = makeCanvas(LW * dpr, LH * dpr), c = cv.getContext('2d'); c.scale(dpr, dpr);
  const ridge = (col, amp, base, ph, sa) => {
    const pts = []; c.fillStyle = col; c.beginPath(); c.moveTo(0, LH);
    for (let x = 0; x <= LW + 16; x += 16) {
      const u = x / LW, dip = 1 - 0.24 * Math.exp(-(((u - 0.34) / 0.16) ** 2));
      const y = baseY - (base + amp * (0.5 + 0.35 * Math.sin(u * 5.2 + ph) + 0.22 * Math.sin(u * 11.4 + ph * 2))) * H * dip;
      pts.push(x, y); c.lineTo(x, y);
    }
    c.lineTo(LW, LH); c.closePath(); c.fill();
    for (let i = 0; i < pts.length - 2; i += 2) snow(c, pts[i], pts[i + 1], pts[i + 2], pts[i + 3], 1.6, sa, r);
    return pts;
  };
  ridge('#0c1626', 0.09, 0.20, 0.4, 0);
  const p = ridge('#0a1220', 0.08, 0.15, 2.2, 0);
  for (let i = 2; i < p.length - 2; i += 2) {
    if (r() < 0.56) { const fh = H * (0.032 + r() * 0.048); fir(c, p[i] + (r() - 0.5) * 10, p[i + 1] + 5, fh, fh * 0.48, '#0a1220', 0.1, r); }
  }
  return cv;
}

// Middle silhouette layer: an old German town with stepped gables, dormers, twin church towers and a round tower.
function buildTown(LW, LH, baseY, W, H, pad, dpr, r) {
  const cv = makeCanvas(LW * dpr, LH * dpr), c = cv.getContext('2d'); c.scale(dpr, dpr);
  const sc = clamp(W / 1100, 0.62, 1.15), winRaw = [], chimRaw = [];
  const addWin = (x, y, w, h) => {
    const u = r(), t = u < 0.16 ? 1.2 + r() * 2.5 : u < 0.48 ? 4.4 + r() * 2.5 : 7.6 + r() * 2.5;
    winRaw.push(x, y, w, h, t);
  };
  // Back row of roofs behind the main street.
  c.fillStyle = '#0a111e';
  for (let x = -12; x < LW + 12;) {
    const bw = (22 + r() * 30) * sc, bh = H * (0.12 + r() * 0.075), rh = bw * (0.5 + r() * 0.45);
    c.beginPath(); c.moveTo(x, LH); c.lineTo(x, baseY - bh); c.lineTo(x + bw * (0.4 + r() * 0.2), baseY - bh - rh);
    c.lineTo(x + bw, baseY - bh); c.lineTo(x + bw, LH); c.closePath(); c.fill();
    x += bw * (0.72 + r() * 0.35);
  }
  // Twin-towered Gothic church left of centre.
  const churchX = pad + W * 0.33, navW = clamp(W * 0.072, 44, 92), navH = H * 0.185, navR = H * 0.062;
  const drawSpire = (tx, tw, th, sh) => {
    c.fillStyle = '#070c16';
    c.beginPath(); c.moveTo(tx - tw * 0.56, LH); c.lineTo(tx - tw * 0.52, baseY - th * 0.65); c.lineTo(tx - tw * 0.46, baseY - th);
    c.lineTo(tx, baseY - th - sh); c.lineTo(tx + tw * 0.46, baseY - th); c.lineTo(tx + tw * 0.52, baseY - th * 0.65);
    c.lineTo(tx + tw * 0.56, LH); c.closePath(); c.fill();
    c.fillRect(tx - 0.7, baseY - th - sh - 7, 1.4, 8); c.fillRect(tx - 3, baseY - th - sh - 5, 6, 1.2);
    snow(c, tx - tw * 0.46, baseY - th, tx, baseY - th - sh, 1.8, 0.44, r);
    snow(c, tx, baseY - th - sh, tx + tw * 0.46, baseY - th, 1.8, 0.42, r);
    snow(c, tx - tw * 0.56, baseY - th * 0.65, tx - tw * 0.44, baseY - th * 0.65, 1.8, 0.44, r);
    snow(c, tx + tw * 0.44, baseY - th * 0.65, tx + tw * 0.56, baseY - th * 0.65, 1.8, 0.44, r);
    addWin(tx - 1.5, baseY - th * 0.84, 2.8, 6.2); addWin(tx - 1.3, baseY - th * 0.62, 2.5, 5.2);
  };
  c.fillStyle = '#070c16';
  c.beginPath(); c.moveTo(churchX - navW * 0.5, LH); c.lineTo(churchX - navW * 0.5, baseY - navH);
  c.lineTo(churchX, baseY - navH - navR); c.lineTo(churchX + navW * 0.5, baseY - navH); c.lineTo(churchX + navW * 0.5, LH); c.closePath(); c.fill();
  snow(c, churchX - navW * 0.5, baseY - navH, churchX, baseY - navH - navR, 2.2, 0.46, r);
  snow(c, churchX, baseY - navH - navR, churchX + navW * 0.5, baseY - navH, 2.2, 0.46, r);
  addWin(churchX - navW * 0.16, baseY - navH * 0.88, 2.6, 5.8); addWin(churchX + navW * 0.12, baseY - navH * 0.88, 2.6, 5.8);
  const tw0 = clamp(navW * 0.25, 13, 24);
  drawSpire(churchX - navW * 0.52, tw0, H * 0.235, H * 0.102);
  drawSpire(churchX + navW * 0.46, tw0 * 0.96, H * 0.228, H * 0.098);
  // Medieval round tower to the right.
  const towerX = pad + W * (W < 760 ? 0.76 : 0.72), rtW = clamp(W * 0.032, 24, 42), rtH = H * 0.205, rtR = H * 0.068;
  c.fillStyle = '#070c16';
  c.fillRect(towerX - rtW * 0.46, baseY - rtH, rtW * 0.92, rtH + LH - baseY);
  c.fillRect(towerX - rtW * 0.54, baseY - rtH - 5, rtW * 1.08, 12);
  c.beginPath(); c.moveTo(towerX - rtW * 0.58, baseY - rtH - 4); c.lineTo(towerX, baseY - rtH - rtR); c.lineTo(towerX + rtW * 0.58, baseY - rtH - 4); c.closePath(); c.fill();
  snow(c, towerX - rtW * 0.58, baseY - rtH - 4, towerX, baseY - rtH - rtR, 2.2, 0.48, r);
  snow(c, towerX, baseY - rtH - rtR, towerX + rtW * 0.58, baseY - rtH - 4, 2.2, 0.46, r);
  addWin(towerX - rtW * 0.18, baseY - rtH * 0.86, 3.2, 4.4); addWin(towerX + rtW * 0.14, baseY - rtH * 0.70, 2.8, 3.8);
  // Front row of Nuremberg houses: stepped gables, steep roofs, dormers and crooked chimneys.
  for (let x = -14, idx = 0; x < LW + 14; idx++) {
    const hw = (22 + r() * 34) * sc, mid = x + hw * 0.5;
    const nearKey = Math.abs(mid - churchX) < navW * 0.72 || Math.abs(mid - towerX) < rtW * 0.85;
    const wh = H * (0.095 + r() * 0.072) * (nearKey ? 0.76 : 1), rh = hw * (0.58 + r() * 0.55) * (nearKey ? 0.82 : 1);
    const lean = (r() - 0.5) * 3.4, topY = baseY - wh, kind = r();
    c.fillStyle = idx % 3 === 0 ? '#050911' : idx % 3 === 1 ? '#060b14' : '#070d17';
    c.beginPath(); c.moveTo(x, LH); c.lineTo(x + lean, topY);
    if (kind < 0.36) {
      const steps = 3 + ((r() * 3) | 0), sw = hw / (steps * 2 + 1), sh = rh / steps;
      for (let s = 0; s < steps; s++) { c.lineTo(x + lean + s * sw, topY - s * sh); c.lineTo(x + lean + (s + 1) * sw, topY - s * sh); }
      c.lineTo(x + lean + steps * sw, topY - rh); c.lineTo(x + lean + (steps + 1) * sw, topY - rh);
      for (let s = steps - 1; s >= 0; s--) { c.lineTo(x + lean + (steps * 2 - s) * sw, topY - s * sh); c.lineTo(x + lean + (steps * 2 - s + 1) * sw, topY - s * sh); }
      c.lineTo(x + hw, LH); c.closePath(); c.fill();
      for (let s = 0; s < steps; s++) {
        snow(c, x + lean + s * sw, topY - s * sh, x + lean + (s + 1) * sw, topY - s * sh, 2, 0.5, r);
        snow(c, x + lean + (steps * 2 - s) * sw, topY - s * sh, x + lean + (steps * 2 - s + 1) * sw, topY - s * sh, 2, 0.5, r);
      }
      snow(c, x + lean + steps * sw, topY - rh, x + lean + (steps + 1) * sw, topY - rh, 2.2, 0.52, r);
    } else if (kind < 0.70) {
      const px = x + lean + hw * (0.42 + r() * 0.16), py = topY - rh;
      c.lineTo(px, py); c.lineTo(x + hw + lean * 0.5, topY + (r() - 0.5) * 3); c.lineTo(x + hw, LH); c.closePath(); c.fill();
      snow(c, x + lean, topY, px, py, 2.2, 0.5, r); snow(c, px, py, x + hw + lean * 0.5, topY, 2.2, 0.48, r);
    } else {
      const inset = hw * (0.14 + r() * 0.1), ry = topY - rh * 0.72;
      c.lineTo(x + lean + inset, ry); c.lineTo(x + hw - inset + lean * 0.4, ry + (r() - 0.5) * 2.5);
      c.lineTo(x + hw + lean * 0.4, topY); c.lineTo(x + hw, LH); c.closePath(); c.fill();
      snow(c, x + lean, topY, x + lean + inset, ry, 2, 0.48, r);
      snow(c, x + lean + inset, ry, x + hw - inset + lean * 0.4, ry, 2.4, 0.5, r);
      snow(c, x + hw - inset + lean * 0.4, ry, x + hw + lean * 0.4, topY, 2, 0.46, r);
      const dn = 1;
      for (let d = 0; d < dn; d++) {
        const dx = x + hw * (dn === 1 ? 0.42 : 0.28 + d * 0.4), dy = ry + rh * 0.28, dw = 7.5 * sc, dh = 9 * sc;
        c.fillStyle = '#060a12';
        c.beginPath(); c.moveTo(dx - dw * 0.5, dy + dh * 0.4); c.lineTo(dx - dw * 0.5, dy); c.lineTo(dx, dy - dh * 0.55); c.lineTo(dx + dw * 0.5, dy); c.lineTo(dx + dw * 0.5, dy + dh * 0.4); c.closePath(); c.fill();
        snow(c, dx - dw * 0.5, dy, dx, dy - dh * 0.55, 1.6, 0.52, r); snow(c, dx, dy - dh * 0.55, dx + dw * 0.5, dy, 1.6, 0.5, r);
        if (r() < 0.7) addWin(dx - 1.2, dy - 0.5, 2.3, 3);
      }
    }
    if (r() < 0.42 && !nearKey) {
      const cx = x + hw * (0.22 + r() * 0.56), cw = 3.5 + r() * 2.5, ch = 8 + r() * 11, cy = topY - rh * 0.7 - ch;
      c.fillStyle = '#060a12'; c.fillRect(cx - cw * 0.5, cy, cw, ch + rh * 0.5); c.fillRect(cx - cw * 0.7, cy, cw * 1.4, 2);
      snow(c, cx - cw * 0.7, cy, cx + cw * 0.7, cy, 1.5, 0.48, r);
      chimRaw.push(cx, cy);
    }
    const cols = Math.max(1, Math.floor(hw / (11.5 * sc))), rows = Math.max(1, Math.min(3, Math.floor((wh - H * 0.04) / 14)));
    for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
      if (r() < 0.52) continue;
      const wx = x + (cx + 0.5) * (hw / cols) + (r() - 0.5) * 2.4, wy = topY + 7 + ry * 12.5 + (r() - 0.5) * 1.6;
      if (wy < baseY - H * 0.045) addWin(wx, wy, 2 + r() * 3, 2.6 + r() * 3.6);
    }
    x += hw * (0.78 + r() * 0.22);
  }
  // Pack windows into typed arrays and choose three that flicker softly.
  const n = winRaw.length / 5, wx = new Float32Array(n), wy = new Float32Array(n), ww = new Float32Array(n), wh = new Float32Array(n), wt = new Float32Array(n), wf = new Float32Array(n);
  for (let i = 0; i < n; i++) { wx[i] = winRaw[i * 5]; wy[i] = winRaw[i * 5 + 1]; ww[i] = winRaw[i * 5 + 2]; wh[i] = winRaw[i * 5 + 3]; wt[i] = winRaw[i * 5 + 4]; }
  for (let k = 0; k < Math.min(3, n); k++) wf[Math.min(n - 1, Math.floor(((k + 0.35) / 3) * n))] = 1.5 + k * 0.75;
  // Choose two separated chimneys for smoke.
  const chimneys = new Float32Array(4), pickCh = (target, slot) => {
    let best = 0, dist = 1e9;
    for (let i = 0; i < chimRaw.length; i += 2) { const d = Math.abs(chimRaw[i] - target); if (d < dist) { dist = d; best = i; } }
    chimneys[slot * 2] = chimRaw.length ? chimRaw[best] : target; chimneys[slot * 2 + 1] = chimRaw.length ? chimRaw[best + 1] : baseY - H * 0.2;
  };
  pickCh(pad + W * 0.21, 0); pickCh(pad + W * 0.59, 1);
  return { canvas: cv, wins: { n, x: wx, y: wy, w: ww, h: wh, t: wt, f: wf }, chimneys };
}

// Near silhouette layer: tall dark firs framing the edges and a low crooked fence in the middle.
function buildNear(LW, LH, baseY, W, H, pad, dpr, r) {
  const cv = makeCanvas(LW * dpr, LH * dpr), c = cv.getContext('2d'); c.scale(dpr, dpr);
  const gPts = [], groundY = (x) => {
    const u = clamp((x - pad) / W, 0, 1), edge = Math.pow(Math.abs(u - 0.5) * 2, 1.8);
    return baseY - H * (0.042 + 0.044 * edge) - Math.sin(u * 13) * 3;
  };
  c.fillStyle = '#05070d'; c.beginPath(); c.moveTo(0, LH);
  for (let x = 0; x <= LW + 14; x += 14) { const y = groundY(x); gPts.push(x, y); c.lineTo(x, y); }
  c.lineTo(LW, LH); c.closePath(); c.fill();
  for (let i = 0; i < gPts.length - 2; i += 2) snow(c, gPts[i], gPts[i + 1], gPts[i + 2], gPts[i + 3], 2.4, 0.44, r);
  // Crooked wooden fence across the middle with a narrow opening at centre.
  const fL = pad + W * 0.16, fR = pad + W * 0.84, gapL = pad + W * 0.5 - 18, gapR = pad + W * 0.5 + 18;
  const rail = (a, b) => {
    c.strokeStyle = '#05070d'; c.lineWidth = 2.6;
    for (const off of [9, 18]) {
      c.beginPath(); c.moveTo(a, groundY(a) - off);
      for (let x = a + 16; x <= b; x += 16) c.lineTo(x, groundY(x) - off + (r() - 0.5) * 1.8);
      c.lineTo(b, groundY(b) - off); c.stroke();
    }
    snow(c, a, groundY(a) - 19, b, groundY(b) - 19, 1.7, 0.46, r);
    for (let x = a; x <= b; x += 9 + r() * 5) {
      const gy = groundY(x), gate = x < a + 4 || x > b - 4, ph = (gate ? 27 : 18 + r() * 8), tilt = (r() - 0.5) * 2.2, pw = gate ? 4.4 : 2.6 + r() * 1.4;
      c.fillStyle = '#05070d'; c.beginPath();
      c.moveTo(x - pw * 0.5, gy + 3); c.lineTo(x - pw * 0.5 + tilt, gy - ph); c.lineTo(x + tilt, gy - ph - (gate ? 2.5 : 1.5));
      c.lineTo(x + pw * 0.5 + tilt, gy - ph); c.lineTo(x + pw * 0.5, gy + 3); c.closePath(); c.fill();
      if (r() < 0.65 || gate) snow(c, x - pw * 0.6 + tilt, gy - ph, x + pw * 0.6 + tilt, gy - ph, 1.6, 0.52, r);
    }
  };
  rail(fL, gapL); rail(gapR, fR);
  // Tall fir wings along both sides.
  const wing = (from, to, rev) => {
    const count = 7;
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1), x = from + (to - from) * u + (r() - 0.5) * 16;
      const edge = rev ? u : 1 - u, fh = Math.min(H, W * 0.95) * (0.14 + 0.195 * (edge ** 0.75) + r() * 0.025);
      fir(c, x, groundY(x) + 10, fh, fh * (0.44 + r() * 0.1), '#020409', 0.2, r);
    }
  };
  wing(pad * 0.2, pad + W * 0.23, false); wing(pad + W * 0.77, LW - pad * 0.2, true);
  return cv;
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
      const ln = lineList[match], u = clamp((vx - ln.x) / Math.max(1, ln.w), 0, 1);
      const arrive = ln.t0 + (ln.t1 - ln.t0) * clamp(u + (r() - 0.5) * 0.14, 0, 1);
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
  const lnN = lineList.length, lPi = new Uint8Array(lnN), lx = new Float32Array(lnN), ly = new Float32Array(lnN), lw = new Float32Array(lnN), lh = new Float32Array(lnN), lT0 = new Float32Array(lnN), lT1 = new Float32Array(lnN), lCap = new Uint8Array(lnN);
  for (let i = 0; i < lnN; i++) { const l = lineList[i]; lPi[i] = l.pi; lx[i] = l.x; ly[i] = l.y; lw[i] = l.w; lh[i] = l.h; lT0[i] = l.t0; lT1[i] = l.t1; lCap[i] = l.cap ? 1 : 0; }
  return { canvases, boxes: new Float32Array(boxes), lines: { n: lnN, pi: lPi, x: lx, y: ly, w: lw, h: lh, t0: lT0, t1: lT1, cap: lCap }, pts: { n, x: px, y: py, sx, sy, arr, flt, ph, sz, scx, scy, flg } };
}

export function prelude(night, { calm, done }) {
  const canvas = night.querySelector('canvas'), ctx = canvas?.getContext('2d'), ps = [...night.querySelectorAll('.told p')];
  const ac = new AbortController(), on = (t, e, f, o) => t.addEventListener(e, f, { signal: ac.signal, ...o });
  // the snow is light on a sheet of its own, between the town and the words
  const sheet = document.createElement('canvas'); sheet.ariaHidden = 'true'; canvas?.after(sheet); const air = flurry(sheet);
  const pOp = new Float32Array(ps.length).fill(-1);
  const setP = (i, v) => { const r = Math.round(v * 1000) / 1000; if (pOp[i] !== r) { pOp[i] = r; ps[i].style.opacity = r; } };
  const showAll = () => { for (let i = 0; i < ps.length; i++) setP(i, 1); };
  let alive = true, left = false, leaving = false, raf = 0, lastNow = 0, elapsed = 0, wTime = 0, goal = 0, rate = 1, asked = false, steps = 0, deep = 0, allWritten = false, invStart = 0, leaveT = 0, cleanTimer = 0;
  let W = 0, H = 0, dpr = 1, pad = 0, LW = 0, LH = 0, baseY = 0, layers = null, wins = null, chimneys = null, skyGrad = null, haze0 = null, haze1 = null, words = null;
  let lastPush = -1e9, ptrX = 0, ptrY = 0, tPtrX = 0, tPtrY = 0, lastWheel = -1e9, lastTouch = -1e9, touchX = 0, touchY = 0, touching = false;

  const spSnow = sprite(32, 207, 220, 242, 0.44, 0.95), spGold = sprite(32, 255, 217, 166, 0.44, 0.95);
  const spGlow = sprite(48, 255, 196, 120, 0.34, 0.85), spSmoke = sprite(48, 190, 206, 232, 0.42, 0.38);
  const fx = new Float32Array(FLAKES), fy = new Float32Array(FLAKES), fs = new Float32Array(FLAKES), fv = new Float32Array(FLAKES), fp = new Float32Array(FLAKES), fd = new Uint8Array(FLAKES);
  const smx = new Float32Array(SMOKES), smy = new Float32Array(SMOKES), smvx = new Float32Array(SMOKES), smvy = new Float32Array(SMOKES), smAge = new Float32Array(SMOKES), smLife = new Float32Array(SMOKES), smCh = new Uint8Array(SMOKES);

  function initParticles() {
    const r = rng(1892);
    for (let i = 0; i < FLAKES; i++) {
      const d = i < 55 ? 0 : i < 115 ? 1 : 2; fd[i] = d;
      fx[i] = r() * (W + 60) - 30; fy[i] = r() * (H + 40) - 20; fp[i] = r() * 6.283;
      fs[i] = d === 0 ? 0.6 + r() * 0.55 : d === 1 ? 1.05 + r() * 0.75 : 1.7 + r() * 0.9;
      fv[i] = d === 0 ? 14 + r() * 10 : d === 1 ? 22 + r() * 14 : 32 + r() * 18;
    }
    for (let i = 0; i < SMOKES; i++) {
      const ch = i & 1; smCh[i] = ch; smLife[i] = 3.2 + r() * 2.2; smAge[i] = r() * smLife[i];
      smvx[i] = 3 + r() * 5; smvy[i] = -(9 + r() * 7);
      smx[i] = chimneys[ch * 2] + smvx[i] * smAge[i]; smy[i] = chimneys[ch * 2 + 1] + smvy[i] * smAge[i];
    }
  }

  function build(immediate) {
    W = innerWidth; H = innerHeight; dpr = power.light ? 1 : Math.min(devicePixelRatio || 1, 1.5);
    pad = Math.ceil(W * 0.06); LW = W + pad * 2; LH = Math.ceil(H * 0.42) + 36; baseY = LH - 36;
    canvas.width = Math.ceil(W * dpr); canvas.height = Math.ceil(H * dpr); canvas.style.opacity = '1'; air?.fit();
    const r = rng(1816), town = buildTown(LW, LH, baseY, W, H, pad, dpr, r);
    layers = [buildFar(LW, LH, baseY, H, dpr, r), town.canvas, buildNear(LW, LH, baseY, W, H, pad, dpr, r)];
    wins = town.wins; chimneys = town.chimneys;
    skyGrad = ctx.createRadialGradient(W * 0.5, H * 1.12, 0, W * 0.5, H * 1.12, Math.max(W * 0.85, H * 0.7));
    skyGrad.addColorStop(0, '#101a2c'); skyGrad.addColorStop(1, '#04060c');
    haze0 = ctx.createLinearGradient(0, H * 0.62, 0, H); haze0.addColorStop(0, 'rgba(38,56,88,0)'); haze0.addColorStop(0.55, 'rgba(38,56,88,0.18)'); haze0.addColorStop(1, 'rgba(18,28,48,0)');
    haze1 = ctx.createLinearGradient(0, H * 0.72, 0, H); haze1.addColorStop(0, 'rgba(28,44,72,0)'); haze1.addColorStop(0.55, 'rgba(28,44,72,0.16)'); haze1.addColorStop(1, 'rgba(10,16,28,0)');
    initParticles();
    if (!calm) {
      words = null; try { words = measureWords(ps, dpr, rng(1893)); } catch { words = null; }
      if (!words || immediate) { showAll(); wTime = END_T; allWritten = true; invStart = elapsed; }
      else for (let i = 0; i < ps.length; i++) setP(i, 0);
    } else { showAll(); elapsed = 12; wTime = END_T; allWritten = true; }
  }

  function drawLineMasked(pc, bx, by, lx, ly, lw, lh, prog, alpha) {
    const x0 = lx - 2, x1 = lx + lw + 3, y0 = ly - 3, y1 = ly + lh + 3, lead = lx + (lw + 36) * prog;
    const blit = (ax, bx2, a) => {
      const sx = Math.max(0, (ax - bx) * dpr), sx2 = Math.min(pc.width, (bx2 - bx) * dpr);
      const sy = Math.max(0, (y0 - by) * dpr), sy2 = Math.min(pc.height, (y1 - by) * dpr);
      if (sx2 - sx > 0.5 && sy2 - sy > 0.5) {
        ctx.globalAlpha = a;
        ctx.drawImage(pc, sx, sy, sx2 - sx, sy2 - sy, bx + sx / dpr, by + sy / dpr, (sx2 - sx) / dpr, (sy2 - sy) / dpr);
      }
    };
    const solidEnd = Math.min(x1, lead - 36);
    if (solidEnd > x0) blit(x0, solidEnd, alpha);
    for (let s = 0; s < 6; s++) {
      const a0 = Math.max(x0, lead - 36 + s * 6), a1 = Math.min(x1, a0 + 6);
      if (a1 > a0) { const t = 1 - (s + 0.5) / 6; blit(a0, a1, alpha * t * t * (3 - 2 * t)); }
    }
  }

  function paint(dt) {
    if (!layers) return;
    if (dt > 0) {
      elapsed += dt;
      if (!leaving) {
        wTime += dt * (wTime < goal ? rate : 1); deep += (steps - deep) * (1 - Math.exp(-1.6 * dt));
        if (!allWritten && wTime >= END_T) { allWritten = true; invStart = elapsed; }
        if (asked && allWritten && elapsed - invStart >= STAY) leave();
      } else { leaveT += dt; }
      const damp = 1 - Math.exp(-3.2 * dt); ptrX += (tPtrX - ptrX) * damp; ptrY += (tPtrY - ptrY) * damp;
      const wind = 14 + 9 * Math.sin(elapsed * 0.27) + 4 * Math.sin(elapsed * 0.61);
      for (let i = 0; i < FLAKES; i++) {
        const m = fd[i] === 0 ? 0.45 : fd[i] === 1 ? 0.8 : 1.2;
        fx[i] += (wind * m + Math.sin(elapsed * 0.9 + fp[i]) * 7) * dt; fy[i] += fv[i] * dt;
        if (fx[i] > W + 30) fx[i] -= W + 60; else if (fx[i] < -30) fx[i] += W + 60;
        if (fy[i] > H + 20) { fy[i] -= H + 40; fx[i] = ((fx[i] + W * 0.37) % (W + 60) + (W + 60)) % (W + 60) - 30; }
      }
      for (let i = 0; i < SMOKES; i++) {
        smAge[i] += dt;
        if (smAge[i] >= smLife[i]) { smAge[i] -= smLife[i]; const c = smCh[i] * 2; smx[i] = chimneys[c]; smy[i] = chimneys[c + 1]; }
        else { smx[i] += (smvx[i] + wind * 0.25) * dt; smy[i] += smvy[i] * dt; }
      }
    }
    const lu = leaving ? clamp(leaveT / 3, 0, 1) : 0, le = lu * lu * (3 - 2 * lu);
    const invT = allWritten && !calm ? elapsed - invStart : 0, invMix = allWritten && !calm ? Math.min(1, invT) : 0;
    const rise = (dur, dist) => { const u = clamp(elapsed / dur, 0, 1); return (1 - (1 - (1 - u) ** 3)) * H * dist; };
    const oy0 = rise(4.1, 0.22) + ptrY * 1.5 + (calm ? 0 : Math.sin(elapsed * 0.36) * 1.2) - H * 0.008 * deep;
    const oy1 = rise(4.6, 0.32) + ptrY * 2.5 + (calm ? 0 : Math.sin(elapsed * 0.36 + 0.8) * 1.8) - H * 0.018 * deep;
    const oy2 = rise(5.0, 0.44) + ptrY * 4 + (calm ? 0 : Math.sin(elapsed * 0.36 + 1.6) * 2.4 * (1 - invMix) - 5 * (1 - Math.cos(invT * Math.PI * 0.5)) * invMix) + H * 0.014 * deep;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
    ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, H);
    

    // Far hills layer.
    ctx.save();
    if (le > 0) { const s = 1 + 0.25 * le; ctx.translate(W * 0.5, H * 0.84 + H * 0.02 * le); ctx.scale(s, s); ctx.translate(-W * 0.5, -H * 0.84); }
    ctx.globalAlpha = 1; ctx.drawImage(layers[0], -pad + ptrX * 4, H - baseY + oy0, LW, LH);
    ctx.restore();
    { const r = W * 0.5, g = calm ? 1 : 0.35 + 0.65 * clamp(wTime / END_T, 0, 1); ctx.globalAlpha = 0.2 * g + 0.2 * le; ctx.drawImage(spGlow, W * 0.42 - r, H * 0.93 - r * 0.42 + oy1 * 0.6, r * 2, r * 0.84); }
    ctx.globalAlpha = 1; ctx.fillStyle = haze0; ctx.fillRect(0, H * 0.62, W, H * 0.38);

    // Middle Nuremberg town, warm windows and faint chimney smoke.
    ctx.save();
    if (le > 0) { const s = 1 + 0.5 * le; ctx.translate(W * 0.5, H * 0.84 + H * 0.04 * le); ctx.scale(s, s); ctx.translate(-W * 0.5, -H * 0.84); }
    const tx = -pad + ptrX * 8.5, ty = H - baseY + oy1;
    for (let i = 0; i < SMOKES; i++) {
      const p = smAge[i] / smLife[i], r = 5 + p * 19;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.14;
      ctx.drawImage(spSmoke, tx + smx[i] - r, ty + smy[i] - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1; ctx.drawImage(layers[1], tx, ty, LW, LH);
    if (le > 0) { const r = W * 0.42; ctx.globalAlpha = 0.24 * le; ctx.drawImage(spGlow, W * 0.5 - r, H * 0.88 - r * 0.55, r * 2, r * 1.1); }
    ctx.fillStyle = '#ffe3ad';
    const warm = 1 + 0.6 * le;
    for (let i = 0; i < wins.n; i++) {
      const a = calm ? 1 : clamp((wTime - wins.t[i]) / 0.6, 0, 1); if (a <= 0.01) continue;
      const fl = !calm && wins.f[i] > 0 ? 0.78 + 0.14 * Math.sin(elapsed * wins.f[i] * 3.1 + i) + 0.08 * Math.sin(elapsed * wins.f[i] * 7.3 + i * 2) : 1;
      const x = tx + wins.x[i], y = ty + wins.y[i], w = wins.w[i], h = wins.h[i], gr = Math.max(w, h) * (2.6 + 1.1 * le);
      ctx.globalAlpha = Math.min(1, a * fl * 0.42 * warm); ctx.drawImage(spGlow, x + w * 0.5 - gr, y + h * 0.5 - gr, gr * 2, gr * 2);
      ctx.globalAlpha = Math.min(1, a * fl * 0.92 * warm); ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
    ctx.globalAlpha = 1; ctx.fillStyle = haze1; ctx.fillRect(0, H * 0.72, W, H * 0.28);

    // Near fir wings and fence; on leaving, both halves part to the sides and below.
    const nx = -pad + ptrX * 14, ny = H - baseY + oy2;
    ctx.globalAlpha = 1;
    if (le === 0) {
      ctx.drawImage(layers[2], nx, ny, LW, LH);
    } else {
      const sw = layers[2].width, sh = layers[2].height, hs = sw >> 1, hd = hs / dpr, s = 1 + 0.46 * le;
      ctx.save(); ctx.translate(-W * 0.22 * le, H + H * 0.34 * le); ctx.scale(s, s); ctx.translate(0, -H);
      ctx.drawImage(layers[2], 0, 0, hs, sh, nx, ny, hd, LH); ctx.restore();
      ctx.save(); ctx.translate(W + W * 0.22 * le, H + H * 0.34 * le); ctx.scale(s, s); ctx.translate(-W, -H);
      ctx.drawImage(layers[2], hs, 0, sw - hs, sh, nx + hd, ny, LW - hd, LH); ctx.restore();
    }

    // Path of small lights from bottom middle up to the town once all words are written.
    if (allWritten) {
      const pathFade = leaving ? Math.max(0, 1 - le * 1.4) : 1;
      for (let i = 0; i < 9; i++) {
        const s = i / 8, reveal = calm ? 1 : clamp((invT - s * 0.75) / 0.55, 0, 1); if (reveal <= 0) continue;
        const ph = ((invT / 4 - s * 0.55) % 1 + 1) % 1, pulse = calm ? 0.55 : 0.2 + 0.8 * Math.exp(-(((ph - 0.16) / 0.16) ** 2));
        const px = W * 0.5 + Math.sin(s * Math.PI) * 11 - s * W * 0.015 + ptrX * (12 - s * 5);
        const py = H - 14 - Math.pow(s, 0.82) * H * 0.16 + oy2 * (1 - s * 0.6);
        const rad = (7.5 - s * 3.8) * (0.85 + 0.35 * pulse);
        ctx.globalAlpha = reveal * pulse * 0.62 * pathFade; ctx.drawImage(spGlow, px - rad, py - rad, rad * 2, rad * 2);
        ctx.globalAlpha = reveal * pulse * 0.9 * pathFade; ctx.drawImage(spGold, px - rad * 0.28, py - rad * 0.28, rad * 0.56, rad * 0.56);
      }
    }

    // Words written by falling snow, masked canvas letters, DOM handoff and scattering on leave.
    if (words && !calm) {
      const { canvases, boxes, lines, pts } = words;
      for (let pi = 0; pi < canvases.length; pi++) {
        const bx = boxes[pi * 4], by = boxes[pi * 4 + 1], bw = boxes[pi * 4 + 2], bh = boxes[pi * 4 + 3];
        const pEnd = (P_START[pi] ?? 1.2 + pi * 3.2) + P_DUR;
        if (leaving) {
          setP(pi, 0);
          if (wTime > (P_START[pi] ?? 0)) { const a = Math.max(0, 1 - leaveT / 0.9); if (a > 0.005) { ctx.globalAlpha = a; ctx.drawImage(canvases[pi], bx, by, bw, bh); } }
        } else if (wTime >= pEnd) {
          const cf = clamp((wTime - pEnd) / P_FADE, 0, 1), ca = 1 - cf * cf;
          setP(pi, cf); if (ca > 0.005) { ctx.globalAlpha = ca; ctx.drawImage(canvases[pi], bx, by, bw, bh); }
        } else if (wTime >= (P_START[pi] ?? 0) - 0.05) {
          setP(pi, 0);
          for (let li = 0; li < lines.n; li++) {
            if (lines.pi[li] !== pi) continue;
            const prog = clamp((wTime - lines.t0[li]) / Math.max(0.05, lines.t1[li] - lines.t0[li]), 0, 1);
            if (prog > 0) drawLineMasked(canvases[pi], bx, by, lines.x[li], lines.y[li], lines.w[li], lines.h[li], prog, 1);
          }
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

    air?.draw(performance.now() / 1000, [0.4 + ptrX * 0.03, -0.05 + ptrY * 0.03], (leaving ? Math.max(0, 1 - leaveT / 2.6) : Math.min(1, 0.5 + elapsed)) * 0.9, 0.85);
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
  on(night, 'touchstart', (e) => { if (e.touches.length === 1) { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; touching = true; } }, { passive: true });
  on(night, 'touchmove', (e) => { if (touching && e.touches.length === 1 && Math.hypot(e.touches[0].clientX - touchX, e.touches[0].clientY - touchY) > 24) { touching = false; lastTouch = performance.now(); move(); } }, { passive: true });
  on(night, 'touchend', () => { if (touching) { touching = false; lastTouch = performance.now(); move(); } }, { passive: true });
  on(night, 'click', () => { if (performance.now() - lastTouch < 500 || getSelection()?.toString()) return; move(); });
  on(window, 'keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !KEYS.has(e.key)) return; e.preventDefault(); if (e.key === 'Escape' && !calm) leave(); else move(); });
  on(window, 'pointermove', (e) => { if (e.pointerType !== 'touch' && W && H) { tPtrX = (e.clientX / W) * 2 - 1; tPtrY = (e.clientY / H) * 2 - 1; } }, { passive: true });
  on(window, 'resize', () => { if (!alive || leaving || (Math.abs(innerWidth - W) < 2 && Math.abs(innerHeight - H) < 2)) return; build(true); if (calm) paint(0); });
  on(document, 'visibilitychange', () => {
    if (!alive || calm) return;
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    else { lastNow = 0; if (!raf) raf = requestAnimationFrame(frame); }
  });

  if (!ctx) { showAll(); return { go: move }; }
  build(calm);
  if (calm) paint(0); else if (!document.hidden) raf = requestAnimationFrame(frame);
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (!alive || leaving) return; build(calm || allWritten); if (calm) paint(0); });
  return { go: move };
}
