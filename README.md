# Prismfall

A falling-block puzzle game with two looks: an imaginary pocket handheld, or painted wooden blocks in a birch tray. You can play it in your browser, or download it for your Windows PC or laptop.

| Pocket | Toy box |
| --- | --- |
| ![Prismfall on the Pocket handheld: an LCD screen with pixel blocks, a D-pad and A/B buttons](docs/screenshots/pocket-game.jpg) | ![Prismfall in the Toy box look: painted wooden blocks stacked in a birch tray](docs/screenshots/toy-game.jpg) |

Switch between them in **Settings → Look**.

| | |
| --- | --- |
| 🌐 **Play online** | **[▶ Play in your browser](https://animeshhembram.github.io/Blocks-Game-/)**. Nothing to install. Works on desktop and mobile. |
| 💻 **Download for Windows** | **[⬇ Download the installer (.exe)](https://github.com/AnimeshHembram/Blocks-Game-/releases/latest/download/Prismfall-Setup-Windows.exe)**. Run it and the game installs and opens. |

[![Play online](https://img.shields.io/badge/%E2%96%B6%20Play-in%20your%20browser-3b4b63?style=for-the-badge)](https://animeshhembram.github.io/Blocks-Game-/)
[![Download for Windows](https://img.shields.io/badge/%E2%AC%87%20Download-for%20Windows-e4572e?style=for-the-badge)](https://github.com/AnimeshHembram/Blocks-Game-/releases/latest/download/Prismfall-Setup-Windows.exe)

[![Deploy web app](https://github.com/AnimeshHembram/Blocks-Game-/actions/workflows/deploy-web.yml/badge.svg)](https://github.com/AnimeshHembram/Blocks-Game-/actions/workflows/deploy-web.yml)
[![Release desktop app](https://github.com/AnimeshHembram/Blocks-Game-/actions/workflows/release-desktop.yml/badge.svg)](https://github.com/AnimeshHembram/Blocks-Game-/actions/workflows/release-desktop.yml)

### Installing on Windows

1. Download **[Prismfall-Setup-Windows.exe](https://github.com/AnimeshHembram/Blocks-Game-/releases/latest/download/Prismfall-Setup-Windows.exe)** and open it.
2. If Windows shows **"Windows protected your PC"**, click **More info**, then **Run anyway**. The game isn't code-signed yet, so this is expected.
3. Prismfall installs in a few seconds and opens. Next time, launch it from the Desktop or Start Menu shortcut.

If you'd rather not install anything, the **[portable version](https://github.com/AnimeshHembram/Blocks-Game-/releases/latest/download/Prismfall-Portable-Windows.exe)** runs with a double-click. All versions are on the **[Releases page](https://github.com/AnimeshHembram/Blocks-Game-/releases/latest)**. You need Windows 10 or 11 (64-bit). No internet is needed to play, and you can uninstall it from **Settings → Apps** like any other app.

## Controls

| Keyboard | Action |
| --- | --- |
| ← → | Move |
| ↓ | Soft drop |
| Space | Hard drop |
| ↑ or X | Rotate clockwise |
| Z | Rotate counter-clockwise |
| P or Esc | Pause |
| F11 or Alt+Enter | Fullscreen (desktop app) |

**Menus** work like a console: ↑ and ↓ move, Enter or X selects, Esc goes back, and ← → change a setting.

**On a phone or tablet**, Pocket uses its own buttons. The D-pad moves (up rotates), A rotates, B drops and Start pauses. In menus A selects and B goes back. Toy box shows large wooden buttons under the tray while you play. Holding left, right or down repeats the move.

---

It's built with React, TypeScript, Vite and HTML5 Canvas, with no backend, no login and no accounts.

## The two looks

**Pocket** is a handheld that doesn't exist. Every screen of the game appears on its grey-green LCD. Pieces are told apart by dot patterns, as on monochrome handhelds. Moving pixels leave a faint afterimage, and cleared rows blink before they vanish. Its buttons really work: on a phone you play with the D-pad, A and B. On a computer you can click them or use the keyboard. In menus, A selects, B goes back and Start pauses. The sounds are chiptune bleeps.

**Toy box** is a tray of painted wooden blocks on a table. Each shape has its own matte paint with wood grain showing through. Blocks cast soft shadows, and the menu logo is spelled out in letter cubes. Cleared rows knock their blocks out of the tray, and the sounds are wooden knocks. At game over the paint wears off the stack.

### Sound and music

All audio is generated live in code with the Web Audio API. There are no sound files, so it works offline and adds nothing to download.

- **Music:** each look has an original in-game theme and a calmer menu theme. Pocket plays chiptune ("Pocket Change" and "Power On"). Toy box plays marimba, xylophone and music box ("Birch and Paint" and "Music Box"). The tempo rises with every level, a tension layer joins in when the stack nears the top, and pausing muffles the music as if it were in the next room.
- **19 sound effects per look:** moves, rotations, wall bumps, soft and hard drops, landing, line clears that climb in pitch on combos, level up, danger warning, pause and resume, game start, game over, a new-best fanfare, and menu move, select and back sounds.
- **Mixing:** sounds follow the piece across the board in stereo, repeated sounds vary slightly in pitch, Toy box plays in a small wooden room, and a soft limiter stops anything clipping. The two looks are matched in loudness.
- **Settings:** music and sound effects each have their own on/off switch and volume.

Both looks share the same game. Each look supplies its own board skin (`src/themes/<look>/skin.ts`), frame, stylesheet and sounds.

## Where it runs

Prismfall is built as **one shared game with a thin layer per platform**:

| Target      | Status  | Output       | How people get it                                  |
| ----------- | ------- | ------------ | -------------------------------------------------- |
| **Web**     | ✅ Live  | `dist/web/`  | [Play in the browser](https://animeshhembram.github.io/Blocks-Game-/), or install it as a PWA |
| **Desktop** | ✅ Live  | `release/`   | [Download the Windows installer](https://github.com/AnimeshHembram/Blocks-Game-/releases/latest/download/Prismfall-Setup-Windows.exe) or the portable `.exe` |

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

> **"Font files not found" when building?** The fonts are npm packages, so run `npm install` after pulling changes that add dependencies, then build again. The build stops on purpose rather than shipping the game without its fonts.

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

## Desktop app (Windows)

The desktop version is the same game in an [Electron](https://www.electronjs.org/) window. The shell lives in `desktop/` and the desktop platform layer in `src/platform/desktop/`.

| Script                 | What it does                                                        |
| ---------------------- | ------------------------------------------------------------------- |
| `npm run desktop`      | Build the desktop target and open it in an Electron window          |
| `npm run build:desktop`| Build the game for desktop into `dist/desktop/`                     |
| `npm run package:win`  | Build the Windows installer + portable `.exe` into `release/` (run on Windows) |

**What desktop adds:** native fullscreen (Settings, **F11** or **Alt+Enter**), a **Quit** button, a remembered window size, position and fullscreen, one running copy at a time, and fully offline play. The game page runs sandboxed with no Node.js access. It only gets the small bridge in `desktop/preload.cjs`.

### Releasing a new version

Releases are built automatically by [`.github/workflows/release-desktop.yml`](.github/workflows/release-desktop.yml) on a Windows runner:

```bash
npm version patch        # 1.1.0 → 1.1.1 for fixes (use "minor" for new features): updates package.json and creates the tag
git push --follow-tags   # pushing the tag builds the .exe files and publishes the release
```

Pushing to `main` updates the web version straight away. The Windows download only changes when you push a new version tag. The files keep fixed names (`Prismfall-Setup-Windows.exe`, `Prismfall-Portable-Windows.exe`), so the download links in this README always point to the newest release.

## Project structure

```
src/
  game/                  SHARED — framework-free game core
    engine.ts            Rules: movement, rotation + wall kicks, gravity, lock delay,
                         line clears, scoring, levels, game over. Emits events.
    pieces.ts            Shape matrices, pre-computed rotations, kick tables
    randomizer.ts        7-bag randomizer
    renderer.ts          Canvas renderer: timing, tweens and effects; asks the look's skin how to draw
    input.ts             Keyboard + touch → actions, with DAS/ARR auto-repeat
    controller.ts        Owns the requestAnimationFrame loop
    audio/               Sound engine: mixer and limiter, synth voices (pulse, noise, struck wood),
                         19 effects per look, original music and a lookahead sequencer
    storage.ts           Settings + records, saved through the platform's store
    constants.ts         Board size, timings, scoring
    engine.test.ts       Unit tests for the rules
  screens/ components/   SHARED — React UI (menu, settings, game, overlays, on-screen key buttons)
  styles/                SHARED — fonts.ts (font files imported from npm and embedded) and base layout
  themes/                The two looks: theme registry, board skins (canvas drawing),
    pocket/ toy/         frames (device / tabletop), stylesheets
  platform/              PER-PLATFORM layer
    types.ts             The Platform interface every target implements
    PlatformContext.tsx  usePlatform() hook for UI code
    shared/              Helpers used by more than one platform (localStorage store)
    web/                 Web: PWA install prompt, service worker, Fullscreen API
    desktop/             Desktop: native fullscreen + quit via the Electron bridge
  main.tsx               Entry: loads `@platform`, configures storage, renders the app
desktop/                 Electron shell: main.cjs (window), preload.cjs (safe bridge), resources/ (app icons)
public/                  Static files copied into the build (manifest, icons)
docs/screenshots/        Images used in this README
index.html               Vite entry (+ redirect to dist/web when opened directly)
vite.config.ts           Target selection, single-file inlining, service-worker generation
dist/web/                Built web app (single index.html + sw.js + manifest + icons)
.github/workflows/       deploy-web.yml (GitHub Pages) · release-desktop.yml (Windows installer)
```

### How platforms plug in

- **The shared code never touches platform APIs.** Saving data, installing, fullscreen and quitting all go through the `Platform` interface in `src/platform/types.ts`. UI code gets it from `usePlatform()`.
- **Features show up only where they exist.** `install`, `fullscreen` and `quit` are optional. The menu shows **Install app** only when the platform can install itself, and a **Quit** button only when it can close itself (desktop). Settings shows **Fullscreen** only when it's supported.
- **The target is picked at build time.** `vite build --mode <target>` points the `@platform` alias at `src/platform/<target>/` and writes to `dist/<target>/`. Per-target build options, such as whether to generate a service worker, live in the `TARGETS` table in `vite.config.ts`.
- **Adding a target** means adding `src/platform/<target>/index.ts` that exports a `Platform`, an entry in `TARGETS`, and a `build:<target>` script.

### Architecture notes

- **Logic and rendering are separate.** `GameEngine` is plain TypeScript, advanced with `update(dt)`, and reports what happened through events. The renderer reads engine state each frame and never changes it.
- **React doesn't re-render during play.** The canvas loop runs outside React. Components only update when HUD text changes.
- **Looks are skins, not forks.** The engine stays on whole grid cells. Each look's skin decides how things are drawn and which effects apply: snapping moves and an LCD afterimage for Pocket; eased moves, rotation tweens, tumbling blocks and rows dropping into place for Toy box.
- **Offline (web).** The service worker precaches every built file. Its cache version comes from the file contents, so each new build replaces the old cache.

## Gameplay details

- 10 × 20 board, plus 2 hidden spawn rows
- Seven shapes dealt by a 7-bag randomizer, each with its own paint (Toy box) or dot pattern (Pocket)
- Rotation in both directions, with wall kicks
- Landing guide showing where the piece will fall (can be turned off), and a next-piece preview
- Lock delay of 500 ms. Moving or rotating resets it, up to 15 times per piece.
- Score: 100 / 300 / 500 / 800 × level for 1–4 lines, plus 1 point per soft-dropped row and 2 per hard-dropped row
- Level goes up every 10 lines, and the fall speed follows a curve that gets faster each level
- Settings: look, music and music volume, sound effects and effects volume, landing guide, extra animations, grid, starting level, and fullscreen where supported
- Records (best score, most lines, top level, games played) are saved on the device
- Auto-pauses when the tab is hidden, and respects `prefers-reduced-motion`

## Versions

| Version | What changed |
| --- | --- |
| [1.2.0](https://github.com/AnimeshHembram/Blocks-Game-/releases/tag/v1.2.0) | Original music and 19 sound effects per look. The Windows app now has the new design. Fonts are checked at build time. |
| [1.1.0](https://github.com/AnimeshHembram/Blocks-Game-/releases/tag/v1.1.0) | New design with two looks, Pocket and Toy box (web). Its Windows installer was built from the earlier code by mistake; use 1.2.0. |
| [1.0.1](https://github.com/AnimeshHembram/Blocks-Game-/releases/tag/v1.0.1) | Maintenance release: build pipeline update, no changes to the game |
| [1.0.0](https://github.com/AnimeshHembram/Blocks-Game-/releases/tag/v1.0.0) | First release: web app and Windows desktop app |

## Credits

Fonts are bundled with the game and used under the [SIL Open Font License](https://openfontlicense.org/):

- [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) by Stefie Justprince
- [DSEG7](https://github.com/keshikan/DSEG) by Keshikan
- [Alfa Slab One](https://fonts.google.com/specimen/Alfa+Slab+One) by JM Solé
- [Nunito](https://fonts.google.com/specimen/Nunito) by Vernon Adams

All music and sound effects are original and generated in code. All artwork is drawn in code or made for this project.
