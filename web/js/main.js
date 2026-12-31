// Screens, HUD and the loop. The rules are in the engine; the words are in web/i18n.
import { loadEngine, State } from './engine.js';
import { createRenderer } from './render.js';
import { buildSprites, paintIcons, paintLogo } from './sprites.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { recordDaily, recordStage, save, saved } from './storage.js';
import { cleanSeed, share, todaySeed } from './share.js';
import { currentLang, date, LANGS, LANG_LABELS, LANG_NAMES, loadLanguages, number, pickLang, setLang, t } from './i18n.js';

const TICK_MS = 1000 / 60;
const MAX_STEPS = 5;
// Lets the last burst play out before the results cover the screen.
const RESULT_DELAY = 50;
const FIRE_GUARD_MS = 700;

const $ = (id) => document.getElementById(id);
const app = $('app');
const params = new URLSearchParams(location.search);
const coarse = matchMedia('(pointer: coarse)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motion = { reduced: reduced.matches };
reduced.addEventListener('change', () => { motion.reduced = reduced.matches; });

const sharedSeed = cleanSeed(params.get('seed'));
const seedText = () => sharedSeed ?? todaySeed();

let engine;
let render;
let audio;
let input;
let game = null;
let frame = null;
let run = null; // { stage: number | null, seed, ended }
let view = 'home';
let tick = 0;
let ending = 0;
let shownAt = 0;
let result = null; // what the results screen shows, kept so a language change can redraw it

// ── Screens ──────────────────────────────────────────────────────────────────────────────────

function show(next) {
  view = next;
  shownAt = performance.now();
  app.dataset.view = next;
  for (const screen of document.querySelectorAll('[data-screen]')) screen.hidden = screen.dataset.screen !== next;
  const inRun = run !== null;
  $('hud').hidden = !inRun;
  $('pad').hidden = !(next === 'game' && coarse.matches);
  input?.clear();
  refresh();
  const screen = document.querySelector(`[data-screen="${next}"]`);
  if (screen) {
    screen.scrollTop = 0;
    screen.querySelector('button.primary, button:not(:disabled)')?.focus({ preventScroll: true, focusVisible: !coarse.matches });
  } else {
    document.activeElement?.blur();
  }
}

// Redraws every text that carries a value. Safe to call at any time, in any language.
function refresh() {
  if (!engine) return;
  const { unlocked, stageBest, dailyBest, muted } = saved();
  const seed = seedText();
  $('daily-sub').textContent = sharedSeed ? t('home.dailySeed', { seed }) : t('home.dailySub', { date: date(new Date()) });
  $('play-today').hidden = !sharedSeed;
  $('play-today').href = `${location.pathname}?lang=${currentLang()}`;
  $('campaign-sub').textContent = t('home.campaignSub', { done: number(unlocked - 1), total: number(engine.stages.length) });
  const best = dailyBest[seed];
  $('home-best').textContent = best ? t(sharedSeed ? 'home.bestSeed' : 'home.best', { score: number(best) }) : '';
  $('howto-lives').textContent = t('howto.lives', { points: number(engine.pointsPerLife) });
  for (const dd of document.querySelectorAll('[data-points]')) dd.textContent = number(engine.points[dd.dataset.points]);
  for (const button of document.querySelectorAll('[data-sound]')) button.textContent = t(muted ? 'sound.off' : 'sound.on');
  for (const button of document.querySelectorAll('[data-lang]')) button.setAttribute('aria-pressed', button.dataset.lang === currentLang());
  for (const p of document.querySelectorAll('.credits p')) p.textContent = t('credits.by');
  if (view === 'campaign') drawStages(unlocked, stageBest);
  if (result) drawResult();
  hud.last = {};
  if (frame) drawHud();
}

function drawStages(unlocked, stageBest) {
  const root = $('stages');
  root.replaceChildren();
  let list;
  engine.stages.forEach((stage, i) => {
    if (i === 0 || stage.palette !== engine.stages[i - 1].palette) {
      const title = document.createElement('h3');
      title.textContent = t(`region.${stage.palette}`);
      list = document.createElement('ol');
      list.className = 'stage-list';
      root.append(title, list);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = i >= unlocked;
    button.dataset.stage = i;
    const name = document.createElement('span');
    name.className = 'stage-name';
    name.textContent = `${number(i + 1)}. ${t(`stage.${i}`)}`;
    const note = document.createElement('small');
    note.textContent = button.disabled ? t('campaign.locked')
      : stageBest[i] ? t('campaign.best', { score: number(stageBest[i]) })
      : t('campaign.bpm', { bpm: number(stage.bpm) });
    button.append(name, note);
    const item = document.createElement('li');
    item.append(button);
    list.append(item);
  });
}

function drawResult() {
  const { score, clots, cause, best, isBest, seed, stage } = result;
  const last = stage === engine.stages.length - 1;
  $('over-cause').textContent = cause ? t(`death.${cause}`) : '';
  $('over-score').textContent = number(score);
  $('over-clots').textContent = number(clots);
  $('over-best').textContent = number(best);
  $('over-new').hidden = !isBest;
  $('over-seed-row').hidden = stage !== null;
  $('over-seed').textContent = seed;
  $('share').hidden = stage !== null;
  $('clear-title').textContent = t(last ? 'clear.finale' : 'clear.title');
  $('clear-text').textContent = last ? t('clear.finaleText') : t(`stage.${stage ?? 0}`);
  $('clear-score').textContent = number(score);
  $('clear-best').textContent = number(best);
  $('next-stage').hidden = last;
}

// ── HUD ──────────────────────────────────────────────────────────────────────────────────────

const hud = { last: {} };

function setText(id, value) {
  if (hud.last[id] === value) return;
  hud.last[id] = value;
  $(id).textContent = value;
}

function drawHud() {
  const f = frame;
  setText('hud-score', number(f.score));
  setText('hud-lives', number(f.lives));
  setText('hud-section', f.sections
    ? t('hud.sectionOf', { n: number(Math.min(f.section + 1, f.sections)), total: number(f.sections) })
    : t('hud.section', { n: number(f.section + 1) }));
  setText('hud-bpm', t('hud.bpm', { bpm: number(f.bpm) }));
  const low = f.oxygen < f.oxygenAlarm;
  setText('hud-oxygen-label', t(low ? 'hud.oxygenLow' : 'hud.oxygen'));
  const share = Math.max(0, f.oxygen / f.oxygenMax);
  $('hud-oxygen').classList.toggle('low', low);
  $('hud-oxygen').setAttribute('aria-valuenow', Math.round(share * 100));
  $('hud-oxygen-fill').style.width = `${share * 100}%`;
  $('hud-heart').style.transform = `scale(${1 + (motion.reduced ? 0 : f.surge / 640)})`;
  const waiting = view === 'game' && f.state === State.READY;
  $('prompt').hidden = !waiting;
  if (waiting) setText('prompt', t(coarse.matches ? 'ready.touch' : 'ready.keys'));
}

const announce = (text) => { $('live').textContent = text; };

// ── A run ────────────────────────────────────────────────────────────────────────────────────

function start(stage) {
  game?.free();
  game = stage === null ? engine.daily(seedText()) : engine.campaign(stage);
  run = { stage, seed: seedText() };
  ending = 0;
  result = null;
  $('share-status').textContent = '';
  frame = game.frame();
  show('game');
  announce(stage === null ? t('home.daily') : t(`stage.${stage}`));
}

function backdrop() {
  game?.free();
  game = engine.daily(seedText());
  run = null;
  result = null;
  frame = game.frame();
}

function finish() {
  const { stage, seed } = run;
  const { score, clots, cause } = frame;
  const won = frame.state === State.WON;
  let isBest = false;
  if (stage === null) {
    isBest = recordDaily(seed, score);
  } else if (won) {
    isBest = recordStage(stage, score);
    save({ unlocked: Math.max(saved().unlocked, Math.min(stage + 2, engine.stages.length + 1)) });
  }
  const best = (stage === null ? saved().dailyBest[seed] : saved().stageBest[stage]) ?? 0;
  result = { score, clots, best, isBest, seed, stage, cause: won ? 0 : cause };
  show(won ? 'clear' : 'over');
  announce(`${t(won ? 'clear.title' : 'over.title')}. ${t('over.score')}: ${number(score)}`);
}

function stepGame() {
  const before = frame.state;
  const events = game.step(view === 'game' ? input.read() : 0);
  tick++;
  frame = game.frame();
  if (view !== 'game') return;
  audio.play(events, frame);
  if (frame.state !== before && frame.state === State.DYING) announce(t(`death.${frame.cause}`));
  if (frame.state === State.OVER) finish();
  if (frame.state === State.WON && ++ending >= RESULT_DELAY) finish();
}

const isLive = () => view === 'game' || (run === null && view !== 'error');

let previous = 0;
let owed = 0;
function loop(now) {
  requestAnimationFrame(loop);
  owed = Math.min(owed + now - previous, TICK_MS * MAX_STEPS);
  previous = now;
  if (!isLive()) { owed = 0; return; }
  if (owed < TICK_MS) return;
  while (owed >= TICK_MS && isLive()) {
    stepGame();
    owed -= TICK_MS;
  }
  if (run) drawHud();
  render(frame, tick, run !== null);
}

// ── Wiring ───────────────────────────────────────────────────────────────────────────────────

const pause = () => { if (view === 'game' && !ending) show('pause'); };
const resume = () => { if (view === 'pause') show('game'); };

function toggleSound() {
  save({ muted: !saved().muted });
  audio.unlock();
  audio.setMuted(saved().muted);
  refresh();
}

function buildSharedParts() {
  for (const footer of document.querySelectorAll('.credits')) {
    footer.innerHTML = '<p></p>'
      + '<a href="https://x.com/felipebossolani" target="_blank" rel="noopener" data-i18n-aria="credits.x"><svg aria-hidden="true"><use href="#icon-x"/></svg></a>'
      + '<a href="https://github.com/felipebossolani" target="_blank" rel="noopener" data-i18n-aria="credits.github"><svg aria-hidden="true"><use href="#icon-github"/></svg></a>';
  }
  for (const group of document.querySelectorAll('.langs')) {
    for (const lang of LANGS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.lang = lang;
      button.lang = lang;
      button.textContent = LANG_LABELS[lang];
      button.setAttribute('aria-label', LANG_NAMES[lang]);
      group.append(button);
    }
  }
}

// A player still firing when the results appear must not press "Play again" by accident.
function guardFireKey() {
  let swallow = false;
  addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || view === 'game') return;
    if (e.repeat || performance.now() - shownAt < FIRE_GUARD_MS) swallow = true;
    if (swallow) e.preventDefault();
  }, true);
  addEventListener('keyup', (e) => {
    if (e.code !== 'Space' || !swallow) return;
    swallow = false;
    e.preventDefault();
  }, true);
}

function wire() {
  guardFireKey();
  document.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    audio.unlock();
    const { dataset } = button;
    if (dataset.lang) {
      setLang(dataset.lang);
      save({ lang: dataset.lang });
      // ?lang= wins on load, so keep it in step with the choice just made.
      if (params.has('lang')) {
        params.set('lang', dataset.lang);
        history.replaceState(null, '', `?${params}`);
      }
      refresh();
    } else if (dataset.open) show(dataset.open);
    else if (dataset.stage) start(Number(dataset.stage));
    else if ('sound' in dataset) toggleSound();
    else if ('restart' in dataset) start(run.stage);
    else if ('quit' in dataset) {
      const from = run.stage;
      backdrop();
      show(from === null ? 'home' : 'campaign');
    }
  });
  $('play-daily').addEventListener('click', () => start(null));
  $('open-campaign').addEventListener('click', () => show('campaign'));
  $('next-stage').addEventListener('click', () => start(run.stage + 1));
  $('resume').addEventListener('click', resume);
  $('hud-pause').addEventListener('click', pause);
  $('share').addEventListener('click', async () => { $('share-status').textContent = await share(result); });
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM') toggleSound();
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (view === 'game') pause();
      else if (view === 'pause') resume();
      else if (e.code === 'Escape' && ['campaign', 'howto', 'about'].includes(view)) show('home');
    }
  });
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  coarse.addEventListener('change', () => show(view));
}

async function boot() {
  buildSharedParts();
  await loadLanguages();
  setLang(pickLang(params.get('lang'), saved().lang, navigator.languages ?? [navigator.language]));
  const response = await fetch(new URL('../game.wasm', import.meta.url));
  if (!response.ok) throw new Error(`game.wasm: ${response.status}`);
  engine = await loadEngine(await response.arrayBuffer());
  const sprites = buildSprites();
  paintIcons(sprites);
  for (const canvas of document.querySelectorAll('.logo')) paintLogo(canvas);
  render = createRenderer($('screen'), sprites, motion);
  audio = createAudio(saved().muted);
  input = createInput($('pad'), { isActive: () => view === 'game', onGesture: () => audio.unlock() });
  wire();
  backdrop();
  show('home');
  previous = performance.now();
  requestAnimationFrame(loop);
}

boot().catch((error) => {
  console.error(error);
  show('error');
});
