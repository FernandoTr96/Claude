'use strict';

// ---- Tabla de records local (top 5 en localStorage) ----
// Se carga después de game.js y usa sus globales (init, drawGrid, overlay, restartBtn).

const Records = (() => {
  const STORAGE_KEY = 'tetris.records';
  const MAX_RECORDS = 5;
  const MAX_NAME = 12;
  const DEFAULT_NAME = 'Anónimo';

  const $ = id => document.getElementById(id);

  // Pantalla de inicio
  const startScreen = $('start-screen');
  const startTable = $('start-table');
  const startBest = $('start-best');
  const playBtn = $('play-btn');
  const resetArea = $('reset-area');
  const resetBtn = $('reset-btn');
  const resetConfirm = $('reset-confirm');
  const resetYes = $('reset-yes');
  const resetNo = $('reset-no');

  // Sección de game over dentro de #overlay
  const goSection = $('gameover-records');
  const goStats = $('go-stats');
  const goNewRecord = $('go-newrecord');
  const nameForm = $('name-form');
  const nameInput = $('name-input');
  const goTable = $('go-table');
  const goBest = $('go-best');

  // Partida que acaba de terminar (null si no hay ninguna pendiente de guardar)
  let pending = null;
  // Evita procesar dos veces el mismo game over
  let gameOverShown = false;

  // ---- Persistencia ----

  function toInt(v) {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  }

  function cleanName(name) {
    const s = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
    return s || DEFAULT_NAME;
  }

  // Valida y normaliza cada entrada; descarta lo que no tenga sentido.
  function normalize(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter(r => r && typeof r === 'object' && Number.isFinite(Number(r.score)))
      .map(r => ({
        name: cleanName(r.name),
        score: toInt(r.score),
        lines: toInt(r.lines),
        maxCombo: toInt(r.maxCombo),
        date: typeof r.date === 'string' ? r.date : '',
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RECORDS);
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalize(JSON.parse(raw)) : [];
    } catch {
      return []; // datos corruptos o localStorage no disponible
    }
  }

  function save(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Sin espacio o almacenamiento bloqueado: se ignora
    }
  }

  function clearAll() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignorar
    }
  }

  // ¿Entra esta puntuación en el top? Devuelve la posición (0-based) o -1.
  function rankFor(list, score) {
    if (score <= 0) return -1;
    const pos = list.findIndex(r => score > r.score);
    if (pos !== -1) return pos;
    return list.length < MAX_RECORDS ? list.length : -1;
  }

  // Inserta la entrada en su posición (en empate, el record más antiguo queda arriba).
  function insert(list, entry) {
    const pos = rankFor(list, entry.score);
    if (pos === -1) return { list, index: -1 };
    const out = list.slice();
    out.splice(pos, 0, entry);
    return { list: out.slice(0, MAX_RECORDS), index: pos };
  }

  // ---- Render ----

  function cell(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text; // textContent: los nombres nunca se interpretan como HTML
    if (cls) el.className = cls;
    return el;
  }

  function renderTable(table, list, highlight) {
    table.replaceChildren();
    const head = document.createElement('tr');
    for (const h of ['#', 'Nombre', 'Puntos', 'Líneas', 'Combo']) head.appendChild(cell('th', h));
    const thead = document.createElement('thead');
    thead.appendChild(head);
    const tbody = document.createElement('tbody');

    if (!list.length) {
      const tr = document.createElement('tr');
      const td = cell('td', 'Sin records todavía', 'records-empty');
      td.colSpan = 5;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    list.forEach((r, i) => {
      const tr = document.createElement('tr');
      if (i === highlight) tr.className = 'records-highlight';
      if (r.date) {
        const d = new Date(r.date);
        if (!isNaN(d)) tr.title = d.toLocaleString();
      }
      tr.append(
        cell('td', String(i + 1)),
        cell('td', r.name, 'records-name'),
        cell('td', r.score.toLocaleString(), 'records-num'),
        cell('td', String(r.lines), 'records-num'),
        cell('td', String(r.maxCombo), 'records-num'),
      );
      tbody.appendChild(tr);
    });

    table.append(thead, tbody);
  }

  function bestText(list) {
    if (!list.length) return '';
    const bestCombo = Math.max(...list.map(r => r.maxCombo));
    const bestLines = Math.max(...list.map(r => r.lines));
    return `Mejor combo: ${bestCombo} · Líneas máx.: ${bestLines}`;
  }

  // ---- Pantalla de inicio ----

  function showConfirm(show) {
    resetBtn.classList.toggle('hidden', show);
    resetConfirm.classList.toggle('hidden', !show);
  }

  function renderStart() {
    const list = load();
    renderTable(startTable, list, -1);
    startBest.textContent = bestText(list);
    resetArea.classList.toggle('hidden', !list.length);
    showConfirm(false);
  }

  function showStartScreen() {
    renderStart();
    startScreen.classList.remove('hidden');
    playBtn.focus();
  }

  // ---- Game over ----

  function renderGameOver(list, highlight) {
    renderTable(goTable, list, highlight);
    goBest.textContent = bestText(list);
  }

  function onGameOver(score, lines, maxCombo) {
    if (gameOverShown) return;
    gameOverShown = true;
    const list = load();
    pending = { score: toInt(score), lines: toInt(lines), maxCombo: toInt(maxCombo) };
    goStats.textContent = `Esta partida — Líneas: ${pending.lines} · Mejor combo: ${pending.maxCombo}`;

    const pos = rankFor(list, pending.score);
    if (pos === -1) {
      pending = null;
      goNewRecord.classList.add('hidden');
      nameForm.classList.add('hidden');
      renderGameOver(list, -1);
    } else {
      goNewRecord.textContent = `¡Nuevo récord! Puesto #${pos + 1} del top ${MAX_RECORDS}`;
      goNewRecord.classList.remove('hidden');
      nameForm.classList.remove('hidden');
      nameInput.value = '';
      // Vista previa: la fila provisional aparece resaltada antes de guardar
      const preview = insert(list, { ...pending, name: '(tú)', date: '' });
      renderGameOver(preview.list, preview.index);
      nameInput.focus();
    }
    goSection.classList.remove('hidden');
  }

  function saveName() {
    if (!pending) return;
    const entry = { name: cleanName(nameInput.value), ...pending, date: new Date().toISOString() };
    pending = null;
    const result = insert(load(), entry);
    nameForm.classList.add('hidden');
    nameInput.blur();
    if (result.index === -1) {
      // Ya no entra (p. ej. otra pestaña guardó records mejores entretanto)
      goNewRecord.textContent = 'La puntuación ya no entra en el top';
      renderGameOver(result.list, -1);
      return;
    }
    save(result.list);
    goNewRecord.textContent = `Guardado en el puesto #${result.index + 1}`;
    renderGameOver(result.list, result.index);
    nameInput.blur();
  }

  // Llamado desde init(): oculta las pantallas de records al empezar partida.
  function onNewGame() {
    // Si se reinicia sin guardar un récord, se guarda con lo escrito (o "Anónimo")
    if (pending) saveName();
    gameOverShown = false;
    nameInput.blur();
    goSection.classList.add('hidden');
    startScreen.classList.add('hidden');
  }

  // ---- Eventos ----

  // Evita que un botón con foco "robe" Espacio/flechas tras hacer clic.
  function blurAfter(btn, fn) {
    btn.addEventListener('click', e => {
      btn.blur();
      fn(e);
    });
  }

  blurAfter(playBtn, () => init());
  blurAfter(resetBtn, () => { showConfirm(true); resetNo.focus(); });
  blurAfter(resetNo, () => showConfirm(false));
  blurAfter(resetYes, () => { clearAll(); renderStart(); });
  restartBtn.addEventListener('click', () => restartBtn.blur());

  nameForm.addEventListener('submit', e => {
    e.preventDefault(); // Enter en el campo o clic en Guardar
    saveName();
    const btn = $('save-btn');
    btn.blur();
  });

  // Las teclas pulsadas dentro del campo de nombre no llegan al manejador del juego.
  nameInput.addEventListener('keydown', e => e.stopPropagation());

  // Mientras se ve la pantalla de inicio el juego no debe recibir teclas
  // (fase de captura en window: se ejecuta antes que el listener de game.js).
  window.addEventListener('keydown', e => {
    if (!startScreen.classList.contains('hidden') && !(e.target instanceof HTMLInputElement)) {
      e.stopPropagation();
    }
  }, true);

  // ---- Arranque: tablero vacío detrás de la pantalla de inicio ----
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  showStartScreen();

  return { onGameOver, onNewGame, showStartScreen };
})();
