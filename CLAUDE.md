# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

A course workspace: each numbered top-level folder is a separate, self-contained project. They share no code, so a change in one folder never affects another.

- `01-First-Code/`: a single-file counter page (`index.html`, inline CSS and JS).
- `02-asteroids/`: Asteroids-style game on HTML5 Canvas. See `02-asteroids/CLAUDE.md`.
- `03-tetris/`: Tetris-style game on HTML5 Canvas. See `03-tetris/CLAUDE.md`.
- `04-arkanoid/`: Arkanoid/Breakout-style game (initial setup only, game not implemented yet). Assets go in `04-arkanoid/assets/`. Specs are created on demand in a root `specs/` folder (not committed while empty) by the `/spec` and `/spec-impl` skills (see below).

Read the project's own `CLAUDE.md` before working inside it; it holds that project's architecture and coupled values.

All projects are vanilla HTML/CSS/JS: no `package.json`, no build step, no linter, no tests. Verification is manual: open the project's `index.html` in a browser, or serve its folder statically (`npx serve .` or `python -m http.server 8000`). READMEs, code comments and in-game UI text are in Spanish.

The root `README.md` is UTF-16 encoded; tools that assume UTF-8 will show it garbled.

## Skills (`.claude/skills/`)

`/spec` and `/spec-impl` are copied from https://github.com/Klerith/fernando-skills (MIT, commit `0c33d2f`, path `skills/engineering/`). They live in the repo root so Claude Code detects them when opened at the root, and they read/write `specs/` relative to the working directory. To update, re-copy both folders from the source repo.

## GitHub automation (`.github/workflows/`)

All three workflows run `anthropics/claude-code-action@v1` with the `CLAUDE_CODE_OAUTH_TOKEN` secret:

- `claude.yml`: responds when `@claude` is mentioned in issues, issue/PR comments or reviews.
- `claude-code-review.yml`: runs the `code-review` plugin on every PR and posts inline comments.
- `claude-issue-triage.yml`: on issue open/edit, labels the issue (existing labels only) and maintains a single diagnosis comment, marked `<!-- claude-triage -->` and built from a fixed template with Spanish headings and written in the issue's language. The prompt assumes each top-level folder is a separate project, so update it if you add or rename one.
