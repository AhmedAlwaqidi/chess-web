// Shared game state (single source of truth) + helpers.

(function (App) {
  'use strict';

  App.state = {
    game: new Chess(),
    ai: null,
    isAIThinking: false,
    selected: null,
    legalTargets: [],
    flipped: false,
    pendingPromotion: null,
    animatedPly: 0
  };

  App.reset = function () {
    App.state.game = new Chess();
    App.state.selected = null;
    App.state.legalTargets = [];
    App.state.isAIThinking = false;
    App.state.pendingPromotion = null;
    App.state.animatedPly = 0;
  };
})(window.ChessApp);
