# Chess Web — Production Implementation Plan

Target state: a polished, responsive, production-grade chess-vs-AI board with drag-and-drop, sound, persistence, eval bar, Web Worker AI, and accessibility. Rough effort: **2–3 weeks** (part-time). Each phase is a shippable checkpoint — stop and review after every phase.

Current stack: vanilla JS classic scripts, one CSS file, one HTML file, `vendor/chess.js`, ~762 LOC total. Branch: `restructure/separete-components`.

## Phase 0 — Foundations & tooling (1 day)

Goal: lock the build/test/review harness so every later phase has tests and CI gates.

| # | Step | Details |
|---|------|---------|
| 0.1 | Add `package.json` | Scripts: `dev` (Vite or plain static serve), `build`, `lint` (ESLint + Prettier), `test` (Playwright smoke), `perft`. Keep `index.html` and `css/styles.css` in `src/`, `js/` → `src/js/`, `vendor/chess.js` → `src/vendor/`. |
| 0.2 | Configure `.claude/settings.local.json` | Allowlist read-only tool calls (ls, rg, grep, cat, node, npm, npx) via `fewer-permission-prompts` skill. |
| 0.3 | Add a perft test harness | `test/perft.js`: runs chess.js move generation at depths 1–4 and asserts node counts for the initial position (depth 3 = 8902). Run under `npm test`. |
| 0.4 | Add ESLint + Prettier config | Enforce semicolons, double quotes, 2-space indent, no `var`. Lint all `src/js/**`. |
| 0.5 | Add Playwright smoke test | `tests/e2e/smoke.spec.js`: open page, make one legal move (e2→e4), assert AI replies and board still renders. |
| 0.6 | Git workflow | Branch `feature/production-chess` off `main`; one PR per phase; `ecc:code-review` on every PR (mandatory for JS changes). |

Verification: `npm run lint` clean; `npm run perft` passes; Playwright smoke green.

## Phase 1 — Visual jump: SVG pieces + fluid board + responsive layout (2–3 days)

Goal: board looks like a commercial product on any screen size.

| # | Step | Details |
|---|------|---------|
| 1.1 | Add SVG piece set | Use public-domain SVG pieces (e.g. Cburnett-style) in `src/assets/pieces/*.svg`, one file per piece (`wK.svg`, `bP.svg`, …). Replace `piece.textContent = App.PIECE_UNICODE[...]` in `js/renderer.js` with `<img src="...">` or inline SVG. Add `--piece-size` CSS var scaled to board size. |
| 1.2 | Fluid board sizing | Replace `grid-template-columns: repeat(8, 62px)` with `grid-template: repeat(8, 1fr) / repeat(8, 1fr)`; board width = `min(92vw, 72vh, 640px)`, height auto. Square font/icon scales via `--square-size: calc(var(--board-size) / 8)`. |
| 1.3 | Responsive layout | Board + side panel in one column on desktop; below 700px, side panel folds into a bottom sheet / collapsible drawer below the board. Replace single `@media (max-width: 950px)` with `@media (max-width: 700px)` etc. |
| 1.4 | Board themes + polish | Add 3 themes (Classic gold/brown, Walnut, Slate) via CSS variables on `[data-theme]`. Subtle board frame shadow, 8px spacing scale, one accent color (keep gold), `--focus-ring` style. |
| 1.5 | Piece shadows & hover | Piece `drop-shadow`, square hover tint (only when it's the player's turn and square has a piece), `pointer-events: none` on pieces so clicks pass to squares. |

Verification: board renders at 360px, 768px, 1440px widths without overflow; pieces crisp at all sizes; no horizontal scroll.

Skills to invoke: `ecc:ui-canvas` (mockup), `ecc:design-system` (spacing/color tokens), `ecc:a11y-architect` (contrast check), `ecc:code-review` (mandatory).

## Phase 2 — Interaction jump: drag-and-drop + click-click fallback + move dots (3–4 days)

Goal: the primary way to move feels like Lichess/Chess.com.

| # | Step | Details |
|---|------|---------|
| 2.1 | Drag-and-drop on pieces | Pointer events (`pointerdown`/`pointermove`/`pointerup`) on `.piece`. On drag start: clone piece into a floating overlay (`position: fixed`, `z-index: 50`), scale 1.15, `drop-shadow`. On `pointerup`: compute target square from `elementFromPoint`, validate against `state.legalTargets`, commit move, snap back if illegal. |
| 2.2 | Preserve click-click | Existing click flow stays as fallback: select square → legal-move dots appear → click target. Both paths call the same `App.doPlayerMove`. |
| 2.3 | Legal-move dots & capture rings | On square select: small filled dot on empty target squares, ring on enemy-occupied capture targets. Remove the old `.valid-move::after`/`.can-capture::after` pseudo blocks and replace with explicit elements for easier theming. |
| 2.4 | Last-move arrow + check pulse | Draw a subtle SVG arrow from `lastFrom` → `lastTo` over the board layer; checked king gets a pulsing red ring (`@keyframes pulse`). `prefers-reduced-motion` disables both. |
| 2.5 | Promotion during drag | If a pawn drag lands on the last rank, open the same promotion modal (or inline 4-choice row) before committing. |

Verification: drag a piece from e2 to e4 on desktop and mobile touch; illegal drag snaps back with `transform: translate(0,0)`; click-click still works; promotion triggers on drag to 8th/1st rank.

Skills to invoke: `ecc:a11y-architect` (focus management during drag), `ecc:code-review` (mandatory).

## Phase 3 — Product jump: sound, undo, difficulty, persistence (2–3 days)

Goal: app feels like a finished product, not a demo.

| # | Step | Details |
|---|------|---------|
| 3.1 | Sound engine | Tiny WebAudio synth (no external files): move (`~150ms sine`), capture (noise burst), castle (chime), check (low buzz), game-end (fanfare). `App.sound.play(type)`. Mute toggle button persisted in `localStorage`; respect user gesture (init AudioContext on first click). |
| 3.2 | Undo / takeback | Undo button removes last 2 plies (player + AI) via `game.undo()` ×2, re-renders, re-enables player turn. Disabled at game start / game over. |
| 3.3 | Difficulty levels | Replace raw depth select with named levels: Beginner (depth 1 + 40% random), Casual (depth 2 + 15% random), Club (depth 3), Strong (depth 4 + Worker). Map to `App.ChessAI` depth + randomness. |
| 3.4 | localStorage persistence | Save FEN + settings (theme, difficulty, color, sound, board flip) on every move; restore on load. `App.reset()` keeps settings. |
| 3.5 | Side selection & flip | Let user pick White or Black at New Game; `Flip` swaps board orientation mid-game. |

Verification: new game reloads last FEN after refresh; undo works after AI move; sound toggles persist; difficulty changes alter AI strength visibly.

Skills to invoke: `ecc:code-review` (mandatory).

## Phase 4 — Chess credibility: eval bar, hint, FEN/PGN (2 days)

Goal: serious chess-player features.

| # | Step | Details |
|---|------|---------|
| 4.1 | Evaluation bar | Horizontal bar (or number) driven by existing `App.ChessAI.evaluate()`: white advantage to the right. Update after every move. Show `+0.3`, `=`, `#` for mate. |
| 4.2 | Hint button | Runs AI one ply for the player's side, draws an arrow from suggested `from → to`, highlights target square for 3 seconds. One hint per move, cooldown. |
| 4.3 | Move list (optional) | Two-column algebraic notation table, current move highlighted, clickable to jump back to that position (review mode). Only if UI budget allows. |
| 4.4 | FEN / PGN import-export | "Copy FEN" button, "Download PGN" button, "Load FEN" text input. Uses chess.js `fen()` / `pgn()`. |

Verification: eval bar flips sign after good/bad moves; hint arrow points to a legal best move; downloaded PGN is valid chess.js PGN.

Skills to invoke: `ecc:code-review` (mandatory).

## Phase 5 — Production credibility: Web Worker AI, tests, deploy (2–3 days)

Goal: engine doesn't freeze UI; app is deployable and tested.

| # | Step | Details |
|---|------|---------|
| 5.1 | Web Worker AI | Move `js/ai.js` minimax into `src/js/ai.worker.js`. Main thread posts `{fen, depth}`; worker returns `{move}`. Add iterative deepening with a time budget (default 800ms, max 2000ms) instead of fixed depth only. |
| 5.2 | Engine correctness fixes | Add transposition table (Zobrist or simple move-cache), quiescence search (capture-only extension at depth 0), king-safety + bishop-pair terms in `evaluate()`. Remove the silent `try/catch` fallback in `makeAIMove`; log errors to console + status UI. |
| 5.3 | Expand perft | Add perft depth 4 (initial position = 197,281 nodes) and one mid-game position; assert exact counts. |
| 5.4 | Playwright coverage | Add tests: illegal drag snaps back, undo restores FEN, sound toggle persists, eval bar updates, promotion modal works, Worker AI replies within budget. |
| 5.5 | Deploy config | `vercel.json` or GitHub Pages workflow; `npm run build` copies `src/` to `dist/`. Add `README.md` with screenshot, features, how to run. |
| 5.6 | Lighthouse audit | Run `lighthouse` (CI or local); target ≥ 90 performance, ≥ 95 accessibility. Fix blockers. |

Verification: `npm run build` succeeds; `npm test` (perft + e2e) green; AI at depth 4 does not block UI (>15fps during think); Lighthouse a11y ≥ 95.

Skills to invoke: `ecc:e2e-runner`, `ecc:build-error-resolver` (if build breaks), `ecc:code-review` (mandatory).

## Phase 6 — Accessibility & final polish (1–2 days)

| # | Step | Details |
|---|------|---------|
| 6.1 | Keyboard navigation | Arrow keys move focus between squares (`aria-label: "e4, white knight"`), Enter/Space selects and confirms target. Visible `:focus-visible` ring on squares. |
| 6.2 | ARIA & roles | `role="grid"` on board, `aria-roledescription`, live region for status announcements (`aria-live="polite"`), promotion modal traps focus. |
| 6.3 | Contrast audit | Verify all text meets WCAG AA (4.5:1) on every theme; fix `--text-muted` if needed. |
| 6.4 | Final QA pass | Test on Chrome, Firefox, Safari (or Playwright all three); mobile touch; `prefers-reduced-motion`; print styles not needed. |

Verification: keyboard-only can complete a full game vs AI; screen-reader announcements present; no WCAG AA contrast failures.

Skills to invoke: `ecc:a11y-architect`, `ecc:code-review` (mandatory).

---

## Skill checklist (to invoke during implementation)

| Skill | When |
|-------|------|
| `ecc:code-reviewer` / `/code-review` | Mandatory on every code change/PR (JS project) |
| `ecc:design-system` | Phase 1 (tokens, spacing, themes) |
| `ecc:ui-canvas` | Phase 1 (board/side-panel mockup before CSS) |
| `ecc:a11y-architect` | Phases 2, 6 (focus, ARIA, contrast) |
| `ecc:e2e-runner` | Phase 5 (Playwright tests) |
| `ecc:build-error-resolver` | Phase 5 (if Vite/build breaks) |
| `ecc:typescript-reviewer` | Optional lint help if migrating to TS later |
| `ecc:security-review` | Phase 4 (FEN/PGN input sanitization — low risk, localStorage only) |

## How to hand off to another agent

Give the agent: this PLAN.md, the current repo state (vanilla JS, ~762 LOC), one phase at a time, and the instruction to run `/code-review` after each step. Do not start Phase N+1 until Phase N exits green (lint + perft + smoke test + manual check).
