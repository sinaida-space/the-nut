// Keep the native scroll position, fragment navigation, find-in-page and history restoration.
import { bookmark } from './bookmark.js';
import { contents } from './contents.js';
import { trackSections } from './sections.js';

const chapters = [...document.querySelectorAll('.chapter')];
const doors = chapters.map((chapter) => document.querySelector(`#map a[href="#${chapter.id}"]`));
const main = document.querySelector('main');
const { progress } = contents(main, doors);

bookmark();
const meter = document.createElement('div');
meter.setAttribute('role', 'progressbar');
meter.ariaLabel = document.documentElement.lang === 'ru' ? 'Прочитано' : 'Reading progress';
meter.className = 'reading-progress';
document.body.append(meter);

let frame;
const fraction = (distance, length) => Math.max(0, Math.min(1, distance / Math.max(1, length)));
function show() {
  frame = 0;
  const y = scrollY,
    h = innerHeight;
  const { bottom } = position(main);
  const i = chapters.findLastIndex((chapter) => position(chapter).top <= y + h * 0.3);
  meter.toggleAttribute('hidden', i < 0);
  if (i < 0) return progress(null, false, bottom - y);
  const start = position(chapters[0]).top;
  const end = position(chapters.at(-1)).bottom;
  const value = fraction(y - start, end - start - h);
  meter.style.transform = `scaleX(${value})`;
  const percent = String(Math.round(value * 100));
  if (meter.getAttribute('aria-valuenow') !== percent) meter.setAttribute('aria-valuenow', percent);
  const { top, height } = position(chapters[i]);
  progress({ i, t: fraction(y - top, height - h * 0.7) }, false, bottom - y);
}
const once = () => {
  frame ||= requestAnimationFrame(show);
};
addEventListener('scroll', once, { passive: true });
const { position } = trackSections(main, once);

// A heading is also its permanent link, useful for citing an individual passage.
for (const heading of document.querySelectorAll('h3[id], h4[id]')) {
  if (heading.querySelector('a')) continue;
  const link = document.createElement('a');
  link.href = '#' + heading.id;
  link.append(...heading.childNodes);
  heading.append(link);
}
show();
