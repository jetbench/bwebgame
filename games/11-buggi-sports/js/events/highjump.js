/* 11번 종목 1 — 높이뛰기. 규칙(init/step/result/bot)은 DOM 없이 node 에서 돈다. draw 만 캔버스(G.R 도우미)를 쓴다.
 * 꾹 눌러 도움닫기 → 선에서 떼서 발 구르기(타이밍) → (선택) 공중에서 한 번 더 탭 = 젖히기.
 * 첫 바는 거의 확실히 넘게 낮게, 성공마다 바 상승 · 판정 창 좁아짐, 실패 3번이면 끝. */
(function (root) {
  'use strict';
  var G = root.G, C = G.CONFIG.hj, U = G.U;
  function win(i) { return Math.max(C.winMin, C.win0 - C.winStep * i); }
  function barAt(i) { return C.bars[Math.min(i, C.bars.length - 1)]; }

  var EV = {
    id: 'hj', name: G.CONFIG.names.hj, medals: C.medals, better: 'high', unit: 'm',
    /** opt: {mods:{start}, ghost, relay} */
    init: function (seed, opt) {
      opt = opt || {};
      var start = (opt.mods && opt.mods.start) | 0;
      return { id: 'hj', seed: seed >>> 0, phase: 'ready', t: 0, pt: 0, x: 0, v: 0, barIdx: start, startIdx: start, bar: barAt(start), fails: 0, best: 0, tries: 0,
        jump: null, done: false, events: [], log: [], ghost: opt.ghost || null, started: false };
    },
    win: win,
    step: function (st, dt, inp) {
      inp = inp || {};
      st.t += dt; st.pt += dt;
      if (st.done) return;
      var j = st.jump;
      if (st.phase === 'ready') {
        if (inp.hold || inp.press) { st.phase = 'run'; st.pt = 0; st.started = true; st.events.push({ type: 'run' }); }
      } else if (st.phase === 'run') {
        st.v = Math.min(C.vmax, st.v + C.acc * dt); st.x += st.v * dt;
        var w = win(st.barIdx - st.startIdx);
        if (!inp.hold && st.x < C.cancelX) { st.phase = 'ready'; st.x = 0; st.v = 0; st.pt = 0; st.hint = st.t; st.events.push({ type: 'cancel' }); }   // 톡 치고 뗌 = 시도 안 씀, 「꾹」 안내
        else if (!inp.hold) takeoff(st);
        else if (st.x > C.lineX + w * st.v) {   // 선을 지나도록 안 뗌 → 바 밑으로 달려 들어감 (실패)
          st.jump = { late: true, x0: st.x, t: 0, peak: 0.3, arch: 0, ok: false, resolved: true, err: (st.x - C.lineX) / st.v, q: 0 };
          st.phase = 'air'; st.pt = 0; st.tries++; st.events.push({ type: 'late' });
        }
      } else if (st.phase === 'air') {
        j.t += dt;
        if (inp.press && !j.archTried && !j.late) {
          j.archTried = true;
          var e = j.t - C.flight / 2;
          if (Math.abs(e) <= C.archWin) { j.arch = C.archBonus * (1 - 0.7 * Math.abs(e) / C.archWin); st.events.push({ type: 'arch', good: true }); }
          else st.events.push({ type: 'arch', good: false });
          j.archErr = e;
        }
        if (!j.resolved && j.t >= C.flight / 2 + C.archWin) {
          j.resolved = true; j.clear = j.peak + j.arch - st.bar; j.ok = j.clear >= 0;
          st.events.push({ type: j.ok ? 'clear' : 'knock', clear: j.clear, near: Math.abs(j.clear) < C.near });
        }
        if (j.t >= C.flight) { st.phase = 'land'; st.pt = 0; st.events.push({ type: 'land', ok: j.ok }); }
      } else if (st.phase === 'land') {
        if (st.pt >= C.landSec || (inp.press && st.pt > 0.2)) next(st);
      }
    },
    result: function (st) { return { score: st.best, unit: 'm', better: 'high', text: st.best ? st.best.toFixed(2) + 'm' : '기록 없음' }; },
    fmt: function (v) { return v ? v.toFixed(2) + 'm' : '—'; },
    gapText: function (d) { return Math.max(1, Math.round(d * 100)) + 'cm'; },
    /** 봇 능력치 (s = 0 처음 … 1 잘함). rand = 무작위 */
    skill: function (s, rand) {
      if (rand) return { rand: true };
      return { relSd: 0.09 - 0.064 * s, bias: -0.015 * (1 - s), archP: 0.35 + 0.6 * s, archSd: 0.13 - 0.09 * s };
    },
    /** 봇 입력 한 스텝. rnd = 봇 난수 */
    bot: function (st, sk, rnd) {
      var b = st.botPlan;
      if (st.phase === 'ready') {
        if (!b || b.used) {
          b = st.botPlan = sk.rand ? { x: 1.5 + rnd() * 6.5, a: rnd() < 0.5 ? rnd() * C.flight - C.flight / 2 : null, used: false }
            : { e: sk.bias + rnd.normal() * sk.relSd, a: rnd() < sk.archP ? rnd.normal() * sk.archSd : null, used: false };
        }
        return { hold: true };
      }
      if (st.phase === 'run') {
        b.used = true;
        var rel = b.x != null ? st.x >= b.x : (st.x - C.lineX) / Math.max(0.1, st.v) >= b.e;
        return { hold: !rel };
      }
      if (st.phase === 'air') return { press: b && b.a != null && st.jump.t >= C.flight / 2 + b.a };
      return {};
    }
  };
  function takeoff(st) {
    var w = win(st.barIdx - st.startIdx), err = (st.x - C.lineX) / Math.max(0.1, st.v), q = Math.max(0, 1 - Math.abs(err) / w);
    var peak = C.hBase + C.hGain * Math.pow(q, C.qPow) * (st.v / C.vmax);
    st.jump = { x0: st.x, err: err, q: q, peak: peak, arch: 0, archTried: false, t: 0, v: st.v, ok: false, resolved: false };
    st.phase = 'air'; st.pt = 0; st.tries++;
    st.events.push({ type: 'takeoff', err: err, q: q, perfect: q > 0.75 });
  }
  function next(st) {
    var j = st.jump;
    st.log.push({ bar: st.bar, ok: !!j.ok, q: +j.q.toFixed(3), clear: j.clear == null ? -1 : +j.clear.toFixed(3) });
    if (j.ok) { st.best = st.bar; st.barIdx++; if (st.barIdx >= C.bars.length) st.done = true; }
    else { st.fails++; if (st.fails >= C.fails) st.done = true; }
    st.bar = barAt(st.barIdx);
    st.phase = st.done ? 'end' : 'ready'; st.pt = 0; st.x = 0; st.v = 0; st.jump = null;
    st.events.push({ type: st.done ? 'end' : 'nextBar', ok: j.ok });
  }

  /* ───────── 그리기 (브라우저만) ───────── */
  var GROUND = 430, M2PX = 27, X0 = 26, H2PX = 150;
  function sx(x) { return X0 + x * M2PX; }
  function sy(h) { return GROUND - h * H2PX; }
  EV.layout = { GROUND: GROUND, sx: sx, sy: sy, barX: function () { return sx(C.lineX + 0.7); } };
  EV.draw = function (g, st, R, S) {
    var P = G.CONFIG.pal, bx = sx(C.lineX + 0.7), by = sy(st.bar), T = S.time;
    // 관중석 (핑크) + 트랙
    R.stands(g, 60, 120);
    R.pennants(g, 196, T);
    R.riso(g, function () { g.rect(0, GROUND, 360, 90); }, P.orange);
    g.fillStyle = P.track2; for (var i = 0; i < 360; i += 26) g.fillRect(i, GROUND + 12, 14, 2);
    // 발 구르기 선 + 판정 창 띠 (창이 좁아지는 게 보이게)
    var w = win(st.barIdx - st.startIdx), zw = w * C.vmax * M2PX;
    g.fillStyle = P.teal; g.fillRect(sx(C.lineX) - zw, GROUND + 2, zw * 2, 10); g.strokeStyle = P.ink; g.lineWidth = 1; g.strokeRect(sx(C.lineX) - zw, GROUND + 2, zw * 2, 10);
    g.fillStyle = P.ink; g.fillRect(sx(C.lineX) - 1.5, GROUND, 3, 20);
    // 매트 (찌그러짐은 매트만)
    var j = st.jump, mq = 1;
    if (st.phase === 'land') mq = 1 - 0.16 * Math.exp(-st.pt * 9) * Math.abs(Math.cos(st.pt * 18));
    g.save(); g.translate(0, GROUND); g.scale(1, mq);
    R.riso(g, function () { R.rrPath(g, bx - 8, -34, 112, 34, 6); }, P.teal); R.halftone(g, bx - 8, -12, 112, 12, 0.35);
    g.restore();
    // 바 기둥
    g.fillStyle = P.ink; g.fillRect(bx - 3, sy(1.9), 4, GROUND - sy(1.9)); g.fillRect(bx + 24, sy(1.9) + 8, 4, GROUND - sy(1.9) - 8);
    for (var hh = 1.0; hh <= 1.8; hh += 0.1) { g.fillRect(bx - 8, sy(hh) - 0.5, 5, 1); }
    // 고스트: 내 최고 높이 30%
    if (st.ghost && st.ghost.score) {
      var gy = sy(st.ghost.score);
      g.save(); g.globalAlpha = 0.3; g.setLineDash([5, 4]); g.strokeStyle = P.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(bx - 60, gy); g.lineTo(bx + 40, gy); g.stroke(); g.setLineDash([]);
      R.buggi(g, 'green', bx + 14, gy - 22, 40, -1.5, R.POSE.air, 1); g.restore();
      R.label(g, '내 최고 ' + st.ghost.score.toFixed(2), bx - 62, gy - 8, 11, 'left', 0.55);
    }
    // 바 (실패면 떨어짐)
    var barY = by, barRot = 0;
    if (j && j.resolved && !j.ok) { var k = Math.min(1, (st.phase === 'land' ? st.pt + C.flight - (C.flight / 2 + C.archWin) : j.t - (C.flight / 2 + C.archWin)) * 2.2); barY = by + (GROUND - 6 - by) * k * k; barRot = 0.5 * k; }
    g.save(); g.translate(bx + 12, barY); g.rotate(barRot); g.fillStyle = P.orange; g.fillRect(-26, -3, 52, 6); g.strokeStyle = P.ink; g.lineWidth = 1.5; g.strokeRect(-26, -3, 52, 6);
    g.fillStyle = P.white; for (var s = -20; s < 26; s += 14) g.fillRect(s, -3, 6, 6); g.restore();
    R.label(g, st.bar.toFixed(2) + 'm', bx + 12, by - 12, 14, 'center');
    // 버기
    var look = 'green', bh = 56, x, y, rot = 0, pose;
    if (st.phase === 'ready' || st.phase === 'end') { x = sx(0.4); y = GROUND - bh / 2; pose = R.POSE.stand(T); }
    else if (st.phase === 'run') { x = sx(st.x); y = GROUND - bh / 2 - Math.abs(Math.sin(st.x * 2.6)) * 3; pose = R.POSE.run(st.x * 2.6); }
    else {
      var tt = st.phase === 'land' ? C.flight : j.t, tau = Math.min(1, tt / C.flight), top = j.late ? 0.2 : j.peak + j.arch;
      var xEnd = j.late ? C.lineX + 0.8 : C.lineX + 1.9;
      x = sx(j.x0 + (xEnd - j.x0) * tau);
      var low = j.late ? 0 : 4 * (top - 0.36) * tau * (1 - tau) + 0.36 * (1 - tau) + 0.2 * tau;   // 몸 아래쪽 높이 (m)
      y = sy(low) - bh / 2;
      rot = j.late ? 0 : -Math.PI * 0.95 * Math.min(1, tau * 1.3);
      pose = j.late ? R.POSE.run(st.t * 14) : (j.arch > 0 && tau > 0.35 ? R.POSE.arch : R.POSE.air);
      if (st.phase === 'land') {   // 착지: 위치·회전만 통통 2번 (몸 모양은 그대로)
        var p = st.pt, bounce = p < 0.28 ? Math.sin(p / 0.28 * Math.PI) * 14 : p < 0.5 ? Math.sin((p - 0.28) / 0.22 * Math.PI) * 6 : 0;
        y = GROUND - 34 - bh / 2 + 4 - bounce; rot = j.late ? 0.2 * Math.sin(p * 20) * Math.exp(-p * 4) : -Math.PI / 2 + 0.25 * Math.sin(p * 16) * Math.exp(-p * 5);
        if (j.late) { y = GROUND - bh / 2 - bounce; x = sx(C.lineX + 0.2); }
        pose = R.POSE.sit;
      }
    }
    R.buggi(g, look, x, y, bh, rot, pose, 1);
    if (st.phase === 'land' && j && !j.ok) R.stars3(g, x, y - bh * 0.55, st.pt);
    if (st.phase === 'run' || st.phase === 'ready') R.dust(g, x - 10, GROUND, st.phase === 'run' ? st.v / C.vmax : 0, T);
    // 판정 글자
    if (j && st.phase !== 'ready') {
      var tx = j.late ? '너무 늦었어요!' : j.q > 0.75 ? '완벽한 발 구르기!' : j.err < 0 ? (j.q > 0.3 ? '조금 일찍' : '너무 일찍!') : (j.q > 0.3 ? '조금 늦게' : '너무 늦게!');
      R.label(g, tx, 180, 118, 18, 'center', 1, j.q > 0.75 ? P.orange : P.ink, true);
      if (j.archTried) R.label(g, j.arch > 0 ? '젖히기 +' + Math.round(j.arch * 100) + 'cm' : '젖히기 빗나감', 180, 142, 14, 'center', 1, P.ink, true);
      if (j.resolved) R.label(g, j.ok ? (j.clear < C.near ? '아슬아슬 성공!' : '성공!') : (j.clear > -C.near ? '아깝다! ' + Math.max(1, Math.round(-j.clear * 100)) + 'cm' : '실패'), 180, 166, 20, 'center', 1, j.ok ? P.ink : P.orange, true);
    }
  };
  /** 아래 조작 영역 */
  EV.drawCtrl = function (g, st, R, S) {
    var P = G.CONFIG.pal, y0 = G.CONFIG.ctrlY, held = S.input.hold;
    var txt = st.phase === 'ready' ? (st.hint != null && st.t - st.hint < 2 ? '누른 채로 달려요!' : '꾹 눌러 달리기') : st.phase === 'run' ? '선에서 손 떼기!' : st.phase === 'air' ? '꼭대기에서 탭 = 젖히기' : '탭 = 다음';
    R.bigPad(g, 20, y0 + 14, 320, 96, txt, held, st.phase === 'run' ? P.teal : P.orange);
  };
  EV.hud = function (st) {
    var f = ''; for (var i = 0; i < C.fails; i++) f += i < st.fails ? '✕' : '○';
    return '바 ' + st.bar.toFixed(2) + 'm · 남은 기회 ' + f;
  };
  G.EV.hj = EV;
})(typeof window !== 'undefined' ? window : globalThis);
