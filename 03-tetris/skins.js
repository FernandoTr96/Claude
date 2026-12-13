'use strict';

// ---- Skins (temas visuales) ----
// Este archivo se carga ANTES que game.js: así `activeSkin` ya existe cuando
// game.js dibuja el primer frame y la primera vista previa (drawNext) en init().
// game.js delega en `activeSkin` dentro de drawBlock() y drawGrid().
//
// Cada skin: { name, label, colors, background, grid, drawBlock(ctx, x, y, color, size, alpha) }
//   colors[1..7] → color de cada tipo de pieza (I, O, T, S, Z, J, L)

const SKIN_STORAGE_KEY = 'tetris.skin';
const DEFAULT_SKIN = 'retro';

// Rectángulo con esquinas redondeadas; usa roundRect si existe y arcTo si no.
function skinRoundRectPath(context, x, y, w, h, r) {
  context.beginPath();
  if (typeof context.roundRect === 'function') {
    context.roundRect(x, y, w, h, r);
    return;
  }
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

const SKINS = {
  // Estilo original: bloques cuadrados, colores planos y un brillo superior.
  retro: {
    name: 'retro',
    label: 'Retro',
    colors: [null, '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#7986cb', '#ffb74d'],
    background: '#1a1a25',
    grid: '#22222e',
    drawBlock(context, x, y, color, size, alpha) {
      context.save();
      context.globalAlpha = alpha;
      context.fillStyle = color;
      context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
      // highlight
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
      context.restore();
    },
  },

  // Fondo negro y tubos de neón con resplandor (shadowBlur).
  neon: {
    name: 'neon',
    label: 'Neon',
    colors: [null, '#00f0ff', '#fff200', '#ff2bd6', '#39ff14', '#ff3355', '#4d6bff', '#ff9500'],
    background: '#000000',
    grid: '#0d0d14',
    drawBlock(context, x, y, color, size, alpha) {
      const px = x * size + 3;
      const py = y * size + 3;
      const s = size - 6;
      context.save();
      // relleno tenue
      context.globalAlpha = alpha * 0.25;
      context.fillStyle = color;
      context.fillRect(px, py, s, s);
      // contorno brillante con glow
      context.globalAlpha = alpha;
      context.shadowColor = color;
      context.shadowBlur = 12;
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.strokeRect(px, py, s, s);
      // núcleo blanco para dar sensación de tubo encendido
      context.shadowBlur = 0;
      context.strokeStyle = 'rgba(255,255,255,0.55)';
      context.lineWidth = 0.75;
      context.strokeRect(px, py, s, s);
      context.restore(); // restaura shadowBlur/shadowColor para que no se filtren
    },
  },

  // Colores suaves sobre fondo claro y esquinas redondeadas.
  pastel: {
    name: 'pastel',
    label: 'Pastel',
    colors: [null, '#9fdfe8', '#fbe69a', '#d4b5ee', '#b5e3b5', '#f5aeae', '#b3bcf0', '#ffcf9e'],
    background: '#f7f2fb',
    grid: '#ebe3f2',
    drawBlock(context, x, y, color, size, alpha) {
      const px = x * size + 2;
      const py = y * size + 2;
      const s = size - 4;
      const r = Math.max(2, Math.round(size * 0.22));
      context.save();
      context.globalAlpha = alpha;
      skinRoundRectPath(context, px, py, s, s, r);
      context.fillStyle = color;
      context.fill();
      context.strokeStyle = 'rgba(90,70,110,0.18)';
      context.lineWidth = 1;
      context.stroke();
      // brillo suave arriba a la izquierda
      skinRoundRectPath(context, px + s * 0.18, py + s * 0.14, s * 0.4, s * 0.18, s * 0.09);
      context.fillStyle = 'rgba(255,255,255,0.55)';
      context.fill();
      context.restore();
    },
  },

  // Textura pixelada: biselado claro/oscuro y patrón de puntos en cada bloque.
  pixel: {
    name: 'pixel',
    label: 'Pixel art',
    colors: [null, '#3cbcfc', '#f8b800', '#b53cfc', '#58d854', '#f83800', '#0058f8', '#fc7460'],
    background: '#14142b',
    grid: '#1e1e3c',
    drawBlock(context, x, y, color, size, alpha) {
      const px = x * size;
      const py = y * size;
      const p = Math.max(2, Math.floor(size / 8)); // tamaño de un "píxel"
      const n = Math.floor(size / p);
      context.save();
      context.globalAlpha = alpha;
      // base
      context.fillStyle = color;
      context.fillRect(px, py, size, size);
      // bisel claro (arriba e izquierda)
      context.fillStyle = 'rgba(255,255,255,0.45)';
      context.fillRect(px, py, size - p, p);
      context.fillRect(px, py, p, size - p);
      // bisel oscuro (abajo y derecha)
      context.fillStyle = 'rgba(0,0,0,0.45)';
      context.fillRect(px + p, py + size - p, size - p, p);
      context.fillRect(px + size - p, py + p, p, size - p);
      // patrón de textura: tablero de puntos en el interior
      context.fillStyle = 'rgba(0,0,0,0.14)';
      for (let i = 2; i < n - 2; i++)
        for (let j = 2; j < n - 2; j++)
          if ((i + j) % 2 === 0) context.fillRect(px + i * p, py + j * p, p, p);
      // brillo de un píxel
      context.fillStyle = 'rgba(255,255,255,0.8)';
      context.fillRect(px + p, py + p, p, p);
      context.restore();
    },
  },
};

function loadSkinName() {
  try {
    const saved = localStorage.getItem(SKIN_STORAGE_KEY);
    if (saved && Object.prototype.hasOwnProperty.call(SKINS, saved)) return saved;
  } catch (e) { /* localStorage no disponible */ }
  return DEFAULT_SKIN;
}

function saveSkinName(name) {
  try { localStorage.setItem(SKIN_STORAGE_KEY, name); } catch (e) { /* ignorar */ }
}

// Skin activa, leída por drawBlock()/drawGrid() en game.js.
let activeSkin = SKINS[loadSkinName()];

// Aplica la skin: fondo de los canvas, clase en <body> y valor del selector.
function applySkinStyles() {
  for (const id of ['board', 'next-canvas']) {
    const el = document.getElementById(id);
    if (el) el.style.background = activeSkin.background;
  }
  for (const name of Object.keys(SKINS)) document.body.classList.remove(`skin-${name}`);
  document.body.classList.add(`skin-${activeSkin.name}`);
  const select = document.getElementById('skin-select');
  if (select) select.value = activeSkin.name;
}

// Cambia de skin en caliente y redibuja ambos canvas (también en pausa o game over).
function setSkin(name) {
  if (!Object.prototype.hasOwnProperty.call(SKINS, name)) name = DEFAULT_SKIN;
  activeSkin = SKINS[name];
  saveSkinName(name);
  applySkinStyles();
  if (typeof current !== 'undefined' && current && typeof draw === 'function') draw();
  if (typeof next !== 'undefined' && next && typeof drawNext === 'function') drawNext();
}

(function initSkinSelect() {
  const select = document.getElementById('skin-select');
  if (select) {
    select.innerHTML = '';
    for (const skin of Object.values(SKINS)) {
      const opt = document.createElement('option');
      opt.value = skin.name;
      opt.textContent = skin.label;
      select.appendChild(opt);
    }
    select.addEventListener('change', () => {
      setSkin(select.value);
      select.blur(); // que las flechas vuelvan a mover la pieza, no a cambiar la skin
    });
  }
  applySkinStyles();
})();
