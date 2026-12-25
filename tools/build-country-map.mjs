// Projects Natural Earth countries (public domain, simplified GeoJSON with id and n) into
// SVG paths on the Equal Earth projection, so every country keeps its true share of the map.
// node tools/build-country-map.mjs countries.geojson data/world.json
import { readFileSync, writeFileSync } from 'node:fs';
const [src, dst] = process.argv.slice(2);
const A = [1.340264, -0.081106, 0.000893, 0.003796], M = Math.sqrt(3) / 2, W = 1000;
const raw = (lon, lat) => {
  const t = Math.asin(M * Math.sin((lat * Math.PI) / 180)), t2 = t * t, t6 = t2 ** 3;
  const x = ((lon - 11) * Math.PI) / 180;
  return [(x * Math.cos(t)) / (M * (A[0] + 3 * A[1] * t2 + t6 * (7 * A[2] + 9 * A[3] * t2))), t * (A[0] + A[1] * t2 + t6 * (A[2] + A[3] * t2))];
};
const reach = raw(191, 0)[0], k = W / (2 * reach), top = raw(0, 84)[1];
const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const out = {}, biggest = {};
let low = 0;
for (const f of JSON.parse(readFileSync(src)).features) {
  if (!f.geometry) continue;
  const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates];
  // islands that share a country's code join it
  const id = f.properties.id;
  let d = out[id]?.d ?? '', big = biggest[id]?.big ?? 0, at = biggest[id]?.at ?? null, whole = biggest[id]?.whole ?? 0;
  for (const rings of polys) for (const [i, ring] of rings.entries()) {
    // the map is cut at 169 W: a shape that lies past the cut moves to the other side as one piece
    const mid = ring.reduce((s, p) => s + p[0], 0) / ring.length, shift = mid < -169 ? 360 : 0;
    const pts = ring.map(([a, b]) => { const p = raw(a + shift, b); return [(p[0] + reach) * k, (top - p[1]) * k]; });
    const size = Math.abs(area(pts));
    if (i === 0) whole += size;
    if (i === 0 && size > big) {
      big = size;
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      at = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    }
    if (size < 0.02 && polys.length > 1) continue;
    for (const p of pts) low = Math.max(low, p[1]);
    d += 'M' + pts.map((p) => p.map((v) => +v.toFixed(1)).join(' ')).join('L') + 'Z';
  }
  // too small to see or touch: the map marks it with a dot
  biggest[id] = { big, at, whole };
  out[id] = { d, at: at.map((v) => +v.toFixed(1)), ...(whole < 9 ? { small: true } : {}) };
}
writeFileSync(dst, JSON.stringify({ w: W, h: Math.ceil(low) + 4, shapes: out }));
console.log(Object.keys(out).length, 'shapes, height', Math.ceil(low) + 4);
