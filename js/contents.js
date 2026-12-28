// Both reading rooms share one menu. Only chapter links count towards reading progress.
import { say, page } from './words.js';
import { backLink } from './return.js';

export function contents(main, doors) {
  const side = Object.assign(document.createElement('nav'), { id: 'side', ariaLabel: say('Where you are') });
  side.innerHTML = '<div class="in"><button type="button" aria-expanded="false" aria-controls="chapters"><span></span><span></span></button><div class="list" id="chapters"><ol></ol><a class="home"></a></div></div>';
  const list = side.querySelector('ol'), bar = side.querySelector('button'), [where, count] = bar.children;
  const names = doors.map((door) => {
    const link = document.createElement('a');
    link.href = door.hash;
    link.textContent = door.querySelector('b').textContent;
    list.appendChild(document.createElement('li')).append(link);
    return link;
  });
  const home = backLink(Object.assign(side.querySelector('.home'), { href: page('index.html'), textContent: say('Pictures and music') }));
  main.prepend(side);
  function open(on) {
    side.classList.toggle('open', on);
    bar.setAttribute('aria-expanded', on);
  }
  bar.addEventListener('click', () => open(!side.classList.contains('open')));
  side.addEventListener('click', (e) => { if (e.target.closest('a')) open(false); });
  side.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && side.classList.contains('open')) { open(false); bar.focus(); }
  });
  const dismiss = (e) => { if (side.classList.contains('open') && !side.contains(e.target)) open(false); };
  document.addEventListener('pointerdown', dismiss);
  document.addEventListener('focusin', dismiss);

  let current;
  function progress(now, walking = false, bottom = main.getBoundingClientRect().bottom) {
    const left = Math.min(0, bottom - innerHeight), low = innerWidth <= 900;
    side.style.transform = left ? low ? `translateY(${Math.min(120, -left)}%)` : `translateY(${left * 1.2}px)` : '';
    document.documentElement.classList.toggle('parting', left < 0);
    side.toggleAttribute('inert', left < (low ? -100 : -innerHeight * 0.6));
    side.classList.toggle('early', !walking && !now);
    if (current !== now?.i || !where.textContent) {
      if (current !== undefined) {
        names[current].removeAttribute('aria-current');
        names[current].style.removeProperty('--done');
      }
      current = now?.i;
      if (now) names[current].setAttribute('aria-current', 'location');
      where.textContent = now ? names[current].textContent : say('Contents');
      count.textContent = now ? say('{i} of {n}', { i: current + 1, n: names.length }) : '';
    }
    const value = now ? now.t.toFixed(4) : '0';
    if (now) names[current].style.setProperty('--done', value);
    side.style.setProperty('--all', value);
  }
  return { side, home, names, progress };
}
