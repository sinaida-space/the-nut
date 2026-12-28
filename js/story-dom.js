/** @param {string} s @param {ParentNode} [from] */
export const $ = (s, from = document) => from.querySelector(s);
/** @param {string} s @param {ParentNode} [from] */
export const $$ = (s, from = document) => [...from.querySelectorAll(s)];
/** @param {string} tag @param {Record<string, unknown>} [props] @param {...(string | Node)} kids */
export const make = (tag, props = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
};

// Reset every title, then measure the unscaled lines in a single layout pass.
// The measurements are local to the hold, so scrolling never invalidates them.
export function fitTitles() {
  const width = innerWidth,
    height = innerHeight;
  const sets = [];
  for (const beat of $$('.beat.set')) {
    const say = $('.say', beat);
    if (say instanceof HTMLElement)
      sets.push({ say, lines: $$('.l', beat).filter((line) => line instanceof HTMLElement) });
  }
  for (const { say, lines } of sets) {
    say.style.removeProperty('--room');
    for (const el of lines) {
      el.style.removeProperty('--g');
      el.style.marginInline = '';
    }
  }
  if (width <= 760 || height <= 520) return;
  const tall = width <= height;
  /** @param {HTMLElement} el @param {number} factor */
  const measure = (el, factor) => ({
    el,
    floor: el.dataset.plane === 'floor',
    x: el.dataset.plane === 'floor' ? width * 0.045 : el.offsetLeft,
    y: el.offsetTop,
    w: Math.max(1, el.offsetWidth),
    h: el.offsetHeight * factor,
  });
  const boxes = sets.map(({ say, lines }) => [
    measure(say, 1),
    ...lines.map((el) => measure(el, tall ? 1.35 : 1)),
  ]);
  /** @typedef {ReturnType<typeof measure>} Box */
  /** @param {Box} a @param {Box} b */
  const overlaps = (a, b) => b.y < a.y + a.h && a.y < b.y + b.h;
  for (const all of boxes) {
    const [text, ...lines] = all;
    if (!tall) {
      const right = text.x + text.w;
      for (const line of lines) {
        if (!overlaps(text, line)) continue;
        if (line.floor) {
          if (text.x < width * 0.3 && right > (width - line.w * 1.12) / 2)
            line.el.style.marginInline = Math.round(right + line.w * 0.08) + 'px auto';
          continue;
        }
        if (line.x >= right || line.x + line.w <= text.x) continue;
        // Keep the title anchored. It can fit either above or beside the paragraph.
        const gap = width * 0.015;
        const scale = Math.max((text.x - line.x - gap) / line.w, (text.y - line.y - gap) / line.h);
        line.el.style.setProperty('--g', Math.max(0.55, scale).toFixed(3));
      }
      continue;
    }
    // On an upright tablet each title grows until it meets its neighbour.
    /** @param {Box} a */
    const free = (a) =>
      Math.min(
        width * 0.955,
        ...all.filter((b) => b !== a && b.x > a.x + 4 && overlaps(a, b)).map((b) => b.x - width * 0.025),
      ) - a.x;
    text.el.style.setProperty('--room', Math.max(width * 0.24, free(text)).toFixed(0) + 'px');
    for (const line of lines) {
      if (!line.floor || text.x >= width * 0.4 || !overlaps(text, line)) continue;
      line.x = width * 0.41;
      line.w *= 1.12;
      line.el.style.marginInline = Math.round(line.x) + 'px auto';
    }
    for (const line of lines)
      line.el.style.setProperty('--g', Math.min(1.4, Math.max(0.5, free(line) / line.w)).toFixed(3));
  }
}
