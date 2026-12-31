/* 6번 소리(칼·화살·마법·레벨업·강화 망치·보스 뿔피리). 소리 엔진은 사이트 공용 shared/audio.js (BuggiAudio, 5번이 만든 것) 를 쓴다.
 * 이 파일은 6번 소리 모양만 정의. Web Audio 합성(파일 없음), 첫 입력에서 연다. 음소거 버튼 + M 키. */
(function () {
  'use strict';
  var G = window.G, lastHit = 0;
  var A = window.BuggiAudio.create({ volume: 0.5, muted: G.storage.getMute(), onMute: G.storage.setMute });
  var play = A.play;   // fn(tone, noise, ...인자)
  // 낮게 깔리는 바람·웅웅 소리 (v0.3 6단계 어두운 분위기). 공용 엔진과 따로 작은 AudioContext 하나, 음소거 따라감
  var amb = null;
  function ambStart() {
    if (amb || A.isMuted()) return;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      var ac = new AC(), out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
      var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; lp.connect(out);
      [55, 55.6, 82.4].forEach(function (f, i) { var o = ac.createOscillator(), g = ac.createGain(); o.type = i === 2 ? 'sine' : 'sawtooth'; o.frequency.value = f; g.gain.value = i === 2 ? 0.25 : 0.12; o.connect(g); g.connect(lp); o.start(); });
      var len = ac.sampleRate * 2, nb = ac.createBuffer(1, len, ac.sampleRate), d = nb.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { last = (last + (Math.random() * 2 - 1) * 0.02) / 1.02; d[i] = last * 3.5; }   // 갈색 잡음 = 바람
      var ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true; var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 400; bp.Q.value = 0.6;
      var ng = ac.createGain(); ng.gain.value = 0.5; ns.connect(bp); bp.connect(ng); ng.connect(out); ns.start();
      var lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 180; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
      out.gain.setTargetAtTime(0.05, ac.currentTime, 2.5);
      amb = { ac: ac, out: out };
    } catch (e) { amb = null; }
  }
  function ambStop() { if (!amb) return; try { amb.ac.close(); } catch (e) { /* 무시 */ } amb = null; }
  G.audio = {
    unlock: function () { A.unlock(); if (G.CONFIG.mood && G.CONFIG.mood.on) ambStart(); },
    isMuted: A.isMuted,
    toggleMute: function () { var m = A.toggleMute(); if (m) ambStop(); else if (G.CONFIG.mood && G.CONFIG.mood.on) ambStart(); return m; },
    ambOn: function () { return !!amb; },
    swing: play(function (tone, noise) { noise(0.09, 0.18, 2400, 1.2); }),
    shoot: play(function (tone, noise, mage) { if (mage) tone('sine', 660, 990, 0.12, 0.08); else noise(0.06, 0.12, 4200, 2); }),
    hit: play(function (tone, noise, crit) { var t = Date.now(); if (t - lastHit < 50) return; lastHit = t; tone('square', crit ? 420 : 300, 120, 0.07, crit ? 0.07 : 0.045); tone('sine', crit ? 130 : 105, 42, crit ? 0.16 : 0.11, crit ? 0.16 : 0.11); noise(0.05, crit ? 0.12 : 0.07, 700, 1); }),   // 묵직한 저음 퉁
    kill: play(function (tone, noise) { tone('sine', 90, 36, 0.2, 0.15); noise(0.14, 0.12, 500, 0.8); tone('triangle', 660, 990, 0.08, 0.05, 0.03); }),   // 퍽 + 빛 조각 반짝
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
