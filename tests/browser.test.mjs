// Drives the real page in headless Chrome. Set CHROME to choose the browser binary.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, describe, test } from 'node:test';
import { launch, serve, sleep } from './support/browser.mjs';

let browser;
let site;
before(async () => { [browser, site] = await Promise.all([launch(), serve()]); });
after(async () => { await browser?.close(); site?.close(); });

const PHONE = { width: 360, height: 640, mobile: true };
const DESKTOP = { width: 1280, height: 720 };

// Fills dynamic fields with their longest realistic values and lists everything that spills out.
const findOverflow = () => {
  const spills = [];
  const fill = { 'over-score': '1.234.567', 'over-clots': '999', 'over-best': '1.234.567', 'over-seed': 'WWWWWWWWWWWWWWWW', 'clear-score': '1.234.567', 'clear-best': '1.234.567' };
  for (const [id, text] of Object.entries(fill)) document.getElementById(id).textContent = text;
  for (const el of document.querySelectorAll('#app *')) {
    if (el.closest('.sr, svg, #screen') || !el.checkVisibility()) continue;
    const box = el.getBoundingClientRect();
    const outside = box.left < -0.5 || box.right > innerWidth + 0.5;
    const clipped = el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline' && el.id !== 'view';
    if (outside || clipped) spills.push(`${el.tagName}#${el.id}.${el.className} "${el.textContent.trim().slice(0, 40)}"`);
  }
  return spills;
};

describe('page', { concurrency: 4 }, () => {
  for (const lang of ['pt-BR', 'en', 'es']) {
    test(`Should_FitIn360px_When_LanguageIs_${lang}`, async () => {
      const page = await browser.openPage(PHONE);
      await page.goto(`${site.url}?lang=${lang}`);
      assert.equal(await page.run(() => document.documentElement.lang), lang);
      const check = async (name) => assert.deepEqual(await page.run(findOverflow), [], name);
      await check('home');
      for (const screen of ['howto', 'about']) {
        await page.click(`[data-screen="home"] [data-open="${screen}"]`);
        await check(screen);
        await page.click(`[data-screen="${screen}"] [data-open="home"]`);
      }
      await page.click('#open-campaign');
      await check('campaign');
      await page.click('[data-stage="0"]');
      await check('game');
      // Low oxygen and a late section are the widest HUD.
      await page.run(async () => {
        const { t } = await import('/js/i18n.js');
        document.getElementById('hud-pause').click();
        document.getElementById('hud-score').textContent = '1.234.567';
        document.getElementById('hud-section').textContent = t('hud.section', { n: 188 });
        document.getElementById('hud-bpm').textContent = t('hud.bpm', { bpm: 150 });
        document.getElementById('hud-oxygen-label').textContent = t('hud.oxygenLow');
      });
      await check('pause and HUD');
      for (const screen of ['over', 'clear', 'error']) {
        await page.run((name) => {
          for (const s of document.querySelectorAll('[data-screen]')) s.hidden = s.dataset.screen !== name;
          for (const el of document.querySelectorAll(`[data-screen="${name}"] [hidden]`)) el.hidden = false;
        }, screen);
        await check(screen);
      }
      assert.deepEqual(page.errors, []);
      await page.close();
    });
  }

  test('Should_SwitchLanguageWithoutReloading_When_PausedOrAtHome', async () => {
    const page = await browser.openPage(DESKTOP);
    await page.goto(`${site.url}?lang=en&seed=abc`);
    await page.run(() => { window.sameDocument = true; });
    await page.click('[data-screen="home"] [data-lang="es"]');
    assert.equal(await page.run(() => document.documentElement.lang), 'es');
    assert.match(await page.run(() => document.title), /corazón/);
    await page.click('#play-daily');
    await page.click('#hud-pause');
    await page.click('[data-screen="pause"] [data-lang="pt-BR"]');
    assert.equal(await page.run(() => document.getElementById('resume').textContent), 'Continuar');
    assert.match(await page.run(() => document.getElementById('hud-section').textContent), /Seção/);
    assert.equal(await page.run(() => window.sameDocument), true);
    assert.match(await page.run(() => location.search), /lang=pt-BR/);
    assert.match(await page.run(() => location.search), /seed=abc/);
    await page.close();
  });

  test('Should_ShowTheSameRiver_When_LanguageDiffers', async () => {
    const pixels = [];
    for (const lang of ['en', 'es']) {
      const page = await browser.openPage(DESKTOP);
      await page.goto(`${site.url}?lang=${lang}&seed=SAME`);
      pixels.push(await page.run(async () => {
        const { loadEngine } = await import('/js/engine.js');
        const engine = await loadEngine(await (await fetch('/game.wasm')).arrayBuffer());
        const game = engine.daily('SAME');
        for (let i = 0; i < 300; i++) game.step(i % 2 ? 4 : 0);
        return [...game.frame().data].join();
      }));
      await page.close();
    }
    assert.equal(pixels[0], pixels[1]);
  });

  test('Should_ReachGameOverAndShare_When_CrashingFourTimes', async () => {
    const page = await browser.openPage(DESKTOP);
    await page.goto(`${site.url}?lang=en&seed=CRASH`);
    await page.click('#play-daily');
    assert.equal(await page.run(() => document.querySelector('.credits').checkVisibility()), false);
    for (let life = 0; life < 4; life++) {
      await page.until(() => !document.getElementById('prompt').hidden);
      await page.key('keyDown', 'ArrowLeft');
      await page.until(() => document.getElementById('prompt').hidden);
      await sleep(1000);
      await page.key('keyUp', 'ArrowLeft');
    }
    await page.until(() => document.getElementById('app').dataset.view === 'over');
    // Someone still tapping fire must not restart by accident.
    await page.key('keyDown', 'Space');
    await page.key('keyUp', 'Space');
    assert.equal(await page.view(), 'over');
    assert.equal(await page.run(() => document.getElementById('over-cause').textContent), 'You hit the artery wall');
    const shared = await page.run(async () => {
      const { shareLink, shareText } = await import('/js/share.js');
      return { text: shareText({ seed: 'CRASH', score: 1230, clots: 1 }), link: shareLink('CRASH') };
    });
    assert.equal(shared.text, 'Sístole, River of the Day CRASH\n1,230 points, 1 clot broken\nby @felipebossolani');
    assert.match(shared.link, /\?seed=CRASH&lang=en$/);
    const links = await page.run(() => [...document.querySelectorAll('[data-screen="over"] .credits a')].map((a) => {
      const { width, height } = a.getBoundingClientRect();
      return [a.href, a.target, a.rel, width >= 44 && height >= 44];
    }));
    assert.deepEqual(links, [
      ['https://x.com/felipebossolani', '_blank', 'noopener', true],
      ['https://github.com/felipebossolani', '_blank', 'noopener', true],
    ]);
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test('Should_Steer_When_TouchingThePad', async () => {
    const page = await browser.openPage(PHONE);
    await page.goto(`${site.url}?lang=en`);
    await page.click('#play-daily');
    const point = await page.run(() => {
      const { x, y, width, height } = document.querySelector('[data-input="2"]').getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    });
    await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await page.until(() => document.getElementById('prompt').hidden);
    assert.equal(await page.run(() => document.querySelector('[data-input="2"]').classList.contains('down')), true);
    await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.until(() => !document.querySelector('#pad .down'));
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test('Should_StillPlay_When_StorageIsBlocked', async () => {
    const page = await browser.openPage({
      ...DESKTOP,
      onNewDocument: "Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });",
    });
    await page.goto(`${site.url}?lang=en`);
    await page.click('#play-daily');
    assert.equal(await page.view(), 'game');
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test('Should_WinAStageAndUnlockTheNext_When_TheAutopilotPlays', async () => {
    const pilot = await readFile(new URL('./support/autopilot.js', import.meta.url), 'utf8');
    const page = await browser.openPage({ ...DESKTOP, onNewDocument: pilot });
    await page.goto(`${site.url}?lang=en`);
    await page.click('#open-campaign');
    assert.equal(await page.run(() => document.querySelector('[data-stage="1"]').disabled), true);
    await page.run(() => { window.autopilot = 6; });
    await page.click('[data-stage="0"]');
    await page.until(() => document.getElementById('app').dataset.view === 'clear', 45000);
    await page.click('[data-screen="clear"] [data-quit]');
    assert.equal(await page.run(() => document.querySelector('[data-stage="1"]').disabled), false);
    assert.equal(await page.run(() => JSON.parse(localStorage.getItem('sistole')).unlocked), 2);
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test('Should_IgnoreFire_When_APanelHasJustOpened', async () => {
    const page = await browser.openPage(DESKTOP);
    await page.goto(`${site.url}?lang=en`);
    await page.click('#play-daily');
    await page.click('#hud-pause');
    await page.key('keyDown', 'Space');
    await page.key('keyUp', 'Space');
    assert.equal(await page.view(), 'pause');
    await sleep(800);
    await page.key('keyDown', 'Space');
    await page.key('keyUp', 'Space');
    await page.until(() => document.getElementById('app').dataset.view === 'game');
    await page.close();
  });
});
