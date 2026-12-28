// This dependency graph is only needed for a moving, wide-screen story.
import { AIRS, PALETTES } from './dream.js';
import { lens } from './camera.js';
import { quiet } from './power.js';
import { smooth } from './math.js';
import { place } from './story-position.js';
import { pose } from './story-frames.js';

export { dream } from './dream.js';
export { drawingClock } from './frames.js';
export { scenery } from './story-scenes.js';
export { line } from './camera.js';
export { veil } from './veil.js';
export { load, leave, still } from './story-frames.js';

// words keep the left third of a wide screen, so the picture steps to the right
const ASIDE = { story: 0.19, tale: 0.21, memory: 0.17, school: 0.21, cities: 0.17 };
// how a scene is shown at a moment of its own time
export function shot(act, t, now, dt, step, { canvas, globe, ease, touched }) {
  const wide = canvas.clientWidth / canvas.clientHeight,
    calm = quiet.matches,
    ice = ['frost', 'candles', 'orbit', 'toy'].includes(act.name),
    cloth = act.name === 'tulle';
  const look = {
    fog: 0,
    own: ice ? 1 : 0,
    drift: t,
    ball: null,
    stage: null,
    ribbon: act.id === 'change' ? 1 : 0,
    tint: PALETTES[act.id === 'change' ? 'satin' : 'tulle'],
    aside:
      act.id === 'toy'
        ? 0.2 - 0.12 * pose(t)
        : (ASIDE[act.id] ?? 0) * (act.id === 'story' ? smooth(0.05, 0.22, t) : 1),
    pan: act.id === 'versions' ? 0.17 : 0,
    soft: act.id === 'versions' ? -0.3 : act.id === 'toy' ? 0.1 : 0.5,
  };
  look.air =
    act.id === 'waltz'
      ? AIRS.waltz.map((v, i) => v + (AIRS.bloom[i] - v) * smooth(0.46, 0.64, t))
      : (AIRS[['orbit', 'toy'].includes(act.name) ? 'candles' : act.name] ?? AIRS.frost);
  // each thing starts far away and ends too close
  look.zoom = cloth
    ? 0.88 + 0.2 * t
    : act.id === 'versions'
      ? 1.06
      : calm
        ? 1
        : act.id === 'story'
          ? 0.74 + 0.4 * t
          : act.id === 'waltz'
            ? 1.1
            : act.id === 'toy'
              ? 1.02
              : ice
                ? 1.12
                : 0.84 + 0.55 * t;
  // the words and the picture share one camera
  if (act.cams?.length > 1) {
    const [x, y, z] = lens(
      calm
        ? [act.cams[Math.min(act.cams.length - 1, Math.max(0, Math.round(place(act, t)) || 0))]]
        : act.cams,
      calm ? 0 : place(act, act.eased),
      act.seed,
    );
    look.aside = x;
    look.lift = y;
    look.zoom = z * (act.id === 'story' ? 0.9 : 1);
    look.dolly = Math.max(-0.06, z - 1.02);
    look.track = x * 0.4;
  }
  if (wide < 1 && innerWidth > 760 && ['tale', 'school', 'cities'].includes(act.id)) look.zoom *= 0.72; // an upright tablet keeps the words clear of the light
  if (act.name === 'chest') Object.assign(look, { aside: 0, lift: 0, zoom: 1, soft: -0.3, own: 1 });
  // without a mouse the lamp wanders by itself
  if (act.name === 'stage')
    look.stage = [
      act.id === 'stage' ? t : 0.8 * (1 - smooth(0.25, 0.8, t)),
      ...(calm ? [0, 0] : touched ? ease : [0.55 * Math.sin(now / 3100), 0.25 * Math.sin(now / 2300)]),
    ];
  if (act.name === 'earth') {
    const g = calm ? 1 : globe.through,
      up = smooth(0, 0.4, g),
      back = smooth(0.42, 0.74, g),
      tall = wide < 0.9;
    const near = [0, -1.95 + 0.62 * up, 1.5],
      rest = tall ? [0, 0.215, 0.405 * wide] : [0.17 * wide, 0.02, 0.385];
    globe.close += ((globe.want ? 1.05 : 1) - globe.close) * step(3);
    look.ball = near.map((v, i) => v + (rest[i] * (i === 2 ? globe.close : 1) - v) * back);
    if (globe.want) globe.turn = globe.turn.map((v, i) => v + (globe.want[i] - v) * step(4.5));
    else if (!calm) globe.turn[0] -= 0.066 * dt * globe.spin;
    look.turn = globe.turn;
    globe.stir +=
      ((globe.want && now - globe.lit < 900 ? 0.8 : 0.08) - globe.stir) *
      step(globe.want && now - globe.lit < 900 ? 3 : 0.5);
    globe.whirl += calm ? 0 : globe.stir * dt * 0.9;
    look.stir = calm ? [0, 0] : [globe.whirl, globe.stir];
    look.mark = globe.mark ? [...globe.mark, back * smooth(0, 700, now - globe.lit)] : [0, 0, 1, 0];
  }
  return look;
}
