/* 9번 효과음: 사이트 공용 엔진 shared/audio.js (Web Audio 합성, 파일 없음). 공용 파일을 못 읽어도 소리만 없이 동작. */
(function () {
  'use strict';
  var G = window.G = window.G || {};
  var A = null;
  try { if (window.BuggiAudio) A = window.BuggiAudio.create({ volume: 0.45, muted: G.store.getMute(), onMute: G.store.setMute }); } catch (e) { A = null; }
  function mk(fn) { return A ? A.play(fn) : function () {}; }
  G.sfx = {
    unlock: function () { if (A) A.unlock(); },
    muted: function () { return A ? A.isMuted() : true; },
    toggle: function () { if (A) A.toggleMute(); return A ? A.isMuted() : true; },
    tap: mk(function (tone) { tone('triangle', 660, 760, 0.05, 0.08); }),
    mic: mk(function (tone) { tone('sine', 520, 880, 0.12, 0.12); }),
    pass: mk(function (tone) { tone('triangle', 523, 523, 0.12, 0.16); tone('triangle', 659, 659, 0.12, 0.16, 0.09); tone('triangle', 784, 784, 0.22, 0.18, 0.18); }),
    star: mk(function (tone) { tone('sine', 1175, 1568, 0.12, 0.1); }),
    fail: mk(function (tone) { tone('square', 330, 247, 0.18, 0.06); tone('square', 247, 196, 0.22, 0.05, 0.14); }),
    stamp: mk(function (tone, noise) {
      noise(0.12, 0.25, 900, 1.2);
      tone('triangle', 523, 523, 0.5, 0.14, 0.08); tone('triangle', 659, 659, 0.5, 0.12, 0.08); tone('triangle', 784, 784, 0.5, 0.12, 0.08);
      tone('triangle', 1047, 1047, 0.6, 0.12, 0.3);
    })
  };
})();
