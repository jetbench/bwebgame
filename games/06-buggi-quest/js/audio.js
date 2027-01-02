/* 6번 소리(칼·화살·마법·레벨업·강화 망치·보스 뿔피리). 소리 엔진은 사이트 공용 shared/audio.js (BuggiAudio, 5번이 만든 것) 를 쓴다.
 * 이 파일은 6번 소리 모양만 정의. Web Audio 합성(파일 없음), 첫 입력에서 연다. 음소거 버튼 + M 키. */
(function () {
  'use strict';
  var G = window.G, lastHit = 0;
  var A = window.BuggiAudio.create({ volume: 0.5, muted: G.storage.getMute(), onMute: G.storage.setMute });
  var play = A.play;   // fn(tone, noise, ...인자)
  // 낮게 깔리는 바람·웅웅 소리 (v0.3 6단계 어두운 분위기). v0.5: 공용 엔진의 AudioContext 하나를 같이 씀 (따로 만들지 않음), 음소거 따라감
  var amb = null, ambHeld = false;
  function ambStart() {
    if (amb || A.isMuted()) return;
    var ac = A.context ? A.context() : null; if (!ac) return;
    try {
      var out = ac.createGain(), srcs = []; out.gain.value = 0; out.connect(ac.destination);
      var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; lp.connect(out);
      [55, 55.6, 82.4].forEach(function (f, i) { var o = ac.createOscillator(), g = ac.createGain(); o.type = i === 2 ? 'sine' : 'sawtooth'; o.frequency.value = f; g.gain.value = i === 2 ? 0.25 : 0.12; o.connect(g); g.connect(lp); o.start(); srcs.push(o); });
      var len = ac.sampleRate * 2, nb = ac.createBuffer(1, len, ac.sampleRate), d = nb.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { last = (last + (Math.random() * 2 - 1) * 0.02) / 1.02; d[i] = last * 3.5; }   // 갈색 잡음 = 바람
      var ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true; var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 400; bp.Q.value = 0.6;
      var ng = ac.createGain(); ng.gain.value = 0.5; ns.connect(bp); bp.connect(ng); ng.connect(out); ns.start(); srcs.push(ns);
      var lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 180; lfo.connect(lg); lg.connect(bp.frequency); lfo.start(); srcs.push(lfo);
      // 전투 긴장: 낮은 맥박 (몬스터가 몰려오면 살짝 올라감)
      var to = ac.createOscillator(), tg = ac.createGain(), tl = ac.createOscillator(), tlg = ac.createGain(); to.type = 'sawtooth'; to.frequency.value = 41.2; tg.gain.value = 0; to.connect(tg); tg.connect(lp);
      tl.frequency.value = 1.8; tlg.gain.value = 0; tl.connect(tlg); tlg.connect(tg.gain); to.start(); tl.start(); srcs.push(to, tl);
      if (!ambHeld) out.gain.setTargetAtTime(0.05, ac.currentTime, 2.5);
      amb = { ac: ac, out: out, lp: lp, bp: bp, ng: ng, tg: tg, tlg: tlg, reg: -1, ten: 0, srcs: srcs, tick: 0 };
      if (!ambHeld) amb.tick = setInterval(ambTick, 140);
    } catch (e) { amb = null; }
  }
  function ambStop() {
    if (!amb) return; clearInterval(amb.tick);
    amb.srcs.forEach(function (o) { try { o.stop(); } catch (e) { /* 무시 */ } });
    try { amb.out.disconnect(); } catch (e) { /* 무시 */ }
    amb = null;   // 공용 AudioContext 는 닫지 않음 (효과음이 함께 씀)
  }
  /** 일시정지·탭 숨김: 분위기 소리를 줄이고 setInterval 을 멈춤 (다시 놀면 이어서) */
  function ambHold(on) {
    on = !!on; if (on === ambHeld) return; ambHeld = on;
    if (!amb) return;
    var t = amb.ac.currentTime;
    if (on) { clearInterval(amb.tick); amb.tick = 0; amb.out.gain.setTargetAtTime(0, t, 0.15); }
    else { if (!amb.tick) amb.tick = setInterval(ambTick, 140); amb.out.gain.setTargetAtTime(0.05, t, 0.8); }
  }
  // 지역 소리: [저음 필터 Hz, 바람 대역 Hz, 바람 크기] + 지역 효과음(동굴 물방울 · 화산 불꽃 튐 · 얼음/사막 강한 바람)
  var AREG = [[220, 380, 0.5], [200, 300, 0.55], [260, 700, 0.9], [160, 260, 0.35], [240, 900, 1.1], [300, 220, 0.6], [240, 420, 0.35]];
  function ambRegion(i) {
    if (!amb || amb.reg === i) return; amb.reg = i; var q = AREG[i] || AREG[0], t = amb.ac.currentTime;
    amb.lp.frequency.setTargetAtTime(q[0], t, 1.5); amb.bp.frequency.setTargetAtTime(q[1], t, 1.5); amb.ng.gain.setTargetAtTime(q[2], t, 1.5);
  }
  function ambTension(k) { if (!amb) return; k = Math.max(0, Math.min(1, k)); if (Math.abs(k - amb.ten) < 0.05) return; amb.ten = k; var t = amb.ac.currentTime; amb.tg.gain.setTargetAtTime(k * 0.18, t, 0.8); amb.tlg.gain.setTargetAtTime(k * 0.12, t, 0.8); }
  function blip(f0, f1, dur, vol, type) {   // 지역 효과음 한 번 (같은 작은 AudioContext)
    var ac = amb.ac, o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(amb.out); o.start(t); o.stop(t + dur + 0.02);
  }
  function ambTick() {
    if (!amb || A.isMuted()) return;
    if (amb.reg === 3 && Math.random() < 0.18) blip(1400 + Math.random() * 900, 600, 0.18, 0.5);           // 동굴: 물방울
    if (amb.reg === 5 && Math.random() < 0.35) blip(180 + Math.random() * 200, 60, 0.05, 0.6, 'square');   // 화산: 불꽃 튐
    if (amb.reg === 1 && Math.random() < 0.04) blip(520, 380, 0.4, 0.25, 'triangle');                     // 숲: 먼 새 울음 (낮고 쓸쓸하게)
  }
  G.audio = {
    unlock: function () { A.unlock(); if (G.CONFIG.mood && G.CONFIG.mood.on) ambStart(); },
    isMuted: A.isMuted,
    toggleMute: function () { var m = A.toggleMute(); if (m) ambStop(); else if (G.CONFIG.mood && G.CONFIG.mood.on) ambStart(); return m; },
    ambOn: function () { return !!amb; },
    ambRegion: ambRegion, ambTension: ambTension, ambHold: ambHold, ambTicking: function () { return !!(amb && amb.tick); },
    /** 처치음 아래 낮은 한 겹 (뼈 = 부서지는 소리). v0.6: 연속 처치면 semi 반음씩 올라감 (main 이 0…+7, 1.5초 끊기면 0), 흔들림 ±3%만 */
    killLow: play(function (tone, noise, bone, semi) { var k = Math.pow(2, (semi || 0) / 12) * (0.97 + Math.random() * 0.06);
      if (bone) { noise(0.05, 0.16, 1800 * k, 2.2); noise(0.09, 0.1, 900 * k, 1.6, 0.03); tone('square', 150 * k, 60 * k, 0.07, 0.05); tone('sine', 72 * k, 40 * k, 0.16, 0.12); }
      else { tone('sine', 68 * k, 34 * k, 0.24, 0.16); noise(0.12, 0.08, 220 * k, 0.9); } }),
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
    // v0.4 무겁고 차가운 소리
    /** (v0.6.1) 범위 스킬 꼬리음 1개: 맞은 수 n 만큼 반음씩 살짝 높아짐 (2마리 = +1 … 최대 +7) */
    tail: play(function (tone, noise, n) { var semi = Math.min(7, Math.max(0, (n || 2) - 1)), f = 520 * Math.pow(2, semi / 12); tone('triangle', f, f * 1.12, 0.09, 0.05, 0.03); }),
    thud: play(function (tone, noise, big) { tone('sine', big ? 90 : 110, 38, big ? 0.22 : 0.14, big ? 0.2 : 0.13); noise(0.05, big ? 0.14 : 0.08, 260, 0.8); }),
    ice: play(function (tone, noise) { noise(0.12, 0.16, 5200, 3); tone('triangle', 2400, 900, 0.14, 0.05); tone('sine', 140, 70, 0.18, 0.08); }),
    boomLow: play(function (tone, noise, n) { var k = Math.min(1, (n || 1) / 6); noise(0.5 + k * 0.3, 0.2 + k * 0.12, 320, 0.7); tone('sine', 70, 30, 0.6, 0.22 + k * 0.08); tone('sawtooth', 55, 32, 0.4, 0.05); }),
    screech: play(function (tone, noise) { tone('sawtooth', 880, 420, 0.22, 0.025); tone('sawtooth', 660, 300, 0.26, 0.02, 0.05); noise(0.15, 0.04, 1800, 2); }),
    elite: play(function (tone, noise) { tone('sawtooth', 73.4, 69.3, 0.9, 0.09); tone('sawtooth', 103.8, 98, 0.9, 0.06, 0.1); noise(0.6, 0.06, 600, 1.2); }),
    drop1: play(function (tone) { tone('triangle', 1180, 1180, 0.07, 0.035); tone('sine', 1770, 1770, 0.09, 0.02, 0.04); }),   // 희귀: 작고 맑은 '틱'
    drop2: play(function (tone, noise) { [659.3, 987.8, 1318.5].forEach(function (f, i) { tone('triangle', f, f, 0.32, 0.055, i * 0.06); }); noise(0.2, 0.025, 6000, 3, 0.05); }),   // 영웅: 차가운 종 세 번
    dropLegend: play(function (tone, noise) { tone('sine', 65.4, 49, 1.4, 0.2); tone('sawtooth', 130.8, 98, 0.9, 0.04); [523.3, 784, 1046.5, 1568].forEach(function (f, i) { tone('triangle', f, f * 1.01, 0.9, 0.05, 0.12 + i * 0.09); }); noise(0.9, 0.05, 5200, 2, 0.1); }),   // 전설: 깊은 울림 + 올라가는 종소리
    legend: play(function (tone, noise) { [392, 587.3, 784, 1174.7].forEach(function (f, i) { tone('triangle', f, f, 0.6, 0.06, i * 0.07); }); tone('sine', 98, 98, 0.9, 0.12); }),
    blink: play(function (tone, noise) { tone('sine', 1300, 300, 0.12, 0.06); noise(0.08, 0.06, 3000, 2); }),
    dead: play(function (tone, noise) { [392, 330, 262, 196].forEach(function (f, i) { tone('triangle', f, f, 0.3, 0.08, i * 0.15); }); })
  };
})();
