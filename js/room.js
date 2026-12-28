// The frame around every room: the way back to the scene it hangs from, and the door to the next room.
import { capitals } from './capitals.js';
import { garland } from './garland.js';
import { say, page, ru } from './words.js';
import { backLink } from './return.js';
const ROOMS = [['ballet101', 'story', 'Ballet 101', 'story', 'the beginning'], ['lens', 'toy', 'The godfather', 'tale', 'the land in the wardrobe'], ['evening', 'stage', 'One evening', 'waltz', 'the snow and the flowers'], ['adagio', 'adagio', 'The adagio', 'papers', 'the morning papers'], ['snowfall', 'cities', 'How it began to snow', 'change', 'how it changes'], ['versions', 'versions', 'Every road', 'atlas', 'the globe'], ['study', 'versions', 'The study', 'invitation', 'the end of the story'], ['flight', 'invitation', 'One flight', 'story', 'the nut, once more']];
const here = ROOMS.findIndex(([page]) => location.pathname.includes(`/${page}`)), [, scene, , then, words] = ROOMS[here] ?? ROOMS[0], next = ROOMS[here + 1];
const link = (href, words) => Object.assign(document.createElement('a'), { href, textContent: words });
const bar = Object.assign(document.createElement('nav'), { id: 'room', ariaLabel: 'The Nut' });
bar.append(backLink(link(page(`index.html#${scene}`), say('← Back to the story'))));
const lamps = garland(page('index.html')); document.querySelector('.skip')?.after(bar, lamps.nav); if (!bar.isConnected) document.body.prepend(bar, lamps.nav); lamps.at(scene);
const on = Object.assign(document.createElement('nav'), { id: 'on', ariaLabel: say('Where to go from here') }), word = Object.assign(document.createElement('p'), { textContent: say('This room belongs to The Nut, an art project about The Nutcracker. The story goes\u00a0on.') });
on.append(word, ROOMS[here]?.[0] === 'ballet101' ? link(page('index.html'), say('Enter The\u00a0Nut')) : link(page(`index.html#${then}`), say('On to {words}', { words: say(words) })), next ? link(page(`${next[0]}.html`), say('Next room: {name}', { name: ru ? `«${say(next[2])}»` : `${next[2][0].toLowerCase()}${next[2].slice(1)}` })) : link(page('index.html#chest'), say('Open the casket')));
const footer = document.querySelector('footer.foot');
footer.before(on);
for (const link of document.querySelectorAll('a[lang][hreflang]')) link.search = location.search;
const leave = () => document.documentElement.classList.toggle('leaving', on.getBoundingClientRect().top < innerHeight * 0.7);
addEventListener('scroll', leave, { passive: true }); leave();
for (const t of document.querySelectorAll('h1, h2:not(.printed .title, .foot h2)')) if (t.childElementCount === 0) capitals(t);
