// Synthesized sound effects via WebAudio. No assets needed, no network.

(function (App) {
  "use strict";

  let ctx = null;

  function audio() {
    if (!ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, duration, type, gainValue, delay) {
    if (!App.state.soundOn) return;
    const ac = audio();
    if (!ac) return;
    const t0 = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainValue || 0.12, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  App.sound = {
    move() {
      tone(440, 0.08, "triangle", 0.1);
    },
    capture() {
      tone(220, 0.12, "sawtooth", 0.12);
      tone(160, 0.16, "triangle", 0.1, 0.03);
    },
    check() {
      tone(660, 0.12, "square", 0.08);
      tone(880, 0.16, "square", 0.08, 0.1);
    },
    end() {
      tone(523, 0.18, "triangle", 0.1);
      tone(392, 0.22, "triangle", 0.1, 0.16);
      tone(294, 0.4, "triangle", 0.1, 0.32);
    },
    play(mv, game) {
      if (game.in_checkmate() || game.in_stalemate() || game.game_over()) {
        this.end();
      } else if (game.in_check()) {
        this.check();
      } else if (mv && mv.captured) {
        this.capture();
      } else {
        this.move();
      }
    },
  };
})(window.ChessApp);
