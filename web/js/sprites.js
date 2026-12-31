// Original pixel art. Each character is one pixel; '.' is transparent.

const INK = {
  W: '#f4f7ff', g: '#a9b3c9', k: '#2b3147',
  G: '#7be35a', d: '#2f9a3c', n: '#0f3d1c',
  Y: '#ffe04d', y: '#c79a12', b: '#4a3500',
  L: '#d8f04a', l: '#8fae1a',
  C: '#4fe3f0', c: '#1593a6', o: '#0a4a58', w: '#e6feff',
  F: '#f2d98b', m: '#4a0f1a', r: '#2a0810',
};

const ART = {
  ship: [
    '.....W.....',
    '....WWW....',
    '....WkW....',
    '...WWkWW...',
    '...WgkgW...',
    '..WWgggWW..',
    '.WWWgWgWWW.',
    'WWgWgWgWgWW',
    'Wgg.gWg.ggW',
    'Wg..ggg..gW',
    'g...k.k...g',
  ],
  bacterium: [
    '...dddddddddd...',
    '.ddGGGGGGGGGGdd.',
    'ddGnGGGGGnGGGGdd',
    'dGGGGnGGGGGGnGGd',
    'dGGGGGGGnGGGGGGd',
    'ddGGnGGGGGGnGGdd',
    '.ddGGGGGGGGGGdd.',
    '...dddddddddd...',
  ],
  virus: [
    'Y...YY...Y',
    '.Y.yyyy.Y.',
    '..yYYYYy..',
    '.yYYbbYYy.',
    'YyYbYYbYyY',
    'YyYbYYbYyY',
    '.yYYbbYYy.',
    '..yYYYYy..',
    '.Y.yyyy.Y.',
    'Y...YY...Y',
  ],
  parasite: [
    '...lll....ll..',
    '.llLLLll.lLLl.',
    'lLLlllLLlLLbLl',
    'lLl...lLLLlLLl',
    'll.....lll.ll.',
    '..............',
  ],
};

function drawRedCell() {
  const rows = [];
  for (let y = 0; y < 26; y++) {
    let row = '';
    for (let x = 0; x < 14; x++) {
      const dx = (x - 6.5) / 7;
      const dy = (y - 12.5) / 13;
      const r = dx * dx + dy * dy;
      row += r > 1.02 ? '.' : r > 0.72 ? 'C' : r > 0.3 ? 'c' : 'o';
    }
    rows.push(row);
  }
  // "O2" in the dip, so it reads as oxygen without relying on color.
  const label = ['www.....', 'w.w.ww..', 'w.w...w.', 'w.w..w..', 'www.www.'];
  return rows.map((row, y) => {
    const line = label[y - 10];
    if (!line) return row;
    return [...row].map((c, x) => (line[x - 4] === 'w' ? 'w' : c)).join('');
  });
}

function drawBrackets() {
  const rows = Array.from({ length: 13 }, () => Array(19).fill('.'));
  ART.ship.forEach((line, y) => [...line].forEach((c, x) => { rows[y + 1][x + 4] = c; }));
  for (let y = 0; y < 13; y++) {
    rows[y][0] = rows[y][18] = 'W';
    if (y === 0 || y === 12) rows[y][1] = rows[y][2] = rows[y][16] = rows[y][17] = 'W';
  }
  return rows.map((r) => r.join(''));
}

function drawClot() {
  return Array.from({ length: 16 }, (_, y) => Array.from({ length: 24 }, (_, x) => {
    if (y === 0 || y === 15) return 'F';
    return (x + y) % 8 === 0 || (x - y + 32) % 8 === 0 ? 'F' : (x * 3 + y * 5) % 7 < 2 ? 'r' : 'm';
  }).join(''));
}

ART.redCell = drawRedCell();
ART.brackets = drawBrackets();
ART.clot = drawClot();

function paint(rows, flip = false) {
  const canvas = document.createElement('canvas');
  canvas.width = rows[0].length;
  canvas.height = rows.length;
  const ctx = canvas.getContext('2d');
  rows.forEach((line, y) => [...line].forEach((c, x) => {
    if (c === '.') return;
    ctx.fillStyle = INK[c];
    ctx.fillRect(flip ? line.length - 1 - x : x, y, 1, 1);
  }));
  return canvas;
}

export function buildSprites() {
  const sprites = {};
  for (const [name, rows] of Object.entries(ART)) sprites[name] = paint(rows);
  sprites.parasiteLeft = paint(ART.parasite, true);
  sprites.parasiteWave = paint([...ART.parasite].reverse());
  sprites.parasiteWaveLeft = paint([...ART.parasite].reverse(), true);
  return sprites;
}

// Fills every <canvas data-sprite> with its sprite, scaled up in whole pixels.
export function paintIcons(sprites, root = document) {
  for (const canvas of root.querySelectorAll('canvas[data-sprite]')) {
    const sprite = sprites[canvas.dataset.sprite];
    canvas.width = sprite.width;
    canvas.height = sprite.height;
    if (canvas.closest('.howto')) canvas.style.width = `${sprite.width * 2}px`;
    canvas.getContext('2d').drawImage(sprite, 0, 0);
  }
}

const LETTERS = {
  S: ['.######', '##.....', '##.....', '.#####.', '.....##', '.....##', '######.'],
  I: ['####', '.##.', '.##.', '.##.', '.##.', '.##.', '####'],
  T: ['######', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..'],
  O: ['.#####.', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
  L: ['##....', '##....', '##....', '##....', '##....', '##....', '######'],
  E: ['######', '##....', '##....', '#####.', '##....', '##....', '######'],
};

// The wordmark, with a heartbeat trace running under it.
export function paintLogo(canvas) {
  const word = [...'SISTOLE'];
  const width = word.reduce((sum, c) => sum + LETTERS[c][0].length + 2, -2);
  canvas.width = width + 2;
  canvas.height = 22;
  const ctx = canvas.getContext('2d');
  let x = 1;
  word.forEach((c, i) => {
    LETTERS[c].forEach((line, y) => [...line].forEach((bit, dx) => {
      if (bit !== '#') return;
      ctx.fillStyle = '#7d1c2e';
      ctx.fillRect(x + dx, y + 5, 1, 1);
      ctx.fillStyle = '#f3ead9';
      ctx.fillRect(x + dx, y + 4, 1, 1);
    }));
    if (i === 1) {
      ctx.fillStyle = '#f3ead9';
      ctx.fillRect(x + 2, 0, 2, 1);
      ctx.fillRect(x + 1, 1, 2, 1);
    }
    x += LETTERS[c][0].length + 2;
  });
  const trace = [0, 0, 0, -1, -2, -1, 0, 0, 1, -4, -5, 3, 4, 1, 0, 0, -1, -1, 0];
  const start = Math.floor(width / 2) - 9;
  ctx.fillStyle = '#c2334a';
  let last = 0;
  for (let i = 0; i <= width; i++) {
    const h = trace[i - start] ?? 0;
    const top = Math.min(h, last);
    ctx.fillRect(i, 17 + Math.max(top, -3), 1, Math.min(Math.abs(h - last), 6) + 1);
    last = h;
  }
}
