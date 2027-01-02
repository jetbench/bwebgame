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
    /** 통과음. semi = 콤보 반음 (v0.2: 이어 말하기 콤보마다 반음 상승, shared/feel.js 의 comboSemi) */
    pass: mk(function (tone, noise, semi) { var k = Math.pow(2, (semi || 0) / 12); tone('triangle', 523 * k, 523 * k, 0.12, 0.16); tone('triangle', 659 * k, 659 * k, 0.12, 0.16, 0.09); tone('triangle', 784 * k, 784 * k, 0.22, 0.18, 0.18); }),
    /** (v0.2) 맞은 단어 팝 (인식이 끝난 뒤 순서대로 몰아서): 도레미솔라 · 다섯 개마다 한 옥타브 위 */
    pops: mk(function (tone, noise, n, gap) {
      var PENTA = [523.25, 587.33, 659.25, 783.99, 880];
      gap = gap || 0.055;
      for (var i = 0; i < n; i++) { var f = PENTA[i % 5] * Math.pow(2, Math.floor(i / 5)); tone('sine', f, f * 1.02, 0.07, 0.09, i * gap); }
    }),
    drill: mk(function (tone) { tone('sine', 784, 1047, 0.1, 0.1); }),
    star: mk(function (tone) { tone('sine', 1175, 1568, 0.12, 0.1); }),
    fail: mk(function (tone) { tone('sine', 440, 415, 0.18, 0.08); tone('sine', 349, 330, 0.26, 0.07, 0.16); }),   // (v0.2) 버저(square) → 부드러운 sine 2음 하강
    gold: mk(function (tone) { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone('triangle', f, f, 0.3, 0.1, i * 0.07); }); tone('sine', 2093, 2093, 0.5, 0.05, 0.38); }),
    stamp: mk(function (tone, noise) {
      noise(0.12, 0.25, 900, 1.2);
      tone('triangle', 523, 523, 0.5, 0.14, 0.08); tone('triangle', 659, 659, 0.5, 0.12, 0.08); tone('triangle', 784, 784, 0.5, 0.12, 0.08);
      tone('triangle', 1047, 1047, 0.6, 0.12, 0.3);
    })
  };
})();
