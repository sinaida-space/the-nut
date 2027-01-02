// The first screen and story share these references across a single module handoff.
export const root = document.documentElement;
export const main = document.querySelector('main');
export const door = document.getElementById('gate');
export const menu = document.getElementById('d-contents');
export const groups = [...menu.querySelectorAll('details')];
export const wideProgramme = matchMedia('(min-width: 761px) and (min-height: 521px)');
export const opening = { skip: location.hash === '#main', chosen: false };

// A modal programme covers both entrance screens. Stop drawing behind it
// and schedule the next frame when the dialog or background tab returns.
export const covered = () => document.hidden || root.classList.contains('under');
export function resumeOnReturn(wake) {
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('close', wake, true);
  return () => {
    document.removeEventListener('visibilitychange', wake);
    document.removeEventListener('close', wake, true);
  };
}

export function primary(event) {
  return (
    !event.defaultPrevented &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    event.button === 0
  );
}

const MODE = 'the-nut-mode';
export const keep = {
  get() {
    try {
      return sessionStorage.getItem(MODE);
    } catch {
      return null;
    }
  },
  set(mode) {
    try {
      sessionStorage.setItem(MODE, mode);
    } catch {
      /* Continue without a preference when storage is disabled. */
    }
  },
};

function targetAt(hash) {
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null;
  }
}

export function chapterAt(hash) {
  const el = targetAt(hash);
  return el !== main && el?.closest('main') ? el : null;
}

export function noteAt(hash) {
  const el = targetAt(hash);
  const d = el?.closest('dialog.lid');
  return d && d.id !== 'd-place' ? { d, el } : null;
}

export function shutDoor() {
  clearTimeout(opening.doorEnd);
  door.hidden = true;
  opening.room?.leave();
  opening.room = null;
}

export function skipOpening() {
  opening.skip = true;
  if (root.classList.contains('asking')) {
    document.querySelector('#tongue a[lang="ru"]').hash = '#main';
    document.querySelector('#tongue a[lang="en"]').focus();
  } else if (!door.hidden && !door.inert) {
    door.querySelector('.choice button').focus();
  }
}

// Language links are removed after the choice. Never include them in a
// saved focus index, which must also work on a fresh page after a reload.
export function storyEntries() {
  return [...document.querySelectorAll('a[href]:not(.skip, #tongue a, .noscript a), button[data-deep]')];
}
