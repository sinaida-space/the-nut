// Six passages of Tchaikovsky's Nutcracker Suite, op. 71a, read note by note from the four-hand piano score printed in 1918:
// https://archive.org/details/suiteforfullorch00tcha
// A bar is "beat:notes~length", notes of a chord joined by +. Voices: lead, inner (chords), bass, reply (a second singer).
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const hertz = (n) => { const [, l, s, o] = n.match(/^([A-G])([#b]?)(\d)$/); return 440 * 2 ** ((SEMI[l] + (s === '#' ? 1 : s === 'b' ? -1 : 0) + 12 * (+o + 1) - 69) / 12); };
const read = (bar) => (bar ?? '').split(' ').filter(Boolean).map((x) => { const [, at, notes, long] = x.match(/^([\d.]+):([^~]+)(?:~([\d.]+))?$/); return { at: +at, notes: notes.split('+').map(hertz), long: +(long ?? 0.5) }; });
const run = (from, step, notes) => notes.split(' ').map((n, i) => `${+(from + i * step).toFixed(3)}:${n}~${step}`).join(' ');
const bars = (list) => list.map((b) => Object.fromEntries(['lead', 'inner', 'bass', 'reply'].map((v) => [v, read(b[v])])));

// Waltz of the Flowers: harp, horns, clarinet, strings, and the horns again with a flute above them
const flowers = (() => {
  const w = (low, a, b = a) => ({ bass: `0:${low}~2.4`, inner: `1:${a}~0.6 2:${b}~0.6` });
  const harp = [
    { lead: run(0, 0.25, 'C#5 E5 G5 A5 A4 C#5 E5 G5 G4 A4 C#5 E5'), reply: run(0, 0.25, 'A6 G6 E6 C#6 G6 E6 C#6 A5 E6 C#6 A5 G5') },
    { lead: run(0, 0.25, 'E4 G4 A4 C#5 C#4 E4 G4 A4 A3 C#4 E4 G4'), reply: run(0, 0.25, 'C#7 A6 G6 E6 A6 G6 E6 C#6 G6 E6 C#6 A5') },
    { lead: run(0, 0.25, 'G3 A3 C#4 E4 E3 G3 A3 C#4 C#3 E3 G3 A3'), reply: run(0, 0.25, 'E5 C#5 A4 G4 C#5 A4 G4 E4 A4 G4 E4 C#4') },
    { lead: run(0, 0.25, 'A2 C#3 E3 G3 G2 A2 C#3 E3 E2 G2 A2 C#3'), reply: run(0, 0.25, 'G4 E4 C#4 A3 E4 C#4 A3 G3 C#4 A3 G3 E3') },
    { bass: '0:A2~6', lead: `${run(1, 0.167, 'A3 C#4 E4 A4 C#5 E5')} ${run(2, 0.167, 'A5 C#6 E6 A5 C#6 E6')}` },
    { lead: '0:A6~2', inner: '1:C#4+E4+G4+A4~5' }, {},
  ];
  const vamp = w('D2', 'D3+F#3+A3');
  const horns = [
    { lead: '0:A3~1 1:D4~1 2:D4+F#4~1', ...w('D2', 'D3+F#3+A3') }, { lead: '0:C#4+E4+G4~2.75 2.75:D4+F#4~0.25', reply: '0:Bb3~2.75 2.75:A3~0.25', ...w('D2', 'D3+E3+G3') },
    { lead: '0:D4+F#4~6', reply: '0:A3~6', ...w('D2', 'D3+F#3') }, w('D2', 'D3+F#3'),
    { lead: '0:A3~1 1:D4~1 2:D4+F#4~1', ...w('D2', 'D3+F#3+A3') }, { lead: '0:C#4+E4+G4~1 1:C#4+F#4~1.75 2.75:C#4+E4~0.25', reply: '0:Bb3~3', ...w('D2', 'D3+E3+G3') },
    { lead: '0:D4+A4~2 2:D4~1', reply: '0:A3~3', ...w('D2', 'D3+F#3', 'D3+F#3+A3') }];
  const first = [
    { reply: run(1, 0.5, 'A3 B3 C#4 D4'), ...w('D3', 'F#3', 'F#3+A3') }, { reply: run(0, 0.5, 'D#4 F#4 D#4 F#4 E4'), ...w('C#3', 'E3+A3') },
    { reply: run(1, 0.5, 'C4 D4 D#4 E4'), ...w('C3', 'E3+G3+A#3') }, { reply: run(0, 0.5, 'F#4 A4 F#4 A4 G4'), ...w('B2', 'E3+G3+B3') },
    { reply: run(1, 0.5, 'E4 F#4 G4 A4'), ...w('G2', 'E3+G3+B3') }, { reply: run(0, 0.5, 'A#4 C#5 B4 A#4 B4 C#5'), ...w('E2', 'G3+B3+E4') },
    { reply: run(0, 0.5, 'E5 D5 C#5 D5 B4 G4'), ...w('B1', 'E3+G3') }, { reply: '0:F#4~2 2:E4~1', bass: '0:Bb1~3', inner: '1:G#3+D4~0.6 2:G#3+D4~0.6' },
    { reply: run(0, 0.5, 'E4 Eb4 D4 C#4 B3 Bb3'), bass: '0:A1~2', inner: '0:E3+G3+C#4~0.6' }];
  const second = [
    { reply: run(1, 0.5, 'D4 E4 F#4 G#4'), ...w('D3', 'F#3+A#3+B3') }, { reply: run(0, 0.5, 'A4 B4 G#4 B4 A4'), ...w('C#3', 'F#3+A3+C#4') },
    { reply: run(1, 0.5, 'G4 G#4 A4 B4'), ...w('B2', 'F3+G#3+C#4') }, { reply: run(0, 0.5, 'C#5 D5 C5 D5 C#5'), ...w('A2', 'F#3+A3+C#4') },
    { reply: run(1, 0.5, 'C5 C#5 D#5 F5'), ...w('G#2', 'F3+B3+C#4') }, { reply: run(0, 0.5, 'F#5 G#5 A5 F5 G#5 F#5'), bass: '0:F#2~2 2:E2~1', inner: '1:F#3+A3+C#4~2' },
    { reply: run(0, 0.5, 'A5 F5 G#5 F#5 A5 F#5'), bass: '1:D2~2', inner: '0:F#3+A3+C#4~2 2:F#3+A3+C4~1' }, { reply: run(0, 0.5, 'A5 F#5 A5 F#5 A5 F5'), bass: '0:C#2~3', inner: '1:F#3+A3+C#4~0.6 2:F3+B3+C#4~0.6' },
    { reply: '0:F#5~0.5', lead: run(1, 0.5, 'B4 C#5 D5 E5'), bass: '0:F#2~1' }];
  const turn = (a, last) => `${run(0, 0.2, a)} 1:${last[0]}~0.5 2:${last[1]}~0.5`;
  const strings = [
    { lead: '0:D5+F#5~2 2:A4+C#5~1', ...w('D2', 'F#3+A3') }, { lead: '0:C#5+E5~2 2:B4~1', ...w('A1', 'F#3+A3') }, { lead: '0:B4+D5~2 2:G4~1', ...w('E2', 'E3+G3') },
    { reply: turn('C#6 D6 C#6 D6 C#6', ['C6', 'C#6']), ...w('A1', 'E3+G3') },
    { lead: '0:D5+G5~2 2:D5~1', ...w('B1', 'D3+G3') }, { lead: '0:C#5+F#5~2 2:C#5~1', ...w('A1', 'G3+A3') }, { lead: '0:C#5+E5~2 2:A4~1', ...w('D2', 'F#3+A3') },
    { reply: turn('D6 E6 D6 E6 D6', ['C#6', 'D6']), ...w('A1', 'D3+F#3+A3') },
    { lead: '0:D5+F#5~2 2:A4+C#5~1', ...w('D2', 'F#3+A3') }, { lead: '0:C#5+E5~2 2:B4~1', ...w('A1', 'F#3+A3') }, { lead: '0:B4+D5~2 2:G4~1', ...w('E2', 'G3+A3') },
    { reply: turn('C#6 D6 C#6 D6 C#6', ['C6', 'C#6']), ...w('A1', 'G3+A3') }];
  const once = [{ lead: '0:D5+G5~2 2:D5~1', ...w('A#1', 'D3+G3') }, { lead: '0:D#5+G5~2 2:D#5~1', ...w('B1', 'D#3+G3') }, { lead: '0:E5+G5~2 2:E5~1', ...w('C2', 'E3+G3') }, { lead: `0:E5+A5~0.5 ${run(1, 0.5, 'B4 C#5 D5 E5')}`, bass: '0:C#2~1' }];
  const twice = [{ lead: '0:A5+B5~2 2:D5+A5~1', ...w('F#2', 'A3+B3+D4') }, { lead: '0:A5+B5~2 2:D#5+A5~1', ...w('F2', 'A3+B3+D#4') }, { lead: `0:E5+A5+C#6~0.6 ${run(1, 0.5, 'E5 F#5 G5 G#5')}`, bass: '0:E2~2.5' }, { lead: '0:C#5+E5+A5~0.6', reply: run(0.5, 0.5, 'G4 E4 C#4 B3 Bb3'), bass: '0:A2~2' }];
  const above = horns.map((b, i) => (i === 2 ? { ...b, reply: run(0.5, 0.5, 'A4 B4 C#5 D5 F#5') } : i === 3 ? { ...b, reply: run(0, 0.5, 'B5 A5 F#5 D5 B4 A4') } : i === 6 ? { ...b, reply: run(0.5, 0.5, 'C#5 D5 E5 F#5 A5') } : b));
  return [...harp, vamp, vamp, vamp, vamp, ...horns, ...first, ...horns, ...second, ...strings, ...once, ...strings, ...twice, ...above, { lead: run(0, 0.5, 'D6 A5 F#5 D5 A4 F#4'), ...w('D2', 'D3+F#3+A3') }, { inner: '0:D3+F#3+A3~6', bass: '0:D2~6' }, {}];
})();

// Arabian Dance: a lullaby over a drone
const coffee = (() => {
  const drone = { bass: '0:G2~1.4 1.5:G2~0.4 2:G2~0.9', inner: run(0, 0.5, 'D3 G3 G3 D3 D3 G3') };
  const rock = { reply: '0:A3+C4+F4~2 2:Bb3+D4~1', ...drone }, sigh = { reply: `0:A3+C4+F4~1 ${run(1, 0.2, 'Eb4 F4 Eb4 F4 Eb4')} 2:Bb3+D4~4`, ...drone };
  const tap = { reply: `0:G4~1 ${run(1, 0.25, 'G4+Bb4 G4+Bb4 G4+Bb4 G4+Bb4')} 2:G4+Bb4~0.8`, ...drone };
  const song = ['0:G4+Bb4~2 2:A4+C5~1', '0:Bb4+D5~1 1:Bb4+D5~2', '0:Bb4+D5~1.5 1.5:A4+C5~0.5 2:Bb4+D5~1', '0:A4+C5~1 1:G4+Bb4~2', '0:A4+C5~2 2:Bb4+D5~1'].map((lead) => ({ lead, ...drone }));
  const open = { bass: '0:G2+D3~0.4 1.5:G2+D3~0.4 2:G2+D3~0.4', inner: '0.5:G3+D4~0.4 1:G3+D4~0.4 2.5:G3+D4~0.4' };
  return [open, open, open, open, rock, rock, sigh, drone, rock, rock, sigh, drone, drone, ...song, { lead: `0:G4+Bb4~1 ${run(1, 0.2, 'F#4+A4 G4+Bb4 F#4+A4 G4+Bb4 F#4+A4')} 2:G4~1.4`, ...drone }, tap, tap,
    ...song, { lead: `0:C5+Eb5~1 ${run(1, 0.2, 'C5+Eb5 D5+F5 C5+Eb5 D5+F5 C5+Eb5')} 2:Bb4+D5~2`, ...drone }, { lead: '1:A4+C5~0.5 1.5:Bb4+D5~0.5 2:A4+C5~0.5 2.5:G4+Bb4~0.5', ...drone }, { lead: '0:A4+C5~1 1:G4+Bb4~3', ...drone },
    { lead: run(1, 0.222, 'F#4+A4 G4+Bb4 F#4+A4 G4+Bb4 F#4+A4 G4+Bb4 F#4+A4 G4+Bb4 F#4+A4'), ...drone }, tap, tap, rock, rock, sigh, drone, open, open, {}];
})();

// Dance of the Reed Flutes: three flutes over plucked strings
const flutes = (() => {
  const p = { bass: '0:D2~0.4 1:A1+A2~0.4', inner: '0:D3~0.3 0.5:A2+F#3~0.3 1.5:A2+F#3~0.3' };
  const tune = [
    { lead: `${run(0, 0.25, 'A4+D5 G4+C#5 A4+D5 G4+C#5')} 1:A4+D5~0.4 1.5:G4+C#5~0.4`, reply: `${run(0, 0.25, 'F#4 E4 F#4 E4')} 1:F#4~0.4 1.5:E4~0.4`, ...p },
    { lead: `0:A4+E5~0.4 ${run(0.5, 0.125, 'D5 F#5 A5 D6')} 1:D6+F#6~0.9`, reply: `0:G4~0.4 ${run(0.5, 0.125, 'F#4 A4 D5 F#5')} 1:A5~0.9`, ...p },
    { lead: `${run(0, 0.25, 'D6+G6 C#6+F#6 D6+G6 C#6+F#6 B5+E6 A5+D6 F#5+A5 D5+F#5')}`, reply: run(0, 0.25, 'B5 A5 B5 A5 G5 F#5 D5 A4'), ...p },
    { lead: '0:D5~0.9 1:A5+C#6~0.9', reply: '0:G4+Bb4~0.9 1:G5~0.9', bass: '0:E2~0.4 1:A1+A2~0.4', inner: '0:E3~0.3 0.5:E3+E4~0.3 1.5:A3~0.3' },
    { lead: '0:E5+G5+B5~0.2 1:B4~0.4 1.5:A4~0.4', reply: `${run(0.25, 0.25, 'E4+G4+B4 E4+G4+B4 E4+G4+B4')} 1:F4+G#4~0.4 1.5:F#4~0.4`, bass: '0:C#3~0.4 1:D3~0.4', inner: '0.5:A3+C#3~0.3 1.5:A3+D3~0.3' },
    { lead: `0:B4+D5+G5~0.2 ${run(0.25, 0.25, 'B4 B4 B4')} 1:B4~0.4 1.5:A4~0.4`, reply: `${run(0.25, 0.25, 'C#4+G4 C#4+G4 C#4+G4')} 1:G#4~0.4 1.5:F#4~0.4`, bass: '0:E3~0.4 1:F#3~0.4', inner: '0.5:A3+E3~0.3 1.5:D4+F#3~0.3' },
    { lead: `0:Bb5+D6~0.2 ${run(0.25, 0.25, 'D5 D5 D5 D5 C#5 E5 D5')}`, reply: run(0.25, 0.25, 'E4+Bb4 E4+Bb4 E4+Bb4 B4 B4 B4 B4'), bass: '0:G3~0.4 1:G#3~0.4', inner: '0.5:D4~0.3 1.5:E4~0.3' },
    { lead: `${run(0, 0.25, 'D5 C#5 B4 A4')} 1:A4+C#5+E5+G5~0.5 ${run(1.5, 0.125, 'E6 C#6 G5 E5')}`, reply: run(1.5, 0.125, 'G5 E5 C#5 G4'), bass: '0:A2~0.4 0.5:A3~0.4', inner: run(0, 0.25, 'A3+E4 E4 C#4 C#4') }];
  return [p, p, ...tune, ...tune, { lead: '0:F#4+A4+D5~2', bass: '0:D2~2' }, {}];
})();

// March, played as if a music box remembered it
const march = (() => {
  const call = [
    { lead: `0:B4+D5~0.4 ${run(1, 0.333, 'B4+D5 B4+D5 B4+D5')} 2:B4+E5~0.5 3:B4+E5~0.5`, reply: '0:G4~0.4 1:G4~0.3 2:G4~0.5 3:G4~0.5', bass: '2:E4~0.4 3:E4~0.4' },
    { lead: '0:B4+F#5~0.5 1:B4+D5~0.5 2:B4+E5~1.8', reply: '0:F#4~0.5 1:G4~0.5 2:G4~1.8', bass: '0:B3+D4~0.4 2:E4~1.6' }];
  const skip = (n) => { const l = n.split(' '); return l.map((x, i) => `${Math.floor(i / 2) + (i % 2 ? 0.75 : 0)}:${x}~${i % 2 ? 0.25 : 0.6}`).join(' '); };
  const walk = (n) => run(0, 0.5, n);
  const step = [{ lead: skip('C5 D5 C5 B4 A4 G4 F#4 D4'), reply: '0:E4~2.8', bass: walk('A2 G#2 A2 B2 C3 C#3 D3 F#2') }, { lead: skip('B4 C5 B4 A4 G4 F#4 E4 G4'), reply: '0:D4~2.8', bass: walk('G2 F#2 G2 A2 A#2 B2 C3 E2') },
    { lead: skip('F#4 E4 D#4 A4 G4 F#4 E4 B4'), reply: '0:C4~1', bass: walk('A2 A#2 B2 C3 C#3 D#3 E3 G3') }, { lead: '0:C5~0.6 0.75:B4~0.25 1:A4~0.6 1.75:G4~0.25 2:D5~0.6 3:D5+F#5+A5+D6~0.8', reply: '0:E4~1.8 2:F#4~0.5', bass: `${run(0, 0.5, 'A2 B2 C3 C#3 D3')} 3:D2~0.8` }];
  return [...call, ...call.map((b, i) => (i ? { ...b, lead: `${b.lead} 3.75:E4~0.25` } : b)), ...step, ...call, ...call.map((b, i) => (i ? { ...b, lead: `${b.lead} 3.75:E4~0.25` } : b)), ...step, { lead: '0:B4+D5+G5~3', bass: '0:G2~3' }];
})();

// Miniature Overture, bars 1 to 20, and the first eight again to come home
const overture = (() => {
  const s16 = (from, notes) => notes.split(' ').map((n, i) => `${from + i * 0.25}:${n}~0.25`).join(' '), e = (from, notes) => notes.split(' ').map((n, i) => (n === '-' ? '' : `${from + i * 0.5}:${n}~0.3`)).filter(Boolean).join(' ');
  const call = '0:Bb4~0.3 1:Bb4+Eb5~0.3 1.75:Bb4+D5~0.25', sigh = '0:Bb4+D5~1 1:C5~0.4', up = e(0, 'C5 C5+G5 D5+F5 F5+Bb5'), down = e(0, 'Eb5+G5 D5+F5 Eb5 D5'), home = e(0, 'C5 D5 Bb4');
  const two = '0:F4~0.3 1:G4~0.3 1.75:F4~0.25', still = '0:Bb3+D4~0.3 1:Bb3~0.3 1.75:Bb3~0.2', slip = e(0, 'Bb3+E4 Bb3+Eb4 Bb3+D4'), walk = s16(0, 'D4 D4 C4 Bb3 G4 G4 Gb4 F4'), creep = s16(0, 'E4 E4 Eb4 Eb4 D4 D4 C#4 D4'), knock = '0:Bb3~0.3 1:Bb3~0.3 1.75:Bb3~0.2';
  const eight = [
    { lead: call, reply: two, inner: still }, { lead: e(0, 'C5 C5+G5 D5+F5 Bb4'), reply: e(0, 'G4 A4 Bb4 F4'), inner: `${slip} 1.5:Ab3+D4~0.3` }, { lead: e(0, 'Bb4+Eb5 D5 C5 Bb4'), reply: e(0, '- Bb4 G4 G4'), inner: e(0, 'G3+Eb4 Bb3+F4 Eb4 Eb4') }, { lead: sigh, reply: '0:G4~1 1:A4~0.4', inner: '0:C4+E4~1 1:F4~0.4' },
    { lead: call, reply: two, inner: still }, { lead: up, reply: e(0, 'G4 A4 Bb4 Bb4'), inner: `${slip} 1.5:D4+F4~0.3` }, { lead: down, reply: e(0, 'Bb4 Bb4 Bb4 Bb4'), inner: e(0, 'Eb4+G4 F4 G4') }];
  const close = { lead: home, reply: e(0, 'A4 A4 F4'), inner: e(0, 'Eb4+F4 Eb4+F4 Bb3+D4') };
  return [...eight, { ...close, bass: s16(1.25, 'F3 G3 A3') },
    { lead: call, reply: '0:F4~0.3', inner: walk, bass: knock }, { lead: e(0, 'C5 C5+G5 D5+F5 F4+Bb4'), reply: e(0, 'G4 A4 Bb4'), inner: creep, bass: e(0, 'Bb3 Bb3 Bb3 Ab3+Bb3') }, { lead: e(0, 'Eb5 D5 C5 Bb4'), reply: '0:Bb4~0.8', inner: s16(0, 'Eb4 Eb4 E4 F4 G4 G4 F#4 G4'), bass: e(0, 'G3 Bb3 Eb4 Eb4') }, { lead: sigh, inner: s16(0, 'G4 G4 F#4 G4 A4 A4 G#4 A4'), bass: '0:C4+E4~1 1:F4~0.4' },
    { lead: call, reply: '0:F4~0.3', inner: walk, bass: knock }, { lead: up, reply: e(0, 'G4 A4 Bb4 F4+Bb4'), inner: creep, bass: e(0, 'Bb3 Bb3 Bb3') }, { lead: down, reply: e(0, 'G4+Bb4 Bb4 Bb4'), inner: s16(0, 'Eb4 Eb4 F4 F4 G4 G4 Bb4 Bb4') }, { lead: `${home} ${s16(1.5, 'D5 D5')}`, reply: e(0, 'A4 A4 F4'), inner: `${s16(0, 'F4 F4 G4 F4')} 1:D4~0.3`, bass: e(0, 'Eb4 Eb4 Bb3') },
    { lead: s16(0, 'C5 D5 D5 D5 Bb4 D5 G5 Bb5'), reply: '0:A4~0.3 1:G4~0.3', bass: '0:F#3+D4~0.3 1:G3+D4~0.3' }, { lead: s16(0, 'Bb5 E5 F#5 A5 A5 D5 A5 G5'), reply: '0:D5~0.3 1:D5~0.3', inner: '0:F#4~0.3 1:F#4~0.75 1.75:G4~0.25', bass: '0:C4~0.3 1:Bb3~0.3' }, { lead: s16(0, 'F5 C5 F5 Eb5 Eb5 Bb4 Eb5 D5'), reply: '0:C5~0.3', inner: '0:Ab4~0.75 0.75:A4~0.25 1:Bb4~0.4', bass: '0:C4~0.3 1:D4~0.3' }, { lead: `${s16(0, 'Bb4 D5 A4 D5')} 1:Bb4~0.4`, reply: '0:C5~0.8 1:A4~0.25 1.25:G4~0.25', inner: '0:D4+F#4~1 1:G3+D4~0.4' },
    ...eight, { ...close, bass: '1:Bb2+Bb3~1' }].map((b) => ({ lead: '', inner: '', bass: '', reply: '', ...b }));
})();

// Dance of the Sugar Plum Fairy, bars 1 to 16
const fairy = (() => {
  const F = ['0.5:G6+B5+E5 0.75:E6+G5+B4 1:G6+B5+E5 1.5:F#6+A5+C5+E5', '0:D#6+F#5+A4+C5 0.5:E6+G5+A#4+C#5 1:D6+G#5+B4+F5 1.25:D6+G#5+B4+F5 1.5:D6+G#5+B4+F5',
    '0:C#6+G5+A#4+E5 0.25:C#6+G5+A#4+E5 0.5:C#6+G5+A#4+E5 1:C6+F#5+A4+D#5 1.25:C6+F#5+A4+D#5 1.5:C6+F#5+A4+D#5', '0:B5+E5+G4 0.25:E6+B4+G5 0.5:C6+E5+A4 0.75:E6+C5+F#5 1:B5+E5+G4'];
  const lead = ['', '', '', '', ...F, '0.5:G5+C5+E4 0.75:E5+G4 1:G5+C5+E4 1.5:F#5+C5+D#4', '0:C6+F#5+D#5+A4 0.5:B5+G5+E5+G4 1:G6+C#6+E5+A#5 1.25:G6+C#6+E5+A#5 1.5:G6+C#6+E5+A#5',
    '0:F#6+D6+B5+D5+F#5+G#5 0.25:F#6+D6+B5+D5+F#5+G#5 0.5:F#6+D6+B5+D5+F#5+G#5 1:E6+A#5+C#5+F#5 1.25:E6+A#5+C#5+F#5 1.5:E6+A#5+C#5+F#5', '0:D#6+B5+F#5+B4 0.25:F#6+D#5 0.5:E6+A#5+F#5 0.75:F#6 1:D#6+B5+B4+F#5', ...F, ''];
  const low = '0:E2+E3 1:E2+E3', a = '0.5:G3+B3+E4 1.5:A3+C4+F#4', b = '0.5:A#3+C#4+G4 1.5:A3+C4+D#4', c = '0.5:A#3+C#4+G4 1.5:B3+D4+G#4', d = '0.5:C#4+E4 1.5:D#4+F#4', end = ['', '0:E3+B3+E4 0.5:E3+A3+E4 1:E3+B3+E4'];
  const under = [[low, a], [low, b], [low, a], [low, b], [low, a], [low, c], [low, d], end, ['', '0.5:E3+G3+C4 1.5:F#3+C4'], ['', '0.5:B2+E3+B3 1.5:A#3+C#4+E4'], ['0:F#2+F#3 1:F#2', '0.5:G#3+B3+D4 1.5:A#3+C#4+E4+F#4'], ['0:B2~1 1:B2~1', '0:B3+D#4+F#4 0.5:C3+A#3+E4+F#4 1:B3+D#4+F#4'], [low, a], [low, c], [low, d], end, ['0:E2~2', '']];
  const reed = { 7: '1.5:E3~0.125 1.625:D3~0.125 1.75:C3~0.125 1.875:B2~0.125', 8: '0:A#2~1 1:A2~1', 9: '0:G2~1 1:F#2~1', 11: '1.5:B2~0.125 1.625:A2~0.125 1.75:G2~0.125 1.875:F#2~0.125', 12: '0:E2~1' };
  return lead.map((l, i) => ({ lead: l, bass: under[i][0], inner: under[i][1], reply: reed[i] }));
})();

export const PIECES = {
  overture: { level: 1.05, name: 'Miniature Overture', beats: 2, tempo: 70, bars: bars(overture) },
  fairy: { level: 1.6, name: 'Dance of the Sugar Plum Fairy', beats: 2, tempo: 60, bars: bars(fairy) },
  flowers: { level: 0.9, name: 'Waltz of the Flowers', beats: 3, tempo: 126, bars: bars(flowers) },
  coffee: { level: 1.2, name: 'Arabian Dance', beats: 3, tempo: 96, bars: bars(coffee) },
  flutes: { level: 1.15, name: 'Dance of the Reed Flutes', beats: 2, tempo: 58, bars: bars(flutes) },
  march: { level: 1.25, name: 'March', beats: 4, tempo: 92, bars: bars(march) },
};
for (const p of Object.values(PIECES)) p.seconds = p.bars.length * p.beats * 60 / p.tempo;
