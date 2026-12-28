import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogue } from './catalogue.mjs';

function example() {
  return {
    id: 'venue-123',
    country: 'GBR',
    kind: 'company',
    name: 'Test company',
    city: 'London',
    ru: { name: 'Труппа', city: 'Лондон', description: 'В репертуаре с {year} года.' },
    year: '1920',
    year_means: 'premiere',
    url: 'https://example.org/',
    seen: 'page',
    also: [
      {
        id: 'venue-123-b',
        when: 'Coming',
        year: '2030',
        year_means: 'premiere',
        ru: { description: 'Премьера в {year} году.' },
        url: 'https://example.org/new',
        seen: 'page',
      },
    ],
  };
}

test('venue and production links do not depend on order, language, title or a unique source URL', () => {
  const first = example();
  const second = { ...example(), id: 'venue-987', also: [] };
  const [, main, other] = catalogue([second, first]);
  assert.equal(main.en.entry, 'https://the-nut.sinaida.eu/sources.html#venue-123');
  assert.equal(other.ru.entry, 'https://the-nut.sinaida.eu/sources.ru.html#venue-123-b');
  assert.equal(main.venue, other.venue);
  assert.deepEqual(main.history, []);
  assert.match(main.en.description, /1920/);
  assert.match(main.ru.description, /1920/);
  assert.match(other.ru.description, /^Готовится.*2030/);
});

test('a listed year stays searchable without inferring a premiere or a performance', () => {
  const house = example();
  house.year_means = 'performance';
  house.ru.description = '';
  const [record] = catalogue([house]);
  assert.equal(record.en.description, 'Year listed · 1920.');
  assert.equal(record.ru.description, 'Указан год · 1920.');
  assert.equal(record.announced, false);
});

test('open source pages, search snippets and the event status are independent', () => {
  const house = example();
  const [main, alternate] = catalogue([house]);
  assert.equal(main.announced, false);
  assert.equal(alternate.seen, 'page');
  assert.equal(alternate.announced, true);
  house.seen = 'search';
  house.year_means = 'excerpts announced';
  house.ru.description = 'Анонс фрагментов в {year} году.';
  const [lead] = catalogue([house]);
  assert.equal(lead.seen, 'search');
  assert.equal(lead.announced, true);
  assert.match(lead.en.description, /Excerpts announced/);
});

test('reject ambiguous identity, unsupported links, missing translations and conflicting dates', () => {
  assert.throws(() => catalogue([example(), example()]), /Duplicate/);
  for (const [field, value] of [
    ['id', 'venue-987-b'],
    ['id', undefined],
    ['when', 'Staged'],
    ['seen', 'probably'],
    ['year_means', ''],
    ['year', 'soon'],
    ['url', 'missing'],
    ['ru', {}],
    ['ru', { description: '1997' }],
  ]) {
    const house = example();
    house.also[0][field] = value;
    assert.throws(() => catalogue([house]), Error, field);
  }
});

test('require actual calendar dates in chronological order and both languages for the evidence log', () => {
  const h = example();
  const event = { event: 'checked', date: '2024-02-29', en: 'Read the notice.', ru: 'Изучена афиша.' };
  h.history = [event];
  assert.deepEqual(catalogue([h])[0].history, h.history);
  for (const edits of [{ date: '2024-02-27' }, { date: '2025-02-29' }, { ru: '' }, { event: 'guessed' }]) {
    h.history = [event, { ...event, ...edits }];
    assert.throws(() => catalogue([h]), /chronological|bilingual/);
  }
});
