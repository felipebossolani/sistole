// Thin wrapper over the WASM engine. All rules live there; this file only moves numbers.

export const State = { READY: 0, PLAYING: 1, DYING: 2, OVER: 3, WON: 4 };

export const Event = {
  SHOT: 1, STRONG_SHOT: 2, CLOT_HIT: 4, CLOT_BROKEN: 8, ENEMY: 16, RED_CELL: 32,
  REFILL: 64, DEATH: 128, EXTRA_LIFE: 256, BEAT: 512, TANK_FULL: 1024,
};

export const Input = { LEFT: 1, RIGHT: 2, FAST: 4, BRAKE: 8, FIRE: 16 };

// Same order as the header in engine/frame.blood.
const HEADER = [
  'state', 'score', 'lives', 'oxygen',
  'oxygenMax', 'oxygenAlarm', 'pulse', 'beat',
  'beatWait', 'surge', 'bpm', 'index',
  'section', 'sections', 'clots', 'cause',
  'shipX', 'shipY', 'shipVx', 'speed',
  'palette', 'stageName', 'mode', 'difficulty',
  'clotY', 'clotHeight', 'clot', 'clotMax',
  'worldBottom', 'bodyCount', 'shotCount', 'burstCount',
];
export const HEADER_LEN = 32;
export const SCREEN_W = 160;
export const SCREEN_H = 224;

export async function loadEngine(source) {
  const { instance } = await WebAssembly.instantiate(source, {});
  const wasm = instance.exports;
  wasm.__wasm_call_ctors?.();

  const frameLen = wasm.sis_frame_len();
  const framePtr = wasm.blood_alloc(frameLen * 4, 16) >>> 0;

  const seedOf = (text) => {
    const bytes = new TextEncoder().encode(text);
    const ptr = wasm.blood_alloc(bytes.length, 16) >>> 0;
    new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
    const seed = wasm.sis_seed(ptr, bytes.length) >>> 0;
    wasm.blood_free(ptr, bytes.length);
    return seed;
  };

  const newGame = (start) => {
    const ptr = wasm.blood_alloc(wasm.sis_game_size(), 16) >>> 0;
    start(ptr);
    return {
      step: (input) => wasm.sis_step(ptr, input) >>> 0,
      frame() {
        const length = wasm.sis_frame(ptr, framePtr, frameLen);
        const data = new Int32Array(wasm.memory.buffer, framePtr, length);
        const frame = { data };
        HEADER.forEach((name, i) => { frame[name] = data[i]; });
        return frame;
      },
      free: () => wasm.blood_free(ptr, wasm.sis_game_size()),
    };
  };

  const points = { bacterium: 1, virus: 2, parasite: 3, redCell: 4 };
  for (const [name, kind] of Object.entries(points)) points[name] = wasm.sis_points(kind);
  points.clot = wasm.sis_points_clot();

  return {
    points,
    pointsPerLife: wasm.sis_points_per_life(),
    daily: (seedText) => newGame((ptr) => wasm.sis_new_daily(ptr, seedOf(seedText))),
    campaign: (stage) => newGame((ptr) => wasm.sis_new_campaign(ptr, stage)),
    stages: Array.from({ length: wasm.sis_stage_count() }, (_, i) => ({
      palette: wasm.sis_stage_palette(i),
      bpm: wasm.sis_stage_bpm(i),
    })),
  };
}
