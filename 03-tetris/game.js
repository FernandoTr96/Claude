'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const skinSelect = document.getElementById('skin-select');
const titleLetters = document.querySelectorAll('.title span');

// ---- Skins ----
// Cada skin define su paleta (índices 1–7 = I, O, T, S, Z, J, L), los colores
// del tablero, la opacidad de la pieza fantasma, los colores del título y su
// propia función de dibujo de bloque. drawBlock() delega en skin.drawBlock().

const SKIN_STORAGE_KEY = 'tetris-skin';
const DEFAULT_SKIN = 'retro';

// Aclara (amt > 0) u oscurece (amt < 0) un color hex '#rrggbb'.
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const mix = v => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

function withAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

// Rectángulo con esquinas redondeadas trazado a mano con arcTo.
function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// Textura 10×10 del skin pixel art: L = luz, D = sombra, H = brillo,
// d = tramado oscuro, B = color base.
const PIXEL_PATTERN = [
  'LLLLLLLLLD',
  'LHHBBBBBBD',
  'LHBBBBBBBD',
  'LBBBBBBBBD',
  'LBBBBBBBdD',
  'LBBBBBBdBD',
  'LBBBBBdBdD',
  'LBBBBdBdBD',
  'LBBBdBdBdD',
  'DDDDDDDDDD',
];

const SKINS = {
  retro: {
    name: 'Retro',
    colors: [null, '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#7986cb', '#ffb74d'],
    board: '#1a1a25',
    grid: '#22222e',
    ghostAlpha: 0.2,
    title: ['#e57373', '#ffb86c', '#f1fa8c', '#50fa7b', '#7aa2f7', '#bd93f9'],
    drawBlock(c, x, y, s, color) {
      c.fillStyle = color;
      c.fillRect(x + 1, y + 1, s - 2, s - 2);
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.fillRect(x + 1, y + 1, s - 2, 4);
    },
  },

  neon: {
    name: 'Neon',
    colors: [null, '#00f0ff', '#fff200', '#ff2bd6', '#39ff14', '#ff073a', '#4d6dff', '#ff9f00'],
    board: '#000000',
    grid: '#0d0d18',
    ghostAlpha: 0.45,
    title: ['#ff073a', '#ff9f00', '#fff200', '#39ff14', '#00f0ff', '#ff2bd6'],
    drawBlock(c, x, y, s, color, ghost) {
      const p = 3;
      c.lineWidth = 2;
      c.strokeStyle = color;
      if (ghost) {
        c.strokeRect(x + p, y + p, s - p * 2, s - p * 2);
        return;
      }
      c.shadowColor = color;
      c.shadowBlur = 14;
      c.fillStyle = withAlpha(color, 0.28);
      c.fillRect(x + p, y + p, s - p * 2, s - p * 2);
      c.strokeRect(x + p, y + p, s - p * 2, s - p * 2);
      c.shadowBlur = 6;
      c.fillStyle = withAlpha(color, 0.9);
      c.fillRect(x + s / 2 - 3, y + s / 2 - 3, 6, 6);
    },
  },

  pastel: {
    name: 'Pastel',
    colors: [null, '#a8e6ef', '#fff1a8', '#d7b8f3', '#b8e6c1', '#f7b2bd', '#b5c7f2', '#ffd1a8'],
    board: '#fffaf5',
    grid: '#f3e9e1',
    ghostAlpha: 0.4,
    title: ['#f4a3b0', '#ffc999', '#f5df7a', '#9fd9ab', '#9fb6ef', '#c9a4ee'],
    drawBlock(c, x, y, s, color) {
      const r = s * 0.28;
      roundRectPath(c, x + 2, y + 2, s - 4, s - 4, r);
      c.fillStyle = color;
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = shade(color, -0.18);
      c.stroke();
      // brillo suave en la parte superior
      roundRectPath(c, x + 6, y + 5, s - 12, s * 0.22, s * 0.11);
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.fill();
    },
  },

  pixel: {
    name: 'Pixel art',
    colors: [null, '#3cbcfc', '#f8d838', '#b846e8', '#58d854', '#f83800', '#3860f8', '#fc8c3c'],
    board: '#10141c',
    grid: '#1a2130',
    ghostAlpha: 0.3,
    title: ['#f83800', '#fc8c3c', '#f8d838', '#58d854', '#3cbcfc', '#b846e8'],
    drawBlock(c, x, y, s, color) {
      const u = s / PIXEL_PATTERN.length;
      const tones = {
        L: shade(color, 0.45),
        D: shade(color, -0.45),
        H: '#ffffff',
        d: shade(color, -0.22),
      };
      c.fillStyle = color;
      c.fillRect(x, y, s, s);
      for (let r = 0; r < PIXEL_PATTERN.length; r++) {
        const row = PIXEL_PATTERN[r];
        for (let col = 0; col < row.length; col++) {
          const t = tones[row[col]];
          if (!t) continue;
          c.fillStyle = t;
          c.fillRect(x + col * u, y + r * u, u, u);
        }
      }
    },
  },
};

let skin = SKINS[DEFAULT_SKIN];

function loadSkinId() {
  try {
    const id = localStorage.getItem(SKIN_STORAGE_KEY);
    return id in SKINS ? id : DEFAULT_SKIN;
  } catch {
    return DEFAULT_SKIN; // localStorage puede no estar disponible (p. ej. file:// en algunos navegadores)
  }
}

function applySkin(id) {
  if (!(id in SKINS)) id = DEFAULT_SKIN;
  skin = SKINS[id];
  document.documentElement.dataset.skin = id;
  titleLetters.forEach((el, i) => el.style.setProperty('--c', skin.title[i % skin.title.length]));
  skinSelect.value = id;
  try { localStorage.setItem(SKIN_STORAGE_KEY, id); } catch { /* sin persistencia */ }
  // Redibuja al instante, también si el juego está en pausa o terminado.
  if (current) { draw(); drawNext(); }
}

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, ghost = false) {
  if (!colorIndex) return;
  context.save();
  context.globalAlpha = ghost ? skin.ghostAlpha : 1;
  skin.drawBlock(context, x * size, y * size, size, skin.colors[colorIndex], ghost);
  context.restore();
}

function drawGrid() {
  ctx.strokeStyle = skin.grid;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.fillStyle = skin.board;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, true);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.fillStyle = skin.board;
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.target === skinSelect) return; // las flechas cambian la opción del selector, no la pieza
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

for (const [id, s] of Object.entries(SKINS)) skinSelect.add(new Option(s.name, id));

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value);
  skinSelect.blur(); // devuelve el teclado al juego
});

applySkin(loadSkinId());
init();
