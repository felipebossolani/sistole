// Keyboard and touch, merged into the engine's input bits.
import { Input } from './engine.js';

const KEYS = {
  ArrowLeft: Input.LEFT, KeyA: Input.LEFT,
  ArrowRight: Input.RIGHT, KeyD: Input.RIGHT,
  ArrowUp: Input.FAST, KeyW: Input.FAST,
  ArrowDown: Input.BRAKE, KeyS: Input.BRAKE,
  Space: Input.FIRE,
};

export function createInput(pad, { isActive, onGesture }) {
  const keys = new Set();
  const touches = new Map();
  let tapped = 0;

  addEventListener('keydown', (e) => {
    const bit = KEYS[e.code];
    if (!bit || !isActive() || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    onGesture();
    if (!e.repeat) tapped |= bit;
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));

  const paint = () => {
    const held = new Set(touches.values());
    for (const button of pad.querySelectorAll('button')) button.classList.toggle('down', held.has(button));
  };
  // Fingers may slide from one button to the next without lifting.
  const track = (e) => {
    e.preventDefault();
    const button = document.elementFromPoint(e.clientX, e.clientY)?.closest('#pad button');
    if (button && touches.get(e.pointerId) !== button) tapped |= Number(button.dataset.input);
    if (button) touches.set(e.pointerId, button);
    else touches.delete(e.pointerId);
    paint();
  };
  const release = (e) => {
    touches.delete(e.pointerId);
    paint();
  };
  pad.addEventListener('pointerdown', (e) => {
    onGesture();
    pad.setPointerCapture(e.pointerId);
    track(e);
  });
  pad.addEventListener('pointermove', (e) => { if (pad.hasPointerCapture(e.pointerId)) track(e); });
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    // A tap shorter than one tick still counts once.
    read() {
      let bits = tapped;
      tapped = 0;
      for (const code of keys) bits |= KEYS[code];
      for (const button of touches.values()) bits |= Number(button.dataset.input);
      return bits;
    },
    clear() {
      keys.clear();
      touches.clear();
      tapped = 0;
      paint();
    },
  };
}
