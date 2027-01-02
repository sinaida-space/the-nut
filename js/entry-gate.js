import { gate } from './gate.js';
import { say } from './words.js';
import { excursion, plain } from './return.js';
import {
  door,
  groups,
  menu,
  opening,
  root,
  skipOpening,
  storyEntries,
  wideProgramme,
} from './entry-state.js';
import { hall, ring } from './story-sound.js';

// The programme is already in the document. Readers can browse, change
// motion or leave for a resource without downloading the illustrated scenes.
function pocket(signal, programme) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = say('Explore by\u00a0topic');
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', 'd-contents');
  button.addEventListener('click', () => {
    button.focus({ preventScroll: true });
    if (signal.aborted) return programme();
    for (const group of groups) group.open = wideProgramme.matches && group === groups[0];
    root.classList.add('under');
    menu.showModal();
    menu.scrollTop = 0;
  });
  menu.addEventListener(
    'close',
    () => {
      if (!menu.open) root.classList.remove('under');
    },
    { signal },
  );
  menu.addEventListener(
    'click',
    (event) => {
      if (event.target === menu || event.target.closest('.shut')) return menu.close();
      const link = event.target.closest('a');
      if (!link || !plain(event)) return;
      if (!link.matches('.note, .leave')) return visit(event);
      event.preventDefault();
      menu.close();
      root.classList.remove('under');
      programme(link);
    },
    { signal },
  );
  button.className = 'pocket';
  door.querySelector('.new').prepend(button);
}

// The regular navigation handlers take over when the story loads.
function visit(event) {
  const link = event.target.closest('a[href]');
  if (!link || !plain(event)) return;
  const inMenu = menu.contains(link);
  const to = excursion(link, inMenu);
  if (!to) return;
  event.preventDefault();
  const entry = storyEntries().indexOf(link);
  const stop = { entered: false, y: 0, entry };
  if (inMenu) {
    const group = groups.find((d) => d.open);
    Object.assign(stop, {
      menu: true,
      group: group?.dataset.group,
      top: menu.scrollTop,
      list: group?.querySelector('.leafs').scrollTop ?? 0,
    });
  }
  history.replaceState({ ...history.state, stop }, '');
  location.assign(to);
}

export function showGate({ signal, programme, enter }) {
  root.classList.remove('asking');
  pocket(signal, programme);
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
