// The text version: how the topics of a chapter stand on the grid.
import { start } from './walk.js';
const chapters = [...document.querySelectorAll('.chapter')].map((room) => ({ track: room.querySelector('.track'), topics: [...room.querySelectorAll('.topic')] }));
start((on = true) => {
  if (!on) for (const c of chapters) { c.track.append(...c.topics); for (const p of c.track.querySelectorAll('.pair')) p.remove(); for (const t of c.topics) { t.style.width = ''; t.querySelector('.body').style = ''; } }
  else {
    for (const c of chapters) {
      const s = getComputedStyle(c.topics[0].querySelector('.body')), gap = parseFloat(s.columnGap), col = parseFloat(s.columnWidth) + gap, half = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--m')) * 3 + parseFloat(getComputedStyle(document.documentElement).fontSize) * 3.5;
      // two short topics share one column, each in its own half of the page
      const box = Object.assign(document.createElement('div'), { className: 'pair' }); c.track.append(box);
      const short = c.topics.map((t) => { const from = t.nextSibling; box.append(t); const h = t.offsetHeight ? t.lastElementChild.getBoundingClientRect().bottom - t.getBoundingClientRect().top : 1e9; c.track.insertBefore(t, from); return h < half; }); box.remove();
      for (let i = 0; i < c.topics.length; i++) if (short[i] && short[i + 1]) { const p = box.cloneNode(); c.topics[i].before(p); p.append(c.topics[i], c.topics[++i]); }
      for (const t of c.topics) if (!t.closest('.pair')) {
        const body = t.querySelector('.body'), head = t.querySelector('h3'); t.style.width = `${col}px`; head?.classList.remove('loud');
        let columns = Math.max(1, Math.round((body.scrollWidth + gap) / col)); const fits = (n) => { body.style.columns = `${n} auto`; body.style.width = `${n * col - gap}px`; return body.scrollWidth <= body.clientWidth + 2; };
        while (columns > 1 && fits(columns - 1)) columns--; while (!fits(columns) && columns < 60) columns++;
        const wide = Math.max(columns, head && head.textContent.length > 3 ? 2 : 1); t.style.width = `${wide * col}px`;
        if (head && (head.textContent.length < 5 || head.textContent.length * 0.36 * Math.min(innerWidth * 0.07, half / 3 * 1.35) < wide * col * 0.92)) head.classList.add('loud');
      }
    }
  }
});
