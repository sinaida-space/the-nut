import assert from 'node:assert/strict';
import test from 'node:test';
import { approach, beatOffset, place, stormLength } from '../js/story-position.js';

test('each keyboard stop lands on its own title, including the pauses in the film', () => {
  for (const [id, name, stops] of [
    ['memory', 'candles', [0, 0.3, 0.71]],
    ['stage', 'stage', [0.21, 0.42, 0.42 + 0.58 / 3, 0.42 + 1.16 / 3, 1]],
    ['papers', 'frost', [0, 0.745, 1]],
    ['invitation', 'stage', [0, 0.25, 0.5, 0.75, 1]],
    ['chest-2', 'chest', [0]],
    ['toy', 'toy', [0, 0.5, 1]],
  ]) {
    const act = { id, name, beats: stops };
    for (const [index, stop] of stops.entries()) {
      const progress = beatOffset(act, index, 10600, 1000) / 9600;
      assert.ok(Math.abs(progress - stop) < 1e-8, `${id} title ${index}`);
      assert.ok(Math.abs(place(act, progress) - index) < 1e-8, `${id} landed between titles`);
    }
  }
});

test('the first stage title clears the storm in narrow and wide desktop windows', () => {
  const stage = { id: 'stage', name: 'stage', beats: Array(5) };
  for (const viewport of [560, 613, 720, 768, 1024]) {
    for (const height of [8.4 * viewport, 10.6 * viewport]) {
      const offset = Math.round(beatOffset(stage, 0, height, viewport));
      assert.ok(offset > (stormLength - approach) * viewport);
      assert.ok(place(stage, offset / (height - viewport)) < 0.19);
    }
  }
});
