// Shared playback for the scroll-driven Flight and Snowfall rooms.
import { clamp, smooth } from './math.js';
import { quiet } from './power.js';

const position = (value) => clamp(+value || 0);

function captions(lines, t, fade, snow) {
  for (const line of lines) {
    const { el, from, to } = line;
    const duration = snow ? 0.012 : from <= 0 || to >= 1 ? 0.02 : 0.015;
    const opacity = (from <= 0 ? 1 : smooth(from, from + duration, t)) * fade *
      (to >= 1 ? 1 : 1 - smooth(to - duration, to, t));
    if (opacity === line.opacity) continue;
    line.opacity = opacity;
    el.style.opacity = opacity.toFixed(3);
    el.style.visibility = opacity < 0.01 ? 'hidden' : 'visible';
  }
}

// ?sheet=0,0.1,0.2 lays several moments side by side for checking framing.
function contactSheet(query, stage, label) {
  const times = query.split(',', 36).map(position), columns = Math.ceil(Math.sqrt(times.length));
  const board = document.createElement('canvas'), pen = board.getContext('2d');
  board.width = innerWidth * 1.4;
  board.height = innerHeight * 1.4 * Math.ceil(times.length / columns) / columns;
  board.style.cssText = 'position:fixed;inset:0;width:100%;z-index:9;background:#223';
  document.body.append(board);
  const w = board.width / columns, h = w * innerHeight / innerWidth;
  times.forEach((t, i) => {
    const pins = stage.draw(t, 4 + i), x = (i % columns) * w, y = Math.floor(i / columns) * h;
    pen.drawImage(stage.gl.canvas, x, y, w - 3, h - 3);
    pen.fillStyle = '#fff';
    pen.font = '20px sans-serif';
    pen.fillText(t, x + 10, y + 26);
    label?.(pen, t, pins, x, y, w, h);
  });
  board.dataset.done = 1;
}

export function play({ asked, stage, film, clock, stills, progress, stock, lines, snow }) {
  const fixed = asked.has('t') ? position(asked.get('t')) : null;
  const sheet = asked.get('sheet'), stillMode = asked.has('still');
  const way = document.querySelector('#way');
  const ready = () => document.documentElement.classList.contains('ready');
  let at = fixed ?? progress(), last = 0, due = 0, slow = 0, seen = 0;
  let still = null, melt = 0, dirty = true, gone = 1, cleared = false;
  const hand = [0, 0], ease = [0, 0], centre = [0, 0];
  function wake() {
    if (!due && sheet === null && ready()) due = requestAnimationFrame(frame);
  }
  function invalidate() {
    dirty = true;
    wake();
  }
  function draw(t, time, dt, fade, paused) {
    const pins = stage.draw(t, time, paused ? centre : ease, paused ? melt : 0);
    captions(lines, t, fade, snow);
    snow?.words(t, pins, fade);
    if (!paused) film.load(stock(t));
    film.develop();
    snow?.place(t, dt, paused || fixed === null ? fade : 1);
  }

  function dissolve(want, dt) {
    const t = stills.reduce((best, s) => Math.abs(s - want) < Math.abs(best - want) ? s : best);
    if (t !== still) {
      if (still !== null) {
        stage.draw(still, 4);
        stage.keep();
        melt = 1;
      }
      still = t;
      dirty = true;
    }
    const fade = snow?.visibility() ?? 1;
    if (melt > 0 || dirty || fade !== gone) {
      melt = Math.max(0, melt - dt / 0.6);
      dirty = false;
      gone = fade;
      draw(t, 4, dt, gone, true);
    }
    snow?.voice.follow(t, 0);
    if (melt > 0) wake();
  }

  function frame(now) {
    due = 0;
    if (document.hidden || !ready() || (!snow && scrollY > way.offsetHeight)) return;
    const paused = quiet.matches || stillMode;
    if (!clock.due(now, paused || snow?.busy())) return wake();
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016), want = fixed ?? progress();
    last = now;
    if (paused) return dissolve(want, dt);

    // On jumping to the essay, finish the picture once and stop drawing underneath it.
    if (snow && fixed === null) {
      const past = scrollY - way.offsetHeight;
      if (past > innerHeight * 0.4 && at > 0.999 && cleared) {
        snow.voice.far(0);
        snow.voice.follow(1, 0);
        return;
      }
      if (past > 0) at = want;
      cleared = past > innerHeight * 0.4;
    }
    const was = at;
    at += (want - at) * (1 - Math.exp(-dt * 5));
    if (Math.abs(want - at) < 1e-5) at = want;
    const weight = 1 - Math.exp(-dt * 2.5);
    for (let i = 0; i < 2; i++) ease[i] += (hand[i] - ease[i]) * weight;
    draw(at, now / 1000, dt, snow?.visibility() ?? 1, false);
    snow?.voice.follow(at, (at - was) / dt);
    // Reduce resolution only after sustained slow display intervals.
    if (fixed === null && ++seen > 40) {
      slow += (clock.interval - slow) * 0.05;
      if (seen % 60 === 0 && slow > 36 && stage.scale > 0.5) {
        stage.scale *= 0.88;
        slow = 16;
      }
    }
    wake();
  }

  if (asked.has('probe')) window.stage = stage;
  if (sheet !== null) contactSheet(sheet, stage, snow?.label);
  else {
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      hand[0] = e.clientX / innerWidth * 2 - 1;
      hand[1] = e.clientY / innerHeight * 2 - 1;
    });
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', invalidate);
    document.addEventListener('visibilitychange', () => { snow?.voice.hush(document.hidden); wake(); });
    quiet.addEventListener('change', () => { still = null; melt = 0; invalidate(); });
    wake();
  }
  return { invalidate, get at() { return at; } };
}
