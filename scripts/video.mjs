// FFMPEG=/path/to/ffmpeg node scripts/video.mjs OUT.mp4 [pt-BR|en|es]
// Records a gameplay montage from the real page, frame by frame, with the game's own sound.
// The test autopilot is flying. Needs web/game.wasm, Chrome and ffmpeg.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, serve } from '../tests/support/browser.mjs';

const [out, lang = 'pt-BR'] = process.argv.slice(2);
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const FPS = 60;
// The page is shot at 540x590 and doubled, with a caption strip below: 1080x1350 in all.
const PAGE = { width: 540, height: 590 };
const STRIP = 85;
const RATE = 48000;

const WORDS = {
  'pt-BR': {
    clips: ['Pilote uma nanonave pela artéria', 'Hemácia = oxigênio. Freie e abasteça', 'Atire na batida: dano dobrado no coágulo', 'Vírus, bactérias e parasitas no caminho', '20 fases, de 60 a 150 bpm'],
    end: ['Jogue grátis no navegador', 'Feito em Blood + WebAssembly'],
  },
  en: {
    clips: ['Fly a nanoship up the artery', 'Red cells are oxygen. Brake to refuel', 'Fire on the beat: double damage to clots', 'Viruses, bacteria and parasites in the way', '20 stages, from 60 to 150 bpm'],
    end: ['Play free in your browser', 'Made in Blood + WebAssembly'],
  },
  es: {
    clips: ['Pilota una nanonave por la arteria', 'Glóbulo rojo = oxígeno. Frena y recarga', 'Dispara en el latido: doble daño al coágulo', 'Virus, bacterias y parásitos en el camino', '20 fases, de 60 a 150 lpm'],
    end: ['Juega gratis en el navegador', 'Hecho en Blood + WebAssembly'],
  },
}[lang];

// What each clip should show most. Weights: enemies shot, refill ticks, strong shots.
const CLIPS = [
  { stage: 0, seconds: 5, enemy: 3, refill: 0.1, strong: 0 },
  { stage: 5, seconds: 5.5, enemy: 1, refill: 1, strong: 0 },
  { stage: 8, seconds: 5.5, enemy: 1, refill: 0, strong: 1, clot: true },
  { stage: 13, seconds: 5.5, enemy: 5, refill: 0, strong: 0 },
  { stage: 19, seconds: 6, enemy: 3, refill: 0, strong: 1, clot: true },
];
const END_SECONDS = 3;

// Time only moves when pump() is called, so every tick lands on exactly one video frame.
const virtualTime = `(() => {
  let now = 0;
  let queue = [];
  performance.now = () => now;
  window.requestAnimationFrame = (fn) => queue.push(fn);
  window.log = [];
  window.pump = () => {
    now += 1000 / 60 + 1e-6;
    const run = queue;
    queue = [];
    for (const fn of run) fn(now);
  };
  window.AudioContext = class extends OfflineAudioContext {
    constructor() { super(1, ${RATE} * 150, ${RATE}); this.t0 = now; window.tape = this; }
    get currentTime() { return (now - this.t0) / 1000; }
    get state() { return 'running'; }
    resume() { return Promise.resolve(); }
  };
  const inner = WebAssembly.instantiate;
  WebAssembly.instantiate = async (...args) => {
    const { instance } = await inner(...args);
    const { sis_step } = instance.exports;
    return { instance: { exports: { ...instance.exports, sis_step(ptr, input) {
      const events = sis_step(ptr, input);
      window.log.push(events);
      return events;
    } } } };
  };
})();`;

function ffmpeg(args) {
  const child = spawn(FFMPEG, ['-y', '-loglevel', 'error', ...args], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', (code) => (code ? reject(new Error(`ffmpeg exited with ${code}`)) : resolve()));
  });
  return { stdin: child.stdin, done };
}

const pilot = await readFile(new URL('../tests/support/autopilot.js', import.meta.url), 'utf8');
const site = await serve();
const tmp = await mkdtemp(join(tmpdir(), 'sistole-video-'));

async function openStage(browser, stage, size) {
  const page = await browser.openPage({ ...size, onNewDocument: `${pilot}\n${virtualTime}` });
  await page.cdp('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor: 2, mobile: false });
  await page.goto(`${site.url}?lang=${lang}`);
  await page.run((index) => {
    window.log.length = 0;
    window.autopilot = 1;
    const button = document.createElement('button');
    button.dataset.stage = index;
    document.body.append(button);
    button.click();
    button.remove();
  }, stage);
  return page;
}

// Plays the stage once without recording and returns the tick where the best window starts.
async function findWindow(page, clip) {
  return page.run((c) => {
    const view = document.getElementById('app').dataset;
    while (view.view === 'game' && window.log.length < 8400) window.pump();
    const log = window.log;
    const length = c.seconds * 60;
    const value = (e) => (e & 16 ? c.enemy * 10 : 0) + (e & 64 ? c.refill : 0) + (e & 2 ? c.strong * 3 : 0);
    let best = { score: -Infinity, start: 0 };
    for (let start = 90; start + length < log.length; start += 6) {
      const part = log.slice(start, start + length);
      if (part.some((e) => e & 128)) continue;
      const broken = part.findIndex((e) => e & 8);
      // A clot clip ends just after the clot bursts.
      if (c.clot && (broken < length - 110 || broken > length - 60)) continue;
      const score = part.reduce((sum, e) => sum + value(e), 0);
      if (score > best.score) best = { score, start };
    }
    return best;
  }, clip);
}

async function sound(page, from, seconds, file) {
  const base64 = await page.run(async (start, count) => {
    const buffer = await window.tape.startRendering();
    const samples = buffer.getChannelData(0).slice(start, start + count);
    const bytes = new Uint8Array(samples.buffer);
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  }, Math.round((from / 60) * RATE), Math.round(seconds * RATE));
  await writeFile(file, Buffer.from(base64, 'base64'));
}

const STYLE = 'margin:0;background:#0b0306;color:#f3ead9;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;overflow:hidden;height:100vh';

async function still(browser, size, fill, file, ...args) {
  const page = await browser.openPage(size);
  await page.cdp('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor: 2, mobile: false });
  await page.goto(`${site.url}?lang=${lang}`);
  await page.run(fill, STYLE, ...args);
  await writeFile(file, await page.screenshot());
}

async function record(clip, i) {
  const browser = await launch();
  try {
    const scout = await openStage(browser, clip.stage, PAGE);
    const { start, score } = await findWindow(scout, clip);
    await scout.close();
    if (score === -Infinity) throw new Error(`stage ${clip.stage + 1} has no window that fits`);

    const strip = join(tmp, `strip${i}.png`);
    await still(browser, { width: PAGE.width, height: STRIP }, (style, text) => {
      document.body.innerHTML = `<p style="margin:0;font-size:20px;font-weight:700;white-space:nowrap">${text}</p>`;
      document.body.style.cssText = style;
    }, strip, WORDS.clips[i]);

    const page = await openStage(browser, clip.stage, PAGE);
    await page.run((ticks) => { while (window.log.length < ticks) window.pump(); }, start);
    const file = join(tmp, `clip${i}.mp4`);
    const encoder = ffmpeg([
      '-f', 'image2pipe', '-c:v', 'png', '-framerate', FPS, '-i', '-', '-loop', '1', '-framerate', FPS, '-i', strip,
      '-filter_complex', '[0:v][1:v]vstack=shortest=1,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-r', FPS, file,
    ].map(String));
    for (let n = 0; n < clip.seconds * FPS; n++) {
      await page.run(() => window.pump());
      if (!encoder.stdin.write(await page.screenshot())) await new Promise((resolve) => { encoder.stdin.once('drain', resolve); });
    }
    encoder.stdin.end();
    await encoder.done;
    await sound(page, start, clip.seconds, join(tmp, `clip${i}.f32`));
    if (page.errors.length) throw new Error(page.errors.join('\n'));
    return `stage ${clip.stage + 1} from ${(start / 60).toFixed(1)}s`;
  } finally {
    await browser.close();
  }
}

async function ending() {
  const browser = await launch();
  try {
    const card = join(tmp, 'end.png');
    await still(browser, { width: PAGE.width, height: PAGE.height + STRIP }, async (style, [play, made]) => {
      const { paintLogo } = await import('/js/sprites.js');
      const icon = document.getElementById('icon-x').innerHTML;
      document.body.innerHTML = `
        <canvas id="mark" style="width:400px;image-rendering:pixelated"></canvas>
        <p style="margin:44px 0 10px;font-size:22px;font-weight:700">${play}</p>
        <p style="margin:0;font-size:16px;color:#4fe3f0">felipebossolani.github.io/sistole</p>
        <p style="margin:44px 0 14px;font-size:15px;color:#c9a9a6">${made}</p>
        <p style="margin:0;display:flex;align-items:center;gap:8px;font-size:17px"><svg viewBox="0 0 24 24" width="17" height="17">${icon}</svg>@felipebossolani</p>`;
      document.body.style.cssText = style;
      paintLogo(document.getElementById('mark'));
    }, card, WORDS.end);
    await ffmpeg(['-loop', '1', '-framerate', FPS, '-t', END_SECONDS, '-i', card, '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '14', join(tmp, 'end.mp4')].map(String)).done;
  } finally {
    await browser.close();
  }
}

try {
  const jobs = await Promise.allSettled([...CLIPS.map(record), ending()]);
  const failed = jobs.find(({ status }) => status === 'rejected');
  if (failed) throw failed.reason;
  console.log(jobs.map(({ value }) => value).filter(Boolean).join('\n'));

  const inputs = [...CLIPS.map((_, i) => ['-i', join(tmp, `clip${i}.mp4`)]), ['-i', join(tmp, 'end.mp4')],
    ...CLIPS.map((_, i) => ['-f', 'f32le', '-ar', RATE, '-ac', 1, '-i', join(tmp, `clip${i}.f32`)])].flat();
  const n = CLIPS.length;
  // Short fades keep the cuts between clips from clicking.
  const fades = CLIPS.map(({ seconds }, i) => `[${n + 1 + i}:a]afade=t=in:d=0.02,afade=t=out:st=${seconds - 0.08}:d=0.08[a${i}]`);
  const graph = [
    ...fades,
    `anullsrc=r=${RATE}:cl=mono,atrim=duration=${END_SECONDS}[a${n}]`,
    `${Array.from({ length: n + 1 }, (_, i) => `[${i}:v][a${i}]`).join('')}concat=n=${n + 1}:v=1:a=1[v][mono]`,
    '[mono]volume=1.6,alimiter=limit=0.9:level=0,aformat=channel_layouts=stereo[a]',
  ].join(';');
  await ffmpeg([...inputs, '-filter_complex', graph, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-profile:v', 'high',
    '-preset', 'slow', '-crf', 20, '-pix_fmt', 'yuv420p', '-r', FPS, '-c:a', 'aac', '-b:a', '160k', '-ar', RATE, '-movflags', '+faststart', out].map(String)).done;
} finally {
  site.close();
  await rm(tmp, { recursive: true, force: true });
}
