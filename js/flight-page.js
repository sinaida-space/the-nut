// The page around the flight: scroll becomes time, words come and go, the picture keeps its pace.
import { quiet } from './power.js';
const canvas = document.querySelector('#flight'), root = document.documentElement;
const lines = [...document.querySelectorAll('main section')].map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to }));

const asked = new URLSearchParams(location.search);
function readPage() {
  const place = root.classList.contains('ready') && scrollY > innerHeight && scrollY < document.querySelector('#way').offsetHeight
    ? lines.find(({ el }) => +el.style.opacity > 0)?.el : null;
  root.classList.remove('projecting', 'ready'); root.classList.add('plain');
  for (const { el } of lines) { el.style.opacity = ''; el.style.visibility = ''; }
  if (place) place.scrollIntoView({ block: 'center' });
}
if (quiet.matches || asked.has('read')) readPage();
else {
  root.classList.add('projecting');
  try { await project(); }
  catch (e) { console.warn(e); readPage(); }
}

async function project() {
  const [{ flight }, { STILLS }, { cinema }, { clamp }, { drawingClock }, { play }] = await Promise.all([
    import('./flight.js'), import('./flight-path.js'), import('./cinema.js'),
    import('./math.js'), import('./frames.js'), import('./projection.js'),
  ]);
  if (quiet.matches) return readPage();
  const stage = await flight(canvas);
  if (!stage || stage.gl.isContextLost()) return readPage();
  const film = cinema(stage.gl, 'home');
  if (!film) return readPage();
  canvas.addEventListener('webglcontextlost', readPage, { once: true });
  root.classList.add('ready');
  const room = document.querySelector('#way'), progress = () => clamp(scrollY / Math.max(1, room.offsetHeight - innerHeight));
  play({
    asked, stage, film, clock: drawingClock(), stills: STILLS, progress, lines,
    stock: (t) => t < 0.36 ? 'velvet' : t < 0.62 ? 'home' : t < 0.78 ? 'neon' : 'home',
  });
}
