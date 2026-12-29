// Board rendering: squares, pieces, highlights, coordinates, and the latest move animation.

(function (App) {
  'use strict';

  App.renderBoard = function (boardEl) {
    const game = App.state.game;
    const inCheck = game.in_check();
    const checkColor = inCheck ? game.turn() : null;

    let lastFrom = null, lastTo = null;
    const hist = game.history({ verbose: true });
    if (hist.length) {
      const last = hist[hist.length - 1];
      lastFrom = last.from;
      lastTo = last.to;
    }

    boardEl.innerHTML = '';

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const dr = App.state.flipped ? 7 - r : r;
        const dc = App.state.flipped ? 7 - c : c;

        const sq = document.createElement('div');
        sq.className = 'square ' + ((dr + dc) % 2 === 0 ? 'light' : 'dark');

        const name = App.alg(r, c);
        sq.dataset.square = name;
        sq.dataset.r = r;
        sq.dataset.c = c;

        if (name === App.state.selected) sq.classList.add('selected');
        if (name === lastFrom || name === lastTo) sq.classList.add('last-move');

        const entry = game.board()[r][c];
        if (entry && entry.type === 'k' && entry.color === checkColor) {
          sq.classList.add('check');
        }

        if (App.state.legalTargets.some(m => m.to === name)) {
          if (entry) sq.classList.add('can-capture');
          else sq.classList.add('valid-move');
        }

        if (entry) {
          const piece = document.createElement('span');
          piece.className = 'piece ' + (entry.color === 'w' ? 'white' : 'black');
          const symbol = entry.color === 'w' ? entry.type.toUpperCase() : entry.type.toLowerCase();
          piece.textContent = App.PIECE_UNICODE[symbol];
          sq.appendChild(piece);
        }

        boardEl.appendChild(sq);
      }
    }

    // Coordinate labels (files a-h, ranks 8-1).
    const fileEl = document.getElementById('coordFile');
    const rankEl = document.getElementById('coordRank');
    fileEl.innerHTML = '';
    rankEl.innerHTML = '';

    const af = App.state.flipped ? [...App.FILES].reverse() : App.FILES;
    const ar = App.state.flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];

    af.forEach(f => {
      const s = document.createElement('span');
      s.textContent = f;
      fileEl.appendChild(s);
    });
    ar.forEach(n => {
      const s = document.createElement('span');
      s.textContent = n;
      rankEl.appendChild(s);
    });

    // Animate the most recently made move.
    if (hist.length > App.state.animatedPly) {
      App.state.animatedPly = hist.length;
      App.animateMove(hist[hist.length - 1]);
    }

    App.updateCaptured();
    App.updateHistory();
    App.updateStatus();
  };
})(window.ChessApp);
