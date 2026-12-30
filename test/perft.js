import { readFileSync } from "node:fs";
import vm from "node:vm";
import path from "node:path";

// Load the UMD build in an isolated context: it attaches Chess to its `window`
// global, so provide one and run the file.
const sandbox = { window: {} };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
const src = readFileSync(
  path.join(import.meta.dirname, "..", "src", "vendor", "chess.js"),
  "utf8"
);
vm.runInContext(src, sandbox);
const Chess = sandbox.window.Chess;

// Verbose moves avoid the SAN round-trip inside game.move(), which dominates
// runtime in chess.js 0.10.
function perft(depth, game) {
  if (depth === 0) return 1;

  const moves = game.moves({ verbose: true });
  let nodes = 0;
  for (const move of moves) {
    game.move(move);
    nodes += perft(depth - 1, game);
    game.undo();
  }
  return nodes;
}

// `quick` keeps the routine gate under a few seconds; `full` is the deep
// verification run (slower than a minute per position in chess.js).
const POSITIONS = [
  {
    name: "start position",
    fen: null,
    quick: { depth: 3, expected: 8902 },
    full: { depth: 4, expected: 197281 },
  },
  {
    name: "kiwipete",
    fen: "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
    quick: { depth: 2, expected: 2039 },
    full: { depth: 3, expected: 97862 },
  },
  {
    // Not a published perft position; expected values verified against
    // python-chess 2.1.0 for depths 1-4.
    name: "midgame",
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    quick: { depth: 2, expected: 930 },
    full: { depth: 4, expected: 914790 },
  },
  {
    name: "endgame",
    fen: "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1",
    quick: { depth: 3, expected: 2812 },
    full: { depth: 5, expected: 674624 },
  },
];

const mode = process.argv.includes("--full") ? "full" : "quick";
console.log(
  `Perft mode: ${mode}${mode === "quick" ? " (pass --full for deep run)" : ""}`
);

let failed = 0;
for (const pos of POSITIONS) {
  const { depth, expected } = pos[mode];
  const game = pos.fen ? new Chess(pos.fen) : new Chess();
  const start = Date.now();
  const result = perft(depth, game);
  const elapsed = Date.now() - start;
  const ok = result === expected;
  console.log(
    `${ok ? "PASS" : "FAIL"} ${pos.name}: depth ${depth} = ${result} ` +
      `(expected ${expected}) in ${elapsed}ms`
  );
  if (!ok) failed++;
}

if (failed) {
  console.error(`${failed} perft position(s) failed.`);
  process.exit(1);
}
console.log("SUCCESS: all perft positions match.");
