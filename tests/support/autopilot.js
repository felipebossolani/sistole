// Injected before the page loads: replaces the player's input with a look-ahead pilot, so tests
// and screenshots can play the real page. The game itself has no hook for this.
(() => {
  const real = WebAssembly.instantiate;
  const [LEFT, RIGHT, BRAKE, FIRE] = [1, 2, 8, 16];
  const PLAYING = 1;
  const OPTIONS = [0, LEFT, RIGHT].flatMap((side) => [0, BRAKE].flatMap((speed) => [0, FIRE].flatMap(
    (fire) => (side ? [8, 28] : [0]).map((turn) => ({ side, speed, fire, turn })),
  )));

  WebAssembly.instantiate = async (source, imports) => {
    const { instance } = await real.call(WebAssembly, source, imports);
    const wasm = instance.exports;
    const size = wasm.sis_game_size();
    const frame = wasm.blood_alloc(wasm.sis_frame_len() * 4, 16) >>> 0;
    const copy = wasm.blood_alloc(size, 16) >>> 0;
    const read = (ptr) => {
      wasm.sis_frame(ptr, frame, wasm.sis_frame_len());
      return new Int32Array(wasm.memory.buffer, frame, 32);
    };
    let plan = 0;
    let tick = 0;

    const decide = (ptr) => {
      let best = -Infinity;
      for (const { side, speed, fire, turn } of OPTIONS) {
        new Uint8Array(wasm.memory.buffer).copyWithin(copy, ptr, ptr + size);
        let alive = 0;
        for (; alive < 80; alive++) {
          const events = wasm.sis_step(copy, (alive < turn ? side : 0) | speed | fire);
          if (events & 128) break;
        }
        const [, score, , oxygen] = read(copy);
        const value = alive * 1000 + oxygen * 3 + Math.min(score, 1e6) / 2 - (speed ? 40 : 0) - turn / 10;
        if (value > best) {
          best = value;
          plan = side | speed | fire;
        }
      }
    };

    const pilotStep = (ptr) => {
      tick++;
      const header = read(ptr);
      const state = header[0];
      window.pilotSees = { state, clotY: header[24], clot: header[26] };
      if (state !== PLAYING) return wasm.sis_step(ptr, document.querySelector('#app').dataset.view === 'game' && tick % 2 ? FIRE : 0);
      if (tick % 4 === 0) decide(ptr);
      return wasm.sis_step(ptr, plan);
    };
    // window.autopilot is how many ticks to play per tick: 1 for real time, more to fast-forward.
    const step = (ptr, input) => {
      if (!window.autopilot) return wasm.sis_step(ptr, input);
      let events = 0;
      for (let i = 0; i < window.autopilot; i++) events |= pilotStep(ptr);
      return events;
    };
    return { instance: { exports: { ...wasm, sis_step: step } } };
  };
})();
