// Draws one engine frame. Red belongs to the scenery only: oxygen is cyan, enemies are
// green or yellow, shots are white.
import { HEADER_LEN, SCREEN_H, SCREEN_W, State } from './engine.js';

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0xff << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16);
};

// One per region: lumen, drifting cells, two tissue layers, speckle, lining at rest and at the peak.
const PALETTES = [
  ['#0f0407', '#260a11', '#4a101c', '#3a0c17', '#5e1826', '#8f2438', '#d2405a'],
  ['#10050a', '#2a0c17', '#57182b', '#451223', '#6d2338', '#9c3450', '#de5f7c'],
  ['#0f0503', '#28100a', '#4d1a10', '#3c130c', '#622617', '#8f3a22', '#cf5c3a'],
  ['#0c040b', '#240a1e', '#421030', '#330c26', '#57183f', '#832556', '#c1447e'],
  ['#120204', '#320509', '#660a14', '#4e0710', '#7e1220', '#b01a2c', '#f03a4a'],
].map((colors) => colors.map(rgb));

const FIBRIN = rgb('#f2d98b');
const CLOT = rgb('#4a0f1a');
const CLOT_DARK = rgb('#2a0810');

const SPARKS = {
  1: ['#7be35a', '#2f9a3c'], 2: ['#ffe04d', '#c79a12'], 3: ['#d8f04a', '#8fae1a'],
  4: ['#4fe3f0', '#e6feff'], 5: ['#f2d98b', '#8f2438'], 6: ['#f4f7ff', '#a9b3c9'],
};
const BURST_CLOT = 5;

const noise = (x, y) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
};

export function createRenderer(canvas, sprites, motion) {
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(SCREEN_W, SCREEN_H);
  const pixels = new Uint32Array(image.data.buffer);

  function drawVessel(f, surge) {
    const [lumen, cell, layerA, layerB, speckle, rest, peak] = PALETTES[f.palette];
    // The lining swells outward, into the tissue: the drawn edge is always the real one.
    const lining = motion.reduced ? 3 : 2 + Math.round(surge * 4);
    const glow = motion.reduced ? 0 : surge;
    const bottom = f.worldBottom;
    for (let line = 0; line < SCREEN_H; line++) {
      const at = HEADER_LEN + line * 4;
      const left = f.data[at];
      const right = f.data[at + 1];
      const islandLeft = f.data[at + 2];
      const islandRight = f.data[at + 3];
      const world = bottom + SCREEN_H - 1 - line;
      const row = line * SCREEN_W;
      for (let x = 0; x < SCREEN_W; x++) {
        let depth = -1;
        if (x < left) depth = left - 1 - x;
        else if (x >= right) depth = x - right;
        else if (x >= islandLeft && x < islandRight) depth = Math.min(x - islandLeft, islandRight - 1 - x);
        let color;
        if (depth < 0) {
          color = noise(x >> 1, world >> 2) % 97 === 0 ? cell : lumen;
        } else if (depth < lining) {
          color = depth < 1 || depth < glow * 3 ? peak : rest;
        } else if (noise(x >> 1, world >> 1) % 23 === 0) {
          color = speckle;
        } else {
          color = ((depth - lining) >> 2) % 2 === 0 ? layerA : layerB;
        }
        pixels[row + x] = color;
      }
    }
  }

  // Strands of fibrin snap as the clot loses health.
  function drawClot(f) {
    if (f.clot <= 0) return;
    for (let dy = 0; dy < f.clotHeight; dy++) {
      const line = f.clotY - dy;
      if (line < 0 || line >= SCREEN_H) continue;
      const left = f.data[HEADER_LEN + line * 4];
      const right = f.data[HEADER_LEN + line * 4 + 1];
      for (let x = left; x < right; x++) {
        const strand = (x + dy) % 8 === 0 || (x - dy + 160) % 8 === 0;
        const whole = noise(x >> 3, dy >> 2) % f.clotMax < f.clot;
        const edge = dy === 0 || dy === f.clotHeight - 1;
        const color = edge || (strand && whole) ? FIBRIN : noise(x >> 1, dy >> 1) % 5 < 2 ? CLOT_DARK : CLOT;
        pixels[line * SCREEN_W + x] = color;
      }
    }
  }

  function stamp(sprite, centerX, bottomY) {
    ctx.drawImage(sprite, Math.floor(centerX - sprite.width / 2), bottomY - sprite.height + 1);
  }

  function drawBodies(f, tick) {
    let at = HEADER_LEN + SCREEN_H * 4;
    for (let i = 0; i < f.bodyCount; i++, at += 4) {
      const [kind, x, y, vx] = f.data.subarray(at, at + 4);
      if (kind === 1) {
        ctx.fillStyle = '#7be35a';
        const sway = motion.reduced ? 0 : (tick >> 3) & 1;
        for (let k = -6; k <= 5; k += 3) {
          ctx.fillRect(x + k + sway, y - 8, 1, 1);
          ctx.fillRect(x + k + 1 - sway, y + 1, 1, 1);
        }
        stamp(sprites.bacterium, x, y);
      } else if (kind === 2) {
        stamp(sprites.virus, x, y);
      } else if (kind === 3) {
        const wave = (tick >> 3) & 1 ? 'parasiteWave' : 'parasite';
        stamp(sprites[vx < 0 ? `${wave}Left` : wave], x, y);
      } else {
        stamp(sprites.redCell, x, y);
      }
    }
    return at;
  }

  function drawShots(f, start) {
    let at = start;
    for (let i = 0; i < f.shotCount; i++, at += 3) {
      const [x, y, strong] = f.data.subarray(at, at + 3);
      ctx.fillStyle = '#ffffff';
      if (strong) {
        ctx.fillRect(x - 1, y - 6, 3, 7);
        ctx.fillRect(x - 2, y - 3, 5, 2);
      } else {
        ctx.fillRect(x, y - 4, 1, 5);
      }
    }
    return at;
  }

  function drawBursts(f, start) {
    let at = start;
    for (let i = 0; i < f.burstCount; i++, at += 4) {
      const [kind, x, y, age] = f.data.subarray(at, at + 4);
      const wide = kind === BURST_CLOT;
      const count = (wide ? 90 : 22) >> (motion.reduced ? 1 : 0);
      const life = 1 - age / 256;
      for (let p = 0; p < count; p++) {
        const seed = noise(p, kind * 31 + 7);
        const angle = (seed % 628) / 100;
        const speed = 0.25 + ((seed >>> 10) % 100) / 110;
        const reach = speed * age * 0.19 * (1 - age / 614);
        const fromX = wide ? ((seed >>> 5) % 56) - 28 : 0;
        const size = life > 0.5 && p % 3 === 0 ? 2 : 1;
        if (((seed >>> 18) % 100) / 100 > life * 1.4) continue;
        ctx.fillStyle = SPARKS[kind][p % 2];
        ctx.fillRect(Math.round(x + fromX + Math.cos(angle) * reach), Math.round(y + Math.sin(angle) * reach), size, size);
      }
    }
  }

  // Brackets close on the ship as the beat approaches and lock while a strong shot is available.
  function drawBrackets(f) {
    const x = f.shipX;
    const top = f.shipY - 12;
    const wait = f.beatWait / 256;
    const open = f.beatWait === 0;
    const gap = 9 + Math.round(wait * 9);
    ctx.fillStyle = open ? '#ffffff' : '#a9b3c9';
    for (const side of [-1, 1]) {
      const edge = x + side * gap;
      ctx.fillRect(edge, top, 1, 14);
      const inner = side < 0 ? edge : edge - (open ? 2 : 1);
      ctx.fillRect(inner, top, open ? 3 : 2, 1);
      ctx.fillRect(inner, top + 13, open ? 3 : 2, 1);
    }
  }

  function drawShip(f, tick) {
    const { shipX: x, shipY: y } = f;
    ctx.fillStyle = '#f4f7ff';
    const flame = 1 + (f.speed >> 7) + ((tick >> 2) & 1);
    ctx.fillRect(x - 1, y + 1, 1, flame);
    ctx.fillRect(x + 1, y + 1, 1, flame);
    ctx.drawImage(sprites.ship, x - 5, y - 10);
  }

  return function render(f, tick, withShip) {
    const surge = f.surge / 256;
    drawVessel(f, surge);
    drawClot(f);
    ctx.putImageData(image, 0, 0);
    const shots = drawBodies(f, tick);
    const bursts = drawShots(f, shots);
    if (withShip && f.state !== State.DYING && f.state !== State.OVER) {
      drawBrackets(f);
      drawShip(f, tick);
    }
    drawBursts(f, bursts);
    canvas.style.transform = motion.reduced ? '' : `scale(${1 + surge * 0.012})`;
  };
}
