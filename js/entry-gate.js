import { gate } from './gate.js';
import { power } from './power.js';
import { say } from './words.js';
import { excursion, plain } from './return.js';
import { door, opening, root, skipOpening, storyEntries } from './entry-state.js';
import { hall, ring } from './story-sound.js';

function pocket(open) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = say('Explore by\u00a0topic');
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', 'd-contents');
  button.addEventListener('click', () => {
    button.focus({ preventScroll: true });
    open();
  });
  button.className = 'pocket';
  door.querySelector('.new').prepend(button);
}

// The regular navigation handlers take over when the story loads.
function visit(event) {
  const link = event.target.closest('a[href]');
  if (!link || !plain(event)) return;
  const to = excursion(link, false);
  if (!to) return;
  event.preventDefault();
  const entry = storyEntries().indexOf(link);
  history.replaceState({ ...history.state, stop: { entered: false, y: 0, entry } }, '');
  location.assign(to);
}

export function showGate({ signal, programme, enter }) {
  root.classList.remove('asking');
  if (power.phone) pocket(programme);
  door.hidden = false;
  opening.room = gate(door);
  opening.mute = () => hall.set(false);
  door.addEventListener('click', visit, { signal });
  for (const button of door.querySelectorAll('.choice button')) {
    button.addEventListener('click', () => {
      if (opening.chosen) return;
      opening.chosen = true;
      hall.choose('overture', true);
      try {
        ring(button.value === 'sound');
      } catch {
        ring(false);
      } // Some embedded browsers disable Web Audio.
      button.classList.add('chosen');
      door.inert = true;
      door.setAttribute('aria-busy', 'true');
      opening.room?.feel(button.value);
      enter();
    });
  }
  if (opening.skip) skipOpening();
  import('./bookmark.js')
    .then(({ activateResume }) => {
      activateResume();
      addEventListener('pageshow', (event) => {
        if (event.persisted && !door.hidden) activateResume();
      });
    })
    .catch(() => {});
}
