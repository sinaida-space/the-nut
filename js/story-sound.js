// The entrance and the volume panel use one player. Its audio context is
// first opened in the click handler, before any asynchronous imports.
import { sound } from './sound.js';
import { volumeControl } from './volume.js';
import { keep } from './entry-state.js';

export const hall = sound({ first: 'overture', stay: true });
hall.style('record');

export const voice = volumeControl(
  {
    get on() {
      return hall.on;
    },
    get volume() {
      return hall.volume;
    },
    set(want, volume) {
      hall.setVolume(volume);
      if (want !== hall.on) ring(want);
    },
  },
  { button: document.getElementById('sound') },
);

// Sampling from the programme leaves the visitor's entrance choice alone.
export function ring(want, trial = false) {
  hall.set(want);
  if (!trial) keep.set(want ? 'sound' : 'silence');
  voice.sync();
}
