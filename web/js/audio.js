// Every sound is synthesized. Nothing here is needed to play: each cue also has a visual.
import { Event } from './engine.js';

export function createAudio(muted) {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let isMuted = muted;
  let lastRefill = 0;

  // Browsers only allow audio after a gesture, so this is called from input handlers.
  function unlock() {
    if (!ctx) {
      const Context = window.AudioContext ?? window.webkitAudioContext;
      if (!Context) return;
      ctx = new Context();
      master = ctx.createGain();
      master.gain.value = isMuted ? 0 : 0.5;
      master.connect(ctx.destination);
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function envelope(volume, at, length) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(master);
    return gain;
  }

  function tone(type, from, to, volume, length, delay = 0) {
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    osc.connect(envelope(volume, at, length));
    osc.start(at);
    osc.stop(at + length);
  }

  function hiss(cutoff, volume, length) {
    const at = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, at);
    filter.frequency.exponentialRampToValueAtTime(80, at + length);
    source.connect(filter).connect(envelope(volume, at, length));
    source.start(at);
    source.stop(at + length);
  }

  function play(events, frame) {
    if (!ctx || isMuted || ctx.state !== 'running') return;
    if (events & Event.BEAT) {
      tone('sine', 92, 44, 0.9, 0.16);
      tone('sine', 70, 38, 0.6, 0.14, 18 / frame.bpm);
      if (frame.oxygen < frame.oxygenAlarm) {
        tone('square', 880, 860, 0.12, 0.09, 0.04);
        tone('square', 660, 640, 0.12, 0.09, 0.16);
      }
    }
    if (events & Event.STRONG_SHOT) tone('square', 1250, 240, 0.2, 0.15);
    else if (events & Event.SHOT) tone('square', 820, 260, 0.11, 0.08);
    if (events & Event.CLOT_HIT) hiss(900, 0.4, 0.12);
    if (events & Event.CLOT_BROKEN) { hiss(2400, 0.9, 0.6); tone('triangle', 220, 660, 0.35, 0.4, 0.08); }
    if (events & Event.ENEMY) { hiss(1800, 0.45, 0.2); tone('sawtooth', 320, 70, 0.16, 0.18); }
    if (events & Event.RED_CELL) { hiss(3200, 0.35, 0.18); tone('triangle', 900, 300, 0.25, 0.2); }
    if (events & Event.DEATH) { hiss(1200, 0.8, 0.7); tone('sawtooth', 240, 40, 0.3, 0.7); }
    if (events & Event.EXTRA_LIFE) [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.3, 0.14, i * 0.09));
    if (events & Event.TANK_FULL) tone('triangle', 1175, 1175, 0.25, 0.16);
    else if (events & Event.REFILL && ctx.currentTime - lastRefill > 0.07) {
      lastRefill = ctx.currentTime;
      const pitch = 300 + 600 * (frame.oxygen / frame.oxygenMax);
      tone('triangle', pitch, pitch * 1.06, 0.2, 0.06);
    }
  }

  function setMuted(value) {
    isMuted = value;
    if (master) master.gain.value = value ? 0 : 0.5;
  }

  return { unlock, play, setMuted };
}
