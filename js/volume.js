// One speaker icon and one volume panel, shared by the story and the rooms.
import { say } from './words.js';

export const SPEAKER_SVG = '<svg class="speaker" viewBox="0 0 24 24" aria-hidden="true">'
  + '<path d="M3.5 9.5H7.2L11.8 5.5V18.5L7.2 14.5H3.5Z"/>'
  + '<path class="w1" d="M15.2 9.2a4 4 0 0 1 0 5.6"/>'
  + '<path class="w2" d="M18 6.6a7.6 7.6 0 0 1 0 10.8"/>'
  + '<path class="mute" d="M3.5 4.5L17.5 18.5"/>'
  + '</svg>';

let count = 0;

export function volumeControl(player, { button = null } = {}) {
  let open = false;
  const uid = ++count;
  const panelId = uid === 1 ? 'sound-panel' : `sound-panel-${uid}`;
  const inputId = uid === 1 ? 'sound-level' : `sound-level-${uid}`;

  let el;
  if (button) {
    el = button.closest('.voice');
    if (!el) {
      el = document.createElement('div');
      el.className = 'voice';
      button.replaceWith(el);
      el.append(button);
    }
    button.removeAttribute('aria-pressed');
    if (!button.querySelector('svg.speaker')) button.innerHTML = SPEAKER_SVG;
  } else {
    el = document.createElement('div');
    el.className = 'voice';
    button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = SPEAKER_SVG;
    el.append(button);
  }

  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', panelId);

  const panel = document.createElement('div');
  panel.className = 'volume-panel';
  panel.id = panelId;
  panel.hidden = true;

  const label = document.createElement('label');
  label.htmlFor = inputId;
  label.textContent = say('Volume');

  const range = document.createElement('input');
  range.type = 'range';
  range.id = inputId;
  range.min = '0';
  range.max = '100';
  range.step = '5';

  panel.append(label, range);
  button.after(panel);

  const sync = () => {
    const on = !!player.on;
    const v = on ? Math.max(0, Math.min(1, player.volume)) : 0;
    const heard = on && v > 0;
    const pct = heard ? Math.round((v * 100) / 5) * 5 : 0;
    el.dataset.level = !heard ? '0' : v < 0.5 ? '1' : '2';
    button.setAttribute('aria-label', say(heard ? 'Sound, on' : 'Sound, off'));
    range.value = String(pct);
    range.style.setProperty('--v', `${pct}%`);
  };

  const onDocPointer = (e) => {
    if (open && !el.contains(e.target)) close();
  };
  const onDocKey = (e) => {
    if (!open || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close(true);
  };
  const onFocusOut = (e) => {
    if (open && e.relatedTarget && !el.contains(e.relatedTarget)) close();
  };
  const watch = new MutationObserver((list) => {
    if (!open) return;
    for (const m of list) {
      const d = m.target;
      if (d.tagName === 'DIALOG' && d.open && !d.contains(el)) { close(); return; }
    }
  });

  function openPanel() {
    if (open) return;
    open = true;
    panel.hidden = false;
    el.classList.add('open');
    button.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', onDocPointer, true);
    document.addEventListener('keydown', onDocKey, true);
    el.addEventListener('focusout', onFocusOut);
    watch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  }

  function close(refocus = false) {
    if (!open) return;
    open = false;
    panel.hidden = true;
    el.classList.remove('open');
    button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onDocPointer, true);
    document.removeEventListener('keydown', onDocKey, true);
    el.removeEventListener('focusout', onFocusOut);
    watch.disconnect();
    if (refocus) button.focus();
  }

  button.addEventListener('click', () => {
    if (open) { close(); return; }
    sync();
    openPanel();
  });

  range.addEventListener('input', () => {
    const v = Number(range.value) / 100;
    player.set(v > 0, v);
    sync();
  });
  sync();
  return { el, button, panel, range, sync, close, get open() { return open; } };
}
