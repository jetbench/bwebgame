/* 11번 소리 — 공용 ../../shared/audio.js (BuggiAudio) 위에서 합성(파일 없음). 공용 파일을 못 읽어도 소리 없이 동작.
 * 나무딱따기 출발음(총소리 아님) · 발구름(퍼펙트 스텝 연속이면 반음씩 위로) · 스톤 "딱"(충격 세기에 비례한 음높이) · 짧은 팡파르 · 작은 관중 환호(끄기 가능) · 기록 갱신 오음음계 3음 */
(function () {
  'use strict';
  var G = window.G, ST = G.storage;
  var A = window.BuggiAudio ? window.BuggiAudio.create({ volume: 0.5, muted: ST.getMute(), onMute: ST.setMute }) : null;
  var F = window.BuggiFeel;
  function P(fn) { return A ? A.play(fn) : function () {}; }
  function ratio(n) { return Math.pow(2, n / 12); }
  var S = {
    raw: A,
    unlock: function () { if (A) A.unlock(); },
    isMuted: function () { return A ? A.isMuted() : true; },
    toggleMute: function () { return A ? A.toggleMute() : true; },
    crowdOn: true,
    last: null,   // 검사용 마지막 소리 {k, f}
    /** 나무딱따기 두 번 딱딱 */
    clapper: P(function (tone, noise) { noise(0.035, 0.32, 2400, 6); tone('square', 980, 620, 0.03, 0.08); noise(0.03, 0.26, 2100, 6, 0.07); tone('square', 900, 560, 0.03, 0.06, 0.07); }),
    ready: P(function (tone) { tone('sine', 520, 520, 0.08, 0.05); }),
    step: P(function (tone, noise, kind, streak) {
      noise(0.04, 0.12, 180, 1.2);
      if (kind === 'perfect') { var semi = F ? F.comboSemi(streak + 1, 2, 7) : 0, f = 392 * ratio(semi); tone('triangle', f, f * 1.02, 0.07, 0.07); S.last = { k: 'step', f: f, semi: semi }; }
    }),
    extra: P(function (tone) { tone('sine', 200, 160, 0.04, 0.03); }),
    warn: P(function (tone) { tone('square', 330, 250, 0.16, 0.06); tone('square', 330, 250, 0.16, 0.05, 0.2); }),
    takeoff: P(function (tone, noise) { noise(0.06, 0.2, 140, 1); tone('triangle', 260, 520, 0.12, 0.06); }),
    arch: P(function (tone) { tone('sine', 880, 1320, 0.1, 0.05); }),
    knock: P(function (tone, noise) { tone('triangle', 1400, 900, 0.09, 0.07); noise(0.08, 0.12, 900, 3, 0.04); }),
    land: P(function (tone, noise) { noise(0.12, 0.18, 220, 0.8); }),
    /** 스톤 "딱": 세기 p(0~1) 클수록 높고 큼 */
    hit: P(function (tone, noise, p) { var f = 620 + 900 * p; tone('triangle', f, f * 0.8, 0.05, 0.05 + 0.08 * p); noise(0.025, 0.1 + 0.15 * p, 2600, 4); S.last = { k: 'hit', f: f }; }),
    slide: P(function (tone, noise) { noise(0.25, 0.05, 420, 0.7); }),
    sweep: P(function (tone, noise) { noise(0.06, 0.05, 1600, 1.5); }),
    fanfare: P(function (tone) { [0, 4, 7, 12].forEach(function (n, i) { var f = 523.25 * ratio(n); tone('square', f, f, 0.12 + (i === 3 ? 0.18 : 0), 0.045, i * 0.11); tone('triangle', f / 2, f / 2, 0.12, 0.04, i * 0.11); }); }),
    /** 기록 갱신: 오음음계 3음 (솔·라·레) */
    record: P(function (tone) { [784, 880, 1174.66].forEach(function (f, i) { tone('triangle', f, f, 0.12, 0.07, i * 0.075); }); S.last = { k: 'record' }; }),
    medal: P(function (tone) { tone('sine', 1318, 1318, 0.15, 0.06); tone('sine', 1760, 1760, 0.2, 0.04, 0.08); }),
    bounce: P(function (tone) { tone('sine', 700, 500, 0.06, 0.05); }),
    tick: P(function (tone) { tone('sine', 660, 660, 0.04, 0.04); }),
    crowd: P(function (tone, noise, big) { if (!S.crowdOn) return; noise(big ? 0.9 : 0.5, big ? 0.09 : 0.05, 1100, 0.6); noise(big ? 0.7 : 0.4, big ? 0.05 : 0.03, 2300, 0.9, 0.08); })
  };
  G.sound = S;
})();
