import { fragmentTarget, replaceAddress } from './return.js';

// A direct link can point at the whole note or a citation inside it.
// Button openings temporarily borrow the current history entry.
export function linkNote(dialog, button) {
  let previous = '';
  function follow() {
    const target = fragmentTarget();
    if (!dialog.contains(target)) {
      if (dialog.open) dialog.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
    if (target === dialog) return;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center' });
  }
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', () => {
    previous = location.hash;
    replaceAddress('#' + dialog.id);
    follow();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (dialog.contains(fragmentTarget())) replaceAddress(previous || location.pathname + location.search);
    previous = '';
    if (document.activeElement === document.body) document.querySelector('main').focus({ preventScroll: true });
  });
  addEventListener('hashchange', follow);
  follow();
}
