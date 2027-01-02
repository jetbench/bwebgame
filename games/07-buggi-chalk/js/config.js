/* 버기 분필길 수비대 — 모든 수치·팔레트·저장 키 (전역 G, 일반 script). 밸런스는 여기만 고친다.
 * 논리 화면 360×640 세로. 도화지(판) = field. 몹은 왼쪽 굴뚝(spawn)에서 나와 오른쪽 버기 집(home)으로 간다. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};

  G.CONFIG = {
    version: 'v0.3.3',
    hubUrl: '../../index.html',
    W: 360, H: 640,

    // 판 자리 (논리 좌표)
    field: { x: 0, y: 86, w: 360, h: 462 },
    spawn: { x: 30, y: 317 },          // 굴뚝 입구 = 길의 첫 점
    home: { x: 330, y: 317 },          // 버기 집 문 = 길의 끝
    bar: { y: 556 },                   // 아래 조작 줄 (44px 버튼)

    // 한 판
    waves: 6, hp: 3,
    drawSec: 6, drawSecFirst: 3,       // 그리기 단계 (탭으로 바로 시작 가능). 1웨이브는 짧게 (첫 처치 5초 안)
    rainAt: 3.0,                       // 진격 시작 뒤 이 초에 비가 내린다 (예고는 1웨이브 전부터)
    rainFrom: 2, rainFromFirst: 3,     // 비 오는 첫 웨이브 (처음 하는 사람의 첫 판은 3부터)
    rainTwoAt: 6,                      // 이 웨이브는 비가 두 곳
    rain: { r0: 40, r1: 56, marginX: 66, marginY: 54, keepSpawn: 30, keepHome: 40 },   // keep*: 굴뚝 입구·집 문에서 원 가장자리까지 최소 거리 (금지 구역)
    hpBonus: 5,                        // 점수 = 처치 수 + 남은 HP × 5 + 분필 절약
    chalkBonusK: 0.5,                  // (v0.3) 분필 절약 = 남은 분필 %(이 판에 받은 분필 전부 중 안 쓴 몫, core.savedPct) × 0.5
    wetR: 18, wetBoomR: 30,            // (v0.3) 비 얼룩 반경(「젖은 분필」 따끔) · 지워지는 순간 폭발 반경

    // 분필
    chalkK: 1.6,                       // 분필 = 화면 폭(360) × 1.6
    recharge: 0.4,                     // 웨이브마다 40% 충전 (최대까지)
    step: 6,                           // 길 점 간격 (재샘플)
    inputMin: 8,                       // 손가락이 8px 이상 움직여야 점 추가
    startR: 46,                        // 분필 끝(●)에서 이만큼 안에서 시작해야 이어 그린다
    joinR: 24,                         // 획 끝이 끊긴 뒤쪽 길과 이만큼 가까우면 이어 붙인다
    homeR: 26,                         // 집 문에 이만큼 가까우면 집까지 이어짐
    fingerLift: 34,                    // 터치: 그리는 점 = 손가락보다 34px 위 (손가락에 안 가림)
    rejoinR: 60,                       // 길을 다시 그으면 직진 몹이 이 거리 안 가장 가까운 길 점으로 돌아간다 (v0.2)

    // 크레용 (길 성질). 초록 금지(버기 색과 혼동)
    crayon: {
      w: { name: '흰 분필', color: '#FFFFFF', unlock: 1 },
      r: { name: '빨강', color: '#E0483E', unlock: 2, dps: 1.6 },      // 위를 지나는 몹에 초당 피해
      b: { name: '파랑', color: '#3D7FC2', unlock: 4, slow: 0.5 },     // 위를 지나는 몹 속도 × 0.5
      p: { name: '보라', color: '#8C5BB0' }                             // 빨강 × 파랑 교차: 피해 + 감속
    },
    mixReach: 2,                       // 교차점 앞뒤 2점(≈12px)이 보라가 된다

    // 포탑 (오려낸 별 스티커). 별 스티커 = 처음 2장(1장은 굴뚝 옆에 붙어 있음) + 웨이브 2·3·5 시작에 1장씩 (모두 5장)
    turretStart: 2, turretGain: [0, 1, 1, 0, 1, 0],
    saveStar: { at: 0.5, max: 2 },     // (v0.3) 웨이브 끝에 분필 통이 50% 이상 남았으면 별 +1 (판마다 2장까지) = 짧은 길 보상
    turretNear: 48, turretOffPath: 15, turretGap: 28,
    turrets: {
      basic: { name: '반짝 별', range: 68, rate: 0.5, dmg: 1, speed: 300, splash: 0, size: 13, color: '#FFC94D' },
      big: { name: '큰 별', range: 84, rate: 1.6, dmg: 3, speed: 200, splash: 26, size: 16, color: '#F48FB1' }
    },
    starter: { x: 64, y: 282, type: 'basic' },

    // 몹 (연필 낙서)
    mobs: {
      round: { name: '동그라미 낙서', hp: 4, speed: 34, r: 11 },
      zig: { name: '지그재그 낙서', hp: 3, speed: 56, r: 10, hop: true }   // hop: 접힌 길을 폴짝 건너뜀 (v0.3)
    },
    hurry: { L0: 600, k: 0.6, max: 1.85 },   // (v0.3) 서두름: 길이 600 넘는 만큼 낙서 속도 × (1 + 0.6 × 넘은 비율), 최대 1.85 (봇: 긴 길만 이기던 것 → 길 3종 격차 10%p)
    hop: { r: 48, gain: 120, max: 2, speed: 1.6 },   // (v0.3) 폴짝: 길 점에서 r 안, 길로 gain 이상 앞선 점으로 (낙서마다 max 번, 건너는 동안 속도 ×speed)
    hpPerWave: [0, 2, 6, 11, 13, 13],   // 웨이브마다 체력 + (v0.3: 6웨이브 벽 완화 — 4·5웨이브를 올리고 6웨이브는 5와 같게. 평범 길 패배 중 6웨이브 97% → 37%)
    waveMobs: [4, 7, 10, 12, 15, 18],
    zigShare: [0, 0.2, 0.3, 0.4, 0.45, 0.5],
    spawnGap: [1.1, 0.9, 0.85, 0.75, 0.7, 0.62],
    firstHpK: 0.7,                        // 처음 하는 사람 첫 판: hpPerWave × 이 값 (v0.3: 0.9 → 0.7, 처음 봇 평범 길 클리어 19% → 62%)
    firstMobHp: 1,                      // 1웨이브 첫 몹은 약하게 (첫 처치 5초 안)

    // 화면
    ui: {
      paper: '#FBF6EA', paperLine: '#E9DFC8', pencil: '#3A3530', ink: '#10151c', cream: '#fff6e5',
      desk: '#C9A97A', desk2: '#B8955F', shadow: '#5B6B80', eraser: '#E8B4B8', gold: '#FFC94D', bad: '#E0483E', good: '#2F8F5B'
    },
    shakeMax: 1, shakeMs: 120,          // v0.2: 기본 「약하게」 1px (켜기/끄기 토글은 그대로)
    // (v0.3.2 스프린트 #22) 공용 손맛 shared/feel.js: 포탑 명중 흰 번쩍임 80ms, 큰 처치(큰 별 또는 연속 bigCombo번째) 히트스톱 50ms (상한 60ms, 입력 안 막음)
    feel: { flashSec: 0.08, stopBig: 0.05, stopMax: 0.06, bigCombo: 4 },

    // 3택1 강화 (v0.2): 이 웨이브가 끝나면 카드 3장(축마다 1장, 시드 난수). 시스템형 = 판 전체에 바로
    pickAfter: [2, 4],
    // (v0.3) num = 카드 가운데 큰 숫자(20px 굵게), desc = 12px 최대 3줄. num2·desc2 = 같은 공격 카드 두 번째(효과 70%)
    picks: {
      atk: [
        { id: 'rapid', name: '반짝 연사', num: '+6%', desc: '모든 별이 더 빨리 쏴요', num2: '+4%', desc2: '한 번 더! 효과는 70%', icon: 'rapid' },
        { id: 'hot', name: '화끈 빨강', num: '+30%', desc: '빨강·보라 길 피해', num2: '+21%', desc2: '한 번 더! 효과는 70%', icon: 'flame' },
        { id: 'scope', name: '멀리 보는 별', num: '+6%', desc: '모든 별 사거리', num2: '+4%', desc2: '한 번 더! 효과는 70%', icon: 'scope' }
      ],
      path: [
        { id: 'long', name: '긴 분필', num: '+40%', desc: '분필 통 · 바로 채움 빨강 길 피해 +20%', icon: 'chalk' },
        { id: 'eraser', name: '지우개 하나 더', num: '×2', desc: '되돌리기 웨이브마다 2번', icon: 'eraser' },
        { id: 'refill', name: '분필 상자', num: '70%', desc: '웨이브 충전 40% → 70%', icon: 'box' }
      ],
      rain: [
        { id: 'umbrella', name: '작은 우산', num: '−40%', desc: '비 원이 작아져요', icon: 'umbrella' },
        { id: 'bucket', name: '물받이', num: '170%', desc: '비가 지운 분필 돌려받기 + 별 스티커 1장', icon: 'bucket' },
        { id: 'puddle', name: '물웅덩이', num: '6초', desc: '비 온 뒤 낙서가 느릿', icon: 'puddle' },
        { id: 'wetchalk', name: '젖은 분필', num: '펑!', desc: '비가 지운 칸이 터지고 얼룩이 따끔', icon: 'wet' }
      ]
    },
    pickFx: { rapid: 0.94, hot: 1.3, scope: 1.06, again: 0.7, long: 1.4, longRed: 1.2, eraser: 2, refill: 0.7, umbrella: 0.6, bucket: 1.7, bucketStar: 1, puddle: 6, puddleSlow: 0.5, wetBoom: 3, wetDps: 2 },   // v0.3 봇으로 맞춤
    masterVolume: 0.5,

    // 오늘의 비 예보 (KST 데일리)
    daily: { salt: 'buggi-chalk-daily:', kstOffsetMin: 540, url: 'https://jetbench.github.io/bwebgame/games/07-buggi-chalk/' },

    // 저장 키 (접두사 buggi7_, 여기 한곳에서만)
    keys: {
      best: 'buggi7_best',
      mute: 'buggi7_mute',       // '1' = 끔
      shake: 'buggi7_shake',     // 'on' | 'off'
      onboard: 'buggi7_onboard', // '1' = 첫 판을 끝냄 (그 뒤로는 웨이브 2부터 비)
      daily: 'buggi7_daily'      // 오늘의 비 예보 {date, done, best, tries, win, rec, off} — v0.3: off = 첫 판(공식) {live, score, win, rec}
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
