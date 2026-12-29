// App entry point: wires controls, starts the game, initial render.
// Loaded last (classic script) so all ChessApp modules are available.

(function (App) {
  'use strict';

  const boardEl = document.getElementById('board');

  App.initController(boardEl);

  // Delegated click handling.
  boardEl.addEventListener('click', (e) => {
    const sq = e.target.closest('[data-square]');
    if (!sq) return;
    const r = parseInt(sq.dataset.r, 10);
    const c = parseInt(sq.dataset.c, 10);
    App.handleSquareClick(r, c, sq.dataset.square);
  });

  document.getElementById('newGameBtn').addEventListener('click', () => {
    App.reset();
    document.getElementById('promoModal').classList.remove('active');
    App.renderBoard(boardEl);
  });

  document.getElementById('flipBtn').addEventListener('click', () => {
    App.state.flipped = !App.state.flipped;
    App.renderBoard(boardEl);
  });

  document.getElementById('depthSelect').addEventListener('change', (e) => {
    App.state.ai = new App.ChessAI(parseInt(e.target.value, 10));
  });

  // Init.
  App.state.ai = new App.ChessAI(3);
  App.renderBoard(boardEl);
})(window.ChessApp);
