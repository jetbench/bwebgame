/* 10번 소리: 공용 엔진 ../../shared/audio.js (BuggiAudio) + 공용 손맛 ../../shared/feel.js 위에 구슬·합체·BGM 만 정의. 공용 파일을 못 읽어도 소리 없이 동작. */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG;
  var A = window.BuggiAudio ? window.BuggiAudio.create({ volume: C.masterVolume, muted: G.storage.getMute(), onMute: G.storage.setMute }) : null;
  function nop() { }
  function p(fn) { return A ? A.play(fn) : nop; }
  // 명중 팝: 도레미솔라 (C D E G A, 오음음계) 한 칸씩 위로, 다섯 칸 넘으면 한 옥타브 위에서 다시
  var SCALE = [0, 2, 4, 7, 9];
  function popSemi(k) { k = Math.max(0, k | 0); return SCALE[k % 5] + 12 * Math.floor(k / 5); }
  var F = window.BuggiFeel;
  function ratio(semi) { return F ? F.ratio(semi) : Math.pow(2, semi / 12); }
  var beat = 0;
  G.audio = {
    unlock: function () { if (A) A.unlock(); },
    isMuted: function () { return A ? A.isMuted() : true; },
    toggleMute: function () { return A ? A.toggleMute() : true; },
    popSemi: popSemi,
    /** 명중 팝 (v0.2: k = 판 전체 콤보 번호 0~ — 어느 분대든 0.4초 안에 이어 맞히면 +1, 쉬면 0). 주파수 배수는 shared/feel.js ratio */
    pop: p(function (tone, noise, k, delay) { var f = 523.25 * ratio(Math.min(24, popSemi(k))), d = delay || 0; tone('triangle', f * 1.2, f, 0.07, 0.09, d); tone('sine', f * 2, f * 2, 0.04, 0.03, d + 0.01); }),
    /** (v0.2) 합체 줄 팝: n 개를 gap 초 간격으로, 오음음계로 한 칸씩 올라감 (k0 부터, 소리는 최대 10개) */
    popRun: p(function (tone, noise, n, k0, gap, delay) { for (var i = 0; i < Math.min(10, n); i++) { var f = 523.25 * ratio(Math.min(24, popSemi(k0 + i))), d = (delay || 0) + i * gap; tone('triangle', f * 1.2, f, 0.07, 0.08, d); tone('sine', f * 2, f * 2, 0.04, 0.025, d + 0.01); } }),
    /** (v0.2) 연쇄 ×n: 짧은 종 화음, n 마다 한 칸 위 */
    chain: p(function (tone, noise, n) { var b = 784 * ratio(popSemi(Math.min(8, n - 2))); [0, 4, 7, 12].forEach(function (s2, i) { var f = b * ratio(s2); tone('triangle', f, f, 0.12, 0.07, i * 0.04); }); }),
    tap: p(function (tone) { tone('triangle', 660, 880, 0.05, 0.07); }),
    /** 탭 거부 (컨베이어 가득·잠김): 낮은 「뿡」 */
    deny: p(function (tone) { tone('square', 180, 140, 0.09, 0.05); tone('square', 150, 120, 0.08, 0.04, 0.07); }),
    wait: p(function (tone) { tone('sine', 440, 330, 0.08, 0.06); }),
    leave: p(function (tone) { tone('triangle', 784, 1175, 0.08, 0.05); }),
    gather: p(function (tone) { [392, 494, 587].forEach(function (f, i) { tone('triangle', f, f, 0.08, 0.06, i * 0.08); }); }),
    /** 빅 버기 합체 「쿵」 (낮게) */
    thud: p(function (tone, noise) { tone('sine', 110, 46, 0.32, 0.22); noise(0.16, 0.14, 240, 0.8); tone('triangle', 220, 110, 0.14, 0.08); }),
    unlockKey: p(function (tone) { [880, 1175, 1568].forEach(function (f, i) { tone('triangle', f, f, 0.09, 0.06, i * 0.05); }); }),
    reveal: p(function (tone) { tone('sine', 1320, 1760, 0.06, 0.04); }),
    heart: p(function (tone) { tone('sine', 70, 52, 0.12, 0.2); tone('sine', 64, 48, 0.12, 0.16, 0.16); }),
    win: p(function (tone) { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone('triangle', f, f, 0.16, 0.08, i * 0.09); }); }),
    lose: p(function (tone) { [392, 330, 262].forEach(function (f, i) { tone('triangle', f, f * 0.98, 0.16, 0.07, i * 0.12); }); }),
    click: p(function (tone) { tone('triangle', 880, 880, 0.03, 0.05); }),
    /** BGM 한 박 (8분음표): 낮은 베이스 + 사탕 종소리. 음계만 바뀌는 짧은 고리 */
    beat: p(function (tone, noise, i) {
      var BASS = [130.81, 130.81, 174.61, 196], MEL = [0, 4, 7, 9, 7, 4, 2, 4];
      var b = BASS[(i >> 3) % 4], k = i % 8;
      if (k === 0 || k === 4) tone('sine', b, b, 0.18, 0.05);
      if (k % 2 === 0) { var f = 523.25 * Math.pow(2, MEL[(i >> 1) % 8] / 12); tone('triangle', f, f, 0.09, 0.018); }
      if (k === 2 || k === 6) noise(0.03, 0.02, 7000, 3);
    }),
    nextBeat: function () { return beat++; }
  };
})();
