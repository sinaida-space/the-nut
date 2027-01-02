// Modal navigation, programme state and history restoration live together.
// The renderer only reads which dialog covers the current scene.
import { $, $$ } from './story-dom.js';
import { quiet } from './power.js';
import { plain, excursion, pushAddress, replaceAddress } from './return.js';
import { root, main, chapterAt, noteAt, keep, menu, groups, wideProgramme } from './entry-state.js';
import { hall, ring, voice } from './story-sound.js';

export function navigation({
  entries,
  scenes,
  curtain,
  stage,
  lamps,
  shelfNow,
  redraw,
  run,
  straight,
  loadAtlas,
  land,
  pauseTune,
}) {
  let open = null,
    lid = null;
  // Going deeper: story, then a question, then the evidence.
  function dive(id) {
    voice.close();
    const d = document.getElementById(id);
    if (!d) return;
    pauseTune();
    if (d.matches('.lid')) {
      if (lid && lid !== d) closeLid(lid);
      keepLid(d);
      if (d.open) return;
      lid = d;
      root.classList.add('lidded');
      d.showModal();
      if (d.id === 'd-lands') loadAtlas();
      const page = $('.inside', d);
      page.scrollTop = 0;
      page.focus({ preventScroll: true, focusVisible: false });
      return;
    } // the scene goes on under a lid
    if (d.open) return;
    open = d;
    root.classList.add('under');
    open.showModal();
    open.scrollTop = 0;
    run();
  }
  let closeTimer = 0,
    trial = null;
  const keepLid = (d) => {
    if (d.classList.contains('going')) {
      clearTimeout(closeTimer);
      d.classList.remove('going');
    }
  };
  function clearLid(d) {
    if (lid !== d) return;
    keepLid(d);
    lid = null;
    root.classList.remove('lidded');
    redraw();
    if (address?.d === d) {
      address.el.classList.remove('called');
      address = null;
    }
    if (trial === d) {
      trial = null;
      if (keep.get() !== 'sound') ring(false, true);
      hall.choose('overture');
    }
  }
  function closeLid(d) {
    clearLid(d);
    d.close();
  }
  function shut(d) {
    const finish = () => {
      if (d === address?.d && noteAt(location.hash)?.d === d) {
        if (history.state?.note === address.el.id) {
          history.back();
          return;
        }
        const to = new URL(location.href);
        to.hash = from;
        replaceAddress(to);
        shown = location.hash;
      }
      if (d === menu && history.state?.stop?.menu) history.replaceState(null, '');
      closeLid(d);
    };
    if (!d.matches('.lid') || quiet.matches) return finish();
    if (d.matches('.going')) return;
    d.classList.add('going');
    closeTimer = setTimeout(finish, 380);
  }
  for (const b of $$('[data-deep]'))
    b.addEventListener('click', () => {
      const n = noteAt(`#${b.dataset.deep}`);
      if (n) openNote(n, b);
      else dive(b.dataset.deep);
    });
  for (const b of $$('[data-play]'))
    b.addEventListener('click', () => {
      if (!curtain.entered) trial = b.closest('dialog');
      else pauseTune(true);
      if (b.hasAttribute('aria-pressed')) {
        if (!hall.on) ring(true, !curtain.entered);
        b.setAttribute(
          'aria-pressed',
          hall.preview(b.dataset.play, () => b.setAttribute('aria-pressed', 'false')),
        );
      } else {
        hall.choose(b.dataset.play, true);
        if (!hall.on) ring(true, !curtain.entered);
      }
    });
  for (const a of $$('.leave'))
    a.addEventListener('click', (e) => {
      if (!plain(e)) return;
      if (history.state?.stop?.menu) history.replaceState(null, '');
      a.closest('dialog').close();
      if (curtain.entered && a.hash !== '#atlas') return;
      if (!curtain.entered) {
        e.preventDefault();
        straight();
        replaceAddress(a.hash, null);
        shown = from = location.hash;
      }
      // Once inside, let the native link record the globe in history before
      // positioning the country control at the end of the scene.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (a.hash === '#atlas') {
            scrollTo(0, stage.offsetTop + stage.offsetHeight - innerHeight);
            $('#where').focus({ preventScroll: true });
            return;
          }
          const scene = document.getElementById(a.hash.slice(1));
          if (scene) {
            scene.tabIndex = -1;
            land(scene);
            scene.focus({ preventScroll: true });
          }
        }),
      );
    });

  // The menu. It opens at the part the reader is in; on a phone all the names come first.
  let gold = null;
  function shine(a) {
    gold?.removeAttribute('aria-current');
    gold = a;
    gold?.setAttribute('aria-current', 'location');
  }
  function unfold(at) {
    const g = at?.closest('details') ?? (wideProgramme.matches ? groups[0] : null);
    for (const d of groups) d.open = d === g;
    menu.scrollTop = 0;
    if (g) $('.leafs', g).scrollTop = 0;
    shine(at?.matches('a') ? at : null);
    if (g) requestAnimationFrame(() => (at?.matches('h3, a') ? at : g).scrollIntoView({ block: 'start' }));
  }
  $('#contents').addEventListener('click', () => unfold(null), { capture: true });
  lamps.mark.addEventListener('click', () => {
    const at = shelfNow();
    dive('d-contents');
    unfold(at);
  });

  // Every note, and every part of a long one, has an address: #d-names, #coffee.
  const sceneHash = () => (scenes.some((a) => `#${a.el.id}` === location.hash) ? location.hash : '');
  let address = null,
    shown = null,
    from = sceneHash();
  // The programme and footer are inert under a note. Move one translation
  // link with the open note, outside the saved list of story controls.
  const translation = $('a[hreflang]', menu).cloneNode(true);
  function visit(n) {
    if (!n) {
      if (address) closeLid(address.d);
      return;
    }
    if (lid && lid !== n.d) closeLid(lid);
    address?.el.classList.remove('called');
    address = n;
    translation.hash = n.el.id;
    $('h2', n.d).before(translation);
    const wasOpen = n.d.open;
    dive(n.d.id);
    if (n.el !== n.d) {
      n.el.tabIndex = -1;
      n.el.classList.add('called');
      n.el.scrollIntoView({ block: 'start' });
      n.el.focus({ preventScroll: true, focusVisible: false });
    } else if (wasOpen) {
      const page = $('.inside', n.d);
      page.scrollTop = 0;
      page.focus({ preventScroll: true, focusVisible: false });
    }
  }
  function stopAt(entry) {
    const g = menu.open ? groups.find((d) => d.open) : null;
    return {
      entered: curtain.entered,
      opening: !!$('.opening', main),
      y: scrollY,
      menu: menu.open,
      group: g?.dataset.group,
      top: menu.scrollTop,
      list: g ? $('.leafs', g).scrollTop : 0,
      entry: entries.indexOf(entry),
      gold: entries.indexOf(gold),
      noteTop: lid ? $('.inside', lid).scrollTop : null,
    };
  }
  function openNote(n, entry) {
    const stop = stopAt(entry);
    history.replaceState({ ...history.state, stop }, '');
    pushAddress(`#${encodeURIComponent(n.el.id)}`, { stop, note: n.el.id });
    shown = location.hash;
    visit(n);
  }
  function follow() {
    shown = location.hash;
    const n = noteAt(shown),
      chapter = chapterAt(shown),
      stop = history.state?.stop;
    if (!stop && !curtain.entered) {
      if (chapter || n) straight(chapter);
    }
    if (!n) visit(null);
    if (stop) {
      if (stop.entered) straight(null, stop.opening);
      scrollTo(0, stop.y);
      if (stop.menu) {
        dive('d-contents');
        const g = groups.find((d) => d.dataset.group === stop.group);
        for (const d of groups) d.open = d === g;
        menu.scrollTop = stop.top;
        if (g) $('.leafs', g).scrollTop = stop.list;
        const lit = Number.isInteger(stop.gold) ? entries[stop.gold] : null;
        shine(lit?.matches('a.note') && g?.contains(lit) ? lit : null);
      } else if (menu.open) closeLid(menu);
    } else if (!n && menu.open) closeLid(menu);
    if (n) visit(n);
    if (stop) {
      const entry = Number.isInteger(stop.entry) ? entries[stop.entry] : null,
        dialog = entry?.closest('dialog');
      if (n && stop.noteTop !== null) $('.inside', n.d).scrollTop = stop.noteTop;
      if (!n && entry?.closest('main .beat')) land(entry, true);
      if (!n || dialog === n.d) entry?.focus({ preventScroll: true });
    } else if (chapter?.matches('.act') && Math.abs(chapter.getBoundingClientRect().top) < 1) {
      // The browser has followed a fragment. Leave its restored scroll
      // position alone when Back returned to a later part of the chapter.
      land(chapter);
    }
  }
  for (const a of $$('a.note', menu))
    a.addEventListener('click', (e) => {
      const n = noteAt(a.hash);
      if (n && plain(e)) {
        e.preventDefault();
        openNote(n, a);
      }
    });
  for (const a of entries.filter((el) => el.matches('a[href]')))
    a.addEventListener('click', (e) => {
      if (!plain(e)) return;
      const to = excursion(a, menu.open);
      if (!to) return;
      e.preventDefault();
      history.replaceState({ ...history.state, stop: stopAt(a) }, '');
      location.assign(to);
    });
  let returning = 0;
  const resume = () => {
    // Two history changes can land in one frame. Remember the chapter even
    // when the next address is already a note by the time we repaint.
    if (!noteAt(location.hash)) from = sceneHash();
    returning ||= requestAnimationFrame(() => {
      returning = 0;
      follow();
    });
  };
  // Re-selecting the current chapter scrolls without a hashchange. A note's
  // old return point must not override this explicit trip to the beginning.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!plain(e) || a?.hash !== location.hash || !chapterAt(a.hash)?.matches('.act')) return;
    if (history.state?.stop) history.replaceState({ ...history.state, stop: null }, '');
    resume();
  });
  addEventListener('popstate', resume);
  addEventListener('hashchange', () => {
    if (shown !== location.hash) resume();
  });
  addEventListener('pageshow', () => {
    if (history.state?.stop) resume();
  });
  for (const d of $$('dialog')) {
    d.addEventListener('click', (e) => {
      if (e.target === d || e.target.closest('.shut')) shut(d);
    });
    d.addEventListener('cancel', (e) => {
      e.preventDefault();
      shut(d);
    });
    d.addEventListener('close', () => {
      if (d.open) return;
      if (lid === d) {
        clearLid(d);
        return;
      }
      if (open !== d) return;
      open = null;
      root.classList.remove('under');
      run();
    });
    d.addEventListener('scroll', redraw, { passive: true });
  }

  return {
    get open() {
      return open;
    },
    get lid() {
      return lid;
    },
    dive,
    shut,
    follow,
    showProgramme(link) {
      dive('d-contents');
      unfold(link);
    },
  };
}
