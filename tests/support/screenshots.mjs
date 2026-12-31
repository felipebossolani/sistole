// node tests/support/screenshots.mjs OUT_DIR
// Plays the page with the autopilot at desktop and phone sizes and saves what it looks like.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { launch, serve, sleep } from './browser.mjs';

const out = process.argv[2];
if (!out) throw new Error('usage: screenshots.mjs OUT_DIR');
await mkdir(out, { recursive: true });
const pilot = await readFile(new URL('./autopilot.js', import.meta.url), 'utf8');
const [browser, site] = await Promise.all([launch(), serve()]);

async function tour(name, size, lang) {
  // Everything unlocked, so any stage can be photographed.
  const page = await browser.openPage({ ...size, onNewDocument: `${pilot}\nlocalStorage.setItem('sistole', '{"unlocked":21}');` });
  const shot = async (label) => writeFile(join(out, `${name}-${label}.png`), await page.screenshot());
  await page.goto(`${site.url}?lang=${lang}`);
  await sleep(300);
  await shot('home');
  for (const screen of ['howto', 'about']) {
    await page.click(`[data-screen="home"] [data-open="${screen}"]`);
    await shot(screen);
    await page.click(`[data-screen="${screen}"] [data-open="home"]`);
  }
  await page.click('#open-campaign');
  await shot('campaign');
  await page.click('[data-screen="campaign"] [data-open="home"]');
  await page.click('#play-daily');
  await sleep(300);
  await shot('ready');
  const setPilot = (speed) => page.run((n) => { window.autopilot = n; }, speed);
  const atClot = () => window.pilotSees?.state === 1 && window.pilotSees.clot > 0 && window.pilotSees.clotY > -90;
  await setPilot(1);
  for (const second of [3, 6, 9]) {
    await sleep(3000);
    await shot(`daily-${second}s`);
  }
  await setPilot(4);
  await page.until(atClot, 30000);
  await setPilot(0); // hold fire, so the clot is still whole
  await sleep(1300);
  await shot('daily-clot');
  await page.click('#hud-pause');
  await shot('pause');
  await setPilot(4);
  await page.click('[data-screen="pause"] [data-quit]');
  for (const stage of [5, 10, 19]) {
    await page.click('#open-campaign');
    await page.click(`[data-stage="${stage}"]`);
    await sleep(2500);
    await shot(`stage-${stage}`);
    await page.click('#hud-pause');
    await page.click('[data-screen="pause"] [data-quit]');
    await page.click('[data-screen="campaign"] [data-open="home"]');
  }
  await page.click('#open-campaign');
  await page.click('[data-stage="0"]');
  await page.until(() => document.getElementById('app').dataset.view === 'clear', 60000);
  await shot('clear');
  await page.click('[data-screen="clear"] [data-quit]');
  await page.click('[data-screen="campaign"] [data-open="home"]');
  await page.run(() => { window.autopilot = false; });
  await page.click('#play-daily');
  await page.key('keyDown', 'ArrowLeft');
  await sleep(550);
  await shot('crash');
  await page.key('keyUp', 'ArrowLeft');
  for (let life = 0; life < 3; life++) {
    await page.until(() => !document.getElementById('prompt').hidden);
    await page.key('keyDown', 'ArrowLeft');
    await sleep(900);
    await page.key('keyUp', 'ArrowLeft');
  }
  await page.until(() => document.getElementById('app').dataset.view === 'over');
  await shot('over');
  if (page.errors.length) console.error(name, page.errors);
  await page.close();
}

try {
  await Promise.all([
    tour('desktop', { width: 1280, height: 720 }, 'en'),
    tour('phone', { width: 390, height: 844, mobile: true }, 'pt-BR'),
  ]);
} finally {
  await browser.close();
  site.close();
}
