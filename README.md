# Chess vs AI

A production-grade chess app in vanilla JavaScript — no framework, no runtime dependencies for the UI. Play White against a minimax engine that runs in a Web Worker, so the board stays responsive while it thinks.

![Board and side panel](docs/screenshot.png)

## Features

- **Play vs the engine** — minimax with alpha-beta pruning, piece-square tables, quiescence search and iterative deepening under a time budget. Runs in a Web Worker; a failed worker falls back to the synchronous engine instead of hanging.
- **Three strengths** — Easy / Normal / Hard map to search depth 1–3 and time budgets. The choice persists.
- **Two ways to move** — click a piece then a square, or drag with mouse, pen or touch. Legal targets are highlighted as dots; captures get rings.
- **Full rules** via [chess.js](https://github.com/jhlywa/chess.js) 0.10.3 — castling, en passant, promotion (with a picker), check, checkmate, stalemate and draw detection.
- **Undo, new game, flip board, hint** — hint asks the engine for the best move for you.
- **Live evaluation bar** — the current score in pawns, White-positive.
- **Export** — copy the current position as FEN or the game as PGN.
- **Sound, theme, preferences** — persisted in `localStorage` (`chess-fen`, `chess-sound`, `chess-difficulty`), so a reload restores the game, including a pending engine reply.
- **SVG pieces on a fluid board** that scales from phone to desktop.
- **Accessible by default** — ARIA grid with row/gridcell structure, roving tabindex, arrow-key navigation that follows board flip, spoken square labels, `aria-live` status, a focus-trapped promotion dialog, WCAG AA contrast on all three themes, and `prefers-reduced-motion` support.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Production build into `dist/` |
| `npm run lint` | ESLint over the source |
| `npm run format` | Prettier over source and tests |
| `npm test` | Move-generation perft plus the Playwright suite |
| `npm run perft` | Fast perft gate (depth 3 from the start position, plus a mid-game position) |
| `npm run perft:full` | Deep perft run (depth 4 = 197,281 nodes). Slow but exhaustive |

## Project layout

```
src/
  index.html          classic <script> tags, no bundler-specific syntax
  css/styles.css      tokens, themes, board, side panel
  js/
    constants.js      piece tables, PSTs, square/asset helpers
    ai.js             synchronous engine (fallback + worker core)
    ai.worker.js      Web Worker wrapper around chess.js + search
    aiClient.js       worker lifecycle, promise API, timeout handling
    gameState.js      game instance, localStorage load/save
    animator.js       piece-move animation
    ui.js             status text and captured-piece lists
    renderer.js       square + piece DOM
    controller.js     selection, pointer drag, promotion, AI turn
    sound.js          move/capture/check cues with a mute toggle
    app.js            wiring, controls, init
  vendor/chess.js     UMD build, loaded by page and worker
  assets/pieces/      wP.svg … bK.svg
test/perft.js         move-generator verification
tests/e2e/            Playwright specs
docs/                 plan, spec, screenshot
```

## Testing

```bash
npm run perft                          # node, seconds
npx playwright install chromium        # once
npm test                               # perft + 20 e2e tests
CI=1 npx playwright test               # same suite on chromium, firefox, webkit, mobile
```

The e2e suite covers drag and click moves, illegal-drop snap-back, undo, preference persistence across reload, the eval bar, promotion, worker readiness and reply, cancelling an in-flight search, board flip, piece asset loading, FEN copy, the ARIA grid structure, keyboard-only play, and reduced-motion behaviour.

## Deploying

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`: install, lint, perft, Playwright, `vite build`, then upload `dist/`.

To host elsewhere, run `npm run build` and serve `dist/` as static files. `base: "./"` in `vite.config.js` keeps all asset URLs relative, so the build works from any path. The build copies `js/`, `vendor/` and `assets/` into `dist/` verbatim because the page loads classic scripts by relative path.

The Vite warnings about `<script>` without `type="module"` are expected: the app intentionally ships classic scripts so it also runs from `file://`.

## Notes on the engine

- `makeAIMove` never rejects; failures are logged and surfaced in the status line.
- Depth is clamped to 1–4 and the time budget to 50–2000 ms inside the worker, so a tampered `localStorage` value cannot stall the page.
- Search aborts every 512 nodes when the deadline passes, so the UI receives a move even on a slow device.

## License

MIT
