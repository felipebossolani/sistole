// All text comes from web/i18n/*.json. Language never reaches the simulation or the seed.

export const LANGS = ['pt-BR', 'en', 'es'];
export const LANG_LABELS = { 'pt-BR': 'PT', en: 'EN', es: 'ES' };
export const LANG_NAMES = { 'pt-BR': 'Português', en: 'English', es: 'Español' };

const dictionaries = {};
let lang = 'en';

// 'pt', 'pt-PT' and 'pt-br' all land on pt-BR.
export function matchLang(tag) {
  const base = String(tag ?? '').toLowerCase().split('-')[0];
  return LANGS.find((l) => l.toLowerCase().split('-')[0] === base) ?? null;
}

export function pickLang(fromUrl, savedLang, browserLangs) {
  return [fromUrl, savedLang, ...browserLangs].map(matchLang).find(Boolean) ?? 'en';
}

export async function loadLanguages() {
  await Promise.all(LANGS.map(async (l) => {
    const response = await fetch(new URL(`../i18n/${l}.json`, import.meta.url));
    if (!response.ok) throw new Error(`i18n ${l}: ${response.status}`);
    dictionaries[l] = await response.json();
  }));
}

export const currentLang = () => lang;

export function t(key, values = {}) {
  const text = dictionaries[lang][key];
  if (text === undefined) throw new Error(`missing text: ${lang} ${key}`);
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name]);
}

// Picks key.one or key.other by the language's own plural rules.
export function plural(key, count, values) {
  const form = new Intl.PluralRules(lang).select(count) === 'one' ? 'one' : 'other';
  return t(`${key}.${form}`, values);
}

export const number = (n) => new Intl.NumberFormat(lang).format(n);
export const date = (d) => new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(d);

export function setLang(next) {
  lang = next;
  const root = document.documentElement;
  root.lang = lang;
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  document.title = t('meta.title');
  const meta = {
    'name="description"': t('meta.description'),
    'property="og:title"': t('meta.title'),
    'property="og:description"': t('meta.description'),
    'property="og:locale"': { 'pt-BR': 'pt_BR', en: 'en_US', es: 'es_ES' }[lang],
    'name="twitter:title"': t('meta.title'),
    'name="twitter:description"': t('meta.description'),
  };
  for (const [selector, content] of Object.entries(meta)) {
    document.querySelector(`meta[${selector}]`).content = content;
  }
}
