import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { matchLang, pickLang } from '../web/js/i18n.js';

const web = new URL('../web/', import.meta.url);
const LANGS = ['pt-BR', 'en', 'es'];
const texts = Object.fromEntries(await Promise.all(LANGS.map(async (lang) => [
  lang, JSON.parse(await readFile(new URL(`i18n/${lang}.json`, web), 'utf8')),
])));
const html = await readFile(new URL('index.html', web), 'utf8');
const scripts = (await Promise.all((await readdir(new URL('js/', web))).map((f) => readFile(new URL(`js/${f}`, web), 'utf8')))).join('\n');

const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('Should_HaveTheSameKeys_When_ComparingLanguages', () => {
  const all = [...new Set(LANGS.flatMap((l) => Object.keys(texts[l])))].sort();
  for (const lang of LANGS) assert.deepEqual(Object.keys(texts[lang]).sort(), all, lang);
});

test('Should_HaveTextAndMatchingPlaceholders_When_ComparingLanguages', () => {
  for (const [key, english] of Object.entries(texts.en)) {
    for (const lang of LANGS) {
      assert.ok(texts[lang][key].trim(), `${lang} ${key} is empty`);
      assert.deepEqual(placeholders(texts[lang][key]), placeholders(english), `${lang} ${key}`);
    }
  }
});

test('Should_DefineEveryKey_When_UsedByThePage', () => {
  const fixed = [...html.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g), ...scripts.matchAll(/\bt\('([^'`]+)'/g), ...scripts.matchAll(/data-i18n-aria="([^"]+)"/g)];
  for (const [, key] of fixed) assert.ok(key in texts.en, key);
  for (let i = 0; i < 20; i++) assert.ok(`stage.${i}` in texts.en);
  for (let i = 0; i < 5; i++) assert.ok(`region.${i}` in texts.en);
  for (let i = 1; i <= 4; i++) assert.ok(`death.${i}` in texts.en);
});

test('Should_HaveNoFixedText_When_ReadingTheMarkup', () => {
  const body = html.slice(html.indexOf('<body>'));
  const words = [...body.matchAll(/>([^<]+)</g)].map((m) => m[1].trim()).filter((s) => /\p{L}/u.test(s));
  assert.deepEqual(words, ['Sístole']);
});

test('Should_KeepTheName_When_LanguageChanges', () => {
  for (const lang of LANGS) assert.match(texts[lang]['meta.title'], /^Sístole/);
});

test('Should_PreferUrlThenSavedThenBrowser_When_PickingALanguage', () => {
  assert.equal(pickLang('es', 'en', ['pt-BR']), 'es');
  assert.equal(pickLang('xx', 'en', ['pt-BR']), 'en');
  assert.equal(pickLang(null, null, ['fr-FR', 'pt-PT', 'en']), 'pt-BR');
  assert.equal(pickLang(null, null, ['fr', 'de']), 'en');
  assert.equal(matchLang('ES-mx'), 'es');
});
