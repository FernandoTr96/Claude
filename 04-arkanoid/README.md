# 04-arkanoid

Configuración inicial del proyecto Arkanoid (estilo Breakout). El juego aún no está implementado.

## Estructura

- `assets/`: sprites del juego (pendiente de subir, ver abajo).
- `../specs/`: se crea sola al ejecutar `/spec` (no existe hasta entonces); contendrá las especificaciones, creadas con la skill `/spec` e implementadas con `/spec-impl`.
- `../.claude/skills/`: skills `spec` y `spec-impl`, en la raíz del repositorio.

## Assets

Se usará el pack [Breakout styled Pixelart Pack](https://petraheim.itch.io/breakout-pixelart) de Petraheim (itch.io). Descarga `spritesheet-breakout.zip`, descomprímelo y colócalo en `assets/`. Sprites de 16x16: bloques de 6 colores, bloques obstáculo, bolas, paletas y disparadores.

Créditos: Petraheim. La página no indica licencia formal; la atribución es opcional pero agradecida.

## Skills

`/spec` y `/spec-impl` provienen de [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills) (MIT, commit `0c33d2f`).

## Cómo ejecutarlo

Cuando exista `index.html`, ábrelo en el navegador o sirve la carpeta con `python -m http.server 8000`.
