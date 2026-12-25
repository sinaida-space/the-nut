// Small things that answer: a letter in the console, and scenes that whisper back when they are touched.
const HUMANS = "--------------------------------------------------\n  USER PROFILE: SINAIDA\n--------------------------------------------------\n\nsinaida may be good at designing experiences, but first of all she is a person.\nin earlier papers she is zinaida krivchenko, in russian зинаида кривченко.\n\nshe loves to stare at moon reflections on the water from a high-rise window.\nshe loves skylines at night.\nshe is a little obsessed with her music and would put her life in the hands of rock’n’roll band and feel supersonic about it.\nshe is a hopeless nighthawk, and even claude says her peak hour is 2 am.\n\nshe enjoys conversations with humans much more than with machines.\n\nso if you have an idea that should be seen, heard and felt, reach out.\nif you just want to talk, reach out too. and if you want to challenge her belief that meddle beats the dark side of the moon or that grigorovich’s spartacus at the bolshoi is the peak of the performing arts, definitely reach out.\n\n--------------------------------------------------\n> STATUS: READY FOR TRANSMISSION\n> contact_channel: https://sinaida.eu/#contact\n--------------------------------------------------";
import { quiet as calm } from './power.js';
const pick = (list, seen) => list[(seen.n = (seen.n ?? -1) + 1) % list.length];

// what each scene says; the scenes about the two deaths stay silent
const WORDS = {
  story: ['Krak?', 'A cannon tried. It gave up.', 'Knock again. Marie would.'],
  toy: ['Careful. Three teeth are missing.', 'He is listening.', 'Shh. It is almost midnight.'],
  chest: ['Knock, knock.', 'Something moved inside.', 'It has kept secrets for six hundred years.'],
  tale: ['Yes, it is sugar.', 'One bite. The Mouse King will not notice.', 'Mind the coat sleeve.'],
  order: ['The ink is still wet.', 'Two acts, one tree, no Dumas.'],
  stage: ['Snow in the wings. Do not sneeze.', 'Somebody is counting to eight.'],
  waltz: ['One, two, three. One, two, three.', 'You touched a flower and it turned.', 'Mind the snow on your shoulders.'],
  adagio: ['Breathe out.', 'It is only a scale.'],
  papers: ['Never read the reviews in the morning.', 'It gets better. Wait sixty years.'],
  travel: ['Which way to the sea?', 'The tree is coming back. Keep scrolling.'],
  school: ['Shoulders down.', 'And again, from the beginning.'],
  cities: ['Someone waves at you from inside the glass.', 'Careful, it is older than both of us.', 'Every family has one that is never hung at the front.'],
  change: ['Tradition is listening too.', 'Even snow falls differently every time.'],
  invitation: ['Make a wish. Quietly.', 'You came all this way. Thank you.'],
  floor: ['You have found the floor of the theatre.', 'Somebody sweeps the snow up every night.', 'A lost sequin. Keep it for luck.', 'The last tram has left. Stay a little.'],
};
const WISHES = [
  'May somebody believe you the first time.', 'May your hardest nut have a sweet kernel.', 'May the reviews of this morning look funny in sixty years.',
  'May you find a door at the back of the wardrobe.', 'May someone tie a ribbon around what is broken.', 'May it snow at exactly the right bar.',
];

// a line of light handwriting and a pinch of glitter, where the finger was
export function whisper(x, y, words) {
  const el = Object.assign(document.createElement('p'), { className: 'whisper', textContent: words }); el.setAttribute('aria-hidden', 'true');
  el.style.left = Math.min(Math.max(x, 20), innerWidth - Math.min(300, innerWidth * 0.8)) + 'px'; el.style.top = Math.min(Math.max(y - 64, 90), innerHeight - 110) + 'px';
  if (!calm.matches) for (let i = 0; i < 16; i++) { const m = document.createElement('i'), a = Math.random() * 6.283, d = 18 + Math.random() * 74; m.style.cssText = `--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d * 0.7 + 34).toFixed(0)}px;--s:${(1.5 + Math.random() * 3).toFixed(1)}px;--w:${(Math.random() * 0.25).toFixed(2)}s`; el.append(m); }
  for (const old of document.querySelectorAll('.whisper')) old.remove();
  document.body.append(el); setTimeout(() => el.remove(), 3600);
}

export function eggs({ scene, busy, note }) {
  const said = {}; let from = null;
  addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
  addEventListener('click', (e) => {
    if (busy() || !e.detail || e.target.closest('a, button, input, select, textarea, label, dialog, #gate, header, #atlas, #versions') || String(getSelection())) return;
    if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) return;
    const floor = e.target.closest('footer'), id = floor ? 'floor' : scene(), list = WORDS[id]; if (!list) return;
    whisper(e.clientX, e.clientY, floor && e.target.closest('.brand') ? 'Krak!' : pick(list, said[id] ??= {})); note(e.clientX / innerWidth);
  });

  const big = 'font: 34px/1.5 Stahlbaum, Georgia, serif; color: #ffd9b0; background: #2a0d12; padding: 6px 18px;', text = 'font: 14px/1.7 Georgia, serif; color: #f3e6da; background: #160a10; padding: 8px 18px;';
  const say = (s) => console.log('%c' + s, text);
  say('        *\n     \\  |  /\n   *--  *  --*\n     /  |  \\\n        *');
  console.log('%cHey, curious one. I’m glad you’re here.', big);
  say('You opened the box to see how it works. Drosselmeier would like you.\n\nI’m Sinaida, a new media artist in Prague. I make things out of light, code and old stories. This one took a lot of snow.\n\nTry  nut.crack()   nut.wish()   nut.snow()   nut.humans()\nOr just touch things on the page. Some of them answer.\n\nCome and say hello: https://sinaida.eu');
  let blows = 0; const wished = {};
  window.nut = {
    crack() { blows += 1; say(['Krak. Nothing.', 'Krak! Still nothing. Have you ever worn boots?', 'KRAK. There. The kernel is sweet, and it is yours. Now take seven steps back and do not stumble.'][Math.min(blows, 3) - 1]); return blows < 3 ? '🌰' : '✨'; },
    wish() { say(pick(WISHES, wished)); return '❄'; },
    snow() { for (let i = 0; i < 6; i++) setTimeout(() => { note(Math.random()); }, i * 260); whisper(innerWidth / 2, innerHeight / 2, 'It is snowing because you asked.'); return '❄ ❅ ❆'; },
    humans() { console.log('%c' + HUMANS, 'font: 12px/1.6 ui-monospace, monospace; color: #9fb4ff; background: #04060f; padding: 10px 14px;'); return '☾'; },
  };
}
