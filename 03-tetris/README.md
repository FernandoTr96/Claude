# Tetris

Implementación del clásico **Tetris** en JavaScript vanilla, usando HTML5 Canvas y CSS. Sin dependencias externas, sin frameworks, sin proceso de build: solo abrir y jugar.

![Tech](https://img.shields.io/badge/HTML5-Canvas-orange)
![Tech](https://img.shields.io/badge/CSS3-blueviolet)
![Tech](https://img.shields.io/badge/JavaScript-Vanilla-yellow)

---

## Tabla de contenidos

- [Tetris](#tetris)
  - [Tabla de contenidos](#tabla-de-contenidos)
  - [Qué hace el proyecto](#qué-hace-el-proyecto)
    - [Tabla de récords](#tabla-de-récords)
  - [Cómo ejecutar el juego](#cómo-ejecutar-el-juego)
    - [Opción 1: abrir el archivo directamente](#opción-1-abrir-el-archivo-directamente)
    - [Opción 2: servidor local (recomendado)](#opción-2-servidor-local-recomendado)
  - [Controles](#controles)
  - [Skins](#skins)
  - [Cómo funciona](#cómo-funciona)
    - [1. `index.html`](#1-indexhtml)
    - [2. `style.css`](#2-stylecss)
    - [3. `game.js`](#3-gamejs)
    - [Flujo del juego](#flujo-del-juego)
  - [Tecnologías](#tecnologías)
  - [Estructura del proyecto](#estructura-del-proyecto)
  - [Personalización](#personalización)
  - [Licencia](#licencia)

---

## Qué hace el proyecto

Es una versión jugable del Tetris clásico con todas las mecánicas que esperarías:

- Tablero de **10 × 20** celdas.
- Las **7 piezas estándar** (I, O, T, S, Z, J, L) con colores diferenciados.
- **Rotación** con _wall kicks_ básicos (pequeños desplazamientos para que la pieza pueda rotar pegada a la pared).
- **Soft drop** (bajada acelerada) y **hard drop** (caída instantánea).
- **Pieza fantasma** (_ghost piece_): muestra dónde aterrizará la pieza actual.
- **Vista previa** de la siguiente pieza.
- **Sistema de puntuación** clásico de Tetris (100 / 300 / 500 / 800 multiplicado por nivel).
- **Niveles** que aumentan cada 10 líneas y aceleran la caída.
- **Menú de pausa** (`P` o `Esc`): reanudar, reiniciar sin recargar, ver controles y elegir el nivel inicial de la próxima partida (1–10, se recuerda entre visitas).
- **Combo**: cuenta las piezas consecutivas que eliminan al menos una línea.
- **Pantalla de inicio** y **Game Over** con opción de reinicio.
- **Tabla de récords local** (ver más abajo).
- **4 skins** (Retro, Neon, Pastel y Pixel art) intercambiables en caliente y recordadas entre partidas.

### Tabla de récords

Las mejores puntuaciones se guardan en `localStorage` (clave `tetris-records`), así que persisten entre partidas en el mismo navegador:

- **Top 5** con nombre del jugador, puntos, líneas y combo máximo de la partida.
- Se muestra en la **pantalla de inicio** y en el overlay de **Game Over**.
- Si la puntuación entra en el top, aparece **¡NUEVO RÉCORD!** con el puesto, la fila se resalta y se pide el nombre. Si se reinicia sin guardar, se registra como `Anónimo`.
- Además se guardan el **mejor combo** y las **líneas máximas** de cualquier partida (entre o no en el top), marcados como _¡nuevo!_ cuando se baten.
- El botón **Borrar récords** (con confirmación) resetea todo.

---

## Cómo ejecutar el juego

No hay nada que instalar ni compilar. Tienes dos opciones:

### Opción 1: abrir el archivo directamente

```bash
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

### Opción 2: servidor local (recomendado)

Cualquier servidor estático funciona. Algunos ejemplos:

```bash
# Con Python 3
python3 -m http.server 8000

# Con Node.js (npx)
npx serve .

# Con PHP
php -S localhost:8000
```

Después abre `http://localhost:8000` en el navegador.

---

## Controles

| Tecla     | Acción                            |
| --------- | --------------------------------- |
| `←` / `→` | Mover la pieza horizontalmente    |
| `↑` o `X` | Rotar la pieza en sentido horario |
| `↓`       | Soft drop (bajar más rápido)      |
| `Espacio` | Hard drop (caída instantánea)     |
| `P` / `Esc` | Abrir / cerrar el menú de pausa |

Dentro del menú de pausa: `↑` / `↓` (o `Tab`) recorren las opciones, `Enter` activa la seleccionada y `←` / `→` cambian el nivel inicial cuando su selector tiene el foco. `Esc` en la vista de controles vuelve al menú. Mientras el menú está abierto las teclas del juego no llegan al tablero, y al reanudar se ignoran las que sigan pulsadas hasta soltarlas.

---

## Skins

En el panel lateral, el selector **SKIN** cambia la apariencia completa del juego sin recargar la página ni reiniciar la partida (funciona también en pausa o en Game Over):

| Skin          | Aspecto                                                                    |
| ------------- | -------------------------------------------------------------------------- |
| **Retro**     | Bloques cuadrados y colores planos sobre fondo oscuro (el estilo original). |
| **Neon**      | Fondo negro y bloques con brillo (_glow_) usando `shadowBlur` del canvas.   |
| **Pastel**    | Colores suaves sobre fondo claro y bloques con bordes redondeados (`arcTo`). |
| **Pixel art** | Cada bloque lleva una textura de 10 × 10 "píxeles" con luces, sombras y tramado. |

La elección se guarda en `localStorage` (clave `tetris-skin`) y se aplica al volver a abrir el juego. Si `localStorage` no está disponible, el juego arranca con **Retro**.

---

## Cómo funciona

El juego se compone de tres archivos que cooperan:

### 1. `index.html`

Define la estructura visual:

- Un `<canvas id="board">` de **300 × 600** píxeles donde se renderiza el tablero.
- Un panel lateral con `SCORE`, `LINES`, `LEVEL`, `COMBO`, vista de la siguiente pieza, el selector de skin y la lista de controles.
- Un overlay para la **pantalla de inicio** y **GAME OVER**, con el formulario de nombre y la tabla de récords.
- Un overlay para el **menú de pausa** (vista principal y vista de controles).

### 2. `style.css`

Aporta el aspecto visual de la página. Los colores, radios y tipografías son variables CSS definidas en `:root` (skin Retro) y sobrescritas por cada skin con un selector `[data-skin="…"]`; `game.js` cambia el atributo `data-skin` de `<html>` al elegir otra skin.

### 3. `game.js`

Contiene toda la lógica del juego. A grandes rasgos:

- **Modelo del tablero**: una matriz `ROWS × COLS` donde cada celda guarda `0` (vacía) o un índice de color (1–7) que identifica la pieza.
- **Piezas**: definidas como matrices cuadradas. Para rotar se calcula la transposición + reverso de filas (`rotateCW`).
- **Detección de colisiones** (`collide`): comprueba que ninguna celda de la pieza salga del tablero ni se solape con bloques ya fijados.
- **Wall kicks** (`tryRotate`): si la rotación choca, intenta desplazar la pieza ±1 y ±2 columnas antes de descartar el giro.
- **Game loop** (`loop`): basado en `requestAnimationFrame`, acumula el tiempo transcurrido y baja la pieza una fila cuando se supera `dropInterval`.
- **Limpieza de líneas** (`clearLines`): recorre el tablero de abajo hacia arriba; cada fila completa se elimina y se inserta una vacía en la cima.
- **Puntuación**: usa la tabla clásica `[0, 100, 300, 500, 800]` multiplicada por el nivel actual; el hard drop suma 2 puntos por celda recorrida y el soft drop 1 punto por fila.
- **Nivel y velocidad**: la partida empieza en el nivel inicial elegido en el menú de pausa y sube cada 10 líneas (`max(nivelInicial, floor(lines / 10) + 1)`); la velocidad de caída se calcula como `max(100, 1000 − (level − 1) × 90)` milisegundos.
- **Ghost piece** (`ghostY`): proyecta la posición final de la pieza actual hacia abajo y la dibuja semitransparente (`ghostAlpha` de la skin activa).
- **Combo** (`clearLines`): sube en 1 cada vez que una pieza elimina líneas y vuelve a 0 cuando una pieza no elimina ninguna; `maxCombo` guarda el máximo de la partida.
- **Récords** (`loadRecords`, `rankFor`, `commitPending`, `renderRecords`): `endGame()` actualiza mejor combo y líneas máximas y, si la puntuación entra en el top, crea un récord pendiente que se guarda al enviar el nombre o al empezar otra partida.
- **Skins** (`SKINS`, `applySkin`): cada skin define su paleta de piezas, el fondo y la rejilla del tablero, la opacidad del fantasma, los colores del título y su propia función `drawBlock`. `drawBlock` global delega en la de la skin activa, así que cambiar de skin solo requiere reasignar `skin` y redibujar.

### Flujo del juego

```
carga de la página → overlay de inicio con récords → botón "Jugar"

init()
  ├─ commitPending()                → guarda el récord pendiente, si lo hay
  ├─ createBoard()                  → matriz vacía
  ├─ next = randomPiece()
  ├─ spawn()                        → mueve next a current y genera nueva next
  └─ requestAnimationFrame(loop)
        ↓
   loop(timestamp)
     ├─ acumula dt
     ├─ si dt ≥ dropInterval → baja la pieza o llama a lockPiece()
     ├─ draw()  (grid + tablero + ghost + pieza actual)
     └─ requestAnimationFrame(loop)

   keydown → mover / rotar / soft-drop / hard-drop / abrir menú de pausa
           (con el menú abierto → navegación del menú)
```

Cuando una pieza recién generada ya colisiona al aparecer (`spawn`), se dispara `endGame()`, que actualiza los récords y muestra el overlay de **Game Over**.

---

## Tecnologías

- **HTML5** — marcado y dos elementos `<canvas>` (tablero y vista previa).
- **CSS3** — _flexbox_, variables de color, `backdrop-filter` y `box-shadow`.
- **JavaScript (ES6+) vanilla** — `const`/`let`, _arrow functions_, _spread operator_, `Array.from`, _template literals_…
- **Canvas 2D API** — para todo el renderizado del juego.
- **`requestAnimationFrame`** — para el bucle de juego sincronizado con el navegador.

**Sin dependencias.** No hay `package.json`, ni bundler, ni transpilador.

---

## Estructura del proyecto

```
03-tetris/
├── index.html      # Estructura del DOM y canvas
├── style.css       # Estilos del juego y variables de color por skin
├── game.js         # Lógica del Tetris y definición de las skins
└── README.md
```

---

## Personalización

Algunos parámetros fáciles de tunear en `game.js`:

| Constante      | Significado                              | Por defecto           |
| -------------- | ---------------------------------------- | --------------------- |
| `COLS`         | Columnas del tablero                     | `10`                  |
| `ROWS`         | Filas del tablero                        | `20`                  |
| `BLOCK`        | Tamaño en píxeles de cada celda          | `30`                  |
| `SKINS`        | Skins: paleta, tablero y función de dibujo | 4 skins (Retro por defecto) |
| `LINE_SCORES`  | Puntos por 1, 2, 3 o 4 líneas eliminadas | `[0,100,300,500,800]` |
| `dropInterval` | Velocidad inicial de caída en ms         | `1000`                |

> Para añadir una skin, agrega una entrada a `SKINS` en `game.js` (aparece sola en el selector) y, si quieres cambiar también los colores de la página, un bloque `[data-skin="tu-id"]` en `style.css`.

> Si cambias `COLS`, `ROWS` o `BLOCK`, recuerda ajustar también `width` y `height` del `<canvas id="board">` en `index.html` para que coincida (`COLS × BLOCK` × `ROWS × BLOCK`).

---

## Licencia

Proyecto de uso libre con fines educativos y de práctica.
