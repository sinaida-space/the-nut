// Runs before the first paint: scripts are on, and the gate waits for a first visit.
{
  const c = document.documentElement.classList; c.add('js');
  if ('gate' in document.currentScript.dataset) try { if (!sessionStorage.getItem('the-nut-mode')) c.add('waiting'); } catch { c.add('waiting'); }
  // a first visit begins with the choice of a language, unless the address already points to a place in the story
  if (c.contains('waiting') && document.documentElement.lang === 'en' && !location.hash) try { if (!sessionStorage.getItem('the-nut-tongue')) c.add('asking'); } catch { c.add('asking'); }
}
