import assert from 'node:assert/strict';
import test from 'node:test';

// A page of plain numbers stands in for the browser, so the wheel can be turned by hand.
class Element {
  scrollTop = 0;
  scrollHeight = 10000;
  clientHeight = 800;
  isConnected = true;
  classList = { toggle() {} };
  scrollTo({ top }) {
    this.scrollTop = top;
  }
}
const page = new Element();
const body = new Element();
let wheel;
let next;
Object.assign(globalThis, {
  Element,
  document: { scrollingElement: page, documentElement: page, body, addEventListener() {} },
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  getComputedStyle: () => ({ overflowY: 'visible' }),
  screen: { width: 1440, height: 900 },
  innerHeight: 800,
  innerWidth: 1440,
  addEventListener: (type, fn) => {
    if (type === 'wheel') wheel = fn;
  },
  requestAnimationFrame: (fn) => {
    next = fn;
    return 1;
  },
});
await import('../js/glide.js');

function run(pushes, frames = 200) {
  page.scrollTop = 5000;
  const path = [5000];
  for (let i = 0; i < frames; i++) {
    if (pushes[i]) {
      wheel({
        deltaX: 0,
        deltaY: pushes[i],
        deltaMode: 0,
        cancelable: true,
        target: page,
        preventDefault() {},
      });
    }
    const step = next;
    next = null;
    step?.(1000 + (i * 1000) / 60);
    path.push(page.scrollTop);
  }
  return path;
}
const steps = (path) => path.slice(1).map((y, i) => y - path[i]);

test('one push gathers speed, settles and never turns round', () => {
  const path = run([400]);
  const speed = steps(path);
  const top = speed.indexOf(Math.max(...speed));
  assert.equal(path.at(-1), 5400);
  assert.ok(speed.every((v) => v >= 0));
  assert.ok(top > 3 && speed[0] < speed[top] / 3);
});

test('a slip of the trackpad does not send the page back', () => {
  const pushes = [...Array(14).fill(40), -1, -2, 0, 20, -1];
  assert.ok(steps(run(pushes)).every((v) => v > -0.5));
});

test('turning back answers at once', () => {
  const path = run([...Array(14).fill(40), -100]);
  assert.ok(
    steps(path)
      .slice(14)
      .every((v) => v <= 0),
  );
});
