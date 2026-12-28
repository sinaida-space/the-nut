// Run with node --experimental-default-type=module --test tools/adagio.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hertz } from '../js/score.js';
import { opening, peak, breaking, answerBars, BEATS, LONG, HEAD } from '../js/adagio-score.js';

test('all four passages fit their four-beat bars', () => {
  assert.deepEqual([opening.length, peak.length, breaking.length, answerBars.length], [17, 13, 8, 4]);
  for (const bar of [...opening, ...peak, ...breaking, ...answerBars]) {
    for (const voice of ['lead', 'reply', 'inner', 'bass']) {
      let previous = 0;
      for (const { at, long, notes } of bar[voice]) {
        assert.ok(at >= previous && long > 0 && at + long <= 4 + 1e-10);
        assert.ok(notes.length && notes.every(f => Number.isFinite(f) && f > 0));
        previous = at;
      }
    }
  }
});

test('p. 419 and pp. 436–437 share the printed tie and the next downbeat', () => {
  assert.deepEqual(HEAD.map(i => BEATS[i]), [0, 1, 1.5, 2, 2.5, 3.5, 3.75, 4]);
  assert.equal(LONG[4] + LONG[5], 1);
  for (const [bars, offset, start, end] of [
    [opening, 4 - 1, 'G4', 'G3'], [opening, 8 - 1, 'E4', 'E3'],
    [peak, 47 - 46, 'G5', 'G4'], [peak, 49 - 46, 'G5', 'G4'],
    [peak, 55 - 46, 'G5', 'G4'], [peak, 57 - 46, 'G5', 'G4'],
  ]) {
    const { lead } = bars[offset];
    assert.deepEqual(lead.map(n => n.at), HEAD.slice(0, -1).map(i => BEATS[i]));
    assert.equal(lead[4].long, 1);
    assert.ok(lead[0].notes.includes(hertz(start)));
    const arrival = bars[offset + 1].lead[0];
    assert.equal(arrival.at, 0);
    assert.ok(arrival.notes.includes(hertz(end)));
  }
});

test('the interactive ending withholds the resolution and answers with bars 55–58', () => {
  assert.deepEqual(breaking.at(-1), { lead: opening[3].lead, inner: [], bass: [], reply: [] });
  assert.deepEqual(answerBars, peak.slice(55 - 46));
});

test('both reading editions point to the same scan and page offsets as the catalogue', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const ref = JSON.parse(read('data/references.json')).references.find(r => r.id === 'adagio');
  for (const [lang, ext] of [['en', '.html'], ['ru', '.ru.html']]) {
    const { links, citation } = ref[lang];
    assert.match(citation, /1892.*17668 XIV.*1951.*3572.*418–422.*432–438/);
    const scan = links.find(url => url.includes('IMSLP03572-'));
    assert.ok(scan && read('js/adagio-score.js').includes(scan));
    for (const page of ['adagio', 'text', 'rights']) {
      const source = read(page + ext);
      for (const pdfPage of page === 'rights' ? [1, 15] : [2, 19]) {
        assert.ok(source.includes(`${scan}#page=${pdfPage}"`), page + ext);
      }
    }
  }
});
