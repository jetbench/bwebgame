/* 8번 소리: 공용 엔진 ../../shared/audio.js (BuggiAudio) 위에. 파일 없이 Web Audio 합성.
 * 계속 나는 소리(엔진·타이어 끽·빗소리)는 같은 AudioContext(A.context()) 에 노드를 직접 만들고, 한 번 소리는 A.play.
 * 엔진 = 톱니 + 사각 두 겹(회전수 → 음높이, 기어 5단 흉내) → 저역 필터. 타이어 = 띠 잡음(미끄럼 각 → 크기·음높이).
 * 공용 파일을 못 읽으면 소리 없이 동작. 음소거·일시정지·탭 숨김이면 계속 소리도 0. */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG;
  var A = window.BuggiAudio ? window.BuggiAudio.create({ volume: C.masterVolume, muted: G.storage.getMute(), onMute: G.storage.setMute }) : null;
  function nop() { }
  function p(fn) { return A ? A.play(fn) : nop; }
  var loop = null;   // {ac, out, eng1, eng2, engF, engG, tire, tireF, tireG, rainG}
  function ensureLoop() {
    if (loop || !A) return loop;
    var ac = A.context(); if (!ac) return null;
    try {
      var out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
      var engF = ac.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 900; engF.Q.value = 3;
      var engG = ac.createGain(); engG.gain.value = 0;
      var e1 = ac.createOscillator(); e1.type = 'sawtooth'; e1.frequency.value = 60;
      var e2 = ac.createOscillator(); e2.type = 'square'; e2.frequency.value = 30;
      var e2g = ac.createGain(); e2g.gain.value = 0.5;
      e1.connect(engF); e2.connect(e2g); e2g.connect(engF); engF.connect(engG); engG.connect(out);
      e1.start(); e2.start();
      var len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var tn = ac.createBufferSource(); tn.buffer = buf; tn.loop = true;
      var tireF = ac.createBiquadFilter(); tireF.type = 'bandpass'; tireF.frequency.value = 1800; tireF.Q.value = 6;
      var tireG = ac.createGain(); tireG.gain.value = 0;
      tn.connect(tireF); tireF.connect(tireG); tireG.connect(out); tn.start();
      var rn = ac.createBufferSource(); rn.buffer = buf; rn.loop = true; rn.playbackRate.value = 0.7;
      var rainF = ac.createBiquadFilter(); rainF.type = 'highpass'; rainF.frequency.value = 2500;
      var rainG = ac.createGain(); rainG.gain.value = 0;
      rn.connect(rainF); rainF.connect(rainG); rainG.connect(out); rn.start();
      var wn = ac.createBufferSource(); wn.buffer = buf; wn.loop = true; wn.playbackRate.value = 0.5;
      var windF = ac.createBiquadFilter(); windF.type = 'lowpass'; windF.frequency.value = 500;
      var windG = ac.createGain(); windG.gain.value = 0;
      wn.connect(windF); windF.connect(windG); windG.connect(out); wn.start();
      // 부스터 분사음: 띠 잡음 + 낮은 톱니 웅 (부스터 중에만)
      var bn = ac.createBufferSource(); bn.buffer = buf; bn.loop = true; bn.playbackRate.value = 1.3;
      var boostF = ac.createBiquadFilter(); boostF.type = 'bandpass'; boostF.frequency.value = 1400; boostF.Q.value = 1.2;
      var boostG = ac.createGain(); boostG.gain.value = 0;
      bn.connect(boostF); boostF.connect(boostG); boostG.connect(out); bn.start();
      var bo = ac.createOscillator(); bo.type = 'sawtooth'; bo.frequency.value = 70;
      var boF = ac.createBiquadFilter(); boF.type = 'lowpass'; boF.frequency.value = 400;
      var boG = ac.createGain(); boG.gain.value = 0;
      bo.connect(boF); boF.connect(boG); boG.connect(out); bo.start();
      // (v0.4) 모래 미끄러지는 소리: 낮은 띠 잡음 「사아악」 (모래 구간에서 미끄러질 때)
      var sn = ac.createBufferSource(); sn.buffer = buf; sn.loop = true; sn.playbackRate.value = 0.8;
      var sandF = ac.createBiquadFilter(); sandF.type = 'bandpass'; sandF.frequency.value = 700; sandF.Q.value = 0.9;
      var sandG = ac.createGain(); sandG.gain.value = 0;
      sn.connect(sandF); sandF.connect(sandG); sandG.connect(out); sn.start();
      loop = { sandF: sandF, sandG: sandG, boostF: boostF, boostG: boostG, bo: bo, boG: boG, windF: windF, windG: windG, ac: ac, out: out, e1: e1, e2: e2, engF: engF, engG: engG, tireF: tireF, tireG: tireG, rainG: rainG };
    } catch (e) { loop = null; }
    return loop;
  }
  function set(param, v, tc) { try { param.setTargetAtTime(v, loop.ac.currentTime, tc || 0.05); } catch (e) { param.value = v; } }

  G.audio = {
    unlock: function () { if (A) { A.unlock(); ensureLoop(); } },
    isMuted: function () { return A ? A.isMuted() : true; },
    toggleMute: function () { var m = A ? A.toggleMute() : true; if (loop) set(loop.out.gain, m ? 0 : 1, 0.02); return m; },
    /** 매 프레임: on = 달리는 중(일시정지·메뉴 아님), spd m/s, top, gas, slip(0~1 미끄럼), boost, rain */
    update: function (o) {
      var L = ensureLoop(); if (!L) return;
      var live = o.on && !(A && A.isMuted());
      set(L.out.gain, live ? 1 : 0, 0.08);
      if (!live) return;
      // 5단 기어 흉내: 속도 구간마다 회전수가 올라갔다가 떨어짐
      var r = Math.min(1.25, o.spd / Math.max(1, o.top)), g = Math.min(4, Math.floor(r * 5)), inG = r * 5 - g;
      var rpm = 0.28 + inG * 0.62 + g * 0.03 + (o.boost ? 0.12 : 0);
      var f = 48 + rpm * 110;
      set(L.e1.frequency, f, 0.04); set(L.e2.frequency, f / 2, 0.04);
      set(L.engF.frequency, 500 + rpm * 1500 + (o.gas ? 500 : 0), 0.06);
      set(L.engG.gain, 0.05 + (o.gas ? 0.05 : 0.015) + (o.boost ? 0.03 : 0), 0.08);
      var s = Math.min(1, o.slip);
      set(L.tireG.gain, s > 0.05 ? 0.05 + s * 0.14 : 0, 0.05);
      // (v0.4) 차지 1 → 2 → 3단마다 타이어 소리 반음씩 ↑ (2^(단계/12))
      set(L.tireF.frequency, (1300 + s * 900 + Math.min(600, o.spd * 10)) * Math.pow(2, (o.stage | 0) / 12), 0.03);
      var sd = Math.min(1, o.sand || 0);
      set(L.sandG.gain, sd > 0 ? 0.05 + sd * 0.12 : 0, 0.06); set(L.sandF.frequency, 500 + sd * 500 + Math.min(400, o.spd * 6), 0.08);
      set(L.rainG.gain, o.rain ? 0.05 : 0, 0.3);
      var wk = Math.min(1, o.spd / 50);   // 바람 소리: 빠를수록·부스터
      var wg = Math.min(1, o.wind || 0);   // (v0.4) 제주 옆바람: 바람 소리 크게·높게
      set(L.windG.gain, wk * wk * 0.12 + (o.boost ? 0.06 : 0) + wg * 0.16, 0.15); set(L.windF.frequency, 300 + wk * 900 + (o.boost ? 600 : 0) + wg * 700, 0.15);
      var bk = o.boost ? (o.boostKind === 'kick' ? 0.55 : 1) : 0;
      set(L.boostG.gain, bk * 0.09, bk ? 0.02 : 0.12); set(L.boostF.frequency, 1100 + wk * 1400, 0.1);
      set(L.boG.gain, bk * 0.05, bk ? 0.02 : 0.15); set(L.bo.frequency, 60 + wk * 50, 0.1);
    },
    silence: function () { if (loop) set(loop.out.gain, 0, 0.03); },
    count: p(function (tone) { tone('square', 660, 660, 0.14, 0.08); }),
    go: p(function (tone) { tone('square', 1320, 1320, 0.32, 0.09); tone('triangle', 660, 660, 0.32, 0.06); }),
    /** 드리프트 끝 (점수 쌓임): 콤보가 높을수록 음이 올라감 */
    bank: p(function (tone, noise, combo) { var k = Math.pow(2, Math.min(4, Math.max(0, (combo || 1) - 1)) / 12); tone('triangle', 660 * k, 990 * k, 0.12, 0.08); tone('sine', 1320 * k, 1320 * k, 0.16, 0.05, 0.08); }),
    grade: p(function (tone) { [783.99, 1046.5, 1318.5].forEach(function (f, i) { tone('triangle', f, f, 0.16, 0.07, i * 0.06); }); }),
    /** 체인 끊김: 유리 깨지듯 짧게 내려감 */
    broke: p(function (tone, noise) { noise(0.12, 0.12, 4200, 3); tone('triangle', 880, 440, 0.18, 0.06); tone('triangle', 660, 330, 0.18, 0.04, 0.05); }),
    fail: p(function (tone, noise) { noise(0.25, 0.2, 500, 0.8); tone('square', 200, 120, 0.2, 0.05); }),
    /** 부스터 「쾅」: 낮은 쿵 + 바람 휘익 (이어서 분사음 루프) */
    boost: p(function (tone, noise) { tone('sine', 110, 45, 0.35, 0.28); noise(0.7, 0.22, 900, 0.6); noise(0.5, 0.12, 3000, 1.2, 0.05); }),
    /** 순간 부스트: 짧게 위로 휙 + 밝은 딩 */
    kick: p(function (tone, noise) { noise(0.28, 0.16, 2200, 1.4); tone('sawtooth', 220, 660, 0.16, 0.07); tone('triangle', 1318.5, 1760, 0.14, 0.06, 0.04); }),
    /** 부스터 저장 (게이지 가득) */
    stock: p(function (tone) { tone('triangle', 987.77, 987.77, 0.08, 0.091); tone('triangle', 1479.98, 1479.98, 0.16, 0.091, 0.07); }),   // v0.3: +30%
    /** (v0.3) 차지 단계 ↑ 짧은 띠링: 2단 988Hz · 3단 1480Hz */
    stage: p(function (tone, noise, n) { var f = n >= 3 ? 1479.98 : 987.77; tone('triangle', f, f, 0.09, 0.08); tone('sine', f * 1.5, f * 1.5, 0.07, 0.035, 0.04); }),
    /** (v0.3.1) 부스트 발동 단계 음 (공용 ../../shared/feel.js tierNote): 1단 한 음 · 2단 두 음 · 3단 네 음 화음, 단계마다 높이도 다름 */
    tier: p(function (tone, noise, lv) { if (window.BuggiFeel) window.BuggiFeel.tierNote(tone, lv, { vol: 0.07 }); }),
    /** (v0.3) 큰 부스트: 저음 쿵(110 → 45Hz) + 바람 노이즈 0.5초 */
    big: p(function (tone, noise) { tone('sine', 110, 45, 0.4, 0.32); tone('triangle', 220, 90, 0.22, 0.08); noise(0.5, 0.22, 900, 0.6); noise(0.5, 0.1, 2600, 1.1, 0.04); }),
    wall: p(function (tone, noise, v) { var k = Math.min(1, (v || 3) / 14); noise(0.18, 0.12 + k * 0.25, 350, 0.9); tone('square', 120, 60, 0.12, 0.04 + k * 0.05); }),
    bump: p(function (tone, noise) { noise(0.1, 0.18, 700, 1.2); tone('triangle', 240, 160, 0.08, 0.06); }),
    lap: p(function (tone) { [659.25, 880].forEach(function (f, i) { tone('triangle', f, f, 0.18, 0.08, i * 0.09); }); }),
    finalLap: p(function (tone) { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone('square', f, f, 0.12, 0.05, i * 0.07); }); }),
    win: p(function (tone) { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone('triangle', f, f, 0.4, 0.1, i * 0.1); }); }),
    finish: p(function (tone) { [587.33, 739.99, 880].forEach(function (f, i) { tone('triangle', f, f, 0.3, 0.08, i * 0.1); }); }),
    // ───── (v0.4) 도시 기믹 · 여권 ─────
    /** 옆바람 오기 전: 바람 휘이잉 (낮게 → 높게 부풀다 사라짐) */
    gust: p(function (tone, noise) { noise(0.9, 0.2, 500, 0.7); noise(0.7, 0.12, 1400, 1.4, 0.15); tone('sine', 220, 330, 0.6, 0.02, 0.1); }),
    /** 모래 구간: 사락 (짧은 고역 잡음 + 낮은 잡음) */
    sandIn: p(function (tone, noise) { noise(0.35, 0.14, 2600, 2); noise(0.5, 0.12, 600, 0.8, 0.05); }),
    /** 헤어핀 예고: 딩딩 (높은 두 음) */
    hpBeep: p(function (tone) { tone('square', 1318.5, 1318.5, 0.06, 0.05); tone('square', 1318.5, 1318.5, 0.06, 0.05, 0.1); }),
    /** 여권 도장 쾅: 낮은 쿵 + 종이 탁 + 밝은 딩 */
    stamp: p(function (tone, noise) { tone('sine', 150, 60, 0.18, 0.25); noise(0.08, 0.2, 1800, 1.5); tone('triangle', 1046.5, 1046.5, 0.25, 0.07, 0.12); tone('triangle', 1568, 1568, 0.3, 0.05, 0.2); }),
    coin: p(function (tone) { tone('square', 988, 988, 0.06, 0.05); tone('square', 1318.5, 1318.5, 0.14, 0.05, 0.06); }),
    click: p(function (tone) { tone('triangle', 660, 880, 0.06, 0.1); }),
    bad: p(function (tone) { tone('square', 220, 200, 0.05, 0.03); tone('square', 200, 180, 0.05, 0.03, 0.06); })
  };
})();
