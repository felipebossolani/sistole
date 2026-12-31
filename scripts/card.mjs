// node scripts/card.mjs
// Renders web/card.png, the link preview, from the game's own art. Needs web/game.wasm and Chrome.
import { readFile, writeFile } from 'node:fs/promises';
import { launch, serve } from '../tests/support/browser.mjs';

const pilot = await readFile(new URL('../tests/support/autopilot.js', import.meta.url), 'utf8');
const [browser, site] = await Promise.all([launch(), serve()]);
try {
  const page = await browser.openPage({ width: 1200, height: 630, onNewDocument: pilot });
  await page.goto(`${site.url}?lang=en&seed=CARD`);
  await page.run(async () => {
    const [{ loadEngine }, { createRenderer }, { buildSprites, paintLogo }] = await Promise.all(
      ['engine', 'render', 'sprites'].map((name) => import(`/js/${name}.js`)),
    );
    const engine = await loadEngine(await (await fetch('/game.wasm')).arrayBuffer());
    const xIcon = document.getElementById('icon-x').innerHTML;
    document.body.innerHTML = `
      <div style="display:flex;width:1200px;height:630px;background:#0b0306;color:#f3ead9;overflow:hidden">
        <canvas id="art" width="160" height="224" style="width:520px;height:728px;margin-top:-40px;image-rendering:pixelated"></canvas>
        <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:44px;padding:0 60px">
          <canvas id="mark" style="width:100%;image-rendering:pixelated"></canvas>
          <p style="display:flex;align-items:center;gap:16px;font-size:34px"><svg viewBox="0 0 24 24" width="34" height="34">${xIcon}</svg>@felipebossolani</p>
        </div>
      </div>`;
    paintLogo(document.getElementById('mark'));
    const render = createRenderer(document.getElementById('art'), buildSprites(), { reduced: false });
    // The autopilot flies until a whole clot is in view, with the ship ready to strike.
    window.autopilot = 1;
    document.body.insertAdjacentHTML('beforeend', '<div id="app" data-view="game" hidden></div>');
    const game = engine.daily('CARD');
    let frame = game.frame();
    for (let i = 0; i < 20000 && !(frame.clot >= frame.clotMax - 1 && frame.clotY >= 45 && frame.clotY < 100 && frame.state === 1); i++) {
      window.autopilot = frame.clotY > -30 ? 0 : 1; // hold fire once the clot shows up
      game.step(0);
      frame = game.frame();
    }
    render(game.frame(), 0, true);
    document.getElementById('art').style.transform = '';
  });
  await writeFile(new URL('../web/card.png', import.meta.url), await page.screenshot());
  if (page.errors.length) throw new Error(page.errors.join('\n'));
} finally {
  await browser.close();
  site.close();
}
