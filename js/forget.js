// The button on the privacy page: takes back every choice this tab remembers.
import { say } from './words.js';
const b = document.querySelector('#forget'), said = document.querySelector('#forgotten');
b.hidden = false;
b.addEventListener('click', () => { try { for (const k of Object.keys(sessionStorage)) if (k.startsWith('the-nut-')) sessionStorage.removeItem(k); } catch { /* nothing was kept */ } said.textContent = say('Done. This tab remembers nothing.'); });
