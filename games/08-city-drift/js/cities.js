/* 도시 데이터 (새 도시 = 이 배열에 하나 추가). 실제 지도·타일을 쓰지 않은 오리지널 코스 — 그 도시 「느낌」만.
 * corners: 닫힌 코스의 꼭짓점 [x, y, 반지름, {w: 폭, tag: 구간}] — 그 꼭짓점에서 다음 꼭짓점까지 구간 성질. 코너는 원호로 깎는다(track.js).
 *   tag: street(기본) · riverside(강변) · bridge(다리: 양옆 물, 난간·가로등) · alley(골목: 좁고 낮은 집) · elevated(고가: 도시가 발밑)
 * grounds: 바닥 영역 [{kind: water|park|plaza, poly:[[x,y]..]}] — 그 안엔 건물 없음.
 * weather: day | night | rain (코스마다 하나 고정). map: 세계 지도(오리지널 그림) 위 자리 [경도, 위도].
 * medals (v0.2 카트 손맛으로 다시 잼): 타임 어택 2바퀴 목표(초) [동, 은, 금] · 드리프트 챌린지 목표(점) — 봇 분포(솜씨 0~1 고르게)에서 동 80% · 은 45% · 금 15% 가 되게 (docs/bot/city-drift-bot.json).
 * aiK: AI 코너 속도 배율 (v0.3 단계형 부스트 기준 봇 레이스 1등 25~40% 가 되게 도시마다 — 서울 0.88 · 도쿄 0.73 · 뉴욕 1.06). start: 출발선 자리(첫 넓은 코너가 5초 안). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};

  G.CITIES = [
    {
      id: 'seoul', name: '서울', en: 'Seoul', country: '대한민국', flag: '🇰🇷', weather: 'night', weatherName: '밤',
      blurb: '한강 다리 두 개를 건너는 밤 코스. 강변 직선 → 다리 → 좁은 골목 → 고가도로.',
      map: [127.0, 37.5],
      width: 15, start: 208, aiK: 0.88,
      corners: [
        [-30, 80, 26, { tag: 'riverside' }],
        [300, 80, 26, { tag: 'bridge', w: 16 }],
        [300, -95, 22, { tag: 'street' }],
        [180, -95, 15, { tag: 'alley', w: 12 }],
        [180, -165, 13, { tag: 'alley', w: 12 }],
        [90, -165, 13, { tag: 'alley', w: 12 }],
        [90, -110, 15, { tag: 'elevated', w: 14 }],
        [-30, -110, 24, { tag: 'bridge', w: 16 }]
      ],
      grounds: [
        { kind: 'water', poly: [[-900, -48], [1200, -48], [1200, 48], [-900, 48]] },
        { kind: 'park', poly: [[-10, 56], [270, 56], [270, 64], [-10, 64]] }
      ],
      pal: {
        sky: ['#070B24', '#1B1C46', '#3B2A5C'], fog: '#1B1A3A', ground: '#191B24', asphalt: '#2B2E38', asphalt2: '#30333E',
        line: '#E9E3D2', edge: '#F3C34A', curb: '#5C6170', walk: '#343845', water: '#0D2342', waterHi: '#2E5C99', park: '#1C3326',
        blds: ['#2A3042', '#333A50', '#242A3B', '#3A3550'], roof: '#1E2230', win: '#FFD98A', win2: '#9FD4FF',
        lamp: '#FFC36B', rail: '#8E97AA', neon: ['#FF4FA0', '#38E0FF', '#FFE14D']
      },
      scenery: { hMin: 18, hMax: 64, alleyH: [7, 14], gap: 4.5, depth: [12, 22], apt: 0.55, neon: 0.12, lampGap: 26, tree: 0.15, elevDrop: 7 },
      landmarks: [
        { kind: 'hilltower', x: 150, y: -760, h: 160, hill: 120 },
        { kind: 'mountains', r: 900, h: 90, seed: 3 }
      ],
      medals: { ta: [53.0, 50.0, 48.3], drift: [8900, 9450, 9950] }
    },
    {
      id: 'tokyo', name: '도쿄', en: 'Tokyo', country: '일본', flag: '🇯🇵', weather: 'rain', weatherName: '비 오는 밤',
      blurb: '네온이 비에 번지는 고가 순환로. 긴 직선과 S자, 젖은 노면.',
      map: [139.7, 35.7],
      width: 15, start: 190, aiK: 0.73,
      corners: [
        [-80, 0, 40, { tag: 'elevated' }],
        [240, 0, 45, { tag: 'elevated' }],
        [300, -130, 28, { tag: 'elevated' }],
        [190, -210, 16, { tag: 'elevated' }],
        [120, -110, 24, { tag: 'elevated' }],
        [10, -190, 22, { tag: 'elevated' }],
        [-110, -130, 40, { tag: 'elevated' }]
      ],
      grounds: [
        { kind: 'water', poly: [[-600, 180], [900, 180], [900, 420], [-600, 420]] }
      ],
      pal: {
        sky: ['#05050F', '#150D26', '#35183E'], fog: '#221830', ground: '#0F1017', asphalt: '#1F2129', asphalt2: '#24262F',
        line: '#DDE4F0', edge: '#FFE14D', curb: '#4A4F5E', walk: '#2A2D38', water: '#0B1426', waterHi: '#22335C', park: '#162019',
        blds: ['#1C1F2C', '#232638', '#2A2437', '#1A2230'], roof: '#14161F', win: '#BFE8FF', win2: '#FFB8E0',
        lamp: '#DDEBFF', rail: '#7D8598', neon: ['#FF3FA4', '#27E0FF', '#FFE14D', '#8CFF5A', '#FF7A2E', '#B07CFF']
      },
      scenery: { hMin: 20, hMax: 70, alleyH: [8, 14], gap: 3.5, depth: [11, 20], apt: 0.2, neon: 0.75, lampGap: 22, tree: 0, elevDrop: 11 },
      landmarks: [
        { kind: 'lattice', x: 650, y: -560, h: 240 },
        { kind: 'mountains', r: 1100, h: 120, seed: 7, cone: [-900, -1300, 260] }
      ],
      medals: { ta: [50.5, 47.0, 44.2], drift: [12200, 14100, 15400] }
    },
    {
      id: 'newyork', name: '뉴욕', en: 'New York', country: '미국', flag: '🇺🇸', weather: 'day', weatherName: '맑은 낮',
      blurb: '바둑판 거리의 90도 코너 8개. 코너마다 드리프트로 꺾는 낮 코스.',
      map: [-74.0, 40.7],
      width: 14, start: 178, aiK: 1.06,
      corners: [
        [0, 0, 16, { tag: 'street' }],
        [280, 0, 16, { tag: 'street' }],
        [280, -140, 14, { tag: 'street' }],
        [210, -140, 14, { tag: 'street' }],
        [210, -70, 14, { tag: 'street' }],
        [140, -70, 14, { tag: 'street' }],
        [140, -210, 14, { tag: 'street' }],
        [0, -210, 18, { tag: 'street' }]
      ],
      grounds: [
        { kind: 'park', poly: [[14, -196], [126, -196], [126, -14], [14, -14]] },
        { kind: 'water', poly: [[-700, 120], [1000, 120], [1000, 500], [-700, 500]] }
      ],
      pal: {
        sky: ['#6FB4F5', '#A9D6FF', '#E4F2FF'], fog: '#C9DDF0', ground: '#8B8E94', asphalt: '#4B4E57', asphalt2: '#51545D',
        line: '#F4F1EA', edge: '#FFD23F', curb: '#B9BCC4', walk: '#A4A7AE', water: '#3C78B8', waterHi: '#8FC0EE', park: '#5E9F56',
        blds: ['#C9B49A', '#A8AAB6', '#D6C7AC', '#8D94A6', '#B48D72', '#9EB2C6'], roof: '#6E6A66', win: '#50729E', win2: '#7CA2CF',
        lamp: '#FFF4D8', rail: '#8A8F99', neon: ['#FF5A4E', '#3D8BFF', '#FFD23F']
      },
      scenery: { hMin: 34, hMax: 150, alleyH: [10, 16], gap: 3.5, depth: [14, 26], apt: 0, neon: 0.05, lampGap: 30, tree: 0.2, elevDrop: 0, tank: 0.35 },
      landmarks: [
        { kind: 'spires', x: 420, y: -520, n: 5 },
        { kind: 'suspension', x: -250, y: 300, len: 520 }
      ],
      medals: { ta: [53.4, 50.2, 48.2], drift: [7800, 8550, 9600] }
    }
  ];
  G.cityById = function (id) { for (var i = 0; i < G.CITIES.length; i++) if (G.CITIES[i].id === id) return G.CITIES[i]; return G.CITIES[0]; };
})(typeof window !== 'undefined' ? window : globalThis);
