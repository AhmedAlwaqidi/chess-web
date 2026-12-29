// Side-panel rendering: status text, captured pieces, move history.

(function (App) {
  'use strict';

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
    const whiteCur = countPieces('w');
    const blackCur = countPieces('b');

    const whiteCaptured = [];
    const blackCaptured = [];
    for (const t of ['p', 'n', 'b', 'r', 'q']) {
      for (let i = blackCur[t]; i < App.INITIAL_COUNTS[t]; i++) whiteCaptured.push(t);
      for (let i = whiteCur[t]; i < App.INITIAL_COUNTS[t]; i++) blackCaptured.push(t);
    }

    const whiteEl = document.getElementById('capturedWhite');
    const blackEl = document.getElementById('capturedBlack');
    whiteEl.innerHTML = whiteCaptured
      .map(t => `<span class="piece black">${App.PIECE_UNICODE[t]}</span>`).join('');
    blackEl.innerHTML = blackCaptured
      .map(t => `<span class="piece white">${App.PIECE_UNICODE[t.toUpperCase()]}</span>`).join('');

    if (!whiteCaptured.length) {
      whiteEl.insertAdjacentHTML('beforeend', '<span style="color:var(--text-muted);font-size:12px">none</span>');
    }
    if (!blackCaptured.length) {
      blackEl.insertAdjacentHTML('beforeend', '<span style="color:var(--text-muted);font-size:12px">none</span>');
    }
  };

  App.updateHistory = function () {
    const el = document.getElementById('history');
    el.innerHTML = '';
    const hist = App.state.game.history();
    for (let i = 0; i < hist.length; i += 2) {
      const row = document.createElement('div');
      row.className = 'move-row';
      row.innerHTML =
        `<span class="move-num">${Math.floor(i / 2) + 1}.</span>` +
        `<span class="move-white">${hist[i] || ''}</span>` +
        `<span class="move-black">${hist[i + 1] || ''}</span>`;
      el.appendChild(row);
    }
    el.scrollTop = el.scrollHeight;
  };

  App.updateStatus = function () {
    const game = App.state.game;
    const statusEl = document.getElementById('status');
    const dot = document.getElementById('turnDot');
    const text = document.getElementById('turnText');
    const turn = game.turn();

    dot.className = 'turn-dot ' + (turn === 'w' ? 'white-turn' : 'black-turn');
    text.textContent = (turn === 'w' ? 'White' : 'Black') + ' to move';

    if (game.game_over()) {
      if (game.in_checkmate()) {
        statusEl.textContent = 'Checkmate! ' + (turn === 'w' ? 'Black' : 'White') + ' wins.';
      } else if (game.in_stalemate()) {
        statusEl.textContent = 'Stalemate - Draw.';
      } else if (game.in_threefold_repetition()) {
        statusEl.textContent = 'Draw by repetition.';
      } else if (game.insufficient_material()) {
        statusEl.textContent = 'Draw - insufficient material.';
      } else {
        statusEl.textContent = 'Draw - 50-move rule.';
      }
    } else if (App.state.isAIThinking) {
      statusEl.textContent = 'AI thinking...';
    } else if (game.in_check()) {
      statusEl.textContent = turn === 'w' ? 'You are in check!' : 'Check!';
    } else if (turn === 'w') {
      statusEl.textContent = 'Your turn';
    } else {
      statusEl.textContent = "Black's move";
    }
  };
})(window.ChessApp);
