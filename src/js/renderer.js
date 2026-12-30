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
          const symbol =
            entry.color === "w"
              ? entry.type.toUpperCase()
              : entry.type.toLowerCase();
          piece.src = App.pieceAsset(entry.type, entry.color);
          piece.alt = symbol.toUpperCase();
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

    // Coordinate labels (files a-h, ranks 8-1).
    const fileEl = document.getElementById("coordFile");
    const rankEl = document.getElementById("coordRank");
    fileEl.innerHTML = "";
    rankEl.innerHTML = "";

    const af = App.state.flipped ? [...App.FILES].reverse() : App.FILES;
    const ar = App.state.flipped
      ? [1, 2, 3, 4, 5, 6, 7, 8]
      : [8, 7, 6, 5, 4, 3, 2, 1];

    af.forEach((f) => {
      const s = document.createElement("span");
      s.textContent = f;
      fileEl.appendChild(s);
    });
    ar.forEach((n) => {
      const s = document.createElement("span");
      s.textContent = n;
      rankEl.appendChild(s);
    });

    // Animate the most recently made move.
    if (hist.length > App.state.animatedPly) {
      App.state.animatedPly = hist.length;
      App.animateMove(hist[hist.length - 1]);
    }

    App.updateCaptured();
    App.updateStatus();
    App.updateEval();
    App.saveGame();
  };
})(window.ChessApp);
