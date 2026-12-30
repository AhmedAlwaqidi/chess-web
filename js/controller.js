// Interaction controller: click handling, player moves, promotion dialog, AI turn.

(function (App) {
  'use strict';

  let boardEl = null;

  App.initController = function (el) {
    boardEl = el;
  };

  App.handleSquareClick = function (r, c, name) {
    const state = App.state;
    const game = state.game;

    if (state.isAIThinking || game.turn() !== 'w' || game.game_over()) return;

    if (state.selected) {
      const target = state.legalTargets.find(m => m.to === name);
      if (target) {
        if (target.promotion) {
          state.pendingPromotion = { from: state.selected, to: name };
          App.showPromotionDialog(state.selected, name);
          return;
        }
        const from = state.selected;
        state.selected = null;
        state.legalTargets = [];
        App.doPlayerMove({ from, to: name });
        return;
      }
      const here = game.get(name);
      if (!here || here.color !== 'w') {
        state.selected = null;
        state.legalTargets = [];
        App.renderBoard(boardEl);
        return;
      }
    }

    const piece = game.get(name);
    if (piece && piece.color === 'w') {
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

    if (!game.game_over() && game.turn() === 'b') {
      state.isAIThinking = true;
      App.updateStatus();
      setTimeout(makeAIMove, 250);
    }
  };

  App.showPromotionDialog = function (from, to) {
    const modal = document.getElementById('promoModal');
    const box = document.getElementById('promoChoices');
    modal.classList.add('active');
    box.innerHTML = '';

    const glyphs = { q: '♕', r: '♖', b: '♗', n: '♘' };
    ['q', 'r', 'b', 'n'].forEach(p => {
      const el = document.createElement('div');
      el.className = 'promo-choice';
      el.innerHTML = `<span class="piece white">${glyphs[p]}</span>`;
      el.onclick = () => {
        modal.classList.remove('active');
        const pending = App.state.pendingPromotion;
        App.state.pendingPromotion = null;
        if (!pending) return;
        App.doPlayerMove({ from: pending.from, to: pending.to, promotion: p });
      };
      box.appendChild(el);
    });
  };

  function makeAIMove() {
    const state = App.state;
    const game = state.game;
    const ai = state.ai;
    if (!ai) return;

    try {
      const result = ai.getBestMove(game);
      if (!result) {
        state.isAIThinking = false;
        App.renderBoard(boardEl);
        return;
      }

      let chosen = result;
      if (ai.depth === 1 || (ai.depth === 2 && Math.random() < 0.15)) {
        const moves = game.moves({ verbose: true });
        if (moves.length) chosen = moves[Math.floor(Math.random() * moves.length)];
      }
      game.move(chosen);
    } catch (e) {
      const moves = game.moves({ verbose: true });
      if (moves.length) game.move(moves[Math.floor(Math.random() * moves.length)]);
    }

    state.isAIThinking = false;
    App.renderBoard(boardEl);
  }

  App.makeAIMove = makeAIMove;
})(window.ChessApp);
