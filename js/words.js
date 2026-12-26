// The words that scripts say, in the language of the page. The Russian ones come from js/words.ru.js, which only the Russian pages load.
export const ru = document.documentElement.lang === 'ru';
export const say = (s, fill) => { const t = (ru && globalThis.NUT_WORDS?.[s.replace(/\u00a0/g, ' ')]) || s; return fill ? t.replace(/\{(\w+)\}/g, (_, k) => fill[k]) : t; };
// the same page in the same language
export const page = (href) => (ru ? href.replace(/^([\w-]+)\.html/, '$1.ru.html') : href.replace(/^index\.html(?=[#?]|$)/, '/'));
