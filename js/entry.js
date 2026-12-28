// A first visit only needs the language screen. The illustrated story is
// requested on entry, on opening the programme or when following a deep link.
import { power } from './power.js';
import {
  chapterAt,
  keep,
  main,
  noteAt,
  opening,
  primary,
  root,
  shutDoor,
  skipOpening,
} from './entry-state.js';

const boot = new AbortController();
const { signal } = boot;
const contents = document.getElementById('contents');
let engine;

function unavailable(error) {
  console.error('Unable to open the story', error);
  boot.abort();
  opening.tongue?.();
  shutDoor();
  dispatchEvent(new Event('nut:unavailable'));
  opening.mute?.();
}

function story() {
  engine ??= import('./variants.js').then((module) => {
    // All further navigation and focus changes belong to the story.
    boot.abort();
    root.dataset.entry = 'story';
    return module;
  });
  return engine;
}

function programme() {
  contents.setAttribute('aria-busy', 'true');
  story()
    .then((module) => module.showProgramme())
    .catch(unavailable)
    .finally(() => contents.removeAttribute('aria-busy'));
}

async function begin() {
  const { showGate } = await import('./entry-gate.js');
  // A chapter may already have opened from the programme on a slow link.
  if (!root.classList.contains('waiting')) return;
  showGate({
    signal,
    programme,
    enter: () => {
      // The phone has its own opening. Skipping and deep links bypass both.
      const intro = power.phone || opening.skip ? null : import('./prelude.js').catch(() => null);
      Promise.all([story(), intro])
        .then(([module, first]) => module.enterFromGate(first?.prelude))
        .catch(unavailable);
    },
  });
  if (root.dataset.entry !== 'story') root.dataset.entry = 'gate';
}

async function start() {
  root.dataset.entry = 'starting';
  if (power.phone) root.classList.add('flat');
  const stop = history.state?.stop;
  if (keep.get() || stop?.entered || (!stop && (chapterAt(location.hash) || noteAt(location.hash)))) {
    return story();
  }
  main.inert = true;
  root.classList.add('waiting');
  contents.addEventListener('click', programme, { signal });
  document.querySelector('.skip').addEventListener(
    'click',
    (event) => {
      if (!primary(event)) return;
      event.preventDefault();
      skipOpening();
    },
    { signal },
  );
  addEventListener(
    'hashchange',
    () => {
      if (chapterAt(location.hash) || noteAt(location.hash)) story().catch(unavailable);
    },
    { signal },
  );

  if (root.classList.contains('asking')) {
    const { ask } = await import('./tongue.js');
    if (!root.classList.contains('asking')) return;
    opening.tongue = ask(document.getElementById('tongue'), () => begin().catch(unavailable));
    if (root.dataset.entry !== 'story') root.dataset.entry = 'language';
    if (opening.skip) skipOpening();
  } else {
    await begin();
  }
  // With the back-forward cache disabled a saved menu, note or link still
  // needs its scroll position and keyboard focus restored.
  if (stop) await story();
}

// Without the pre-paint script the page is already in its reading layout.
// Starting a partial stage here would leave those paragraphs inert.
if (root.classList.contains('js')) start().catch(unavailable);
