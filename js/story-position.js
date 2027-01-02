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
/** @typedef {{ id: string, name: string, beats: ArrayLike<unknown> }} Act */
// The three chests share their pauses. The invitation reuses the stage artwork
// but has no incoming storm, so its five titles move at the regular pace.
/** @param {Act} act */
const marks = (act) => (act.name === 'chest' ? MARKS.chest : MARKS[act.id]);

/** @param {Act} act @param {number} t */
export const place = (act, t) => {
  const m = marks(act);
  if (!m) return t * Math.max(0, act.beats.length - 1);
  const i = Math.max(
      1,
      m.findIndex(([x]) => x >= t),
    ),
    [a, p] = m[i - 1],
    [b, q] = m[i];
  return mix(p, q, clamp((t - a) / (b - a)));
};

// The storm starts this many screens before the chapter and lasts 2.9 screens.
export const approach = 1.12;
export const stormLength = 2.9;

/** Invert the same timing marks used by the camera. Land at the end of a
 * pause, when the picture has given way to the words.
 * @param {Act} act @param {number} index @param {number} height @param {number} viewport
 */
export function beatOffset(act, index, height, viewport) {
  const span = Math.max(0, height - viewport);
  const m = marks(act);
  if (!m) return (span * index) / Math.max(1, act.beats.length - 1);
  const i = m.findIndex(([, beat]) => beat > index);
  if (i < 0) return span;
  const [a, p] = m[i - 1];
  const [b, q] = m[i];
  const offset = span * mix(a, b, (index - p) / (q - p));
  // In narrow desktop windows the chapter is shorter but the storm isn't.
  return act.id === 'stage' && !index
    ? Math.max(offset, Math.ceil(viewport * (stormLength - approach)) + 1)
    : offset;
}
