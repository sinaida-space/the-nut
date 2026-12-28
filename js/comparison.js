// The main catalogue works without this module and without downloading the production index.
import { page, ru } from './words.js';

const lang = ru ? 'ru' : 'en';
const local = (en, russian) => (ru ? russian : en);
const missing = local('Not listed', 'Нет сведений');
const region = (code) => document.getElementById('land-' + code).firstChild.textContent;

// Only add an interpretation where a passage in this project discusses that staging.
const readings = {
  'venue-001': [
    'who-made-the-roles',
    local('Masha dances the final duet herself.', 'Последний дуэт танцует сама Маша.'),
  ],
  'venue-001-b': [
    'study-staged',
    local(
      'Chemiakin puts the tale of the hard nut at the centre.',
      'Шемякин ставит в центр сказку о твёрдом орехе.',
    ),
  ],
  'venue-004': [
    'who-made-the-roles',
    local('The heroine takes the Sugar Plum Fairy’s dances.', 'Танцы Феи Драже переходят к героине.'),
  ],
  'venue-011': [
    'study-staged',
    local(
      'Notes and memories helped recreate the snow scene.',
      'Вальс снежинок восстановили по записям и воспоминаниям.',
    ),
  ],
  'venue-014': [
    'who-made-the-roles',
    local(
      'Marie is a child. The Sugar Plum Fairy dances the final duet.',
      'Мари ещё ребёнок. Последний дуэт танцует Фея Драже.',
    ),
  ],
  'venue-017': [
    'one-tree-many-nutcrackers',
    local('An artisan’s daughter dreams of the World’s Fair.', 'Дочери мастера снится Всемирная выставка.'),
  ],
  'venue-024': [
    'who-made-the-roles',
    local(
      'The Sugar Plum Fairy in Clara’s dream is her mother.',
      'Во сне Клары её мама становится Феей Драже.',
    ),
  ],
  'venue-041': [
    'one-tree-many-nutcrackers',
    local('Scrooge breaks the nutcracker.', 'Щелкунчика ломает Скрудж.'),
  ],
  'venue-050': [
    'who-made-the-roles',
    local('Princess Marie dances the duet with her prince.', 'Принцесса Мари танцует дуэт со своим принцем.'),
  ],
};

function element(tag, ...children) {
  const node = document.createElement(tag);
  node.append(...children);
  return node;
}

function link(href, title) {
  const anchor = element('a', title);
  anchor.href = href;
  return anchor;
}

function date(record) {
  if (!record.year) return missing;
  const meaning =
    record.year_means === 'excerpts announced'
      ? local('Excerpts announced', 'Анонс фрагментов')
      : record.announced
        ? local('Announced', 'Анонс')
        : record.year_means === 'premiere'
          ? local('Premiere', 'Премьера')
          : local('Year listed', 'Указанный год');
  return meaning + ' · ' + record.year;
}

function note(record) {
  const reading = readings[record.id];
  if (reading) return link(page('text.html') + '#' + reading[0], reading[1]);
  if (!record.note && !record.version) return local('No separate note', 'Отдельной заметки нет');
  // Russian editorial text keeps the translated credit and note together.
  return ru ? record.ru.description : [record.version, record.note].filter(Boolean).join('. ');
}

function evidence(record) {
  const cell = element('div');
  if (record.announced) cell.append(element('strong', local('Announcement', 'Анонс')), ' · ');
  cell.append(
    record.seen === 'search'
      ? local('Search snippets only', 'Только выдержки из поиска')
      : local('Source consulted', 'Источник просмотрен'),
  );
  if (record.announced) cell.dataset.status = 'announced';
  if (record.seen === 'search') cell.dataset.evidence = 'search';
  for (const event of record.history) {
    const history = element('span', element('time', event.date), ' · ', event[lang]);
    history.className = 'history';
    cell.append(history);
  }
  return cell;
}

function sources(record) {
  const context = record[lang].name + ', ' + record.id;
  const cell = element(
    'span',
    link('#' + record.id, local('Entry', 'Запись')),
    ' · ',
    link(record.url, local('Source', 'Источник')),
  );
  if (record.proof) cell.append(' · ', link(record.proof, local('Further source', 'Ещё источник')));
  for (const a of cell.querySelectorAll('a'))
    a.setAttribute('aria-label', a.textContent + ' (' + context + ')');
  return cell;
}

function table(pair) {
  const sameVenue = pair[0].venue === pair[1].venue;
  const headers = pair.map((record) => {
    const { name, city } = record[lang];
    const th = element('th', name, element('small', city + ' · ' + region(record.country)));
    if (sameVenue) {
      const distinctYear = record.year && pair[0].year !== pair[1].year;
      th.append(element('small', distinctYear ? date(record) : record.by || record[lang].description));
    }
    th.scope = 'col';
    return th;
  });
  const result = element(
    'table',
    element('caption', local('Two stagings of The Nutcracker', 'Две постановки «Щелкунчика»')),
    element('thead', element('tr', ...headers)),
  );
  // A full-width row-group heading leaves space for both columns on narrow screens.
  function row(title, render) {
    const th = element('th', title);
    th.scope = 'rowgroup';
    th.colSpan = 2;
    result.append(
      element(
        'tbody',
        element('tr', th),
        element('tr', ...pair.map((record) => element('td', render(record)))),
      ),
    );
  }
  row(local('Choreography or staging credit', 'Хореография или постановка (латиницей)'), (record) => {
    if (!record.by) return missing;
    const credit = element('span', record.by);
    credit.lang = 'en';
    return credit;
  });
  row(local('Date', 'Дата'), date);
  row(local('Interpretation and staging notes', 'Трактовка и детали постановки'), note);
  row(local('Evidence', 'Свидетельства'), evidence);
  row(local('Follow the records', 'Ссылки на записи'), sources);
  return result;
}

function picker(number, catalog, fold, changed) {
  const name = local('Production ', 'Постановка ') + number;
  const query = element('input');
  query.type = 'search';
  query.autocomplete = 'off';
  query.maxLength = 100;
  query.setAttribute('aria-describedby', 'pair-help');
  const select = element('select');
  const count = element('span');
  count.setAttribute('role', 'status');
  const group = element(
    'fieldset',
    element('legend', name),
    element('label', local('Search', 'Поиск'), query),
    element('label', local('Choose a production', 'Выберите постановку'), select),
    count,
  );

  // Create each native option once. Removing non-matches keeps them out of
  // the platform picker even in browsers that ignore hidden on options.
  const options = catalog.map(({ label, id }) => new Option(label, id));
  select.append(...options);
  function filter(preferred) {
    const words = fold(query.value).split(' ').filter(Boolean);
    let matches = 0,
      selected,
      next = null;
    for (let i = catalog.length - 1; i >= 0; i--) {
      const option = options[i];
      const { id, text } = catalog[i];
      if (!words.every((word) => text.includes(word))) {
        option.remove();
        continue;
      }
      if (!option.parentNode) select.insertBefore(option, next);
      if (id === preferred) selected = option;
      next = option;
      matches++;
    }
    if (selected) selected.selected = true;
    else select.selectedIndex = matches ? 0 : -1;
    select.disabled = !matches;
    const message = matches
      ? local('Results', 'Найдено') + ' · ' + matches
      : local('No matches. Try a shorter search.', 'Ничего не найдено. Сократите запрос.');
    if (count.textContent !== message) count.textContent = message;
  }
  query.addEventListener('input', () => {
    filter(select.value);
    changed();
  });
  select.addEventListener('change', changed);
  return {
    group,
    select,
    choose(id) {
      query.value = '';
      filter(id);
    },
  };
}

export function prepare(panel, productions, fold, copyLink, onPair) {
  const records = new Map(productions.map((record) => [record.id, record]));
  const catalog = productions.map((record) => {
    const { id, country, by, year, en, ru: russian } = record;
    const { name, city, description } = record[lang];
    // Two versions by the same company can have neither a date nor a named choreographer.
    const detail = record.when && !by && !year ? description : '';
    const label = [name, city, year, by, detail].filter(Boolean).join(' · ');
    const text = fold(
      [
        label,
        id,
        country,
        region(country),
        document.getElementById('land-' + country).dataset.alias,
        en.name,
        en.city,
        en.description,
        russian.name,
        russian.city,
        russian.description,
        readings[id]?.[1],
      ].join(' '),
    );
    return { id, label, text };
  });
  const collator = new Intl.Collator(lang);
  catalog.sort((a, b) => collator.compare(a.label, b.label));
  const result = panel.querySelector('#comparison');
  const status = panel.querySelector('.pair-state');
  const copy = panel.querySelector('.copy');
  const pickers = [1, 2].map((n) => picker(n, catalog, fold, () => render(true)));
  const selected = () => pickers.map((p) => p.select.value);
  panel.querySelector('#pickers').replaceChildren(...pickers.map((p) => p.group));
  copy.addEventListener('click', () => copyLink(copy, 'compare=' + selected().join(',')));
  const jump = panel.querySelector('.jump-pair');
  jump.addEventListener('click', () => {
    result.focus({ preventScroll: true });
    result.scrollIntoView();
  });
  panel.querySelector('#pair').hidden = false;

  let rendered;
  function render(changed) {
    const ids = selected();
    if (changed && ids.every((id, i) => id === rendered?.[i])) return;
    rendered = ids;
    const available = ids.every((id) => records.has(id));
    const same = ids[0] === ids[1];
    copy.parentElement.querySelector('.copy-result')?.remove();
    copy.disabled = !available || same;
    jump.disabled = copy.disabled;
    status.textContent =
      same && available ? local('Choose two different productions.', 'Выберите две разные постановки.') : '';
    if (copy.disabled) result.replaceChildren();
    else result.replaceChildren(table(ids.map((id) => records.get(id))));
    if (changed) onPair(copy.disabled ? null : ids);
  }

  return {
    choose(ids) {
      const valid = ids.length === 2 && ids.every((id) => records.has(id));
      pickers.forEach((p, i) => p.choose(valid ? ids[i] : ''));
      if (!valid)
        pickers.forEach((p) => {
          p.select.selectedIndex = -1;
        });
      render(false);
      if (!valid)
        status.textContent = local(
          'This comparison is unavailable. Choose two productions.',
          'Это сравнение недоступно. Выберите две постановки.',
        );
    },
  };
}
