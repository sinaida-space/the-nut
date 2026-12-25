// The thread of the evening: one lamp for every step, the lit one says where you are.
const links = [...document.querySelectorAll('#steps a')], sections = links.map((a) => document.querySelector(a.hash));
const here = document.createElement('p'); here.id = 'here'; here.setAttribute('aria-hidden', 'true'); document.body.append(here);
for (const a of links) { const label = document.createElement('span'); label.textContent = a.textContent; a.replaceChildren(label); }
const name = () => { here.textContent = links.find((a) => a.hasAttribute('aria-current'))?.textContent ?? ''; };
new MutationObserver(name).observe(document.querySelector('#steps'), { subtree: true, attributeFilter: ['aria-current'] });

// the moving evening marks the step itself; the page to read is marked here
let due = false;
const mark = () => { due = false; if (document.documentElement.classList.contains('alive')) return;
  let i = 0; while (i < sections.length - 1 && sections[i + 1].getBoundingClientRect().top < innerHeight * 0.4) i++;
  links.forEach((a, k) => a.toggleAttribute('aria-current', k === i)); };
addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(mark); } }, { passive: true });
addEventListener('load', mark);
