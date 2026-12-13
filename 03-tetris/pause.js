'use strict';

// Menú de pausa: se abre con P o Escape (ver el keydown de game.js).
// game.js llama a onPauseChange(paused) cada vez que cambia la pausa.

const pauseMenu = document.getElementById('pause-menu');
const pauseResumeBtn = document.getElementById('pause-resume');
const pauseRestartBtn = document.getElementById('pause-restart');
const pauseControlsBtn = document.getElementById('pause-controls-btn');
const pauseControls = document.getElementById('pause-controls');
const pauseLevelSelect = document.getElementById('pause-level');

// Rellena el selector 1–10 y marca el nivel guardado
for (let n = 1; n <= 10; n++) {
  const opt = document.createElement('option');
  opt.value = String(n);
  opt.textContent = String(n);
  pauseLevelSelect.appendChild(opt);
}
pauseLevelSelect.value = String(readStartLevel());

function onPauseChange(isPaused) {
  if (isPaused) {
    pauseMenu.classList.remove('hidden');
    pauseMenu.focus();
  } else {
    closePauseMenu();
  }
}

function closePauseMenu() {
  pauseMenu.classList.add('hidden');
  pauseControls.classList.add('hidden');
  pauseControlsBtn.setAttribute('aria-expanded', 'false');
  // Quita el foco de botones/selector para que Espacio o las flechas
  // no los activen al volver a jugar
  if (pauseMenu.contains(document.activeElement)) document.activeElement.blur();
}

pauseResumeBtn.addEventListener('click', () => {
  if (paused) togglePause();
});

pauseRestartBtn.addEventListener('click', () => {
  closePauseMenu();
  init(Number(pauseLevelSelect.value)); // nueva partida sin recargar
});

pauseControlsBtn.addEventListener('click', () => {
  const hidden = pauseControls.classList.toggle('hidden');
  pauseControlsBtn.setAttribute('aria-expanded', String(!hidden));
});

pauseLevelSelect.addEventListener('change', () => {
  chosenStartLevel = Number(pauseLevelSelect.value);
  try {
    localStorage.setItem(START_LEVEL_KEY, pauseLevelSelect.value);
  } catch {
    // Sin localStorage (modo privado, file:// restringido): se ignora
  }
});
