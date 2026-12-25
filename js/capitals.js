// Sets the first capital of a title as a tall initial. With every, all of them.
// How far the next small letter moves in, in ems of the title.
const TUCK = { B: 0.012, D: 0.012, L: 0.012, O: 0.01, Q: 0.01, S: 0.016, 'Б': 0.012, 'В': 0.012, 'З': 0.014, 'О': 0.01, 'Ф': 0.012, 'Э': 0.012, 'Ю': 0.012 };
export function capitals(title, every = false) {
  if (!title || title.querySelector('.cap')) return title;
  const walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  let node = walk.nextNode();
  while (node) {
    const at = node.data.search(/\p{Lu}/u);
    if (at < 0) { node = walk.nextNode(); continue; }
    const rest = node.splitText(at), letter = rest.data[0];
    rest.data = rest.data.slice(1);
    const cap = Object.assign(document.createElement('span'), { className: 'cap first', textContent: letter });
    if (TUCK[letter] && /^\p{Ll}/u.test(rest.data)) cap.style.marginRight = `-${TUCK[letter]}em`;
    rest.before(cap);
    if (!every) break;
    walk.currentNode = node = rest;
  }
  return title;
}
