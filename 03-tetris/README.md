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
  - [Cómo ejecutar el juego](#cómo-ejecutar-el-juego)
    - [Opción 1: abrir el archivo directamente](#opción-1-abrir-el-archivo-directamente)
    - [Opción 2: servidor local (recomendado)](#opción-2-servidor-local-recomendado)
  - [Controles](#controles)
    - [Menú de pausa](#menú-de-pausa)
  - [Cómo funciona](#cómo-funciona)
    - [1. `index.html`](#1-indexhtml)
    - [2. `style.css`](#2-stylecss)
    - [3. `game.js`](#3-gamejs)
    - [4. `pause.js`](#4-pausejs)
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
- **Menú de pausa** (`P` o `Escape`) con Reanudar, Reiniciar, Ver controles y selector de **nivel inicial**.
- **Game Over** con opción de reinicio.
- **Tabla de records local**: top 5 puntuaciones con nombre, líneas y mejor combo, guardadas en `localStorage`.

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

Con el menú de pausa abierto las teclas de juego no mueven la pieza. Al reanudar, las teclas que sigan mantenidas se ignoran hasta que se vuelvan a pulsar.

### Menú de pausa

- **Reanudar**: vuelve a la partida (igual que pulsar `P` o `Escape`).
- **Reiniciar**: empieza una partida nueva sin recargar la página.
- **Ver controles**: muestra la lista de teclas dentro del menú.
- **Nivel inicial**: elige el nivel (1–10) con el que empezará la próxima partida. Se guarda en `localStorage` (clave `tetris.startLevel`).

---

## Cómo funciona

El juego se compone de varios archivos que cooperan (`records.js` se describe en [Flujo del juego](#flujo-del-juego)):

### 1. `index.html`

Define la estructura visual:

- Un `<canvas id="board">` de **300 × 600** píxeles donde se renderiza el tablero.
- Un panel lateral con `SCORE`, `LINES`, `LEVEL`, vista de la siguiente pieza y la lista de controles.
- Un overlay para **GAME OVER** y otro (`#pause-menu`) para el menú de pausa.

### 2. `style.css`

Aporta el aspecto visual con estética _dark / retro arcade_: fondo oscuro, tipografía monoespaciada para los marcadores y _backdrop blur_ en los overlays.

### 3. `game.js`

Contiene toda la lógica del juego. A grandes rasgos:

- **Modelo del tablero**: una matriz `ROWS × COLS` donde cada celda guarda `0` (vacía) o un índice de color (1–7) que identifica la pieza.
- **Piezas**: definidas como matrices cuadradas. Para rotar se calcula la transposición + reverso de filas (`rotateCW`).
- **Detección de colisiones** (`collide`): comprueba que ninguna celda de la pieza salga del tablero ni se solape con bloques ya fijados.
- **Wall kicks** (`tryRotate`): si la rotación choca, intenta desplazar la pieza ±1 y ±2 columnas antes de descartar el giro.
- **Game loop** (`loop`): basado en `requestAnimationFrame`, acumula el tiempo transcurrido y baja la pieza una fila cuando se supera `dropInterval`.
- **Limpieza de líneas** (`clearLines`): recorre el tablero de abajo hacia arriba; cada fila completa se elimina y se inserta una vacía en la cima.
- **Puntuación**: usa la tabla clásica `[0, 100, 300, 500, 800]` multiplicada por el nivel actual; el hard drop suma 2 puntos por celda recorrida y el soft drop 1 punto por fila.
- **Nivel y velocidad**: la partida empieza en el nivel inicial elegido (`startLevel`) y el nivel sube cada 10 líneas sin bajar nunca de él (`max(startLevel, floor(lines / 10) + 1)`); la velocidad de caída se calcula como `max(100, 1000 − (level − 1) × 90)` milisegundos.
- **Ghost piece** (`ghostY`): proyecta la posición final de la pieza actual hacia abajo y la dibuja con `globalAlpha = 0.2`.

### 4. `pause.js`

Gestiona el menú de pausa: `game.js` llama a `onPauseChange(paused)` al pausar o reanudar, y `pause.js` muestra u oculta `#pause-menu`, despliega la lista de controles, reinicia la partida con `init(nivel)` y guarda el nivel inicial en `localStorage`. Al cerrarse quita el foco de botones y selector para que `Espacio` o las flechas no los activen durante el juego.

### Flujo del juego

```
init()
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

   keydown → mover / rotar / soft-drop / hard-drop / pausa (P, Escape → menú de pausa)
```

El juego **no arranca solo**: al cargar la página, `records.js` dibuja el tablero vacío y muestra la **pantalla de inicio** (`#start-screen`) con la tabla de records, el botón **Jugar** (que llama a `init()`) y **Borrar records** (pide confirmación).

Cuando una pieza recién generada ya colisiona al aparecer (`spawn`), se dispara `endGame()` y se muestra el overlay de **Game Over**, que incluye:

- Las líneas y el mejor combo de la partida, y los mejores valores históricos de la tabla.
- Si la puntuación entra en el top 5, un aviso de nuevo récord y un campo para el nombre (máx. 12 caracteres, `Anónimo` si se deja vacío). `Enter` o **Guardar** lo guardan y la fila queda resaltada. Si se pulsa **Reiniciar** sin guardar, se guarda igualmente con el nombre escrito (o `Anónimo`).

Un **combo** es el número de piezas seguidas que, al fijarse, limpian al menos una línea; se reinicia con una pieza que no limpia ninguna. Mientras se escribe el nombre, las teclas no llegan al juego.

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
├── style.css       # Estilos del juego (dark theme)
├── skins.js        # Temas visuales (Retro, Neon, Pastel, Pixel art); se carga antes que game.js
├── game.js         # Toda la lógica del Tetris (~300 líneas)
├── pause.js        # Menú de pausa y nivel inicial
├── records.js      # Tabla de records (localStorage), pantalla de inicio y game over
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
| `COLORS`       | Paleta de colores por tipo de pieza      | 7 colores             |
| `LINE_SCORES`  | Puntos por 1, 2, 3 o 4 líneas eliminadas | `[0,100,300,500,800]` |
| `dropInterval` | Velocidad inicial de caída en ms (nivel 1) | `1000`              |

El **nivel inicial** se elige desde el menú de pausa (1–10) y se guarda en `localStorage` con la clave `tetris.startLevel`. Para volver al nivel 1, elígelo en el menú o borra esa clave desde las herramientas del navegador. La velocidad de caída al empezar en el nivel N es `max(100, 1000 − (N − 1) × 90)` ms.

En `records.js`:

| Constante     | Significado                                | Por defecto       |
| ------------- | ------------------------------------------ | ----------------- |
| `STORAGE_KEY` | Clave de `localStorage` para los records   | `'tetris.records'`|
| `MAX_RECORDS` | Número de puntuaciones que se guardan      | `5`               |
| `MAX_NAME`    | Longitud máxima del nombre del jugador     | `12`              |
| `DEFAULT_NAME`| Nombre si el campo se deja vacío           | `'Anónimo'`       |

> Si cambias `COLS`, `ROWS` o `BLOCK`, recuerda ajustar también `width` y `height` del `<canvas id="board">` en `index.html` para que coincida (`COLS × BLOCK` × `ROWS × BLOCK`).

### Temas visuales (skins)

El selector **SKIN** del panel lateral cambia la apariencia completa sin recargar la página: redibuja el tablero y la vista previa al instante (también en pausa o tras el Game Over).

| Skin        | Aspecto                                                                 |
| ----------- | ----------------------------------------------------------------------- |
| `Retro`     | Estilo original: bloques cuadrados, colores planos y brillo superior    |
| `Neon`      | Fondo negro, contornos con resplandor (`shadowBlur`) y relleno tenue    |
| `Pastel`    | Fondo claro, colores suaves y esquinas redondeadas (`roundRect`/`arcTo`) |
| `Pixel art` | Bisel claro/oscuro y patrón de puntos dibujado sobre cada bloque        |

- La preferencia se guarda en `localStorage` con la clave `tetris.skin`; si el valor guardado no existe se usa `Retro`.
- Las skins viven en `skins.js`, en el objeto `SKINS`. Cada una tiene la forma `{ name, label, colors, background, grid, drawBlock(ctx, x, y, color, size, alpha) }`: `colors[1..7]` es la paleta por pieza, `background` el fondo de los canvas y `grid` el color de la rejilla.
- `skins.js` se carga **antes** que `game.js` y define la variable global `activeSkin`; `drawBlock()` y `drawGrid()` de `game.js` delegan en ella (si no existiera, usan el dibujo original y `COLORS`).
- Para añadir una skin basta con agregar una entrada a `SKINS`: el selector se rellena automáticamente.

---

## Licencia

Proyecto de uso libre con fines educativos y de práctica.
