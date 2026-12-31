// Side-panel rendering: status text and captured pieces.

(function (App) {
  "use strict";

  function countPieces(color) {
    const counts = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
    for (const row of App.state.game.board()) {
      for (const entry of row) {
        if (entry && entry.color === color) counts[entry.type]++;
      }
    }
    return counts;
  }

  App.updateCaptured = function () {
    const whiteCur = countPieces("w");
    const blackCur = countPieces("b");

    const whiteCaptured = [];
    const blackCaptured = [];
    for (const t of ["p", "n", "b", "r", "q"]) {
      for (let i = blackCur[t]; i < App.INITIAL_COUNTS[t]; i++)
        whiteCaptured.push(t);
      for (let i = whiteCur[t]; i < App.INITIAL_COUNTS[t]; i++)
        blackCaptured.push(t);
    }

    const whiteEl = document.getElementById("capturedWhite");
    const blackEl = document.getElementById("capturedBlack");
    whiteEl.innerHTML = whiteCaptured
      .map(
        (t) =>
          `<img class="piece captured-piece" src="${App.pieceAsset(t, "b")}" alt="">`
      )
      .join("");
    blackEl.innerHTML = blackCaptured
      .map(
        (t) =>
          `<img class="piece captured-piece" src="${App.pieceAsset(t, "w")}" alt="">`
      )
      .join("");

    // Material advantage: sum of PIECE_VALUES of white-captured minus
    // black-captured, shown next to the leading side's tray.
    const whiteScore = whiteCaptured.reduce(
      (s, t) => s + App.PIECE_VALUES[t],
      0
    );
    const blackScore = blackCaptured.reduce(
      (s, t) => s + App.PIECE_VALUES[t],
      0
    );
    const diff = whiteScore - blackScore;
    const diffEl = document.getElementById("materialDiff");
    if (diff === 0) {
      diffEl.textContent = "";
    } else if (diff > 0) {
      diffEl.textContent = "+" + (diff / 100).toFixed(1).replace(/\.0$/, "");
    } else {
      diffEl.textContent = "+" + (-diff / 100).toFixed(1).replace(/\.0$/, "");
    }
    diffEl.dataset.side = diff > 0 ? "white" : diff < 0 ? "black" : "";
  };

  App.setControlsDisabled = function (opts) {
    const undoBtn = document.getElementById("undoBtn");
    const hintBtn = document.getElementById("hintBtn");
    if (undoBtn) undoBtn.disabled = opts.undo;
    if (hintBtn) hintBtn.disabled = opts.hint;
  };

  App.updateStatus = function () {
    const game = App.state.game;
    const statusEl = document.getElementById("status");
    const dot = document.getElementById("turnDot");
    const text = document.getElementById("turnText");
    const turn = game.turn();

    dot.className = "turn-dot " + (turn === "w" ? "white-turn" : "black-turn");
    text.textContent = (turn === "w" ? "White" : "Black") + " to move";

    App.setControlsDisabled({
      undo:
        game.history().length === 0 ||
        App.state.isAIThinking ||
        game.game_over(),
      hint: App.state.isAIThinking || game.game_over() || turn !== "w",
    });

    if (game.game_over()) {
      if (game.in_checkmate()) {
        statusEl.textContent =
          "Checkmate! " + (turn === "w" ? "Black" : "White") + " wins.";
      } else if (game.in_stalemate()) {
        statusEl.textContent = "Stalemate - Draw.";
      } else if (game.in_threefold_repetition()) {
        statusEl.textContent = "Draw by repetition.";
      } else if (game.insufficient_material()) {
        statusEl.textContent = "Draw - insufficient material.";
      } else {
        statusEl.textContent = "Draw - 50-move rule.";
      }
    } else if (App.state.isAIThinking) {
      statusEl.textContent = "AI thinking...";
    } else if (game.in_check()) {
      statusEl.textContent = turn === "w" ? "You are in check!" : "Check!";
    } else if (turn === "w") {
      statusEl.textContent = "Your turn";
    } else {
      statusEl.textContent = "Black's move";
    }
  };
})(window.ChessApp);
