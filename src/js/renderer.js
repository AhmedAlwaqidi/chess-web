// Board rendering: squares, pieces, highlights, coordinates, and the latest move animation.

(function (App) {
  "use strict";

  App.renderBoard = function (boardEl) {
    const game = App.state.game;
    const inCheck = game.in_check();
    const checkColor = inCheck ? game.turn() : null;

    let lastFrom = null,
      lastTo = null;
    const hist = game.history({ verbose: true });
    if (hist.length) {
      const last = hist[hist.length - 1];
      lastFrom = last.from;
      lastTo = last.to;
    }

    // innerHTML below destroys the focused square, so remember whether the
    // board owned focus and put it back on the tracked square afterwards.
    const hadFocus = boardEl.contains(document.activeElement);
    boardEl.innerHTML = "";

    // The view rotates with the board, so the spoken orientation must follow.
    boardEl.setAttribute(
      "aria-label",
      App.state.flipped
        ? "Chess board, black at the bottom"
        : "Chess board, white at the bottom"
    );

    // Walk the visual grid (row-major, top-left first) and map each on-screen
    // position back to its board index so flipping actually reverses the view.
    for (let vr = 0; vr < 8; vr++) {
      // Rows exist so the ARIA grid gets the row > gridcell structure screen
      // readers expect. display:contents in CSS keeps the layout unchanged.
      const row = document.createElement("div");
      row.className = "board-row";
      row.setAttribute("role", "row");

      for (let vc = 0; vc < 8; vc++) {
        const dr = App.state.flipped ? 7 - vr : vr;
        const dc = App.state.flipped ? 7 - vc : vc;

        const sq = document.createElement("div");
        sq.className = "square " + ((dr + dc) % 2 === 0 ? "light" : "dark");

        const name = App.alg(dr, dc);
        sq.dataset.square = name;
        sq.dataset.r = dr;
        sq.dataset.c = dc;
        sq.setAttribute("role", "gridcell");
        // Grid indices describe DOM order, so they must follow the view and
        // not the board index: flipping reverses the grid but not the DOM.
        sq.setAttribute("aria-rowindex", String(vr + 1));
        sq.setAttribute("aria-colindex", String(vc + 1));
        // Roving tabindex: only the tracked square sits in the tab order.
        sq.tabIndex = name === App.state.focusSquare ? 0 : -1;

        const entry = game.board()[dr][dc];
        const isLegalTarget = App.state.legalTargets.some((m) => m.to === name);

        if (name === App.state.selected) sq.classList.add("selected");
        if (name === lastFrom || name === lastTo) sq.classList.add("last-move");
        if (entry && entry.color === game.turn()) {
          sq.classList.add("highlight-square");
        }
        if (entry && entry.type === "k" && entry.color === checkColor) {
          sq.classList.add("check");
        }

        if (entry) sq.classList.add("has-piece");

        // Inline square coordinates: file on bottom rank, rank on left column.
        if (vr === 7) {
          const fileSpan = document.createElement("span");
          fileSpan.className = "sq-coord sq-coord-file";
          fileSpan.textContent = App.FILES[dc];
          fileSpan.setAttribute("aria-hidden", "true");
          sq.appendChild(fileSpan);
        }
        if (vc === 0) {
          const rankSpan = document.createElement("span");
          rankSpan.className = "sq-coord sq-coord-rank";
          rankSpan.textContent = String(8 - dr);
          rankSpan.setAttribute("aria-hidden", "true");
          sq.appendChild(rankSpan);
        }

        if (isLegalTarget) {
          if (entry) sq.classList.add("can-capture");
          else sq.classList.add("valid-move");
        }

        // Spoken square name: "e4, white knight, selected, legal move".
        let label = name + ", ";
        label += entry
          ? (entry.color === "w" ? "white " : "black ") +
            App.PIECE_NAMES[entry.type]
          : "empty";
        if (name === App.state.selected) label += ", selected";
        if (entry && entry.type === "k" && entry.color === checkColor) {
          label += ", in check";
        }
        if (isLegalTarget) {
          label += entry ? ", capture available" : ", legal move";
        }
        sq.setAttribute("aria-label", label);

        if (entry) {
          // Not draggable=true: dragging is handled by pointer events on the
          // square; the piece stays pointer-events:none so e.target is a square.
          const piece = document.createElement("img");
          piece.draggable = false;
          piece.className =
            "piece " + (entry.color === "w" ? "white" : "black");
          const symbol = entry.type.toUpperCase();
          piece.src = App.pieceAsset(entry.type, entry.color);
          piece.alt = symbol;
          sq.appendChild(piece);
        }

        row.appendChild(sq);
      }

      boardEl.appendChild(row);
    }

    // Put keyboard focus back on the tracked square after the rebuild.
    if (hadFocus) {
      const focusEl = boardEl.querySelector(
        `[data-square="${App.state.focusSquare}"]`
      );
      if (focusEl) focusEl.focus();
    }

    // Animate the most recently made move.
    if (hist.length > App.state.animatedPly) {
      App.state.animatedPly = hist.length;
      App.animateMove(hist[hist.length - 1]);
    }

    boardEl.classList.toggle(
      "player-turn",
      !game.game_over() && game.turn() === "w" && !App.state.isAIThinking
    );

    App.updateCaptured();
    App.updateStatus();
    App.saveGame();
  };
})(window.ChessApp);
