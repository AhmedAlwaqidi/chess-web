# UI/UX Modernization Plan — Chess Web

**Branch:** `style/responsive-ui`
**Mode:** Operate (the user is inside a task: playing a game vs AI). Precision and restraint beat spectacle.
**Skills governing this work:** `impeccable` (mode: Operate), `apple-design` (response, interruptibility, reduced motion), `frontend-design` (visual direction).
**Scope:** presentation only. No chess rules, AI strength, persistence, or game-flow logic changes unless a step names it explicitly.

---

## 1. Current State Audit

Facts taken from `src/index.html`, `src/css/styles.css`, `src/js/renderer.js`, `src/js/ui.js`, `src/js/app.js`.

| Area | Current | Problem |
|---|---|---|
| Layout | Flex row, board left, 290px panel right; 2 breakpoints (950px, 700px) | Panel is a stack of 4 boxed cards of equal weight; 290px is too narrow for a move list, too wide for chips |
| Tokens | ~10 CSS variables in `:root`, 2 themes via `[data-theme]` | No spacing scale, type scale, radius, elevation, or state tokens; colors hardcoded inside media/theme blocks |
| Typography | `"Segoe UI", Georgia, serif` | Serif fallback mixed with sans; 5 ad-hoc font sizes (11/12/13/15/20px); uppercase letterspaced panel titles on everything |
| Controls | `.btn` has hover + active only | No `:disabled`, no `aria-pressed` on toggles (Flip, Sound, Theme), no loading state on Hint; Undo/Hint stay clickable during AI turn |
| Eval | `#evalBox` plain text (`+0.3`) | Not a visual bar, no white/black split, no mate state |
| Captured | `ui.js` renders Unicode glyphs (`♕`) while board uses `img.piece` SVG | Two piece vocabularies; glyphs render differently per OS font |
| Coordinates | `.coord-file` / `.coord-rank` positioned outside the board | With `left:-18px` they clip on small viewports and overlap the board gap on the 950px breakpoint |
| Board frame | `border: 4px solid var(--accent-gold)` + hard shadow | Reads as a flat rectangle; no inner padding, no radius, no lift |
| Selection/move hints | `.selected` repaints background with `!important`; `.valid-move::after` is a fixed 20px dot; `.can-capture::after` fixed 54px ring | Dot and ring are not scaled to `--square-size`; on a 360px viewport (square ≈ 39px) the 54px ring overflows into neighbors |
| Modal | `.modal.active { display:flex }` | No enter/exit transition, no scrim blur; focus trap exists in `controller.js` (keep) |
| Copy buttons | Text swaps for 1500ms then resets | Works, but no shared feedback toast; a missed `setTimeout` race is possible if clicked twice |
| Duplicate selector | `.square.drag-over` defined twice (lines 115 and 154) | Second block's `outline` and `box-shadow` both apply; intent unclear |
| Motion | One slide animation in `animator.js` (220ms) | No reduced-motion handling for hover/active except a global 0.01ms override; no feedback on press for board squares |
| Tests coupled to UI | E2E `game.spec.js` asserts `#status`, `#undoBtn`, `#soundToggleBtn` text "Sound: Off", `#depthSelect` value, `#evalBox` text, `#promoModal`, `.promo-choice`, `.square[data-square]`, `img.piece`, `#board` ARIA roles, `#flipBtn`, `#newGameBtn`, `#copyFenBtn` | Any DOM or text rename here breaks ~20 tests. All IDs and class names below are kept unless a step says otherwise |

---

## 2. Design Direction (locked before code)

**THESIS.** A quiet tournament table: the board is the only thing with color and depth, and every control sits in a matte charcoal rail with one brass accent. Refuses the "wooden board + gold outline + gradient page" default that the current CSS already leans into.

**Physical scene.** Used at a desk, in a lit room, for 5 to 30 minutes at a time, dark theme first. That forces dark surfaces and a board that reads at a glance.

**Color strategy.** Restrained: two neutral layers (page ground, rail surface), one accent (brass `#c9a227` family already in use), plus semantic status colors. The board squares keep the classic warm light/dark pair because piece legibility depends on it.

**Own-world language.** Matte dark panels with 10px radius, 1px hairline borders, no drop shadows on panels (elevation lives only on the board), tight 4px spacing scale, buttons as filled rails with an active press scale.

**Tokens to add (`:root`, and overrides per `[data-theme]`):**

```
--space-1: 4px;  --space-2: 8px;  --space-3: 12px; --space-4: 16px;
--space-5: 20px; --space-6: 24px; --space-8: 32px;
--radius-sm: 6px; --radius-md: 10px; --radius-lg: 16px; --radius-pill: 999px;
--text-xs: 11px; --text-sm: 12px; --text-md: 14px; --text-lg: 16px;
--text-xl: 20px; --text-2xl: 26px;
--font-ui: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
--font-num: ui-monospace, "Cascadia Mono", "SF Mono", Menlo, monospace;
--surface-1: page ground; --surface-2: panel; --surface-3: raised control;
--border-subtle: rgba(255,255,255,0.08); --border-strong: rgba(255,255,255,0.16);
--state-hover, --state-active, --state-disabled-bg, --state-disabled-fg;
--shadow-board: 0 18px 40px rgba(0,0,0,0.45), 0 2px 0 rgba(255,255,255,0.04) inset;
```

**Typography.** One family (`--font-ui`), fixed rem scale, no clamp. Panel labels: sentence case, 12px, 600 weight, `letter-spacing: 0.02em`, muted. Eval number and move list: `--font-num` with `font-variant-numeric: tabular-nums` so digits do not jitter when the score changes.

**Motion grammar.** 120 to 180ms, ease-out, for state changes (hover, press, selection). One authored moment: the piece slide already in `animator.js` (keep, shorten to 180ms). Everything honors `prefers-reduced-motion` and `prefers-reduced-transparency`.

**What is explicitly out of scope.** Sound, AI search, persistence keys, promotion rules, keyboard navigation logic, and any new page or route. Do not add a framework, a font CDN, or an icon font: draw icons as inline SVG in one stroke weight (2px, `currentColor`).

---

## 3. Constraints the Agent Must Respect

1. **Never rename or remove** these IDs: `board`, `coordFile`, `coordRank`, `status`, `turnDot`, `turnText`, `capturedWhite`, `capturedBlack`, `evalBox`, `hintBtn`, `copyFenBtn`, `copyPgnBtn`, `newGameBtn`, `flipBtn`, `themeToggleBtn`, `soundToggleBtn`, `depthSelect`, `depthLabel`, `undoBtn`, `promoModal`, `promoChoices`.
2. **Keep** these selectors/behaviors for tests: `.square[data-square]`, `img.piece` inside a square, `.promo-choice`, `.board`, `#board` with `role="grid"`, 8 `[role="row"]`, 64 `[role="gridcell"]`, exactly one `#board [tabindex="0"]`, `#board` `aria-label` containing "white at the bottom" / "black at the bottom".
3. **Keep** the exact `#soundToggleBtn` text `Sound: On` / `Sound: Off` (test asserts it). Style it with an icon if you want, but the visible label text must stay.
4. **`#evalBox` text** stays the plain numeric form (`+0.3`, `-1.2`, `—`) so the existing test passes; put the visual bar in a new sibling element.
5. All scripts are classic scripts attached to `window.ChessApp`; load order in `src/index.html` matters. If you add a file, add its `<script>` after the modules it reads from.
6. Do not edit anything under `src/vendor/` or `src/js/ai*.js`.

---

## 4. Step-by-Step Implementation

Each step ends with a verification. Do not start step N+1 until step N is green.

### Step 1 — Token layer and base reset

**Files:** `src/css/styles.css`

1. Replace `:root` with the token block above, keeping the existing color variables (`--bg-deep`, `--bg-card`, `--accent-gold`, `--accent-amber`, `--text-primary`, `--text-muted`, `--focus-ring`, `--square-light`, `--square-dark`, `--highlight-*`) and mapping `--surface-1: var(--bg-deep)`, `--surface-2: var(--bg-card)`.
2. Add per-theme overrides for `[data-theme="walnut"]` and `[data-theme="slate"]` for `--surface-*`, `--border-*`, `--accent-*`. Keep the existing square colors per theme.
3. In `body`: set `font: 14px/1.5 var(--font-ui)`; remove the two `radial-gradient` background images; set `background: var(--surface-1)`.
4. Add `@media (prefers-reduced-motion: reduce)` and `@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)` blocks near the end of the file (after all theme rules) that replace translucent/hover effects with solid equivalents and disable transitions.

**Verify:** `npm run dev`, page loads with no console errors; both themes toggle; contrast of `--text-muted` on `--surface-2` is ≥ 4.5:1 (compute once with a contrast checker; adjust `--text-muted` if it fails).

### Step 2 — Page shell and layout

**Files:** `src/index.html`, `src/css/styles.css`

1. Restructure `.container` into a two-column CSS grid: `grid-template-columns: minmax(0, auto) 320px; gap: var(--space-6)`. Board wrapper is the first column and is vertically centered against the rail.
2. Add a compact header above the board: product title ("Chess") as an `<h1>` with `--text-xl`, and the turn indicator (`#turnDot` + `#turnText`) moved into a pill next to the title. **Keep** `#turnDot` and `#turnText` IDs. Remove the duplicate turn row from the status panel.
3. Replace the four `.panel` cards with one `.rail` section containing labeled groups separated by `--space-4` and a hairline `--border-subtle`. Group order: Status (`#status`), Eval, Controls, Captured. Panel titles become `<div class="rail-label">` in sentence case.
4. Put `#capturedWhite` and `#capturedBlack` on one row under a single "Captured" label, each with a side label ("White" / "Black") and a `min-height` that does not jump when pieces are added.
5. Board sizing: `--board-size: min(92vw, calc(100vh - 180px), 640px)` on desktop; below 960px stack to one column with the rail below the board and `--board-size: min(92vw, 560px)`.
6. Below 700px, move the Controls group into a sticky bottom bar (`.sheet`) with `position: sticky; bottom: 0` and a `backdrop-filter` scrim removed under `prefers-reduced-transparency`. Buttons there are 44px minimum touch targets.

**Verify:** at 360, 768, 1024, 1440px widths there is no horizontal scroll; board and rail never overlap; `npm run test` still passes (layout-only change).

### Step 3 — Board craft

**Files:** `src/css/styles.css`, `src/js/renderer.js`, `src/index.html`

1. Wrap the grid in the existing `.board-wrap` with a frame: give `.board-wrap` `padding: var(--space-2); background: var(--surface-2); border-radius: var(--radius-md); box-shadow: var(--shadow-board)` and remove `border` and `box-shadow` from `.board`.
2. Move coordinates inside the board: render `coordFile` and `coordRank` as absolutely positioned overlays inside `.board-wrap` (bottom and left edges respectively), colored for contrast against the adjacent squares, `font-size: calc(var(--square-size) * 0.16)`. Flip still reverses their text; do not change the flip logic in `renderer.js` beyond changing where the elements are placed.
3. Delete the duplicate `.square.drag-over` block (the one at line 154); keep one rule: `box-shadow: inset 0 0 0 3px var(--highlight-last)`.
4. Scale legal-move indicators to the square: `.valid-move::after { width: calc(var(--square-size) * 0.28); height: same; }` and `.can-capture::after { width: calc(var(--square-size) * 0.86); height: same; border-width: calc(var(--square-size) * 0.09); }`. Position both with `inset: 0; margin: auto` instead of relying on flex centering.
5. Selection state: replace `.square.selected { background: ... !important }` with a pseudo-element overlay `inset: 0; background: var(--highlight-select); mix-blend-mode: normal` so it does not fight `.light`/`.dark` specificity and removes the `!important`.
6. Check state: combine `box-shadow: inset 0 0 0 3px var(--highlight-check)` with a radial tint rather than replacing the background.
7. Square press feedback (Apple rule 1): `.square:active::before { content:""; position:absolute; inset:0; background: rgba(0,0,0,0.10); }` with `pointer-events:none`, removed when the square is empty or not the player's turn (guard with `.square.has-piece` and `.board.player-turn` classes added by the renderer).
8. Do not change piece asset paths (`App.pieceAsset`).

**Verify:** board renders cleanly at 360px and 1440px; indicators never overflow into neighbor squares; flipped board keeps coordinates correct; existing board E2E assertions pass.

### Step 4 — Controls: full state set

**Files:** `src/index.html`, `src/css/styles.css`, `src/js/app.js`, `src/js/controller.js`, `src/js/ui.js`

1. Button vocabulary: primary (`New Game`), secondary (`Flip`, `Theme`, `Sound`, `Undo`, `Hint`, `FEN`, `PGN`). Primary gets `background: var(--accent-gold); color: var(--surface-1)`. Secondary gets `background: var(--surface-3); color: var(--text-primary); border: 1px solid var(--border-subtle)`. All get `border-radius: var(--radius-sm)`, `min-height: 36px`, `padding: 0 var(--space-3)`, `transition: background 120ms ease, transform 100ms ease`, `:active { transform: scale(0.97) }`, `:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px }`.
2. Add `:disabled { opacity: 0.45; cursor: not-allowed; transform: none }`.
3. Add a small `setControlsDisabled({ undo, hint })` helper exported on `App` and call it in `ui.js`'s `App.updateStatus` (or a new `App.updateControls` called from there): `undoBtn` disabled when `game.history().length === 0` or `isAIThinking` or `game_over()`; `hintBtn` disabled when `isAIThinking` or `game_over()` or `game.turn() !== "w"`. Do not remove their click handlers.
4. Toggle buttons get `aria-pressed` maintained by the code that flips them: `flipBtn` (`aria-pressed = String(App.state.flipped)`), `soundToggleBtn` (`aria-pressed = String(App.state.soundOn)`), `themeToggleBtn` (`aria-pressed = String(Boolean(document.body.dataset.theme))`). Update the sites in `app.js` and `gameState.js` (`loadSoundPref`).
5. Hint loading state: while `showHint` awaits, set `hintBtn.disabled = true` and add `aria-busy="true"`; clear both in a `finally`. Keep the existing "Finding a hint..." status text because a test may read `#status`.
6. Copy feedback: replace the per-button `textContent` swap with a shared `App.toast(message)` that shows a small live-region element (new `<div id="toast" role="status" aria-live="polite">` in `index.html`, styled as a pill above the board). **Keep** the existing button text reset behavior inside `copyFenBtn`/`copyPgnBtn` handlers only if the test asserts the temporary text: check `tests/e2e/game.spec.js` lines 258-268 before changing; if the test only asserts that the clipboard contains the FEN, move the label swap into `App.toast` and leave the buttons alone.
7. Replace `<select id="depthSelect">` styling: match the secondary button surface, `border-radius: var(--radius-sm)`, `color-scheme: dark` so the native dropdown matches the theme.

**Verify:** Undo and Hint disable correctly at start of game, during AI thinking, and at game over; every button has visible hover, focus, active, and disabled states; `npm run test` green.

### Step 5 — Eval bar and move list

**Files:** `src/index.html`, `src/js/ui.js`, `src/css/styles.css`, `src/js/renderer.js`

1. Add under `#evalBox` a new `<div class="eval-bar" id="evalBar" role="img" aria-label="Evaluation 0.0"><div class="eval-fill" id="evalFill"></div><div class="eval-mark" id="evalMark"></div></div>`. Keep `#evalBox` text as-is; set `#evalBar`'s `aria-label` to the same numeric score so screen readers get it.
2. In `App.updateEval`, compute `clamp((score / 800 + 0.5) * 100, 2, 98)` as the white fill percentage and set `--eval-pct` on `.eval-bar` via `style.setProperty`. On `game_over()` or `—`, set the bar to 50% and remove the label text.
3. Move list: add `<ol class="move-list" id="moveList">` inside a new rail group titled "Moves". Populate in `ui.js` from `game.history()` in pairs (`1. e4 e5`), newest entry gets `.current`, list scrolls inside `max-height: 180px`. Do not make entries clickable (no review mode in scope).
4. Store the move list render in a new function `App.updateMoveList` and call it from `renderer.js`'s `renderBoard` next to `updateCaptured`.
5. Cap the rail's total height at `min(100vh - 48px, 760px)` with `overflow-y: auto` and a custom scrollbar colored from `--border-strong`/`--surface-3`.

**Verify:** eval bar tracks material after e2-e4 and a capture; move list updates after each ply and after undo; rail does not push the board off-screen at 768px height.

### Step 6 — Captured pieces use the SVG set

**Files:** `src/js/ui.js`, `src/css/styles.css`

1. In `App.updateCaptured`, replace the Unicode `<span class="piece black">` markup with `<img class="piece captured-piece" src="${App.pieceAsset(t, "b")}" alt="">` for pieces captured by white, and `App.pieceAsset(t, "w")` for pieces captured by black. Keep `#capturedWhite` / `#capturedBlack` containers and the `"none"` placeholder text.
2. Style `.captured .piece { width: 22px; height: 22px; opacity: 0.9; margin-left: -6px }` with `:first-child { margin-left: 0 }` so pieces overlap like a tray.
3. Remove now-unused `.captured .piece { font-size: ... }` and `@media` overrides for it.

**Verify:** captured tray shows SVG pieces matching the board; no Unicode glyph remains in the DOM; empty tray still renders "none".

### Step 7 — Modal and motion polish

**Files:** `src/css/styles.css`, `src/js/animator.js`

1. Promotion modal: `.modal` becomes `opacity: 0; visibility: hidden; transition: opacity 140ms ease` with `.modal.active { opacity: 1; visibility: visible }`. Scrim gets `backdrop-filter: blur(4px)` and `background: rgba(0,0,0,0.62)` (solid fallback under `prefers-reduced-transparency`). `.promo-choices` gets `border-radius: var(--radius-lg)`, `padding: var(--space-3)`, `gap: var(--space-2)`, and pieces 64px. Do not change the `.active` class toggling or the focus trap.
2. Under `prefers-reduced-motion: reduce`, the modal uses opacity only (already covered once the transform is removed; verify no `transform` remains on `.promo-choices`).
3. `animator.js`: shorten slide duration to 180ms and use `cubic-bezier(0.2, 0.8, 0.2, 1)`. Keep the reduced-motion early return.
4. Add `@starting-style` free transition for the eval bar fill width (`transition: width 180ms ease`) only.

**Verify:** promoting opens/closes smoothly and focus returns to the target square (existing test covers it); reduced-motion mode shows no slide or scale animation.

---

## 5. Final Verification Gate

Run in order, from the project root:

1. `npm run lint` — no new errors.
2. `npm run perft` — passes (no engine touched).
3. `npm run test` — Playwright suite green.
4. `npm run build` — succeeds.
5. Manual pass at 360, 768, 1024, 1440px in both themes, with a capture after `e2e4`, after a capture, during AI think, in check, after promotion, and at checkmate. Confirm: no horizontal scroll, no clipped coordinates, no indicator overflow, focus ring visible on every control, disabled buttons visually distinct.
6. Contrast check: all text ≥ 4.5:1 on `--surface-1` and `--surface-2` in all three themes.
7. Reduced-motion check: enable OS reduced motion, confirm piece slide and modal transitions are suppressed.

If any test fails because a UI text assertion changed (e.g. `#soundToggleBtn` label), revert that specific text change rather than editing the test.

---

## 6. File Touch Map

| File | Steps |
|---|---|
| `src/css/styles.css` | 1, 2, 3, 4, 5, 6, 7 |
| `src/index.html` | 2, 4, 5 |
| `src/js/ui.js` | 4, 5, 6 |
| `src/js/renderer.js` | 3, 5 |
| `src/js/app.js` | 4 |
| `src/js/controller.js` | 4 |
| `src/js/gameState.js` | 4 |
| `src/js/animator.js` | 7 |

---

## 7. Risks and Mitigations

- **E2E coupling.** ~20 assertions target IDs and visible strings. Mitigation: keep IDs and `Sound: On/Off` text; run `npm run test` after every step, not only at the end.
- **Coordinate overlays covering squares.** Mitigation: `pointer-events: none` on `.coord`, `z-index: 2`, and contrast chosen against the square beneath each edge.
- **Sticky bottom sheet hiding the board on short screens.** Mitigation: only enable the sticky bar below 700px; add `padding-bottom` equal to the bar height on `.container`.
- **Move list growing the rail past the viewport.** Mitigation: capped `max-height` with internal scroll.
- **Theme overrides leaking into reduced-transparency rules.** Mitigation: place reduced-transparency/contrast media blocks last in the stylesheet, after every theme block.
