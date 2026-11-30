# Prismfall

### ▶ [Play in your browser](https://animeshhembram.github.io/Blocks-Game-/)

[![Play Prismfall](https://img.shields.io/badge/%E2%96%B6%20Play-in%20your%20browser-9d6bff?style=for-the-badge)](https://animeshhembram.github.io/Blocks-Game-/)
[![Deploy web app](https://github.com/AnimeshHembram/Blocks-Game-/actions/workflows/deploy-web.yml/badge.svg)](https://github.com/AnimeshHembram/Blocks-Game-/actions/workflows/deploy-web.yml)

No download or sign-up needed. It works on desktop and mobile browsers. In Chrome or Edge you can also choose **Install** to play it offline like an app.

A neon falling-block puzzle game built with React, TypeScript, Vite and HTML5 Canvas. It runs as a web app that can be installed for offline play, and a downloadable desktop version is next. It has no backend, no login and no runtime dependencies beyond React.

## Where it runs

Prismfall is built as **one shared game with a thin layer per platform**:

| Target      | Status  | Output       | How people get it                                  |
| ----------- | ------- | ------------ | -------------------------------------------------- |
| **Web**     | ✅ Live  | `dist/web/`  | [Play in the browser](https://animeshhembram.github.io/Blocks-Game-/), or install it as a PWA |
| **Desktop** | Planned | —            | Download an installer for Windows PC / laptop      |

## Quick start (web)

```bash
npm install
npm run dev          # http://localhost:5173
```

| Script              | What it does                                         |
| ------------------- | ---------------------------------------------------- |
| `npm run dev`       | Web dev server with hot reload                       |
| `npm run build`     | Type-check and build the web app into `dist/web/`    |
| `npm run preview`   | Serve the web build locally (test install + offline) |
| `npm test`          | Run the game-engine unit tests (Vitest)              |
| `npm run typecheck` | TypeScript only                                      |

### Preview without the dev server

`dist/web/index.html` is a **single self-contained file** with the JS and CSS inlined. You can open it in any of these ways:

- Double-click `dist/web/index.html`, or the root `index.html`, which forwards to it
- Open the project folder with VS Code **Live Server**. It forwards to `dist/web/` automatically.

The root `index.html` is the Vite source entry. When it's opened without `npm run dev`, a small script sends the browser to `dist/web/index.html`. That script is removed from the build. After you change the code, run `npm run build` to refresh `dist/web/`.

> Install and offline mode need the page served over http(s). Browsers don't run service workers from a double-clicked file. Use `npm run preview` or a deployed copy to test them.

## Deploying the web app

**Automatic:** every push to `main` runs [`.github/workflows/deploy-web.yml`](.github/workflows/deploy-web.yml). It installs dependencies, runs the tests, builds the app and publishes `dist/web/` to the `gh-pages` branch. GitHub Pages serves that branch at **https://animeshhembram.github.io/Blocks-Game-/**.

One-time setup, already done for this repo: **Settings → Pages → Source: Deploy from a branch → `gh-pages` / `(root)`**.

**Anywhere else:** upload the contents of `dist/web/` to any static host, such as Netlify, Vercel, Cloudflare Pages or S3. Paths are relative, so sub-paths work. PWA install needs HTTPS, which all of these hosts provide.

## Project structure

```
src/
  game/                  SHARED — framework-free game core
    engine.ts            Rules: movement, rotation + wall kicks, gravity, lock delay,
                         line clears, scoring, levels, game over. Emits events.
    pieces.ts            Shape matrices, pre-computed rotations, kick tables
    randomizer.ts        7-bag randomizer
    renderer.ts          Canvas renderer: sprite cache, tweens, particles, clear FX
    input.ts             Keyboard + touch → actions, with DAS/ARR auto-repeat
    controller.ts        Owns the requestAnimationFrame loop
    audio.ts             Synthesized Web Audio sound effects (no audio files)
    storage.ts           Settings + records, saved through the platform's store
    constants.ts         Board size, palette, timings, scoring
    engine.test.ts       Unit tests for the rules
  screens/ components/   SHARED — React UI (menu, settings, game, overlays, touch controls)
  styles/global.css      SHARED — all styling
  platform/              PER-PLATFORM layer
    types.ts             The Platform interface every target implements
    PlatformContext.tsx  usePlatform() hook for UI code
    web/                 Web: localStorage, PWA install prompt, service worker, Fullscreen API
    desktop/             (next step)
  main.tsx               Entry: loads `@platform`, configures storage, renders the app
public/                  Static files copied into the build (manifest, icons)
index.html               Vite entry (+ redirect to dist/web when opened directly)
vite.config.ts           Target selection, single-file inlining, service-worker generation
dist/web/                Built web app (single index.html + sw.js + manifest + icons)
```

### How platforms plug in

- **The shared code never touches platform APIs.** Saving data, installing, fullscreen and quitting all go through the `Platform` interface in `src/platform/types.ts`. UI code gets it from `usePlatform()`.
- **Features show up only where they exist.** `install`, `fullscreen` and `quit` are optional. The menu shows **Install App** only when the platform can install itself, and a **Quit** button only when it can close itself (desktop). Settings shows **Fullscreen** only when it's supported.
- **The target is picked at build time.** `vite build --mode <target>` points the `@platform` alias at `src/platform/<target>/` and writes to `dist/<target>/`. Per-target build options, such as whether to generate a service worker, live in the `TARGETS` table in `vite.config.ts`.
- **Adding a target** means adding `src/platform/<target>/index.ts` that exports a `Platform`, an entry in `TARGETS`, and a `build:<target>` script.

### Architecture notes

- **Logic and rendering are separate.** `GameEngine` is plain TypeScript, advanced with `update(dt)`, and reports what happened through events. The renderer reads engine state each frame and never changes it.
- **React doesn't re-render during play.** The canvas loop runs outside React. Components only update when HUD text changes.
- **Smooth movement on a grid.** The engine stays on whole grid cells. The renderer eases the visible piece toward its real cell and adds rotation tweens, landing flashes, hard-drop trails, line-clear dissolves and particles.
- **Offline (web).** The service worker precaches every built file. Its cache version comes from the file contents, so each new build replaces the old cache.

## Gameplay details

- 10 × 20 board, plus 2 hidden spawn rows
- Seven shapes, each with its own colour, dealt by a 7-bag randomizer
- Rotation in both directions, with wall kicks
- Ghost piece (can be turned off), next queue of 3
- Lock delay of 500 ms. Moving or rotating resets it, up to 15 times per piece.
- Score: 100 / 300 / 500 / 800 × level for 1–4 lines, plus 1 point per soft-dropped row and 2 per hard-dropped row
- Level goes up every 10 lines, and the fall speed follows a curve that gets faster each level
- Settings: sound, volume, ghost piece, particles, grid lines, starting level, and fullscreen where supported
- Records (best score, most lines, top level, games played) are saved in LocalStorage
- Auto-pauses when the tab is hidden, and respects `prefers-reduced-motion`
