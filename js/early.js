// Runs before the first paint: scripts are on, and the gate waits for a first visit.
{
  const c = document.documentElement.classList; c.add('js');
  if ('gate' in document.currentScript.dataset) try { if (!sessionStorage.getItem('the-nut-mode')) c.add('waiting'); } catch { c.add('waiting'); }
  // a first visit begins with the choice of a language, unless the address already points to a place in the story
  if (c.contains('waiting') && document.documentElement.lang === 'en' && !location.hash) try { if (!sessionStorage.getItem('the-nut-tongue')) c.add('asking'); } catch { c.add('asking'); }
}
// A blocked module or a failed dependency should still leave a way into the book.
if ('gate' in document.currentScript.dataset) {
  // Interactive precedes deferred modules. Even a stalled entry download
  // should let the visitor reach either text edition.
  document.addEventListener('readystatechange', () => {
    const root = document.documentElement;
    const recovery = document.getElementById('recovery');
    const screens = document.querySelectorAll('#tongue, #gate, #contents');
    let timer;
    const watch = new MutationObserver(check);
    function check() {
      const state = root.dataset.entry;
      const failed = state === 'unavailable';
      const done = state === 'story' && !root.classList.contains('waiting');
      if (failed || done) watch.disconnect();
      const busy = [...screens].some(el => el.isConnected && el.hasAttribute('aria-busy'));
      if (!failed && !done && (!state || state === 'starting' || busy)) {
        timer ??= setTimeout(() => {
          recovery.classList.add('loading');
          recovery.hidden = false;
        }, 1200);
      } else {
        clearTimeout(timer);
        timer = null;
        recovery.classList.remove('loading');
        recovery.hidden = !failed;
      }
    }
    watch.observe(root, {attributeFilter: ['class', 'data-entry']});
    for (const screen of screens) watch.observe(screen, {attributeFilter: ['aria-busy']});
    check();
  }, { once: true });
  const unavailable = () => {
    const recovery = document.getElementById('recovery');
    if (!recovery) return;
    document.documentElement.dataset.entry = 'unavailable';
    document.documentElement.classList.remove('waiting', 'asking');
    document.body.classList.add('unavailable');
    document.getElementById('retry').onclick = () => location.reload();
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    recovery.classList.remove('loading');
    recovery.hidden = false;
  };
  // The module itself runs before DOMContentLoaded. A later dynamic import
  // can fail after that point, including after a visitor chooses a language.
  addEventListener('nut:unavailable', unavailable, { once: true });
  addEventListener('DOMContentLoaded', () => {
    if (!document.documentElement.dataset.entry) unavailable();
  }, { once: true });
}
