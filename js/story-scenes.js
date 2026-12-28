// The desktop scenery is mounted only after WebGL succeeds. The columns on
// phones and on quiet desktops use their own illustrations and controls.
import { $, $$ } from './story-dom.js';
import { say } from './words.js';
import { flight } from './storm.js';
import { clamp, smooth } from './math.js';
import { quiet } from './power.js';

// A hundred candles in the shape of a tree: 1, 3, 5 and so on up to 19. Forty-five of them take fire.
function candlesInTheHouse() {
  const house = $('.house > div'),
    candles = [];
  for (let row = 0; row < 10; row++)
    for (let i = 0, n = 2 * row + 1; i < n; i++) {
      const el = document.createElement('i'),
        a = i - row;
      el.style.cssText = `left:${50 + a * 4.7}%;top:${5 + row * 9.3 + 0.055 * a * a}%;--w:${((row * 7 + i * 13) % 10) / 10}`;
      house.append(el);
      candles.push([el, Math.abs(Math.sin(row * 7.3 + i * 12.9) * 43758.5) % 1]);
    }
  const order = candles.sort((a, b) => a[1] - b[1]).map(([el]) => el);
  let full = -1;
  return (part) => {
    const n = Math.round(45 * part);
    if (n !== full) {
      full = n;
      order.forEach((el, i) => el.classList.toggle('lit', i < n));
    }
  };
}

export function scenery({ redraw, busy, versions, tour }) {
  const ornaments = $$('.tree li');
  const index = (n) => ((n % ornaments.length) + ornaments.length) % ornaments.length;
  const spin = $('#spin'),
    told = $('.round span'),
    bill = $('#bill');
  const house = $('.house');
  // The frozen window with Evgenia's flower and the stage where the papers fall. Each is built when its chapter comes near.
  const sets = {
    memory: {
      el: $('.garden'),
      make: async (c) => (await import('./breath.js')).breath(c, { density: 1, still: quiet.matches }),
      at: (t) => clamp((t - 0.58) / 0.42) * 0.785, // the cross stands in the snow; from here storm.js leads on
      seen: (t) => smooth(0.57, 0.63, t),
      calm: 0.17,
    },
    papers: {
      el: $('.fall'),
      make: async (c) => (await import('./papers.js')).create(c, { density: 1, still: quiet.matches }),
      at: (t) => clamp(t / 0.66),
      seen: (t) => 1 - smooth(0.62, 0.7, t),
      calm: 0.62,
    },
  };
  const panels = Object.entries(sets);
  let cover = 0,
    drawProp = null,
    seat;
  function build(act) {
    const s = sets[act.id];
    if (!s || s.asked) return;
    s.asked = true;
    Promise.resolve()
      .then(() => s.make(s.el.firstElementChild))
      .then(async (draw) => {
        await draw?.ready;
        s.draw = draw;
        redraw();
      })
      .catch(() => {
        s.el.remove();
      });
  }

  // The ornaments can be turned by dragging, scrolling sideways, using the
  // arrow keys or choosing either of the two buttons.
  let hold = null;
  const settle = () => {
    tour.to = Math.round(tour.to);
    told.textContent = say('{i} of {n}', { i: index(tour.to) + 1, n: ornaments.length });
    redraw();
  };
  spin.addEventListener('pointerdown', (e) => {
    hold = [e.clientX, tour.to];
    spin.setPointerCapture(e.pointerId);
  });
  spin.addEventListener('pointermove', (e) => {
    if (hold) {
      tour.to = hold[1] - (e.clientX - hold[0]) / Math.max(260, innerWidth * 0.34);
      redraw();
    }
  });
  spin.addEventListener('pointerup', (e) => {
    if (!hold) return;
    const far = (e.clientX - hold[0]) / innerWidth;
    if (Math.abs(far) > 0.05 && Math.round(tour.to) === hold[1]) tour.to = hold[1] - Math.sign(far);
    hold = null;
    settle();
  });
  spin.addEventListener('pointercancel', () => {
    hold = null;
    settle();
  });
  let quietly = 0;
  versions.el.addEventListener(
    'wheel',
    (e) => {
      if (busy() || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      tour.to += e.deltaX / 420;
      clearTimeout(quietly);
      quietly = setTimeout(settle, 180);
      redraw();
    },
    { passive: false },
  );
  for (const b of $$('.round button'))
    b.addEventListener('click', () => {
      tour.to = Math.round(tour.to) + +b.dataset.turn;
      settle();
    });
  addEventListener('keydown', (e) => {
    if (
      e.defaultPrevented ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      busy() ||
      !versions.el.classList.contains('ready') ||
      !/^Arrow(Left|Right)$/.test(e.key) ||
      e.target.isContentEditable ||
      e.target.closest?.('input, select, textarea')
    )
      return;
    e.preventDefault();
    tour.to = Math.round(tour.to) + (e.key === 'ArrowRight' ? 1 : -1);
    settle();
  });

  function read(active, clear, words, now, aspect, passing) {
    // the tree of versions: its title first, then the ornament that faces the reader
    const v = versions.through,
      calm = quiet.matches,
      whole = active === versions ? 1 : 0;
    const ready = whole * (calm ? 1 : smooth(0.34, 0.42, v)) * clear;
    versions.el.classList.toggle('ready', ready > 0.5);
    versions.el.style.setProperty('--ready', ready.toFixed(3));
    const billAlpha = whole && !calm && v < 0.33 ? clear : 0;
    bill.style.setProperty('--bill', billAlpha.toFixed(3)); // the HTML title takes over if the veil goes away
    if (whole && !calm)
      words.push({ el: bill, settle: smooth(0, 0.12, v), wear: smooth(0.22, 0.32, v), alpha: billAlpha });
    const near = Math.round(tour.at),
      off = Math.abs(tour.at - near),
      one = index(near);
    ornaments.forEach((li, i) => {
      li.style.opacity = i === one ? (ready * (1 - smooth(0.12, 0.34, off))).toFixed(3) : 0;
      li.classList.toggle('away', i !== one);
    });
    if (ready > 0.01)
      words.push({
        el: $('h3', ornaments[one]),
        settle: 1 - smooth(0.05, 0.4, off),
        wear: 0,
        alpha: ready * (1 - smooth(0.16, 0.36, off)),
      });

    // The garden and falling papers have their own canvas. An unavailable
    // optional picture should leave the scene under it visible.
    cover = 0;
    drawProp = null;
    for (const [id, set] of panels) {
      const { el, draw } = set;
      // the grave stays on screen until the storm has closed over it
      const way = id === 'memory' ? passing?.way : undefined;
      if ((active?.id !== id && way === undefined) || !draw) {
        if (!el.hidden) el.hidden = true;
        continue;
      }
      const act = way === undefined ? active : passing.from;
      const seen = way === undefined ? set.seen(act.through) * clear : flight(way).grave;
      el.hidden = !calm && seen < 0.004;
      el.style.opacity = calm ? 1 : seen.toFixed(3);
      if (!el.hidden) {
        cover = seen;
        drawProp = () => draw(calm ? set.calm : set.at(act.eased), calm ? 3 : now / 1000, aspect, way ?? 0);
      }
    }

    if (active?.id !== 'cities') {
      if (!house.hidden) house.hidden = true;
      return;
    }
    const t = active.through;
    house.hidden = calm && (t < 0.42 || t > 0.86);
    house.style.opacity = (calm ? clear : clear * (1 - smooth(0.84, 0.94, t))).toFixed(3);
    house.style.setProperty('--t', calm ? 0.5 : t.toFixed(4));
    seat ??= candlesInTheHouse();
    seat(calm ? 1 : smooth(0.38, 0.54, t));
  }

  return {
    build,
    read,
    paint() {
      drawProp?.();
      drawProp = null;
      return cover;
    },
  };
}
