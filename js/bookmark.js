// @ts-check
// A passage ID survives reflow and a language switch. Reading never auto-scrolls.
const key = 'the-nut-bookmark';
const ru = document.documentElement.lang === 'ru';
const edition = ru ? 'ru' : 'en';

function saved() {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw)?.[edition];
    return typeof value === 'string' && /^[\p{L}\p{M}\d-]*$/u.test(value) ? value : null;
  } catch {
    return null;
  }
}

export function activateResume() {
  const link = document.querySelector('#gate .new a[href^="text."], #gate .new a[data-reading-label]');
  if (!(link instanceof HTMLAnchorElement)) return;
  const id = saved();
  link.dataset.readingLabel ??= link.textContent ?? '';
  link.hash = id || '';
  link.textContent = id ? (ru ? 'Продолжить чтение' : 'Resume reading') : link.dataset.readingLabel;
}

export function bookmark() {
  const container = document.querySelector('#map > p');
  if (!container) return;
  try {
    sessionStorage.getItem(key);
  } catch {
    return;
  }
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.autocomplete = 'off';
  input.id = 'bookmark';
  const label = document.createElement('label');
  label.append(input, ru ? 'Запомнить место в этой вкладке' : 'Save my place in this tab');
  const resume = document.createElement('a');
  resume.className = 'resume';
  container.append(label, resume);

  function sync() {
    const id = saved();
    input.checked = id !== null;
    const target = id && document.getElementById(id);
    resume.hidden = !target;
    if (target) {
      resume.href = '#' + id;
      const title = target.querySelector('h2') || target;
      resume.textContent = (ru ? 'Продолжить · ' : 'Resume · ') + title.textContent;
    }
  }

  function storePlace() {
    if (!input.checked) return;
    const chapters = [...document.querySelectorAll('.chapter')];
    const above = (/** @type {Element} */ el) => el.getBoundingClientRect().top <= innerHeight * 0.3;
    const chapter = chapters.findLast(above);
    if (!chapter && saved() !== null) return;
    const heading = chapter && [...chapter.querySelectorAll('h3[id], h4[id]')].findLast(above);
    const id = heading?.id ?? chapter?.id ?? '';
    const translated = heading?.id ?? chapter?.getAttribute('data-translation') ?? '';
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify(ru ? { ru: id, en: translated } : { en: id, ru: translated }),
      );
    } catch {
      input.checked = false;
      input.disabled = true;
      label.append(ru ? ' (недоступно)' : ' (unavailable)');
    }
  }

  input.addEventListener('change', () => {
    if (input.checked) storePlace();
    else {
      try {
        sessionStorage.removeItem(key);
      } catch {
        /* Storage is disabled. */
      }
    }
    sync();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) storePlace();
    else sync();
  });
  addEventListener('pagehide', storePlace);
  addEventListener('pageshow', sync);
  sync();
}
