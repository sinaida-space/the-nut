// @ts-check
/** @param {number} x */
export function clamp(x, low = 0, high = 1) {
  return Math.min(high, Math.max(low, x));
}

/** @param {number} a @param {number} b @param {number} t */
export function mix(a, b, t) {
  return a + (b - a) * t;
}

/** @param {number} t */
export function ease(t) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}

/** Elapsed seconds for eased motion. Start with one nominal frame after rest
 * and limit catch-up after a stall. Both timestamps come from animation frames.
 * @param {number} now
 * @param {number} previous Zero when starting or resuming.
 */
export function frameSeconds(now, previous) {
  return previous ? Math.max(0, Math.min(0.05, (now - previous) / 1000)) : 1 / 60;
}

/** Cubic interpolation. Reversed edges are used for fading out.
 * @param {number} a
 * @param {number} b
 * @param {number} value
 */
export function smooth(a, b, value) {
  return ease((value - a) / (b - a));
}

/** @param {ArrayLike<number>} a @param {ArrayLike<number>} b */
export function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
