// Board move animation: slides a piece from its old square to its new square.

(function (App) {
  "use strict";

  App.animateMove = function (mv) {
    // Users who ask the OS for less motion get the piece already in place.
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    const boardEl = document.getElementById("board");
    const fromSq = boardEl.querySelector(`[data-square="${mv.from}"]`);
    const toSq = boardEl.querySelector(`[data-square="${mv.to}"]`);
    if (!fromSq || !toSq) return;

    const slide = (fromEl, toEl, pieceEl, duration) => {
      if (!pieceEl) return;
      const dx = fromEl.offsetLeft - toEl.offsetLeft;
      const dy = fromEl.offsetTop - toEl.offsetTop;
      pieceEl.style.transition = "none";
      pieceEl.style.transform = `translate(${dx}px, ${dy}px)`;
      pieceEl.getBoundingClientRect();
      requestAnimationFrame(() => {
        pieceEl.style.transition = `transform ${duration}ms cubic-bezier(0.22, 0.8, 0.3, 1)`;
        pieceEl.style.transform = "translate(0, 0)";
      });
    };

    slide(fromSq, toSq, toSq.querySelector(".piece"), 220);

    if (mv.flags && mv.flags.includes("k")) {
      const rank = mv.color === "w" ? "1" : "8";
      const rf = boardEl.querySelector(`[data-square="h${rank}"]`);
      const rt = boardEl.querySelector(`[data-square="f${rank}"]`);
      if (rf && rt) slide(rf, rt, rt.querySelector(".piece"), 220);
    } else if (mv.flags && mv.flags.includes("q")) {
      const rank = mv.color === "w" ? "1" : "8";
      const rf = boardEl.querySelector(`[data-square="a${rank}"]`);
      const rt = boardEl.querySelector(`[data-square="d${rank}"]`);
      if (rf && rt) slide(rf, rt, rt.querySelector(".piece"), 220);
    }
  };
})(window.ChessApp);
