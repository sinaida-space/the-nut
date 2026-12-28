// The button on the privacy page: takes back every choice this tab remembers.
import { say } from './words.js';
const b = document.querySelector('#forget'), said = document.querySelector('#forgotten');
b.hidden = false;
b.addEventListener('click', () => {
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith('the-nut-')) sessionStorage.removeItem(key);
    said.textContent = say('Saved settings cleared in this tab.');
  } catch {
    said.textContent = say('This tab cannot access session storage.');
  }
});
