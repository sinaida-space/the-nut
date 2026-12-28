// The same step lights up in the theatre and in the page to read.
const links = [...document.querySelectorAll('#steps a')], sections = links.map((a) => document.querySelector(a.hash));
const here = document.createElement('p'); here.id = 'here'; here.setAttribute('aria-hidden', 'true'); document.body.append(here);
for (const a of links) { const label = document.createElement('span'); label.textContent = a.textContent; a.replaceChildren(label); }

let current;
export function markStep(section) {
  if (current === section) return;
  current = section;
  const link = links[sections.indexOf(section)];
  document.querySelector('#steps [aria-current]')?.removeAttribute('aria-current');
  link?.setAttribute('aria-current', 'step');
  here.textContent = link?.textContent ?? '';
}

let due = false;
function mark() {
  due = false;
  if (document.documentElement.classList.contains('alive')) return;
  let i = -1;
  while (i + 1 < sections.length && sections[i + 1].getBoundingClientRect().top < innerHeight * 0.4) i++;
  markStep(sections[i]);
}
const schedule = () => { if (!due) { due = true; requestAnimationFrame(mark); } };
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule);
addEventListener('load', mark);
