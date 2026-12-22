/* 판 사이 규칙 (v0.3): 스테이지 열림·선택, 연습 보호막(첫 2판).
 * 실패 보상은 없다 (주인 결정 2026-12-22: 하트가 생겼으니 잘 피하는 게 실력). 실패 화면은 패배 이유·결과·다시 하기뿐. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;
  var S = G.storage;

  function unlocked() { return Math.max(1, Math.min(C.maxStage, S.getInt('stage') || 1)); }
  function selected() { var s = S.getInt('stageSel') || unlocked(); return Math.max(1, Math.min(unlocked(), s)); }
  function select(n) { n = Math.max(1, Math.min(unlocked(), n)); S.setInt('stageSel', n); return n; }

  /** 다음 판 옵션 */
  function startRun(lift) {
    var runs = S.getInt('runs');
    S.setInt('runs', runs + 1);
    return { stage: selected(), practice: runs < C.practiceRuns, lift: lift || 0 };
  }

  /** 판이 끝났을 때. 돌려주는 값: { cleared, unlockedNow } */
  function endRun(w, cleared) {
    var res = { cleared: cleared, unlockedNow: 0 };
    if (cleared && w.stage >= unlocked() && w.stage < C.maxStage) { S.setInt('stage', w.stage + 1); res.unlockedNow = w.stage + 1; S.setInt('stageSel', w.stage + 1); }
    return res;
  }

  G.meta = { unlocked: unlocked, selected: selected, select: select, startRun: startRun, endRun: endRun };
})();
