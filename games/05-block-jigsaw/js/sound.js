/* 5번 소리: 공용 엔진 ../../shared/audio.js (BuggiAudio) 위에 나무 조각 소리만 정의. 공용 파일을 못 읽으면 소리 없이 동작. */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG;
  var A = window.BuggiAudio ? window.BuggiAudio.create({ volume: C.masterVolume, muted: G.storage.getMute(), onMute: G.storage.setMute }) : null;
  function nop() { }
  function p(fn) { return A ? A.play(fn) : nop; }
  var semi = function (f, n) { return f * Math.pow(2, n / 12); };
  var PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  G.audio = {
    unlock: function () { if (A) A.unlock(); },
    isMuted: function () { return A ? A.isMuted() : true; },
    toggleMute: function () { return A ? A.toggleMute() : true; },
    /** 집기: 나무 '똑' */
    pick: p(function (tone, noise) { noise(0.03, 0.18, 2600, 5); tone('triangle', 700, 900, 0.04, 0.08); }),
    /** 돌리기: 짧은 '틱' */
    turn: p(function (tone, noise) { noise(0.02, 0.12, 3800, 6); tone('square', 1200, 1100, 0.025, 0.03); }),
    /** 놓기: 나무 블록 '딱' + 놓은 수만큼 올라가는 음 (그림이 드러나는 손맛) */
    place: p(function (tone, noise, k) {
      noise(0.05, 0.32, 1500, 3);
      tone('sine', 220, 160, 0.08, 0.2);
      var f = semi(523.25, PENTA[Math.min(PENTA.length - 1, k | 0)]);
      tone('triangle', f, f, 0.14, 0.09, 0.03);
    }),
    back: p(function (tone, noise) { noise(0.04, 0.12, 900, 2); tone('triangle', 500, 380, 0.07, 0.07); }),
    bad: p(function (tone) { tone('square', 220, 200, 0.05, 0.035); tone('square', 200, 180, 0.05, 0.03, 0.06); }),
    hint: p(function (tone) { [880, 1174.7, 880].forEach(function (f, i) { tone('sine', f, f, 0.12, 0.08, i * 0.12); }); }),
    /** 완성 공개: 부드러운 아르페지오 */
    reveal: p(function (tone) { [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach(function (f, i) { tone('triangle', f, f, 0.5, 0.12, i * 0.09); tone('sine', f * 2, f * 2, 0.2, 0.03, i * 0.09); }); }),
    star: p(function (tone, noise, i) { var f = semi(987.77, (i | 0) * 4); tone('sine', f, f, 0.25, 0.12); tone('triangle', f * 1.5, f * 1.5, 0.15, 0.04, 0.04); }),
    card: p(function (tone, noise) { noise(0.12, 0.1, 5000, 1); tone('triangle', 784, 1568, 0.18, 0.08); }),
    /** 힌트 다 씀 (v0.1.1): 짧게 「똑」 두 번 */
    hintNo: p(function (tone) { tone('triangle', 660, 620, 0.06, 0.06); tone('triangle', 520, 500, 0.07, 0.05, 0.08); }),
    click: p(function (tone) { tone('triangle', 660, 880, 0.06, 0.1); })
  };
})();
