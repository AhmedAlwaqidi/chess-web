// Shared game state (single source of truth) + helpers.

/* global Chess */
(function (App) {
  "use strict";

  App.state = {
    game: new Chess(),
    ai: null,
    isAIThinking: false,
    selected: null,
    legalTargets: [],
    flipped: false,
    pendingPromotion: null,
    animatedPly: 0,
    soundOn: true,
    // Square that owns the board's single tab stop (roving tabindex).
    focusSquare: "e4",
  };

  App.reset = function () {
    App.state.game = new Chess();
    App.state.selected = null;
    App.state.legalTargets = [];
    App.state.isAIThinking = false;
    App.state.pendingPromotion = null;
    App.state.animatedPly = 0;
    App.state.focusSquare = "e4";
    App.saveGame();
  };

  const PREF_KEYS = { sound: "chess-sound", difficulty: "chess-difficulty" };

  function readPref(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function writePref(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch (e) {
      /* storage unavailable - ignore */
    }
  }

  App.setSoundOn = function (on) {
    App.state.soundOn = Boolean(on);
    writePref(PREF_KEYS.sound, App.state.soundOn ? "on" : "off");
  };

  App.loadSoundPref = function () {
    const saved = readPref(PREF_KEYS.sound);
    if (saved === "on" || saved === "off") App.state.soundOn = saved === "on";
    const btn = document.getElementById("soundToggleBtn");
    if (btn) {
      btn.textContent = App.state.soundOn ? "Sound: On" : "Sound: Off";
      btn.setAttribute("aria-pressed", String(App.state.soundOn));
    }
  };

  App.saveDifficulty = function (depth) {
    writePref(PREF_KEYS.difficulty, depth);
  };

  /** Returns the saved difficulty depth, defaulting to 3 (Hard). */
  App.loadDifficulty = function () {
    const saved = parseInt(readPref(PREF_KEYS.difficulty), 10);
    return saved >= 1 && saved <= 3 ? saved : 3;
  };

  /** Keeps the select in sync with App.state.ai after restore or reset. */
  App.updateDifficultyUI = function () {
    const select = document.getElementById("depthSelect");
    if (select && App.state.ai) select.value = String(App.state.ai.depth);
  };

  /**
   * Test/console hook: return the game to the standard starting position so a
   * previous session's saved FEN cannot leak into a fresh run.
   */
  App.newGameToStart = function () {
    App.state.game = new Chess();
    App.state.animatedPly = 0;
    App.saveGame();
  };

  /** Persist current game to localStorage as FEN (best-effort, private mode safe). */
  App.saveGame = function () {
    try {
      localStorage.setItem("chess-fen", App.state.game.fen());
    } catch (e) {
      /* storage unavailable - ignore */
    }
  };

  /** Restore saved game if present. Returns true when a game was restored. */
  App.loadGame = function () {
    try {
      const fen = localStorage.getItem("chess-fen");
      if (!fen) return false;
      const restored = new Chess(fen);
      if (restored.fen() === fen) {
        App.state.game = restored;
        // A restored position has no history, so the render-time ply counter
        // must match it or the first new move never animates.
        App.state.animatedPly = 0;
        return true;
      }
    } catch (e) {
      /* corrupt FEN - start fresh */
    }
    return false;
  };

  /**
   * Undo the AI reply and the player's move before it (full move pair).
   * Returns true when the position changed.
   */
  App.undoMoves = function () {
    const game = App.state.game;
    if (App.state.isAIThinking || game.history().length === 0) return false;
    App.invalidateAI();
    game.undo();
    if (game.turn() !== "w") game.undo();
    App.state.selected = null;
    App.state.legalTargets = [];
    App.state.animatedPly = game.history().length;
    App.saveGame();
    return true;
  };
})(window.ChessApp);
