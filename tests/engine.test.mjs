// The WASM build must behave exactly like the native one that the Blood tests exercise.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import test from 'node:test';

const bytes = await readFile(new URL('../web/game.wasm', import.meta.url));
const module = await WebAssembly.compile(bytes);

// Same script and same expected value as `scripted_run` in engine/game_tests.blood.
const golden = Number((await readFile(new URL('../engine/game_tests.blood', import.meta.url), 'utf8')).match(/GOLDEN: u32 = (\d+)/)[1]);

test('Should_ImportNothing_When_Built', () => {
  assert.deepEqual(WebAssembly.Module.imports(module), []);
});

test('Should_StayUnder50KB_When_Gzipped', () => {
  assert.ok(gzipSync(bytes, { level: 9 }).length < 50 * 1024);
});

test('Should_MatchTheNativeRun_When_SeedAndInputsAreTheSame', async () => {
  const wasm = (await WebAssembly.instantiate(module, {})).exports;
  const text = new TextEncoder().encode('20261231');
  const textPtr = wasm.blood_alloc(text.length, 16);
  new Uint8Array(wasm.memory.buffer, textPtr, text.length).set(text);
  const game = wasm.blood_alloc(wasm.sis_game_size(), 16);
  const frame = wasm.blood_alloc(wasm.sis_frame_len() * 4, 16);
  wasm.sis_new_daily(game, wasm.sis_seed(textPtr, text.length));

  const mix = (h, v) => Math.imul(h ^ v, 16777619);
  let hash = 2166136261 | 0;
  let noise = 1;
  for (let t = 0; t < 6000; t++) {
    if (t % 16 === 0) noise = (Math.imul(noise, 1664525) + 1013904223) | 0;
    hash = mix(hash, wasm.sis_step(game, (noise >>> 24) & 31));
    if (t % 32 === 0) {
      const length = wasm.sis_frame(game, frame, wasm.sis_frame_len());
      for (const v of new Int32Array(wasm.memory.buffer, frame, length)) hash = mix(hash, v);
    }
  }
  assert.equal(hash >>> 0, golden);
});
