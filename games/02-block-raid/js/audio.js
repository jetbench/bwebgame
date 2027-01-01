/* 효과음: Web Audio 합성 (1번 게임 audio.js 의 tone/noise 를 복사해 새 소리로). 첫 입력에서 연다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;
  var ac = null, master = null, noiseBuf = null;
  var muted = G.storage.getMute();

  function ensure() {
    if (ac) { if (ac.state === 'suspended') { try { ac.resume(); } catch (e) { /* 무시 */ } } return ac; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : C.masterVolume;
      master.connect(ac.destination);
      var len = Math.floor(ac.sampleRate * 0.5);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
    return ac;
  }
  function ready() { return ac && !muted && ac.state === 'running'; }

  function tone(type, f0, f1, dur, vol, delay) {
    var t = ac.currentTime + (delay || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, q, delay) {
    var t = ac.currentTime + (delay || 0);
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf;
    f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.3), t + dur);
    f.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }
  function play(fn) { return function () { if (ready()) try { fn.apply(null, arguments); } catch (e) { /* 무시 */ } }; }

  // (v0.5.1) 공용 ../../shared/feel.js 의 comboSemi (콤보 2부터 +1반음, 최대 +7). 공용 파일이 없으면 같은 식
  function comboSemi(combo) { var H = C.hitFx; if (window.BuggiFeel) return window.BuggiFeel.comboSemi(combo, H.comboFrom, H.semiMax); return (combo || 0) >= H.comboFrom ? Math.min(H.semiMax, combo - H.comboFrom + 1) : 0; }
  var SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5, 1568];

  // ───── (v0.4) 스테이지 음악: config.music 의 16칸 순환 (앞을 0.2초 미리 예약, 탭 숨김·일시정지·음소거면 멈춤) ─────
  var mus = { idx: -1, step: 0, next: 0, timer: null, paused: false };
  function semi(n) { return 220 * Math.pow(2, n / 12); }
  function musicTick() {
    if (!ac || mus.idx < 0) return;
    var M = C.music[mus.idx]; if (!M) return;
    var spb = 60 / M.bpm / 2;   // 8분음표
    if (muted || mus.paused || ac.state !== 'running' || (typeof document !== 'undefined' && document.hidden)) { mus.next = ac.currentTime + 0.05; return; }
    if (mus.next < ac.currentTime - 0.5) mus.next = ac.currentTime + 0.05;
    while (mus.next < ac.currentTime + 0.2) {
      var k = mus.step % 16, d = mus.next - ac.currentTime;
      try {
        if (M.mel[k] >= 0) { tone(M.wave, semi(M.mel[k]), semi(M.mel[k]), spb * 1.6, M.vol, d); if (M.bell) tone('sine', semi(M.mel[k] + 12), semi(M.mel[k] + 12), spb * 0.8, M.vol * 0.35, d); }
        if (M.bass[k] >= 0) tone('triangle', semi(M.bass[k] - 12), semi(M.bass[k] - 12), spb * 3.2, M.vol * 1.3, d);
      } catch (e) { /* 무시 */ }
      mus.step++; mus.next += spb;
    }
  }

  G.audio = {
    unlock: ensure,
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted; G.storage.setMute(muted); ensure();
      if (master) master.gain.value = muted ? 0 : C.masterVolume;
      return muted;
    },
    /** 스테이지 음악 켜기 (stage 1~6, 0 이면 끄기) */
    music: function (stage) {
      ensure();
      var idx = (stage || 0) - 1;
      if (idx === mus.idx) return;
      mus.idx = idx; mus.step = 0; mus.next = ac ? ac.currentTime + 0.1 : 0;
      if (idx >= 0 && !mus.timer) mus.timer = setInterval(musicTick, 60);
      if (idx < 0 && mus.timer) { clearInterval(mus.timer); mus.timer = null; }
    },
    musicPause: function (p) { mus.paused = !!p; },
    musicStage: function () { return mus.idx + 1; },
    pickUp: play(function () { tone('sine', 700, 900, 0.06, 0.08); }),
    place: play(function () { noise(0.06, 0.25, 1800, 2); tone('triangle', 220, 160, 0.08, 0.18); }),
    bad: play(function () { tone('square', 200, 180, 0.08, 0.05); }),
    /** 콤보 음 높이: (v0.5.1) 콤보 2부터 콤보마다 +1반음, 최대 +7 (2 → +1, 3 → +2, 5 → +4, 8 → +7) */
    comboSemi: comboSemi,
    /** 줄 지우기: 콤보 2부터 반음씩 올라감 (comboSemi) */
    clear: play(function (lines, combo) {
      var up = window.BuggiFeel ? window.BuggiFeel.ratio(comboSemi(combo)) : Math.pow(2, comboSemi(combo) / 12);
      for (var i = 0; i < Math.min(lines + 1, 4); i++) {
        var f = SCALE[Math.min(i * 2, SCALE.length - 1)] * up;
        tone('triangle', f, f, 0.18, 0.18, i * 0.05);
        tone('sine', f * 2, f * 2, 0.08, 0.05, i * 0.05);
      }
      noise(0.18, 0.15, 3500, 1.5);
    }),
    hit: play(function (big) { noise(big ? 0.3 : 0.16, big ? 0.45 : 0.3, 900, 0.8); tone('sine', big ? 140 : 190, 60, 0.2, 0.3); }),
    shield: play(function () { tone('sine', 1200, 1500, 0.12, 0.1); tone('triangle', 600, 760, 0.14, 0.1); }),
    heal: play(function () { [659.25, 880, 1046.5].forEach(function (f, i) { tone('sine', f, f, 0.16, 0.1, i * 0.05); }); }),
    hurt: play(function () { noise(0.25, 0.4, 600, 0.7); tone('sawtooth', 160, 70, 0.25, 0.15); }),
    block: play(function () { noise(0.1, 0.3, 3000, 8); tone('square', 1800, 1700, 0.06, 0.04); }),
    junk: play(function () { noise(0.12, 0.25, 500, 1.2); tone('triangle', 120, 80, 0.12, 0.2); }),
    warn: play(function () { tone('square', 330, 300, 0.1, 0.05); }),
    pick: play(function () { tone('triangle', 660, 990, 0.12, 0.2); }),
    coin: play(function () { tone('square', 1320, 1320, 0.05, 0.05); tone('square', 1760, 1760, 0.08, 0.05, 0.045); }),
    kill: play(function () { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone('triangle', f, f, 0.25, 0.2, i * 0.07); }); }),
    rescue: play(function () { SCALE.forEach(function (f, i) { tone('triangle', f, f, 0.2, 0.18, i * 0.06); }); }),
    boss: play(function () { tone('sawtooth', 110, 80, 0.8, 0.2); tone('square', 220, 160, 0.6, 0.07, 0.1); }),
    over: play(function () { [523.25, 392, 311.13, 261.63].forEach(function (f, i) { tone('triangle', f, f * 0.98, 0.3, 0.2, i * 0.12); }); }),
    freeze: play(function () { [2093, 1760, 2349].forEach(function (f, i) { tone('sine', f, f * 1.02, 0.12, 0.06, i * 0.04); }); noise(0.2, 0.08, 6000, 3); }),
    crack: play(function () { noise(0.08, 0.25, 4500, 4); tone('square', 2400, 1800, 0.05, 0.04); }),
    lava: play(function () { noise(0.3, 0.2, 300, 0.8); tone('sawtooth', 90, 60, 0.3, 0.08); }),
    bomb: play(function () { noise(0.45, 0.5, 700, 0.6); tone('sine', 120, 40, 0.4, 0.35); }),
    bubble: play(function () { [0, 1, 2].forEach(function (i) { tone('sine', 700 + i * 260, 1300 + i * 260, 0.08, 0.09, i * 0.05); }); }),
    wave: play(function () { noise(0.6, 0.18, 800, 0.5); tone('sine', 300, 180, 0.5, 0.05); }),
    wind: play(function () { noise(0.7, 0.2, 1500, 0.4); }),
    lock: play(function () { tone('square', 180, 140, 0.12, 0.08); noise(0.08, 0.2, 2500, 6, 0.05); }),
    key: play(function () { [1568, 2093, 2637].forEach(function (f, i) { tone('triangle', f, f, 0.14, 0.1, i * 0.06); }); }),
    phase: play(function () { tone('sawtooth', 160, 70, 0.9, 0.18); tone('square', 320, 110, 0.7, 0.06, 0.1); noise(0.5, 0.2, 400, 0.6, 0.1); }),
    star: play(function (n) { var f = [1046.5, 1318.5, 1568][Math.min(2, n || 0)]; tone('triangle', f, f, 0.3, 0.2); tone('sine', f * 2, f * 2, 0.2, 0.06); }),
    stageClear: play(function () { [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { tone('triangle', f, f, 0.32, 0.18, i * 0.08); }); }),
    /** (v0.5) 8콤보 퍼펙트: 높은 종 소리 화음 */
    perfect: play(function () { [1568, 1975.5, 2349.3, 3136].forEach(function (f, i) { tone('triangle', f, f, 0.32, 0.14, i * 0.045); tone('sine', f * 2, f * 2, 0.18, 0.04, i * 0.045); }); }),
    /** (v0.5) 보스 전조 심장박동 (쿵-쿵) */
    heartbeat: play(function () { tone('sine', 70, 45, 0.16, 0.5); noise(0.08, 0.2, 180, 0.8); tone('sine', 62, 40, 0.14, 0.38, 0.19); }),
    /** (v0.5) 공명! 두 음이 겹쳐 울림 */
    reso: play(function () { [659.25, 987.77, 1318.5].forEach(function (f, i) { tone('sine', f, f, 0.5, 0.12, i * 0.06); tone('triangle', f * 1.005, f * 1.005, 0.45, 0.06, i * 0.06); }); }),
    win: play(function () { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone('triangle', f, f, 0.3, 0.2, i * 0.09); }); })
  };
})();
