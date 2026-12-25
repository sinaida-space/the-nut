// Lays the countries of world.json on an equirectangular sheet, 1440 by 720, where every cell holds
// the number of its country in countries.json, and writes the short list that the globe reads.
// node tools/build-stagings-map.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => JSON.parse(readFileSync(`data/${f}.json`)), shapes = read('world').shapes, list = read('countries');
const W = 1440, H = 720, cells = new Uint8Array(W * H), RAD = Math.PI / 180;
// Equal Earth back to longitude and latitude, the reverse of build-country-map.mjs
const A = [1.340264, -0.081106, 0.000893, 0.003796], M = Math.sqrt(3) / 2;
const rise = (t) => t * (A[0] + A[1] * t ** 2 + t ** 6 * (A[2] + A[3] * t ** 2)), slope = (t) => A[0] + 3 * A[1] * t ** 2 + t ** 6 * (7 * A[2] + 9 * A[3] * t ** 2);
const UNIT = 1000 / (2 * Math.PI / (M * A[0])), TOP = rise(Math.asin(M * Math.sin(84 * RAD)));
const onEarth = ([x, y]) => { const h = TOP - y / UNIT; let t = h / A[0]; for (let i = 0; i < 8; i++) t -= (rise(t) - h) / slope(t); return [((x - 500) / UNIT * M * slope(t) / Math.cos(t)) / RAD + 11, Math.asin(Math.max(-1, Math.min(1, Math.sin(t) / M))) / RAD]; };
const put = (x, y, n) => { cells[y * W + ((x % W) + W) % W] = n; };
const lay = (shape, n) => {
  const rings = shape.d.split('M').slice(1).map((r) => r.replace('Z', '').split('L').map((p) => onEarth(p.split(' ').map(Number))));
  for (let y = 0; y < H; y++) {
    const lat = 90 - (y + 0.5) / H * 180, xs = [];
    for (const r of rings) for (let i = 0; i < r.length; i++) { const [x0, y0] = r[i], [x1, y1] = r[(i + 1) % r.length]; if (y0 > lat !== y1 > lat) xs.push(x0 + (lat - y0) / (y1 - y0) * (x1 - x0)); }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil((xs[i] + 180) / 360 * W - 0.5); x < (xs[i + 1] + 180) / 360 * W - 0.5; x++) put(x, y, n);
  }
};
const dot = (shape, n) => { const [lon, lat] = onEarth(shape.at), r = 0.8, c = Math.cos(lat * RAD); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = 90 - (y + 0.5) / H * 180 - lat; if (Math.abs(b) > r) continue; const a = (((x + 0.5) / W * 360 - 180 - lon + 540) % 360 - 180) * c; if (a * a + b * b < r * r) put(x, y, n); } };
list.forEach((c, i) => lay(shapes[c.id], i + 1));
// both states that name Crimea have stagings of their own; the sheet takes no side
lay(shapes.CRIMEA, 254);
list.forEach((c, i) => { if (shapes[c.id].small && c.level !== 'open') dot(shapes[c.id], i + 1); });
// runs: the number, then how many cells, seven bits at a time
const out = []; for (let i = 0; i < cells.length;) { let n = 1; while (i + n < cells.length && cells[i + n] === cells[i]) n++; out.push(cells[i]); let k = n; while (k > 127) { out.push(k & 127 | 128); k >>= 7; } out.push(k); i += n; }
writeFileSync('data/stagings.bin', Uint8Array.from(out));
const SHORT = { USA: 'United States', GBR: 'United Kingdom', KOR: 'South Korea', PRK: 'North Korea', RUS: 'Russia', SYR: 'Syria', VNM: 'Vietnam', LAO: 'Laos', MDA: 'Moldova', TZA: 'Tanzania', NLD: 'Netherlands', COD: 'DR Congo' };
writeFileSync('data/stagings.json', JSON.stringify(list.map((c) => { const at = onEarth(shapes[c.id].at).map((v) => +v.toFixed(1)); return [SHORT[c.id] ?? c.name.replace(/ \(.*\)/, ''), c.level, c.level === 'open' ? '' : [(c.city ?? '').split(/ ?[;/] ?| and /)[0], c.year].filter(Boolean).join(', '), ...at]; })));
const count = {}; for (const c of list) count[c.level] = (count[c.level] ?? 0) + 1; console.log(count, out.length, 'bytes');
