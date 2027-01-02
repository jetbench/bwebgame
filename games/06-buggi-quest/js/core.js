/* 버기 모험단 — 규칙 (DOM 없음). 화면(main/render)과 node 봇(tools/bot-sim.js)이 같은 코드를 쓴다.
 * S = 저장되는 캐릭터 (JSON 하나), W = 지금 월드의 움직이는 것들(저장 안 함). step(S, W, dt, input) 을 고정 걸음(1/30초)으로 부른다.
 * 월드는 하나로 이어진 땅(world.js). 몬스터는 버기 둘레 청크(3×3)에서만 나타나고 움직인다 — 멀어진 청크의 몬스터는 치운다.
 * 화면 효과·소리는 W.ev 사건 목록만 보고 만든다 (규칙은 그림을 모름). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG, WC = C.world, TS = WC.tile;

  // ---------- 난수 (시드) ----------
  function rng(W) {   // mulberry32, 상태는 W.rs
    var t = (W.rs = (W.rs + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function pickW(r, ws) { var s = 0, i; for (i = 0; i < ws.length; i++) s += ws[i]; var x = r * s; for (i = 0; i < ws.length; i++) { x -= ws[i]; if (x < 0) return i; } return ws.length - 1; }
  function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------- 몬스터 정의 (레벨 공식 × 배수) ----------
  var mdCache = {};
  function MD(type) {
    var c = mdCache[type]; if (c) return c;
    var d = C.mobs[type], b = C.mobStat(d.lv), o = {};
    for (var k in d) o[k] = d[k];
    o.hp = Math.round(b.hp * d.m[0]); o.atk = b.atk * d.m[1]; o.def = Math.round(b.def * (d.boss ? 1.1 : 1));
    o.exp = Math.round(b.exp * (d.boss ? 22 : 0.6 + 0.4 * d.m[0])); o.gold = Math.round(b.gold * (d.boss ? 20 : 1));
    mdCache[type] = o; return o;
  }

  // ---------- 월드 (한 번 만들어 같이 씀) ----------
  var WD = null, SAFE = null, CHW = null, WORLD = null;   // WD = 지금 쓰는 지도 (던전 안이면 던전 지도), WORLD = 월드
  function worldData() {
    if (WORLD) return WORLD;
    WD = WORLD = G.world.gen(C);
    var cols = WD.cols, rows = WD.rows, i, x, y;
    // 몬스터가 못 들어가는 곳: 마을 + 쉼터 둘레
    SAFE = new Uint8Array(cols * rows);
    for (i = 0; i < SAFE.length; i++) if (WD.R[i] === WD.TOWN) SAFE[i] = 1;
    WD.camps.forEach(function (c) {
      var r = C.respawnSafe;
      for (y = c.y - r; y <= c.y + r; y++) for (x = c.x - r; x <= c.x + r; x++) if (x >= 0 && y >= 0 && x < cols && y < rows && Math.hypot(x - c.x, y - c.y) <= r) SAFE[y * cols + x] = 1;
    });
    // 청크마다 몬스터가 설 수 있는 칸 목록
    var cs = WC.chunk, ccols = Math.ceil(cols / cs), crows = Math.ceil(rows / cs);
    CHW = [];
    for (var cy = 0; cy < crows; cy++) for (var cx = 0; cx < ccols; cx++) {
      var cells = [];
      for (y = cy * cs; y < Math.min(rows, (cy + 1) * cs); y++) for (x = cx * cs; x < Math.min(cols, (cx + 1) * cs); x++) {
        i = y * cols + x; if (WD.T[i] < 10 && WD.T[i] !== 3 && !SAFE[i]) cells.push(i);
      }
      CHW.push(cells);
    }
    WD.ccols = ccols; WD.crows = crows; WD.SAFE = SAFE; WD.CHW = CHW;
    return WD;
  }
  function tileI(x, y) { var tx = Math.floor(x / TS), ty = Math.floor(y / TS); if (tx < 0 || ty < 0 || tx >= WD.cols || ty >= WD.rows) return -1; return ty * WD.cols + tx; }
  function blockedAt(x, y, mob) { var i = tileI(x, y); if (i < 0) return true; return WD.T[i] >= 10 || (mob && SAFE[i] === 1); }
  function regionAt(x, y) { var i = tileI(x, y); return i < 0 ? -1 : WD.R[i]; }
  /** 원(반지름 r)을 dx, dy 만큼 옮기기. x·y 따로 막힘 검사 (벽을 따라 미끄러짐) */
  function moveBody(e, dx, dy, r, mob) {
    var nx = e.x + dx;
    if (!(blockedAt(nx + (dx > 0 ? r : -r), e.y, mob) || blockedAt(nx + (dx > 0 ? r : -r), e.y - r * 0.7, mob) || blockedAt(nx + (dx > 0 ? r : -r), e.y + r * 0.7, mob))) e.x = nx;
    var ny = e.y + dy;
    if (!(blockedAt(e.x, ny + (dy > 0 ? r : -r), mob) || blockedAt(e.x - r * 0.7, ny + (dy > 0 ? r : -r), mob) || blockedAt(e.x + r * 0.7, ny + (dy > 0 ? r : -r), mob))) e.y = ny;
  }
  function campPx(c) { return { x: (c.x + 0.5) * TS, y: (c.y + 0.5) * TS }; }
  function nearestCamp(x, y) {
    var best = 0, bd = 1e9; worldData().camps.forEach(function (c, i) { var p = campPx(c), d = dist(x, y, p.x, p.y); if (d < bd) { bd = d; best = i; } });
    return { i: best, d: bd };
  }

  // ---------- 캐릭터 ----------
  /** 새 장비. rf(난수 0..1) 를 주면 등급만큼 랜덤 옵션 (전설은 고유 효과 1개). 시작 장비는 옵션 없음 */
  function newItem(S, slot, tier, grade, rf) {
    S.seq = (S.seq | 0) + 1;
    var it = { id: S.seq, slot: slot, tier: tier, grade: grade, enh: 0, af: [] };
    if (rf) {
      var G2 = C.gear, keys = Object.keys(G2.affix), n = G2.lines[grade] || 1;
      for (var i = 0; i < n && keys.length; i++) {
        var ki = Math.floor(rf() * keys.length) % keys.length, k = keys.splice(ki, 1)[0], A = G2.affix[k];
        it.af.push([k, rollAff(A, tier, rf())]);
      }
      if (grade >= 3) { var us = uniqList(S.cls); if (us.length) it.u = us[Math.floor(rf() * us.length) % us.length]; }
    }
    return it;
  }
  function rollAff(A, tier, r) { var v = (A.b + A.t * tier) * (0.7 + r * 0.6); return A.pct ? Math.round(v * 1000) / 1000 : A.dec ? Math.round(v * 10) / 10 : Math.max(1, Math.round(v)); }
  function uniqList(cls) { var U = C.gear.uniques; return Object.keys(U).filter(function (k) { return U[k].cls === cls; }); }
  /** 끼고 있는 전설 고유 효과: { 스킬id: 고유id } */
  function uniqOf(S) { var o = {}; C.gear.keys.forEach(function (k) { var it = S.gear[k], U = it && it.u && C.gear.uniques[it.u]; if (U && U.cls === S.cls && !o[U.sk]) o[U.sk] = it.u; }); return o; }
  function newChar(cls, now) {
    var S = {
      v: 1, cls: cls, lv: 1, exp: 0, gold: 0, mats: 0,
      pots: { hp: C.startPots.hp, mp: C.startPots.mp, hpL: C.startPots.hpL, haste: C.startPots.haste, brave: C.startPots.brave },
      scrolls: { home: C.startScrolls.home, tele: C.startScrolls.tele, morph: C.startScrolls.morph, cap: C.startScrolls.cap }, buff: { haste: 0, brave: 0, morph: 0 }, morphType: null, lastKill: null, autoAt: C.autoPotAt, autoPick: true,
      gear: { w: null, a: null, helm: null, cape: null, glove: null, boots: null, off: null, ringL: null, ringR: null, neck: null }, bag: [], stash: [], codex: {}, docs: [], rp: 0, picks: [], equip: [null, null, null, null], vars: {}, autoPot: true, seq: 0, pos: null, seen: 0, fog: '',
      stats: { kills: 0, bossKills: 0, bossSeen: 0, deaths: 0, playSec: 0, bestEnh: 0, enhTries: 0, dry: 0, opened: 0, dgTry: 0, dgClear: 0, chBest: 0, contained: 0, capTry: 0, capFail: 0 },   // dry: 재료 없이 잡은 수 (8 이면 다음은 꼭 재료), opened: 대장을 잡아 밝힌 다음 지역 입구 (비트)
      alert: 1, sigils: 0, hideCommon: false, hook: 0,   // v0.4 격리 경보 단계 · 인장석 · 흔한 장비 숨김 · v0.5 첫 훅 (0 아직 · 1 나타남 · 2 끝)
      lastSeen: now || 0, created: now || 0
    };
    S.gear.w = newItem(S, 'w', 0, 0);
    S.gear.a = newItem(S, 'a', 0, 0);
    autoEquip(S);
    return S;
  }
  function slotKeyOk(key, slot) { return slot === 'ring' ? key === 'ringL' || key === 'ringR' : key === slot; }
  /** 이 장비를 끼면 들어갈 칸 (반지는 빈 쪽, 둘 다 차 있으면 더 약한 쪽) */
  function slotKey(S, it) {
    if (it.slot !== 'ring') return it.slot;
    if (!S.gear.ringL) return 'ringL'; if (!S.gear.ringR) return 'ringR';
    return itemScore(S.gear.ringL) <= itemScore(S.gear.ringR) ? 'ringL' : 'ringR';
  }
  function validItem(o) {
    if (!o || typeof o !== 'object') return null;
    var slot = C.gear.dropSlot[o.slot] != null ? o.slot : null;
    if (!slot) return null;
    var it = { id: o.id | 0, slot: slot, tier: clamp(o.tier | 0, 0, C.regions.length - 1), grade: clamp(o.grade | 0, 0, C.gear.grades.length - 1), enh: clamp(o.enh | 0, 0, C.enhance.max), af: [] };
    if (Array.isArray(o.af)) o.af.slice(0, 4).forEach(function (a) {
      var A = Array.isArray(a) && C.gear.affix[a[0]], v = A ? +a[1] : NaN;
      if (A && isFinite(v) && v > 0 && it.af.every(function (b) { return b[0] !== a[0]; })) it.af.push([a[0], Math.min(v, rollAff(A, C.regions.length - 1, 1))]);
    });
    if (typeof o.u === 'string' && C.gear.uniques[o.u] && it.grade >= 3) it.u = o.u;
    if (o.lk) it.lk = 1;   // 잠금 (팔기·버리기·일괄 처리에서 빠짐)
    return it;
  }
  /** 저장값 검사 (모양이 이상하면 null) */
  function validate(o) {
    if (!o || typeof o !== 'object' || !C.classes[o.cls]) return null;
    var S = newChar(o.cls, +o.created || 0);
    S.lv = clamp(o.lv | 0, 1, C.maxLv); S.exp = Math.max(0, +o.exp || 0); S.gold = Math.max(0, o.gold | 0); S.mats = Math.max(0, o.mats | 0);
    if (o.pots) C.potKeys.forEach(function (k) { if (o.pots[k] != null) S.pots[k] = Math.max(0, o.pots[k] | 0); });
    if (o.scrolls) C.scrollKeys.forEach(function (k) { if (o.scrolls[k] != null) S.scrolls[k] = Math.max(0, o.scrolls[k] | 0); });
    if (o.buff) { S.buff.haste = clamp(+o.buff.haste || 0, 0, 600); S.buff.brave = clamp(+o.buff.brave || 0, 0, 600); S.buff.morph = clamp(+o.buff.morph || 0, 0, 600); }
    S.morphType = typeof o.morphType === 'string' && C.mobs[o.morphType] && !C.mobs[o.morphType].boss ? o.morphType : null; if (!S.morphType) S.buff.morph = 0;
    S.lastKill = typeof o.lastKill === 'string' && C.mobs[o.lastKill] && !C.mobs[o.lastKill].boss ? o.lastKill : null;
    if (C.autoAtOpts.indexOf(+o.autoAt) >= 0) S.autoAt = +o.autoAt;
    S.autoPick = o.autoPick !== false;
    if (o.gear) C.gear.keys.forEach(function (k) { var it = validItem(o.gear[k]); if (it && slotKeyOk(k, it.slot)) S.gear[k] = it; });
    S.bag = Array.isArray(o.bag) ? o.bag.map(validItem).filter(Boolean).slice(0, C.gear.bag) : [];
    // 격리 기록 (v0.3 8단계, 없던 옛 저장 = 빈 기록): codex = {B-001: 가둔 수}, docs = 문서 조각 id, rp = 연구 점수
    var LO = G.LORE; if (LO) { var okC = {}, okD = {}; LO.entities.forEach(function (e) { okC[e.code] = 1; }); LO.docs.forEach(function (d) { okD[d.id] = 1; });   // 저장된 순서 그대로 (왕복 같게)
    if (o.codex && typeof o.codex === 'object') Object.keys(o.codex).forEach(function (k) { var n = o.codex[k] | 0; if (okC[k] && n > 0) S.codex[k] = Math.min(n, 9999); }); if (Array.isArray(o.docs)) o.docs.forEach(function (id) { if (okD[id] && S.docs.indexOf(id) < 0) S.docs.push(id); }); S.rp = Math.max(0, Math.min(1e6, o.rp | 0)); }
    S.stash = Array.isArray(o.stash) ? o.stash.map(validItem).filter(Boolean).slice(0, C.gear.stash) : [];   // 쉼터 창고 (없던 옛 저장 = 빈 창고, 저장 판 v1 그대로)
    S.picks = [];
    var un = unlocked(S);
    S.equip = [null, null, null, null];
    if (Array.isArray(o.equip)) for (var ei = 0; ei < C.skillSlots; ei++) { var eid = o.equip[ei]; S.equip[ei] = un.indexOf(eid) >= 0 && S.equip.indexOf(eid) < 0 ? eid : null; }
    else autoEquip(S);   // 옛 저장 (5레벨 2택1 시절): 열린 스킬을 앞에서부터
    if (o.vars && typeof o.vars === 'object') for (var vk in o.vars) if (C.vars[vk]) S.vars[vk] = clamp(o.vars[vk] | 0, 0, C.vars[vk].length - 1);
    S.autoPot = o.autoPot !== false; S.seq = Math.max(o.seq | 0, S.gear.w.id, S.gear.a.id); S.bag.concat(S.stash, C.gear.keys.map(function (k) { return S.gear[k]; })).forEach(function (it) { if (it && it.id > S.seq) S.seq = it.id; });
    if (o.pos && isFinite(o.pos.x) && isFinite(o.pos.y)) S.pos = { x: +o.pos.x, y: +o.pos.y };
    S.seen = o.seen | 0; S.fog = typeof o.fog === 'string' ? o.fog : '';
    var st = o.stats || {};
    for (var k in S.stats) S.stats[k] = Math.max(0, +st[k] || 0);
    S.sigils = clamp(o.sigils | 0, 0, 99999); S.hideCommon = o.hideCommon === true; S.alert = clamp(o.alert | 0 || 1, 1, alertMax(S)); S.hook = o.hook === 0 || o.hook === 1 ? o.hook : 2;   // 옛 저장 = 훅 끝난 것으로
    S.lastSeen = +o.lastSeen || 0;
    return S;
  }

  // ---------- 스킬 (v0.3): 직업마다 7개가 레벨로 열리고, 4칸에 골라 끼우고, 스킬마다 변형 1개 ----------
  function pickOptions() { return []; }          // 옛 5레벨 2택1 (없앰, 옛 저장 호환용)
  function pendingPick() { return -1; }
  function choose() { return false; }
  function unlocked(S) { var set = C.skillSets[S.cls]; return set.filter(function (id, i) { return S.lv >= C.unlockLv[i]; }); }
  function unlockLvOf(S, id) { return C.unlockLv[C.skillSets[S.cls].indexOf(id)] || 1; }
  /** 스킬 하나의 실제 값 (변형 적용한 복사본, f = 특별 효과) */
  function skillOf(id, v, u) {
    var b = C.skills[id], V = (C.vars[id] || [])[v | 0] || {}, U = u && C.gear.uniques[u], sk = {}, k;
    if (U && U.sk !== id) U = null;
    for (k in b) sk[k] = b[k];
    [V, U || {}].forEach(function (X) {
      if (X.m) for (k in X.m) if (sk[k] != null) sk[k] *= X.m[k];
      if (X.add) for (k in X.add) sk[k] = (sk[k] || 0) + X.add[k];
    });
    sk.f = {}; for (k in V.f || {}) sk.f[k] = V.f[k]; if (U) for (k in U.f || {}) sk.f[k] = Math.max(sk.f[k] || 0, U.f[k]);
    sk.id = id; sk.u = U ? u : null; return sk;
  }
  /** 지금 끼운 스킬 4칸 [{id, v, mult, cd} | null] */
  function slots(S) {
    var out = [], uq = uniqOf(S);
    for (var i = 0; i < C.skillSlots; i++) {
      var id = S.equip[i]; if (!id) { out.push(null); continue; }
      var v = S.vars[id] | 0, sk = skillOf(id, v, uq[id]);
      out.push({ id: id, v: v, u: uq[id] || null, mult: 1 + C.skillGrow * Math.max(0, S.lv - unlockLvOf(S, id)), cd: sk.cd, up: 0 });
    }
    return out;
  }
  function skillMult(s) { return s.mult || 1; }
  function skillCd(s) { return s.cd; }
  /** 칸 i 에 스킬 id 끼우기 (이미 다른 칸에 있으면 자리 바꿈). id = null 이면 비움 */
  function equipSkill(S, i, id) {
    if (i < 0 || i >= C.skillSlots) return false;
    if (id && unlocked(S).indexOf(id) < 0) return false;
    var j = id ? S.equip.indexOf(id) : -1;
    if (j >= 0) S.equip[j] = S.equip[i];
    S.equip[i] = id || null; return true;
  }
  function setVar(S, id, v) { if (!C.vars[id] || v < 0 || v >= C.vars[id].length) return false; S.vars[id] = v; return true; }
  /** 새로 열린 스킬은 빈 칸에 저절로 */
  function autoEquip(S) { unlocked(S).forEach(function (id) { if (S.equip.indexOf(id) < 0) { var e = S.equip.indexOf(null); if (e >= 0) S.equip[e] = id; } }); }

  // ---------- 능력치 ----------
  var ZERO = { atk: 0, def: 0, hp: 0, mp: 0, spd: 0, aspd: 0, evade: 0 };
  /** 랜덤 옵션 합 (한 장비) */
  function affOf(it) { var o = {}; if (it && it.af) for (var i = 0; i < it.af.length; i++) o[it.af[i][0]] = (o[it.af[i][0]] || 0) + it.af[i][1]; return o; }
  /** 장비 하나의 능력치. 무기·갑옷은 강화 반영, 나머지 8칸은 단계(tier)·등급만 */
  function gearVal(it, cls) {
    if (!it) return ZERO;
    var gm = C.gear.grades[it.grade].mult, E = C.enhance, T = it.tier + 1, o = { atk: 0, def: 0, hp: 0, mp: 0, spd: 0, aspd: 0, evade: 0 };
    switch (it.slot) {
      case 'helm': o.def = Math.round(1.5 * T * gm); o.hp = Math.round(8 * T * gm); return o;
      case 'cape': o.def = Math.round(1 * T * gm); o.evade = 0.01 * (it.grade + 1); return o;
      case 'glove': o.atk = Math.round(1.5 * T * gm); o.aspd = 0.02 * (it.grade + 1); return o;
      case 'boots': o.def = Math.round(0.5 * T * gm); o.spd = 3 * (it.grade + 1); return o;
      case 'off': if (cls === 'knight') o.def = Math.round(2 * T * gm); else if (cls === 'mage') { o.mp = Math.round(10 * T * gm); o.atk = Math.round(0.5 * T * gm); } else o.atk = Math.round(1 * T * gm); return o;
      case 'ring': o.atk = Math.round(1 * T * gm); o.hp = Math.round(5 * T * gm); return o;
      case 'neck': o.hp = Math.round(12 * T * gm); o.mp = Math.round(6 * T * gm); return o;
    }
    if (it.slot === 'w') { var b = C.gear.weapon[it.tier] * gm; o.atk = Math.round(b + b * E.weaponPer * it.enh + it.enh * E.weaponFlat); return o; }
    var d = C.gear.armorDef[it.tier] * gm, h = C.gear.armorHp[it.tier] * gm;
    o.def = Math.round(d + d * E.armorPer * it.enh + it.enh * E.armorFlat); o.hp = Math.round(h * (1 + E.armorPer * it.enh) + it.enh * E.armorHpFlat); return o;
  }
  function stats(S) {
    var c = C.classes[S.cls], L = S.lv - 1, w = gearVal(S.gear.w, S.cls), x = { atk: 0, def: 0, hp: 0, mp: 0, spd: 0, aspd: 0, evade: 0 };
    C.gear.keys.forEach(function (k) { if (k === 'w') return; var v = gearVal(S.gear[k], S.cls); for (var q in x) x[q] += v[q]; });
    var ax = { skDmg: 0, cdr: 0, crit: 0, hpReg: 0, gold: 0, boomR: 0, chainN: 0, blinkCd: 0 }, CAP = C.gear.affixCap;
    C.gear.keys.forEach(function (k) { var a = affOf(S.gear[k]); for (var q in a) { if (x[q] != null) x[q] += a[q]; else ax[q] = (ax[q] || 0) + a[q]; } });
    for (var q2 in ax) if (CAP[q2] != null) ax[q2] = Math.min(ax[q2], CAP[q2]);
    var PK = perksOf(S); x.spd += PK.spd || 0; x.evade += PK.evade || 0; x.mp += PK.mp || 0; ['crit', 'skDmg', 'cdr', 'gold', 'hpReg'].forEach(function (q) { if (PK[q]) ax[q] += PK[q]; });   // 격리 기록 영구 능력
    var spd = c.spd + x.spd, B = S.buff || {};
    if (B.haste > 0) spd *= C.buff.haste;
    var mo = B.morph > 0 && S.morphType;   // 흉내(변신): 걷기·공격·공속 조금 ↑
    if (mo) spd *= C.buff.morphSpd;
    // v0.3: 무게 한도 없앰 (가방 칸만)
    return {
      hp: Math.round((c.hp[0] + c.hp[1] * L + x.hp) * (1 + (PK.hpP || 0))), mp: Math.round(c.mp[0] + c.mp[1] * L + x.mp),
      atk: Math.round((c.atk[0] + c.atk[1] * L + w.atk * c.wMul + x.atk) * (mo ? C.buff.morphAtk : 1) * (1 + (PK.atkP || 0))), def: Math.round((c.def[0] + c.def[1] * L + x.def) * (1 + (PK.defP || 0))),
      spd: spd, range: c.range, aspd: c.aspd * Math.max(0.6, 1 - x.aspd) * (B.brave > 0 ? C.buff.brave : 1) * (B.haste > 0 ? C.buff.hasteA : 1) * (mo ? C.buff.morphA : 1), evade: Math.min(0.4, (c.evade || 0) + x.evade),
      hpRegen: c.hpRegen * (1 + L * 0.08) + ax.hpReg, mpRegen: c.mpRegen * (1 + L * 0.05),
      skDmg: ax.skDmg, cdr: ax.cdr, crit: ax.crit, gold: ax.gold, boomR: ax.boomR, chainN: Math.round(ax.chainN), blinkCd: ax.blinkCd
    };
  }
  // ---------- v0.3 8단계: 격리 (이상체 기록 · 연구 · 영구 능력) ----------
  function perksOf(S) { var o = {}, LO = G.LORE; if (!LO || !S.codex) return o; LO.entities.forEach(function (e) { if (S.codex[e.code] > 0) o[e.perk.k] = (o[e.perk.k] || 0) + e.perk.v; }); return o; }
  function rankOf(S) { var LO = G.LORE, r = 0; if (!LO) return { i: 0, name: '' }; LO.ranks.forEach(function (q, i) { if ((S.rp || 0) >= q.at) r = i; }); return { i: r, name: LO.ranks[r].name, next: LO.ranks[r + 1] ? LO.ranks[r + 1].at : null }; }
  function entOf(o) { var LO = G.LORE; return LO && LO.byType[o.type] || null; }
  function canCap(W, o) { var e = entOf(o); return !!e && !o.hook && W.capOn !== false && (e.boss ? o.boss : (o.elite && !o.child)) && !(W.arena && W.arena.id === o.id); }
  function capChance(S, o) { var CP = C.capture; return Math.min(CP.maxP, CP.base - (o.boss ? CP.bossPen : 0) + rankOf(S).i * CP.rankP); }
  function giveDoc(S, W, region) {
    var LO = G.LORE; if (!LO) return null;
    var pick = null; LO.docs.forEach(function (d) { if (!pick && d.r === region && S.docs.indexOf(d.id) < 0) pick = d; });
    if (!pick) LO.docs.forEach(function (d) { if (!pick && S.docs.indexOf(d.id) < 0) pick = d; });
    if (!pick) return null;
    S.docs.push(pick.id); W.ev.push({ k: 'doc', id: pick.id, title: pick.title }); return pick;
  }
  function subdue(S, W, o) {
    var CP = C.capture; o.subT = CP.dur; o.subT0 = CP.dur; o.st = 'sub'; o.kx = o.ky = 0; o.shield = 0;
    if (o.hp <= 0) o.hp = Math.max(1, Math.round(o.max * 0.05));
    var e = entOf(o); W.ev.push({ k: 'subdue', x: o.x, y: o.y, type: o.type, id: o.id, code: e.code, boss: o.boss });
  }
  function escapeMob(S, W, o, why) {
    var E = C.capture.esc; o.subT = 0; o.hp = Math.max(o.hp, Math.round(o.max * E.hp));
    if (!o.enr) { o.enr = 1; o.atk *= E.atk; o.spd *= E.spd; }
    o.st = 'chase'; o.t = 0.3; o.aggro = true;
    W.ev.push({ k: 'escape', x: o.x, y: o.y, type: o.type, why: why, boss: o.boss, code: entOf(o).code });
  }
  function contain(S, W, o) {
    var e = entOf(o), CP = C.capture, first = !(S.codex[e.code] > 0), tier = clamp(o.region >= 0 && o.region < C.regions.length ? o.region : 0, 0, C.regions.length - 1);
    o.cont = true; killMob(S, W, o);
    S.codex[e.code] = (S.codex[e.code] || 0) + 1; S.rp = (S.rp || 0) + e.rp;
    var g = Math.round(CP.gold * e.rp * (tier + 1)), m = CP.mats[o.boss ? 1 : 0];
    S.gold += g; S.mats += m; S.stats.contained = (S.stats.contained || 0) + 1;
    var doc = first ? giveDoc(S, W, tier) : null;
    W.ev.push({ k: 'contain', x: o.x, y: o.y, type: o.type, code: e.code, name: e.name, first: first, rp: e.rp, gold: g, mats: m, perk: first ? e.perk.t : '', doc: doc && doc.title, boss: o.boss });
  }
  function notCapSub(o) { return !(o.subT > 0); }
  function mobById(W, id) { for (var i = 0; i < W.mobs.length; i++) if (W.mobs[i].id === id) return W.mobs[i]; return null; }
  /** 봉인 장치 쓰기: 곁에 무력화된 이상체가 있으면 붙잡기 시작 (chan 초 버티면 굴림) */
  function startCapture(S, W) {
    var p = W.p, CP = C.capture, best = null, bd = CP.range;
    W.mobs.forEach(function (o) { if (o.hp > 0 && o.subT > 0) { var d = dist(o.x, o.y, p.x, p.y) - MD(o.type).r; if (d < bd) { bd = d; best = o; } } });
    if (!best) { W.ev.push({ k: 'noScroll', why: 'cap' }); return false; }
    p.cap = { id: best.id, t: CP.chan, t0: CP.chan };
    W.ev.push({ k: 'capStart', x: best.x, y: best.y, id: best.id, p: capChance(S, best) });
    return true;
  }
  function capStep(S, W, dt, moved) {
    var p = W.p, CP = C.capture; if (!p.cap) return;
    var o = mobById(W, p.cap.id);
    if (!o || o.hp <= 0 || !(o.subT > 0) || p.dead > 0 || moved || dist(o.x, o.y, p.x, p.y) - MD(o.type).r > CP.range + 30) { W.ev.push({ k: 'capStop', why: moved ? 'move' : 'lost' }); p.cap = null; return; }
    p.cap.t -= dt;
    if (p.cap.t > 0) return;
    p.cap = null; S.scrolls.cap = Math.max(0, (S.scrolls.cap || 0) - 1);
    S.stats.capTry = (S.stats.capTry || 0) + 1;
    if (rng(W) < capChance(S, o)) contain(S, W, o); else { S.stats.capFail = (S.stats.capFail || 0) + 1; escapeMob(S, W, o, 'fail'); }
  }
  /** 가방 무게 (가방 장비 + 물약 + 두루마리) · 한도 */
  function bagWeight(S) {
    var Wt = C.weight, w = 0, i;
    for (i = 0; i < S.bag.length; i++) w += Wt.item[S.bag[i].slot] || 1;
    for (i = 0; i < C.potKeys.length; i++) w += (S.pots[C.potKeys[i]] || 0) * Wt.pot;
    if (S.scrolls) for (i = 0; i < C.scrollKeys.length; i++) w += (S.scrolls[C.scrollKeys[i]] || 0) * Wt.scroll;
    return Math.round(w * 10) / 10;
  }
  function weightCap(S) { return C.weight.cap0 + C.weight.capLv * S.lv; }
  /** 전투력 (공유 카드·비교용 한 숫자) */
  function power(S) { var s = stats(S), c = C.classes[S.cls]; return Math.round(s.atk * 10 / c.aspd * (c.range > 100 ? 1.1 : 1) + s.hp * 1.5 + s.def * 12); }
  function bestEnh(S) { return Math.max(S.gear.w ? S.gear.w.enh : 0, S.gear.a ? S.gear.a.enh : 0, S.stats.bestEnh | 0); }
  function itemName(S, it) {
    if (it.slot === 'w' || it.slot === 'a') return (it.enh ? '+' + it.enh + ' ' : '') + C.gear.names[S.cls][it.slot][it.tier];
    return C.gear.tierWord[it.tier] + ' ' + (it.slot === 'off' ? C.gear.offName[S.cls] : C.gear.slotName[it.slot]);
  }
  /** 장비 비교 점수 (봇·가방 ▲ 표시) */
  var AFW = { atk: 3, def: 3, hp: 0.4, mp: 0.2, spd: 1, aspd: 300, evade: 300, skDmg: 220, cdr: 260, crit: 260, hpReg: 6, gold: 40 };
  function itemScore(it, cls) {
    if (!it) return 0;
    var v = gearVal(it, cls || 'knight'), a = affOf(it), s = v.atk * 3 + v.def * 3 + v.hp * 0.4 + v.mp * 0.2 + v.spd + v.aspd * 300 + v.evade * 300;
    for (var k in a) s += a[k] * (AFW[k] || 0);
    if (it.u) s += 60 * (it.tier + 1);
    return s;
  }

  // ---------- 쉼터: 장착·팔기·물약·강화 ----------
  function equip(S, bi) {
    var it = S.bag[bi]; if (!it) return false;
    var key = slotKey(S, it), old = S.gear[key]; S.gear[key] = it; S.bag.splice(bi, 1);
    if (old) S.bag.push(old);
    return true;
  }
  /** 장비 벗기 (무기·갑옷은 못 벗음, 가방이 꽉 차면 못 벗음) */
  function unequip(S, key) {
    if (key === 'w' || key === 'a' || !S.gear[key] || S.bag.length >= C.gear.bag) return false;
    S.bag.push(S.gear[key]); S.gear[key] = null; return true;
  }
  function sellPrice(it) { return C.gear.sell[it.grade] * (it.tier + 1) + it.enh * 10; }
  function sell(S, bi) { var it = S.bag[bi]; if (!it) return 0; var g = sellPrice(it); S.gold += g; S.bag.splice(bi, 1); return g; }
  // ---------- v0.3 7단계: 가방 40칸 · 끌어 놓기 · 창고 · 버리기 · 되사기 · 일괄 ----------
  function bagFull(S) { return S.bag.length >= C.gear.bag; }
  /** 가방 안에서 옮기기: 빈 칸(목록 끝 뒤)으로 놓으면 맨 뒤로, 다른 장비 위면 서로 바꿈 */
  function bagMove(S, from, to) {
    var it = S.bag[from]; if (!it || from === to) return false;
    if (to >= S.bag.length) { S.bag.splice(from, 1); S.bag.push(it); return true; }
    S.bag[from] = S.bag[to]; S.bag[to] = it; return true;
  }
  /** 가방 장비를 정해진 칸에 끼기 (반지는 왼·오 고를 수 있음). 칸이 안 맞으면 false */
  function equipTo(S, bi, key) {
    var it = S.bag[bi]; if (!it || !slotKeyOk(key, it.slot)) return false;
    var old = S.gear[key]; S.gear[key] = it;
    if (old) S.bag[bi] = old; else S.bag.splice(bi, 1);
    return true;
  }
  /** 낀 장비를 가방 칸으로 (무기·갑옷은 같은 종류 장비 위에 놓을 때만 = 바꿔 끼기) */
  function unequipTo(S, key, bi) {
    var cur = S.gear[key]; if (!cur) return false;
    var tgt = bi != null ? S.bag[bi] : null;
    if (tgt) { if (!slotKeyOk(key, tgt.slot)) return false; S.gear[key] = tgt; S.bag[bi] = cur; return true; }
    return unequip(S, key);
  }
  /** 반지 두 칸끼리 바꾸기 */
  function swapRings(S) { var a = S.gear.ringL; S.gear.ringL = S.gear.ringR; S.gear.ringR = a; return true; }
  function stashPut(S, bi, si) {
    var it = S.bag[bi]; if (!it) return false;
    var tgt = si != null ? S.stash[si] : null;
    if (tgt) { S.stash[si] = it; S.bag[bi] = tgt; return true; }
    if (S.stash.length >= C.gear.stash) return false;
    S.stash.push(it); S.bag.splice(bi, 1); return true;
  }
  function stashTake(S, si, bi) {
    var it = S.stash[si]; if (!it) return false;
    var tgt = bi != null ? S.bag[bi] : null;
    if (tgt) { S.bag[bi] = it; S.stash[si] = tgt; return true; }
    if (bagFull(S)) return false;
    S.bag.push(it); S.stash.splice(si, 1); return true;
  }
  function stashMove(S, from, to) {
    var it = S.stash[from]; if (!it || from === to) return false;
    if (to >= S.stash.length) { S.stash.splice(from, 1); S.stash.push(it); return true; }
    S.stash[from] = S.stash[to]; S.stash[to] = it; return true;
  }
  /** 땅에 버리기: 발밑에 떨어짐 (다시 주울 수 있음 · 한 번 멀어졌다 와야 줍고 자동 줍기는 안 함). 잠긴 건 안 됨 */
  function dropItem(S, W, bi) {
    var it = S.bag[bi]; if (!it || it.lk) return false;
    S.bag.splice(bi, 1);
    var a = Math.random() * Math.PI * 2;
    W.drops.push({ x: W.p.x + Math.cos(a) * 26, y: W.p.y + Math.sin(a) * 14 + 8, it: it, t: 0, z: 0, vz: 0, land: 1, man: 1 });
    return true;
  }
  /** 팔기 + 되사기 목록 (이번 판만, 최근 C.gear.buyback 개) */
  function sellBB(S, W, bi) {
    var it = S.bag[bi]; if (!it || it.lk) return 0;
    var g = sell(S, bi); W.buyback = W.buyback || []; W.buyback.unshift({ it: it, g: g });
    if (W.buyback.length > C.gear.buyback) W.buyback.length = C.gear.buyback;
    return g;
  }
  function buyBack(S, W, i) {
    var b = W.buyback && W.buyback[i]; if (!b || S.gold < b.g || bagFull(S)) return false;
    S.gold -= b.g; S.bag.push(b.it); W.buyback.splice(i, 1); return true;
  }
  function salvageOf(it) { return C.gear.salvage[it.grade] || 0; }
  /** 일괄: maxGrade 이하 등급, 잠긴 것 빼고 모두 팔기(sell) 또는 분해(salvage → 반짝돌) */
  function bulk(S, W, maxGrade, mode) {
    var r = { n: 0, gold: 0, mats: 0 };
    for (var i = S.bag.length - 1; i >= 0; i--) {
      var it = S.bag[i]; if (it.lk || it.grade > maxGrade) continue;
      if (mode === 'salvage') { var m = salvageOf(it); r.mats += m; S.mats += m; S.bag.splice(i, 1); }
      else r.gold += W ? sellBB(S, W, i) : sell(S, i);
      r.n++;
    }
    return r;
  }
  /** 정렬: 부위 순서 → 등급 높은 것 → 점수 높은 것 (잠긴 것도 같이 정렬) */
  function sortBag(S) {
    var ord = {}; C.gear.keys.forEach(function (k, i) { ord[k] = i; }); ord.ring = ord.ringL;
    S.bag.sort(function (a, b) { return (ord[a.slot] - ord[b.slot]) || (b.grade - a.grade) || (itemScore(b, S.cls) - itemScore(a, S.cls)) || (a.id - b.id); });
    return true;
  }
  function toggleLock(S, list, i) { var it = (list === 'stash' ? S.stash : S.bag)[i]; if (!it) return false; if (it.lk) delete it.lk; else it.lk = 1; return true; }
  /** 정말 더 좋은가: 끼워 본 뒤 능력 점수(전투력 + 옵션 가치)가 오르면 ▲ (반지는 더 약한 쪽과 비교) */
  function upgradeGain(S, it, key) {
    key = key || slotKey(S, it); if (!slotKeyOk(key, it.slot)) return 0;
    var cur = S.gear[key];
    function val() { var st = stats(S); return power(S) + (st.skDmg || 0) * 900 + (st.cdr || 0) * 900 + (st.crit || 0) * 700 + (st.gold || 0) * 60 + (st.hpRegen || 0) * 25 + (st.evade || 0) * 600 + (st.aspd ? -st.aspd * 120 : 0) + (st.spd || 0) * 1.5 + (st.mp || 0) * 0.6 + Object.keys(uniqOf(S)).length * 400; }
    var before = val(); S.gear[key] = it; var after = val(); S.gear[key] = cur;
    return after - before;
  }
  function potPrice(S, kind) { var p = C.shop[kind]; return p.base + p.perLv * S.lv; }
  function buy(S, kind, n) {
    n = n || 1; var it = C.shop[kind]; if (!it || (it.minLv && S.lv < it.minLv)) return false;
    var cost = potPrice(S, kind) * n;
    if (S.gold < cost) return false;
    S.gold -= cost;
    if (it.kind === 'scroll') S.scrolls[kind] = (S.scrolls[kind] || 0) + n; else S.pots[kind] = (S.pots[kind] || 0) + n;
    return true;
  }
  function enhCost(it) {
    var t = it.enh + 1, E = C.enhance;
    if (t > E.max) return null;
    return { to: t, rate: E.rate[t], mats: E.mats[t], gold: E.gold[t] * (it.tier + 1), safe: E.rate[t] >= 100 };
  }
  /** 강화 한 번. r = 0..1 난수. 돌려줌 {ok, from, to} 또는 {err} */
  /** 격리 경보: 레벨로 열린 가장 높은 단계 */
  function alertMax(S) { var n = 1; C.alert.forEach(function (a, i) { if (S.lv >= a.lv) n = i + 1; }); return n; }
  /** 단계 바꾸기: 들판의 무리를 새로 깔음 (대장·격리 중인 것은 그대로) */
  function setAlert(S, W, n) {
    n = clamp(n | 0, 1, alertMax(S)); if (n === S.alert) return false;
    S.alert = n; W.al = C.alert[n - 1];
    if (!W.dg) { W.mobs = W.mobs.filter(function (o) { return o.boss || o.subT > 0 || W.arena && W.arena.id === o.id; }); W.chunks = {}; W.ckT = 0; }
    W.ev.push({ k: 'alert', n: n }); return true;
  }
  /** 인장석 1개로 장비 옵션 다시 굴리기 (등급·줄 수 그대로) */
  function reroll(S, it, rf) {
    if (!it || (S.sigils | 0) < C.sigil.rerollCost) return false;
    S.sigils -= C.sigil.rerollCost;
    var G2 = C.gear, keys = Object.keys(G2.affix), n = it.af.length || G2.lines[it.grade] || 1; it.af = [];
    for (var i = 0; i < n && keys.length; i++) { var k = keys.splice(Math.floor(rf() * keys.length) % keys.length, 1)[0]; it.af.push([k, rollAff(G2.affix[k], it.tier, rf())]); }
    return true;
  }
  function enhance(S, slot, r) {
    var it = S.gear[slot]; if (!it) return { err: 'none' };
    var c = enhCost(it); if (!c) return { err: 'max' };
    if (S.mats < c.mats) return { err: 'mats' };
    if (S.gold < c.gold) return { err: 'gold' };
    S.mats -= c.mats; S.gold -= c.gold; S.stats.enhTries++;
    var from = it.enh;
    if (r * 100 < c.rate) it.enh = c.to;
    else it.enh = Math.max(3, it.enh - 1);      // +3 아래로는 안 내려감 (+4 시도 실패 = +3 그대로)
    if (it.enh > S.stats.bestEnh) S.stats.bestEnh = it.enh;
    return { ok: it.enh > from, from: from, to: it.enh, rate: c.rate };
  }
  /** 지금 레벨에 맞는 지역 (권장 시작 레벨 ≤ 내 레벨인 가장 먼 곳) */
  function bestRegion(S) { var m = 0; for (var i = 0; i < C.regions.length; i++) if (S.lv >= C.regions[i].lv[0]) m = i; return m; }

  // ---------- 경험치·레벨 ----------
  function addExp(S, W, n) {
    if (S.lv >= C.maxLv) { S.exp = 0; return; }
    S.exp += n;
    while (S.lv < C.maxLv && S.exp >= C.expNeed(S.lv)) {
      S.exp -= C.expNeed(S.lv); S.lv++;
      if (W) {
        var st = stats(S); W.p.hp = st.hp; W.p.mp = st.mp;
        W.ev.push({ k: 'lvup', lv: S.lv, x: W.p.x, y: W.p.y });
        C.skillSets[S.cls].forEach(function (id, i) { if (C.unlockLv[i] === S.lv) { var had = S.equip.indexOf(null) >= 0; autoEquip(S); W.ev.push({ k: 'skillNew', id: id, auto: had }); } });
        C.regions.forEach(function (rg, i) { if (rg.lv[0] === S.lv && i > 0) W.ev.push({ k: 'unlock', region: i }); });
      }
    }
    if (S.lv >= C.maxLv) S.exp = 0;
  }

  /** 방치 보상 (꺼 둔 시간 sec, 최대 2시간). 적용하고 내용 돌려줌 (없으면 null) */
  function offline(S, sec) {
    var O = C.offline;
    if (!(sec >= O.minSec)) return null;
    var s = Math.min(sec, O.maxSec), rg = C.regions[bestRegion(S)], ex = 0, gd = 0;
    rg.mobs.forEach(function (id) { ex += MD(id).exp; gd += MD(id).gold; });
    ex /= rg.mobs.length; gd /= rg.mobs.length;
    var kills = O.killsPerMin * s / 60, from = S.lv;
    var res = { sec: Math.round(s), capped: sec > O.maxSec, exp: Math.round(ex * kills), gold: Math.round(gd * kills), from: from, to: from, region: rg.name };
    addExp(S, null, res.exp); S.gold += res.gold; res.to = S.lv;
    return res;
  }

  // ---------- 안개 (지나간 곳만 밝혀짐). S.fog = base64 비트 ----------
  function fogDims() { var f = WC.fogCell; return { w: Math.ceil(WC.cols / f), h: Math.ceil(WC.rows / f) }; }
  function fogLoad(s) {
    var d = fogDims(), n = d.w * d.h, a = new Uint8Array(n);
    try {
      if (s) {
        var bin = typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary');
        for (var i = 0; i < n; i++) a[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
      }
    } catch (e) { /* 빈 안개 */ }
    return a;
  }
  function fogSave(a) {
    var bytes = new Array(Math.ceil(a.length / 8)).fill(0);
    for (var i = 0; i < a.length; i++) if (a[i]) bytes[i >> 3] |= 1 << (i & 7);
    var bin = String.fromCharCode.apply(null, bytes);
    return typeof btoa === 'function' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
  }
  function revealAt(W, x, y, tiles) { reveal(W, x, y, tiles); }
  function reveal(W, x, y, tiles) {
    var f = WC.fogCell, d = fogDims(), r = (tiles || WC.reveal) / f, cx = x / TS / f, cy = y / TS / f, n = 0;
    for (var yy = Math.floor(cy - r); yy <= Math.ceil(cy + r); yy++) for (var xx = Math.floor(cx - r); xx <= Math.ceil(cx + r); xx++) {
      if (xx < 0 || yy < 0 || xx >= d.w || yy >= d.h) continue;
      var dx = xx + 0.5 - cx, dy = yy + 0.5 - cy;
      if (dx * dx + dy * dy <= r * r && !W.fog[yy * d.w + xx]) { W.fog[yy * d.w + xx] = 1; n++; }
    }
    if (n) W.fogDirty = true;
  }

  // ---------- 월드 시작 ----------
  function newWorld(S, seed) {
    var Wd = worldData(), st = stats(S), tc = campPx(Wd.camps[0]);
    var px = tc.x, py = tc.y + 40;
    if (S.pos && !blockedAt(S.pos.x, S.pos.y)) { px = S.pos.x; py = S.pos.y; }
    var W = {
      wd: Wd, t: 0, rs: (seed | 0) || 12345, ev: [], nid: 1,
      p: { x: px, y: py, vx: 0, vy: 0, hp: st.hp, mp: st.mp, atkT: 0, cd: [0, 0, 0, 0], potT: 0, inv: 1, dead: 0, dash: null,
        wall: 0, roar: 0, spring: 0, crit3: 0, ultCd: 0, dgCd: 0, ult: null, face: 1, moving: false, swing: 0, atkA: 0, atkDur: 0.3, castT: 0, hurtT: 0, tgt: 0, lavaT: 0 },
      mobs: [], shots: [], eshots: [], zones: [], spirits: [], drops: [], orbs: [], pkA: {}, pkN: 1,
      chunks: {}, ckT: 0, reg: -2, bossT: C.regions.map(function () { return C.boss.first; }), boss: { state: 'wait', id: 0, region: -1, t: 0 },
      arena: null, fog: fogLoad(S.fog), fogDirty: true, fogT: 0
    };
    if (S.hook === 1) S.hook = 0;   // 무리가 나온 뒤 새로고침 → 다시 나옴 (첫 정예 보상을 잃지 않게)
    reveal(W, px, py);
    return W;
  }
  function spawnMob(W, type, x, y, scale) {
    var d = MD(type), hpM = 1, atkM = 1, spdM = 1, lvl = d.lv;
    if (scale) { hpM = scale.hp; atkM = scale.atk; spdM = scale.spd; lvl = scale.lv || d.lv; }
    var mob = { id: W.nid++, type: type, x: x, y: y, hx: x, hy: y, hp: Math.round(d.hp * hpM), max: Math.round(d.hp * hpM), atk: d.atk * atkM, def: d.def, spd: d.spd * spdM,
      st: 'idle', t: rng(W) * 2, wx: x, wy: y, aggro: false, stun: 0, slow: 0, slowT: 0, flash: 0, lv: lvl, boss: !!d.boss,
      slamT: d.slam ? d.slam.every * 0.6 : 0, altT: d.alt ? d.alt.every * 0.7 : 0, face: 1, born: W.t, ck: -1, region: regionAt(x, y) };
    W.mobs.push(mob);
    return mob;
  }
  /** 청크 ci 에 몬스터 한 마리 (그 칸 지역의 몬스터). 화면 안(버기 둘레 260) 에는 안 나타남 */
  function spawnInChunk(W, ci, n) {
    // 무리(n마리)로 한 곳에 모여 나타남. 무리 하나는 가끔 정예(테두리 빛, 강함, 전리품 분수)를 데리고 옴
    var cells = CHW[ci]; if (!cells.length) return 0;
    n = n || 1;
    for (var tries = 0; tries < 8; tries++) {
      var ti = cells[Math.floor(rng(W) * cells.length)], tx = ti % WD.cols, ty = (ti - tx) / WD.cols;
      var x = (tx + 0.5) * TS, y = (ty + 0.5) * TS;
      if (dist(x, y, W.p.x, W.p.y) < 260) continue;
      var rg = C.regions[WD.R[ti]]; if (!rg) continue;
      var pk = W.pkN++, made = 0, F = C.feel, el = n >= 3 && rng(W) < F.eliteAt * (W.al ? W.al.elite : 1) ? Math.floor(rng(W) * n) : -1;
      var main = rg.mobs[pickW(rng(W), [0.42, 0.33, 0.25])];
      for (var k = 0; k < n; k++) {
        var mx = x, my = y;
        for (var t2 = 0; t2 < 5 && k; t2++) { var ax = x + (rng(W) - 0.5) * 110, ay = y + (rng(W) - 0.5) * 90; if (!blockedAt(ax, ay) && WD.R[tileI(ax, ay)] === WD.R[ti] && !SAFE[tileI(ax, ay)]) { mx = ax; my = ay; break; } }
        var type = rng(W) < 0.7 ? main : rg.mobs[pickW(rng(W), [0.42, 0.33, 0.25])];
        var m = k === el ? makeElite(W, type, mx, my, null, WD.R[ti]) : spawnMob(W, type, mx, my, null);
        m.ck = ci; m.pk = pk; applyAlert(W, m); made++;
      }
      return made;
    }
    return 0;
  }
  /** 정예 하나 (특성 tr: 없으면 무작위 1개, 동굴부터는 가끔 2개) */
  function makeElite(W, type, x, y, tr, region) {
    var F = C.feel, E = F.elite, TR = F.traits, keys = Object.keys(TR), m = spawnMob(W, type, x, y, { hp: E.hp, atk: E.atk, spd: E.spd });
    if (!tr) {
      tr = [keys[Math.floor(rng(W) * keys.length) % keys.length]];
      if ((region | 0) >= F.trait2At && rng(W) < F.trait2P) { var k2 = keys.filter(function (k) { return k !== tr[0]; }); tr.push(k2[Math.floor(rng(W) * k2.length) % k2.length]); }
    }
    m.elite = true; m.tr = tr.slice();
    if (tr.indexOf('fast') >= 0) { m.spd *= TR.fast.spd; m.cdM = TR.fast.cd; }
    if (tr.indexOf('shield') >= 0) m.shT = TR.shield.every * (0.3 + rng(W) * 0.5);
    if (tr.indexOf('fire') >= 0) m.fT = 0;
    m.ename = tr.map(function (k) { return TR[k].name; }).join(' ') + ' ' + MD(type).name;
    return m;
  }
  // ---------- v0.5 첫 90초 훅: 매복 무리 (정예 1 + 졸개 H.n) 가 버기를 둥글게 에워싸고 한꺼번에 몰려옴 → 한 방(T)으로 쓸어버리는 순간 ----------
  function hookCheck(S, W) {
    var H = C.hook, p = W.p; if (!H || p.dead > 0 || W.t < H.at || S.lv > H.maxLv) return;
    var ti = tileI(p.x, p.y); if (ti < 0 || WD.R[ti] !== 0 || SAFE[ti]) return;
    if (W.t < H.late && nearestCamp(p.x, p.y).d < H.campD) return;   // 쉼터 바로 앞은 피함 (늦어지면 그냥)
    S.hook = 1; W.hookQ = { t: H.warn }; p.ultCd = 0;   // 땅이 갈라지는 예고 (H.warn 초) → 둘레에서 한꺼번에 솟아오름. 한 방(T)이 차오름
    W.ev.push({ k: 'hookWarn', x: p.x, y: p.y, t: H.warn });
  }
  function spawnHook(S, W) {
    var H = C.hook, p = W.p, pk = W.pkN++, pts = [], ids = [], a0 = rng(W) * Math.PI * 2, fd = MD(H.fodder);
    function spot(a, r0) { var rs = [r0, r0 - 30, r0 + 30, r0 - 55, r0 + 50, r0 - 75]; for (var j = 0; j < rs.length; j++) { var x = p.x + Math.cos(a) * rs[j], y = p.y + Math.sin(a) * rs[j]; var ti = tileI(x, y); if (ti >= 0 && !blockedAt(x, y, true) && WD.R[ti] === 0) return { x: x, y: y }; } return null; }
    for (var k = 0; k < H.n + 16 && ids.length < H.n; k++) {   // 막힌 자리(물·나무)는 건너뛰고 사이 각도로 (최대 H.n)
      var a = a0 + (k < H.n ? k / H.n : (k - H.n + 0.5) / 16) * Math.PI * 2 + (rng(W) - 0.5) * 0.2, q = spot(a, H.r);
      if (!q) continue;
      var m = spawnMob(W, H.fodder, q.x, q.y, { hp: H.hp, atk: H.atk, spd: H.spd / fd.spd });
      m.ck = -1; m.pk = pk; m.aggro = true; m.st = 'chase'; m.hook = 1; m.region = 0; m.calm = 0; ids.push(m.id); pts.push([q.x, q.y]);
    }
    var qe = null; for (var e2 = 0; e2 < 8 && !qe; e2++) qe = spot(a0 + Math.PI / H.n + e2 * 0.8, H.er);
    if (!qe) qe = { x: p.x + 1, y: p.y + 1 };
    var el = makeElite(W, H.elite, qe.x, qe.y, H.trait || [], 0);
    el.ck = -1; el.pk = pk; el.aggro = true; el.st = 'chase'; el.hook = 2; el.region = 0; el.ename = H.name + ' ' + MD(H.elite).name;
    S.hook = 1; p.ultCd = 0;
    W.hookPk = pk; W.hookT = W.t;
    W.ev.push({ k: 'hook', x: p.x, y: p.y, pts: pts, ex: qe.x, ey: qe.y, n: ids.length, eid: el.id });
  }
  function hasTr(o, k) { return !!(o.tr && o.tr.indexOf(k) >= 0); }
  function packSize(W) { var P = C.feel.pack, k = W.al ? W.al.pack : 1; return Math.round((P[0] + Math.floor(rng(W) * (P[1] - P[0] + 1))) * Math.sqrt(k)); }
  function chunkOf(x, y) { var cs = WC.chunk * TS; return { cx: Math.floor(x / cs), cy: Math.floor(y / cs) }; }
  /** 버기 둘레 청크만 살린다: 들어온 청크는 몬스터를 채우고, 나간 청크의 몬스터는 치운다 */
  function updateChunks(W, dt) {
    var c = chunkOf(W.p.x, W.p.y), A = WC.active, live = {}, k, ci;
    for (var oy = -A; oy <= A; oy++) for (var ox = -A; ox <= A; ox++) {
      var cx = c.cx + ox, cy = c.cy + oy; if (cx < 0 || cy < 0 || cx >= WD.ccols || cy >= WD.crows) continue;
      ci = cy * WD.ccols + cx; live[ci] = 1;
      var ch = W.chunks[ci];
      if (!ch) {
        ch = W.chunks[ci] = { want: Math.round(WC.perChunk * CHW[ci].length / (WC.chunk * WC.chunk) * (W.al ? W.al.pack : 1)), n: 0, q: [] };
        for (var g = 0; g < 6 && ch.n < ch.want; g++) ch.n += spawnInChunk(W, ci, Math.min(ch.want - ch.n, packSize(W)));
      }
      // 다시 나타나기: 다 된 자리가 생기면 비어 있는 만큼 무리로 한꺼번에
      var ready = 0;
      for (var j = ch.q.length - 1; j >= 0; j--) { ch.q[j] -= dt; if (ch.q[j] <= 0) ready++; }
      if (ready && (ready >= 3 || ready === ch.q.length)) {
        ch.q = ch.q.filter(function (v) { return v > 0; });
        var made = spawnInChunk(W, ci, ready); ch.n += made;
        for (var rq = made; rq < ready; rq++) ch.q.push(1);   // 자리를 못 찾으면 1초 뒤 다시
      }
    }
    for (k in W.chunks) if (!live[k]) delete W.chunks[k];
    W.mobs = W.mobs.filter(function (o) { return o.boss || o.ck < 0 ? dist(o.x, o.y, W.p.x, W.p.y) < 1400 || o.boss && o.id === W.boss.id : live[o.ck]; });
  }

  function nearestMob(W, x, y, maxD, skip) {
    var best = null, bd = maxD;
    for (var i = 0; i < W.mobs.length; i++) {
      var o = W.mobs[i]; if (o.hp <= 0 || (o.subT > 0 && W.capOn) || (skip && skip.indexOf(o) >= 0)) continue;   // 무력화된 것은 봉인 장치가 있을 때 알아서 때리지 않음 (없으면 그냥 쓰러뜨림)
      var d = dist(x, y, o.x, o.y) - MD(o.type).r;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  function mobsIn(W, x, y, r) { return W.mobs.filter(function (o) { return o.hp > 0 && dist(x, y, o.x, o.y) <= r + MD(o.type).r; }); }

  // ---------- 피해 ----------
  function hitMob(S, W, o, raw, opt) {
    if (o.hp <= 0) return 0;
    opt = opt || {};
    var crit = opt.crit || rng(W) < C.crit + (W.p.critX || 0);
    var v = raw * (1 - o.def / (o.def + C.defK)) * (0.9 + rng(W) * 0.2) * (crit ? C.critMult : 1);
    if (o.shield > 0) v *= 1 - C.feel.traits.shield.cut;
    if (o.subT > 0 && W.capOn) v *= C.capture.subDmg;   // 무력화 중: 스치는 광역에 바로 쓰러지지 않게 (계속 때리면 결국 쓰러짐 = 전리품)
    v = Math.max(1, Math.round(v));
    o.hp -= v; o.flash = 0.12; o.aggro = true; if (!o.boss) o.stag = Math.max(o.stag || 0, crit || opt.big ? 0.22 : 0.12);   // v0.4 맞으면 잠깐 움찔 (걷기 멈춤)
    if (o.st === 'idle') { o.st = 'chase'; o.t = 0; }
    if (o.pk) W.pkA[o.pk] = W.t;   // 한 마리를 때리면 그 무리가 우르르 몰려옴
    // 넉백 (보스 제외, 정예는 조금): 버기 반대쪽으로 밀림
    if (!o.boss) {
      var F = C.feel, kb = opt.kb || (crit ? F.kbCrit : F.kb), kx = o.x - (opt.fx != null ? opt.fx : W.p.x), ky = o.y - (opt.fy != null ? opt.fy : W.p.y), kl = Math.sqrt(kx * kx + ky * ky) || 1;
      if (o.elite) kb *= 0.4;
      o.kx = (o.kx || 0) + kx / kl * kb * 12; o.ky = (o.ky || 0) + ky / kl * kb * 12;
    }
    W.ev.push({ k: 'hit', id: o.id, x: o.x, y: o.y - MD(o.type).r, v: v, crit: crit, boss: o.boss, big: !!opt.big, aoe: opt.aoe ? 1 : 0 });
    if (opt.stun) o.stun = Math.max(o.stun, o.boss ? opt.stun * 0.4 : opt.stun);
    if (opt.slow) { o.slow = opt.slow; o.slowT = opt.slowDur; }
    if (!(o.subT > 0) && o.hp <= o.max * C.capture.at && canCap(W, o)) subdue(S, W, o);   // 정예·대장: 체력이 바닥나면 무력화 (격리 기회)
    else if (o.hp <= 0) killMob(S, W, o);
    return v;
  }
  function chainStep(S, W, dt) {
    var q = W.chainQ, now = [];
    for (var i = q.length - 1; i >= 0; i--) { q[i].t -= dt; if (q[i].t <= 0) { now.push(q[i]); q.splice(i, 1); } }
    now.forEach(function (b) {
      var hit = mobsIn(W, b.x, b.y, b.r); W.chD = b.d;
      W.ev.push({ k: 'chainBoom', x: b.x, y: b.y, r: b.r, d: b.d, n: hit.length });
      hit.forEach(function (m) { if (m.hp > 0) hitMob(S, W, m, b.dmg, { kb: C.feel.kbSkill, chain: 1 }); });
      W.chD = 0;
    });
  }
  /** 경보 단계 적용 (필드·던전 무리) */
  function applyAlert(W, m) { var A = W.al; if (!A || A.hp === 1 && A.atk === 1) { m.al = A; return; } m.hp = m.max = Math.round(m.max * A.hp); m.atk *= A.atk; m.al = A; }
  function killMob(S, W, o) {
    var d = MD(o.type), arena = W.arena && W.arena.id === o.id;
    o.hp = 0;
    var diff = S.lv - d.lv - 2, f = diff > 0 ? Math.max(0.3, 1 - C.mobLvScale * diff) : 1;
    if (arena) f = 0;   // 오늘의 보스는 경험치 대신 정해진 하루 보상
    var AR = o.al ? o.al.rew : 1, EL = o.elite ? C.feel.elite : null, ex = Math.round(d.exp * f * (EL ? EL.exp : 1) * C.expMul * (o.child ? 0.3 : 1) * AR), gd = arena ? 0 : Math.round(d.gold * (0.8 + rng(W) * 0.4) * (EL ? EL.gold : 1) * (1 + (W.p.goldX || 0)) * (o.child ? 0.3 : 1) * AR);
    var mats = 0, gear = null, tier = clamp(o.region >= 0 && o.region < C.regions.length ? o.region : 0, 0, C.regions.length - 1);
    if (!arena && !o.child && !o.cont) {   // 갈라진 작은 것 · 격리한 것은 전리품 없음 (대신 기록 + 연구 보상): 경험치·골드 30%, 전리품 없음
      var matP = 0.05 + 0.01 * tier;
      if (d.boss) mats = d.mats; else if (o.elite) mats = 1 + (rng(W) < 0.5 ? 1 : 0); else if (S.stats.kills === 0 || S.stats.dry >= C.matPity || rng(W) < matP) mats = 1;   // 첫 처치는 꼭 재료 1, 8마리 연속 없으면 다음은 꼭
      S.stats.dry = mats ? 0 : S.stats.dry + 1;
      var gr = -1;
      if (d.boss) gr = pickW(rng(W), C.gear.bossGrade);
      else if (rng(W) < C.gear.dropRate * (1 + (AR - 1) * 0.6)) gr = pickW(rng(W), C.gear.dropGrade);
      if (gr >= 0) {
        var DS = C.gear.dropSlot, sk = Object.keys(DS), sl = sk[pickW(rng(W), sk.map(function (k) { return DS[k]; }))];
        if (d.boss && rng(W) < 0.5) sl = rng(W) < 0.5 ? 'w' : 'a';
        gear = newItem(S, sl, tier, gr, function () { return rng(W); });
        if (S.hideCommon && gr === 0 && !d.boss) { gd += sellPrice(gear); gear = null; }   // 줍기 거르기: 흔한 것은 바로 골드로
        else dropAt(W, o, gear, d.boss ? 1 : 0);   // 땅에 떨어짐 (빛기둥) → 줍기
      }
      if (o.hook === 2) {   // v0.5 첫 정예: 영웅(노랑) 이상 확정 — 소리·빛기둥 신호를 처음 보는 순간
        var HS2 = Object.keys(C.gear.dropSlot), hsl = rng(W) < 0.5 ? 'w' : HS2[pickW(rng(W), HS2.map(function (k) { return C.gear.dropSlot[k]; }))];
        dropAt(W, o, newItem(S, hsl, tier, pickW(rng(W), C.hook.grade), function () { return rng(W); }), 1); S.hook = 2;
      }
      // 정예·대장: 전리품 분수 (몇 개가 튀어 올라 흩어짐)
      var extra = o.elite ? C.feel.eliteDrops : d.boss ? 2 : 0;
      for (var xi = 0; xi < extra; xi++) {
        var DS2 = C.gear.dropSlot, sk2 = Object.keys(DS2), sl2 = sk2[pickW(rng(W), sk2.map(function (k) { return DS2[k]; }))];
        dropAt(W, o, newItem(S, sl2, tier, pickW(rng(W), C.feel.eliteGrade), function () { return rng(W); }), 1);
      }
      // 체력·마나 구슬: 공격적으로 싸울수록 버틸 수 있게
      var OB = C.feel.orb, no = o.elite || d.boss ? 2 : 1;
      for (var oi = 0; oi < no; oi++) {
        if (rng(W) < OB.hp * (o.elite ? 5 : 1)) W.orbs.push({ x: o.x + (rng(W) - 0.5) * 20, y: o.y + (rng(W) - 0.5) * 14, k: 'hp', t: 0 });
        if (rng(W) < (S.cls === 'mage' ? OB.mpMage : OB.mp) * (o.elite ? 5 : 1)) W.orbs.push({ x: o.x + (rng(W) - 0.5) * 20, y: o.y + (rng(W) - 0.5) * 14, k: 'mp', t: 0 });
      }
      if (W.orbs.length > 30) W.orbs.splice(0, W.orbs.length - 30);
    }
    if (hasTr(o, 'split') && !o.child && !o.cont) {   // 갈라지는 정예: 작은 셋으로
      var TS2 = C.feel.traits.split;
      for (var si = 0; si < TS2.n; si++) {
        var sa = si / TS2.n * Math.PI * 2, sx = o.x + Math.cos(sa) * 26, sy = o.y + Math.sin(sa) * 18;
        if (blockedAt(sx, sy)) { sx = o.x; sy = o.y; }
        var c2 = spawnMob(W, o.type, sx, sy, { hp: TS2.hp, atk: TS2.atk, spd: 1.15 });
        c2.child = true; c2.aggro = true; c2.st = 'chase'; c2.ck = o.ck; c2.pk = o.pk; c2.region = o.region; c2.kx = Math.cos(sa) * 140; c2.ky = Math.sin(sa) * 90; c2.sm = 0.72;
      }
      W.ev.push({ k: 'split', x: o.x, y: o.y, type: o.type });
    }
    if (!arena && !o.child && !o.cont) {   // 인장석 (작은 재화)
      var SG = C.sigil, sp0 = d.boss ? SG.boss : o.elite ? SG.elite : SG.mob * AR;
      if (rng(W) < sp0) { S.sigils = (S.sigils || 0) + 1; W.ev.push({ k: 'sigil', x: o.x, y: o.y, n: S.sigils }); }
    }
    if (S.cls === 'mage' && !arena && !o.cont && W.p.atkNow) {   // 먹불 번짐 (연쇄 폭발)
      var CB = C.chainBoom, dep = W.chD || 0, maxD = CB.depth + (W.p.chainN || 0);
      if (dep < maxD) { W.chainQ = W.chainQ || []; if (W.chainQ.length < CB.maxQ) W.chainQ.push({ x: o.x, y: o.y, t: CB.delay, dmg: o.max * CB.hpPct * (o.boss ? 0.2 : 1) + W.p.atkNow * CB.atkMul, d: dep + 1, r: CB.r * (1 + (W.p.boomR || 0)) * (o.elite || o.boss ? 1.4 : 1) }); }
    }
    S.gold += gd; S.mats += mats; if (!o.child) S.stats.kills++; if (!o.boss && !arena) S.lastKill = o.type;
    W.ev.push({ k: 'kill', x: o.x, y: o.y, type: o.type, exp: ex, gold: gd, mats: mats, gear: gear, boss: o.boss, elite: !!o.elite, cont: !!o.cont, kx: o.kx || 0, ky: o.ky || 0, hook: o.hook || 0 });
    if (arena) arenaEnd(S, W, true);
    else if (o.dgBoss) { S.stats.bossKills++; W.ev.push({ k: 'bossDown', type: o.type, dg: true }); }
    else if (o.boss) { S.stats.bossKills++; if (!o.cont && rng(W) < 0.4) giveDoc(S, W, W.boss.region); W.boss.state = 'wait'; W.bossT[W.boss.region] = C.boss.every; W.ev.push({ k: 'bossDown', type: o.type });
      var nx = W.boss.region + 1;   // 그 지역 대장을 처음 잡으면 다음 지역 입구가 지도에서 밝게 열림 (문은 없음, 연출만)
      if (nx < C.regions.length && !(S.stats.opened & (1 << nx))) { S.stats.opened |= 1 << nx; var en = entrance(nx); if (en) revealAt(W, en.x, en.y, 7); W.ev.push({ k: 'open', r: nx, x: en && en.x, y: en && en.y }); } }
    else if (o.ck >= 0 && W.chunks[o.ck]) { W.chunks[o.ck].n--; W.chunks[o.ck].q.push(2.5 + rng(W) * 2.5); }
    addExp(S, W, ex);
  }
  function hurtMe(S, W, raw, pierce) {   // pierce: 방어를 무시하는 몫 (대장 공격만, 기사만 너무 쉬워지지 않게)
    var p = W.p; if (p.dead > 0 || p.inv > 0) return;
    var st = stats(S);
    if (rng(W) < st.evade) { W.ev.push({ k: 'miss', x: p.x, y: p.y - 30 }); return; }
    var pc = pierce || 0, v = raw * (pc + (1 - pc) * (1 - st.def / (st.def + C.defK))) * (0.9 + rng(W) * 0.2);
    if (p.wall > 0) v *= 1 - C.skills.wall.cut;
    v = Math.max(1, Math.round(v));
    p.hp -= v; p.hurtT = C.heroAnim[S.cls].hurt;
    if (p.cap) { p.cap = null; W.ev.push({ k: 'capStop', why: 'hit' }); }
    W.ev.push({ k: 'hurt', x: p.x, y: p.y - 30, v: v, big: v > st.hp * 0.15 });
    if (p.hp <= 0) die(S, W);
  }
  function die(S, W) {
    var p = W.p; p.hp = 0; S.stats.deaths++; p.dead = C.respawn; W.ev.push({ k: 'dead' });
    if (W.arena) arenaEnd(S, W, false, 'dead');
    if (W.dg) dgEnd(S, W, false, 'dead');
  }

  // ---------- 공격·스킬 ----------
  function shoot(W, x, y, tgt, dmg, o) {
    o = o || {};
    W.shots.push({ x: x, y: y, tid: tgt ? tgt.id : 0, tx: tgt ? tgt.x : x, ty: tgt ? tgt.y : y, spd: o.spd || 380, dmg: dmg, splash: o.splash || 0, color: o.color || '#fff', kind: o.kind || 'arrow', crit: !!o.crit, life: 1.6, boom: o.boom || 0, burn: o.burn || 0 });
  }
  function basicAttack(S, W, st, t) {
    var p = W.p, cl = C.classes[S.cls], atk = st.atk * (p.roar > 0 ? p.roarBuff || C.skills.roar.buff : 1);
    var crit = false; if (p.crit3 > 0) { crit = true; p.crit3--; }
    p.face = t.x >= p.x ? 1 : -1; p.swing = 0.22; p.atkA = p.atkDur = C.heroAnim[S.cls].atk;   // atkA: 공격 모션 남은 시간 (그림만)
    if (!cl.proj) {
      W.ev.push({ k: 'swing', x: p.x, y: p.y, tx: t.x, ty: t.y });
      hitMob(S, W, t, atk, { crit: crit });
      mobsIn(W, t.x, t.y, C.knightCleave.r).forEach(function (o) { if (o !== t && !(o.subT > 0 && W.capOn)) hitMob(S, W, o, atk * C.knightCleave.m); });   // 기사: 옆 몬스터도 함께 베기 (v0.6: 봉인 가능한 무력화 몹은 기본 공격 곁베기에서 뺌 — 격리로)
    } else {
      W.ev.push({ k: 'shoot', x: p.x, y: p.y });
      shoot(W, p.x + p.face * 12, p.y - 22, t, atk, { spd: cl.proj.speed, splash: cl.proj.splash, color: cl.proj.color, kind: S.cls === 'mage' ? 'bolt' : 'arrow', crit: crit }); W.shots[W.shots.length - 1].auto = 1;   // v0.6 기본 공격 탄 표시
    }
  }
  // 스킬 피해 도우미: 변형 효과(기절·느리게·끌어당김·흡혈·불 장판)를 한곳에서
  function burnAt(W, x, y, r, dmg) { W.zones.push({ k: 'burn', x: x, y: y, r: r, t: 9, n: 6, every: 0.5, tick: 0.5, dmg: dmg }); if (W.zones.length > 40) W.zones.shift(); }
  function hitList(S, W, list, dmg, opt, sk, cx, cy) {
    var f = sk.f || {}, o2 = {}, k, heal = 0;
    for (k in opt) o2[k] = opt[k];
    o2.aoe = 1;   // (v0.6.1) 스킬 범위 피해 표시 (맞은 수만큼 꼬리음)
    if (f.stun) { o2.stun = Math.max(o2.stun || 0, f.stun); o2.slow = 0; }
    else if (f.slow) { o2.slow = f.slow; o2.slowDur = 3; }
    if (cx != null) { o2.fx = cx; o2.fy = cy; }
    list.forEach(function (o) {
      if (f.pull && cx != null && !o.boss) { o2.kb = 0.01; o.kx = (cx - o.x) * 8; o.ky = (cy - o.y) * 8; }
      heal += hitMob(S, W, o, dmg, o2) || 0;
    });
    if (f.leech && heal) W.p.hp = Math.min(stats(S).hp, W.p.hp + heal * f.leech);
    return list.length;
  }
  function hitArea(S, W, x, y, r, dmg, opt, sk) {
    var n = hitList(S, W, mobsIn(W, x, y, r), dmg, opt || {}, sk, x, y);
    if (sk.f && sk.f.burn) burnAt(W, x, y, r * 0.8, dmg * 0.22);
    return n;
  }
  /** 일직선 (꿰뚫기): 각도 a, 길이 len, 폭 w */
  function lineHit(S, W, x, y, a, len, w, dmg, opt, sk, color) {
    var ux = Math.cos(a), uy = Math.sin(a), list = W.mobs.filter(function (o) {
      if (o.hp <= 0) return false; var dx = o.x - x, dy = o.y - 8 - y, t = dx * ux + dy * uy; if (t < 0 || t > len) return false;
      return Math.abs(dx * uy - dy * ux) < w + MD(o.type).r;
    });
    hitList(S, W, list, dmg, opt, sk, null, null);
    W.ev.push({ k: 'line', x: x, y: y, a: a, len: len, w: w, color: color });
    if (sk.f && sk.f.endBoom) { var ex = x + ux * len, ey = y + 8 + uy * len; hitArea(S, W, ex, ey, 70, dmg * 1.1, {}, { f: {} }); W.ev.push({ k: 'boom', x: ex, y: ey, r: 70, color: color }); }
  }
  function cast(S, W, si, st, free) {
    var sl = slots(S)[si]; if (!sl) return false;
    var p = W.p, sk = skillOf(sl.id, sl.v, sl.u), f = sk.f, mult = skillMult(sl) * (1 + (st.skDmg || 0)), atk = st.atk * (p.roar > 0 ? p.roarBuff || C.skills.roar.buff : 1);
    if (st.boomR && sk.r) sk.r *= 1 + st.boomR;   // 세팅 옵션: 광역 범위
    if (st.chainN && sk.n && (sl.id === 'chain' || sl.id === 'triple')) sk.n += st.chainN;
    if (!free && (p.cd[si] > 0 || p.mp < sk.mp || p.dead > 0)) return false;
    // PC: 마우스 커서 쪽 몬스터를 겨냥 (커서 둘레 90 안 → 없으면 버기 둘레 280 안 가장 가까운 것)
    var aim = W.aim, tgt = null;
    if (aim) { tgt = nearestMob(W, aim.x, aim.y, 90); if (tgt && dist(tgt.x, tgt.y, p.x, p.y) > 420) tgt = null; }
    if (!tgt) tgt = nearestMob(W, p.x, p.y, 280);
    var needT = ['dash', 'fireball', 'meteor', 'chain', 'triple', 'rain', 'icespear', 'orb', 'vine', 'pierce'].indexOf(sl.id) >= 0;
    if (needT && !tgt) { if (!free) W.ev.push({ k: 'noTarget', si: si }); return false; }
    if (!free) { p.mp -= sk.mp; p.cd[si] = sk.cd * (1 - (st.cdr || 0)); if (f.twice) p.echo = { si: si, t: 0.45 }; }
    p.castT = C.heroAnim[S.cls].cast;
    if (tgt) p.face = tgt.x >= p.x ? 1 : -1;
    W.ev.push({ k: 'cast', id: sl.id, x: p.x, y: p.y, r: sk.r || 0 });
    var i, D = atk * sk.mult * mult, ang = aim && !(aim.x === p.x && aim.y === p.y) && !nearestMob(W, aim.x, aim.y, 90) ? Math.atan2(aim.y - 8 - (p.y - 20), aim.x - p.x) : tgt ? Math.atan2(tgt.y - 8 - (p.y - 20), tgt.x - p.x) : (p.face > 0 ? 0 : Math.PI);
    if (aim && Math.abs(aim.x - p.x) > 4) p.face = aim.x >= p.x ? 1 : -1;
    switch (sl.id) {
      case 'dash': {
        var dx = tgt.x - p.x, dy = tgt.y - p.y, dd = Math.sqrt(dx * dx + dy * dy) || 1, go = Math.min(sk.dist, Math.max(0, dd - 20));
        p.dash = { dx: dx / dd * go, dy: dy / dd * go, t: 0.16, t0: 0.16, then: function () {
          hitArea(S, W, p.x, p.y, sk.r, D, {}, sk);
          W.ev.push({ k: 'boom', x: p.x, y: p.y, r: sk.r, color: '#F6E7C8' });
        } };
        p.inv = Math.max(p.inv, 0.2);
        W.mobs.forEach(function (o) { if (o.hp > 0 && dist(o.x, o.y, p.x, p.y) < sk.taunt) { o.aggro = true; if (o.st === 'idle') o.st = 'chase'; } });
        break;
      }
      case 'whirl': hitArea(S, W, p.x, p.y, sk.r, D, { kb: C.feel.kbSkill }, sk); W.ev.push({ k: 'boom', x: p.x, y: p.y, r: sk.r, color: '#F6E7C8' }); break;
      case 'wall': p.wall = sk.dur; if (f.healPct) p.hp = Math.min(st.hp, p.hp + st.hp * f.healPct); break;
      case 'quake': hitArea(S, W, p.x, p.y, sk.r, D, { stun: sk.stun }, sk); W.ev.push({ k: 'boom', x: p.x, y: p.y, r: sk.r, color: '#E9B949' }); break;
      case 'roar': p.hp = Math.min(st.hp, p.hp + st.hp * sk.heal * mult); p.roar = sk.dur; p.roarBuff = sk.buff; break;
      case 'bash': {
        var fx0 = Math.cos(ang), fy0 = Math.sin(ang);
        var front = mobsIn(W, p.x, p.y, sk.r).filter(function (o) { var dx2 = o.x - p.x, dy2 = o.y - p.y, l = Math.sqrt(dx2 * dx2 + dy2 * dy2) || 1; return (dx2 * fx0 + dy2 * fy0) / l > 0.3 || l < 30; });
        hitList(S, W, front, D, { stun: sk.stun, kb: 30 }, sk, null, null);
        W.ev.push({ k: 'bash', x: p.x, y: p.y, a: ang, r: sk.r });
        break;
      }
      case 'blades': W.zones = W.zones.filter(function (z) { return z.k !== 'aura'; }); W.zones.push({ k: 'aura', follow: true, x: p.x, y: p.y, r: sk.r, t: 9, n: sk.ticks, every: sk.every, tick: 0.05, dmg: D, sk: sk }); break;
      case 'fireball': {
        var ns = sk.f.shots || 1, fts = [tgt], o3;
        while (fts.length < ns && (o3 = nearestMob(W, p.x, p.y, 280, fts))) fts.push(o3);
        for (i = 0; i < ns; i++) shoot(W, p.x, p.y - 22, fts[i % fts.length], D, { spd: 320, boom: sk.r, color: '#F28C3C', kind: 'fire', burn: f.burn ? D * 0.22 : 0 });
        break;
      }
      case 'frost': hitArea(S, W, p.x, p.y, sk.r, D, f.stun ? {} : { slow: sk.slow, slowDur: sk.dur }, sk); W.ev.push({ k: 'boom', x: p.x, y: p.y, r: sk.r, color: '#A8DFF5' }); break;
      case 'spring': p.mp = Math.min(st.mp, p.mp + st.mp * sk.restore * mult); p.spring = sk.dur; if (f.shield) p.wall = Math.max(p.wall, f.shield); break;
      case 'meteor': W.zones.push({ k: 'meteor', x: tgt.x, y: tgt.y, r: sk.r, t: sk.delay, t0: sk.delay, dmg: D, mine: true }); break;
      case 'chain': {
        var hit = [], cur = tgt, pts = [];
        for (i = 0; i < sk.n && cur; i++) {
          hit.push(cur); pts.push([cur.x, cur.y]);
          var hv = hitMob(S, W, cur, D * Math.pow(0.9, i)) || 0; if (f.leech) p.hp = Math.min(st.hp, p.hp + hv * f.leech);
          cur = nearestMob(W, cur.x, cur.y, sk.hop, hit);
        }
        W.ev.push({ k: 'chain', x: p.x, y: p.y - 20, pts: pts });
        break;
      }
      case 'icespear': case 'pierce': {
        var nl = f.lines || 1;
        for (i = 0; i < nl; i++) lineHit(S, W, p.x, p.y - 20, ang + (i - (nl - 1) / 2) * 0.24, sk.len, sk.w, D, sl.id === 'icespear' && !f.stun ? { slow: sk.slow, slowDur: 2.5 } : {}, sk, sl.id === 'icespear' ? '#BFEFFF' : '#F2E28A');
        break;
      }
      case 'orb': W.zones.push({ k: 'orb', x: p.x + Math.cos(ang) * 20, y: p.y + Math.sin(ang) * 20, vx: Math.cos(ang) * sk.spd, vy: Math.sin(ang) * sk.spd, r: sk.r, t: 9, n: Math.round(sk.dur / sk.every), every: sk.every, tick: 0.05, dmg: D, sk: sk }); break;
      case 'vine': hitArea(S, W, tgt.x, tgt.y, sk.r, D, { stun: sk.stun, kb: 0.01 }, sk); W.ev.push({ k: 'vine', x: tgt.x, y: tgt.y, r: sk.r }); break;
      case 'spirit': case 'bigspirit':
        W.spirits = W.spirits.filter(function (s) { return s.k !== sl.id; });
        W.spirits.push({ k: sl.id, t: sk.dur, a: 0, sT: 0, mult: mult * sk.mult / C.skills[sl.id].mult, x: p.x, y: p.y }); break;
      case 'triple': {
        var ts = [tgt], o2;
        while (ts.length < sk.n && (o2 = nearestMob(W, p.x, p.y, 280, ts))) ts.push(o2);
        for (i = 0; i < sk.n; i++) shoot(W, p.x, p.y - 22, ts[i % ts.length], D, { spd: 460, color: '#F2E28A', kind: 'arrow', crit: p.crit3 > 0, burn: f.burn ? D * 0.25 : 0 });
        break;
      }
      case 'windstep': {
        var ne = nearestMob(W, p.x, p.y, 400), ax = 0, ay = 1;
        if (ne) { var ex = p.x - ne.x, ey = p.y - ne.y, el = Math.sqrt(ex * ex + ey * ey) || 1; ax = ex / el; ay = ey / el; }
        if (f.endBoom) { hitArea(S, W, p.x, p.y, 75, atk * 1.6 * mult, { kb: C.feel.kbSkill }, { f: {} }); W.ev.push({ k: 'boom', x: p.x, y: p.y, r: 75, color: '#C8F5A0' }); }
        p.dash = { dx: ax * sk.dist, dy: ay * sk.dist, t: 0.14, t0: 0.14 };
        p.inv = sk.dur; p.crit3 = sk.crit; break;
      }
      case 'rain': W.zones.push({ k: 'rain', x: tgt.x, y: tgt.y, r: sk.r, t: 1.5, t0: 1.5, tick: 0, n: sk.ticks, dmg: D, mine: true }); break;
    }
    return true;
  }

  // ---------- 보스 무늬 ----------
  function bossAct(S, W, o, d, dt) {
    var p = W.p;
    o.slamT -= dt; o.altT -= dt;
    if (o.slamT <= 0 && p.dead <= 0) {
      o.slamT = d.slam.every;
      W.zones.push({ k: 'slam', x: p.x, y: p.y, r: d.slam.r, t: d.slam.wind, t0: d.slam.wind, dmg: o.atk * d.slam.mult, src: o.id });
      W.ev.push({ k: 'telegraph', x: p.x, y: p.y, r: d.slam.r });
    }
    if (d.alt && o.altT <= 0) {
      o.altT = d.alt.every;
      if (d.alt.kind === 'summon') {
        var n = W.mobs.filter(function (m) { return m.hp > 0 && !m.boss; }).length;
        for (var i = 0; i < d.alt.n && n < 40; i++, n++) {
          var a = i / d.alt.n * Math.PI * 2, sx = o.x + Math.cos(a) * 60, sy = o.y + Math.sin(a) * 40;
          if (blockedAt(sx, sy, true)) continue;
          var m2 = spawnMob(W, d.alt.mob, sx, sy); m2.aggro = true; m2.st = 'chase'; m2.minion = true; m2.region = o.region;
        }
        W.ev.push({ k: 'summon', x: o.x, y: o.y });
      } else {
        for (var j = 0; j < d.alt.n; j++) {
          var b = j / d.alt.n * Math.PI * 2 + W.t;
          W.eshots.push({ x: o.x, y: o.y - 10, vx: Math.cos(b) * d.alt.speed, vy: Math.sin(b) * d.alt.speed, dmg: o.atk * d.alt.mult, life: 3.2, kind: 'shard' });
        }
        W.ev.push({ k: 'ring', x: o.x, y: o.y });
      }
    }
  }

  // ---------- 오늘의 보스 (마을 동쪽 「도전의 돌」, 같은 월드 안) ----------
  function dailyInfo(date) {
    var h = 2166136261;
    for (var i = 0; i < date.length; i++) { h ^= date.charCodeAt(i); h = Math.imul(h, 16777619); }
    h = h >>> 0;
    var ri = h % C.regions.length, mod = C.daily.mods[(h >>> 8) % C.daily.mods.length];
    return { date: date, region: ri, boss: C.regions[ri].boss, mod: mod };
  }
  /** 내 레벨에 맞춘 세기 (레벨 높을수록 세짐) */
  function dailyScale(S, info) {
    var d = MD(info.boss), base = C.mobStat(d.lv), me = C.mobStat(S.lv);
    return { hp: (me.hp / base.hp) * info.mod.hp * 1.0, atk: (me.atk / base.atk) * info.mod.atk, spd: info.mod.spd, lv: S.lv };
  }
  function stonePx() { var s = C.daily.stone; return { x: (s[0] + 0.5) * TS, y: (s[1] + 0.5) * TS }; }
  function startDaily(S, W, info) {
    if (W.arena || W.dg || S.lv < C.daily.minLv || W.p.dead > 0) return false;
    var sp = stonePx();
    var b = spawnMob(W, info.boss, sp.x, sp.y - 70, dailyScale(S, info));
    b.arena = true; b.aggro = true; b.st = 'chase'; b.region = info.region;
    W.arena = { id: b.id, t: C.daily.time, info: info };
    W.ev.push({ k: 'arenaStart', type: info.boss });
    return true;
  }
  function arenaEnd(S, W, win, why) {
    var A = W.arena; if (!A) return;
    W.mobs = W.mobs.filter(function (o) { return o.id !== A.id; });
    W.zones = W.zones.filter(function (z) { return z.mine; }); W.eshots.length = 0;
    W.arena = null;
    W.ev.push({ k: 'arenaEnd', win: !!win, why: why || (win ? 'win' : 'lose'), info: A.info, left: A.t });
  }
  /** 오늘 처음 이기면 보상 (main 이 날짜 기록을 보고 부름) */
  function dailyReward(S) {
    var g = C.daily.goldPerLv * S.lv; S.gold += g; S.mats += C.daily.mats;
    var it = newItem(S, Math.random() < 0.5 ? 'w' : 'a', bestRegion(S), 1, Math.random);
    var added = S.bag.length < C.gear.bag; if (added) S.bag.push(it); else S.gold += sellPrice(it);
    return { gold: g, mats: C.daily.mats, gear: added ? it : null };
  }

  // ---------- 물약·두루마리 ----------
  /** 물약 마시기. kind: 'hp'(딸기, 위급하면 큰 딸기) · 'hpL' · 'mp' · 'buff'(바람·용기 중 안 켜진 것) · 'haste' · 'brave' */
  function drink(S, W, kind, st) {
    var p = W.p, used = null;
    if (kind === 'hp' || kind === 'hpL') {
      if (p.hp >= st.hp) return false;
      var big = S.pots.hpL > 0 && (kind === 'hpL' || p.hp < st.hp * 0.25 || S.pots.hp <= 0);
      if (big) used = 'hpL'; else if (S.pots.hp > 0) used = 'hp'; else return false;
      p.hp = Math.min(st.hp, p.hp + st.hp * C.shop[used].heal);
    } else if (kind === 'mp') {
      if (p.mp >= st.mp || S.pots.mp <= 0) return false; used = 'mp'; p.mp = Math.min(st.mp, p.mp + st.mp * C.shop.mp.heal);
    } else {
      var list = kind === 'buff' ? ['haste', 'brave'] : [kind], got = [];
      list.forEach(function (b) { if (S.pots[b] > 0 && S.buff[b] <= 5) { S.pots[b]--; S.buff[b] = C.shop[b].dur; got.push(b); } });
      if (!got.length) return false;
      p.potT = C.potCd; W.ev.push({ k: 'pot', kind: got.join('+'), x: p.x, y: p.y }); return true;
    }
    S.pots[used]--; p.potT = C.potCd;
    W.ev.push({ k: 'pot', kind: used, x: p.x, y: p.y });
    return true;
  }
  /** 두루마리 읽기. home = 마을로, tele = 같은 지역 아무 데로. 돌려줌 true/false */
  function readScroll(S, W, kind) {
    var p = W.p; if (!S.scrolls || !(S.scrolls[kind] > 0) || p.dead > 0) return false;
    if (W.arena) { W.ev.push({ k: 'noScroll' }); return false; }
    if (W.dg && kind === 'home') { S.scrolls.home--; dgEnd(S, W, false, 'home'); return true; }
    if (W.dg && kind === 'tele') { W.ev.push({ k: 'noScroll', why: 'dg' }); return false; }
    if (kind === 'cap') return startCapture(S, W);
    if (kind === 'morph') {
      var mt = S.lastKill, md = mt && C.mobs[mt];
      if (!md || md.boss || md.lv > S.lv) { W.ev.push({ k: 'noScroll', why: md ? 'morphLv' : 'morph', lv: md ? md.lv : 0 }); return false; }
      S.scrolls.morph--; S.morphType = mt; S.buff.morph = C.shop.morph.dur;
      W.ev.push({ k: 'morph', type: mt, x: p.x, y: p.y });
      return true;
    }
    var x = p.x, y = p.y;
    if (kind === 'home') { var tc = campPx(worldData().camps[0]); x = tc.x; y = tc.y + 40; }
    else {
      var here = regionAt(p.x, p.y), ok = false;
      if (here < 0 || here > 5) { W.ev.push({ k: 'noScroll', why: 'town' }); return false; }
      for (var tr = 0; tr < 200 && !ok; tr++) {
        var c = (rng(W) * WD.T.length) | 0;
        if (WD.R[c] === here && WD.T[c] < 10 && WD.T[c] !== 3 && !SAFE[c]) { x = (c % WD.cols + 0.5) * TS; y = (Math.floor(c / WD.cols) + 0.5) * TS; ok = true; }
      }
      if (!ok) return false;
    }
    S.scrolls[kind]--;
    W.ev.push({ k: 'scroll', kind: kind, x: p.x, y: p.y, tx: x, ty: y });
    p.x = x; p.y = y; p.vx = p.vy = 0; p.dash = null; W.ckT = 0;
    return true;
  }
  function dropAt(W, o, it, fountain) {
    var a = rng(W) * Math.PI * 2, sp = fountain ? 60 + rng(W) * 70 : 10;
    W.drops.push({ id: W.nid++, x: o.x, y: o.y, it: it, t: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, z: 0, vz: fountain ? 230 + rng(W) * 90 : 120 });
  }
  /** 체력·마나 구슬: 가까우면 날아와서 조금 회복 */
  function updateOrbs(S, W, dt, st) {
    var p = W.p, OB = C.feel.orb;
    for (var i = W.orbs.length - 1; i >= 0; i--) {
      var b = W.orbs[i]; b.t += dt; if (b.t > OB.life) { W.orbs.splice(i, 1); continue; }
      if (p.dead > 0) continue;
      var dd = dist(b.x, b.y, p.x, p.y);
      if (dd < OB.magnet && b.t > 0.3) { var k = Math.min(1, 380 * dt / Math.max(1, dd)); b.x += (p.x - b.x) * k; b.y += (p.y - b.y) * k; dd = dist(b.x, b.y, p.x, p.y); }
      if (dd < OB.r) {
        if (b.k === 'hp') p.hp = Math.min(st.hp, p.hp + st.hp * OB.heal); else p.mp = Math.min(st.mp, p.mp + st.mp * OB.mana);
        W.orbs.splice(i, 1); W.ev.push({ k: 'orb', kind: b.k, x: p.x, y: p.y });
      }
    }
  }
  /** 긴 쿨 한 방 */
  function ult(S, W, st) {
    var p = W.p, U = C.ult[S.cls]; if (p.ultCd > 0 || p.dead > 0) return false;
    p.ultCd = U.cd; p.castT = C.heroAnim[S.cls].cast * 1.4; p.atkA = p.atkDur = C.heroAnim[S.cls].atk;
    var atk = st.atk * (p.roar > 0 ? p.roarBuff || C.skills.roar.buff : 1), F = C.feel;
    W.ev.push({ k: 'ult', cls: S.cls, x: p.x, y: p.y, r: U.r });
    if (S.cls === 'knight') { var n = 0; mobsIn(W, p.x, p.y, U.r).forEach(function (o) { hitMob(S, W, o, atk * U.mult, { kb: F.kbUlt, stun: U.stun, big: true }); n++; }); }
    else if (S.cls === 'mage') { var tg = nearestMob(W, p.x, p.y, 200), x = tg ? (tg.x + p.x) / 2 : p.x, y = tg ? (tg.y + p.y) / 2 : p.y; if (tg && U.self !== false && mobsIn(W, p.x, p.y, U.r * 0.8).length >= mobsIn(W, x, y, U.r * 0.8).length) { x = p.x; y = p.y; }   /* v0.5 둘러싸였으면 내 자리에 */ W.zones.push({ k: 'ult', x: x, y: y, r: U.r, t: U.delay, t0: U.delay, dmg: atk * U.mult, n: 1, every: 0, tick: U.delay }); }
    else W.zones.push({ k: 'ult', x: p.x, y: p.y, r: U.r, t: 9, t0: U.every * U.waves, dmg: atk * U.mult, n: U.waves, every: U.every, tick: 0.05, follow: true });
    return true;
  }
  /** 이동기: 기사 돌진 · 마법사 반짝 걸음(순간이동) · 요정 구르기. 움직이는 방향(없으면 보는 쪽)으로 */
  function dodge(S, W, inp, st) {
    var p = W.p, D = C.dodge[S.cls]; if (p.dgCd > 0 || p.dead > 0 || p.dash) return false;
    if (D.mp && p.mp < D.mp) { W.ev.push({ k: 'noMp' }); return false; }
    var mx = inp.mx || 0, my = inp.my || 0, ml = Math.sqrt(mx * mx + my * my), far = D.dist;
    if (S.cls === 'mage' && inp.aim) { var ax0 = inp.aim.x - p.x, ay0 = inp.aim.y - p.y, al0 = Math.sqrt(ax0 * ax0 + ay0 * ay0); if (al0 > 12) { mx = ax0; my = ay0; ml = al0; far = Math.min(D.dist, al0); } }   // 마법사: 마우스 쪽으로
    if (ml < 0.2) { mx = p.face; my = 0; ml = 1; }
    mx /= ml; my /= ml; p.dgCd = D.cd * (1 - (st.blinkCd || 0)); p.inv = Math.max(p.inv, D.inv); if (D.mp) p.mp -= D.mp; if (Math.abs(mx) > 0.2) p.face = mx > 0 ? 1 : -1;
    var x0 = p.x, y0 = p.y;
    if (S.cls === 'mage') {
      for (var s = 0; s < 12; s++) moveBody(p, mx * far / 12, my * far / 12, 10);
      W.ev.push({ k: 'dodge', cls: S.cls, x: x0, y: y0, tx: p.x, ty: p.y });
    } else {
      p.dash = { dx: mx * D.dist, dy: my * D.dist, t: D.t, t0: D.t, dodge: true };
      if (S.cls === 'knight') { var atk = st.atk, hit = []; p.dash.then = function () { mobsIn(W, p.x, p.y, 46).forEach(function (o) { if (hit.indexOf(o) < 0) hitMob(S, W, o, atk * D.mult, { kb: C.feel.kbSkill }); }); }; }
      W.ev.push({ k: 'dodge', cls: S.cls, x: x0, y: y0, tx: x0 + mx * D.dist, ty: y0 + my * D.dist });
    }
    return true;
  }
  /** 땅에 떨어진 장비: 자동 줍기면 230 안에서 날아옴, 아니면 닿아야 주움. 가방이 꽉 차면 그대로 둠 */
  function updateDrops(S, W, dt) {
    var p = W.p, D = C.drops;
    for (var i = W.drops.length - 1; i >= 0; i--) {
      var d = W.drops[i]; d.t += dt;
      if (d.vz != null && (d.z > 0 || d.vz > 0)) { d.z += d.vz * dt; d.vz -= 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (blockedAt(d.x, d.y)) { d.x -= d.vx * dt; d.y -= d.vy * dt; d.vx = d.vy = 0; } if (d.z <= 0) { d.z = 0; d.vz = 0; if (!d.land) { d.land = 1; W.ev.push({ k: 'land', x: d.x, y: d.y, grade: d.it.grade }); } } continue; }
      if (d.t > (d.man ? 300 : D.life)) { W.drops.splice(i, 1); continue; }   // 버린 장비는 5분 동안 남음
      var dd = dist(d.x, d.y, p.x, p.y), full = S.bag.length >= C.gear.bag;
      if (p.dead > 0) continue;
      if (d.man && !d.away) { if (dd > D.touch * 2.5) d.away = 1; continue; }   // 버린 장비: 한 번 멀어진 뒤에만 다시 주움
      if (!full && S.autoPick && !d.man && d.t > D.delay && dd < D.magnet) { var k = Math.min(1, D.fly * dt / Math.max(1, dd)); d.x += (p.x - d.x) * k; d.y += (p.y - d.y) * k; dd = dist(d.x, d.y, p.x, p.y); }
      if (dd < D.touch) {
        if (full) { if (!d.full) { d.full = true; W.ev.push({ k: 'bagFull' }); } continue; }
        S.bag.push(d.it); W.drops.splice(i, 1); W.ev.push({ k: 'loot', it: d.it, x: p.x, y: p.y });
      } else if (dd > D.touch * 2) d.full = false;
    }
  }

  // ---------- 한 걸음 ----------
  /** inp = { mx, my (−1..1, 길이 ≤ 1), skill: 칸 번호 또는 −1, pot: 'hp' | 'mp' | null } */
  function step(S, W, dt, inp) {
    inp = inp || {};
    W.ev.length = 0;
    W.t += dt; S.stats.playSec += dt;
    var p = W.p, st = stats(S), i, o, d;
    p.critX = st.crit; p.goldX = st.gold; W.aim = inp.aim || null; p.atkNow = st.atk; p.chainN = st.chainN || 0; p.boomR = st.boomR || 0;
    W.al = C.alert[clamp((S.alert | 0) || 1, 1, C.alert.length) - 1];
    if (W.chainQ && W.chainQ.length) chainStep(S, W, dt);
    var ti = tileI(p.x, p.y), here = ti >= 0 ? WD.R[ti] : -1, rg = C.regions[here] || null, fx = rg ? rg.fx : null;

    // 지역이 바뀜 → 이름 팝업
    if (here !== W.reg && here >= 0 && !W.dg) {
      var first = here < 6 && !(S.seen & (1 << here));
      if (here < 6) S.seen |= 1 << here;
      if (W.reg !== -2 || true) W.ev.push({ k: 'region', r: here, first: first, initial: W.reg === -2 });
      if (W.boss.state === 'warn' && W.boss.region !== here) { W.boss.state = 'wait'; W.bossT[W.boss.region] = C.boss.warn + 10; }
      W.reg = here;
    }

    // 쓰러짐 → 가장 가까운 쉼터에서 다시
    if (p.dead > 0) {
      p.dead -= dt;
      if (p.dead <= 0) {
        var nc = nearestCamp(p.x, p.y), cp = campPx(WD.camps[nc.i]);
        p.dead = 0; p.x = cp.x; p.y = cp.y + 30; p.vx = p.vy = 0; p.hp = st.hp; p.mp = st.mp; p.inv = 2; p.dash = null;
        W.mobs.forEach(function (q) { if (!q.boss) { q.aggro = false; q.st = 'idle'; } });
        W.ev.push({ k: 'respawn', camp: nc.i });
      }
    } else {
      // 타이머
      p.atkT -= dt; p.potT -= dt; p.inv -= dt; p.swing -= dt; p.atkA -= dt; p.castT -= dt; p.hurtT -= dt;
      for (i = 0; i < 4; i++) p.cd[i] = Math.max(0, (p.cd[i] || 0) - dt);
      p.ultCd = Math.max(0, p.ultCd - dt); p.dgCd = Math.max(0, p.dgCd - dt);
      if (p.wall > 0) p.wall -= dt;
      if (p.roar > 0) p.roar -= dt;
      if (p.spring > 0) p.spring -= dt;
      // 회복
      p.hp = Math.min(st.hp, p.hp + st.hpRegen * dt * (SAFE[ti] ? 4 : 1));
      p.mp = Math.min(st.mp, p.mp + st.mpRegen * dt * (p.spring > 0 ? C.skills.spring.regen : 1) * (SAFE[ti] ? 3 : 1));
      // 이동
      p.moving = false;
      var spd = st.spd * (fx === 'slow' && WD.T[ti] !== 1 ? C.terrain.slow : 1);
      W.capOn = (S.scrolls.cap || 0) > 0;
      var wx = 0, wy = 0, capMoved = !!(p.cap && (Math.abs(inp.mx || 0) + Math.abs(inp.my || 0) > 0.05 || inp.dodge));
      capStep(S, W, dt, capMoved);
      if (p.cap) { p.vx = p.vy = 0; }
      else if (p.dash) {
        var k = dt / p.dash.t0;
        moveBody(p, p.dash.dx * k, p.dash.dy * k, 10); p.dash.t -= dt;
        if (p.dash.t <= 0) { var th = p.dash.then; p.dash = null; if (th) th(); }
      } else {
        var mx = inp.mx || 0, my = inp.my || 0, ml = Math.sqrt(mx * mx + my * my);
        if (ml > 1) { mx /= ml; my /= ml; ml = 1; }
        if (ml > 0.12) {
          wx = mx * spd; wy = my * spd;
          if (Math.abs(mx) > 0.2) p.face = mx > 0 ? 1 : -1;
          p.tgt = 0;
        } else if (inp.hold) {
          // Shift: 제자리 (다가가지 않고 사거리 안만 공격)
        } else {
          // 손을 떼면 가까운 몬스터에게 스스로 다가가 공격 (PC: 클릭한 몬스터 = focus 를 먼저)
          //  (물·바위 건너편이라 1초 동안 가까워지지 않으면 그 몬스터는 5초 동안 건너뜀)
          if (p.skipT > 0) p.skipT -= dt;
          var t0 = null;
          if (inp.focus) for (var fi = 0; fi < W.mobs.length; fi++) if (W.mobs[fi].id === inp.focus && W.mobs[fi].hp > 0 && dist(W.mobs[fi].x, W.mobs[fi].y, p.x, p.y) < 700) t0 = W.mobs[fi];
          if (!t0) t0 = nearestMob(W, p.x, p.y, Math.max(C.autoAggro, st.range + 10), p.skipT > 0 ? p.skip : null);
          if (t0 && !SAFE[tileI(t0.x, t0.y)] || t0 && t0.arena) {
            var dd = dist(p.x, p.y, t0.x, t0.y) - MD(t0.type).r, want = t0.subT > 0 && W.capOn ? Math.min(st.range * 0.85, C.capture.range - 20) : st.range * 0.85;   // v0.6 무력화(봉인 가능)한 것을 눌렀으면 봉인 거리까지만 다가감
            if (dd > want) {
              var ux = t0.x - p.x, uy = t0.y - p.y, ul = Math.sqrt(ux * ux + uy * uy) || 1; wx = ux / ul * spd; wy = uy / ul * spd; p.face = ux > 0 ? 1 : -1;
              if (!p.appr || p.appr.id !== t0.id) p.appr = { id: t0.id, d: dd, t: 1 };
              else { p.appr.t -= dt; if (p.appr.t <= 0) { if (dd > p.appr.d - 6) { p.skip = [t0]; p.skipT = 5; wx = wy = 0; } p.appr = null; } }
            } else p.appr = null;
          }
        }
        // 얼음: 살짝 미끄러짐 (속도가 천천히 따라옴)
        if (fx === 'slip') { var a = 1 - Math.pow(1 - C.terrain.slip, dt * 30); p.vx += (wx - p.vx) * a; p.vy += (wy - p.vy) * a; }
        else { p.vx = wx; p.vy = wy; }
        if (Math.abs(p.vx) + Math.abs(p.vy) > 4) { moveBody(p, p.vx * dt, p.vy * dt, 10); p.moving = Math.abs(wx) + Math.abs(wy) > 1 || fx === 'slip'; }
      }
      // 화산: 용암 칸 위에 있으면 조금씩 피해
      if (WD.T[tileI(p.x, p.y)] === 3) {
        p.hp -= st.hp * C.terrain.lavaDps * dt; p.lavaT -= dt;
        if (p.lavaT <= 0) { p.lavaT = 0.5; W.ev.push({ k: 'lava', x: p.x, y: p.y }); }
        if (p.hp <= 0) die(S, W);
      }

      // 기본 공격 (사거리 안 가장 가까운 몬스터)
      if (p.atkT <= 0 && !p.dash && p.dead <= 0 && !p.cap) {
        var tg = null;
        if (inp.focus) for (var fj = 0; fj < W.mobs.length; fj++) { var fm = W.mobs[fj]; if (fm.id === inp.focus && fm.hp > 0 && !(fm.subT > 0 && W.capOn) && dist(fm.x, fm.y, p.x, p.y) <= st.range + 4 + MD(fm.type).r) tg = fm; }   // v0.6 봉인 가능한 무력화 몹은 눌러 둔 것이어도 허공 치지 않음 (격리로)
        if (!tg) tg = nearestMob(W, p.x, p.y, st.range + 4);
        if (tg) { p.atkT = st.aspd; p.tgt = tg.id; basicAttack(S, W, st, tg); }
      }
      if (inp.skill != null && inp.skill >= 0 && p.dead <= 0) cast(S, W, inp.skill, st);
      if (inp.ult && p.dead <= 0) ult(S, W, st);
      if (p.echo) { p.echo.t -= dt; if (p.echo.t <= 0) { var ec = p.echo.si; p.echo = null; if (p.dead <= 0) cast(S, W, ec, st, true); } }
      if (inp.dodge && p.dead <= 0) dodge(S, W, inp, st);
      // 물약
      // 자동 물약: 체력이 정한 %(30/50/70) 아래면 딸기 물약 (25% 아래면 큰 딸기 물약 먼저), 마나 15% 아래면 하늘 물약
      var want2 = inp.pot;
      if (!want2 && S.autoPot && p.hp < st.hp * S.autoAt && (S.pots.hp > 0 || S.pots.hpL > 0)) want2 = 'hp';
      if (!want2 && S.autoPot && S.cls === 'mage' && p.mp < st.mp * 0.15 && S.pots.mp > 0) want2 = 'mp';
      if (want2 && p.potT <= 0 && p.dead <= 0) drink(S, W, want2, st);
    }
    S.pos = W.dg ? { x: Math.round(W.dg.ret.x), y: Math.round(W.dg.ret.y) } : { x: Math.round(p.x), y: Math.round(p.y) };   // 던전 안이면 입구 앞으로 저장
    if (S.buff.haste > 0) S.buff.haste -= dt; if (S.buff.brave > 0) S.buff.brave -= dt;
    if (S.buff.morph > 0) { S.buff.morph -= dt; if (S.buff.morph <= 0) { S.buff.morph = 0; S.morphType = null; W.ev.push({ k: 'unmorph', x: p.x, y: p.y }); } }
    if (inp.scroll) readScroll(S, W, inp.scroll);
    updateDrops(S, W, dt); updateOrbs(S, W, dt, st);

    // 안개 걷기 (0.25초마다)
    if (!W.dg) { W.fogT -= dt; if (W.fogT <= 0) { W.fogT = 0.25; reveal(W, p.x, p.y); } }
    // 청크 (0.5초마다)
    if (!W.dg) { W.ckT -= dt; if (W.ckT <= 0) { W.ckT = 0.5; updateChunks(W, 0.5); } }
    if (W.hookQ) { W.hookQ.t -= dt; if (W.hookQ.t <= 0) { W.hookQ = null; if (!W.dg && p.dead <= 0) spawnHook(S, W); else S.hook = 0; } }
    else if (S.hook === 0 && !W.dg && !W.arena) hookCheck(S, W);   // v0.5 첫 90초 훅: 새 캐릭터는 들판에서 정예 1 + 졸개 12 에게 포위됨 (확정)

    // 정령
    for (i = W.spirits.length - 1; i >= 0; i--) {
      var sp = W.spirits[i], sk = C.skills[sp.k];
      sp.t -= dt; sp.a += dt * 2.2; sp.sT -= dt;
      if (sp.t <= 0) { W.spirits.splice(i, 1); continue; }
      var sx = p.x + Math.cos(sp.a) * 30, sy = p.y - 30 + Math.sin(sp.a) * 10;
      sp.x = sx; sp.y = sy;
      if (sp.sT <= 0 && p.dead <= 0) {
        var stg = nearestMob(W, sx, sy, sk.range);
        if (stg) { sp.sT = sk.every; shoot(W, sx, sy, stg, st.atk * sk.mult * sp.mult, { spd: 360, color: sp.k === 'bigspirit' ? '#FFF2A8' : '#C8F5A0', kind: 'mote', splash: sk.splash || 0 }); }
      }
    }

    // 내 탄
    for (i = W.shots.length - 1; i >= 0; i--) {
      var s = W.shots[i]; if (!s) continue; s.life -= dt;
      var tgt = null;
      if (s.tid) for (var j = 0; j < W.mobs.length; j++) if (W.mobs[j].id === s.tid && W.mobs[j].hp > 0) { tgt = W.mobs[j]; break; }
      if (tgt) { s.tx = tgt.x; s.ty = tgt.y - 8; }
      var vx = s.tx - s.x, vy = s.ty - s.y, vl = Math.sqrt(vx * vx + vy * vy), mv = s.spd * dt;
      if (vl <= mv + (tgt ? MD(tgt.type).r * 0.6 : 2) || s.life <= 0) {
        if (tgt || s.boom) {
          if (s.boom) { mobsIn(W, s.tx, s.ty, s.boom).forEach(function (q) { hitMob(S, W, q, s.dmg); }); W.ev.push({ k: 'boom', x: s.tx, y: s.ty, r: s.boom, color: '#F28C3C' }); }
          if (s.burn) burnAt(W, s.tx, s.ty, s.boom || 50, s.burn);
          else {
            var skipSub = s.auto && W.capOn;   // v0.6 기본 공격 탄: 봉인 가능한 무력화 몹은 맞히지 않음 (날아가는 사이 무력화된 것 포함)
            if (!(skipSub && tgt.subT > 0)) hitMob(S, W, tgt, s.dmg, { crit: s.crit });
            if (s.splash) mobsIn(W, s.tx, s.ty, s.splash).forEach(function (q) { if (q !== tgt && !(skipSub && q.subT > 0)) hitMob(S, W, q, s.dmg * 0.6); });
          }
        }
        W.shots.splice(i, 1); continue;
      }
      s.x += vx / vl * mv; s.y += vy / vl * mv;
    }

    // 몬스터 (살아 있는 청크의 것만 W.mobs 에 있음)
    var alive = p.dead <= 0;
    for (i = 0; i < W.mobs.length; i++) {
      o = W.mobs[i]; if (!o || o.hp <= 0) continue;
      d = MD(o.type);
      o.flash -= dt;
      if (o.subT > 0) { o.subT -= dt; if (o.subT <= 0 && o.hp > 0) escapeMob(S, W, o, 'time'); continue; }   // 무력화: 움직이지 않음, 시간이 다 되면 깨어나 탈출
      if (o.tr) {   // 정예 특성 시계
        if (o.shield > 0) o.shield -= dt;
        if (o.shT != null && o.st !== 'idle') { o.shT -= dt; if (o.shT <= 0) { o.shT = C.feel.traits.shield.every; o.shield = C.feel.traits.shield.dur; W.ev.push({ k: 'eshield', x: o.x, y: o.y, r: MD(o.type).r }); } }
        if (o.fT != null && o.st === 'chase' && alive) { o.fT -= dt; if (o.fT <= 0) { var TF = C.feel.traits.fire; o.fT = TF.every; W.zones.push({ k: 'efire', x: o.x, y: o.y, r: TF.r, t: TF.t, t0: TF.t, tick: 0.3, dmg: o.atk * TF.dmg }); if (W.zones.length > 60) { for (var zq = 0; zq < W.zones.length; zq++) if (W.zones[zq].k === 'efire') { W.zones.splice(zq, 1); break; } } } }
      }
      if (o.kx || o.ky) { var kd = Math.pow(0.00002, dt); moveBody(o, o.kx * dt, o.ky * dt, d.r * 0.6, !o.arena); o.kx *= kd; o.ky *= kd; if (Math.abs(o.kx) + Math.abs(o.ky) < 4) o.kx = o.ky = 0; }
      if (o.stun > 0) { o.stun -= dt; continue; }
      var ms = o.spd * (o.slowT > 0 ? 1 - o.slow : 1); if (o.slowT > 0) o.slowT -= dt;
      var pd = dist(o.x, o.y, p.x, p.y), safeMob = !o.arena;
      if (o.boss && alive && (o.st !== 'idle')) bossAct(S, W, o, d, dt);
      if (!alive && o.st !== 'idle') { o.st = 'idle'; o.aggro = false; }
      if (o.st === 'idle') {
        o.t -= dt;
        if (o.t <= 0) { o.t = 2 + rng(W) * 2; o.wx = o.hx + (rng(W) - 0.5) * 160; o.wy = o.hy + (rng(W) - 0.5) * 160; }
        var wd = dist(o.x, o.y, o.wx, o.wy);
        if (wd > 3) { moveBody(o, (o.wx - o.x) / wd * ms * 0.4 * dt, (o.wy - o.y) / wd * ms * 0.4 * dt, d.r * 0.6, safeMob); o.face = o.wx > o.x ? 1 : -1; }
        if (o.calm > 0) o.calm -= dt;
        else if (alive && (pd < (o.boss ? 260 : 105) || o.aggro || o.pk && W.pkA[o.pk] > W.t - C.feel.packAggro && pd < 360) && !SAFE[ti]) { o.st = 'chase'; o.aggro = true; if (o.pk) W.pkA[o.pk] = W.t; }
        if (o.arena && alive) { o.st = 'chase'; }
      } else if (o.st === 'chase') {
        var reach = d.rng + d.r + 10;
        if (SAFE[ti] && !o.arena) { o.st = 'idle'; o.aggro = false; o.t = 0; }
        else if (o.stag > 0) { o.stag -= dt; }   // 움찔
        else if (pd > reach) {
          var ox0 = o.x, oy0 = o.y;
          moveBody(o, (p.x - o.x) / pd * ms * dt, (p.y - o.y) / pd * ms * dt, d.r * 0.6, safeMob); o.face = p.x > o.x ? 1 : -1;
          // 막혀서 못 오면 1.5초 뒤 포기하고 제자리로 (보스는 그대로)
          if (Math.abs(o.x - ox0) + Math.abs(o.y - oy0) < ms * dt * 0.3) { o.stk = (o.stk || 0) + dt; if (o.stk > 1.5 && !o.boss && !d.shot) { o.st = 'idle'; o.aggro = false; o.t = 0; o.stk = 0; o.calm = 4; } } else o.stk = 0;
        }
        else { o.st = 'wind'; o.t = d.wind; }
        if (!o.boss && pd > (o.hook === 2 ? 1200 : 420)) { o.st = 'idle'; o.aggro = false; o.t = 0; }   // 첫 훅 정예는 멀리까지 쫓아옴 (확정 보상을 놓치지 않게)
      } else if (o.st === 'wind') {
        o.t -= dt;
        if (o.t <= 0) {
          if (d.shot) {
            var ax2 = p.x - o.x, ay2 = (p.y - 20) - o.y, al = Math.sqrt(ax2 * ax2 + ay2 * ay2) || 1;
            W.eshots.push({ x: o.x, y: o.y - 10, vx: ax2 / al * d.shot, vy: ay2 / al * d.shot, dmg: o.atk, life: 2.2, kind: 'spark' });
          } else if (pd <= d.rng + d.r + 22) hurtMe(S, W, o.atk, o.boss ? C.boss.pierce : 0);
          W.ev.push({ k: 'mobAtk', x: o.x, y: o.y, id: o.id });
          o.st = 'cool'; o.t = d.cd * (o.cdM || 1);
        }
      } else if (o.st === 'cool') { o.t -= dt; if (o.t <= 0) o.st = 'chase'; }
    }
    // 몬스터끼리 살짝 밀기 (겹침 방지)
    for (i = 0; i < W.mobs.length; i++) for (var j2 = i + 1; j2 < W.mobs.length; j2++) {
      var a1 = W.mobs[i], b1 = W.mobs[j2]; if (a1.hp <= 0 || b1.hp <= 0) continue;
      var rr = MD(a1.type).r + MD(b1.type).r, ddx = b1.x - a1.x, ddy = b1.y - a1.y, dl = ddx * ddx + ddy * ddy;
      if (dl < rr * rr && dl > 0.01) {
        dl = Math.sqrt(dl); var push = (rr - dl) * 0.5, ux2 = ddx / dl, uy2 = ddy / dl;
        if (!a1.boss) moveBody(a1, -ux2 * push, -uy2 * push, 6, !a1.arena);
        if (!b1.boss) moveBody(b1, ux2 * push, uy2 * push, 6, !b1.arena);
      }
    }
    W.mobs = W.mobs.filter(function (q) { return q.hp > 0; });

    // 적 탄 (벽에 막힘)
    for (i = W.eshots.length - 1; i >= 0; i--) {
      var e = W.eshots[i]; if (!e) continue; e.life -= dt; e.x += e.vx * dt; e.y += e.vy * dt;
      if (alive && dist(e.x, e.y, p.x, p.y - 16) < 15) { hurtMe(S, W, e.dmg); W.eshots.splice(i, 1); continue; }
      var bt = tileI(e.x, e.y);
      if (e.life <= 0 || bt < 0 || WD.T[bt] === 12 || WD.T[bt] === 13) W.eshots.splice(i, 1);
    }
    // 시간 지나 터지는 곳 (별똥비·화살비·보스 내려찍기)
    for (i = W.zones.length - 1; i >= 0; i--) {
      var z = W.zones[i]; if (!z) continue; z.t -= dt;
      if (z.k === 'ult') {
        if (z.follow) { z.x = p.x; z.y = p.y; }
        z.tick -= dt;
        if (z.tick <= 0 && z.n > 0) { z.n--; z.tick = z.every; mobsIn(W, z.x, z.y, z.r).forEach(function (q) { hitMob(S, W, q, z.dmg, { kb: C.feel.kbUlt * (z.follow ? 0.5 : 1), fx: z.x, fy: z.y, big: true }); }); W.ev.push({ k: 'ultHit', cls: S.cls, x: z.x, y: z.y, r: z.r, last: z.n <= 0 }); }
        if (z.n <= 0) W.zones.splice(i, 1);
        continue;
      }
      // 칼날 폭풍(따라다님) · 불 장판 · 별빛 구슬(굴러감): 일정 간격으로 둘레를 때림
      if (z.k === 'aura' || z.k === 'burn' || z.k === 'orb') {
        if (z.follow) { z.x = p.x; z.y = p.y; }
        if (z.k === 'orb') { z.x += z.vx * dt; z.y += z.vy * dt; }
        z.tick -= dt;
        if (z.tick <= 0 && z.n > 0) {
          z.n--; z.tick = z.every;
          var zl = mobsIn(W, z.x, z.y, z.r); if (W.capOn) zl = zl.filter(notCapSub);   // v0.6 남아 도는 장판(불·칼날 폭풍·구슬)은 봉인 가능한 무력화 몹을 계속 치지 않음 (직접 쓴 광역은 그대로 subDmg)
          if (z.sk) hitList(S, W, zl, z.dmg, { kb: 3 }, z.sk, z.x, z.y); else zl.forEach(function (q) { hitMob(S, W, q, z.dmg, { kb: 0.01 }); });
        }
        if (z.n <= 0) {
          if (z.k === 'orb' && z.sk && z.sk.f.endBoom) { hitArea(S, W, z.x, z.y, z.r * 1.7, z.dmg * 4, { kb: C.feel.kbSkill }, { f: {} }); W.ev.push({ k: 'boom', x: z.x, y: z.y, r: z.r * 1.7, color: '#C9B5FF', big: true }); }
          W.zones.splice(i, 1);
        }
        continue;
      }
      if (z.k === 'efire') {   // 정예 불씨 발자국: 밟고 있으면 0.5초마다 아픔
        z.tick -= dt;
        if (z.tick <= 0) { z.tick = 0.5; if (alive && dist(z.x, z.y, p.x, p.y) <= z.r) hurtMe(S, W, z.dmg); }
        if (z.t <= 0) W.zones.splice(i, 1);
        continue;
      }
      if (z.k === 'rain') {
        z.tick -= dt;
        if (z.tick <= 0 && z.n > 0) { z.n--; z.tick = 0.3; mobsIn(W, z.x, z.y, z.r).forEach(function (q) { if (!(W.capOn && q.subT > 0)) hitMob(S, W, q, z.dmg); }); W.ev.push({ k: 'rainTick', x: z.x, y: z.y, r: z.r }); }
        if (z.n <= 0) W.zones.splice(i, 1);
        continue;
      }
      if (z.t <= 0) {
        if (z.mine) { mobsIn(W, z.x, z.y, z.r).forEach(function (q) { hitMob(S, W, q, z.dmg); }); W.ev.push({ k: 'boom', x: z.x, y: z.y, r: z.r, color: '#FFE38A', big: true }); }
        else { if (alive && dist(z.x, z.y, p.x, p.y) <= z.r) hurtMe(S, W, z.dmg, C.boss.pierce); W.ev.push({ k: 'slam', x: z.x, y: z.y, r: z.r }); }
        W.zones.splice(i, 1);
      }
    }

    // 오늘의 보스 시간
    if (W.arena) {
      W.arena.t -= dt;
      var sp0 = stonePx();
      if (W.arena.t <= 0) arenaEnd(S, W, false, 'time');
      else if (dist(p.x, p.y, sp0.x, sp0.y) > C.daily.leave) arenaEnd(S, W, false, 'left');
    }
    // 필드 보스 시계: 지금 서 있는 지역(마을·쉼터 밖)의 시계만 흐른다
    if (W.dg) { dgStep(S, W, dt); return; }   // 던전 안: 필드 대장 시계 멈춤
    var B = W.boss;
    if (B.state === 'alive') {
      B.t -= dt;
      var bb = null; for (i = 0; i < W.mobs.length; i++) if (W.mobs[i].id === B.id) bb = W.mobs[i];
      if (!bb) { B.state = 'wait'; W.bossT[B.region] = C.boss.every; }
      else if (B.t <= 0 || dist(bb.x, bb.y, p.x, p.y) > 1300) {
        W.mobs.splice(W.mobs.indexOf(bb), 1);
        B.state = 'wait'; W.bossT[B.region] = C.boss.every; W.ev.push({ k: 'bossLeave', type: bb.type, x: bb.x, y: bb.y });
      }
    } else if (rg && !SAFE[ti] && alive) {
      W.bossT[here] -= dt;
      if (B.state === 'wait' && W.bossT[here] <= C.boss.warn) { B.state = 'warn'; B.region = here; W.ev.push({ k: 'bossWarn', type: rg.boss, region: here }); }
      if (B.state === 'warn' && W.bossT[here] <= 0) {
        // 버기에서 220 쯤 떨어진, 같은 지역의 걸을 수 있는 곳
        var bx = 0, by = 0, ok = false;
        for (var tr = 0; tr < 24 && !ok; tr++) {
          var ang = rng(W) * Math.PI * 2; bx = p.x + Math.cos(ang) * 220; by = p.y + Math.sin(ang) * 220;
          var bti = tileI(bx, by); ok = bti >= 0 && WD.T[bti] < 10 && !SAFE[bti] && WD.R[bti] === here;
        }
        if (!ok) { bx = p.x; by = p.y - 120; }
        var bm = spawnMob(W, rg.boss, bx, by); bm.region = here;
        B.id = bm.id; B.state = 'alive'; B.t = C.boss.stay; S.stats.bossSeen++;
        W.ev.push({ k: 'boss', type: rg.boss, x: bx, y: by });
      }
    }
  }

  /** 지금 가까운 쉼터 (70 안이면 번호, 아니면 −1) */
  /** 지역 ri 의 입구: 앞 지역(ri−1)에서 들어오는 길 칸 가운데 앞 지역 쉼터에 가장 가까운 곳 (픽셀 좌표) */
  var entCache = {};
  function entrance(ri) {
    if (entCache[ri] !== undefined) return entCache[ri];
    var Wd = worldData(), cols = Wd.cols, pc = campPx(Wd.camps[ri]), best = null, bd = 1e18;
    for (var i = 0; i < Wd.T.length; i++) {
      if (Wd.R[i] !== ri || Wd.T[i] !== 1) continue;
      var x = i % cols, y = (i / cols) | 0, nb = false;
      for (var k = 0; k < 4 && !nb; k++) { var j = [i - 1, i + 1, i - cols, i + cols][k]; if (j >= 0 && j < Wd.T.length && Wd.R[j] === ri - 1) nb = true; }
      if (!nb) continue;
      var d = dist((x + 0.5) * TS, (y + 0.5) * TS, pc.x, pc.y); if (d < bd) { bd = d; best = { x: (x + 0.5) * TS, y: (y + 0.5) * TS }; }
    }
    return (entCache[ri] = best);
  }
  /** 화면 위 「다음 목표」 한 줄 + 방향(x, y 가 있으면 화살표). 처음 10분 길잡이 */
  function nextGoal(S, W) {
    var p = W.p, ti = tileI(p.x, p.y), here = ti >= 0 ? WD.R[ti] : -1, br = bestRegion(S), Wd = worldData(), i, c;
    if (W.arena) return { id: 'arena', text: '오늘의 보스와 싸우는 중!' };
    if (W.dg) return dgGoal(W);
    if (W.boss.state === 'alive') {
      for (i = 0; i < W.mobs.length; i++) if (W.mobs[i].id === W.boss.id) { var bm = W.mobs[i]; return { id: 'boss', text: '대장 「' + C.mobs[bm.type].name + '」 잡기! (재료 잔뜩)', x: bm.x, y: bm.y }; }
    }
    if (S.stats.kills === 0) {
      var m = nearestMob(W, p.x, p.y, 1e9), mc = campPx(Wd.camps[1]);
      return m ? { id: 'kill', text: '몬스터에게 다가가기 (자동 공격)', x: m.x, y: m.y } : { id: 'kill', text: '초원으로 나가 몬스터 찾기', x: mc.x, y: mc.y };
    }
    var slotsE = ['w', 'a'];
    for (i = 0; i < 2; i++) {
      var it = S.gear[slotsE[i]]; c = enhCost(it);
      if (c && it.enh < 3 && S.mats >= c.mats && S.gold >= c.gold) {
        var nc = nearestCamp(p.x, p.y), cp = campPx(Wd.camps[nc.i]);
        return { id: 'forge', text: '쉼터에서 ' + (i ? '갑옷' : '무기') + ' +' + c.to + ' 강화 (실패 없음)', x: cp.x, y: cp.y, camp: nc.i };
      }
    }
    if (br > 0 && (here === 6 || here < br)) {
      var rc = campPx(Wd.camps[br + 1]);
      return { id: 'go', text: '「' + C.regions[br].name + '」 쉼터로 가기 (Lv' + C.regions[br].lv[0] + '~)', x: rc.x, y: rc.y };
    }
    if (here >= 0 && here < 6 && !(S.stats.opened & (1 << (here + 1))) && here + 1 < C.regions.length) {
      var bt = Math.max(0, Math.ceil(W.bossT[here]));
      return { id: 'wait', text: '대장 「' + C.mobs[C.regions[here].boss].name + '」 ' + (W.boss.state === 'warn' ? '곧 나타나요!' : Math.floor(bt / 60) + ':' + ('0' + bt % 60).slice(-2) + ' 뒤 등장 · 사냥하며 기다리기') };
    }
    return { id: 'hunt', text: 'Lv' + (S.lv + 1) + ' 까지 사냥 · ' + Math.floor(S.exp / C.expNeed(S.lv) * 100) + '%' };
  }
  // ---------- 던전 (v0.3 4단계): 필드 입구 → 따로 만든 작은 지도로 바꿔 들어감 ----------
  // 들어가면 WD(충돌·지형)를 던전 지도로 바꾸고, 나오면 월드로 되돌림. 월드 몬스터·전리품은 그대로 보관.
  var DGE = null;
  /** 던전 입구 목록 (지역마다 2곳 + 마을 서쪽 도전 던전 1곳). 시드가 같으면 늘 같은 자리 */
  function dgEntrances() {
    if (DGE) return DGE;
    var Wd = worldData(), D = C.dungeon, cols = Wd.cols, rows = Wd.rows, out = [], i, x, y;
    function open(ix, iy) { if (ix < 1 || iy < 1 || ix >= cols - 1 || iy >= rows - 1) return false; var j = iy * cols + ix; return Wd.T[j] < 10 && Wd.T[j] !== 3; }
    function roomy(ix, iy) { for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) if (!open(ix + ox, iy + oy)) return false; return true; }
    for (var ri = 0; ri < C.regions.length; ri++) {
      var cand = [], cp = Wd.camps[ri + 1];
      for (i = 0; i < Wd.T.length; i++) {
        if (Wd.R[i] !== ri || SAFE[i]) continue; x = i % cols; y = (i / cols) | 0;
        if (Math.hypot(x - cp.x, y - cp.y) < D.minCampD || !roomy(x, y)) continue;
        cand.push([G.world.hash(x, y, 77), x, y]);
      }
      cand.sort(function (a, b) { return a[0] - b[0]; });
      var got = 0;
      for (var k = 0; k < cand.length && got < D.perRegion; k++) {
        var c = cand[k], far = out.every(function (e) { return Math.hypot(e.tx - c[1], e.ty - c[2]) >= D.gap; });
        if (!far) continue;
        out.push({ kind: 'field', ri: ri, tx: c[1], ty: c[2], x: (c[1] + 0.5) * TS, y: (c[2] + 0.5) * TS, name: D.names[ri] + (got ? ' 2' : '') });
        got++;
      }
    }
    // 도전 던전: 마을 서쪽 (마을 바닥, 오늘의 보스 돌 반대편)
    var tw = C.town, best = null, bd = 1e9;
    for (y = tw.y - tw.r; y <= tw.y + tw.r; y++) for (x = tw.x - tw.r; x <= tw.x; x++) {
      i = y * cols + x; if (i < 0 || i >= Wd.T.length || Wd.R[i] !== Wd.TOWN || !roomy(x, y)) continue;
      var dd = Math.hypot(x - (tw.x - 6), y - (tw.y - 1)); if (dd < bd) { bd = dd; best = [x, y]; }
    }
    if (best) out.push({ kind: 'ch', ri: -1, tx: best[0], ty: best[1], x: (best[0] + 0.5) * TS, y: (best[1] + 0.5) * TS, name: D.ch.name });
    return (DGE = out);
  }
  function dgNear(W) {
    if (W.dg || W.arena || W.p.dead > 0) return -1;
    var E = dgEntrances();
    for (var i = 0; i < E.length; i++) if (dist(W.p.x, W.p.y, E[i].x, E[i].y) < 64) return i;
    return -1;
  }
  /** 쉬는 중이면 남은 초 (깨고 나오면 잠깐 닫힘) */
  function dgRest(W, ei) { var r = W.dgRest && W.dgRest[ei]; return r && r > W.t ? r - W.t : 0; }
  function dgTier(S, E) { return E.kind === 'ch' ? bestRegion(S) : E.ri; }
  /** 던전 지도: 3×3 칸에 뱀 모양으로 방을 늘어놓고 가운데끼리 곧은 통로로 잇기 */
  function genDungeon(seed, nRooms, ri) {
    var D = C.dungeon, SL = D.slot, N = D.grid, cols = N * SL + 4, rows = N * SL + 4, T = new Uint8Array(cols * rows), R = new Uint8Array(cols * rows), i;
    var r = seed >>> 0; function rnd() { r = (r + 0x6D2B79F5) | 0; var t = Math.imul(r ^ (r >>> 15), 1 | r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    for (i = 0; i < T.length; i++) { T[i] = 12; R[i] = ri; }
    var order = [];
    for (var gy = 0; gy < N; gy++) for (var gx0 = 0; gx0 < N; gx0++) order.push([gy % 2 ? N - 1 - gx0 : gx0, gy]);
    var flip = rnd() < 0.5, swap = rnd() < 0.5, mir = rnd() < 0.5;
    order = order.map(function (c) { var a = c[0], b = c[1]; if (swap) { var t = a; a = b; b = t; } if (flip) a = N - 1 - a; if (mir) b = N - 1 - b; return [a, b]; }).slice(0, nRooms);
    function carve(x0, y0, x1, y1) { for (var yy = Math.max(2, y0); yy <= Math.min(rows - 3, y1); yy++) for (var xx = Math.max(2, x0); xx <= Math.min(cols - 3, x1); xx++) T[yy * cols + xx] = 0; }
    var rooms = order.map(function (c) {
      var w = D.room[0] + Math.floor(rnd() * (D.room[1] - D.room[0] + 1)), h = D.room[0] + Math.floor(rnd() * (D.room[1] - D.room[0] + 1));
      var cx = 2 + c[0] * SL + (SL >> 1), cy = 2 + c[1] * SL + (SL >> 1), x0 = cx - (w >> 1), y0 = cy - (h >> 1);
      carve(x0, y0, x0 + w - 1, y0 + h - 1);
      return { tx0: x0, ty0: y0, w: w, h: h, cx: (cx + 0.5) * TS, cy: (cy + 0.5) * TS, tcx: cx, tcy: cy, x0: x0 * TS, y0: y0 * TS, x1: (x0 + w) * TS, y1: (y0 + h) * TS };
    });
    var hw = D.corr >> 1;
    for (i = 1; i < rooms.length; i++) { var a = rooms[i - 1], b = rooms[i]; carve(Math.min(a.tcx, b.tcx) - hw, Math.min(a.tcy, b.tcy) - hw, Math.max(a.tcx, b.tcx) + hw, Math.max(a.tcy, b.tcy) + hw); }
    // 바위 몇 개 (방 안 숨을 곳), 횃불 = 방 네 귀퉁이 벽
    var torches = [];
    rooms.forEach(function (rm, ri2) {
      if (ri2 > 0 && rnd() < 0.7) { var bx = rm.tx0 + 2 + Math.floor(rnd() * (rm.w - 4)), by = rm.ty0 + 2 + Math.floor(rnd() * (rm.h - 4)); if (Math.abs(bx - rm.tcx) + Math.abs(by - rm.tcy) > 2) T[by * cols + bx] = 12; }
      [[rm.x0 + 10, rm.y0 + 6], [rm.x1 - 10, rm.y0 + 6], [rm.x0 + 10, rm.y1 - 6], [rm.x1 - 10, rm.y1 - 6]].forEach(function (q, qi) { if ((qi + ri2) % 2 === 0 || ri2 === rooms.length - 1) torches.push({ x: q[0], y: q[1] }); });
    });
    for (i = 0; i < T.length; i++) { var x = i % cols, y = (i / cols) | 0; if (x < 2 || y < 2 || x >= cols - 2 || y >= rows - 2) T[i] = 13; }
    var cs = WC.chunk, ccols = Math.ceil(cols / cs), crows = Math.ceil(rows / cs), CH = []; for (i = 0; i < ccols * crows; i++) CH.push([]);
    return { id: 'dg' + seed, cols: cols, rows: rows, T: T, R: R, camps: [], chunk: cs, ccols: ccols, crows: crows, TOWN: 6, SAFE: new Uint8Array(cols * rows), CHW: CH, dungeon: true, rooms: rooms, torches: torches, ri: ri };
  }
  function useMap(m) { WD = m; SAFE = m.SAFE; CHW = m.CHW; }
  /** 던전 들어가기. 돌려줌 true/false */
  function enterDungeon(S, W, ei) {
    var E = dgEntrances()[ei], D = C.dungeon; if (!E || W.dg || W.arena || W.p.dead > 0) return false;
    if (E.kind === 'ch' && S.lv < D.ch.minLv) { W.ev.push({ k: 'dgNo', why: 'lv', lv: D.ch.minLv }); return false; }
    if (dgRest(W, ei) > 0) { W.ev.push({ k: 'dgNo', why: 'rest', t: dgRest(W, ei) }); return false; }
    var tier = dgTier(S, E), ch = E.kind === 'ch', seed = (W.rs ^ Math.imul(ei + 1, 2654435761) ^ (W.t * 1000 | 0)) >>> 0, map = genDungeon(seed, ch ? D.ch.rooms : D.rooms, tier), p = W.p;
    W.dg = { kind: E.kind, ei: ei, tier: tier, name: E.name, t: 0, limit: ch ? D.ch.time : 0, map: map, state: 'run', ret: { x: E.x, y: E.y + 50 },
      keep: { mobs: W.mobs, chunks: W.chunks, drops: W.drops, orbs: W.orbs, boss: W.boss.state === 'alive' ? W.boss.id : 0 }, bossId: 0, chest: null, exit: null, room: 0 };
    useMap(map); W.wd = map; W.mobs = []; W.chunks = {}; W.drops = []; W.orbs = []; W.zones = []; W.shots = []; W.eshots = []; W.spirits = W.spirits.filter(function () { return true; });
    if (W.boss.state === 'alive') { W.boss.state = 'wait'; W.bossT[W.boss.region] = C.boss.warn + 20; }
    var rm0 = map.rooms[0]; p.x = rm0.cx; p.y = rm0.cy; p.vx = p.vy = 0; p.dash = null; p.inv = 1.2;
    // 방마다 무리 (첫 방은 비움), 마지막 방 = 대장
    var rg = C.regions[tier], pk0 = W.pkN;
    map.rooms.forEach(function (rm, k) {
      rm.pk = W.pkN++;
      if (k === 0) return;
      if (k === map.rooms.length - 1) {
        var b = spawnMob(W, rg.boss, rm.cx, rm.cy - 20, { hp: D.boss.hp * (ch ? 1.3 : 1), atk: D.boss.atk, spd: 1 });
        b.dgBoss = true; b.ck = -1; b.room = k; b.region = tier; W.dg.bossId = b.id; return;
      }
      var n = D.perRoom[0] + Math.floor(rng(W) * (D.perRoom[1] - D.perRoom[0] + 1)) + (ch ? 2 : 0), el = rng(W) < D.eliteP + (ch ? 0.3 : 0) ? Math.floor(rng(W) * n) : -1;
      for (var j = 0; j < n; j++) {
        var mx = rm.x0 + 30 + rng(W) * (rm.x1 - rm.x0 - 60), my = rm.y0 + 30 + rng(W) * (rm.y1 - rm.y0 - 60);
        if (blockedAt(mx, my)) { mx = rm.cx; my = rm.cy; }
        var type = rg.mobs[pickW(rng(W), [0.42, 0.33, 0.25])], m = j === el ? makeElite(W, type, mx, my, null, tier) : spawnMob(W, type, mx, my, null);
        m.hp = m.max = Math.round(m.max * D.mob.hp); m.atk *= D.mob.atk;   // 던전 몬스터는 더 질김
        m.ck = -1; m.pk = rm.pk; m.room = k; m.region = tier;
      }
    });
    void pk0;
    W.ev.push({ k: 'dgEnter', name: E.name, kind: E.kind, tier: tier, rooms: map.rooms.length, limit: W.dg.limit });
    return true;
  }
  /** 던전 끝 (win: 출구로 나감 / 아니면 쓰러짐·시간·귀환) */
  function dgEnd(S, W, win, why) {
    var dg = W.dg; if (!dg) return;
    var Wd = worldData(), p = W.p;
    useMap(Wd); W.wd = Wd;
    W.mobs = dg.keep.mobs.filter(function (o) { return o.hp > 0 && (!o.boss || !dg.keep.boss); }); W.chunks = dg.keep.chunks; W.drops = dg.keep.drops; W.orbs = dg.keep.orbs;
    W.zones = []; W.shots = []; W.eshots = [];
    p.x = dg.ret.x; p.y = dg.ret.y; p.vx = p.vy = 0; p.dash = null; p.inv = Math.max(p.inv, 1.5); W.ckT = 0;
    S.stats.dgTry++;
    if (win) { S.stats.dgClear++; if (dg.kind === 'ch' && (!S.stats.chBest || dg.t < S.stats.chBest)) S.stats.chBest = Math.round(dg.t * 10) / 10; }
    W.dgRest = W.dgRest || {}; if (win) W.dgRest[dg.ei] = W.t + C.dungeon.rest;
    W.dg = null; W.reg = -3;
    W.ev.push({ k: 'dgEnd', win: !!win, why: why || (win ? 'win' : 'lose'), t: dg.t, name: dg.name, kind: dg.kind });
  }
  /** 상자 열기: 장비 n개 분수 + 골드·재료 (도전은 남은 시간만큼 더, 전설 확률 ↑) */
  function dgChest(S, W) {
    var dg = W.dg, D = C.dungeon, c = dg.chest; if (!c || c.open) return;
    c.open = true;
    var bonus = dg.kind === 'ch' ? Math.max(0, (dg.limit - dg.t) / dg.limit) : 0, gw = D.chest.grade.slice(); gw[3] += bonus * D.ch.legendBonus;
    var n = D.chest.n + (dg.kind === 'ch' ? 2 : 0), DS = C.gear.dropSlot, sk = Object.keys(DS), it0 = [];
    for (var i = 0; i < n; i++) {
      var sl = sk[pickW(rng(W), sk.map(function (k) { return DS[k]; }))], it = newItem(S, sl, dg.tier, pickW(rng(W), gw), function () { return rng(W); });
      dropAt(W, { x: c.x, y: c.y }, it, 1); it0.push(it.grade);
    }
    var g = Math.round(D.chest.gold * (dg.tier + 1) * (1 + bonus)), mt = D.chest.mats + (dg.kind === 'ch' ? 2 : 0);
    S.gold += g; S.mats += mt;
    dg.exit = { x: c.x, y: c.y + 70 };
    W.ev.push({ k: 'dgChest', x: c.x, y: c.y, gold: g, mats: mt, grades: it0 });
    if (rng(W) < 0.6) giveDoc(S, W, dg.tier);   // 격리 기록 문서 조각
  }
  function dgStep(S, W, dt) {
    var dg = W.dg, p = W.p; if (!dg) return;
    dg.t += dt;
    if (dg.limit && dg.t >= dg.limit && dg.state !== 'done') { dgEnd(S, W, false, 'time'); return; }
    // 지금 있는 방 = 가장 가까운 방 가운데
    var rooms = dg.map.rooms, bi = 0, bd = 1e9;
    rooms.forEach(function (rm, k) { var d = dist(p.x, p.y, rm.cx, rm.cy); if (d < bd) { bd = d; bi = k; } });
    dg.room = bi;
    // 방 정리 알림
    rooms.forEach(function (rm, k) {
      if (k === 0 || rm.clear) return;
      var left = 0; for (var j = 0; j < W.mobs.length; j++) if (W.mobs[j].room === k && W.mobs[j].hp > 0) left++;
      if (!left) { rm.clear = true; if (k < rooms.length - 1) W.ev.push({ k: 'dgRoom', i: k, n: rooms.length }); }
    });
    if (dg.state === 'run' && rooms[rooms.length - 1].clear) {
      dg.state = 'chest'; var lr = rooms[rooms.length - 1]; dg.chest = { x: lr.cx, y: lr.cy, open: false };
      W.ev.push({ k: 'dgBossDown', x: lr.cx, y: lr.cy });
    }
    if (dg.state === 'chest' && dg.chest && !dg.chest.open && dist(p.x, p.y, dg.chest.x, dg.chest.y) < 44) { dgChest(S, W); dg.state = 'exit'; }
    if (dg.state === 'exit' && dg.exit && dist(p.x, p.y, dg.exit.x, dg.exit.y) < 34 && W.drops.length === 0) { dg.state = 'done'; dgEnd(S, W, true); }
    else if (dg.state === 'exit' && dg.exit && dist(p.x, p.y, dg.exit.x, dg.exit.y) < 34) { dg.wait = (dg.wait || 0) + dt; if (dg.wait > 1.2) { dg.state = 'done'; dgEnd(S, W, true); } }
  }
  /** 던전 안 목표 (화면 한 줄 + 화살표) */
  function dgGoal(W) {
    var dg = W.dg, rooms = dg.map.rooms, tl = dg.limit ? ' · ⏳ ' + fmtT(Math.max(0, dg.limit - dg.t)) : ' · ' + fmtT(dg.t);
    if (dg.state === 'chest') return { id: 'dgChest', text: '보상 상자 열기' + tl, x: dg.chest.x, y: dg.chest.y };
    if (dg.state === 'exit') return { id: 'dgExit', text: '빛 나는 출구로 나가기' + tl, x: dg.exit.x, y: dg.exit.y };
    for (var k = 1; k < rooms.length; k++) if (!rooms[k].clear) {
      var tgt = null, bd = 1e9; W.mobs.forEach(function (o) { if (o.room === k && o.hp > 0) { var d = dist(o.x, o.y, W.p.x, W.p.y); if (d < bd) { bd = d; tgt = o; } } });
      var far = k > dg.room + 0 && dg.room < k ? rooms[Math.min(k, dg.room + 1)] : null;
      var to = far && dist(W.p.x, W.p.y, far.cx, far.cy) > 40 && dg.room < k ? far : tgt || rooms[k];
      return { id: 'dg', text: dg.name + (k === rooms.length - 1 ? ' · 대장 방!' : ' · 방 ' + k + '/' + (rooms.length - 1)) + tl, x: to.cx != null ? to.cx : to.x, y: to.cy != null ? to.cy : to.y };
    }
    return { id: 'dg', text: dg.name + tl };
  }
  function fmtT(s) { s = Math.ceil(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function campNear(W) { var n = nearestCamp(W.p.x, W.p.y); return n.d < 80 ? n.i : -1; }
  function stoneNear(W) { var s = stonePx(); return dist(W.p.x, W.p.y, s.x, s.y) < 90; }
  function saveFog(S, W) { S.fog = fogSave(W.fog); }

  G.core = {
    MD: MD, ult: ult, dodge: dodge, drink: drink, readScroll: readScroll, bagWeight: bagWeight, weightCap: weightCap, slotKey: slotKey, unequip: unequip, worldData: worldData, tileI: tileI, regionAt: regionAt, blockedAt: blockedAt, campPx: campPx, nearestCamp: nearestCamp, campNear: campNear,
    stonePx: stonePx, stoneNear: stoneNear, nextGoal: nextGoal, entrance: entrance, startDaily: startDaily, dailyReward: dailyReward, fogDims: fogDims, saveFog: saveFog,
    newChar: newChar, validate: validate, stats: stats, power: power, bestEnh: bestEnh, gearVal: gearVal, affOf: affOf, uniqOf: uniqOf, newItem: newItem, makeElite: makeElite, spawnMob: spawnMob, dgEntrances: dgEntrances, dgNear: dgNear, dgRest: dgRest, dgTier: dgTier, enterDungeon: enterDungeon, dgEnd: dgEnd, genDungeon: genDungeon, fmtT: fmtT, itemName: itemName, itemScore: itemScore,
    slots: slots, skillCd: skillCd, pickOptions: pickOptions, pendingPick: pendingPick, choose: choose, unlocked: unlocked, unlockLvOf: unlockLvOf, skillOf: skillOf, equipSkill: equipSkill, setVar: setVar,
    perksOf: perksOf, rankOf: rankOf, entOf: entOf, canCap: canCap, capChance: capChance, startCapture: startCapture, contain: contain, escapeMob: escapeMob, subdue: subdue, giveDoc: giveDoc,
    equip: equip, bagFull: bagFull, bagMove: bagMove, equipTo: equipTo, unequipTo: unequipTo, swapRings: swapRings, stashPut: stashPut, stashTake: stashTake, stashMove: stashMove, dropItem: dropItem, sellBB: sellBB, buyBack: buyBack, salvageOf: salvageOf, bulk: bulk, sortBag: sortBag, toggleLock: toggleLock, upgradeGain: upgradeGain, sell: sell, sellPrice: sellPrice, buy: buy, potPrice: potPrice, enhCost: enhCost, enhance: enhance, alertMax: alertMax, setAlert: setAlert, reroll: reroll,
    bestRegion: bestRegion, addExp: addExp, offline: offline,
    newWorld: newWorld, step: step, hitMob: hitMob, mobById: mobById, nearestMob: nearestMob, dailyInfo: dailyInfo, dailyScale: dailyScale, dist: dist
  };
})(typeof window !== 'undefined' ? window : globalThis);
