// App entry point: wires controls, starts the game, initial render.
// Loaded last (classic script) so all ChessApp modules are available.

(function (App) {
  "use strict";

  const boardEl = document.getElementById("board");

  App.initController(boardEl);

  // Delegated click handling (click-to-select, click-to-move).
  boardEl.addEventListener("click", (e) => {
    const sq = e.target.closest("[data-square]");
    if (!sq) return;
    // A click that ends a drag was already committed by the pointerup path.
    if (App.consumeDragClick()) return;
    const r = parseInt(sq.dataset.r, 10);
    const c = parseInt(sq.dataset.c, 10);
    App.handleSquareClick(r, c, sq.dataset.square);
  });

  // Keyboard play: arrows move focus, Enter/Space selects and confirms.
  boardEl.addEventListener("keydown", App.handleBoardKeyDown);

  // Pointer drag (mouse, pen, touch). Window-level move/up so a drag keeps
  // tracking when the pointer leaves the board.
  boardEl.addEventListener("pointerdown", App.handlePointerDown);
  window.addEventListener("pointermove", App.handlePointerMove);
  window.addEventListener("pointerup", App.handlePointerUp);
  window.addEventListener("pointercancel", App.handlePointerUp);

  document.getElementById("newGameBtn").addEventListener("click", () => {
    App.invalidateAI();
    App.cancelAIRequests();
    App.clearHintCache();
    App.reset();
    if (App.updateDifficultyUI) App.updateDifficultyUI();
    // Dismiss any open promotion dialog and drop its pending move.
    App.closePromotionDialog();
    App.renderBoard(boardEl);
  });
  document.getElementById("undoBtn").addEventListener("click", () => {
    // Outcome is decided before the render so a rejected undo is not silent.
    const undoable = App.undoMoves();
    App.renderBoard(boardEl);
    App.updateStatus();
    if (undoable) App.maybePrefetchHint();
  });

  document.getElementById("flipBtn").addEventListener("click", () => {
    App.state.flipped = !App.state.flipped;
    App.renderBoard(boardEl);
  });

  document.getElementById("themeToggleBtn").addEventListener("click", () => {
    const body = document.body;
    if (body.dataset.theme === "walnut") {
      body.dataset.theme = "slate";
    } else if (body.dataset.theme === "slate") {
      body.dataset.theme = "";
    } else {
      body.dataset.theme = "walnut";
    }
  });
  document.getElementById("depthSelect").addEventListener("change", (e) => {
    const depth = parseInt(e.target.value, 10);
    App.state.ai = new App.ChessAI(depth);
    App.saveDifficulty(depth);
    // Abandon any search still running for the previous strength.
    App.invalidateAI();
    App.updateStatus();
  });

  document.getElementById("soundToggleBtn").addEventListener("click", (e) => {
    App.setSoundOn(!App.state.soundOn);
    e.currentTarget.textContent = App.state.soundOn
      ? "Sound: On"
      : "Sound: Off";
  });

  document.getElementById("hintBtn").addEventListener("click", () => {
    App.showHint();
  });

  document.getElementById("copyFenBtn").addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(App.state.game.fen());
      e.target.textContent = "FEN copied";
    } catch (err) {
      e.target.textContent = "FEN err";
    }
    setTimeout(() => (e.target.textContent = "FEN"), 1500);
  });

  document.getElementById("copyPgnBtn").addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(App.state.game.pgn());
      e.target.textContent = "PGN copied";
    } catch (err) {
      e.target.textContent = "PGN err";
    }
    setTimeout(() => (e.target.textContent = "PGN"), 1500);
  });

  // Init: restore saved game + preferences if available, otherwise start fresh.
  const savedDifficulty = App.loadDifficulty ? App.loadDifficulty() : 3;
  App.state.ai = new App.ChessAI(savedDifficulty);
  if (App.updateDifficultyUI) App.updateDifficultyUI();
  if (App.loadSoundPref) App.loadSoundPref();
  const restored = App.loadGame();
  App.renderBoard(boardEl);
  if (restored) App.maybePrefetchHint();
  // A restored game can be saved with Black to move (reload mid-AI-turn);
  // resume so the game is not stuck waiting on nobody.
  if (
    restored &&
    App.state.game.turn() === "b" &&
    !App.state.game.game_over()
  ) {
    App.startAITurn();
  }
})(window.ChessApp);
