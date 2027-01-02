/* 출처: games/03-buggi-dig/js/audio.js 복사 (ensure·tone·noise 그대로) → 바꾼 점: 전역 SV, 음소거 키 buggi4_mute(SV.store),
 * 우주 배경음(55Hz 저음 드론 + 5음계 벨, 동면 중엔 낮고 먹먹하게), 효과음 6종(선택·자원 증가·감소·위기·동면 점프·도감 획득) + 경고음.
 * Web Audio 합성(파일 없음). 첫 사용자 입력(pointerdown/keydown) 뒤에 연다. 기본 음량은 작게(MASTER). */
(function () {
  'use strict';
  var SV = window.SV;
  var MASTER = 0.24, BGM = 0.13;          // 기본 작게 (v0.2.1: 0.32/0.22 → 0.24/0.13, 끄기 기본은 아님). 효과음은 master 에, 배경음은 bgm 버스(→ 저역 필터 → master)
  var ac = null, master = null, bgm = null, lp = null, noiseBuf = null, drone = [];
  var muted = SV.store.getMute(), mood = 'normal', bellT = null, started = false;

  function ensure() {
    if (ac) { if (ac.state === 'suspended' && !SV.paused && !document.hidden) { try { ac.resume(); } catch (e) { /* 무시 */ } } return ac; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : MASTER;
      master.connect(ac.destination);
      lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.Q.value = 0.4;
      bgm = ac.createGain(); bgm.gain.value = BGM;
      bgm.connect(lp); lp.connect(master);
      var len = Math.floor(ac.sampleRate * 0.5);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
    return ac;
  }
  function ready() { return ac && !muted && ac.state === 'running'; }

  function tone(type, f0, f1, dur, vol, delay, dest) {
    var t = ac.currentTime + (delay || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master);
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

  /* ───── 배경음: 55Hz 드론 (사인 + 5도 위 + 아주 느린 떨림) + 가끔 5음계 벨 ───── */
  var PENTA = [220, 246.94, 277.18, 329.63, 369.99, 440, 493.88, 554.37, 659.25];   // A 장조 5음계
  function startBgm() {
    if (started || !ac) return;
    started = true;
    try {
      [[55, 0.5, 'sine'], [82.41, 0.18, 'sine'], [110.3, 0.07, 'triangle']].forEach(function (d) {
        var o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
        o.type = d[2]; o.frequency.value = d[0];
        lfo.frequency.value = 0.07 + d[0] / 2000; lg.gain.value = d[1] * 0.35;
        lfo.connect(lg); lg.connect(g.gain);
        g.gain.value = d[1];
        o.connect(g); g.connect(bgm);
        o.start(); lfo.start();
        drone.push(o, lfo);
      });
    } catch (e) { /* 무시 */ }
    bell();
  }
  function bell() {
    var wait = mood === 'sleep' ? 5.5 + Math.random() * 4 : 2.6 + Math.random() * 3.4;
    bellT = setTimeout(function () {
      if (ready() && !SV.paused) {
        try {
          var f = PENTA[Math.floor(Math.random() * PENTA.length)] * (mood === 'sleep' ? 0.5 : 1);
          tone('sine', f, f, 2.6, 0.16, 0, bgm); tone('sine', f * 2, f * 2, 1.2, 0.035, 0.01, bgm);
          if (Math.random() < 0.35) { var f2 = PENTA[Math.floor(Math.random() * PENTA.length)] * (mood === 'sleep' ? 0.5 : 1); tone('sine', f2, f2, 2.2, 0.1, 0.42, bgm); }
        } catch (e) { /* 무시 */ }
      }
      bell();
    }, wait * 1000);
  }
  /** 동면 중: 낮고 먹먹하게 (저역 필터를 내리고 배경음을 줄임) */
  function setMood(m) {
    if (m === mood) return;
    mood = m;
    if (!ac) return;
    var t = ac.currentTime;
    try {
      lp.frequency.cancelScheduledValues(t); bgm.gain.cancelScheduledValues(t);
      lp.frequency.setTargetAtTime(m === 'sleep' ? 320 : 2400, t, 0.4);
      bgm.gain.setTargetAtTime(m === 'sleep' ? BGM * 0.55 : BGM, t, 0.4);
    } catch (e) { /* 무시 */ }
  }

  SV.audio = {
    /** 첫 입력에서 부른다: 오디오 열기 + 배경음 시작 */
    unlock: function () { if (ensure()) startBgm(); },
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted; SV.store.setMute(muted);
      if (ensure()) { startBgm(); master.gain.value = muted ? 0 : MASTER; }
      return muted;
    },
    mood: setMood,
    /** 일시정지·탭 숨김: 소리 멈춤 */
    suspend: function () { if (ac && ac.state === 'running') { try { ac.suspend(); } catch (e) { /* 무시 */ } } },
    resume: function () { if (ac && ac.state === 'suspended') { try { ac.resume(); } catch (e) { /* 무시 */ } } },
    /** 선택 (버튼) */
    select: play(function () { tone('triangle', 660, 880, 0.06, 0.08); }),
    /** 자원 증가: 오르는 두 음 */
    gain: play(function () { tone('sine', 659.25, 659.25, 0.12, 0.1); tone('sine', 987.77, 987.77, 0.18, 0.09, 0.07); }),
    /** 자원 감소: 내려가는 낮은 음 */
    loss: play(function () { tone('triangle', 330, 220, 0.22, 0.12); noise(0.12, 0.05, 900, 1); }),
    /** 위기 카드: 낮은 두 번 울림 */
    crisis: play(function () { tone('sawtooth', 147, 140, 0.18, 0.06); tone('sawtooth', 147, 120, 0.3, 0.06, 0.22); tone('sine', 73.4, 60, 0.5, 0.18); }),
    /** 동면 점프: 길게 내려가는 휘익 + 낮은 종 */
    sleep: play(function () { tone('sine', 880, 110, 1.6, 0.1); noise(1.2, 0.06, 2400, 0.7); tone('sine', 220, 220, 2.4, 0.08, 0.9); }),
    /** 도감 획득: 5음계 아르페지오 */
    dex: play(function () { [659.25, 739.99, 880, 1108.7, 1318.5].forEach(function (f, i) { tone('sine', f, f, 0.32, 0.09, i * 0.06); }); }),
    /** (v0.3) 자원 떠오름: 늘면 880Hz 사인 60ms · 줄면 220Hz 삼각 90ms. 음량 = 자원 증가·감소 효과음(0.1)보다 −8dB (0.1 × 10^(−8/20) ≈ 0.04) */
    tick: play(function (up) { if (up) tone('sine', 880, 880, 0.06, 0.04); else tone('triangle', 220, 220, 0.09, 0.04); }),
    /** (v0.3) 위기 컷인: 110Hz 150ms 두 번 */
    cut: play(function () { tone('sine', 110, 110, 0.15, 0.16); tone('sine', 110, 110, 0.15, 0.16, 0.22); }),
    /** (v0.3) 발사 카운트다운 삑 (last = 「발사!」) */
    count: play(function (last) { tone('sine', last ? 988 : 660, last ? 988 : 660, last ? 0.22 : 0.09, 0.08); if (last) noise(0.6, 0.05, 900, 0.7); }),
    /** (v0.3) 스티커 붙임: 찰칵 + 톡 */
    sticker: play(function () { noise(0.04, 0.09, 3800, 2); tone('triangle', 1046.5, 1568, 0.12, 0.07, 0.05); tone('sine', 523.25, 523.25, 0.18, 0.05, 0.05); }),
    /** 위험 경고 (자원 15 이하, 그 자원마다 한 번) */
    warn: play(function () { tone('square', 880, 880, 0.09, 0.05); tone('square', 660, 660, 0.12, 0.05, 0.13); })
  };

  // 첫 사용자 입력 뒤에 오디오를 연다 (자동 재생 막힘 대비)
  function first() { SV.audio.unlock(); }
  window.addEventListener('pointerdown', first, true);
  window.addEventListener('keydown', first, true);
  document.addEventListener('visibilitychange', function () { if (document.hidden) SV.audio.suspend(); else if (!SV.paused) SV.audio.resume(); });
})();
