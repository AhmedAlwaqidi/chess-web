// Web Worker AI: minimax + alpha-beta + quiescence with PST evaluation.
// Protocol: receives { id, type: 'move', fen, depth, timeMs } and replies
// { id, type: 'move', move, score, depth, nodes } or { id, type: 'error', message }.
// Self-contained (constants + evaluation) so it never blocks the UI thread.

/* global importScripts */

// chess.js is a UMD bundle that attaches the constructor to `window`.
// Workers have no `window`, so alias it before importing.
self.window = self;
// Read the constructor off self instead of declaring a local `Chess`: the
// classic script declares a global `function Chess`, and a top-level
// `let Chess` here would collide with it ("Identifier 'Chess' has already
// been declared") and leave the worker without an engine.
try {
  importScripts("../vendor/chess.js");
} catch (err) {
  console.error("AI worker: failed to load chess.js", err);
}
const ChessEngine = self.Chess || null;

const MATE = 100000;
const QDEPTH = 3;

const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const PST = {
  p: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5, 5, 10, 25, 25, 10, 5, 5],
    [0, 0, 0, 20, 20, 0, 0, 0],
    [5, -5, -10, 0, 0, -10, -5, 5],
    [5, 10, 10, -20, -20, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  n: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 0, 0, 0, -20, -40],
    [-30, 0, 10, 15, 15, 10, 0, -30],
    [-30, 5, 15, 20, 20, 15, 5, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30],
    [-30, 5, 10, 15, 15, 10, 5, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50],
  ],
  b: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 10, 10, 5, 0, -10],
    [-10, 5, 5, 10, 10, 5, 5, -10],
    [-10, 0, 10, 10, 10, 10, 0, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 5, 0, 0, 0, 0, 5, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20],
  ],
  r: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [5, 10, 10, 10, 10, 10, 10, 5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [0, 0, 0, 5, 5, 0, 0, 0],
  ],
  q: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 5, 5, 5, 0, -10],
    [-5, 0, 5, 5, 5, 5, 0, -5],
    [0, 0, 5, 5, 5, 5, 0, -5],
    [-10, 5, 5, 5, 5, 5, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20],
  ],
  k: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 30, 10, 0, 0, 10, 30, 20],
  ],
};

// --- Search state -----------------------------------------------------------

const ABORT = { aborted: true };
const moveCache = new Map(); // position key -> best move (ordering only, always safe)
let nodes = 0;
let deadline = 0;

function checkTime() {
  nodes++;
  if ((nodes & 511) === 0 && Date.now() > deadline) throw ABORT;
}

function positionKey(chess) {
  const parts = chess.fen().split(" ");
  return parts[0] + " " + parts[1] + " " + parts[2] + " " + parts[3];
}

function moveScore(mv) {
  let s = 0;
  if (mv.captured)
    s += 1000 + PIECE_VALUES[mv.captured] * 10 - PIECE_VALUES[mv.piece];
  if (mv.promotion) s += 900 + PIECE_VALUES[mv.promotion];
  if (mv.flags && mv.flags.indexOf("k") !== -1) s += 50;
  return s;
}

function orderMoves(moves, preferred) {
  moves.sort((a, b) => moveScore(b) - moveScore(a));
  if (preferred) {
    for (let i = 1; i < moves.length; i++) {
      const m = moves[i];
      if (
        m.from === preferred.from &&
        m.to === preferred.to &&
        (m.promotion || null) === (preferred.promotion || null)
      ) {
        moves.splice(i, 1);
        moves.unshift(m);
        break;
      }
    }
  }
  return moves;
}

function simpleMove(mv) {
  return { from: mv.from, to: mv.to, promotion: mv.promotion || undefined };
}

// --- Evaluation -------------------------------------------------------------

function kingShield(board, color, king) {
  if (!king) return 0;
  const dir = color === "w" ? -1 : 1;
  let shield = 0;
  for (let dc = -1; dc <= 1; dc++) {
    const c = king[1] + dc;
    if (c < 0 || c > 7) continue;
    for (let step = 1; step <= 2; step++) {
      const r = king[0] + dir * step;
      if (r < 0 || r > 7) break;
      const e = board[r][c];
      if (e && e.type === "p" && e.color === color) {
        shield += step === 1 ? 12 : 6;
        break;
      }
    }
  }
  return shield;
}

function evaluate(board) {
  let score = 0;
  let whiteBishops = 0;
  let blackBishops = 0;
  let whiteKing = null;
  let blackKing = null;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const entry = board[r][c];
      if (!entry) continue;
      const { type, color } = entry;
      const pst = color === "b" ? PST[type][7 - r][c] : PST[type][r][c];
      const val = PIECE_VALUES[type] + pst;
      score += color === "w" ? val : -val;
      if (type === "b") {
        if (color === "w") whiteBishops++;
        else blackBishops++;
      } else if (type === "k") {
        if (color === "w") whiteKing = [r, c];
        else blackKing = [r, c];
      }
    }
  }

  if (whiteBishops >= 2) score += 30;
  if (blackBishops >= 2) score -= 30;
  score += kingShield(board, "w", whiteKing);
  score -= kingShield(board, "b", blackKing);
  return score;
}

// --- Search -----------------------------------------------------------------

function quiesce(chess, alpha, beta, qdepth, ply) {
  checkTime();
  const white = chess.turn() === "w";
  const inCheck = chess.in_check();
  let stand = 0;

  if (!inCheck) {
    stand = evaluate(chess.board());
    if (white) {
      if (stand >= beta) return beta;
      if (stand > alpha) alpha = stand;
    } else {
      if (stand <= alpha) return alpha;
      if (stand < beta) beta = stand;
    }
    if (qdepth <= 0) return stand;
  } else if (qdepth <= 0) {
    return evaluate(chess.board());
  }

  let moves = chess.moves({ verbose: true });
  if (!moves.length) {
    if (inCheck) return white ? -(MATE - ply) : MATE - ply;
    return 0;
  }
  if (!inCheck) moves = moves.filter((m) => m.captured || m.promotion);
  if (!moves.length) return white ? alpha : beta;
  orderMoves(moves, null);

  let best = white ? -Infinity : Infinity;
  for (const mv of moves) {
    chess.move(mv);
    let score;
    try {
      score = quiesce(chess, alpha, beta, qdepth - 1, ply + 1);
    } finally {
      chess.undo();
    }
    if (white) {
      if (score > best) best = score;
      if (best > alpha) alpha = best;
    } else {
      if (score < best) best = score;
      if (best < beta) beta = best;
    }
    if (alpha >= beta) break;
  }
  return best;
}

function search(chess, depth, alpha, beta, ply) {
  checkTime();
  if (depth <= 0) return quiesce(chess, alpha, beta, QDEPTH, ply);

  const moves = chess.moves({ verbose: true });
  if (!moves.length) {
    if (chess.in_check())
      return chess.turn() === "w" ? -(MATE - ply) : MATE - ply;
    return 0;
  }

  const white = chess.turn() === "w";
  let key = null;
  let preferred = null;
  if (depth >= 2) {
    key = positionKey(chess);
    preferred = moveCache.get(key) || null;
  }
  orderMoves(moves, preferred);

  let best = white ? -Infinity : Infinity;
  let bestMove = null;
  for (const mv of moves) {
    chess.move(mv);
    let score;
    try {
      score = search(chess, depth - 1, alpha, beta, ply + 1);
    } finally {
      chess.undo();
    }
    if (white ? score > best : score < best) {
      best = score;
      bestMove = mv;
    }
    if (white) {
      if (best > alpha) alpha = best;
    } else if (best < beta) {
      beta = best;
    }
    if (alpha >= beta) break;
  }

  if (key && bestMove) {
    if (moveCache.size > 100000) moveCache.clear();
    moveCache.set(key, simpleMove(bestMove));
  }
  return best;
}

function searchRoot(chess, depth, preferred) {
  const moves = orderMoves(chess.moves({ verbose: true }), preferred);
  if (!moves.length) return { move: null, score: 0 };

  const white = chess.turn() === "w";
  let alpha = -Infinity;
  let beta = Infinity;
  let bestMove = moves[0];
  let bestScore = white ? -Infinity : Infinity;

  for (const mv of moves) {
    chess.move(mv);
    let score;
    try {
      score = search(chess, depth - 1, alpha, beta, 1);
    } finally {
      chess.undo();
    }
    if (white ? score > bestScore : score < bestScore) {
      bestScore = score;
      bestMove = mv;
    }
    if (white) {
      if (score > alpha) alpha = score;
    } else if (score < beta) {
      beta = score;
    }
  }
  return { move: bestMove, score: bestScore };
}

function think(fen, maxDepth, timeMs) {
  if (!ChessEngine) throw new Error("chess.js unavailable in worker");
  const chess = new ChessEngine(fen);
  deadline = Date.now() + timeMs;
  nodes = 0;

  let result = null;
  for (let d = 1; d <= maxDepth; d++) {
    try {
      const res = searchRoot(chess, d, result ? simpleMove(result.move) : null);
      result = { move: res.move, score: res.score, depth: d };
      if (Math.abs(res.score) >= MATE - 1000) break;
    } catch (err) {
      if (err !== ABORT) throw err;
      break;
    }
    if (Date.now() >= deadline) break;
  }

  if (!result) {
    const moves = chess.moves({ verbose: true });
    result = { move: moves[0] || null, score: 0, depth: 0 };
  }
  return { move: result.move, score: result.score, depth: result.depth, nodes };
}

self.onmessage = function (e) {
  const data = e.data || {};
  if (data.type !== "move") return;
  try {
    const timeMs = Math.min(Math.max(Number(data.timeMs) || 800, 50), 2000);
    const depth = Math.min(Math.max(Number(data.depth) || 2, 1), 4);
    const res = think(data.fen, depth, timeMs);
    self.postMessage({
      id: data.id,
      type: "move",
      move: res.move ? simpleMove(res.move) : null,
      score: res.score,
      depth: res.depth,
      nodes: res.nodes,
    });
  } catch (err) {
    self.postMessage({
      id: data.id,
      type: "error",
      message: err && err.message ? err.message : String(err),
    });
  }
};
