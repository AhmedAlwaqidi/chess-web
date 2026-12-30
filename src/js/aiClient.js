// AI worker client: promise-based bridge to js/ai.worker.js with a synchronous
// fallback to App.ChessAI when workers are unavailable.

/* global Chess */
(function (App) {
  "use strict";

  const WORKER_URL = "js/ai.worker.js";
  // Search budget per difficulty (depth). Mirrors the worker's clamp.
  const TIME_BUDGET = { 1: 300, 2: 600, 3: 800 };

  let worker = null;
  let workerFailed = false;
  let nextId = 1;
  const pending = new Map();

  function discardAll() {
    pending.forEach((entry) => entry.resolve(null));
    pending.clear();
  }

  function handleMessage(e) {
    const data = e.data || {};
    const entry = pending.get(data.id);
    if (!entry) return;
    pending.delete(data.id);
    if (data.type === "error") {
      entry.useFallback();
      return;
    }
    entry.resolve(data.move || null);
  }

  function handleWorkerFailure(err) {
    workerFailed = true;
    try {
      worker.terminate();
    } catch (e) {
      /* already gone */
    }
    worker = null;
    // Every in-flight search falls back to the synchronous engine.
    pending.forEach((entry) => entry.useFallback());
    pending.clear();
    console.warn("AI worker unavailable, using sync engine:", err);
  }

  function ensureWorker() {
    if (worker || workerFailed) return worker;
    if (typeof Worker === "undefined") {
      workerFailed = true;
      return null;
    }
    try {
      worker = new Worker(WORKER_URL);
      worker.onmessage = handleMessage;
      worker.onerror = handleWorkerFailure;
    } catch (err) {
      workerFailed = true;
      worker = null;
    }
    return worker;
  }

  function budgetFor(depth) {
    return TIME_BUDGET[depth] || 800;
  }

  /** Synchronous engine fallback (blocks the main thread; last resort only). */
  function syncBestMove(fen, depth) {
    try {
      return new App.ChessAI(depth).getBestMove(new Chess(fen));
    } catch (err) {
      console.error("Sync AI fallback failed:", err);
      return null;
    }
  }

  /**
   * Ask the engine for a move. Resolves with { from, to, promotion } or null.
   * Never rejects: a worker failure falls back to the sync engine, and a total
   * failure resolves null so the caller can surface a status message.
   */
  App.getBestMoveAsync = function (fen, depth) {
    const w = ensureWorker();
    if (!w) return Promise.resolve(syncBestMove(fen, depth));

    const id = nextId++;
    return new Promise((resolve) => {
      pending.set(id, {
        resolve,
        useFallback: () => resolve(syncBestMove(fen, depth)),
      });
      try {
        w.postMessage({
          id,
          type: "move",
          fen,
          depth,
          timeMs: budgetFor(depth),
        });
      } catch (err) {
        pending.delete(id);
        handleWorkerFailure(err);
        resolve(syncBestMove(fen, depth));
      }
    });
  };

  /** Drop every in-flight request without falling back (New Game / teardown). */
  App.cancelAIRequests = function () {
    discardAll();
  };

  App.aiWorkerReady = function () {
    return Boolean(ensureWorker()) && !workerFailed;
  };
})(window.ChessApp);
