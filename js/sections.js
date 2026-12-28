// Cache document coordinates for sections in normal flow. A reflow above
// a section (e.g. opening a bookmark) can move it without changing its size.
/** @param {Element} main @param {() => void} redraw */
export function trackSections(main, redraw) {
  /** @type {Map<Element, {top: number, bottom: number, height: number}>} */
  const boxes = new Map();
  function invalidate() {
    boxes.clear();
    redraw();
  }
  const sizes = new ResizeObserver(invalidate);
  for (const section of [main, ...main.children]) sizes.observe(section);
  addEventListener('resize', invalidate);
  document.fonts.ready.then(invalidate);
  /** @param {Element} section */
  function position(section) {
    const saved = boxes.get(section);
    if (saved) return saved;
    const { top, bottom, height } = section.getBoundingClientRect();
    const y = scrollY;
    const box = { top: top + y, bottom: bottom + y, height };
    boxes.set(section, box);
    return box;
  }
  return { position, invalidate };
}
