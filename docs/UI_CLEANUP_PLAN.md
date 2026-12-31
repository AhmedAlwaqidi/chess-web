# UI Cleanup & Mobile-First Plan — Chess Web

**Branch:** `style/responsive-ui`
**Supersedes:** `docs/UI_IMPLEMENTATION_PLAN.md` Steps 5 (eval bar + move list) and 6 (captured tray) where they conflict; everything else stands.
**Scope:** remove features, restructure layout mobile-first, fix coordinates, restyle captured tray. No chess rules, AI, or persistence changes.

## Constraints (unchanged from the prior plan)

1. Never rename or remove IDs still in use: `board`, `status`, `turnDot`, `turnText`, `capturedWhite`, `capturedBlack`, `hintBtn`, `newGameBtn`, `flipBtn`, `themeToggleBtn`, `soundToggleBtn`, `depthSelect`, `depthLabel`, `undoBtn`, `promoModal`, `promoChoices`, plus `toast`, `turnText`.
2. Keep `#board` ARIA contract: `role="grid"`, 8 `[role="row"]`, 64 `[role="gridcell"]`, one `[tabindex="0"]`, `aria-label` "white at the bottom" / "black at the bottom".
3. Keep `#soundToggleBtn` text `Sound: On` / `Sound: Off`.
4. Classic scripts on `window.ChessApp`; do not touch `src/vendor/` or `src/js/ai*.js`.
5. `npm run lint`, `npx playwright test`, `npm run build` green after every step.

---

## Step 1 — Remove the Moves section

**Files:** `src/index.html`, `src/js/ui.js`, `src/js/renderer.js`, `src/css/styles.css`

1. HTML: delete the `<section class="rail-group">` containing "Moves" and `<ol class="move-list" id="moveList">`.
2. `ui.js`: delete the whole `App.updateMoveList` function.
3. `renderer.js`: delete the `App.updateMoveList();` call in `renderBoard`.
4. CSS: delete `.move-list`, `.move-list li`, `.move-list li.current`, `.move-num`, `.move-san`, and the dead `.move-white, .move-black` rules.

**Verify:** no `moveList` string remains (`rg -n moveList src`); page renders; tests pass.

## Step 2 — Remove Eval, FEN, PGN from UI and code

**Files:** `src/index.html`, `src/js/ui.js`, `src/js/renderer.js`, `src/js/app.js`, `src/css/styles.css`, `tests/e2e/game.spec.js`

1. HTML: delete `#evalBox`, `#evalBar` (`evalFill`, `evalMark`), `#copyFenBtn`, `#copyPgnBtn`. Keep the Eval `<section>` only if it still holds `#hintBtn`; rename its label from "Eval" to "Hint" (or move `#hintBtn` into its own rail group; keep the `hint-row` wrapper or replace with `controls` class).
2. `ui.js`: delete `App.updateEval`. In `App.updateStatus`/`updateControls` do nothing that references `evalBox`.
3. `renderer.js`: delete the `App.updateEval();` call.
4. `app.js`: delete the `copyFenBtn` and `copyPgnBtn` click listeners. Keep `#hintBtn` listener. Keep `App.toast` (still used by nothing else? if no caller remains, delete `App.toast` and `#toast` from HTML too; check with `rg -n "App.toast" src`).
5. CSS: delete `.eval-box`, `.eval-bar`, `.eval-fill`, `.eval-mark`, `.hint-row` (if unused), `#toast` rules if toast is removed.
6. Tests: delete the `eval updates after a move` test and the `copy FEN puts the current position on the clipboard` test in `tests/e2e/game.spec.js` (they assert removed features). Leave every other test untouched.

**Verify:** `rg -n "evalBox|evalBar|copyFenBtn|copyPgnBtn|updateEval" src` returns nothing; `npx playwright test` passes with the two tests removed (18 remaining).

## Step 3 — Mobile-first layout with hidden controls

**Files:** `src/index.html`, `src/css/styles.css`, `src/js/app.js`

1. **Base CSS is the phone layout.** Single column, no media query needed. Desktop rules move into `@media (min-width: 960px)`. Convert the existing `@media (max-width: 960px)` and `(max-width: 700px)` blocks by inverting them: phone rules at top level, desktop overrides inside `min-width`.
   - Phone: `body { padding: var(--space-3) }`, `.container` one column, `--board-size: min(100vw - 24px, 100vh - header, 560px)`, rail hidden unless open.
   - Desktop (`min-width: 960px`): two-column grid `minmax(0, auto) 320px`, rail visible inline, `--board-size: min(92vw, calc(100vh - 180px), 640px)`.
2. **Header gets a Menu button.** Add `<button class="btn btn-icon" id="menuBtn" aria-expanded="false" aria-controls="sideRail" aria-label="Show controls">` with an inline SVG menu icon (2px stroke, `currentColor`, 20px). Place it in `.header` next to the turn pill. Button is hidden on desktop (`display: none` inside `min-width: 960px`).
3. **Rail becomes a drawer on phone.** Give `<aside class="rail">` `id="sideRail"`. Phone base: `position: fixed; inset: auto 0 0 0; max-height: 80vh; transform: translateY(100%); transition: transform 180ms ease; z-index: 40; border-radius: var(--radius-lg) var(--radius-lg) 0 0; overflow-y: auto`. Add `.rail.open { transform: translateY(0) }`. Add a scrim `<div class="rail-scrim" id="railScrim">` that fades in behind it and closes on click.
   - Desktop: `position: static; transform: none; max-height: min(100vh - 48px, 760px); border-radius: var(--radius-md)`; scrim `display: none`.
4. **Toggle logic in `app.js`:** `menuBtn` click flips `open` on rail, `aria-expanded`, and `App.state.railOpen`. `railScrim` click and `Escape` close it. Do not touch game logic. When a control inside the rail is used on phone, close the drawer (New Game, Flip, Theme, Sound, Undo) except `#depthSelect` and `#hintBtn` which keep it open.
5. With controls hidden, the board gets the full viewport: remove the old sticky `.sheet` block at `max-width: 700px` and its `backdrop-filter`.
6. Keep reduced-motion and reduced-transparency blocks last; in reduced-motion the drawer uses no transform transition.

**Verify:** at 360x640 the board is visible with no scroll and controls are hidden behind Menu; Menu opens/closes drawer and scrim; Escape closes; at 1024px rail is always visible and Menu button is gone; all tests pass.

## Step 4 — Coordinates inside the squares

**Files:** `src/js/renderer.js`, `src/css/styles.css`, `src/index.html`

1. Remove `<div class="coord coord-file" id="coordFile">` and `<div class="coord coord-rank" id="coordRank">` from `.board-wrap` in `index.html`, and delete the block in `renderBoard` that fills them.
2. In the square loop of `renderBoard`, after `sq.dataset`, add inline labels using the already-computed visual indices `vr`/`vc`:
   - File letter on the bottom visual rank (`vr === 7`): `App.FILES[dc]` (use `dc` so it follows flip, same as current `af = flipped ? reversed : FILES`).
   - Rank number on the left visual column (`vc === 0`): `String(8 - dr)`.
   - Create `<span class="sq-coord sq-coord-file">a</span>` and `<span class="sq-coord sq-coord-rank">1</span>`. They are `aria-hidden="true"`; square `aria-label` already carries the name.
3. CSS: `.sq-coord { position:absolute; font-size: calc(var(--square-size) * 0.16); font-weight: 600; line-height: 1; pointer-events: none; z-index: 2 }`, `.sq-coord-file { bottom: 3px; right: 4px }`, `.sq-coord-rank { top: 3px; left: 4px }`. Color: use `--square-dark` text on light squares and `--square-light` text on dark squares, or a semi-opaque neutral with `text-shadow`; pick one and state it in a CSS comment. Coord color must hit 3:1 against the square it sits on.
4. Delete the old `.coord`, `.coord-file`, `.coord-rank` rules.

**Verify:** letters a-h on bottom rank, numbers 1-8 on left column, all inside their squares; flip reverses both and puts them on the new bottom/left; no overlap with pieces at 360px width; tests that check square `aria-label` still pass.

## Step 5 — Modern captured tray

**Files:** `src/index.html`, `src/js/ui.js`, `src/css/styles.css`

1. **One tray, not two rows.** Replace `.captured-row` with a compact bar sitting directly under the board, outside the rail: `<div class="material-bar" aria-label="Captured pieces">` containing two `.tray` blocks (`#capturedWhite`, `#capturedBlack`), each with a tiny color dot and an optional material advantage pill `<span class="material-diff" id="materialDiff"></span>`. Keep both IDs on the `.tray` elements. Move this block out of `<aside class="rail">` into `.board-col` right after `.board-wrap` so it is always visible with controls hidden.
2. **`ui.js` rendering:** keep `App.pieceAsset(t, "b")` / `("w")` in the trays, drop the `"none"` placeholder text and render empty tray as empty (CSS reserves height). Add advantage: sum `App.PIECE_VALUES` of white-captured minus black-captured; if non-zero, show `+<pawns>` in `#materialDiff` next to the leading side's tray. Remove the old `nonePlaceholder` function.
3. **CSS:** `.material-bar { display:flex; justify-content: space-between; align-items:center; gap: var(--space-3); padding: var(--space-2) var(--space-3); background: var(--surface-2); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); }`. `.tray { display:flex; align-items:center; flex-wrap: wrap; gap: 0; min-height: 22px; min-width: 0; }`. `.tray .piece { width: 22px; height: 22px; margin-left: -5px; filter: drop-shadow(0 1px 1px rgba(0,0,0,0.5)); opacity: 0.92 }`, `.tray .piece:first-child { margin-left: 0 }`. `.material-diff { font-family: var(--font-num); font-size: var(--text-xs); font-variant-numeric: tabular-nums; color: var(--accent-amber); padding: 1px 6px; border-radius: var(--radius-pill); background: var(--surface-3); margin-left: var(--space-2) }`.
4. Remove dead `.captured-row`, `.captured-side`, `.captured-none` rules, and the `captured` class rules or repurpose them.
5. Ensure the new bar sits above the fold at 360x640, does not grow taller than one line when all 15 pieces are captured (wrap inside `max-width: 45%` per tray or shrink pieces to 18px under 380px width).

**Verify:** board + material bar fit without scroll on 360x640; captured pieces appear on the correct side (white captures into white tray); advantage pill appears and updates after a capture and undo; flip does not swap trays (trays describe who captured, not board orientation); no `none` text remains; all tests pass.

---

## Final Gate

1. `npm run lint` clean.
2. `npm run perft` passes.
3. `npx playwright test` passes (18 tests after Step 2 deletions).
4. `npm run build` succeeds.
5. Manual at 360, 768, 1024, 1440px, both themes: no horizontal scroll; controls hidden on phone and reachable via Menu; coords correct upright and flipped; captured tray clean; focus visible on Menu, scrim-close, and drawer controls.

## File Touch Map

| File | Steps |
|---|---|
| `src/index.html` | 1, 2, 3, 4, 5 |
| `src/css/styles.css` | 1, 2, 3, 4, 5 |
| `src/js/renderer.js` | 1, 2, 4 |
| `src/js/ui.js` | 1, 2, 5 |
| `src/js/app.js` | 2, 3 |
| `tests/e2e/game.spec.js` | 2 |
