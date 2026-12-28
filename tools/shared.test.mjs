import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, cross, ease, frameSeconds, mix, smooth } from '../js/math.js';
import { drawingClock } from '../js/frames.js';
import { place } from '../js/story-position.js';
import { withLocations } from '../js/program.js';

test('motion starts forward, follows frame time and limits catch-up', () => {
  assert.equal(frameSeconds(4000, 0), 1 / 60);
  assert.equal(frameSeconds(4008, 4000), 0.008);
  assert.equal(frameSeconds(4008, 4012), 0);
  assert.equal(frameSeconds(4500, 4008), 0.05);
});

test('idle drawings follow elapsed time without slowing the display measurement', () => {
  for (const hz of [20, 30, 60, 90, 120, 144]) {
    const clock = drawingClock(new EventTarget());
    let frames = 0;
    for (let i = 0; i < hz * 3; i++) {
      if (clock.due(1000 + (i * 1000) / hz)) frames++;
    }
    assert.equal(frames, 3 * Math.min(30, hz));
    assert.ok(Math.abs(clock.interval - 1000 / hz) < 0.001);
    assert.ok(clock.due(9000));
    assert.equal(clock.due(9008), false);
    assert.ok(clock.due(9016, true));
  }
});

test('input and returning to a tab allow a draw on the very next tick', () => {
  for (const type of [
    'scroll',
    'wheel',
    'resize',
    'pointermove',
    'pointerdown',
    'keydown',
    'visibilitychange',
  ]) {
    const events = new EventTarget();
    const clock = drawingClock(events);
    const t = performance.now() + 100;
    assert.ok(clock.due(t));
    assert.equal(clock.due(t + 8), false);
    events.dispatchEvent(new Event(type));
    assert.ok(clock.due(t + 16));
    assert.ok(clock.due(t + 24));
    assert.ok(clock.due(t + 1500));
    assert.equal(clock.due(t + 1508), false);
  }
});

test('movement is clamped, including reversed fades', () => {
  assert.equal(clamp(-4, -2, 8), -2);
  assert.equal(clamp(9, -2, 8), 8);
  assert.equal(mix(4, 2, 1.5), 1);
  assert.equal(ease(0.25), 0.15625);
  assert.deepEqual(
    [-1, 0, 0.5, 1, 2].map((x) => smooth(0, 1, x)),
    [0, 0, 0.5, 1, 1],
  );
  assert.equal(smooth(1, 0, 0.25), 0.84375);
  assert.deepEqual(cross([1, 0, 0], [0, 1, 0]), [0, 0, 1]);
});

test('a scene can pause between titles or move uniformly through its beats', () => {
  const act = { id: 'memory', name: 'candles', beats: [0, 1, 2, 3] };
  assert.equal(place(act, 0.9), 2.5);
  assert.equal(place({ ...act, id: 'chest-2', name: 'chest' }, 0.9), 0.5);
  assert.equal(place({ ...act, id: 'story' }, 0.5), 1.5);
});

function context(fail) {
  const deleted = [];
  return {
    deleted,
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    ACTIVE_UNIFORMS: 3,
    LINK_STATUS: 4,
    createProgram: () => 'program',
    createShader: (kind) => kind,
    shaderSource() {},
    compileShader() {},
    attachShader() {},
    linkProgram() {},
    getShaderParameter: (s) => s !== fail,
    getProgramParameter: (p, key) => (key === 3 ? 1 : fail !== 4),
    getActiveUniform: () => ({ name: 'lights[0]' }),
    getUniformLocation: (p, name) => name,
    getShaderInfoLog: () => 'compile',
    getProgramInfoLog: () => 'link',
    deleteShader: (shader) => deleted.push(shader),
    deleteProgram: (program) => deleted.push(program),
  };
}

test('linking shares array uniforms and releases intermediate shader handles', () => {
  const gl = context();
  const { p, at } = withLocations(gl, 'v', 'f');
  assert.equal(p, 'program');
  assert.equal(at.lights, 'lights[0]');
  assert.deepEqual(gl.deleted, [1, 2]);
});

test('both compilation and link errors release incomplete programs', () => {
  for (const fail of [1, 2, 4]) {
    const gl = context(fail);
    assert.throws(() => withLocations(gl, 'v', 'f'), fail === 4 ? /link/ : /compile/);
    assert.deepEqual(gl.deleted, fail === 1 ? [1, 'program'] : [1, 2, 'program']);
  }
});
