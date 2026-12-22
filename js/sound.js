/* Trumpi garsai, sukurti Web Audio. Pradžioje išjungti; garso variklis sukuriamas tik įjungus. */
(function (root) {
  "use strict";
  var E = (root.Eglute = root.Eglute || {});
  var ctx = null;
  var on = false;

  /* 12 šviesų – 12 kylančių pentatonikos natų. */
  var SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 28].map(function (s) { return 392 * Math.pow(2, s / 12); });

  function tone(freq, start, length, volume, type) {
    var t = ctx.currentTime + start;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }
  function bell(grade, start) {
    tone(SCALE[grade - 1], start || 0, 0.7, 0.14);
    tone(SCALE[grade - 1] * 2.76, start || 0, 0.25, 0.03);
  }

  var SOUNDS = {
    step: function () { tone(180, 0, 0.07, 0.07, "triangle"); },
    bump: function () { tone(110, 0, 0.12, 0.1, "triangle"); },
    pick: function () { tone(520, 0, 0.06, 0.05, "triangle"); },
    lamp: function (grade) { bell(grade); },
    off: function () { tone(294, 0, 0.18, 0.07); tone(220, 0.08, 0.22, 0.06); },
    fail: function () { tone(330, 0, 0.22, 0.08); tone(262, 0.18, 0.35, 0.08); },
    win: function () { [3, 5, 6, 8].forEach(function (g, i) { bell(g, i * 0.1); }); },
    star: function () { for (var g = 1; g <= 12; g++) bell(g, g * 0.055); bell(12, 0.9); }
  };

  E.sound = {
    play: function (name, value) {
      if (!on || !ctx) return;
      try { SOUNDS[name](value); } catch (err) { /* garsas nebūtinas */ }
    },
    toggle: function () {
      on = !on;
      if (on && !ctx) {
        var Audio = root.AudioContext || root.webkitAudioContext;
        if (Audio) ctx = new Audio();
      }
      if (ctx && ctx.state === "suspended") ctx.resume();
      if (on) this.play("pick");
      return on;
    }
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
