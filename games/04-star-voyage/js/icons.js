/* 자원 아이콘 (v0.2): 이모지 대신 SVG. 24 그리드, 외곽선 #10151C 2px, 자원 색 채움. 자원 7종 + 캡슐 = 8종.
 * (v0.3) 정비 작업 6종(a_capsule·a_hull·a_harvest·a_msg·a_solar·a_rest)도 같은 규칙으로. 나머지 이모지는 다음 범위.
 * 색은 fill 속성에 직접 → 강제 다크 모드(color-scheme: dark 선언)에서도 그대로.
 * SV.icon(k, px) → <svg> 문자열 (모르는 k 면 ''). */
(function () {
  'use strict';
  var SV = window.SV, INK = '#10151C';
  var COL = { o2: '#7fd6ff', water: '#4f9dff', food: '#ffb347', power: '#ffe14d', hull: '#b9c3d6', hp: '#ff6b8a', mind: '#d59bff', capsule: '#9b8cff',
    a_capsule: '#9b8cff', a_hull: '#b9c3d6', a_harvest: '#6dd67a', a_msg: '#7fd6ff', a_solar: '#ffd34d', a_rest: '#ff8fa8' };
  var A = ' stroke="' + INK + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
  function f(k) { return ' fill="' + COL[k] + '"' + A; }
  var BODY = {
    // 산소: 큰 방울 + 작은 방울
    o2: '<circle cx="10" cy="14" r="7"' + f('o2') + '/><circle cx="18" cy="6.5" r="3.5"' + f('o2') + '/><path d="M7 11.5a3.5 3.5 0 0 1 3-2" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
    // 물: 물방울
    water: '<path d="M12 2.5C12 2.5 5 10.5 5 15a7 7 0 0 0 14 0C19 10.5 12 2.5 12 2.5Z"' + f('water') + '/><path d="M8.6 15.2a3.4 3.4 0 0 0 2.4 3.2" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
    // 식량: 당근
    food: '<path d="M14.5 5.5L21 2.8M14.5 5.5L19.5 8.5M14.5 5.5L16 1.5" fill="none"' + A + '/><path d="M3.5 21L10.5 7.5Q14 5 16.5 7.5Q19 10 16.5 13.5Z"' + f('food') + '/><path d="M9 13l2 1.5M7 17l2 1.2" fill="none" stroke="' + INK + '" stroke-width="1.4" stroke-linecap="round"/>',
    // 전력: 번개
    power: '<path d="M13.5 2L5 13.5H11L9.5 22L19 9.5H13Z"' + f('power') + '/>',
    // 선체: 방패
    hull: '<path d="M12 2.5L20 5.5V11.5C20 16.5 16.5 20 12 21.5C7.5 20 4 16.5 4 11.5V5.5Z"' + f('hull') + '/><path d="M12 6v12" fill="none" stroke="' + INK + '" stroke-width="1.4"/>',
    // 체력: 하트
    hp: '<path d="M12 20.5C5 15.5 2.5 12 2.5 8.5A4.5 4.5 0 0 1 12 6.5A4.5 4.5 0 0 1 21.5 8.5C21.5 12 19 15.5 12 20.5Z"' + f('hp') + '/>',
    // 마음: 웃는 얼굴
    mind: '<circle cx="12" cy="12" r="9"' + f('mind') + '/><circle cx="9" cy="10" r="1.3" fill="' + INK + '"/><circle cx="15" cy="10" r="1.3" fill="' + INK + '"/><path d="M8.5 14a4 4 0 0 0 7 0" fill="none"' + A + '/>',
    // 캡슐: 동면 캡슐 (둥근 통 + 창)
    capsule: '<rect x="2.5" y="7" width="19" height="10" rx="5"' + f('capsule') + '/><path d="M8 9.8h8a2.2 2.2 0 0 1 0 4.4H8a2.2 2.2 0 0 1 0-4.4Z" fill="#e8f4ff"' + A + ' stroke-width="1.4"/>',
    // ── 정비 작업 6종 (v0.3) ──
    // 동면 캡슐 정비: 캡슐 + 작은 렌치 표시(별)
    a_capsule: '<rect x="2" y="9" width="17" height="9" rx="4.5"' + f('a_capsule') + '/><path d="M6.5 11.8h8a1.7 1.7 0 0 1 0 3.4h-8a1.7 1.7 0 0 1 0-3.4Z" fill="#e8f4ff"' + A + ' stroke-width="1.4"/><path d="M19 2.5l1 2.3 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3Z" fill="#ffe14d"' + A + ' stroke-width="1.4"/>',
    // 선체 수리: 렌치
    a_hull: '<path d="M14.5 3.2a5 5 0 0 0-4.6 6.6L3.4 16.3a2.1 2.1 0 0 0 3 3l6.5-6.5a5 5 0 0 0 6.6-4.6l-3 3-2.8-.7-.7-2.8Z"' + f('a_hull') + '/>',
    // 수경재배: 새싹 + 화분
    a_harvest: '<path d="M12 13V8.5M12 9.5C12 6 9.5 4 5.5 4 5.5 7.5 8 9.5 12 9.5ZM12 8.5C12 5.5 14.5 3 18.5 3 18.5 6.5 16 8.5 12 8.5Z"' + f('a_harvest') + '/><path d="M6.5 13h11l-1.6 8H8.1Z" fill="#c98a5a"' + A + '/>',
    // 지구에 메시지: 접시 안테나 + 전파
    a_msg: '<path d="M4 9.5a8 8 0 0 0 10.5 10.5Z"' + f('a_msg') + '/><path d="M9.2 14.8l4-4M7 21h6" fill="none"' + A + '/><circle cx="13.6" cy="10.4" r="1.4" fill="' + INK + '"/><path d="M16 5.5a4.5 4.5 0 0 1 2.5 2.5M17.2 2.5a8 8 0 0 1 4.3 4.3" fill="none"' + A + '/>',
    // 태양전지 충전: 해 + 빛살
    a_solar: '<circle cx="12" cy="12" r="5"' + f('a_solar') + '/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" fill="none"' + A + '/>',
    // 운동과 휴식: 아령
    a_rest: '<rect x="1.8" y="8" width="4" height="8" rx="1.3"' + f('a_rest') + '/><rect x="18.2" y="8" width="4" height="8" rx="1.3"' + f('a_rest') + '/><rect x="5.8" y="6.5" width="3" height="11" rx="1.2"' + f('a_rest') + '/><rect x="15.2" y="6.5" width="3" height="11" rx="1.2"' + f('a_rest') + '/><path d="M8.8 12h6.4" fill="none"' + A + ' stroke-width="2.6"/>'
  };
  SV.ICON_COL = COL;
  SV.icon = function (k, px) {
    if (!BODY[k]) return '';
    px = px || 14;
    return '<svg class="ri" viewBox="0 0 24 24" width="' + px + '" height="' + px + '" aria-hidden="true">' + BODY[k] + '</svg>';
  };
})();
