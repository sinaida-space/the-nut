// The source data is editorial. Only the derived catalogue and its two HTML editions ship.
const SITE = 'https://the-nut.sinaida.eu';
export const kinds = {
  national: ['National, state or city theatre', 'Национальный, государственный или городской театр'],
  company: ['Dance company', 'Танцевальная труппа'],
  school: ['Ballet school', 'Балетная школа'],
  amateur: ['Amateur or community group', 'Любительский или местный коллектив'],
  touring: ['Company on tour', 'Гастролирующая труппа'],
};
const periods = { Earlier: 'Ранее', Coming: 'Готовится', Also: 'Также' };
const dates = ['premiere', 'performance', 'announced', 'excerpts announced'];

function check(value, message) {
  if (!value) throw new Error(message);
}

export function link(value) {
  check(
    typeof value === 'string' && /^https?:\/\//i.test(value) && URL.canParse(value),
    'Expected an HTTP or HTTPS address',
  );
  return value;
}

function checkHistory(events, id) {
  let previous = '';
  for (const { event, date, en, ru, supersedes } of events) {
    check(
      ['checked', 'reviewed', 'corrected'].includes(event) && en && ru,
      id + ' needs a bilingual history entry',
    );
    check(
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        Number.isFinite(Date.parse(date)) &&
        new Date(date).toISOString().slice(0, 10) === date &&
        date >= previous,
      id + ' needs a valid, chronological review date',
    );
    if (supersedes) link(supersedes);
    previous = date;
  }
}

// Keep editorial qualifications intact. Some professional listings have a performance year
// in the dataset but do not make a separate on-stage claim in the narrative.
function english({ by, year, year_means: meaning, seen, note, version, proof }, kind) {
  const credit =
    by &&
    (/^after /.test(by)
      ? 'Choreography ' + by
      : /^(?:Restored by |[a-z])/.test(by)
        ? by[0].toUpperCase() + by.slice(1)
        : 'Choreography by ' + by);
  return [
    by && credit + (meaning === 'premiere' ? ', ' + year : ''),
    !by && meaning === 'premiere' && 'Danced here since ' + year,
    meaning === 'excerpts announced' && 'Excerpts announced for ' + year,
    meaning === 'announced' && !note?.includes(year) && 'Announced for ' + year,
    meaning === 'performance' &&
      ['school', 'amateur', 'touring'].includes(kind) &&
      (seen === 'search' ? 'Year listed: ' : 'On stage in ') + year,
    version,
    note,
    seen === 'search' &&
      (proof
        ? 'Only search snippets were available for both links'
        : 'The page did not open, so this comes from its search entry'),
  ]
    .filter(Boolean)
    .map((t) => t + '.')
    .join(' ');
}

function years(text) {
  return [...new Set(text.match(/(?<!\d)(?:18|19|20)\d\d(?!\d)/g))].sort().join(' ');
}

function production(v, h, ids) {
  const { id, seen, year = '', year_means = '', when = '', by = '', history = [] } = v;
  const { country, kind, city, name, ru } = h;
  check(!ids.has(id), 'Duplicate production ID ' + id);
  ids.add(id);
  check(
    v === h
      ? /^venue-\d{3,}$/.test(id) && !when
      : /^venue-\d{3,}-[b-z]$/.test(id) && id.startsWith(h.id + '-') && Object.hasOwn(periods, when),
    'Invalid production ID or period ' + id,
  );
  check(
    Object.hasOwn(kinds, kind) && name && city && ru?.name && ru?.city && v.ru,
    id + ' needs a kind and bilingual venue',
  );
  check(['page', 'search'].includes(seen), id + ' needs an evidence type');
  check(
    (year === '' && year_means === '') ||
      (typeof year === 'string' && /^\d{4}$/.test(year) && dates.includes(year_means)),
    id + ' needs a year and its meaning',
  );
  checkHistory(history, id);
  const fill = (value = '') => {
    check(year || !value.includes('{year}'), id + ' has no year to substitute');
    return value.replaceAll('{year}', year);
  };
  const version = fill(v.version),
    note = fill(v.note);
  const description = english({ ...v, version, note }, kind);
  const translated = fill(v.ru.description);
  check(
    Boolean(description) === Boolean(translated) && years(description) === years(translated),
    id + ' descriptions or years differ across languages',
  );
  // Surface a listing date without turning it into a premiere or a confirmed performance.
  const listed = year_means === 'performance' && !description.includes(year);
  return {
    id,
    venue: h.id,
    country,
    kind,
    by,
    year,
    year_means,
    when,
    version,
    note,
    announced: when === 'Coming' || ['announced', 'excerpts announced'].includes(year_means),
    seen,
    url: link(v.url),
    proof: v.proof ? link(v.proof) : '',
    en: {
      name,
      city,
      description: (
        (when ? when + ': ' : '') +
        (listed ? `Year listed · ${year}. ` : '') +
        description
      ).trimEnd(),
      entry: SITE + '/sources.html#' + id,
    },
    ru: {
      name: ru.name,
      city: ru.city,
      description: (
        (when ? periods[when] + ': ' : '') +
        (listed ? `Указан год · ${year}. ` : '') +
        translated
      ).trimEnd(),
      entry: SITE + '/sources.ru.html#' + id,
    },
    history,
  };
}

export function catalogue(venues) {
  const ids = new Set();
  return venues.flatMap((h) => [h, ...(h.also ?? [])].map((v) => production(v, h, ids)));
}
