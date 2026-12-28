import { clamp, mix } from './math.js';

// Where a chapter is in its own scenes: 0 at the first, 1 at the second. Some of them stop between two titles, when the picture speaks.
/** @type {Record<string, [number, number][]>} */
const MARKS = {
  chest: [
    [0, 0],
    [0.4, 0.15],
    [0.62, 0.5],
    [1, 0.5],
  ],
  memory: [
    [0, 0],
    [0.3, 1],
    [0.46, 1.17],
    [0.55, 1.5],
    [0.64, 1.85],
    [0.78, 2.15],
    [0.84, 2.5],
    [1, 2.5],
  ],
  // the first words wait until the eye has come in through the window
  stage: [
    [0, 0],
    [0.21, 0],
    [0.42, 1],
    [1, 4],
  ],
  papers: [
    [0, 0],
    [0.17, 0.16],
    [0.27, 0.5],
    [0.6, 0.5],
    [0.69, 0.85],
    [0.8, 1.15],
    [0.91, 1.85],
    [1, 2],
  ],
};
/** @param {{ id: string, name: string, beats: ArrayLike<unknown> }} act @param {number} t */
export const place = (act, t) => {
  const m = MARKS[act.id] ?? MARKS[act.name];
  if (!m) return t * Math.max(0, act.beats.length - 1);
  const i = Math.max(
      1,
      m.findIndex(([x]) => x >= t),
    ),
    [a, p] = m[i - 1],
    [b, q] = m[i];
  return mix(p, q, clamp((t - a) / (b - a)));
};
