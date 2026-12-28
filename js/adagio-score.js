// P. I. Tchaikovsky, Casse-noisette, op. 71, no. 14, Andante maestoso.
// P. Jurgenson, Moscow, 1892 (plate 17668 XIV), first-edition engraving.
// https://www.themorgan.org/music-manuscripts-and-printed-music/87036
// Read in the Broude Brothers reprint (B.B. 47), IMSLP #3572, PDF pp. 1–5, 15–21.
// https://s9.imslp.org/files/imglnks/usimg/1/15/IMSLP03572-Nutcracker_-_15_%28to_pg._445%29.pdf
//
// Four voices for the site's synthesizer. Pitches sound at concert pitch.
// Chord spacing, octave doublings, releases and the short ending are our choices.
// The bar numbers count from the first harp entry on printed p. 418.
import { hertz } from './score.js';

const note = (at, long, pitches) => ({ at, long, notes: pitches.split('+').map(hertz) });
const run = (at, step, pitches) => pitches.split(' ').map((p, i) => note(at + i * step, step, p));
const octave = (pitch, delta) => pitch.slice(0, -1) + (+pitch.at(-1) + delta);
const doubled = p => p + '+' + octave(p, 1);
const empty = () => ({ lead: [], inner: [], bass: [], reply: [] });

// Page 419. Head 5 continues the previous note. The final attack is on the
// next downbeat, so the passage and the lighting share one timing table.
export const BEATS = [0, 1, 1.5, 2, 2.5, 3, 3.5, 3.75, 4];
export const HEAD = [0, 1, 2, 3, 4, 6, 7, 8];
export const LONG = BEATS.map((beat, i) => i === 8 ? 1.5 : BEATS[i + 1] - beat);
const descent = (pitches, voice = p => p) => {
  const starts = HEAD.map(i => BEATS[i]);
  return pitches.split(' ').map((p, i) => note(starts[i], starts[i + 1] - starts[i], voice(p)));
};
const first = 'G4 F#4 E4 D4 C4 B3 A3';
const second = 'E4 D4 C4 B3 A3 G3 F#3';

// Each half-bar combines a sweep of harp I with a plucked chord and the bass.
// For the regular sextuplets read the seven rising notes, then retrace five.
function harp(pitches, chord, bass) {
  const up = pitches.split(' ');
  const wave = up.length === 7 ? up.concat(up.slice(1, 6).reverse()).join(' ') : pitches;
  return { wave, chord, bass };
}
const tonic = harp('D3 G3 B3 D4 G4 B4 D5', 'D3+G3+B3+D4', 'G2');
const minor = harp('E3 G3 B3 E4 G4 B4 E5', 'E3+G3+B3+E4', 'E2');
const sixth = harp('C3 A3 C4 E4 A4 C5 E5', 'C3+A3+C4+E4', 'C2');
const dominant = harp('D3 F#3 A3 D4 F#4 A4 D5', 'D3+F#3+A3+D4', 'D2');
const pedal = { ...dominant, bass: 'G2' };
const subdominant = harp('E3 A3 C4 E4 A4 C5 E5', 'E3+A3+C4+E4', 'E2');
function openingBar(a, b, lead = [], reply = []) {
  const bar = { ...empty(), lead, reply };
  for (const [at, part] of [[0, a], [2, b]]) {
    bar.inner.push(note(at, 0.4, part.chord), ...run(at, 1 / 6, part.wave));
    bar.bass.push(note(at, 0.9, part.bass));
  }
  return bar;
}
const cadence = (root, turn, pickup) => [
  ...(turn ? [note(0, 0.75, root), note(0.75, 0.25, turn), note(1, 1, root)] : [note(0, 1.5, root)]),
  ...run(3, 0.5, pickup),
];
const turn = (at, pitch, neighbours) => [note(at, 1.5, pitch), ...run(at + 1.5, 1 / 8, neighbours)];
const answer = pitches => pitches.split(' ').map((p, i) => note(i ? (i + 1) / 2 : 0, i ? 0.5 : 1, doubled(p)));

export const opening = [
  // p. 418, bars 1–2. The harps start before the cellos.
  openingBar(tonic, minor),
  openingBar(sixth, dominant),
  // p. 419, bars 3–8. Both descents have a change to tenor clef.
  openingBar(tonic, minor),
  openingBar(sixth, dominant, descent(first)),
  openingBar(tonic, pedal, cadence('G3', null, 'C4 B3')),
  openingBar(tonic, pedal, cadence('G3', 'A3', 'C4 B3')),
  openingBar(tonic, minor, [note(0, 0.75, 'G3'), note(0.75, 0.25, 'A3'), note(1, 3, 'G3')]),
  openingBar(harp('E3 F#3 A3 C4 E4 A4 E5 A4 F#4 E4 C4 A3', 'E3+F#3+C4+E4', 'A1+A2'),
    harp('D#3 F#3 B3 D#4 F#4 B4 D#5', 'D#3+F#3+B3+D#4', 'B1+B2'), descent(second)),
  // p. 420, bars 9–13. Rehearsal A starts at bar 13.
  openingBar(minor, subdominant, cadence('E3', null, 'A3 G3')),
  openingBar(minor, subdominant, cadence('E3', 'F#3', 'A3 G3')),
  openingBar(minor, harp('D3 G3 B3 E4 G4 B4 E5', 'D3+G3+B3+E4', 'D2'),
    [note(0, 0.75, 'E3'), note(0.75, 0.25, 'F#3'), note(1, 2.25, 'E3'), note(3.25, 0.25, 'G3'), ...run(3.5, 1 / 6, 'B3 E4 G4')]),
  openingBar(harp('C#3 G3 A3 E4 G4 A4 E5', 'C#3+G3+A3+E4', 'C#2'),
    harp('E3 G3 C#4 E4 G4 C#5 E5', 'E3+G3+C#4+E4', 'A1+A2'), descent('B4 A4 G4 F#4 E4 D4 C#4')),
  openingBar(dominant, harp('B2 F#3 A3 D#4 F#4 A4 D#5', 'B2+F#3+A3+D#4', 'B1+B2'),
    [...turn(0, 'D4', 'E4 D4 C#4 D4'), ...turn(2, 'D#4', 'E4 D#4 D4 D#4')]),
  // p. 421, bars 14–16. The flutes and then the oboes answer above the turns.
  openingBar({ ...subdominant, bass: 'A1+A2' }, harp('D3 A3 D4 F#4 C5 D5 F#5', 'D3+C4+D4+F#4', 'D2'),
    [...turn(0, 'E4', 'F#4 E4 D#4 E4'), ...turn(2, 'F#4', 'G4 F#4 E4 F#4')], answer('G5 F#5 E5 D5 C5 B4 A4')),
  openingBar(harp('G3 B3 E4 G4 B4 E5 G5', 'E3+B3+E4+G4', 'E2'), harp('G#3 B3 E4 G#4 B4 E5 G#5', 'D3+B3+E4+G#4', 'D2'),
    [...turn(0, 'G4', 'A4 G4 F#4 G4'), ...turn(2, 'G#4', 'A4 G#4 G4 G#4')], [note(0, 0.5, doubled('G4'))]),
  openingBar({ ...subdominant, bass: 'C2' }, harp('D3 A3 C4 D4 F#4 A4 D5 C5 A4 D4 C4 A3', 'D3+C4+D4+F#4', 'D2'),
    [...turn(0, 'A4', 'B4 A4 G#4 A4'), ...turn(2, 'D5', 'E5 D5 C#5 D5')], answer('E4 D4 C4 B3 A3 G3 F#3')),
  // p. 422, bar 17. End on the resolution, leaving out the pickup to the next phrase.
  { lead: [note(0, 1.5, 'G4')], reply: [note(0, 0.5, doubled('G3'))],
    inner: [note(0, 2, 'G3+B3+D4')], bass: [note(0, 2, 'G2')] },
];

// Pages 432–435. Here the two harps play together, nine attacks per beat.
// Keep the lower chord as a separate sustaining voice.
function spread(triad) {
  const tones = triad.split(' ');
  const up = [0, 1, 2].flatMap(o => tones.map(p => octave(p, o)));
  return [...up, octave(tones[0], 3), ...up.slice(1).reverse()];
}
function returnBar(lead, left, right) {
  const bar = { ...empty(), lead };
  for (const [at, [triad, chord, bass]] of [[0, left], [2, right]]) {
    bar.inner.push(...run(at, 1 / 9, spread(triad).join(' ')));
    bar.reply.push(note(at, 1.9, chord));
    bar.bass.push(note(at, 1.9, doubled(bass)));
  }
  return bar;
}
const a = ['E3 A3 C4', 'A3+C4+E4', 'A1'];
const d = ['D3 F#3 A3', 'F#3+A3+D4', 'D2'];
const g = ['D3 G3 B3', 'G3+B3+D4', 'G2'];
const e = ['E3 G3 B3', 'G3+B3+E4', 'E2'];
const c = ['E3 G3 C4', 'G3+C4+E4', 'C2'];
const windEntry = () => returnBar(descent(first, p => doubled(p) + '+' + octave(p, 2)), a, d);
const octaves = (at, step, pitches) => run(at, step, pitches.split(' ').map(doubled).join(' '));
const windAnswer = () => returnBar([note(0, 1.5, 'G3+G4+G5'),
  ...octaves(3, 1 / 8, 'E4 F#4 G4 A4'), ...octaves(3.5, 1 / 10, 'B4 C#5 D#5 E5 F#5')], g, e);
const three = 'G4 F#4 E4';
const four = three + ' F#4';

// Pages 436–437. The trumpets in A take the tune. Reduce the two violin
// parts to mirrored four-note figures, with the low strings underneath.
function strings(lead, left, right) {
  const bar = { ...empty(), lead };
  for (const [at, [figure, chord, bass]] of [[0, left], [2, right]]) {
    const down = figure.split(' ');
    const beat = down.concat([...down].reverse()).join(' ');
    bar.inner.push(...run(at, 1 / 8, beat), ...run(at + 1, 1 / 8, beat));
    bar.reply.push(note(at, 1.9, chord));
    bar.bass.push(note(at, 1.9, doubled(bass)));
  }
  return bar;
}
const trumpets = () => strings(descent(first, doubled),
  ['E6+A5 A5+C5 C5+E4 E4+A3', 'A3+C4+E4', 'A1'],
  ['D6+A5 F#5+D5 A4+F#4 D4+A3', 'F#3+A3+D4', 'D2']);

export const peak = [
  // p. 432, bars 46–47. Tempo I.
  returnBar([], e, c),
  windEntry(),
  // pp. 433–434, bars 48–51. Rehearsal D is bar 50.
  windAnswer(),
  windEntry(),
  windAnswer(),
  returnBar([0, 2].flatMap(at => [note(at, 1, doubled('G4')), ...octaves(at + 1, 0.5, 'F#4 E4')]),
    a, ['E3 G3 C4', 'G3+C4+E4', 'A#1']),
  // p. 435, bars 52–53. The triplets give way to groups of four.
  returnBar([0, 1, 2, 3].flatMap(at => octaves(at, 1 / 3, three)),
    ['E3 G3 B3', 'G3+B3+E4', 'B1'], ['E3 G3 A#3', 'G3+A#3+E4', 'C2']),
  { lead: [0, 1, 2, 3].flatMap(at => octaves(at, 0.25, four)),
    reply: [note(0, 1, 'G3+A3+E4'), note(1, 1, 'G3+A#3+E4'), note(2, 1.9, 'G3+B3+G4')],
    inner: [...run(0, 1 / 9, 'E3 G3 A3 E4 G4 A4 E5 G5 A5'), ...run(1, 1 / 9, 'E3 G3 A#3 E4 G4 A#4 E5 G5 A#5'), note(2, 1, 'G6')],
    bass: [note(0, 2, doubled('C#2')), note(2, 2, doubled('D2'))] },
  // p. 436, bars 54–55. The new Tempo I lands on the first trumpet attack.
  { lead: [...octaves(0, 0.25, four), ...[1, 2, 3].flatMap(at => octaves(at, 1 / 6, 'G4 F#4 E4 E4 F#4 G4'))],
    reply: run(1, 0.5, 'G3 B3 E4 G3+G4 B3+B4 E4+E5'), inner: [],
    bass: octaves(0, 0.5, 'D#2 E2 G2 B2 E3') },
  trumpets(),
  // p. 437, bars 56–57.
  strings([note(0, 4, 'G3+G4')],
    ['D6+G5 G5+B4 B4+D4 D4+G3', 'G3+B3+D4', 'G2'],
    ['E6+G5 G5+B4 B4+E4 E4+G3', 'G3+B3+E4', 'E2']),
  trumpets(),
  // p. 438, bar 58. Close the excerpt on the first upward harp sweep.
  { lead: [note(0, 0.5, 'G4+B5+D6')], reply: [note(0, 3, 'G3+B3+D4')],
    inner: [note(0, 1, 'G4+B4+D5'), ...run(1, 1 / 9, 'G2 B2 D3 G3 B3 D4 G4 B4 D5'), note(2, 0.5, 'G5')],
    bass: [note(0, 3.8, 'G1+G2')] },
];

// The interactive ending belongs to this project. Remove one layer each
// time and let the visitor supply the final pitch before bars 55–58 answer.
const fall = opening[3];
const land = { ...opening[4], lead: [note(0, 1.5, 'G3')] };
const chords = bar => ({ ...bar, inner: bar.inner.filter(n => n.notes.length > 1) });
const low = bar => ({ ...bar, inner: [] });
export const breaking = [opening[0], fall, land, chords(fall), chords(land), low(fall), low(land), { ...empty(), lead: fall.lead }];
export const answerBars = peak.slice(9);
