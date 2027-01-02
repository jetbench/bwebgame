/* 버기 별길 항해 — 데이터 (행성·항로·위기 카드·동료). 일반 script, 전역 window.SV.
 * 행성 수치: NASA Planetary Fact Sheet (nssdc.gsfc.nasa.gov/planetary/factsheet) 와 NASA Solar System Exploration 값. 출처·설명은 docs/star-voyage-facts.md.
 * Node 봇(tools/bot-sim.js)도 이 파일을 그대로 읽는다 → DOM/캔버스 접근 금지. */
(function () {
  'use strict';
  var SV = window.SV = window.SV || {};

  SV.VERSION = 'v0.3.1';
  SV.KEYS = { save: 'buggi4_save', prev: 'buggi4_prev', dex: 'buggi4_dex', crew: 'buggi4_crew', shake: 'buggi4_shake', mute: 'buggi4_mute', best: 'buggi4_best', seen: 'buggi4_seen', stickers: 'buggi4_stickers' };

  /* 하루 자원 변화 (0~100 눈금). 봇으로 맞춘 값 — docs/star-voyage-bot-report.md */
  SV.RATES = {
    awake: { o2: -0.16, water: -0.15, food: -0.40, power: -0.30, mind: -0.18 },
    asleep: { o2: -0.012, water: -0.010, food: -0.018, power: -0.052, mind: 0, hp: -0.004 },
    o2Gen: 0.04,        // 산소 발생기(물 전기분해), 전력 있을 때
    hydro: 0.07,        // 수경재배, 전력·물 있을 때 (깨어 있을 때만 돌봄)
    rtg: 0.06,          // 원자력 전지(RTG): 태양과 거리 상관없이 늘 조금
    solar: 0.30,        // 태양전지: 0.30 / (거리 AU)^2  ← 실제 원리 (빛 세기는 거리 제곱에 반비례)
    starveHp: 0.35      // 산소·물·식량 중 하나가 15 아래면 체력이 하루 이만큼 줄어요
  };
  SV.SLEEP = { power: 40, food: 30, capsule: 50, wear: 22, wearRobot: 11 };
  SV.WORK_PER_ORBIT = 3;
  /* 자원 경고 2단계 (v0.2): 30 이하 주의(노랑 #FFCF4D, 2초 호흡) · 15 이하 위험(빨강 #FF5A6E 2px, 살짝 맥동 + 「!」 + 경고음 1번) */
  SV.WARN = { caution: 30, danger: 15 };
  /* (v0.3) 위기 컷인: 자원이 20 이하로 처음 떨어질 때 (항해당 자원별 1번) */
  SV.CRISIS = 20;

  /* 도감 12칸. g = 지구 중력 배수, temp = 평균 온도(°C). mode = 탐험 방식 */
  SV.BODIES = {
    earth: {
      name: '지구', en: 'Earth', type: '행성', au: 1.0,
      dia: '12,756 km', g: 1.00, temp: 15, atm: '질소 78% · 산소 21%', day: '24시간', year: '365일', moons: '1개',
      fact: '표면에 액체 물 바다가 있고, 생명이 사는 것이 확인된 유일한 행성이에요.',
      quiz: { q: '지구 공기에서 가장 많은 기체는?', a: ['질소', '산소', '이산화탄소'] },
      col: ['#2d6cdf', '#5fb0ff', '#3f9a54'], sky: ['#3d8bff', '#bfe3ff'], ground: ['#4c8c4a', '#2f5e33'],
      mode: null
    },
    moon: {
      name: '달', en: 'Moon', type: '지구의 위성', au: 1.0,
      dia: '3,475 km', g: 0.17, temp: -20, atm: '거의 없음 (진공에 가까움)', day: '약 29.5일', year: '지구 둘레 27.3일', moons: '없음',
      fact: '바람이 없어서 1969년 우주인의 발자국이 지금도 그대로 남아 있을 거예요.',
      quiz: { q: '달에서 힘껏 뛰면 어떻게 될까?', a: ['지구보다 약 6배 높이 뛴다', '지구와 똑같다', '지구보다 낮게 뛴다'] },
      col: ['#a9a9b0', '#d8d8dc', '#7d7d86'], sky: ['#000000', '#05060c'], ground: ['#9b9ba3', '#6d6d76'],
      mode: 'walk', wind: 0, hazard: 'none', sky_obj: 'earth',
      samples: { name: '극지방 얼음', icon: '🧊', fx: { water: 5 } },
      why: '달 극지방의 늘 그늘진 크레이터 바닥에는 얼음이 있어요(2009년 탐사선이 확인).'
    },
    mars: {
      name: '화성', en: 'Mars', type: '행성', au: 1.52,
      dia: '6,792 km', g: 0.38, temp: -65, atm: '이산화탄소 95% (공기가 지구의 1%도 안 될 만큼 옅음)', day: '24시간 37분', year: '687일', moons: '2개 (포보스·데이모스)',
      fact: '태양계에서 가장 높은 화산 올림푸스산(약 22km)이 있어요. 에베레스트산의 약 2.5배예요!',
      quiz: { q: '화성 땅이 붉게 보이는 까닭은?', a: ['흙 속의 철이 녹슬어서', '땅이 뜨거워서', '용암이 흘러서'] },
      col: ['#c1440e', '#e27b4a', '#8a3210'], sky: ['#c99a6b', '#f0cfa4'], ground: ['#b5532d', '#7a3418'],
      mode: 'rover', wind: 1, hazard: 'dust',
      samples: { name: '얼음 섞인 흙', icon: '🪨', fx: { water: 3, o2: 3 } },
      why: '화성 공기의 이산화탄소에서 산소를 뽑는 실험(MOXIE)이 2021년 화성에서 성공했어요.'
    },
    ceres: {
      name: '세레스', en: 'Ceres', type: '왜소행성 (소행성대)', au: 2.77,
      dia: '약 940 km', g: 0.03, temp: -105, atm: '거의 없음', day: '9시간', year: '4.6년', moons: '없음',
      fact: '소행성대에서 가장 큰 천체예요. 크레이터 속 하얀 점은 소금(탄산나트륨)이에요.',
      quiz: { q: '세레스는 무엇으로 분류될까?', a: ['왜소행성', '별(항성)', '혜성'] },
      col: ['#6f6c68', '#9a958e', '#4a4846'], sky: ['#000000', '#07070a'], ground: ['#5d5a56', '#3a3836'],
      mode: 'jetpack', wind: 0, hazard: 'none',
      samples: { name: '얼음 광물', icon: '💎', fx: { water: 3, hull: 4 } },
      why: '세레스 속에는 얼음과 물을 머금은 광물이 많아요.'
    },
    jupiter: {
      name: '목성', en: 'Jupiter', type: '가스 행성', au: 5.20,
      dia: '142,984 km (지구의 11배)', g: 2.36, temp: -110, atm: '수소 90% · 헬륨 10%', day: '9시간 56분', year: '11.9년', moons: '95개 (2023년 기준)',
      fact: '대적점은 지구보다 큰 폭풍이에요. 150년 넘게 관측되고 있어요.',
      quiz: { q: '목성을 이루는 가장 많은 기체는?', a: ['수소', '산소', '질소'] },
      col: ['#c9a27e', '#e8d3b5', '#a0704c'], sky: ['#c79a6b', '#f3dcbc'], ground: null,
      mode: 'fly', gas: true, wind: 1, hazard: 'storm',
      samples: { name: '구름 관찰', icon: '🌀', fx: { mind: 5 } },
      why: '목성은 딛고 설 땅이 없는 가스 행성이라, 착륙 대신 대기 위를 날며 관찰해요.'
    },
    europa: {
      name: '유로파', en: 'Europa', type: '목성의 위성', au: 5.20,
      dia: '3,122 km', g: 0.13, temp: -160, atm: '아주 옅은 산소', day: '3.5일 (목성을 한 바퀴 도는 시간과 같아요)', year: '11.9년 (목성과 함께)', moons: '없음',
      fact: '두꺼운 얼음 밑에 지구 바다를 모두 합친 것의 약 2배나 되는 물이 있을 수 있어요.',
      quiz: { q: '유로파 얼음 밑에 있다고 생각되는 것은?', a: ['액체 물 바다', '용암 호수', '모래 사막'] },
      col: ['#e9dcc6', '#f7efe1', '#b9865e'], sky: ['#000000', '#0a0b14'], ground: ['#e8e2d6', '#b9b1a3'],
      mode: 'walk', ice: true, wind: 0, hazard: 'plume', sky_obj: 'jupiter',
      samples: { name: '깨끗한 얼음', icon: '🧊', fx: { water: 5, o2: 2 } },
      why: '얼음을 녹여 물을 얻고, 물을 전기로 나누면 산소도 얻을 수 있어요.'
    },
    saturn: {
      name: '토성', en: 'Saturn', type: '가스 행성', au: 9.58,
      dia: '120,536 km', g: 0.92, temp: -140, atm: '수소 96% · 헬륨 3%', day: '10시간 42분', year: '29.4년', moons: '146개 (2023년 기준)',
      fact: '밀도가 물보다 낮아요. 아주 큰 욕조가 있다면 둥둥 뜰 거예요. 고리는 얼음 알갱이로 되어 있어요.',
      quiz: { q: '토성 고리는 주로 무엇으로 되어 있을까?', a: ['얼음 알갱이', '금속 판', '불꽃'] },
      col: ['#d8c08a', '#f0e2b6', '#b39456'], sky: ['#d4b77f', '#f6e8c4'], ground: null,
      mode: 'fly', gas: true, wind: 1, hazard: 'storm',
      samples: { name: '구름 관찰', icon: '🌀', fx: { mind: 5 } },
      why: '토성도 땅이 없는 가스 행성이라 대기 위를 날며 관찰해요.'
    },
    titan: {
      name: '타이탄', en: 'Titan', type: '토성의 위성', au: 9.58,
      dia: '5,150 km', g: 0.14, temp: -179, atm: '질소 95% · 메탄 5% (지구보다 1.5배 짙음)', day: '16일', year: '29.4년 (토성과 함께)', moons: '없음',
      fact: '지구 말고 표면에 액체 호수가 있는 유일한 곳이에요! 다만 물이 아니라 메탄·에탄 호수예요.',
      quiz: { q: '타이탄의 호수를 채운 액체는?', a: ['메탄·에탄', '물', '녹은 철'] },
      col: ['#d9a046', '#f0c477', '#a86e22'], sky: ['#c88a35', '#f1c27a'], ground: ['#6b4a2a', '#3e2a17'],
      mode: 'glide', wind: 1, hazard: 'rain',
      samples: { name: '메탄 얼음', icon: '🔥', fx: { power: 6 } },
      why: '공기가 짙고 중력이 약해서, 사람이 날개를 달고 퍼덕이면 날 수 있을 정도예요.'
    },
    uranus: {
      name: '천왕성', en: 'Uranus', type: '얼음 거대 행성', au: 19.2,
      dia: '51,118 km', g: 0.89, temp: -195, atm: '수소 83% · 헬륨 15% · 메탄 2%', day: '17시간 14분', year: '84년', moons: '28개 (2024년 기준)',
      fact: '옆으로 누운 채(약 98도) 태양 둘레를 돌아요. 메탄이 붉은빛을 흡수해서 청록색으로 보여요.',
      quiz: { q: '천왕성이 청록색으로 보이는 까닭은?', a: ['메탄이 붉은빛을 흡수해서', '바다가 있어서', '나무가 많아서'] },
      col: ['#9fe3e8', '#c9f3f3', '#6fc0cc'], sky: ['#7fd0da', '#cff6f6'], ground: null,
      mode: 'fly', gas: true, wind: 1, hazard: 'storm',
      samples: { name: '구름 관찰', icon: '🌀', fx: { mind: 5 } },
      why: '천왕성은 가스와 얼음으로 된 행성이라 대기 위를 날며 관찰해요.'
    },
    neptune: {
      name: '해왕성', en: 'Neptune', type: '얼음 거대 행성', au: 30.1,
      dia: '49,528 km', g: 1.12, temp: -200, atm: '수소 80% · 헬륨 19% · 메탄 1.5%', day: '16시간 6분', year: '165년', moons: '16개 (2024년 기준)',
      fact: '태양계에서 바람이 가장 센 곳이에요. 시속 2,000km가 넘는 바람이 불어요.',
      quiz: { q: '해왕성의 바람은 어떨까?', a: ['태양계에서 가장 세다', '바람이 전혀 없다', '지구와 같다'] },
      col: ['#3d5fd6', '#6f8cf0', '#22348a'], sky: ['#3456c8', '#9fb5ff'], ground: null,
      mode: 'fly', gas: true, wind: 2, hazard: 'storm',
      samples: { name: '구름 관찰', icon: '🌀', fx: { mind: 5 } },
      why: '해왕성도 땅이 없는 행성이라 대기 위를 날며 관찰해요.'
    },
    pluto: {
      name: '명왕성', en: 'Pluto', type: '왜소행성 (카이퍼대)', au: 39.5,
      dia: '2,376 km', g: 0.07, temp: -225, atm: '아주 옅은 질소·메탄', day: '6.4일', year: '248년', moons: '5개',
      fact: '하트 모양 평원(스푸트니크 평원)은 얼어붙은 질소로 되어 있어요. 2006년부터 왜소행성으로 분류돼요.',
      quiz: { q: '명왕성은 지금 무엇으로 분류될까?', a: ['왜소행성', '행성', '달(위성)'] },
      col: ['#d8bfa3', '#f2e3cf', '#8f6a4f'], sky: ['#000000', '#0b0a12'], ground: ['#e9dccb', '#b39b84'],
      mode: 'walk', ice: true, wind: 0, hazard: 'none', sky_obj: 'charon',
      samples: { name: '질소 얼음', icon: '❄️', fx: { water: 3, mind: 3 } },
      why: '명왕성 땅은 질소·메탄·물이 꽁꽁 언 얼음이에요.'
    },
    helio: {
      name: '태양권 끝', en: 'Heliopause', type: '태양 바람이 끝나는 경계', au: 120,
      dia: '태양에서 약 120 AU', g: null, temp: null, atm: '태양에서 나온 바람(태양풍)과 별 사이 바람이 만나는 경계', day: '-', year: '-', moons: '-',
      fact: '보이저 1호가 2012년, 보이저 2호가 2018년에 이 경계를 지났어요. 빛으로도 약 16시간 넘게 걸리는 거리예요.',
      quiz: { q: '태양권 끝을 처음 지난 탐사선은?', a: ['보이저 1호', '아폴로 11호', '허블 우주망원경'] },
      col: ['#7a6cff', '#c3b8ff', '#2a2266'], sky: ['#05040f', '#1a1440'], ground: null, mode: null
    }
  };
  SV.DEX_ORDER = ['earth', 'moon', 'mars', 'ceres', 'jupiter', 'europa', 'saturn', 'titan', 'uranus', 'neptune', 'pluto', 'helio'];

  /* 항로. legDays/legAU = 앞 정거장에서 여기까지. AU 는 태양에서 거리 차이(행성이 한 줄로 늘어섰을 때 대략값).
   * 일수는 버기 우주선(상상 속 빠른 엔진) 기준 — 실제 탐사선은 더 오래 걸려요 (보이저 1호는 태양권 끝까지 35년). */
  SV.STOPS = [
    { id: 'earth', name: '지구', bodies: ['earth'], au: 1.0 },
    { id: 'moon', name: '달', bodies: ['moon'], au: 1.0, legDays: 3, legAU: 0.0026, steps: 1, km: '약 38만 km' },
    { id: 'mars', name: '화성', bodies: ['mars'], au: 1.52, legDays: 100, legAU: 0.52, steps: 3 },
    { id: 'ceres', name: '세레스', bodies: ['ceres'], au: 2.77, legDays: 140, legAU: 1.25, steps: 3 },
    { id: 'jupiter', name: '목성', bodies: ['jupiter', 'europa'], au: 5.20, legDays: 220, legAU: 2.43, steps: 4 },
    { id: 'saturn', name: '토성', bodies: ['saturn', 'titan'], au: 9.58, legDays: 330, legAU: 4.38, steps: 4 },
    { id: 'uranus', name: '천왕성', bodies: ['uranus'], au: 19.2, legDays: 560, legAU: 9.6, steps: 4 },
    { id: 'neptune', name: '해왕성', bodies: ['neptune'], au: 30.1, legDays: 620, legAU: 10.9, steps: 4 },
    { id: 'pluto', name: '명왕성', bodies: ['pluto'], au: 39.5, legDays: 560, legAU: 9.4, steps: 4 },
    { id: 'helio', name: '태양권 끝', bodies: ['helio'], au: 120, legDays: 1500, legAU: 80.5, steps: 5 }
  ];

  /* 관측 순간 6종 (v0.3 「깨어서 보는 우주」): 깨어서 그 구간(to = 도착 정거장 번호, step = 몇 번째 칸)을 지날 때만 만나요. 동면으로 건너뛰면 놓쳐요.
   * 자리 = 테스터 조건: 깨어 있어도 살아남는 구간(지구~세레스) 또는 동면에서 깨어 다시 출발한 첫 칸(세레스·목성 출발).
   * 늘 동면하는 사람도 지구→달(동면 불가, 3일)의 혜성 1장은 만나요 — 첫 1분 안에 「관측 순간」을 배우게. 출처는 docs/star-voyage-facts.md
   * 탭하면 항해 일지 스티커(buggi4_stickers, 영구). 자원 보상 없음 — 본 순간 그대로 획득 */
  SV.OBS = [
    { id: 'comet', to: 1, step: 1, icon: '☄️', name: '혜성 꼬리', where: '지구 → 달',
      text: '창밖으로 꼬리가 두 갈래인 혜성이 지나가요! 하나는 휘어진 노란 먼지 꼬리, 하나는 곧은 파란 꼬리예요.',
      fact: '혜성 꼬리는 늘 태양 반대쪽을 향해요. 먼지 꼬리는 햇빛이 미는 힘에 휘고, 파란 이온 꼬리는 태양풍에 곧게 밀려요.' },
    { id: 'dust', to: 3, step: 1, icon: '🌪️', name: '화성 먼지 폭풍', where: '화성 출발 첫 칸',
      text: '뒤돌아본 화성이 주황빛 먼지 구름에 덮여 가고 있어요. 행성 전체가 뿌옇게 보여요!',
      fact: '화성 먼지 폭풍은 몇 주 만에 행성 전체를 덮기도 해요. 2018년 큰 먼지 폭풍이 햇빛을 가려 태양전지 탐사차 오퍼튜니티가 잠들었어요.' },
    { id: 'belt', to: 3, step: 2, icon: '✨', name: '소행성대 반짝임', where: '화성 → 세레스',
      text: '멀리서 작은 빛점들이 깜빡깜빡해요. 빙글빙글 도는 소행성이 햇빛을 반사해요.',
      fact: '울퉁불퉁한 소행성은 돌면서 햇빛을 받는 면이 바뀌어 밝기가 오르내려요. 그 깜빡임(광도 곡선)으로 도는 빠르기와 모양을 알아내요. 실제 소행성대는 서로 아주 멀리 떨어져 있어요.' },
    { id: 'ida', to: 3, step: 3, icon: '🥔', name: '달을 가진 소행성', where: '화성 → 세레스',
      text: '감자 모양 소행성 옆에 아주 작은 돌멩이가 붙어 다녀요. 소행성의 달이에요!',
      fact: '1993년 갈릴레오 탐사선이 소행성 이다(길이 약 60 km) 둘레를 도는 작은 달 닥틸(약 1.4 km)을 찍었어요. 처음 확인된 소행성의 위성이에요.' },
    { id: 'aurora', to: 4, step: 1, icon: '🌌', name: '목성 오로라', where: '세레스 출발 첫 칸',
      text: '망원경 속 목성의 극지방에 푸른빛 고리가 일렁여요. 지구보다 훨씬 큰 오로라예요!',
      fact: '목성 오로라는 태양계에서 가장 강해요. 위성 이오의 화산에서 나온 알갱이가 목성의 강한 자기장을 따라 극으로 떨어지며 빛나요. 허블 망원경이 자외선으로 찍었어요.' },
    { id: 'plume', to: 5, step: 1, icon: '⛲', name: '유로파 얼음 분수', where: '목성 출발 첫 칸',
      text: '유로파 가장자리에서 하얀 물기둥이 우주로 솟구쳐요! 얼음 밑 바다의 물일지도 몰라요.',
      fact: '허블 망원경은 2012·2016년에 유로파에서 수증기 기둥으로 보이는 것을 찍었고, 2019년 켁 망원경이 수증기를 확인했어요. 얼음 밑 바다를 알아낼 단서예요.' }
  ];

  /* 깨어서 갈 때 고르는 항로 칸 */
  SV.NODES = {
    normal: { name: '일반 항로', icon: '➜', desc: '보통 거리, 가끔 사건', mult: 1.0, ev: 0.55 },
    short: { name: '지름길', icon: '⚡', desc: '빨리 가지만 사건이 꼭 생겨요', mult: 0.7, ev: 1.0 },
    salvage: { name: '떠도는 보급 상자', icon: '📦', desc: '조금 돌아가며 물자를 주워요', mult: 1.15, ev: 0.35 },
    calm: { name: '고요한 구역', icon: '✨', desc: '돌아가지만 별이 예뻐 마음이 편해요', mult: 1.2, ev: 0.2 }
  };

  SV.RES = [
    { k: 'o2', name: '산소', icon: '🫧', col: '#7fd6ff' },
    { k: 'water', name: '물', icon: '💧', col: '#4f9dff' },
    { k: 'food', name: '식량', icon: '🥕', col: '#ffb347' },
    { k: 'power', name: '전력', icon: '⚡', col: '#ffe14d' },
    { k: 'hull', name: '선체', icon: '🛡️', col: '#b9c3d6' },
    { k: 'hp', name: '체력', icon: '❤️', col: '#ff6b8a' },
    { k: 'mind', name: '마음', icon: '💗', col: '#d59bff' }
  ];
  SV.RES_NAME = { o2: '산소', water: '물', food: '식량', power: '전력', hull: '선체', hp: '체력', mind: '마음', capsule: '캡슐', medkit: '구급 상자', days: '항해 일수' };

  /* 자원이 0이 됐을 때 결말 (실패 보상 없음) */
  SV.ENDINGS = {
    o2: { title: '산소가 다 떨어졌어요', text: '숨 쉴 공기가 없어 버기는 비상 귀환 신호를 보냈어요.', why: '사람은 산소 없이 몇 분밖에 버티지 못해요. 그래서 우주선은 물을 전기로 나눠 산소를 만들어요.' },
    water: { title: '물이 다 떨어졌어요', text: '목이 너무 말라 항해를 이어갈 수 없었어요.', why: '사람은 물 없이 며칠밖에 못 버텨요. 우주선은 땀과 소변까지 걸러 물을 다시 써요.' },
    food: { title: '식량이 다 떨어졌어요', text: '배가 고파 힘이 나지 않아요. 버기는 항해를 멈췄어요.', why: '먼 우주에는 가게가 없어요. 수경재배로 직접 길러 먹어야 해요.' },
    power: { title: '전력이 끊겼어요', text: '생명 유지 장치가 멈춰 우주선이 조용해졌어요.', why: '태양에서 멀어질수록 빛이 약해져 태양전지가 전기를 거의 못 만들어요(거리²에 반비례).' },
    hull: { title: '선체가 버티지 못했어요', text: '여기저기 금이 가서 더는 날 수 없었어요.', why: '우주에선 작은 알갱이도 엄청 빨라서 부딪히면 큰 구멍이 나요.' },
    hp: { title: '버기가 너무 지쳤어요', text: '몸이 아파 긴급 구조선을 기다리기로 했어요.', why: '우주에선 방사선·무중력 때문에 몸 관리가 아주 중요해요.' },
    mind: { title: '너무 외로웠어요', text: '혼자인 게 너무 쓸쓸해서 버기는 지구로 돌아가기로 했어요.', why: '오랜 우주 생활에선 마음 건강도 몸만큼 중요해요. 우주인도 가족과 영상 통화를 해요.' }
  };

  /* 동료 (게임 속 상상 캐릭터, 오리지널) */
  SV.CREW = {
    nutri: {
      name: '너트리', role: '정비 로봇', imagined: true,
      how: '화성 기지(상상)의 구조 신호에 응답하고 구급 상자 속 부품으로 고쳐 주면 합류',
      passive: '정비·수리 효과 1.5배, 동면 캡슐 닳는 양 절반',
      hello: '삐빅! 고쳐 줘서 고마워. 이제부터 내가 공구 담당이야!'
    },
    muri: {
      name: '뮤리', role: '유로파 바다 친구', imagined: true,
      how: '유로파를 스캔한 뒤 탐험에서 얼음 틈 신호를 찾으면 만나요',
      passive: '외로움으로 마음이 줄어드는 속도 절반, 동면에서 깨면 마음 +8',
      hello: '(얼음 틈에서 빛이 반짝반짝) …같이 가도 돼? 바다 밖이 궁금했어.'
    }
  };

  /* 궤도 작업 (궤도마다 작업 시간 3, 각 작업은 궤도마다 한 번) */
  SV.ACTIONS = {
    capsule: { name: '동면 캡슐 정비', icon: '🛏️', fx: { capsule: 30, power: -5 }, robot: true, why: '캡슐은 체온과 숨을 낮춰 몸이 에너지를 덜 쓰게 하는 장치예요(지금도 연구 중).' },
    hull: { name: '선체 수리', icon: '🔧', fx: { hull: 20, power: -5 }, robot: true, why: '얇은 판을 여러 겹 띄워 붙이면(휘플 방패) 작은 알갱이가 첫 판에서 부서져요.' },
    harvest: { name: '수경재배 돌보기', icon: '🌱', fx: { food: 12, water: -3, o2: 2 }, why: '식물은 빛·물·이산화탄소로 양분을 만들고(광합성) 산소도 내놓아요.' },
    msg: { name: '지구에 메시지', icon: '📡', fx: { mind: 14, power: -2 }, why: '전파는 빛의 속도로 가요. 태양~지구 거리(1 AU)를 가는 데 약 8.3분 걸려요.' },
    solar: { name: '태양전지 충전', icon: '☀️', fx: { power: 0 }, why: '빛의 세기는 거리의 제곱에 반비례해요. 태양에서 2배 멀면 빛은 1/4!' },
    rest: { name: '운동과 휴식', icon: '🏋️', fx: { hp: 15, food: -3 }, why: '무중력에선 근육·뼈가 약해져서 우주인은 매일 약 2시간 운동해요.' }
  };

  /* 위기 카드. min/max = 도착지 정거장 번호 범위. opt: t 글, fx 효과, game 미니게임(점수 0~1), fail = (1-점수)만큼 더해지는 효과, need 필요 자원, why 과학 한 줄 */
  SV.CARDS = [
    { id: 'meteor', icon: '☄️', title: '유성체 무리', min: 1, max: 9, w: 1.3,
      text: '반짝이는 작은 돌 알갱이 무리가 우주선 쪽으로 몰려와요!',
      opts: [
        { t: '방어막 켜고 막기', game: 'meteor', fx: { power: -4 }, fail: { hull: -22 }, need: { power: 6 }, why: '우주의 작은 알갱이는 초속 수십 km로 날아서, 모래알만 해도 총알보다 세게 부딪혀요.' },
        { t: '배를 돌려 좁은 쪽으로 받기', fx: { hull: -9 }, why: '부딪히는 면이 좁을수록 알갱이에 맞을 확률이 줄어요.' }
      ] },
    { id: 'fire', icon: '🔥', title: '실험실 화재', min: 1, max: 9, w: 1.1,
      text: '전선이 타면서 실험실에 불이 붙었어요! 무중력이라 불꽃이 공처럼 동그래요.',
      opts: [
        { t: '소화기 들고 끄기', game: 'fire', fx: { o2: -2 }, fail: { hull: -12, o2: -8, hp: -8 }, why: '불은 연료·열·산소 셋이 다 있어야 타요. 무중력에선 뜨거운 공기가 위로 안 올라가 불꽃이 둥글어요.' },
        { t: '그 구역 산소 차단', fx: { o2: -12, power: -2 }, why: '산소를 빼면 불이 숨을 못 쉬어 꺼져요. 대신 그 방 공기는 잃어요.' }
      ] },
    { id: 'hydro', icon: '🥀', title: '수경재배 고장', min: 1, max: 9, w: 1.1,
      text: '물 펌프가 멈춰 채소들이 시들어 가요. 이대로면 식량이 부족해져요!',
      opts: [
        { t: '펌프 고치기', game: 'fix', fx: { power: -3 }, fail: { food: -16 }, why: '식물은 빛·물·이산화탄소로 양분을 만들어요. 물이 끊기면 뿌리가 바로 말라요.' },
        { t: '망가진 칸은 포기하기', fx: { food: -12, o2: -2 }, why: '우주선의 식물은 음식이면서 산소 공장이라, 잃으면 둘 다 줄어요.' }
      ] },
    { id: 'flare', icon: '🌞', title: '태양 플레어', min: 1, max: 5, w: 1.0,
      text: '태양 표면이 크게 번쩍였어요! 빠른 입자(방사선)가 곧 도착해요.',
      opts: [
        { t: '물탱크 차폐실로 대피', fx: { mind: -5, food: -2 }, why: '물은 방사선을 잘 막아요. 그래서 우주선은 물탱크로 쉼터를 감싸기도 해요.' },
        { t: '하던 일 계속하기', fx: { hp: -16 }, why: '방사선 입자는 몸속 세포를 다치게 할 수 있어서 피하는 게 좋아요.' }
      ] },
    { id: 'leak', icon: '💨', title: '산소 누출', min: 1, max: 9, w: 1.1,
      text: '쉬익… 벽 어딘가에서 공기가 새는 소리가 나요!',
      opts: [
        { t: '구멍 찾아 때우기', game: 'fix', fx: { o2: -3 }, fail: { o2: -13, hull: -5 }, why: '우주는 공기가 없는 진공이라 안쪽 공기가 작은 구멍으로도 빨려 나가요.' },
        { t: '그 방 문 닫기', fx: { o2: -11 }, why: '문을 닫으면 새는 곳이 막혀요. 대신 그 방에 있던 공기는 잃어요.' }
      ] },
    { id: 'water', icon: '🚰', title: '정수기 고장', min: 1, max: 9, w: 1.0,
      text: '물을 다시 쓰게 해 주는 정수기 필터가 막혔어요.',
      opts: [
        { t: '필터 고치기', game: 'fix', fx: { power: -3 }, fail: { water: -15 }, why: '국제우주정거장은 땀과 소변까지 걸러 물의 약 98%를 다시 써요.' },
        { t: '예비 물 꺼내 쓰기', fx: { water: -12 }, why: '물을 다시 쓰지 못하면 아껴 둔 물이 빨리 줄어요.' }
      ] },
    { id: 'comms', icon: '📵', title: '통신 두절', min: 2, max: 9, w: 1.0,
      text: '지구와 연락이 끊겼어요. 조용한 우주선이 쓸쓸해요.',
      opts: [
        { t: '안테나 다시 맞추기', fx: { power: -6, mind: 6 }, need: { power: 8 }, why: '멀어질수록 전파가 약해져서 큰 안테나를 지구 쪽으로 정확히 맞춰야 해요.' },
        { t: '일기 쓰며 기다리기', fx: { mind: -7 }, why: '태양이 지구와 우주선 사이를 가리면 몇 주씩 통신이 끊기기도 해요(실제 화성 탐사선도 겪어요).' }
      ] },
    { id: 'debris', icon: '🛰️', title: '우주 쓰레기', min: 1, max: 2, w: 1.4,
      text: '부서진 옛 인공위성 조각들이 빙글빙글 떠다녀요.',
      opts: [
        { t: '요리조리 피하기', game: 'meteor', fx: { power: -3 }, fail: { hull: -16 }, need: { power: 5 }, why: '지구 둘레에는 10cm보다 큰 우주 쓰레기만 3만 개 넘게 돌고 있어요.' },
        { t: '그물로 조각 줍기', fx: { hull: -6, capsule: 12 }, why: '버려진 부품도 고쳐 쓰면 쓸모 있어요. 실제로 우주 쓰레기 청소 기술을 시험하고 있어요.' }
      ] },
    { id: 'engine', icon: '🌡️', title: '엔진 과열', min: 1, max: 9, w: 1.0,
      text: '엔진 온도계가 빨간색이에요! 열을 빼내야 해요.',
      opts: [
        { t: '냉각수 돌리기', fx: { water: -8 }, why: '우주엔 공기가 없어 바람으로 식힐 수 없어요. 물이 열을 옮기고 방열판이 열을 빛(적외선)으로 내보내요.' },
        { t: '배관 손보기', game: 'fix', fx: { power: -3 }, fail: { hull: -11 }, why: '열을 옮기는 관이 막히면 열이 한곳에 쌓여요.' },
        { t: '엔진 잠시 끄기', fx: { days: 12 }, why: '쉬는 동안 열은 방열판으로 천천히 빠져나가요. 대신 항해가 길어져요.' }
      ] },
    { id: 'capsule', icon: '🛏️', title: '캡슐 오작동', min: 2, max: 9, w: 0.9,
      text: '동면 캡슐에서 삐삐 경고음이 울려요. 회로가 이상해요.',
      opts: [
        { t: '회로 고치기', game: 'fix', fx: { power: -4 }, fail: { capsule: -26 }, why: '동면 캡슐은 체온·숨·심장 박동을 낮춰 몸이 에너지를 적게 쓰게 해요(아직 연구 중인 기술).' },
        { t: '나중에 고치기', fx: { capsule: -15 }, why: '고장 난 채로 두면 캡슐이 점점 닳아요.' }
      ] },
    { id: 'signal', icon: '📶', title: '이상한 신호', min: 2, max: 9, w: 0.9,
      text: '삐- 삐- 삐- 아주 규칙적인 전파가 들려와요. 누구지?',
      opts: [
        { t: '신호 분석하기', fx: { power: -5, mind: 10 }, need: { power: 7 }, why: '이런 신호는 대부분 펄서라는 별이 보내요. 펄서는 등대처럼 빙글 돌며 규칙적으로 전파를 내요.' },
        { t: '그냥 지나가기', fx: { mind: -2 }, why: '우주에는 별·은하가 내는 자연 전파가 가득해요.' }
      ] },
    { id: 'comet', icon: '🌠', title: '혜성 꼬리 통과', min: 2, max: 9, w: 1.0,
      text: '긴 꼬리를 단 혜성이 지나가요. 꼬리 속에 얼음 알갱이가 반짝여요!',
      opts: [
        { t: '얼음 알갱이 모으기', fx: { water: 14, hull: -5 }, why: '혜성 꼬리는 태양열에 녹은 얼음·먼지가 태양풍에 밀린 거예요. 그래서 꼬리는 늘 태양 반대쪽을 향해요.' },
        { t: '꼬리를 피해 돌아가기', fx: { days: 8 }, why: '꼬리 속 먼지도 빠르게 움직여 선체를 긁을 수 있어요.' }
      ] },
    { id: 'muscle', icon: '💪', title: '근육이 약해졌어요', min: 2, max: 9, w: 0.9,
      text: '오래 떠다녔더니 다리에 힘이 잘 안 들어가요.',
      opts: [
        { t: '러닝머신 2시간', fx: { food: -4, hp: 6 }, why: '무중력에선 뼈와 근육을 덜 써서 약해져요. 우주정거장 우주인도 매일 약 2시간 운동해요.' },
        { t: '오늘은 쉬기', fx: { hp: -8 }, why: '안 쓰는 근육은 금방 줄어들어요.' }
      ] },
    { id: 'asteroid', icon: '🪨', title: '소행성 가까이', min: 3, max: 4, w: 1.3,
      text: '감자 모양 소행성이 천천히 돌며 지나가요. 금속이 반짝여요.',
      opts: [
        { t: '팔을 뻗어 광물 캐기', fx: { power: -4, hull: 10 }, need: { power: 6 }, why: '소행성에는 철·니켈 같은 금속이 많아서 선체 수리 재료가 돼요.' },
        { t: '구경만 하고 지나가기', fx: {}, why: '실제 소행성대는 텅 비어서, 소행성끼리 보통 수십만~수백만 km 떨어져 있어요.' }
      ] },
    { id: 'homesick', icon: '🏠', title: '지구가 그리워요', min: 3, max: 9, w: 0.8,
      text: '창밖의 지구가 점처럼 작아졌어요. 집 생각이 나요.',
      opts: [
        { t: '창밖 지구 사진 찍기', fx: { mind: 5, power: -1 }, why: '보이저 1호도 64억 km 밖에서 지구를 찍었어요. 「창백한 푸른 점」이라 불러요.' },
        { t: '바쁘게 일하며 잊기', fx: { mind: -6, hull: 4 }, why: '할 일이 있으면 시간이 빨리 가지만, 마음도 돌봐야 해요.' }
      ] }
  ];

  /* 자는 동안 생긴 일 (동면에서 깨면 1~2장) */
  SV.SLEEP_CARDS = [
    { id: 'sl_scratch', icon: '☄️', title: '자는 동안 선체에 긁힌 자국', text: '깨어 보니 창밖 선체에 작은 운석이 긁고 간 자국이 있어요.',
      opts: [
        { t: '바로 때우기', game: 'fix', fx: { power: -3 }, fail: { hull: -12 }, why: '동면 중에도 우주선은 아주 빠르게 날아서 작은 알갱이와 부딪혀요.' },
        { t: '테이프로 대충 막기', fx: { hull: -8 }, why: '작은 금도 압력 때문에 점점 커질 수 있어요.' }
      ] },
    { id: 'sl_plants', icon: '🥀', title: '시든 채소', text: '돌봐 줄 사람이 잠들어 있어서 수경재배 채소가 시들었어요.',
      opts: [
        { t: '물 주고 살려 보기', fx: { water: -5, food: -2 }, why: '식물도 물·빛이 꾸준해야 자라요.' },
        { t: '뽑고 새로 심기', fx: { food: -8 }, why: '새로 심으면 다시 자랄 때까지 시간이 걸려요.' }
      ] },
    { id: 'sl_frost', icon: '❄️', title: '꽁꽁 언 창문', text: '태양에서 멀어져 우주선 안이 추워졌어요. 창문에 서리가 꼈어요.',
      opts: [
        { t: '히터 켜기', fx: { power: -6 }, need: { power: 8 }, why: '태양에서 멀수록 햇빛이 약해 우주선이 식어요.' },
        { t: '두꺼운 옷 껴입기', fx: { hp: -4, mind: -3 }, why: '추위는 몸을 지치게 해요.' }
      ] },
    { id: 'sl_heavy', icon: '😴', title: '몸이 무거워요', text: '아주 오래 잤더니 팔다리가 뻣뻣해요.',
      opts: [
        { t: '천천히 스트레칭', fx: { food: -3, hp: 4 }, why: '오래 누워 있으면 근육과 뼈가 약해져서 천천히 풀어 줘야 해요.' },
        { t: '바로 일어나기', fx: { hp: -6 }, why: '갑자기 움직이면 어지럽고 다치기 쉬워요.' }
      ] },
    { id: 'sl_ice', icon: '🧊', title: '선체에 붙은 얼음', text: '자는 동안 얼음 덩어리가 선체에 달라붙었어요.',
      opts: [
        { t: '녹여서 물로 쓰기', fx: { water: 10, power: -4 }, need: { power: 6 }, why: '태양계 바깥쪽에는 얼음이 아주 많아요. 녹이면 귀한 물이 돼요.' },
        { t: '떼어 버리기', fx: {}, why: '얼음이 붙어 있으면 우주선이 무거워져요.' }
      ] },
    { id: 'sl_msg', icon: '💌', title: '쌓인 메시지', text: '자는 동안 지구에서 보낸 메시지가 잔뜩 와 있어요!',
      opts: [
        { t: '하나하나 다 읽기', fx: { mind: 10 }, why: '멀리 있을수록 메시지가 오는 데 오래 걸려요. 명왕성까지는 빛으로 5시간이 넘어요.' },
        { t: '나중에 읽기', fx: { mind: 3 }, why: '반가운 소식은 언제 읽어도 힘이 돼요.' }
      ] }
  ];
})();
