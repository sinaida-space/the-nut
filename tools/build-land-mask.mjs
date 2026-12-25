// Turns the Natural Earth 1:50m land polygons (public domain) into a packed
// one-bit equirectangular mask, 1440 by 720, used to place the globe's points.
// node tools/build-land-mask.mjs ne_50m_land.geojson data/land.bin
import { readFileSync, writeFileSync } from 'node:fs';
const [src, dst] = process.argv.slice(2);
const W = 1440, H = 720, bits = new Uint8Array((W * H) / 8);
const polys = JSON.parse(readFileSync(src)).features.flatMap((f) =>
  f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]);
for (const rings of polys) {
  for (let y = 0; y < H; y++) {
    const lat = 90 - ((y + 0.5) / H) * 180, xs = [];
    for (const ring of rings)
      for (let i = 1; i < ring.length; i++) {
        const [x0, y0] = ring[i - 1], [x1, y1] = ring[i];
        if (y0 > lat !== y1 > lat) xs.push(x0 + ((lat - y0) / (y1 - y0)) * (x1 - x0));
      }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.ceil(((xs[i] + 180) / 360) * W - 0.5); x < ((xs[i + 1] + 180) / 360) * W - 0.5; x++)
        if (x >= 0 && x < W) bits[(y * W + x) >> 3] |= 1 << (x & 7);
  }
}
writeFileSync(dst, bits);
let on = 0;
for (const b of bits) for (let k = 0; k < 8; k++) on += (b >> k) & 1;
console.log('land share of the map', (on / (W * H)).toFixed(3));
