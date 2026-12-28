import { power } from './power.js';
import { clamp, smooth } from './math.js';

/**
 * @typedef {{stop: AbortController, pending: Set<number>, failed: Set<number>,
 *   queue: number[], center?: number, stride?: number, keep: (i: number) => boolean}} FrameQueue
 * @typedef {{id: string, name: string, base: number, count: number, full: number, through: number,
 *   frames: (ImageBitmap | null)[], request: FrameQueue | null}} Act
 */

// Keep key frames for fast scrolling, plus a short run of full-detail frames
// around the current picture. A turn of the tree need not decode all 120 views.
/** @param {Act} act */
const frameStep = (act) => (act.id === 'versions' && power.width ? 3 : 1);
/** @param {Act} act @param {number} t @param {number} turn */
function frameAt(act, t, turn) {
  if (act.id === 'versions') return (((turn * 12) % act.count) + act.count) % act.count;
  if (act.id === 'story') t = smooth(0.55, 1, t); // the nut stays shut while its story is told
  if (act.id === 'memory') t = clamp(t / 0.6);
  if (act.name === 'chest') t = smooth(0.34, 1, t);
  if (act.id === 'toy') t = 1 - pose(t);
  return clamp(t) * (act.count - 1);
}
/** @param {Act} act @param {number} turn */
export function load(act, turn) {
  if (!act.count) return;
  if (!act.request) {
    if (act.id !== 'versions') act.count = Math.min(act.full, power.frames);
    act.request = {
      stop: new AbortController(),
      pending: new Set(),
      failed: new Set(),
      queue: [],
      keep: () => false,
    };
  }
  const state = act.request,
    stride = frameStep(act),
    center = Math.floor(frameAt(act, act.through, turn) / stride) * stride;
  if (center !== state.center || stride !== state.stride) {
    state.center = center;
    state.stride = stride;
    const ring = act.id === 'versions',
      reach = ring ? 9 : 5,
      keys = ring ? 12 : 8;
    /** @type {Set<number>} */
    const wanted = new Set();
    /** @param {number} i */
    const add = (i) => {
      if (ring) i = (i + act.count) % act.count;
      if (i >= 0 && i < act.count) wanted.add(i);
    };
    add(center);
    for (let d = stride; d <= reach; d += stride) {
      add(center + d);
      add(center - d);
    }
    for (let i = 0; i < act.count; i += keys) add(i);
    if (!ring) add(act.count - 1);
    state.queue = [...wanted].filter((i) => !act.frames[i] && !state.pending.has(i) && !state.failed.has(i));
    // A few extra frames on either side prevent churn when scrolling back a little.
    state.keep = (i) => {
      const d = Math.abs(center - i);
      return wanted.has(i) || (ring ? Math.min(d, act.count - d) : d) <= reach + 4;
    };
    act.frames.forEach((f, i) => {
      if (f && !state.keep(i)) {
        f.close();
        act.frames[i] = null;
      }
    });
  }
  while (state.pending.size < (power.light ? 2 : 4)) {
    const i = state.queue.shift();
    if (i === undefined) break;
    fetchFrame(act, state, i);
  }
}
/** @param {Act} act @param {FrameQueue} state @param {number} i */
async function fetchFrame(act, state, i) {
  const { signal } = state.stop,
    n = act.base + Math.round((i * (act.full - 1)) / Math.max(1, act.count - 1));
  state.pending.add(i);
  try {
    const response = await fetch(`media/${act.name}/${String(n).padStart(3, '0')}.webp`, { signal });
    if (!response.ok) throw Error(response.statusText);
    /** @type {ImageBitmapOptions} */
    const resize = power.width ? { resizeWidth: power.width, resizeQuality: 'medium' } : {};
    const picture = await createImageBitmap(await response.blob(), resize);
    if (signal.aborted || !state.keep(i)) picture.close();
    else act.frames[i] = picture;
  } catch {
    state.failed.add(i);
  } finally {
    // a missing frame is covered by its neighbour
    state.pending.delete(i);
  }
}
/** @param {Act} act */
export function leave(act) {
  if (!act.request) return;
  act.request.stop.abort();
  act.request = null;
  for (const f of act.frames) f?.close();
  act.frames = [];
}
/** @param {Act} act @param {number} i */
const nearest = (act, i) => {
  for (let d = 0; d < act.count; d++) {
    if (act.frames[i - d]) return act.frames[i - d];
    if (act.frames[i + d]) return act.frames[i + d];
  }
  return null;
};
// the frame of a scene, with its neighbour and the way between them
/** @param {Act} act @param {number} t @param {number} turn */
export const still = (act, t, turn) => {
  if (!act.count) return null;
  const f = frameAt(act, t, turn),
    step = frameStep(act),
    i = Math.floor(f / step) * step;
  const next = act.id === 'versions' ? (i + step) % act.count : Math.min(act.count - 1, i + step);
  return [nearest(act, i), nearest(act, next), (f - i) / step];
};
// The toy waits at each of its three poses: the bandaged jaw, the face, the profile that turns away.
/** @param {number} t */
export const pose = (t) => {
  const x = clamp(t) * 2,
    i = Math.min(1, Math.floor(x));
  return (i + smooth(0.16, 0.84, x - i)) / 2;
};
