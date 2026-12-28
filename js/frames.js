// One clock per scene. Keep listening on every animation frame so the very
// next one can follow the reader, even on a high-refresh display.
/** @param {EventTarget} [events] */
export function drawingClock(events = window) {
  const period = 1000 / 30;
  let activeUntil = 0,
    previous = 0,
    next = 0;
  const wake = () => {
    activeUntil = performance.now() + 900;
  };
  // Capture scroll inside reading panels as well as on the document.
  for (const type of [
    'scroll',
    'wheel',
    'resize',
    'pointermove',
    'pointerdown',
    'keydown',
    'visibilitychange',
  ])
    events.addEventListener(type, wake, { capture: true, passive: true });

  return {
    // Adaptive resolution needs the display interval. Deliberately skipped
    // draws must never make a fast device look slow.
    interval: 1000 / 60,
    /** @param {number} now */
    due(now, busy = false) {
      this.interval = previous ? Math.min(100, now - previous) : 1000 / 60;
      previous = now;
      if (busy || now < activeUntil || now >= next + period) next = now;
      else if (now < next - 1) return false;
      // Carry fractional frames across ticks, including at 90 and 144 Hz.
      next += period;
      return true;
    },
  };
}
