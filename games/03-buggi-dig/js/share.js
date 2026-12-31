/* 오늘의 지층 결과 공유 (v0.2): 이모지 격자 텍스트. 1번 share.js(그림 카드)와 달리 카톡에 가볍게 붙는 글자만.
 * 격자 = 구간 5줄(흙·모래·점토·암반·수정층) × 7칸: 그 구간에서 주운 보석 색(희귀 💎)을 앞에, 닿은 구간은 🟫, 못 간 구간은 ⬛.
 * 칸 위치·지나간 길·바위 배치는 넣지 않는다 (경로·맵 스포일러 없음). 날짜·주소는 넣는다.
 * 보내기: navigator.share({ text }) → 안 되면(또는 취소가 아닌 실패) 클립보드 복사 → 그것도 안 되면 숨은 textarea + execCommand. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  var GEM_EMOJI = ['🟥', '🟩', '🟨', '🟪', '⬜'];   // 루비·청록석·황옥·자수정·진주석 (config.gems 순서)

  function dateKo(d) { var a = d.split('-'); return a[0] + '. ' + (+a[1]) + '. ' + (+a[2]) + '.'; }

  /** run (끝난 판) → 공유 글. ok = 귀환 성공 */
  function text(run, date) {
    var ok = run.phase === 'done', rows = [], Z = C.zones.length, W = C.cols;
    for (var z = 0; z < Z; z++) {
      var reached = run.maxDepth >= z * C.zoneRows + 1, cells = [];
      if (reached) {
        var gs = run.bag.filter(function (b) { return b.z === z; });
        gs.sort(function (a, b) { return (b.g >= 100) - (a.g >= 100) || a.c - b.c; });
        gs.forEach(function (b) { if (cells.length < W) cells.push(b.g >= 100 ? '💎' : GEM_EMOJI[b.c]); });
      }
      while (cells.length < W) cells.push(reached ? '🟫' : '⬛');
      rows.push(cells.join(''));
    }
    var score = ok ? Math.round(G.core.bagTotal(run) * G.core.mult(run)) : 0;
    var head = G.daily && G.daily.isNewYear(date) ? '🎉 2027 첫 기록 · ' : '';   // 2027-01-01 하루만
    return head + '⛏ 버기 땅굴 탐험대 · 오늘의 지층 ' + dateKo(date) + '\n' + rows.join('\n') + '\n' +
      '깊이 ' + run.maxDepth + '행 · 귀환 ' + (ok ? '✅' : '❌') + ' · 세트 ×' + run.sets + '\n' +
      (ok ? '점수 ' + score + ' · 보석 ' + run.bag.length + '개' : '보석 ' + run.bag.length + '개를 들고 있었어요') + '\n' + C.daily.url;
  }

  function legacyCopy(s) {
    try {
      var ta = document.createElement('textarea');
      ta.value = s; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, s.length);
      var ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  /** 글 보내기. done(how) how = 'shared' | 'copied' | 'failed' | 'cancel' */
  function send(s, done) {
    done = done || function () {};
    function copy() {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(s).then(function () { done('copied'); }, function () { done(legacyCopy(s) ? 'copied' : 'failed'); });
      } else done(legacyCopy(s) ? 'copied' : 'failed');
    }
    if (navigator.share && !G.shareNoNative) {
      try {
        navigator.share({ text: s }).then(function () { done('shared'); }, function (e) { if (e && e.name === 'AbortError') done('cancel'); else copy(); });
        return;
      } catch (e) { /* 아래로 */ }
    }
    copy();
  }

  G.share = { text: text, send: send };
})(typeof window !== 'undefined' ? window : globalThis);
