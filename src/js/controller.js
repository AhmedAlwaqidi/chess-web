// Interaction controller: click handling, player moves, promotion dialog, AI turn.

(function (App) {
  "use strict";

  let boardEl = null;
  // Bumped whenever the position is replaced, so stale AI replies are discarded.
  let aiGeneration = 0;

  App.initController = function (el) {
    boardEl = el;
    promoModalEl = document.getElementById("promoModal");
    if (promoModalEl) {
      promoModalEl.addEventListener("keydown", onPromoKeyDown);
    }
  };

  // Promotion dialog: it is a modal dialog, so Tab stays inside it and Escape
  // cancels without promoting anything.
  let promoModalEl = null;
  let promoReturnSquare = null;

  function closePromotion() {
    if (!promoModalEl) return;
    promoModalEl.classList.remove("active");
    App.state.pendingPromotion = null;
    if (promoReturnSquare) App.setBoardFocus(promoReturnSquare);
    promoReturnSquare = null;
  }

  function onPromoKeyDown(e) {
    if (!promoModalEl || !promoModalEl.classList.contains("active")) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closePromotion();
      return;
    }
    if (e.key !== "Tab") return;
    const items = Array.from(promoModalEl.querySelectorAll(".promo-choice"));
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /** Lets other modules (New Game) dismiss the dialog without promoting. */
  App.closePromotionDialog = closePromotion;

  /**
   * Commit a completed drag from the current selection to `toName`. Shared by
   * the pointer drag path; illegal drops clear the selection so nothing is
   * left dangling.
   */
  App.completeDrag = function (toName) {
    const state = App.state;
    const from = state.selected;
    if (!from || !toName || from === toName) return;
    const target = state.legalTargets.find((m) => m.to === toName);
    if (target) {
      if (target.promotion) {
        state.pendingPromotion = { from, to: toName };
        App.showPromotionDialog();
        return;
      }
      App.doPlayerMove({ from, to: toName });
      return;
    }
    // Illegal drop: clear selection and repaint so nothing is left dangling.
    state.selected = null;
    state.legalTargets = [];
    App.renderBoard(boardEl);
  };

  /**
   * Moves the board's single tab stop to `name` and focuses it. Used by the
   * keyboard handler and after a modal closes, so no full repaint is needed.
   */
  App.setBoardFocus = function (name) {
    if (!name || !/^[a-h][1-8]$/.test(name)) return;
    App.state.focusSquare = name;
    if (!boardEl) return;
    boardEl.querySelectorAll("[data-square]").forEach((el) => {
      el.tabIndex = el.dataset.square === name ? 0 : -1;
    });
    const target = boardEl.querySelector(`[data-square="${name}"]`);
    if (target) target.focus();
  };

  /**
   * Keyboard navigation: arrows move the focus square, Enter/Space selects a
   * piece or confirms a move, Escape drops the selection.
   */
  App.handleBoardKeyDown = function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const sq = e.target.closest ? e.target.closest("[data-square]") : null;
    if (!sq) return;

    const state = App.state;
    // Up/down follow what is on screen, so flipping reverses their meaning.
    const screenDown = state.flipped ? 1 : -1;
    const lastFile = App.FILES.length - 1;
    // [file delta, rank delta] for every key that moves the focus square.
    const moves = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -screenDown],
      ArrowDown: [0, screenDown],
      Home: [-lastFile, 0],
      End: [lastFile, 0],
    };

    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      App.handleSquareClick(
        parseInt(sq.dataset.r, 10),
        parseInt(sq.dataset.c, 10),
        sq.dataset.square
      );
      return;
    }
    if (e.key === "Escape") {
      if (!state.selected) return;
      e.preventDefault();
      state.selected = null;
      state.legalTargets = [];
      App.renderBoard(boardEl);
      return;
    }

    const delta = moves[e.key];
    if (!delta) return;
    e.preventDefault();
    const [df, dr] = delta;
    const fileIndex = App.FILES.indexOf(sq.dataset.square[0]) + df;
    const rank = parseInt(sq.dataset.square[1], 10) + dr;
    if (fileIndex < 0 || fileIndex > 7 || rank < 1 || rank > 8) return;
    App.setBoardFocus(App.alg(8 - rank, fileIndex));
  };

  App.invalidateAI = function () {
    aiGeneration++;
    App.state.isAIThinking = false;
  };

  // Pointer-based drag. HTML5 drag-and-drop was a dead end here: pieces are
  // pointer-events:none and squares are not draggable, so no dragstart ever
  // fired, and it never worked on touch devices either. Pointer events cover
  // mouse, pen and touch with one code path.
  const DRAG_THRESHOLD_PX = 4;
  let drag = null;
  let suppressClick = false;

  function squareAtPoint(x, y) {
    const el = document.elementFromPoint(x, y);
    const sqEl = el && el.closest ? el.closest("[data-square]") : null;
    return sqEl ? sqEl.dataset.square : null;
  }

  App.handlePointerDown = function (e) {
    const state = App.state;
    const game = state.game;
    const sq = e.target.closest("[data-square]");
    if (!sq || e.button !== 0) return;

    const entry = game.get(sq.dataset.square);
    // Only the human (white) may drag, and only on their turn.
    if (
      state.isAIThinking ||
      game.turn() !== "w" ||
      game.game_over() ||
      !entry ||
      entry.color !== "w"
    ) {
      return;
    }

    drag = {
      from: sq.dataset.square,
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      active: false,
    };
  };

  App.handlePointerMove = function (e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const state = App.state;

    if (!drag.active) {
      const moved = Math.hypot(
        e.clientX - drag.startX,
        e.clientY - drag.startY
      );
      if (moved < DRAG_THRESHOLD_PX) return;
      // Past the threshold this is a drag, not a click: populate legal
      // targets exactly as clicking the piece would, then repaint.
      drag.active = true;
      state.selected = drag.from;
      const targets = state.game.moves({ square: drag.from, verbose: true });
      state.legalTargets = Array.isArray(targets) ? targets : [];
      App.renderBoard(boardEl);
      const fromEl = boardEl.querySelector(`[data-square="${drag.from}"]`);
      if (fromEl) fromEl.classList.add("dragging");
    }

    boardEl
      .querySelectorAll(".square.drag-over")
      .forEach((el) => el.classList.remove("drag-over"));
    const over = squareAtPoint(e.clientX, e.clientY);
    if (over && over !== drag.from) {
      const overEl = boardEl.querySelector(`[data-square="${over}"]`);
      if (overEl && App.state.legalTargets.some((m) => m.to === over)) {
        overEl.classList.add("drag-over");
      }
    }
  };

  App.handlePointerUp = function (e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const wasActive = drag.active;
    const from = drag.from;
    const to = squareAtPoint(e.clientX, e.clientY);
    drag = null;

    boardEl
      .querySelectorAll(".square.drag-over, .square.dragging")
      .forEach((el) => {
        el.classList.remove("drag-over", "dragging");
      });

    if (!wasActive) return; // plain click: the click handler selects the piece

    // The click that follows this pointerup belongs to the drag, not to a
    // second selection.
    suppressClick = true;
    if (to && to !== from) {
      App.completeDrag(to);
    } else {
      // Dropped back on the source or outside the board: keep the selection
      // visible instead of pretending a move happened.
      App.renderBoard(boardEl);
    }
  };

  /** True once, right after a drag, so the trailing click is not double-handled. */
  App.consumeDragClick = function () {
    if (!suppressClick) return false;
    suppressClick = false;
    return true;
  };

  App.handleSquareClick = function (r, c, name) {
    const state = App.state;
    const game = state.game;

    // Keep the board's single tab stop on the square the user just touched.
    state.focusSquare = name;

    if (state.isAIThinking || game.turn() !== "w" || game.game_over()) return;

    if (state.selected) {
      const target = state.legalTargets.find((m) => m.to === name);
      if (target) {
        if (target.promotion) {
          state.pendingPromotion = { from: state.selected, to: name };
          App.showPromotionDialog();
          return;
        }
        const from = state.selected;
        state.selected = null;
        state.legalTargets = [];
        App.doPlayerMove({ from, to: name });
        return;
      }
      const here = game.get(name);
      if (!here || here.color !== "w") {
        state.selected = null;
        state.legalTargets = [];
        App.renderBoard(boardEl);
        return;
      }
    }

    const piece = game.get(name);
    if (piece && piece.color === "w") {
      state.selected = name;
      const targets = game.moves({ square: name, verbose: true });
      state.legalTargets = Array.isArray(targets) ? targets : [];
    } else {
      state.selected = null;
      state.legalTargets = [];
    }
    App.renderBoard(boardEl);
  };

  App.doPlayerMove = function (moveObj) {
    const state = App.state;
    const game = state.game;

    game.move(moveObj);
    state.selected = null;
    state.legalTargets = [];

    App.renderBoard(boardEl);
    App.sound.play(moveObj, game);

    if (!game.game_over() && game.turn() === "b") App.startAITurn();

    return true;
  };

  /** Hands the turn to the engine. Safe to call repeatedly. */
  App.startAITurn = function () {
    if (typeof App.getBestMoveAsync !== "function") {
      throw new Error("aiClient.js must be loaded before controller.js");
    }
    const state = App.state;
    const game = state.game;
    if (
      state.isAIThinking ||
      !state.ai ||
      game.game_over() ||
      game.turn() !== "b"
    )
      return;
    state.isAIThinking = true;
    App.updateStatus();
    setTimeout(makeAIMove, 250);
  };

  App.showPromotionDialog = function () {
    const modal = document.getElementById("promoModal");
    const box = document.getElementById("promoChoices");
    const pending = App.state.pendingPromotion;
    promoReturnSquare = pending ? pending.to : App.state.focusSquare;
    modal.classList.add("active");
    box.innerHTML = "";

    const names = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" };
    const choices = [];
    ["q", "r", "b", "n"].forEach((p) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "promo-choice";
      el.setAttribute("aria-label", "Promote to " + names[p]);
      const img = document.createElement("img");
      img.className = "piece white";
      img.src = App.pieceAsset(p, "w");
      img.alt = "";
      el.appendChild(img);
      el.onclick = () => {
        const movePending = App.state.pendingPromotion;
        modal.classList.remove("active");
        App.state.pendingPromotion = null;
        promoReturnSquare = movePending ? movePending.to : null;
        if (!movePending) return;
        App.state.focusSquare = movePending.to;
        App.doPlayerMove({
          from: movePending.from,
          to: movePending.to,
          promotion: p,
        });
        App.setBoardFocus(movePending.to);
      };
      choices.push(el);
      box.appendChild(el);
    });
    if (choices.length) choices[0].focus();
  };

  function reportAIError(err) {
    console.error("AI move failed:", err);
    const statusEl = document.getElementById("status");
    if (statusEl) statusEl.textContent = "AI error - try New Game.";
  }

  async function makeAIMove() {
    const state = App.state;
    const game = state.game;
    const ai = state.ai;
    if (!ai || game.game_over() || game.turn() !== "b") {
      state.isAIThinking = false;
      App.renderBoard(boardEl);
      return;
    }

    const generation = aiGeneration;
    let chosen = null;
    try {
      chosen = await App.getBestMoveAsync(game.fen(), ai.depth);
    } catch (err) {
      reportAIError(err);
    }

    // Position changed (undo/new game) while the engine was working.
    if (generation !== aiGeneration || state.ai !== ai) return;
    if (!chosen) {
      state.isAIThinking = false;
      reportAIError(new Error("engine returned no move"));
      App.renderBoard(boardEl);
      return;
    }

    try {
      game.move(chosen);
    } catch (err) {
      state.isAIThinking = false;
      reportAIError(err);
      App.renderBoard(boardEl);
      return;
    }

    state.isAIThinking = false;
    App.renderBoard(boardEl);
    App.sound.play(null, game);
    App.saveGame();
    App.maybePrefetchHint();
  }

  // Hint results are cached per FEN so repeated presses are instant and a
  // background prefetch can hide the search latency entirely.
  const hintCache = new Map();
  let hintRequest = null;

  function paintHint(best) {
    const fromSq = boardEl.querySelector(`[data-square="${best.from}"]`);
    const toSq = boardEl.querySelector(`[data-square="${best.to}"]`);
    if (fromSq) fromSq.classList.add("hint-from");
    if (toSq) toSq.classList.add("hint-to");
    setTimeout(() => {
      if (fromSq) fromSq.classList.remove("hint-from");
      if (toSq) toSq.classList.remove("hint-to");
    }, 1500);
  }

  function requestHint(fen, depth) {
    if (hintRequest && hintRequest.fen === fen) return hintRequest.promise;
    const promise = App.getBestMoveAsync(fen, depth).then((move) => {
      if (move) hintCache.set(fen, move);
      if (hintRequest && hintRequest.promise === promise) hintRequest = null;
      return move;
    });
    hintRequest = { fen, promise };
    return promise;
  }

  App.clearHintCache = function () {
    hintCache.clear();
    hintRequest = null;
  };

  App.maybePrefetchHint = function () {
    const state = App.state;
    const game = state.game;
    if (!game || game.game_over() || game.turn() !== "w") return;
    const fen = game.fen();
    if (hintCache.has(fen) || hintRequest) return;
    requestHint(fen, 2).catch(() => {
      /* prefetch is best-effort */
    });
  };

  App.showHint = async function () {
    const state = App.state;
    const game = state.game;
    if (state.isAIThinking || game.game_over() || game.turn() !== "w") return;

    const fen = game.fen();
    const cached = hintCache.get(fen);
    if (cached) {
      paintHint(cached);
      return;
    }

    const statusEl = document.getElementById("status");
    if (statusEl) statusEl.textContent = "Finding a hint...";

    const hintBtn = document.getElementById("hintBtn");
    if (hintBtn) {
      hintBtn.disabled = true;
      hintBtn.setAttribute("aria-busy", "true");
    }

    let best = null;
    try {
      best = await requestHint(fen, 2).catch((err) => {
        reportAIError(err);
        return null;
      });
    } finally {
      if (hintBtn) {
        hintBtn.disabled = false;
        hintBtn.removeAttribute("aria-busy");
      }
    }

    if (statusEl && statusEl.textContent === "Finding a hint...") {
      App.updateStatus();
    }
    if (!best || state.game !== game || game.fen() !== fen) return;
    paintHint(best);
  };

  App.makeAIMove = makeAIMove;
})(window.ChessApp);
