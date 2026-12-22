/* 판 사이 규칙 (v0.3): 스테이지 열림·선택, 연습 보호막(첫 2판), 실패 보상(다음 1판에만).
 * 실패 인정 = 1:30 이상 버틴 판. 같은 스테이지 연속 실패 수(failStreak)로 보상 단계를 정하고, 클리어하면 초기화.
 *   1회: 시작 아이템 3택1(하트+1 / 시작 스킬 1개 / 자석)
 *   2회: + 🍀 럭키 재뽑기 2회
 *   3회+: + 응원 버프(받는 피해 −10%, 몬스터 HP −15%)
 *   복수대: 실패한 판에서 구출했던 친구 1명이 다음 판 처음부터 합류
 * 저장: failStreak {stage, n}, pendingItem {stage, tier, item, rerolls, cheer, revenge} — 다음 판 시작 때 쓰고 지운다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;
  var S = G.storage;

  var SKILL_IDS = ['multi', 'pierce', 'split', 'explode', 'damage', 'rate'];

  function unlocked() { return Math.max(1, Math.min(C.maxStage, S.getInt('stage') || 1)); }
  function selected() { var s = S.getInt('stageSel') || unlocked(); return Math.max(1, Math.min(unlocked(), s)); }
  function select(n) { n = Math.max(1, Math.min(unlocked(), n)); S.setInt('stageSel', n); return n; }

  /** 다음 판 옵션을 만들고, 쓴 선물은 지운다 */
  function startRun(lift) {
    var runs = S.getInt('runs');
    var pend = S.getJson('pendingItem');
    S.setJson('pendingItem', null);
    S.setInt('runs', runs + 1);
    var stage = selected();
    var o = { stage: stage, practice: runs < C.practiceRuns, lift: lift || 0 };
    if (pend && pend.tier > 0) {
      o.item = pend.item || null;
      o.rerolls = pend.rerolls || 0;
      o.cheer = !!pend.cheer;
      o.revenge = pend.revenge || null;
      o.gift = pend;
    }
    return o;
  }

  /** 시작 아이템 후보 3개 (스킬은 지금 정해서 보여 준다) */
  function giftChoices() {
    var sk = SKILL_IDS[Math.floor(Math.random() * SKILL_IDS.length)];
    return [
      { item: 'heart', icon: '♥', name: '하트 +1', desc: '시작 하트 6칸' },
      { item: 'skill:' + sk, icon: '★', name: G.world.CARDS[sk].names[0], desc: '시작 스킬 1개' },
      { item: 'magnet', icon: 'U', name: '자석', desc: '구슬이 쏙쏙' }
    ];
  }

  /** 판이 끝났을 때. 돌려주는 값: { cleared, counted, tier, gifts, unlockedNow } */
  function endRun(w, cleared) {
    var st = S.getJson('failStreak') || { stage: 0, n: 0 };
    var res = { cleared: cleared, counted: false, tier: 0, gifts: null, unlockedNow: 0, streak: 0 };
    if (cleared) {
      S.setJson('failStreak', { stage: w.stage, n: 0 });
      S.setJson('pendingItem', null);
      if (w.stage >= unlocked() && w.stage < C.maxStage) { S.setInt('stage', w.stage + 1); res.unlockedNow = w.stage + 1; S.setInt('stageSel', w.stage + 1); }
      return res;
    }
    if (w.t < C.failMinTime) { S.setJson('pendingItem', null); res.streak = st.stage === w.stage ? st.n : 0; return res; } // 1:30 전 패배: 보상 0
    var n = st.stage === w.stage ? st.n + 1 : 1;
    S.setJson('failStreak', { stage: w.stage, n: n });
    res.counted = true; res.tier = n; res.streak = n;
    res.gifts = giftChoices();
    var revenge = null;
    if (w.friends.length) revenge = w.friends[w.friends.length - 1].kind;
    else if (w.rescued > 0) revenge = 'buka';
    res.pending = { stage: w.stage, tier: n, item: res.gifts[0].item, rerolls: n >= 2 ? C.luckyRerolls : 0, cheer: n >= 3, revenge: revenge };
    S.setJson('pendingItem', res.pending);
    return res;
  }

  /** 선물 상자에서 아이템을 고름 */
  function chooseGift(res, i) {
    if (!res || !res.pending || !res.gifts[i]) return;
    res.pending.item = res.gifts[i].item;
    res.choice = i;
    S.setJson('pendingItem', res.pending);
  }

  G.meta = { unlocked: unlocked, selected: selected, select: select, startRun: startRun, endRun: endRun, chooseGift: chooseGift, giftChoices: giftChoices };
})();
