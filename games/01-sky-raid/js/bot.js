/* 헤드리스 봇 (밸런스 검증용, 게임 화면에서는 ?bot=2 로 볼 수 있음).
 * tier 1 무작위: 이리저리 움직이기만. tier 2 회피: 늦은 반응·좁은 시야로 탄을 피함 (처음 하는 사람 기준).
 * tier 3 회피+파워업: 반응 빠르고 아이템·부위를 노리고 폭탄을 씀. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, SW = C.W, SH = C.H;

  var TIERS = {
    1: { think: 18, look: 0, sense: 0, speed: 170, noise: 1, items: false, bombP: 0 },
    2: { think: 6, look: 0.34, sense: 110, speed: 220, noise: 0.25, items: 0.4, bombP: 0.3, miss: 0.14 },
    3: { think: 4, look: 0.42, sense: 140, speed: 250, noise: 0.08, items: 1, bombP: 0.7, miss: 0.05 }
  };
  var DIRS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7], [0.5, 0], [-0.5, 0]];

  function Bot(tier, seed) {
    this.cfg = TIERS[tier]; this.tier = tier;
    var s = (seed * 2654435761) >>> 0 || 7;
    this.r = function () { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    this.f = 0; this.dir = [0, 0]; this.wander = [0, 0]; this.wanderT = 0; this.homeX = SW / 2;
  }

  /** 방향 (ux, uy) 로 look 초 동안 움직였을 때의 위험도 */
  Bot.prototype.danger = function (w, ux, uy, look) {
    var a = w.eb.a, p = w.player, cfg = this.cfg, d = 0, sense2 = cfg.sense * cfg.sense, sp = cfg.speed;
    var minY = C.player.minY, maxY = C.player.maxY;
    function cx(t) { return Math.max(14, Math.min(SW - 14, p.x + ux * sp * t)); }
    function cy(t) { return Math.max(minY, Math.min(maxY, p.y + uy * sp * t)); }
    var x = cx(look), y = cy(look);
    for (var i = 0; i < a.length; i++) {
      var b = a[i];
      if (!b.on) continue;
      var rx = b.x - p.x, ry = b.y - p.y;
      if (rx * rx + ry * ry > sense2) continue;
      if (this.r() < cfg.miss) continue;   // 못 본 탄
      for (var k = 0; k <= 4; k++) {
        var tt = look * k / 4;
        var bx = b.x + b.vx * tt, by = b.y + b.vy * tt;
        var dd = Math.hypot(bx - cx(tt), by - cy(tt));
        if (dd < 15) d += (15 - dd) * (5 - k);
      }
    }
    var en = w.en.a;
    for (var j = 0; j < en.length; j++) {
      var e = en[j]; if (!e.on) continue;
      var ex = e.x + (e.vx || 0) * look, ey = e.y + (G.ENEMIES[e.type].move === 'straight' ? G.ENEMIES[e.type].speed * look : 0);
      var de = Math.hypot(ex - x, ey - y);
      if (de < e.r + 22) d += (e.r + 22 - de) * 2;
    }
    var bo = w.boss;
    if (bo && !bo.dead) { var by2 = (y - bo.y) / (bo.hh + 30), bx2 = (x - bo.x) / (bo.hw + 20); if (bx2 * bx2 + by2 * by2 < 1) d += 60; }
    for (var t = 0; t < w.tele.length; t++) {
      var tl = w.tele[t];
      if (tl.shape === 'lane' && Math.abs(x - tl.x) < tl.w / 2 + 10) d += 25;
      if (tl.shape === 'wall' && Math.abs(x - tl.gx) > tl.gw / 2 - 12) d += 4 + Math.abs(x - tl.gx) * 0.12;
    }
    return d;
  };

  Bot.prototype.decide = function (w) {
    var cfg = this.cfg, p = w.player, dt = C.dt;
    this.f++;
    var bomb = false;
    if (this.f % cfg.think === 0) {
      if (this.tier === 1) {
        var ang = this.r() * Math.PI * 2;
        this.dir = [Math.cos(ang), Math.sin(ang) * 0.7 + (p.y < SH * 0.6 ? 0.4 : 0)];
      } else {
        // 목표: 아래쪽 75% 높이, 가장 가까운 적(또는 보스) 밑
        var tx = this.homeX, ty = SH * 0.78;
        var bo = w.boss, best = null, bd = 1e9, en = w.en.a;
        for (var i = 0; i < en.length; i++) { var e = en[i]; if (e.on && e.y > 0 && e.y < p.y - 60) { var dd = Math.abs(e.x - p.x) + (p.y - e.y) * 0.3; if (dd < bd) { bd = dd; best = e; } } }
        if (bo && !bo.dead && bo.enterT <= 0) {
          tx = bo.x;
          if (cfg.items === 1) { for (var q = 0; q < bo.parts.length; q++) if (bo.parts[q].alive) { tx = bo.x + bo.parts[q].dx; break; } }
        } else if (best) tx = best.x;
        if (cfg.items) {
          var it = w.it.a;
          for (var k = 0; k < it.length; k++) if (it[k].on && it[k].y > 40 && this.r() < cfg.items + 0.5) {
            var good = it[k].kind === 'part' || it[k].kind === p.wcol || p.wcol === 'base' || cfg.items < 1;
            if (good) { tx = it[k].x; ty = Math.max(it[k].y + 30, SH * (cfg.items === 1 ? 0.45 : 0.55)); break; }
          }
        }
        var step = cfg.speed * cfg.look, bestS = 1e9, bestD = DIRS[0];
        for (var di = 0; di < DIRS.length; di++) {
          var dv = DIRS[di];
          var nx = Math.max(14, Math.min(SW - 14, p.x + dv[0] * step)), ny = Math.max(C.player.minY, Math.min(C.player.maxY, p.y + dv[1] * step));
          var s = this.danger(w, dv[0], dv[1], cfg.look) * 10 + Math.abs(nx - tx) * 0.05 + Math.abs(ny - ty) * 0.03;
          if (nx < 24 || nx > SW - 24) s += 3;
          s += this.r() * cfg.noise * 8;
          if (s < bestS) { bestS = s; bestD = dv; }
        }
        this.dir = bestD;
        var cur = this.danger(w, 0, 0, 0.12);
        if (cur > 18 && p.bombs > 0 && p.inv <= 0 && this.r() < cfg.bombP) bomb = true;
      }
    }
    var sp = cfg.speed * dt;
    return { dx: this.dir[0] * sp, dy: this.dir[1] * sp, bomb: bomb };
  };

  G.Bot = Bot;
  G.Bot.TIERS = TIERS;
})();
