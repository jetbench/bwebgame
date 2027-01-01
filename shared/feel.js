/* 사이트 공용 손맛(타격감) 모듈 (스프린트 #22, 회의 #24). 2번 블록 레이드 v0.5 의 히트스톱·흰 번쩍임·콤보 반음 상승을 꺼냈다.
 * 일반 script, 전역 window.BuggiFeel. DOM·캔버스를 직접 만지지 않음 (그리기는 각 게임이 alpha 값만 받아 그림). throw 하지 않음.
 * 쓰는 법:
 *   var F = BuggiFeel.create({ stopMax: 0.09 });      // 게임마다 하나
 *   F.hitstop(0.05)   → 연출 시간을 잠깐 멈춤 (입력·판 규칙은 게임이 따로 돌림 = 입력을 막지 않음)
 *   F.flash(0.08)     → 흰 번쩍임 시작 (같은 프레임에 F.flashAlpha() > 0)
 *   var dt = F.step(realDt)   → 매 프레임. 히트스톱 중이면 0 을 돌려줌 (연출용 dt), 번쩍임은 실제 시간으로 줄어듦
 *   BuggiFeel.comboSemi(콤보, 시작=2, 최대=7)  → 반음 수. 2 → +1, 3 → +2 … 최대 +7
 *   BuggiFeel.ratio(반음) → 주파수 배수 2^(n/12)
 *   BuggiFeel.comboNote(tone, 콤보, {from, max, base})  → shared/audio.js 의 tone(type,f0,f1,dur,vol,delay) 로 콤보 음 한 번
 *   BuggiFeel.tierNote(tone, 단계 1~3)  → 1·2·3단이 귀로 구분되는 소리 (1단 한 음 · 2단 두 음 · 3단 세 음 화음 + 한 옥타브 위)
 *   BuggiFeel.reduced() → prefers-reduced-motion (번쩍임 약하게, 흔들림 끔 기본은 각 게임 storage 가 정함)
 * 흔들림: 이 모듈은 흔들지 않는다. 각 게임의 흔들림 설정(끄기)과 상한(≤2px)을 그대로 쓴다 (BuggiFeel.SHAKE_MAX = 2). */
(function (root) {
  'use strict';
  function reduced() {
    try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function now() { try { return root.performance ? root.performance.now() : Date.now(); } catch (e) { return 0; } }
  /** 콤보 반음: combo ≥ from 부터 1반음씩, 최대 max. (회의 #24: 콤보 2부터) */
  function comboSemi(combo, from, max) {
    from = from == null ? 2 : from; max = max == null ? 7 : max; combo = combo || 0;
    return combo >= from ? Math.min(max, combo - from + 1) : 0;
  }
  function ratio(semi) { return Math.pow(2, (semi || 0) / 12); }

  function create(opt) {
    opt = opt || {};
    var f = {
      stopT: 0, flashT: 0, flashDur: 0, flashColor: '#FFFFFF',
      stopMax: opt.stopMax == null ? 0.09 : opt.stopMax,   // 히트스톱 상한 (초). 7번 0.06, 8번 0 (레이싱은 안 멈춤)
      reduce: opt.reduce == null ? reduced() : !!opt.reduce,
      last: null,   // 마지막 반응 {kind, at(ms), frame} — 검사용 (반응 ≤16ms 확인)
      /** 연출만 잠깐 멈춤. 더 긴 쪽이 이김, 상한 stopMax. 0 이면 아무것도 안 함 */
      hitstop: function (sec) {
        sec = Math.min(+sec || 0, f.stopMax);
        if (sec > f.stopT) f.stopT = sec;
        if (sec > 0) f.last = { kind: 'stop', at: now(), sec: sec };
        return f.stopT;
      },
      /** 흰 번쩍임 (sec 동안 1 → 0) */
      flash: function (sec, color) {
        f.flashT = f.flashDur = +sec || 0.08; if (color) f.flashColor = color;
        f.last = { kind: 'flash', at: now(), sec: f.flashDur };
      },
      /** 번쩍임 불투명도 (0~max). 움직임 줄이기면 40% 로 */
      flashAlpha: function (max) {
        if (f.flashT <= 0 || f.flashDur <= 0) return 0;
        var a = (max == null ? 1 : max) * (f.flashT / f.flashDur);
        return f.reduce ? a * 0.4 : a;
      },
      stopping: function () { return f.stopT > 0; },
      /** 매 프레임 실제 dt → 연출용 dt (히트스톱 중 0) */
      step: function (rdt) {
        var dt = rdt;
        if (f.stopT > 0) { f.stopT = Math.max(0, f.stopT - rdt); dt = 0; }
        if (f.flashT > 0) f.flashT = Math.max(0, f.flashT - rdt);
        return dt;
      },
      reset: function () { f.stopT = 0; f.flashT = 0; }
    };
    return f;
  }

  var C5 = 523.25;
  /** 콤보 음 (shared/audio.js tone 함수로). o.base = 기본 음(Hz, 기본 C6 1046.5), o.from·o.max = comboSemi */
  function comboNote(tone, combo, o) {
    o = o || {};
    var k = ratio(comboSemi(combo, o.from, o.max)), b = (o.base || 1046.5) * k, v = o.vol == null ? 0.07 : o.vol;
    tone('triangle', b, b * 1.5, 0.08, v);
    tone('sine', b * 2, b * 2, 0.06, v * 0.4, 0.02);
    return k;
  }
  /** 단계 음 (1·2·3단): 단계마다 음 수·높이가 달라 귀로 구분. 1단 C5 · 2단 C5+G5 · 3단 C5+E5+G5+C6 (짧은 아르페지오) */
  var TIER = [[0], [0, 7], [0, 4, 7, 12]];
  function tierNote(tone, tier, o) {
    o = o || {};
    var t = Math.max(1, Math.min(3, tier | 0)), notes = TIER[t - 1], base = (o.base || C5) * ratio((t - 1) * 5), v = o.vol == null ? 0.08 : o.vol;
    notes.forEach(function (n, i) { var fr = base * ratio(n); tone('triangle', fr, fr, 0.12 + t * 0.03, v, i * 0.035); });
    tone('sine', base * 2, base * 2 * (1 + t * 0.06), 0.1, v * 0.35, 0.01);
    return notes.length;
  }
  /** 단계 음의 주파수 목록 (검사용: 1·2·3단이 서로 다름) */
  function tierFreqs(tier, base) {
    var t = Math.max(1, Math.min(3, tier | 0)), b = (base || C5) * ratio((t - 1) * 5);
    return TIER[t - 1].map(function (n) { return +(b * ratio(n)).toFixed(2); });
  }

  root.BuggiFeel = { create: create, comboSemi: comboSemi, ratio: ratio, comboNote: comboNote, tierNote: tierNote, tierFreqs: tierFreqs, reduced: reduced, SHAKE_MAX: 2, version: 1 };
})(typeof window !== 'undefined' ? window : globalThis);
