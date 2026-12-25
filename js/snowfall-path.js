// One crystal, its branches, the snow, the Earth: where everything stands at every moment of the scroll.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, k) => a + (b - a) * k;
// a curve through [t, value] pairs that never overshoots
const track = (...keys) => {
  const n = keys.length, d = keys.slice(1).map((k, i) => (k[1] - keys[i][1]) / (k[0] - keys[i][0]));
  const m = keys.map((_, i) => (i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])));
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], x = (t - keys[i][0]) / h, y = x * x, z = y * x;
    return (2 * z - 3 * y + 1) * keys[i][1] + (z - 2 * y + x) * h * m[i] + (3 * y - 2 * z) * keys[i + 1][1] + (z - y) * h * m[i + 1];
  };
};

// stagings with a year and a town; the first six stand at the six corners of the plate
export const EARLY = [
  { year: 1908, city: 'Prague', at: [14.4, 50.1] }, { year: 1928, city: 'Buenos Aires', note: 'the snowflakes', at: [-58.4, -34.6] }, { year: 1934, city: 'Leningrad', at: [30.3, 59.9] },
  { year: 1934, city: 'London', at: [-0.1, 51.5] }, { year: 1944, city: 'San Francisco', at: [-122.4, 37.8] }, { year: 1953, city: 'Tokyo', at: [139.7, 35.7] },
];
export const HOME = { year: 1892, city: 'St Petersburg', at: [30.3, 59.9] };
export const NEW_YORK = { year: 1954, city: 'New York', at: [-74, 40.8] };
export const LATER = [
  { year: 1966, city: 'Moscow', at: [37.6, 55.8] }, { year: 1969, city: 'Milan', at: [9.2, 45.5] }, { year: 1974, city: 'Rio de Janeiro', at: [-43.2, -22.9] }, { year: 1976, city: 'Manila', at: [121, 14.6] },
  { year: 1980, city: 'Mexico City', at: [-99.1, 19.4] }, { year: 1985, city: 'Paris', at: [2.35, 48.9] }, { year: 1986, city: 'Seoul', at: [127, 37.6] }, { year: 1993, city: 'Cairo', at: [31.2, 30] },
  { year: 2000, city: 'Beijing', at: [116.4, 39.9] }, { year: 2004, city: 'San José', at: [-84.1, 9.9] }, { year: 2008, city: 'Johannesburg', at: [28, -26.2] }, { year: 2011, city: 'Bengaluru', at: [77.6, 13] },
  { year: 2016, city: 'Honolulu', at: [-157.9, 21.3] }, { year: 2025, city: 'Wellington', at: [174.8, -41.3] },
];
// moments that the sound and the words share
export const CUT = { crack: 0.065, core: 0.2, early: 0.235, each: 0.036, hush: 0.455, burst: 0.505, full: 0.63, snow: 0.7, fall: 0.76, earth: 0.86 };
export const when = (i) => CUT.early + CUT.each * i;
export const STILLS = [0, 0.12, 0.447, 0.53, 0.585, 0.66, 0.74, 0.83, 0.92, 1];

const split = track([0.05, 0], [0.075, 0.07], [0.1, 0.12], [0.2, 0.86], [0.235, 1]);
const far = track([0, 1.24], [0.06, 1.12], [0.2, 0.86], [0.245, 0.8], [0.44, 1.18], [0.5, 1.0], [0.545, 1.42], [0.61, 2.7], [0.7, 3.6], [0.76, 5.4], [0.83, 15], [0.88, 60]);
const lean = track([0, 34], [0.07, 22], [0.2, 40], [0.45, 14], [0.5, 4], [0.6, 26], [0.72, 48], [0.8, 20]);
const swing = track([0, -26], [0.2, 18], [0.45, -10], [0.5, 0], [0.62, 24], [0.76, -16], [0.85, 0]);
const spin = track([0, 60], [0.2, 84], [0.44, 90], [0.5, 90], [0.64, 128], [0.86, 190]);
const plate = track([0.19, 0.075], [0.3, 0.13], [0.42, 0.205], [0.5, 0.225]);
const rush = track([0.503, 0], [0.522, 0.3], [0.56, 0.78], [0.62, 1]);
// the lamps of the house: full for the first night, low through the quiet years, up again in 1954
const house = track([0, 1], [0.09, 1], [0.2, 0.3], [0.45, 0.12], [0.5, 0.12], [0.52, 1], [0.62, 0.8], [0.74, 0]), heart = track([0, 1], [0.06, 1.3], [0.09, 2.6], [0.14, 1], [0.24, 0.7]);
const kids = track([0.53, 0], [0.62, 1]), swarm = track([0.6, 0], [0.76, 1]), drop = track([0.6, 0], [0.7, 0.5], [0.76, 2.2], [0.84, 9], [0.92, 13], [1, 14.5]);
const cover = track([0.8, 0], [0.86, 0.2], [0.95, 0.86], [1, 1]);

export function story(t, version, ratio) {
  const narrow = ratio < 1 ? mix(1, 0.86 / ratio, 0.72) : 1, two = version === 2;
  // the arms wake one after another, each a little longer or shorter than its neighbour
  const reach = [0.29, 0.25, 0.32, 0.28, 0.335, 0.27], arms = reach.map((r, i) => { const a = smooth(when(i), when(i) + 0.05, t); return mix(mix(plate(t), r, a * smooth(0.22, 0.4, t)), 1, rush(t)); });
  const s = { t, split: split(t), dist: far(t) * narrow, lean: lean(t), swing: swing(t), spin: spin(t), arms, burst: rush(t), blast: (t - 0.503) / 0.085, flare: 1.6 * Math.exp(-(((t - 0.512) / 0.012) ** 2)), kids: kids(t), swarm: swarm(t), drop: drop(t), cover: cover(t), night: smooth(0.72, 0.84, t), house: two ? 0 : house(t), heart: heart(t), grown: two ? 0 : smooth(0.185, 0.215, t), body: 1 - smooth(0.845, 0.875, t), seeds: [] };
  const wide = Math.min(1, ratio * 1.05);
  // the Earth rises as a long edge, then the eye backs away until the whole ball hangs in the snow
  const up = smooth(0.755, 0.885, t), r = mix(3.4, 0.385 * wide, Math.pow(up, 0.55));
  s.ball = { show: smooth(0.75, 0.79, t), r, x: ratio > 1.15 ? mix(0, 0.2, smooth(0.86, 0.93, t)) : 0, y: mix(-0.62 - 3.4, ratio > 1.15 ? 0.0 : 0.12, Math.pow(up, 0.55)), turn: -74 + 40 - 40 * smooth(0.78, 0.87, t) - 230 * smooth(0.87, 1.04, t), tip: mix(8, 24, up) };
  if (two) {
    // the frost grows on the globe itself: the crystal breaks above it and every town freezes in its turn
    const down = smooth(0.1, 0.215, t), back = smooth(0.5, 0.64, t);
    s.ball = { show: 1, r: mix(mix(1.7, 0.62 * wide, down), 0.385 * wide, back), x: ratio > 1.15 ? 0.2 * down : 0, y: mix(mix(-2.02, ratio > 1.15 ? 0 : 0.1, down), ratio > 1.15 ? 0 : 0.12, back), turn: track([0, 62], [0.215, 24], [0.25, 10], [0.29, -52], [0.33, 12], [0.365, -4], [0.4, -118], [0.44, -214], [0.495, -92], [0.55, -80], [1, -440])(t), tip: track([0, 20], [0.215, 40], [0.25, 36], [0.29, -16], [0.33, 40], [0.365, 40], [0.4, 28], [0.5, 32], [0.7, 18], [1, 14])(t) };
    s.dist = (1.24 + 3.5 * smooth(0.06, 0.24, t)) * narrow; s.lift = mix(0.17, 0.9, down) ; s.body = 1 - smooth(0.15, 0.2, t); s.kids = 0; s.swarm = 0.55 * smooth(0.55, 0.8, t); s.drop = 3 * smooth(0.5, 1, t); s.night = 1;
    // before New York every town stays a small plate, afterwards it branches too
    const seed = (p, from, size, long = 0.07, shy = 1) => s.seeds.push({ at: p.at, size, grow: shy * smooth(from, from + long, t) + (1 - shy) * smooth(0.545, 0.64, t) });
    seed(HOME, 0.2, 0.36, 0.05, 0.4); EARLY.forEach((p, i) => seed(p, when(i), 0.34 + 0.06 * (i % 3), 0.05, 0.4));
    seed(NEW_YORK, CUT.burst - 0.004, 2.15, 0.155); LATER.forEach((p, i) => seed(p, 0.575 + i * 0.012, 0.42 + 0.12 * (i % 3), 0.09));
    s.cover = track([0.7, 0], [0.8, 0.45], [0.94, 1])(t);
  } else { s.lift = 0; s.seeds.push({ at: NEW_YORK.at, size: 0.36, grow: smooth(0.84, 0.88, t) }); [HOME, ...EARLY, ...LATER].forEach((p, i) => s.seeds.push({ at: p.at, size: 0.001, grow: 0.2 * smooth(0.87 + i * 0.003, 0.9 + i * 0.003, t) })); }
  return s;
}
