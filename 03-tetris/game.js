'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#7986cb', // J - indigo
  '#ffb74d', // L - orange
];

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

// A partir del nivel 11 la caída ya va al mínimo (100 ms), así que no tiene sentido empezar más arriba.
const MIN_START_LEVEL = 1;
const MAX_START_LEVEL = 10;
const START_LEVEL_KEY = 'tetris.startLevel';

// Teclas que mueven la pieza: se bloquean con el menú abierto y tras cerrarlo hasta soltarlas.
const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'KeyX', 'Space']);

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
const pauseMenu = document.getElementById('pause-menu');
const pauseMain = document.getElementById('pause-main');
const pauseControls = document.getElementById('pause-controls');
const levelPicker = document.getElementById('level-picker');
const startLevelEl = document.getElementById('start-level');
const levelDownBtn = pauseMenu.querySelector('[data-action="level-down"]');
const levelUpBtn = pauseMenu.querySelector('[data-action="level-up"]');

let gameStartLevel;              // nivel con el que empezó la partida en curso
let startLevel = loadStartLevel(); // nivel elegido en el menú para la próxima partida

const heldKeys = new Set();      // teclas pulsadas ahora mismo
let suppressedKeys = new Set();  // teclas ignoradas hasta que se suelten

function clampLevel(n) {
  return Math.min(MAX_START_LEVEL, Math.max(MIN_START_LEVEL, n));
}

function loadStartLevel() {
  try {
    const n = parseInt(localStorage.getItem(START_LEVEL_KEY), 10);
    return Number.isNaN(n) ? MIN_START_LEVEL : clampLevel(n);
  } catch {
    return MIN_START_LEVEL;
  }
}

function speedFor(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}

const comboEl = document.getElementById('combo');
const recordForm = document.getElementById('record-form');
const recordMsg = document.getElementById('record-msg');
const playerNameInput = document.getElementById('player-name');
const recordsSection = document.getElementById('records');
const recordsBody = document.getElementById('records-body');
const bestComboEl = document.getElementById('best-combo');
const maxLinesEl = document.getElementById('max-lines');
const bestComboStat = document.getElementById('best-combo-stat');
const maxLinesStat = document.getElementById('max-lines-stat');
const resetRecordsBtn = document.getElementById('reset-records-btn');

const RECORDS_KEY = 'tetris-records';
const MAX_RECORDS = 5;
const DEFAULT_NAME = 'Anónimo';

let board, current, next, score, lines, level, combo, maxCombo, paused, gameOver, lastTime, dropAccum, dropInterval, animId;

// Partida recién terminada que entra en el top: { entry, rank, saved }
let pending = null;
// Qué estadísticas globales batió la última partida
let newBests = { combo: false, lines: false };

// ---- Récords (localStorage) ----

function loadRecords() {
  try {
    const data = JSON.parse(localStorage.getItem(RECORDS_KEY));
    if (data && Array.isArray(data.top)) {
      return {
        top: data.top.slice(0, MAX_RECORDS),
        bestCombo: data.bestCombo || 0,
        maxLines: data.maxLines || 0,
      };
    }
  } catch { /* datos corruptos o storage no disponible */ }
  return { top: [], bestCombo: 0, maxLines: 0 };
}

function saveRecords() {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch { /* storage lleno o bloqueado: los récords duran solo esta sesión */ }
}

let records = loadRecords();

// Posición (0-based) que ocuparía la puntuación en el top, o -1 si no entra.
// A igual puntuación, el récord más antiguo queda por encima.
function rankFor(points) {
  if (points <= 0) return -1;
  const i = records.top.findIndex(r => points > r.score);
  if (i !== -1) return i;
  return records.top.length < MAX_RECORDS ? records.top.length : -1;
}

function commitPending() {
  if (!pending || pending.saved) return;
  pending.entry.name = playerNameInput.value.trim() || DEFAULT_NAME;
  records.top.splice(pending.rank, 0, pending.entry);
  records.top.length = Math.min(records.top.length, MAX_RECORDS);
  pending.saved = true;
  saveRecords();
}

function renderRecords() {
  const rows = records.top.slice();
  if (pending && !pending.saved) {
    rows.splice(pending.rank, 0, { ...pending.entry, name: '???' });
    rows.length = Math.min(rows.length, MAX_RECORDS);
  }

  recordsBody.replaceChildren();
  for (let i = 0; i < MAX_RECORDS; i++) {
    const r = rows[i];
    const tr = document.createElement('tr');
    const cells = r
      ? [i + 1, r.name, r.score.toLocaleString(), r.lines, r.combo]
      : [i + 1, '—', '—', '—', '—'];
    for (const value of cells) {
      const td = document.createElement('td');
      td.textContent = value;
      tr.appendChild(td);
    }
    if (!r) tr.classList.add('empty');
    if (r && pending && i === pending.rank) {
      tr.classList.add('highlight');
      if (!pending.saved) tr.classList.add('pending');
    }
    recordsBody.appendChild(tr);
  }

  bestComboEl.textContent = records.bestCombo;
  maxLinesEl.textContent = records.maxLines;
  bestComboStat.classList.toggle('new-best', newBests.combo);
  maxLinesStat.classList.toggle('new-best', newBests.lines);
}

function resetRecords() {
  if (!confirm('¿Borrar todos los récords? Esta acción no se puede deshacer.')) return;
  records = { top: [], bestCombo: 0, maxLines: 0 };
  saveRecords();
  newBests = { combo: false, lines: false };
  if (pending) {
    // Si la partida aún no se guardó, sigue pudiendo entrar en la tabla vacía
    pending = pending.saved ? null : { ...pending, rank: rankFor(pending.entry.score) };
    if (pending && pending.rank === -1) pending = null;
  }
  updateRecordForm();
  renderRecords();
}

function updateRecordForm() {
  const show = pending && !pending.saved;
  recordForm.classList.toggle('hidden', !show);
  if (show) recordMsg.textContent = `¡NUEVO RÉCORD! PUESTO #${pending.rank + 1}`;
}

// ---- Overlay ----

function showOverlay(mode) {
  overlayTitle.classList.toggle('title-start', mode === 'start');

  if (mode === 'start') {
    overlayTitle.textContent = 'NUEVA PARTIDA';
    overlayScore.textContent = '';
    restartBtn.textContent = 'Jugar';
  } else {
    overlayTitle.textContent = 'GAME OVER';
    overlayScore.textContent =
      `Puntuación: ${score.toLocaleString()} · Líneas: ${lines} · Combo máx.: ${maxCombo}`;
    restartBtn.textContent = 'Reiniciar';
  }

  updateRecordForm();
  renderRecords();
  overlay.classList.remove('hidden');

  if (pending && !pending.saved) playerNameInput.focus();
  else restartBtn.focus();
}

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
  // Combo: piezas consecutivas que eliminan al menos una línea
  combo = cleared ? combo + 1 : 0;
  maxCombo = Math.max(maxCombo, combo);
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.max(gameStartLevel, Math.floor(lines / 10) + 1);
    dropInterval = speedFor(level);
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
  comboEl.textContent = combo;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = '#22222e';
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
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  if (!current) return;

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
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
  updateHUD();

  newBests = {
    combo: maxCombo > records.bestCombo,
    lines: lines > records.maxLines,
  };
  records.bestCombo = Math.max(records.bestCombo, maxCombo);
  records.maxLines = Math.max(records.maxLines, lines);
  saveRecords();

  const rank = rankFor(score);
  pending = rank === -1
    ? null
    : { entry: { name: '', score, lines, combo: maxCombo, level }, rank, saved: false };

  showOverlay('over');
}

// ---- Menú de pausa ----

function openPauseMenu() {
  if (gameOver || paused) return;
  paused = true;
  cancelAnimationFrame(animId);
  renderStartLevel();
  pauseMenu.classList.remove('hidden'); // antes de enfocar: un elemento oculto no recibe el foco
  showPauseView(pauseMain);
}

function closePauseMenu() {
  pauseMenu.classList.add('hidden');
  releaseFocus();
  // Lo que siga pulsado al cerrar no debe mover la pieza al volver.
  suppressedKeys = new Set(heldKeys);
}

function resumeGame() {
  if (!paused) return;
  closePauseMenu();
  paused = false;
  lastTime = performance.now();
  animId = requestAnimationFrame(loop);
}

function restartFromMenu() {
  closePauseMenu();
  init();
}

function showPauseView(view) {
  pauseMain.classList.toggle('hidden', view !== pauseMain);
  pauseControls.classList.toggle('hidden', view !== pauseControls);
  menuButtons()[0].focus();
}

function setStartLevel(n) {
  startLevel = clampLevel(n);
  try { localStorage.setItem(START_LEVEL_KEY, String(startLevel)); } catch { /* sin almacenamiento */ }
  renderStartLevel();
}

function renderStartLevel() {
  startLevelEl.textContent = startLevel;
  const wasFocused = document.activeElement;
  levelDownBtn.disabled = startLevel <= MIN_START_LEVEL;
  levelUpBtn.disabled = startLevel >= MAX_START_LEVEL;
  // Un botón deshabilitado pierde el foco: pásalo al otro para seguir navegando con teclado.
  if (wasFocused === levelDownBtn && levelDownBtn.disabled) levelUpBtn.focus();
  if (wasFocused === levelUpBtn && levelUpBtn.disabled) levelDownBtn.focus();
}

// Botones navegables de la vista visible del menú, en orden.
function menuButtons() {
  const view = pauseControls.classList.contains('hidden') ? pauseMain : pauseControls;
  return [...view.querySelectorAll('button:not(:disabled)')];
}

function moveMenuFocus(step) {
  const buttons = menuButtons();
  const i = buttons.indexOf(document.activeElement);
  const nextIndex = i === -1 ? 0 : (i + step + buttons.length) % buttons.length;
  buttons[nextIndex].focus();
}

function releaseFocus() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function handleMenuKey(e) {
  const inControls = !pauseControls.classList.contains('hidden');
  switch (e.code) {
    case 'Escape':
    case 'KeyP':
      e.preventDefault();
      if (e.repeat) return;
      if (inControls && e.code === 'Escape') showPauseView(pauseMain);
      else resumeGame();
      return;
    case 'ArrowUp':
      e.preventDefault();
      moveMenuFocus(-1);
      return;
    case 'ArrowDown':
      e.preventDefault();
      moveMenuFocus(1);
      return;
    case 'Tab':
      // Mantiene el foco dentro del menú.
      e.preventDefault();
      moveMenuFocus(e.shiftKey ? -1 : 1);
      return;
    case 'ArrowLeft':
    case 'ArrowRight':
      e.preventDefault();
      if (levelPicker.contains(document.activeElement)) {
        setStartLevel(startLevel + (e.code === 'ArrowRight' ? 1 : -1));
      }
      return;
  }
  // Enter / Space activan el botón con foco de forma nativa; el resto no llega al juego.
}

pauseMenu.addEventListener('click', e => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  switch (btn.dataset.action) {
    case 'resume':     resumeGame(); break;
    case 'restart':    restartFromMenu(); break;
    case 'controls':   showPauseView(pauseControls); break;
    case 'back':       showPauseView(pauseMain); break;
    case 'level-down': setStartLevel(startLevel - 1); break;
    case 'level-up':   setStartLevel(startLevel + 1); break;
  }
});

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
  if (gameOver) return;
  animId = requestAnimationFrame(loop);
}

function init() {
  commitPending();
  pending = null;
  newBests = { combo: false, lines: false };
  playerNameInput.value = '';

  board = createBoard();
  score = 0;
  lines = 0;
  gameStartLevel = startLevel;
  level = gameStartLevel;
  combo = 0;
  maxCombo = 0;
  paused = false;
  gameOver = false;
  dropInterval = speedFor(level);
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  pauseMenu.classList.add('hidden');
  // Evita que un Space posterior vuelva a pulsar el botón con el que se reinició.
  releaseFocus();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  heldKeys.add(e.code);
  if (e.target instanceof HTMLInputElement) return; // escribiendo el nombre

  if (paused) { handleMenuKey(e); return; }

  if (e.code === 'KeyP' || e.code === 'Escape') {
    e.preventDefault();
    if (!e.repeat) openPauseMenu();
    return;
  }
  if (gameOver) return;
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  if (suppressedKeys.has(e.code)) return;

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
      hardDrop();
      break;
  }
  updateHUD();
});

document.addEventListener('keyup', e => {
  heldKeys.delete(e.code);
  suppressedKeys.delete(e.code);
});

// Si la ventana pierde el foco no llegan los keyup: olvida las teclas pulsadas.
window.addEventListener('blur', () => {
  heldKeys.clear();
  suppressedKeys.clear();
});

restartBtn.addEventListener('click', () => {
  suppressedKeys = new Set(heldKeys);
  init();
});
resetRecordsBtn.addEventListener('click', resetRecords);

recordForm.addEventListener('submit', e => {
  e.preventDefault();
  commitPending();
  updateRecordForm();
  renderRecords();
  restartBtn.focus();
});

// Pantalla de inicio: tablero vacío y overlay con los récords
board = createBoard();
current = null;
score = lines = combo = maxCombo = 0;
level = startLevel;
gameOver = true;
paused = false;
updateHUD();
draw();
showOverlay('start');
