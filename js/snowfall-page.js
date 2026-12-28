// The page around the snow: scroll becomes time, words and names follow, sound is asked for and never forced.
import { say } from './words.js';
import { fragmentTarget } from './return.js';
import { quiet } from './power.js';
import { drawingClock } from './frames.js';
const $ = (s) => document.querySelector(s), root = document.documentElement, canvas = $('#snow');
const asked = new URLSearchParams(location.search), version = asked.get('v') === '2' ? 2 : 1, fixed = asked.has('t') ? Math.min(1, Math.max(0, +asked.get('t') || 0)) : null;
document.body.dataset.story = version;
document.querySelector(`[data-v="${version}"]`)?.setAttribute('aria-current', 'true');
const lines = [...document.querySelectorAll('#words section')].map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
function readPage() {
  // When the long scroll collapses, keep the visible passage instead of landing in the footer.
  const place = root.classList.contains('ready') && scrollY > innerHeight
    ? document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('#read [data-at], #read section') ?? lines.find(({ el }) => +el.style.opacity > 0)?.el
    : null;
  root.classList.remove('projecting', 'ready'); root.classList.add('plain');
  for (const { el } of lines) { el.style.opacity = ''; el.style.visibility = ''; }
  if (place) requestAnimationFrame(() => place.scrollIntoView({ block: 'start' }));
}
// A direct link to the essay or a reference should arrive without loading the globe.
if (quiet.matches || asked.has('read') || $('#read').contains(fragmentTarget())) readPage();
else {
  root.classList.add('projecting');
  try { await project(); }
  catch (e) { console.warn(e); readPage(); }
}

async function project() {
  // Load the player with the renderer, before any sound-button gesture.
  const [{ snowfall }, { ice }, { volumeControl }, { cinema }, path] = await Promise.all([
    import('./snowfall.js'), import('./snowfall-sound.js'), import('./volume.js'),
    import('./cinema.js'), import('./snowfall-path.js'),
  ]);
  const stage = await snowfall(canvas, 'media/snowfall/', version);
  if (!stage || stage.gl.isContextLost()) return readPage();
  const film = cinema(stage.gl, 'fog');
  if (!film) return readPage();
  const { STILLS, EARLY, LATER, NEW_YORK, HOME, smooth, when } = path;
  const names = (version === 2 ? [HOME, ...EARLY, NEW_YORK, ...LATER] : EARLY).map((p) => { const el = document.createElement('span'), b = document.createElement('b'); b.textContent = p.year; el.append(b, p.city); if (p.note) el.append(document.createElement('br'), p.note); $('#pins').append(el); return el; });
  root.classList.add('ready');
  const voice = ice(), button = $('#sound'), way = $('#way');
  canvas.addEventListener('webglcontextlost', () => { readPage(); voice.set(false); }, { once: true });
  import('./snowfall-read.js').catch((e) => console.warn(e));
  // the story ends a little before the scroll does: that last screen is for turning the globe
  const span = () => Math.max(1, way.offsetHeight - innerHeight * 1.9), progress = () => Math.min(1, Math.max(0, scrollY / span()));
  const soundUI = volumeControl({
    get on() { return voice.on; },
    get volume() { return voice.volume; },
    set(on, v) { voice.setVolume(v); if (on !== voice.on) voice.set(on, at); },
  }, { button });
  // changing the version keeps the place in the story
  document.querySelectorAll('[data-v]').forEach((a) => a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); location.href = `?v=${a.dataset.v}#at=${progress().toFixed(4)}`; }));
  const back = location.hash.match(/^#at=([\d.]+)/); if (back) { scrollTo(0, +back[1] * span()); history.replaceState(null, '', location.search); }
  let at = fixed ?? progress(), last = 0, hand = [0, 0], ease = [0, 0], still = -1, melt = 0, slow = 0, seen = 0, dirty = true, past = 0;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hand = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });
  const clock = drawingClock();
  let due = 0;
  const wake = () => { if (!due && !asked.has('sheet') && root.classList.contains('ready')) due = requestAnimationFrame(frame); };
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => { dirty = true; wake(); });
  document.addEventListener('visibilitychange', () => { voice.hush(document.hidden); wake(); });
  quiet.addEventListener('change', () => { dirty = true; still = -1; melt = 0; wake(); });
  const globe = $('#globe'), here = $('#here'), touch = matchMedia('(pointer: coarse)');
  const SAY = { season: 'Main theatre or company', local: 'Smaller-scale event', tour: 'On tour', open: 'not known yet' };
  const turned = [0, 0], push = [0, 0]; let held = null, met = false, named = '', live = false, over = null;
  const tell = (c) => {
    const text = c ? c[0] : met ? named : ''; if (text === named && named) return; named = text;
    if (!c) { here.textContent = say(touch.matches ? '← Swipe the globe to turn it →' : '← Drag the globe to turn it →'); return; }
    const b = document.createElement('b'); b.textContent = say(c[0]); b.className = c[1]; here.replaceChildren(b, [c[2] && say(c[2]), innerWidth < 700 && c[2] ? '' : say(SAY[c[1]])].filter(Boolean).join(': '));
  };
  tell(null);
  const spin = (x, y) => { turned[0] += x; turned[1] = Math.max(-80, Math.min(45, turned[1] + y)); dirty = true; wake(); };
  const degrees = () => 57.3 / Math.max(60, globe.offsetWidth / 2);
  globe.addEventListener('pointerdown', (e) => { if (e.button) return; held = { id: e.pointerId, x: e.clientX, y: e.clientY }; push[0] = push[1] = 0; globe.setPointerCapture(e.pointerId); });
  globe.addEventListener('pointermove', (e) => {
    over = [e.clientX / innerWidth, e.clientY / canvas.clientHeight];
    if (held?.id === e.pointerId) { const k = degrees(), x = (held.x - e.clientX) * k, y = e.pointerType === 'mouse' ? (e.clientY - held.y) * k : 0; held.x = e.clientX; held.y = e.clientY; if (x || y) { met = true; spin(x, y); push[0] = x; push[1] = y; } }
    if (held || e.pointerType === 'mouse') tell(stage.under(...over));
  });
  for (const end of ['pointerup', 'pointercancel']) globe.addEventListener(end, () => { held = null; if (quiet.matches) push[0] = push[1] = 0; });
  // two fingers sideways on a trackpad turn it too; up and down stays with the page
  globe.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); met = true; spin(e.deltaX * degrees(), 0); over = [e.clientX / innerWidth, e.clientY / canvas.clientHeight]; }, { passive: false });
  globe.addEventListener('keydown', (e) => { const step = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key]; if (!step) return; e.preventDefault(); met = true; over = null; spin(...step); });
  const place = (t, dt, gone) => {
    const b = stage.ball, H = canvas.clientHeight, r = b.r * H, x = innerWidth / 2 + b.x * H, y = (0.5 - b.y) * H, v = smooth(0.93, 0.965, t) * gone; live = v > 0.3;
    globe.style.visibility = live ? 'visible' : 'hidden'; globe.style.width = globe.style.height = `${(2 * r).toFixed(0)}px`; globe.style.transform = `translate(${(x - r).toFixed(1)}px, ${(y - r).toFixed(1)}px)`;
    if (!live) { over = null; if (named || !here.textContent) { met = false; named = ''; tell(null); } }
    else if (met) tell(stage.under(...(over ?? [])));
    here.style.visibility = v < 0.02 ? 'hidden' : 'visible'; here.style.opacity = v.toFixed(3);
    here.style.transform = `translate(${x.toFixed(1)}px, ${(innerWidth < 700 ? y - r - 10 : y + r + 12).toFixed(1)}px) translate(-50%, ${innerWidth < 700 ? -100 : 0}%)`;
    const lon = Math.round(((b.turn % 360) + 540) % 360 - 180), mid = met && live ? stage.under() : null, told = mid ? `${say(mid[0])}, ${[mid[2] && say(mid[2]), say(SAY[mid[1]])].filter(Boolean).join(': ')}` : say('Longitude {lon}', { lon });
    if (met && live && !held && globe.getAttribute('aria-valuetext') !== told) { globe.setAttribute('aria-valuenow', lon); globe.setAttribute('aria-valuetext', told); }
    if (!held) { for (const i of [0, 1]) push[i] *= Math.exp(-dt * 3); if (Math.abs(push[0]) + Math.abs(push[1]) > 0.01) spin(...push); }
    // away from the globe it goes back to its own way of turning
    if (t < 0.85 && (turned[0] || turned[1])) turned[0] = turned[1] = push[0] = push[1] = 0;
    stage.look(...turned);
  };
  // one dark veil between the picture and the reading part, so that no section ends in a line
  const veil = $('#veil'), read = $('#read'), look = $('#look');
  const shade = () => {
    const H = innerHeight, a = look.getBoundingClientRect(), k = smooth(0.9, 0.1, read.getBoundingClientRect().top / H), open = smooth(0.4, -0.15, a.top / H) * smooth(1.05, 1.6, a.bottom / H);
    veil.style.opacity = (k * (1 - 0.5 * open)).toFixed(3);
  };
  addEventListener('scroll', shade, { passive: true }); addEventListener('resize', shade); shade(); let cleared = false;
  const words = (t, pins) => {
    const gone = Math.max(0, 1 - Math.max(0, scrollY - (way.offsetHeight - innerHeight)) / (innerHeight * 0.35));
    $('#tools').style.opacity = gone.toFixed(3); $('#tools').style.visibility = gone < 0.02 ? 'hidden' : 'visible'; if (gone < 0.02) soundUI.close(); voice.far(gone);
    for (const l of lines) { const v = (l.from <= 0 ? 1 : smooth(l.from, l.from + 0.012, t)) * gone * (l.to >= 1 ? 1 : 1 - smooth(l.to - 0.012, l.to, t)); l.el.style.opacity = v.toFixed(3); l.el.style.visibility = v < 0.01 ? 'hidden' : 'visible'; }
    pins.forEach((p, i) => { const v = p.on ?? smooth(when(i) + 0.008, when(i) + 0.03, t) * (1 - smooth(0.462, 0.488, t)), left = p.x < 0.5 && version === 1, el = names[i], wide = v > 0 ? el.offsetWidth : 0, x0 = p.x * innerWidth + (left ? -wide : version === 2 ? 10 : 0), x = Math.max(14, Math.min(innerWidth - wide - 14, x0)), y = p.y * canvas.clientHeight - (Math.abs(x - x0) > 6 ? 46 : 0); el.style.opacity = (v * gone).toFixed(3); if (v > 0) { el.style.textAlign = left ? 'right' : 'left'; el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateY(-50%)`; } });
  };
  const frame = (now) => {
    due = 0;
    if (document.hidden || !root.classList.contains('ready')) return;
    const spinning = held || Math.abs(push[0]) + Math.abs(push[1]) > 0.01;
    if (!clock.due(now, quiet.matches || asked.has('still') || voice.on || spinning)) return wake();
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016), want = fixed ?? progress(); last = now;
    if (quiet.matches || asked.has('still')) {
      const i = STILLS.reduce((b, s, n) => (Math.abs(s - want) < Math.abs(STILLS[b] - want) ? n : b), 0);
      if (i !== still) { if (still >= 0) { stage.draw(STILLS[still], 4); stage.keep(); melt = 1; } still = i; dirty = true; }
      // the last words and the buttons leave with the scroll here too, before the reading part comes over them
      const leave = Math.min(1, Math.max(0, scrollY - (way.offsetHeight - innerHeight)) / (innerHeight * 0.35)); if (leave !== past) { past = leave; dirty = true; }
      if (melt > 0 || dirty) { melt = Math.max(0, melt - dt / 0.6); dirty = false; words(STILLS[i], stage.draw(STILLS[i], 4, [0, 0], melt)); film.develop(); place(STILLS[i], dt, 1 - past); }
      voice.follow(STILLS[i], 0); if (melt > 0) wake(); return;
    }
    // under the reading part the picture rests
    if (scrollY > way.offsetHeight + innerHeight * 0.4 && fixed === null && at > 0.999 && cleared) { voice.far(0); voice.follow(1, 0); return; }
    // whoever arrives straight in the reading part finds the picture already finished
    if (scrollY > way.offsetHeight && fixed === null) at = want;
    const was = at; at += (want - at) * (1 - Math.exp(-dt * 5)); if (Math.abs(want - at) < 1e-5) at = want;
    ease = ease.map((v, i) => v + (hand[i] - v) * (1 - Math.exp(-dt * 2.5)));
    words(at, stage.draw(at, now / 1000, ease)); film.load(at < 0.5 ? 'fog' : 'neon'); film.develop(); cleared = scrollY > way.offsetHeight + innerHeight * 0.4; place(at, dt, fixed === null ? Math.max(0, 1 - Math.max(0, scrollY - (way.offsetHeight - innerHeight)) / (innerHeight * 0.35)) : 1); voice.follow(at, (at - was) / dt);
    // a slower machine gets a softer picture before it gets a slower one
    if (fixed === null && ++seen > 40) { slow += (clock.interval - slow) * 0.05; if (seen % 60 === 0 && slow > 36 && stage.scale > 0.5) { stage.scale *= 0.88; slow = 16; } }
    wake();
  };
  if (asked.has('probe')) window.stage = stage;
  if (!asked.has('sheet')) wake();
  // ?sheet=0,0.1,0.2 lays several moments side by side, for looking at framing
  else {
    const list = asked.get('sheet').split(',', 36).map((v) => Math.min(1, Math.max(0, +v || 0))), n = Math.ceil(Math.sqrt(list.length)), board = Object.assign(document.createElement('canvas'), { width: innerWidth * 1.4, height: innerHeight * 1.4 * Math.ceil(list.length / n) / n }), c = board.getContext('2d');
    board.style.cssText = 'position:fixed;inset:0;width:100%;z-index:9;background:#223'; document.body.append(board);
    list.forEach((t, i) => { const pins = stage.draw(t, 4 + i), w = board.width / n, h = w * innerHeight / innerWidth, x = (i % n) * w, y = Math.floor(i / n) * h; c.drawImage(canvas, x, y, w - 3, h - 3); c.fillStyle = '#fff'; c.font = '20px sans-serif'; c.fillText(t, x + 10, y + 26); words(t, pins); c.font = '15px sans-serif'; pins.forEach((p, k) => { if (+names[k].style.opacity > 0.3) c.fillText(names[k].textContent, x + p.x * w, y + p.y * h); }); });
    board.dataset.done = 1;
  }
}
