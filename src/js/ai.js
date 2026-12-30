// AI engine (minimax + alpha-beta) with PST evaluation.

// Works with window.ChessApp namespace for constants. Uses the global Chess.js
// constructor that is loaded via <script src="vendor/chess.js">.

(function (App) {
  "use strict";

  App.ChessAI = class {
    constructor(depth = 3) {
      this.depth = depth;
    }

    evaluate(chess) {
      const board = chess.board(); // [rank 8..1][file a..h]
      let score = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const entry = board[r][c];
          if (!entry) continue;
          const { type, color } = entry;
          // Black's PST is mirrored vertically so it reads from Black's view.
          const pst =
            color === "b" ? App.PST[type][7 - r][c] : App.PST[type][r][c];
          const val = App.PIECE_VALUES[type] + pst;
          score += color === "w" ? val : -val;
        }
      }
      return score;
    }

    minimax(chess, depth, alpha, beta) {
      if (depth === 0) return { score: this.evaluate(chess) };

      if (chess.game_over()) {
        if (chess.in_checkmate()) {
          const s = 100000 + depth;
          return { score: chess.turn() === "w" ? -s : s };
        }
        return { score: 0 };
      }

      const moves = chess.moves({ verbose: true });
      // Order captures + promotions first.
      moves.sort((a, b) => {
        const va =
          (a.captured ? App.PIECE_VALUES[a.captured] * 10 : 0) +
          (a.promotion ? 800 : 0);
        const vb =
          (b.captured ? App.PIECE_VALUES[b.captured] * 10 : 0) +
          (b.promotion ? 800 : 0);
        return vb - va;
      });

      if (chess.turn() === "w") {
        let maxScore = -Infinity;
        let best = null;
        for (const mv of moves) {
          chess.move(mv);
          const res = this.minimax(chess, depth - 1, alpha, beta);
          chess.undo();
          if (res.score > maxScore) {
            maxScore = res.score;
            best = mv;
          }
          alpha = Math.max(alpha, res.score);
          if (beta <= alpha) break;
        }
        return { score: maxScore, move: best };
      } else {
        let minScore = Infinity;
        let best = null;
        for (const mv of moves) {
          chess.move(mv);
          const res = this.minimax(chess, depth - 1, alpha, beta);
          chess.undo();
          if (res.score < minScore) {
            minScore = res.score;
            best = mv;
          }
          beta = Math.min(beta, res.score);
          if (beta <= alpha) break;
        }
        return { score: minScore, move: best };
      }
    }

    getBestMove(chess) {
      return this.minimax(chess, this.depth, -Infinity, Infinity).move;
    }
  };
})(window.ChessApp);
