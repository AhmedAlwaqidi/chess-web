import { chromium } from "@playwright/test";

// README screenshot: seed a mid-opening Italian position with castled kings,
// then reload so every panel is painted by the app's own load flow (a manual
// renderBoard left the last-move marks out of sync with the game).
//   node scripts/screenshot.mjs http://localhost:5173 docs/screenshot.png
const url = process.argv[2] || "http://localhost:5173/";
const out = process.argv[3] || "docs/screenshot.png";

// 1.e4 e5 2.Nc3 Nc6 3.Bc4 Bc5 4.Nf3 Nf6 5.O-O O-O -> white to move.
// No auto-AI reply on load, so the board is stable for the capture.
const MOVES = [
  { from: "e2", to: "e4" },
  { from: "e7", to: "e5" },
  { from: "b1", to: "c3" },
  { from: "b8", to: "c6" },
  { from: "f1", to: "c4" },
  { from: "f8", to: "c5" },
  { from: "g1", to: "f3" },
  { from: "g8", to: "f6" },
  { from: "e1", to: "g1" },
  { from: "e8", to: "g8" },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1120, height: 760 } });
await page.addInitScript(() => {
  localStorage.setItem("chess-sound", "off");
});
await page.goto(url);
await page.waitForSelector("#board .square img.piece");

await page.evaluate(
  ({ moves, fen }) => {
    const g = window.ChessApp.state.game;
    for (const m of moves) g.move(m);
    console.assert(g.fen() === fen, "expected FEN " + fen + ", got " + g.fen());
    localStorage.setItem("chess-fen", fen);
  },
  {
    moves: MOVES,
    fen: "r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQ1RK1 w - - 8 6",
  }
);

await page.reload();
await page.waitForSelector("#board .square img.piece");
await page.waitForFunction(
  () => document.getElementById("status").textContent === "Your turn",
  { timeout: 20000 }
);
await page.waitForTimeout(500); // let animations settle
await page.screenshot({ path: out });
await browser.close();
console.log("wrote", out);
