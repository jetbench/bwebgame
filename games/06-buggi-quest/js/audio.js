/* 6번 소리(칼·화살·마법·레벨업·강화 망치·보스 뿔피리). 소리 엔진은 사이트 공용 shared/audio.js (BuggiAudio, 5번이 만든 것) 를 쓴다.
 * 이 파일은 6번 소리 모양만 정의. Web Audio 합성(파일 없음), 첫 입력에서 연다. 음소거 버튼 + M 키. */
(function () {
  'use strict';
  var G = window.G, lastHit = 0;
  var A = window.BuggiAudio.create({ volume: 0.5, muted: G.storage.getMute(), onMute: G.storage.setMute });
  var play = A.play;   // fn(tone, noise, ...인자)
  G.audio = {
    unlock: A.unlock,
    isMuted: A.isMuted,
    toggleMute: A.toggleMute,
    swing: play(function (tone, noise) { noise(0.09, 0.18, 2400, 1.2); }),
    shoot: play(function (tone, noise, mage) { if (mage) tone('sine', 660, 990, 0.12, 0.08); else noise(0.06, 0.12, 4200, 2); }),
    hit: play(function (tone, noise, crit) { var t = Date.now(); if (t - lastHit < 50) return; lastHit = t; tone('square', crit ? 420 : 300, 120, 0.07, crit ? 0.09 : 0.06); }),
    kill: play(function (tone, noise) { tone('triangle', 520, 780, 0.1, 0.1); tone('triangle', 780, 1040, 0.1, 0.08, 0.06); }),
    coin: play(function (tone, noise) { tone('square', 1320, 1320, 0.05, 0.05); tone('square', 1760, 1760, 0.08, 0.05, 0.05); }),
    hurt: play(function (tone, noise) { tone('sawtooth', 220, 110, 0.14, 0.09); }),
    cast: play(function (tone, noise, id) { var f = { dash: 260, whirl: 330, wall: 200, quake: 120, roar: 180, fireball: 440, frost: 880, spring: 660, meteor: 300, chain: 1100, spirit: 990, triple: 770, windstep: 550, rain: 700, bigspirit: 880 }[id] || 500; tone('triangle', f, f * 1.5, 0.22, 0.12); noise(0.2, 0.08, f * 3, 1); }),
    boom: play(function (tone, noise, big) { noise(big ? 0.5 : 0.25, big ? 0.3 : 0.18, big ? 500 : 900, 0.8); tone('sine', big ? 120 : 180, 60, big ? 0.4 : 0.2, 0.15); }),
    lvup: play(function (tone, noise) { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone('triangle', f, f, 0.22, 0.12, i * 0.08); }); tone('sine', 2093, 2093, 0.5, 0.05, 0.42); }),
    pot: play(function (tone, noise) { tone('sine', 500, 900, 0.18, 0.1); }),
    forge: play(function (tone, noise, i) { noise(0.06, 0.25, 3000, 3, 0); tone('square', 880 + i * 60, 880 + i * 60, 0.05, 0.05); }),
    success: play(function (tone, noise) { [784, 988, 1175, 1568].forEach(function (f, i) { tone('triangle', f, f, 0.25, 0.13, i * 0.09); }); }),
    fail: play(function (tone, noise) { tone('triangle', 392, 330, 0.25, 0.1); tone('triangle', 330, 262, 0.35, 0.1, 0.2); }),
    horn: play(function (tone, noise) { tone('sawtooth', 196, 196, 0.5, 0.06); tone('sawtooth', 262, 262, 0.7, 0.06, 0.35); }),
    telegraph: play(function (tone, noise) { tone('sine', 300, 600, 0.3, 0.06); }),
    region: play(function (tone, noise) { [392, 523.25, 659.25].forEach(function (f, i) { tone('sine', f, f, 0.4, 0.07, i * 0.12); }); }),
    click: play(function (tone, noise) { tone('triangle', 700, 700, 0.04, 0.06); }),
    dead: play(function (tone, noise) { [392, 330, 262, 196].forEach(function (f, i) { tone('triangle', f, f, 0.3, 0.08, i * 0.15); }); })
  };
})();
