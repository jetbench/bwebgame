/* 캐릭터 그리기 — 이 함수 하나만 교체하면 주인 캐릭터 스프라이트로 바뀐다.
 * G.drawCharacter(ctx, x, y, state[, opts])
 *   ctx   : 현재 변환이 "월드 유닛, y 아래 +" 로 맞춰진 컨텍스트
 *   x, y  : 캐릭터 중심 (그 좌표계 기준)
 *   state : 'idle' | 'swing' | 'fly' | 'fall'
 *   opts  : { vx, vy (월드 속도, y 위 +), t (초), radius }  — 선택
 * 지금은 먹 동그라미 + 점 눈 플레이스홀더. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;

  G.drawCharacter = function (ctx, x, y, state, opts) {
    opts = opts || {};
    var r = opts.radius || C.playerRadius;
    var t = opts.t || 0;
    var vx = opts.vx || 0, vy = opts.vy || 0;
    var pal = C.palette;

    ctx.save();
    ctx.translate(x, y);

    // 속도 방향으로 살짝 늘이기 (날 때 붓방울 느낌)
    var speed = Math.hypot(vx, vy);
    var stretch = state === 'fly' || state === 'fall' ? Math.min(0.22, speed / 4000) : 0;
    var squash = state === 'idle' ? 0.04 * Math.sin(t * 3) : 0;
    if (stretch > 0) {
      var ang = Math.atan2(-vy, vx);
      ctx.rotate(ang);
      ctx.scale(1 + stretch, 1 - stretch * 0.6);
      ctx.rotate(-ang);
    } else if (squash) {
      ctx.scale(1 + squash, 1 - squash);
    }

    // 먹 번짐 테두리 (옅은 먹)
    ctx.fillStyle = pal.inkLight;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    for (var i = 0; i <= 16; i++) {
      var a = (i / 16) * Math.PI * 2;
      var rr = r * (1.08 + 0.06 * Math.sin(a * 5 + 1.3) + 0.03 * Math.sin(a * 11));
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();

    // 몸통 (먹)
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 눈: 상태별 시선
    var lookX = 0, lookY = 0, eyeR = r * 0.16;
    if (state === 'swing') { lookY = -r * 0.22; }
    else if (state === 'fly') { lookX = Math.max(-1, Math.min(1, vx / 600)) * r * 0.18; lookY = -r * 0.2; }
    else if (state === 'fall') { lookY = r * 0.12; eyeR = r * 0.2; }
    var ex = r * 0.34;
    ctx.fillStyle = pal.hanji;
    // 깜빡임 (idle)
    var blink = state === 'idle' && (t % 3.2) < 0.12;
    if (blink) {
      ctx.fillRect(-ex - eyeR + lookX, lookY - 1, eyeR * 2, 2);
      ctx.fillRect(ex - eyeR + lookX, lookY - 1, eyeR * 2, 2);
    } else {
      ctx.beginPath();
      ctx.arc(-ex + lookX, lookY, eyeR, 0, Math.PI * 2);
      ctx.moveTo(ex + lookX + eyeR, lookY);
      ctx.arc(ex + lookX, lookY, eyeR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
})();
