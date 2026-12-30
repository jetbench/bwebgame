/* 게임 세계 (시뮬레이션만, DOM 없음 → 헤드리스 봇이 그대로 돌린다).
 * 1/60 고정 스텝. 모든 객체는 풀(내 탄 120 / 적 탄 150 / 적 40 / 아이템 16). 난수는 시드 고정.
 * 화면·소리는 world.events 를 main 이 읽어서 처리한다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, PC = C.player;
  var SW = C.W, SH = C.H, PI = Math.PI, TAU = PI * 2;

  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* 고정 크기 풀. on 플래그 + 개수. 가득 차면 null (적 탄은 상한 150 에서 더 안 만든다) */
  function Pool(cap, make) {
    this.a = []; this.cap = cap; this.n = 0; this.i = 0; this.peak = 0; this.drop = 0;
    for (var k = 0; k < cap; k++) { var o = make(); o.on = false; this.a.push(o); }
  }
  Pool.prototype.get = function () {
    var a = this.a, cap = this.cap;
    for (var k = 0; k < cap; k++) {
      var j = (this.i + k) % cap;
      if (!a[j].on) { this.i = (j + 1) % cap; a[j].on = true; this.n++; if (this.n > this.peak) this.peak = this.n; return a[j]; }
    }
    this.drop++;
    return null;
  };
  Pool.prototype.free = function (o) { if (o.on) { o.on = false; this.n--; } };
  Pool.prototype.clear = function () { for (var k = 0; k < this.cap; k++) this.a[k].on = false; this.n = 0; };
  Pool.prototype.count = function () { var c = 0; for (var k = 0; k < this.cap; k++) if (this.a[k].on) c++; return c; };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function at(t, dt, x) { return t >= x && t - dt < x; }

  var WEAPON_INT = { base: 0.1, red: 0.11, blue: 0.055, green: 0.17 };
  var SUB_NAMES = { twin: '강탈 포탑', saw: '강탈 톱니', mortar: '강탈 굴뚝포', zap: '강탈 번개' };

  function World(seed) {
    this.seed = seed >>> 0;
    this.rand = mulberry(this.seed || 1);
    this.pb = new Pool(C.pool.pbul, function () { return { x: 0, y: 0, vx: 0, vy: 0, dmg: 1, kind: 0, w: 2, h: 12, pierce: false, hits: [], tgt: null, tgtT: 0, sp: 0, col: 0, splash: 0 }; });
    this.eb = new Pool(C.pool.ebul, function () { return { x: 0, y: 0, vx: 0, vy: 0, r: 5, col: 0, shape: 0, age: 0, grazed: false, acc: 0, max: 0, home: 0, turn: 0, src: '', srcAge: 9 }; });
    this.en = new Pool(C.pool.enemy, function () { return { id: 0, type: '', x: 0, y: 0, x0: 0, y0: 0, vx: 0, vy: 0, hp: 1, max: 1, r: 10, age: 0, mode: 0, mt: 0, stopY: 0, dir: 1, fireT: 0, drop: null, hitT: 0, score: 0 }; });
    this.it = new Pool(C.pool.item, function () { return { x: 0, y: 0, vy: 0, kind: '', sub: '', age: 0, x0: 0, sp: 0 }; });
    this.events = [];
    this.tele = [];
    this.pending = [];
    this.nextId = 1;
    this.boss = null;
    this.salmon = null;
    this.zaps = [];
    this.stats = this.newStats();
  }
  World.SUB_NAMES = SUB_NAMES;
  /** 스테이지 N 기본 장비 (실패 보상이 아니라 스테이지 기본값): 무기 Lv = min(4, 1+floor((N-1)/3)), 하트 3, 폭탄 2.
   *  Lv1 은 기본 총, Lv2+ 는 빨강 확산 (Lv3+ 윙맨) */
  World.stageDefaults = function (no) {
    var lv = Math.min(4, 1 + Math.floor((Math.max(1, no) - 1) / 3));
    return { hearts: PC.hearts, bombs: PC.bombs, wcol: lv > 1 ? 'red' : 'base', wlv: lv, score: 0 };
  };

  var Wp = World.prototype;

  Wp.newStats = function () {
    return { hits: {}, hitCount: 0, newSpawnHits: 0, youngBulletHits: 0, ebulPeak: 0, ebulDrop: 0, spawnViolations: 0,
      grazes: 0, bombs: 0, salmon: 0, steals: 0, firstSteal: -1, firstBreak: -1, reachMid: -1, reachBoss: -1, clearT: -1, firstKill: -1, firstPower: -1, kills: 0, midT: -1, bossT: -1 };
  };

  Wp.ev = function (type, x, y, a, b) { if (this.events.length < 200) this.events.push({ type: type, x: x || 0, y: y || 0, a: a, b: b }); };

  /** 스테이지 시작. carry: 이어 가는 상태 (하트·폭탄·무기·점수·강탈 수) — 없으면 새 판 기본값.
   *  stageObj: 정해 둔 스테이지 대신 쓸 것 (오늘의 비행). no 는 그 스테이지의 (가상) 번호 */
  Wp.startStage = function (no, carry, stageObj) {
    var st = stageObj || G.STAGES[no - 1];
    no = st.no;
    this.stage = st; this.no = no; this.daily = !!st.daily;
    this.diff = st.diff;
    this.pb.clear(); this.eb.clear(); this.en.clear(); this.it.clear();
    this.tele.length = 0; this.pending.length = 0; this.zaps.length = 0;
    this.boss = null; this.salmon = null; this.lastBoss = null; this.heartFull = false;
    this.seg = 'w1'; this.segT = 0; this.wi = 0;
    this.time = 0; this.state = 'play'; this.stateT = 0;
    this.scroll = 0;
    this.stats = this.newStats();
    // carry 에 하트가 없으면 (스테이지 선택·재시작) 스테이지 기본 장비. 같은 판 이어하기는 carry 그대로
    var def = World.stageDefaults(no);
    carry = carry || {};
    if (!carry.hearts) carry = { hearts: def.hearts, bombs: def.bombs, wcol: def.wcol, wlv: def.wlv, score: carry.score || 0, steals: carry.steals || 0 };
    this.startScore = carry.score || 0;
    this.startSteals = carry.steals || 0;
    var p = this.player = {
      x: SW / 2, y: PC.startY, hearts: carry.hearts, bombs: carry.bombs != null ? carry.bombs : PC.bombs,
      wcol: carry.wcol || 'base', wlv: carry.wlv || 1, inv: 1.0, fireT: 0, wingT: 0, subT: 0, sub: null,
      gauge: 0, hits: 0, score: carry.score || 0, steals: carry.steals || 0, bombCd: 0, sawA: 0, moving: 0, vx: 0
    };
    this.wings = [{ x: p.x - 34, y: p.y + 14 }, { x: p.x + 34, y: p.y + 14 }];
    this.ev('stageStart', 0, 0, no);
  };
  /** 오늘의 비행: 이 세계의 시드로 스테이지 하나를 엮어 시작 (같은 시드 = 같은 맵) */
  Wp.startDaily = function (carry) { this.startStage(0, carry || null, G.makeDailyStage(this.seed)); };

  /* ───────── 적 탄 ───────── */
  Wp.eshot = function (x, y, ang, sp, col, shape, src, srcAge) {
    var b = this.eb.get();
    if (!b) { this.stats.ebulDrop++; return null; }
    sp *= this.diff.bulletSpeed;
    b.x = x; b.y = y; b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;
    b.col = col | 0; b.shape = shape | 0; b.r = shape ? 4.5 : 5.5; b.age = 0; b.grazed = false;
    b.acc = 0; b.max = 0; b.home = 0; b.turn = 0; b.src = src || ''; b.srcAge = srcAge == null ? 9 : srcAge;
    if (this.eb.n > this.stats.ebulPeak) this.stats.ebulPeak = this.eb.n;
    return b;
  };
  Wp.aim = function (x, y) { return Math.atan2(this.player.y - y, this.player.x - x); };
  Wp.warn = function (o, dur) { o.t = 0; o.max = dur; this.tele.push(o); this.ev('warn'); };
  Wp.cancelBullets = function (score) {
    var a = this.eb.a, n = 0;
    for (var i = 0; i < a.length; i++) if (a[i].on) { if (n < 40) this.ev('cancel', a[i].x, a[i].y); this.eb.free(a[i]); n++; }
    if (score) this.player.score += n * 10;
    return n;
  };

  /* ───────── 적 생성 ───────── */
  Wp.queue = function (w) {
    var n = w.n || 1;
    for (var i = 0; i < n; i++) this.pending.push({ at: this.time + i * (w.gap || 0), w: w, i: i });
  };

  Wp.spawnEnemy = function (w, i) {
    var def = G.ENEMIES[w.e];
    var e = this.en.get();
    if (!e) return null;
    e.id = this.nextId++; e.type = w.e; e.age = 0; e.mode = 0; e.mt = 0; e.hitT = 0; e.drop = w.drop || null;
    e.hp = e.max = Math.max(1, Math.round(def.hp * this.diff.enemyHp));
    e.r = def.r; e.score = def.score;
    e.fireT = def.fire ? def.fire.first : def.fire2 ? def.fire2.first : 0;
    if (w.side) {
      e.dir = w.side === 'L' ? 1 : -1;
      e.x = w.side === 'L' ? -20 : SW + 20;
      e.y = e.y0 = SH * Math.min(0.42, w.y || 0.2);
    } else {
      e.x = e.x0 = SW * clamp((w.x || 0.5) + (w.dx || 0) * i, 0.06, 0.94);
      e.y = e.y0 = -22;
      e.dir = 1;
    }
    e.x0 = e.x;
    e.stopY = SH * (0.14 + 0.12 * ((e.id * 37) % 10) / 10);
    // 등장 규칙: 화면 아래 20% 금지, 기체 위(가까이) 금지
    var p = this.player;
    if (e.y > SH * 0.8 || (e.y > 0 && Math.abs(e.x - p.x) < 50 && Math.abs(e.y - p.y) < 60)) this.stats.spawnViolations++;
    return e;
  };

  Wp.timeline = function (dt) {
    var st = this.stage;
    this.segT += dt;
    var list = this.seg === 'w1' ? st.w1 : this.seg === 'w2' ? st.w2 : null;
    if (list) while (this.wi < list.length && list[this.wi].t <= this.segT) this.queue(list[this.wi++]);
    for (var i = 0; i < this.pending.length; i++) {
      var q = this.pending[i];
      if (q.at <= this.time) { this.spawnEnemy(q.w, q.i); this.pending.splice(i, 1); i--; }
    }
    if (this.seg === 'w1' && this.segT >= st.midAt) { this.seg = 'mid'; this.spawnBoss(st.mid, 'mid'); }
    else if (this.seg === 'w2' && this.segT >= st.bossAt) { this.seg = 'boss'; this.spawnBoss(st.boss, 'final'); }
  };

  /* ───────── 보스 ───────── */
  Wp.spawnBoss = function (id, role) {
    var def = G.BOSSES[id];
    var hpk = this.diff.bossHp * (role === 'final' && this.stage.finalHp ? this.stage.finalHp : 1);
    var b = this.boss = {
      id: id, def: def, role: role, name: def.name + (this.stage.mk || ''),
      x: SW / 2, y: -90, ty: def.y, hp: def.hp * hpk, max: def.hp * hpk,
      hw: def.hw, hh: def.hh, t: 0, enterT: 2.2, phase: 0, pi: 0, pat: null, patT: 0, pd: null, rest: 0.6,
      inv: 0, hitT: 0, leaving: false, dead: false, layerT: 0,
      parts: def.parts.map(function (q) { return { id: q.id, name: q.name, dx: q.dx, dy: q.dy, r: q.r, hp: q.hp * hpk, max: q.hp * hpk, alive: true, steal: q.steal, role: q.role, hitT: 0 }; })
    };
    this.lastBoss = b;   // 실패 화면: 도달한 보스 남은 HP
    if (role === 'mid') { this.stats.reachMid = this.time; this.stats.midT = this.time; }
    else { this.stats.reachBoss = this.time; this.stats.bossT = this.time; }
    this.ev('bossIntro', 0, 0, b.name, role);
    return b;
  };

  Wp.partAlive = function (role) {
    var b = this.boss; if (!b) return null;
    for (var i = 0; i < b.parts.length; i++) if (b.parts[i].alive && b.parts[i].role === role) return b.parts[i];
    return null;
  };
  Wp.partsAlive = function (role) {
    var b = this.boss, out = [];
    if (b) for (var i = 0; i < b.parts.length; i++) if (b.parts[i].alive && b.parts[i].role === role) out.push(b.parts[i]);
    return out;
  };

  Wp.updBoss = function (dt) {
    var b = this.boss;
    if (!b) return;
    b.t += dt;
    if (b.hitT > 0) b.hitT -= dt;
    for (var pi = 0; pi < b.parts.length; pi++) if (b.parts[pi].hitT > 0) b.parts[pi].hitT -= dt;
    if (b.dead) {
      b.y -= 20 * dt; b.deadT = (b.deadT || 0) + dt;
      if (b.deadT > 1.6) this.boss = null;
      return;
    }
    if (b.enterT > 0) {
      b.enterT -= dt;
      b.y += (b.ty - b.y) * Math.min(1, dt * 2.4);
      return;
    }
    if (b.leaving) {
      b.y -= 140 * dt;
      if (b.y < -120) { this.boss = null; this.endMid(); }
      return;
    }
    var def = b.def;
    // 좌우로 천천히 (고정 패턴)
    b.x = SW / 2 + Math.sin(b.t * 0.45) * def.sway;
    b.y = b.ty + Math.sin(b.t * 0.9) * 6;
    if (b.inv > 0) { b.inv -= dt; return; }
    // 중간보스는 시간이 다 되면 떠난다
    if (b.role === 'mid' && b.t > def.escape) { b.leaving = true; this.tele.length = 0; this.ev('bossLeave', b.x, b.y); return; }
    var phase = def.phases[b.phase];
    // 이어지는 층 (굴뚝 연기탄 등): 부위가 살아 있는 동안
    if (phase.layer) G.PATTERNS[phase.layer].run(this, b, b.t, dt, this.diff.density);
    if (b.rest > 0) { b.rest -= dt; return; }
    if (!b.pat) {
      var seq = phase.seq;
      for (var tries = 0; tries < seq.length; tries++) {
        var name = seq[b.pi % seq.length]; b.pi++;
        var P = G.PATTERNS[name];
        if (!P.need || this.partAlive(P.need)) { b.pat = name; b.patT = 0; b.pd = {}; break; }
      }
      if (!b.pat) return;
    }
    var PT = G.PATTERNS[b.pat];
    b.patT += dt;
    PT.run(this, b, b.patT, dt, this.diff.density, b.pd);
    if (b.patT >= PT.dur) { b.pat = null; b.rest = 0.55; }
  };

  Wp.damageBoss = function (amt, x, y) {
    var b = this.boss;
    if (!b || b.dead || b.enterT > 0 || b.leaving) return;
    if (b.inv > 0) return;
    b.hp -= amt; b.hitT = 0.05;
    this.player.score += Math.round(amt * 2);
    var def = b.def, np = def.phases.length;
    if (b.hp <= 0) { this.killBoss(); return; }
    // 페이즈: 체력 구간을 넘으면 탄을 지우고 1.2초 쉼
    var want = Math.min(np - 1, Math.floor((1 - b.hp / b.max) * np));
    if (want > b.phase) {
      b.phase = want; b.pi = 0; b.pat = null; b.inv = 1.2; b.rest = 0.3;
      this.tele.length = 0;
      this.cancelBullets(true);
      this.ev('phase', b.x, b.y, want + 1);
    }
  };

  Wp.damagePart = function (q, amt) {
    var b = this.boss;
    if (!q.alive || b.enterT > 0 || b.inv > 0 || b.dead || b.leaving) return;
    q.hp -= amt; q.hitT = 0.05;
    if (q.hp <= 0) {
      q.alive = false;
      var x = b.x + q.dx, y = b.y + q.dy;
      this.player.score += 3000;
      if (this.stats.firstBreak < 0) this.stats.firstBreak = this.time;
      this.spawnItem('part', x, y, q.steal);
      this.ev('partBreak', x, y, q.name, q.steal);
      // 부위 파괴는 몸통에도 조금
      b.hp -= b.max * 0.04;
      if (b.hp <= 0) this.killBoss();
    }
  };

  Wp.killBoss = function () {
    var b = this.boss;
    b.dead = true; b.deadT = 0; b.hp = 0;
    this.tele.length = 0;
    this.cancelBullets(true);
    for (var i = 0; i < b.parts.length; i++) b.parts[i].alive = false;
    this.player.score += b.role === 'mid' ? 10000 : 30000;
    this.ev('bossDown', b.x, b.y, b.role);
    if (b.role === 'mid') this.endMid();
    else { this.state = 'bossdown'; this.stateT = 0; this.stats.clearT = this.time; }
  };

  Wp.endMid = function () { if (this.seg === 'mid') { this.seg = 'w2'; this.segT = 0; this.wi = 0; } };

  /* ───────── 아이템 ───────── */
  var COLS = ['red', 'blue', 'green'];
  Wp.spawnItem = function (kind, x, y, sub) {
    var it = this.it.get();
    if (!it) return;
    it.kind = kind; it.sub = kind === 'part' ? sub : kind; it.x = it.x0 = clamp(x, 20, SW - 20); it.y = y; it.vy = -30; it.age = 0; it.sp = 0;
  };

  Wp.pickItem = function (it) {
    var p = this.player;
    if (it.kind === 'part') {
      p.sub = it.sub; p.subT = 0;
      p.steals++; this.stats.steals++;
      if (this.stats.firstSteal < 0) this.stats.firstSteal = this.time;
      this.ev('pickSub', p.x, p.y, it.sub);
    } else {
      if (this.stats.firstPower < 0) this.stats.firstPower = this.time;
      if (p.wcol === it.kind) {
        if (p.wlv < 4) { p.wlv++; this.ev('levelUp', it.x, it.y, p.wlv); }
        else { p.score += 5000; this.ev('maxBonus', it.x, it.y); }
      } else { p.wcol = it.kind; this.ev('pickWeapon', it.x, it.y, it.kind); }
      if (p.wlv >= 3) this.ev('wingmen');
    }
    p.score += 500;
  };

  /* ───────── 내 탄 ───────── */
  Wp.pshot = function (x, y, vx, vy, dmg, kind, w, h, col) {
    var b = this.pb.get();
    if (!b) return null;
    b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.dmg = dmg; b.kind = kind; b.w = w; b.h = h; b.col = col || 0;
    b.pierce = kind === 1; b.hits.length = 0; b.tgt = null; b.tgtT = 0; b.sp = Math.hypot(vx, vy); b.splash = 0;
    return b;
  };

  // kind: 0 선, 1 관통 레이저, 2 유도, 3 포탄(강탈 포탑), 4 굴뚝포 (터지는 연기)
  Wp.fireMain = function () {
    var p = this.player, lv = p.wlv, x = p.x, y = p.y - 16, i;
    if (p.wcol === 'base') {
      var nb = lv >= 2 ? 3 : 2;
      for (i = 0; i < nb; i++) this.pshot(x + (i - (nb - 1) / 2) * 9, y, 0, -640, 1, 0, 2, 14, 0);
    } else if (p.wcol === 'red') {
      var spreads = [[-0.14, 0, 0.14], [-0.3, -0.13, 0, 0.13, 0.3], [-0.34, -0.16, 0, 0.16, 0.34], [-0.48, -0.3, -0.14, 0, 0.14, 0.3, 0.48]][lv - 1];
      for (i = 0; i < spreads.length; i++) { var a = -PI / 2 + spreads[i]; this.pshot(x, y, Math.cos(a) * 620, Math.sin(a) * 620, lv >= 3 ? 1.15 : 1, 0, 2, 12, 1); }
    } else if (p.wcol === 'blue') {
      var lw = [5, 8, 11, 14][lv - 1];
      this.pshot(x, y - 6, 0, -980, [0.95, 1.2, 1.45, 1.7][lv - 1], 1, lw, 30, 0);
    } else if (p.wcol === 'green') {
      var nm = [2, 2, 3, 4][lv - 1];
      for (i = 0; i < nm; i++) {
        var side = i % 2 ? 1 : -1, k = Math.floor(i / 2);
        var ang = -PI / 2 + side * (0.6 + k * 0.35);
        this.pshot(x + side * 10, y + 6, Math.cos(ang) * 380, Math.sin(ang) * 380, 2.3, 2, 4, 8, 0);
      }
      this.pshot(x, y, 0, -640, 1, 0, 2, 12, 0);
      if (lv >= 2) { this.pshot(x - 7, y, 0, -640, 1, 0, 2, 12, 0); this.pshot(x + 7, y, 0, -640, 1, 0, 2, 12, 0); }
    }
  };

  Wp.fireWings = function () {
    var ws = this.wings;
    for (var i = 0; i < 2; i++) this.pshot(ws[i].x, ws[i].y - 10, 0, -620, 1, 0, 2, 11, 1);
  };

  Wp.nearestTarget = function (x, y, maxD) {
    var best = null, bd = maxD * maxD, a = this.en.a;
    for (var i = 0; i < a.length; i++) {
      var e = a[i]; if (!e.on || e.y < -10) continue;
      var d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
      if (d < bd) { bd = d; best = e; }
    }
    var b = this.boss;
    if (b && !b.dead && b.enterT <= 0 && !b.leaving) {
      for (var j = 0; j < b.parts.length; j++) {
        var q = b.parts[j]; if (!q.alive) continue;
        var qx = b.x + q.dx, qy = b.y + q.dy, dq = (qx - x) * (qx - x) + (qy - y) * (qy - y);
        if (dq < bd) { bd = dq; best = q; }
      }
      var db = (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y);
      if (db < bd) { bd = db; best = b; }
    }
    return best;
  };
  function tgtPos(w, t, out) {
    var b = w.boss;
    if (t.parts) { out.x = t.x; out.y = t.y; return !t.dead; }
    if (t.steal !== undefined) { if (!b || !t.alive) return false; out.x = b.x + t.dx; out.y = b.y + t.dy; return true; }
    if (!t.on) return false;
    out.x = t.x; out.y = t.y; return true;
  }
  var TP = { x: 0, y: 0 };

  Wp.fireSub = function () {
    var p = this.player;
    if (p.sub === 'twin') {
      this.pshot(p.x - 14, p.y - 8, -0.2 * 560, -560, 2.4, 3, 5, 5, 1);
      this.pshot(p.x + 14, p.y - 8, 0.2 * 560, -560, 2.4, 3, 5, 5, 1);
      return 0.3;
    }
    if (p.sub === 'mortar') {
      var t = this.nearestTarget(p.x, p.y, 420);
      var ang = -PI / 2;
      if (t && tgtPos(this, t, TP)) ang = Math.atan2(TP.y - p.y, TP.x - p.x);
      var s = this.pshot(p.x, p.y - 12, Math.cos(ang) * 330, Math.sin(ang) * 330, 6, 4, 7, 7, 1);
      if (s) s.splash = 40;
      return 0.75;
    }
    if (p.sub === 'zap') {
      var t1 = this.nearestTarget(p.x, p.y, 300);
      if (!t1) return 0.15;
      var px = p.x, py = p.y;
      this.zaps.length = 0;
      if (tgtPos(this, t1, TP)) { this.hitTarget(t1, 6); this.zaps.push({ x1: px, y1: py, x2: TP.x, y2: TP.y, t: 0.12 }); px = TP.x; py = TP.y; }
      var t2 = this.nearestTarget(px, py - 1, 160);
      if (t2 && t2 !== t1 && tgtPos(this, t2, TP)) { this.hitTarget(t2, 4); this.zaps.push({ x1: px, y1: py, x2: TP.x, y2: TP.y, t: 0.12 }); }
      this.ev('zap');
      return 0.5;
    }
    return 1;
  };

  Wp.hitTarget = function (t, dmg) {
    if (t.parts) this.damageBoss(dmg);
    else if (t.steal !== undefined) this.damagePart(t, dmg);
    else if (t.on) this.damageEnemy(t, dmg);
  };

  Wp.damageEnemy = function (e, dmg) {
    e.hp -= dmg; e.hitT = 0.05;
    this.ev('hit', e.x, e.y);
    if (e.hp <= 0) this.killEnemy(e);
  };

  Wp.killEnemy = function (e) {
    if (!e.on) return;
    var p = this.player;
    p.score += e.score;
    this.stats.kills++;
    if (this.stats.firstKill < 0) this.stats.firstKill = this.time;
    this.ev('kill', e.x, e.y, e.type, e.r);
    if (e.drop) this.spawnItem(e.drop, e.x, e.y);
    this.en.free(e);
  };

  /* ───────── 피격·폭탄·연어 ───────── */
  Wp.hurt = function (cause, young) {
    var p = this.player;
    if (p.inv > 0 || this.state !== 'play') return;
    p.hearts--; p.hits++;
    this.stats.hitCount++;
    this.stats.hits[cause] = (this.stats.hits[cause] || 0) + 1;
    if (young) this.stats.newSpawnHits++;
    p.inv = PC.invuln;
    p.wlv = Math.max(1, p.wlv - 1);
    // 가까운 탄은 지움 (연속 피격 방지)
    var a = this.eb.a, r2 = PC.hitClearR * PC.hitClearR;
    for (var i = 0; i < a.length; i++) { var b = a[i]; if (b.on && (b.x - p.x) * (b.x - p.x) + (b.y - p.y) * (b.y - p.y) < r2) this.eb.free(b); }
    this.ev('hurt', p.x, p.y, p.hearts);
    if (p.hearts <= 0) { this.state = 'over'; this.stateT = 0; this.ev('over', p.x, p.y); }
  };

  Wp.bomb = function () {
    var p = this.player;
    if (p.bombs <= 0 || p.bombCd > 0 || this.state !== 'play') return false;
    p.bombs--; p.bombCd = 0.5; this.stats.bombs++;
    p.inv = Math.max(p.inv, C.bomb.invuln);
    this.cancelBullets(true);
    this.tele.length = 0;
    var a = this.en.a;
    for (var i = 0; i < a.length; i++) if (a[i].on && a[i].y > -10) this.damageEnemy(a[i], C.bomb.enemyDmg);
    var b = this.boss;
    if (b && !b.dead && b.enterT <= 0 && !b.leaving) {
      for (var j = 0; j < b.parts.length; j++) if (b.parts[j].alive) this.damagePart(b.parts[j], C.bomb.partDmg);
      if (this.boss && !b.dead) { var inv = b.inv; b.inv = 0; this.damageBoss(Math.max(C.bomb.bossDmg, b.max * C.bomb.bossFrac)); if (!b.dead && b.inv <= 0) b.inv = inv; }
    }
    this.ev('bomb', p.x, p.y);
    return true;
  };

  Wp.graze = function () {
    var p = this.player;
    p.gauge++; p.score += 10; this.stats.grazes++;
    if (p.gauge >= PC.gaugeMax) {
      p.gauge = 0;
      if (p.bombs < PC.maxBombs) p.bombs++; else p.score += 3000;
      this.salmon = { x: p.x, y: SH + 70, hit: [] };
      this.stats.salmon++;
      this.ev('salmon', p.x, p.y);
    }
  };

  Wp.updSalmon = function (dt) {
    var s = this.salmon;
    if (!s) return;
    s.y -= 820 * dt;
    var a = this.en.a, i;
    for (i = 0; i < a.length; i++) {
      var e = a[i];
      if (e.on && Math.abs(e.x - s.x) < 46 + e.r && Math.abs(e.y - s.y) < 40 && s.hit.indexOf(e.id) < 0) { s.hit.push(e.id); this.damageEnemy(e, C.salmon.enemyDmg); }
    }
    var eb = this.eb.a;
    for (i = 0; i < eb.length; i++) { var b = eb[i]; if (b.on && Math.abs(b.x - s.x) < 50 && Math.abs(b.y - s.y) < 46) { this.eb.free(b); this.player.score += 10; } }
    var bo = this.boss;
    if (bo && !s.bossHit && Math.abs(bo.x - s.x) < bo.hw + 30 && Math.abs(bo.y - s.y) < bo.hh + 30) { s.bossHit = true; this.damageBoss(C.salmon.bossDmg); }
    if (s.y < -90) this.salmon = null;
  };

  /* ───────── 한 스텝 ───────── */
  /** inp: { dx, dy (이번 스텝 이동 px), bomb } */
  Wp.step = function (dt, inp) {
    this.events.length = 0;
    if (this.state === 'over' || this.state === 'done') return;
    this.time += dt;
    this.stateT += dt;
    this.scroll += dt * (this.state === 'ascend' ? 260 : 60);
    var p = this.player;
    if (this.state === 'play') this.timeline(dt);
    // 기체 이동
    var ox = p.x;
    if (this.state === 'play' || this.state === 'bossdown' || this.state === 'result') {
      if (inp) {
        p.x = clamp(p.x + (inp.dx || 0), 14, SW - 14);
        p.y = clamp(p.y + (inp.dy || 0), PC.minY, PC.maxY);
        if (inp.bomb) this.bomb();
      }
    } else if (this.state === 'ascend') {
      p.y -= (120 + this.stateT * 520) * dt;
    }
    p.vx = (p.x - ox) / dt;
    if (p.inv > 0) p.inv -= dt;
    if (p.bombCd > 0) p.bombCd -= dt;
    // 윙맨: 양옆에서 살짝 늦게 따라옴
    for (var wi = 0; wi < 2; wi++) {
      var w = this.wings[wi], tx = p.x + (wi ? 34 : -34), ty = p.y + 14;
      w.x += (tx - w.x) * Math.min(1, dt * 9); w.y += (ty - w.y) * Math.min(1, dt * 9);
    }
    // 자동 발사
    if (this.state === 'play' || this.state === 'bossdown') {
      p.fireT -= dt;
      while (p.fireT <= 0) { this.fireMain(); p.fireT += WEAPON_INT[p.wcol]; }
      if (p.wlv >= 3) {
        p.wingT -= dt;
        while (p.wingT <= 0) { this.fireWings(); p.wingT += p.wlv >= 4 ? 0.09 : 0.13; }
      }
      if (p.sub) {
        p.subT -= dt;
        while (p.subT <= 0) p.subT += this.fireSub();
        if (p.sub === 'saw') this.updSaw(dt);
      }
    }
    for (var zi = 0; zi < this.zaps.length; zi++) this.zaps[zi].t -= dt;
    this.updEnemies(dt);
    this.updBoss(dt);
    this.updPB(dt);
    this.updEB(dt);
    this.updItems(dt);
    this.updSalmon(dt);
    for (var ti = 0; ti < this.tele.length; ti++) { var tl = this.tele[ti]; tl.t += dt; if (tl.t >= tl.max) { this.tele.splice(ti, 1); ti--; } }
    // 상태 진행: 보스 격파 → 결과 3초 → 상승 → 끝
    if (this.state === 'bossdown' && this.stateT >= 2.0) {
      this.state = 'result'; this.stateT = 0;
      this.heartFull = p.hearts >= PC.maxHearts;
      p.hearts = Math.min(PC.maxHearts, p.hearts + 1);
      p.inv = 99;
      this.ev('result');
    } else if (this.state === 'result' && !this.holdResult && this.stateT >= 3.0) {
      this.continueResult();
    } else if (this.state === 'ascend' && this.stateT >= 1.4) {
      this.state = 'done'; this.ev('stageDone');
    }
  };

  /** 결과 화면 → 상승 (게임 화면에서는 holdResult 라 탭해야 넘어간다) */
  Wp.continueResult = function () {
    if (this.state !== 'result') return;
    this.state = 'ascend'; this.stateT = 0; this.ev('ascend');
  };

  /** 다음 스테이지로 가져갈 것 */
  Wp.carry = function () {
    var p = this.player;
    return { hearts: p.hearts, bombs: p.bombs, wcol: p.wcol, wlv: p.wlv, score: p.score, steals: p.steals };
  };

  Wp.updSaw = function (dt) {
    var p = this.player;
    p.sawA += dt * TAU / 1.1;
    var sx = p.x + Math.cos(p.sawA) * 36, sy = p.y + Math.sin(p.sawA) * 36;
    this.sawX = sx; this.sawY = sy;
    var a = this.en.a, i;
    for (i = 0; i < a.length; i++) { var e = a[i]; if (e.on && (e.x - sx) * (e.x - sx) + (e.y - sy) * (e.y - sy) < (e.r + 10) * (e.r + 10)) this.damageEnemy(e, 22 * dt); }
    var eb = this.eb.a;
    for (i = 0; i < eb.length; i++) { var b = eb[i]; if (b.on && (b.x - sx) * (b.x - sx) + (b.y - sy) * (b.y - sy) < 13 * 13) this.eb.free(b); }
    var bo = this.boss;
    if (bo && !bo.dead) {
      for (i = 0; i < bo.parts.length; i++) { var q = bo.parts[i]; if (q.alive && Math.hypot(bo.x + q.dx - sx, bo.y + q.dy - sy) < q.r + 10) this.damagePart(q, 22 * dt); }
    }
  };

  Wp.updEnemies = function (dt) {
    var a = this.en.a, p = this.player, d = this.diff;
    for (var i = 0; i < a.length; i++) {
      var e = a[i];
      if (!e.on) continue;
      var def = G.ENEMIES[e.type];
      e.age += dt;
      if (e.hitT > 0) e.hitT -= dt;
      var firing = true;
      switch (def.move) {
        case 'straight':
          e.y += def.speed * dt;
          e.x += Math.sin(e.age * 2 + e.id) * 14 * dt;
          break;
        case 'swoop':
          e.x += e.dir * def.speed * dt;
          var prog = e.dir > 0 ? (e.x + 20) / (SW + 40) : (SW + 20 - e.x) / (SW + 40);
          e.y = e.y0 + Math.sin(clamp(prog, 0, 1) * PI) * 70;
          break;
        case 'stopgo':
          if (e.mode === 0) { e.y += def.speed * dt; firing = false; if (e.y >= e.stopY) { e.mode = 1; e.mt = 0; } }
          else if (e.mode === 1) { e.mt += dt; e.y = e.stopY + Math.sin(e.mt * 2) * 3; if (e.mt >= def.stay) { e.mode = 2; e.vy = 0; } }
          else { e.vy -= 140 * dt; e.y += e.vy * dt; e.x += (e.x < SW / 2 ? -1 : 1) * 30 * dt; firing = false; }
          break;
        case 'drift':
          e.y += def.speed * dt;
          e.x = e.x0 + Math.sin(e.age * 1.3) * 28;
          break;
      }
      if (e.y > SH + 40 || (e.age > 1 && (e.y < -60 || e.x < -50 || e.x > SW + 50))) { this.en.free(e); continue; }
      // 사격: 나타난 뒤 first 초 지나서, 화면 위쪽 62% 안에서, 기체와 100px 이상 떨어져 있을 때만
      var f = def.fire || (this.seg !== 'w1' ? def.fire2 : null);
      if (f && firing && this.state === 'play') {
        e.fireT -= dt * d.fireRate * (this.seg === 'w1' ? 1 : f.kind === 'ring' ? 1.25 : (this.stage.w2Fire || 1.6)); // 후반(중간보스 뒤)은 더 자주 (고리탄은 덜)
        if (e.fireT <= 0) {
          e.fireT += f.every;
          var dist = Math.hypot(e.x - p.x, e.y - p.y);
          if (e.y > 8 && e.y < SH * 0.62 && dist > 100 && e.age >= f.first) {
            var src = e.type + '-shot';
            if (f.kind === 'aim') {
              var am = this.aim(e.x, e.y);
              var n = f.n + (d.density >= 6 && f.n > 1 ? 2 : 0);
              for (var k = 0; k < n; k++) this.eshot(e.x, e.y + 6, am + (k - (n - 1) / 2) * f.spread * (f.n > 1 && n > f.n ? 0.75 : 1), f.speed, 0, 1, src, e.age);
            } else if (f.kind === 'ring') {
              var rn = f.n + Math.min(1, Math.floor((d.density - 1) / 3)) * 2;   // 12 → 최대 14 (적 탄 피크 130 이하)
              for (var r = 0; r < rn; r++) this.eshot(e.x, e.y, e.age * 0.7 + r * TAU / rn, f.speed, 1, 0, src, e.age);
            }
          }
        }
      }
      // 몸통 충돌
      if (p.inv <= 0 && this.state === 'play') {
        var rr = e.r * 0.72 + PC.hitR;
        if ((e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y) < rr * rr) {
          this.hurt('body-' + e.type, e.age < 0.3);
          if (e.on) this.damageEnemy(e, 10);
        }
      }
    }
  };

  Wp.updPB = function (dt) {
    var a = this.pb.a, en = this.en.a, bo = this.boss;
    var bossHittable = bo && !bo.dead && bo.enterT <= 0 && !bo.leaving;
    for (var i = 0; i < a.length; i++) {
      var b = a[i];
      if (!b.on) continue;
      if (b.kind === 2) { // 유도
        b.tgtT -= dt;
        if (b.tgtT <= 0) { b.tgt = this.nearestTarget(b.x, b.y, 380); b.tgtT = 0.1; }
        if (b.tgt && tgtPos(this, b.tgt, TP)) {
          var cur = Math.atan2(b.vy, b.vx), want = Math.atan2(TP.y - b.y, TP.x - b.x);
          var df = want - cur; while (df > PI) df -= TAU; while (df < -PI) df += TAU;
          cur += clamp(df, -7 * dt, 7 * dt);
          b.sp = Math.min(560, b.sp + 500 * dt);
          b.vx = Math.cos(cur) * b.sp; b.vy = Math.sin(cur) * b.sp;
        } else { b.sp = Math.min(560, b.sp + 500 * dt); var c0 = Math.atan2(b.vy, b.vx); c0 += clamp(-PI / 2 - c0, -4 * dt, 4 * dt); b.vx = Math.cos(c0) * b.sp; b.vy = Math.sin(c0) * b.sp; }
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < -40 || b.y > SH + 20 || b.x < -30 || b.x > SW + 30) { this.pb.free(b); continue; }
      var hw = b.w / 2 + 2, hh = b.h / 2, hit = false;
      for (var j = 0; j < en.length; j++) {
        var e = en[j];
        if (!e.on || e.y < -14) continue;
        if (Math.abs(e.x - b.x) < e.r + hw && Math.abs(e.y - b.y) < e.r + hh) {
          if (b.pierce) { if (b.hits.indexOf(e.id) >= 0) continue; b.hits.push(e.id); }
          this.damageEnemy(e, b.dmg);
          if (b.splash) this.splash(b);
          if (!b.pierce || b.hits.length >= 4) { this.pb.free(b); hit = true; break; }
        }
      }
      if (hit || !bossHittable || !b.on) continue;
      // 보스: 부위 먼저, 그다음 몸통
      for (var q = 0; q < bo.parts.length; q++) {
        var pt = bo.parts[q];
        if (!pt.alive) continue;
        var qx = bo.x + pt.dx, qy = bo.y + pt.dy;
        if (Math.abs(qx - b.x) < pt.r + hw && Math.abs(qy - b.y) < pt.r + hh) {
          this.damagePart(pt, b.dmg); this.ev('hitBoss', b.x, b.y);
          if (b.splash) this.splash(b);
          this.pb.free(b); hit = true; break;
        }
      }
      if (hit || !this.boss || bo.dead) continue;
      var ex = (b.x - bo.x) / (bo.hw + hw), ey = (b.y - hh - bo.y) / (bo.hh + 2);
      if (ex * ex + ey * ey < 1) {
        this.damageBoss(b.dmg); this.ev('hitBoss', b.x, b.y - hh);
        if (b.splash) this.splash(b);
        this.pb.free(b);
      }
    }
  };

  Wp.splash = function (b) {
    var a = this.en.a, r = b.splash;
    this.ev('puff', b.x, b.y, r);
    for (var i = 0; i < a.length; i++) { var e = a[i]; if (e.on && Math.hypot(e.x - b.x, e.y - b.y) < r + e.r) this.damageEnemy(e, 3); }
  };

  Wp.updEB = function (dt) {
    var a = this.eb.a, p = this.player;
    var canHit = p.inv <= 0 && this.state === 'play';
    var gr2 = PC.grazeR * PC.grazeR;
    for (var i = 0; i < a.length; i++) {
      var b = a[i];
      if (!b.on) continue;
      b.age += dt;
      if (b.home > 0) {
        b.home -= dt;
        var cur = Math.atan2(b.vy, b.vx), want = this.aim(b.x, b.y);
        var df = want - cur; while (df > PI) df -= TAU; while (df < -PI) df += TAU;
        cur += clamp(df, -b.turn * dt, b.turn * dt);
        var sp0 = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(cur) * sp0; b.vy = Math.sin(cur) * sp0;
      }
      if (b.acc) {
        var sp = Math.hypot(b.vx, b.vy) || 1, ns = sp + b.acc * dt;
        if (b.acc > 0 ? ns > b.max : ns < b.max) { ns = b.max; b.acc = 0; }
        b.vx *= ns / sp; b.vy *= ns / sp;
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y > SH + 16 || b.y < -40 || b.x < -24 || b.x > SW + 24) { this.eb.free(b); continue; }
      if (canHit) {
        var dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy;
        var hr = PC.hitR + (b.shape ? 3 : 3.5);
        if (d2 < hr * hr) {
          this.hurt(b.src || 'bullet', false);
          if (b.age < 0.3) this.stats.youngBulletHits++;
          canHit = false;
          if (b.on) this.eb.free(b);
          continue;
        }
        if (!b.grazed && d2 < gr2) { b.grazed = true; this.graze(); }
      }
    }
  };

  Wp.updItems = function (dt) {
    var a = this.it.a, p = this.player;
    for (var i = 0; i < a.length; i++) {
      var it = a[i];
      if (!it.on) continue;
      it.age += dt;
      // 강탈 부품: 잠깐 떠올랐다가 버기에게 날아와 붙는다 (줍지 않아도 됨)
      if (it.kind === 'part') {
        var SC = C.steal;
        if (it.age < SC.hover) { it.y -= 40 * dt; continue; }
        it.sp = Math.min(SC.flyMax, it.sp + SC.flyAcc * dt);
        var fx = p.x - it.x, fy = p.y - it.y, fd = Math.hypot(fx, fy) || 1, mv = it.sp * dt;
        if (fd <= mv + 10 || this.state === 'over') { if (this.state !== 'over') this.pickItem(it); this.it.free(it); continue; }
        it.x += fx / fd * mv; it.y += fy / fd * mv;
        continue;
      }
      // 무기 아이템은 1.6초마다 색이 바뀐다 (빨강→파랑→초록): 원하는 색일 때 먹기
      if (it.kind !== 'part') { var ci = (COLS.indexOf(it.sub) + Math.floor(it.age / 1.6)) % 3; it.kind = COLS[ci]; }
      it.vy = Math.min(125, it.vy + 170 * dt);
      it.y += it.vy * dt;
      it.x = it.x0 + Math.sin(it.age * 2.2) * 14;
      if (it.y > SH + 20) { this.it.free(it); continue; }
      if (this.state !== 'over' && Math.abs(it.x - p.x) < 26 && Math.abs(it.y - p.y) < 28) { this.pickItem(it); this.it.free(it); }
    }
  };

  /** 풀 점검 (누수): 센 개수와 표시 개수가 같아야 한다 */
  Wp.poolCheck = function () {
    var out = {};
    var ps = { pb: this.pb, eb: this.eb, en: this.en, it: this.it };
    for (var k in ps) out[k] = { n: ps[k].n, count: ps[k].count(), cap: ps[k].cap, peak: ps[k].peak, drop: ps[k].drop };
    return out;
  };

  G.World = World;
  G.World.at = at;
})();
