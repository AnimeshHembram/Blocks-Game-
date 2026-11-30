# Prismfall

A neon falling-block puzzle game for the browser. Built with React, TypeScript, Vite and HTML5 Canvas, and installable as an offline-capable PWA. It has no backend, no login and no runtime dependencies beyond React.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script              | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Dev server with hot reload                     |
| `npm run build`     | Type-check + production build into `dist/`     |
| `npm run preview`   | Serve the production build locally             |
| `npm test`          | Run the game-engine unit tests (Vitest)        |
| `npm run typecheck` | TypeScript only                                |

> The service worker only runs in production builds. To test install and offline mode, run `npm run build && npm run preview`.

## Deploying

`npm run build` outputs a static site in `dist/`. Upload it to any static host: Netlify, Vercel, Cloudflare Pages, GitHub Pages or S3. Asset paths are relative (`base: './'`), so the build also works from a sub-path such as `username.github.io/prismfall/`. PWA install needs HTTPS, which all of these hosts provide.

## Controls

| Desktop      | Action                     |
| ------------ | -------------------------- |
| ← / →        | Move                       |
| ↓            | Soft drop                  |
| Space        | Hard drop                  |
| ↑ or X       | Rotate clockwise           |
| Z            | Rotate counter-clockwise   |
| P or Esc     | Pause / resume             |

On touch devices the board gets on-screen buttons. Holding left, right or down repeats the move. The layout adapts to portrait and landscape.

## Project structure

```
src/
  game/                 Framework-free game core
    engine.ts           Rules: movement, rotation + wall kicks, gravity, lock delay,
                        line clears, scoring, levels, game over. Emits events.
    pieces.ts           Shape matrices, pre-computed rotations, kick tables
    randomizer.ts       7-bag randomizer
    renderer.ts         Canvas renderer: sprite cache, tweens, particles, clear FX
    input.ts            Keyboard + touch → actions, with DAS/ARR auto-repeat
    controller.ts       Owns the requestAnimationFrame loop and wires it all together
    audio.ts            Synthesized Web Audio sound effects (no audio files)
    storage.ts          LocalStorage for settings and records
    constants.ts        Board size, palette, timings, scoring
    engine.test.ts      Unit tests for the rules
  screens/              Main menu, How to Play, Settings, Game
  components/           HUD cards, next preview, overlays, touch controls, logo
  styles/global.css     All styling (dark arcade theme, responsive layouts)
  pwa.ts                Service worker registration + install prompt
public/
  manifest.webmanifest  PWA manifest
  icons/                Original app icons (SVG + PNG, including maskable)
vite.config.ts          Includes a tiny plugin that generates sw.js with a precache list
```

### Architecture notes

- **Logic and rendering are separate.** `GameEngine` is plain TypeScript. It is advanced with `update(dt)` and reports what happened through events. The renderer reads engine state each frame and never changes it.
- **React doesn't re-render during play.** The canvas loop runs outside React. Components only update when HUD text changes (score, level, lines, next piece, status).
- **Smooth movement on a grid.** The engine stays on whole grid cells. The renderer eases the visible piece toward its real cell, animates rotations, and adds the landing flash, hard-drop trail, line-clear dissolve and particles.
- **Offline.** At build time the service worker precaches every emitted file. Page loads try the network first and fall back to the cached copy. Hashed assets are served cache-first.

## Gameplay details

- 10 × 20 board, plus 2 hidden spawn rows
- Seven shapes, each with its own colour, dealt by a 7-bag randomizer
- Rotation in both directions, with wall kicks
- Ghost piece (can be turned off), next queue of 3
- Lock delay of 500 ms. Moving or rotating resets it, up to 15 times per piece.
- Score: 100 / 300 / 500 / 800 × level for 1–4 lines, plus 1 point per soft-dropped row and 2 per hard-dropped row
- Level goes up every 10 lines, and the fall speed follows a curve that gets faster each level
- Settings: sound, volume, ghost piece, particles, grid lines, starting level
- Records (best score, most lines, top level, games played) are saved in LocalStorage
- Auto-pauses when the tab is hidden, and respects `prefers-reduced-motion`
