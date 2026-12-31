/* 저장 안전장치 (v0.2, DOM 없음 → Node 봇 tools/bot-sim.js --save-test 도 그대로 쓴다).
 * 저장 칸 2개: save(마지막 궤도) · prev(그 앞의 「버틸 수 있던」 궤도, 도착한 궤도가 막다른 저장일 때만 남김).
 * 칸 하나 = Sim 상태 JSON + 덧붙인 값 retry(이 저장으로 다시 한 횟수) · died(이 저장 뒤에 죽었음) · viable(다음 구간을 버틸 수 있나).
 *  (a) 같은 저장에서 죽은 뒤 다시하기는 최대 3번 → 그 뒤에 또 죽으면 그 칸을 지운다
 *  (b) 불러올 때마다 rng 를 다시 섞는다 → 같은 사건이 그대로 되풀이되지 않음
 *  (d) v0.2.1: 이어하기로 불러오거나 출발하면 칸에 live(진행 중) 표시 → 새로고침 뒤 그 칸을 다시 불러오면 다시하기 1번 차감
 *      (사건 재섞기로 3번 제한을 우회하지 못하게). 다 쓴 칸(0번 남음)은 더 깎지 않고, 다음 죽음에서 지운다(4번째 죽음 삭제 규칙 그대로).
 *  (c) 도착 저장 때 다음 구간 예상 소모(사건 뺌)를 이번 궤도 작업을 다 써도 못 버티면 경고 + 이전 궤도 저장 1개 보존
 * st = { get(key) → 객체|null, set(key, 객체), del(key) } (화면은 storage.js, 봇은 메모리 지도) */
(function () {
  'use strict';
  var SV = window.SV, Sim = SV.Sim, K = SV.KEYS;
  var MAX_RETRY = 3;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  /** rng 다시 섞기 (salt = 아무 32비트 수, 화면은 Math.random) */
  function reseed(s, salt) {
    var x = (s.rng ^ (salt >>> 0)) | 0;
    x = Math.imul(x ^ (x >>> 16), 0x85EBCA6B); x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35); x ^= x >>> 16;
    s.rng = (x | 0) || 1;
    return s;
  }

  /** 이번 궤도에서 쓸 수 있는 작업을 골라 하면 다음 구간(깨어서 또는 동면)을 버틸 수 있나. 사건은 뺀 예상 */
  function okNow(s) {
    var fa = Sim.forecast(s, false);
    if (!fa || !fa.short.length) return true;
    if (Sim.canSleep(s)) { var fs = Sim.forecast(s, true); if (fs && !fs.short.length) return true; }
    return false;
  }
  function viable(s) {
    if (s.phase !== 'orbit' || s.stop >= SV.STOPS.length - 1) return { ok: true, short: [] };
    var fa = Sim.forecast(s, false);
    if (!fa) return { ok: true, short: [] };
    if (okNow(s)) return { ok: true, short: [] };
    // 작업 조합 (작업 시간 만큼, 각각 한 번) 을 모두 해 본다 + 구급 상자
    var ids = ['capsule', 'hull', 'harvest', 'solar', 'msg', 'rest'], n = ids.length, w = s.work;
    for (var mask = 1; mask < (1 << n); mask++) {
      var cnt = 0; for (var b = 0; b < n; b++) if (mask & (1 << b)) cnt++;
      if (cnt > w) continue;
      var t = clone(s);
      for (var i = 0; i < n; i++) if (mask & (1 << i)) Sim.doWork(t, ids[i]);
      while (t.medkit > 0 && t.res.hp < 80) Sim.useMedkit(t);
      if (t.phase === 'orbit' && okNow(t)) return { ok: true, short: [] };
    }
    return { ok: false, short: fa.short };
  }

  function meta(rec) { return rec ? { stop: rec.stop, day: rec.day, retry: rec.retry || 0, left: MAX_RETRY - (rec.retry || 0), died: !!rec.died, live: !!rec.live, viable: rec.viable !== false } : null; }

  /** 궤도 도착: 저장. 반환 {ok, short:[자원], prev: meta|null} */
  function onArrive(st, s) {
    var v = viable(s), cur = st.get(K.save);
    var rec = clone(s); rec.retry = 0; rec.died = false; rec.live = false; rec.viable = v.ok;
    if (v.ok) st.del(K.prev);
    else if (cur && cur.viable !== false && cur.stop < s.stop) { var p = clone(cur); p.died = false; st.set(K.prev, p); }
    st.set(K.save, rec);
    return { ok: v.ok, short: v.short, prev: meta(st.get(K.prev)) };
  }

  /** 죽음 (한 판에 한 번). 칸마다 died 표시, 다시하기를 다 쓴 칸은 지움. 반환 {save, prev, removed:[칸]} */
  function onDeath(st) {
    var out = { save: null, prev: null, removed: [] };
    ['save', 'prev'].forEach(function (slot) {
      var rec = st.get(K[slot]); if (!rec) return;
      if ((rec.retry || 0) >= MAX_RETRY) { st.del(K[slot]); out.removed.push(slot); return; }
      rec.died = true; st.set(K[slot], rec); out[slot] = meta(rec);
    });
    return out;
  }

  /** 불러오기: 죽은 뒤거나 진행 중(live)이던 칸이면 retry +1 (상한 MAX_RETRY). 불러온 칸은 live. rng 다시 섞음. 반환 Sim 상태 (덧붙인 값 뺌) | null */
  function load(st, slot, salt) {
    var rec = st.get(K[slot]); if (!rec) return null;
    if (rec.died || rec.live) rec.retry = Math.min(MAX_RETRY, (rec.retry || 0) + 1);
    rec.died = false; rec.live = true; st.set(K[slot], rec);
    var s = clone(rec); delete s.retry; delete s.died; delete s.viable; delete s.live;
    reseed(s, salt === undefined ? 0x2545F491 : salt);
    // 이전 궤도로 돌아가면 그 뒤 막다른 저장은 필요 없다
    if (slot === 'prev') { var p = clone(rec); st.set(K.save, p); st.del(K.prev); }
    return s;
  }
  /** 마지막 저장에서 출발함 → 진행 중 표시 (이미 표시면 그대로) */
  function markLive(st) { var rec = st.get(K.save); if (rec && !rec.live) { rec.live = true; st.set(K.save, rec); } }
  function info(st) { return { save: meta(st.get(K.save)), prev: meta(st.get(K.prev)) }; }
  function clear(st) { st.del(K.save); st.del(K.prev); }

  SV.Save = { MAX_RETRY: MAX_RETRY, reseed: reseed, viable: viable, onArrive: onArrive, onDeath: onDeath, load: load, markLive: markLive, info: info, clear: clear };
})();
