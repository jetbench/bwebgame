/* 도시 데이터 (새 도시 = 이 배열에 하나 추가). 실제 지도·타일을 쓰지 않은 오리지널 코스 — 그 도시 「느낌」만.
 * corners: 닫힌 코스의 꼭짓점 [x, y, 반지름, {w: 폭, tag: 구간}] — 그 꼭짓점에서 다음 꼭짓점까지 구간 성질. 코너는 원호로 깎는다(track.js).
 *   tag: street(기본) · riverside(강변) · bridge(다리: 양옆 물, 난간·가로등) · alley(골목: 좁고 낮은 집) · elevated(고가: 도시가 발밑)
 * grounds: 바닥 영역 [{kind: water|park|plaza, poly:[[x,y]..]}] — 그 안엔 건물 없음.
 * weather: day | night | rain | dusk(노을) | morning(맑은 아침) | desert(한낮 사막) (코스마다 하나 고정). map: 세계 지도(오리지널 그림) 위 자리 [경도, 위도].
 * (v0.4) gimmick: 도시 기믹 하나 — hairpin(부산) | wind(제주) | sand(두바이풍). 구간은 corners 옵션으로: gim: 1 = 그 꼭짓점에서 다음 꼭짓점까지(직선 + 양끝 원호 반씩),
 *   gimC: m = 그 꼭짓점 원호 + 앞뒤 m 미터. wind: [x, y] = 바람이 미는 방향(지도 좌표). 수치는 config.js gim.
 * (v0.4) look: 도시 배경 그림 종류 (render.js — 이름 분기 대신 데이터로): bridgePillars(다리 기둥) · stoneWall(돌담 벽) · sandGround(사구 바닥) · sunLow(낮은 해).
 * medals (v0.2 카트 손맛으로 다시 잼): 타임 어택 2바퀴 목표(초) [동, 은, 금] · 드리프트 챌린지 목표(점) — 봇 분포(솜씨 0~1 고르게)에서 동 80% · 은 45% · 금 15% 가 되게 (docs/bot/city-drift-bot.json).
 * aiK: AI 코너 속도 배율 (v0.3 단계형 부스트 기준 봇 레이스 1등 25~40% 가 되게 도시마다 — 서울 0.88 · 도쿄 0.73 · 뉴욕 1.06 · (v0.4) 부산 0.7 · 제주 0.5 · 두바이풍 0.43).
 *   aiTop: (없으면 1) AI 최고 속도 배율. start: 출발선 자리(첫 넓은 코너가 5초 안).
 *   (v0.4) 새 도시 메달: 기믹을 아는 봇 분포로 동 80%·은 45%, 금은 「기존 도시 라인 그대로인 봇(naive)」이 못 따게 — 부산은 드리프트, 제주·두바이풍은 타임 어택 (docs/bot/city-drift-bot-v04.json). */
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
      look: { bridgePillars: true },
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
    },
    {
      id: 'busan', name: '부산', en: 'Busan', country: '대한민국', flag: '🇰🇷', weather: 'dusk', weatherName: '노을 (18시)',
      blurb: '노을 지는 바닷가 S자 해안도로 → 산 중턱 산복도로 연속 헤어핀. 헤어핀 구간은 드리프트 체인 점수 2배!',
      map: [129.1, 35.2],
      width: 14, start: 150, aiK: 0.7, gimmick: 'hairpin', gimName: '연속 헤어핀',
      corners: [
        [-90, 50, 30, { tag: 'riverside' }],
        [-10, 64, 60, { tag: 'riverside' }],
        [80, 46, 60, { tag: 'riverside' }],
        [190, 60, 26, { tag: 'street' }],
        [215, -40, 24, { tag: 'street' }],
        [140, -100, 18, { tag: 'alley', w: 12, gim: 1 }],
        [140, -50, 14, { tag: 'alley', w: 12, gim: 1 }],
        [114, -50, 14, { tag: 'alley', w: 12, gim: 1 }],
        [114, -100, 14, { tag: 'alley', w: 12, gim: 1 }],
        [88, -100, 14, { tag: 'alley', w: 12, gim: 1 }],
        [88, -50, 14, { tag: 'alley', w: 12, gim: 1 }],
        [62, -50, 14, { tag: 'alley', w: 12, gim: 1 }],
        [62, -104, 20, { tag: 'street' }],
        [-100, -104, 30, { tag: 'street' }]
      ],
      grounds: [
        { kind: 'water', poly: [[-900, 84], [1200, 84], [1200, 600], [-900, 600]] },
        { kind: 'plaza', poly: [[-70, 76], [170, 76], [170, 80], [-70, 80]] }
      ],
      pal: {
        sky: ['#2B1B4A', '#E8656B', '#FFB36B'], fog: '#C9707A', ground: '#3A2E3E', asphalt: '#3B3542', asphalt2: '#413A48',
        line: '#F4E6D2', edge: '#FFC83D', curb: '#6A5F70', walk: '#54495A', water: '#1E4E79', waterHi: '#FFB36B', park: '#3D4A3A',
        blds: ['#5B4A66', '#6E5570', '#7A6070', '#4E4A6A', '#8A6A6A', '#5E6A80'], roof: '#3A2E40', win: '#FFD08A', win2: '#FFE7B0',
        lamp: '#FFC07A', rail: '#A09098', neon: ['#FF8A5C', '#FFD23F', '#6BD3FF']
      },
      scenery: { hMin: 8, hMax: 30, alleyH: [5, 10], gap: 2.5, depth: [8, 14], apt: 0.2, neon: 0.06, lampGap: 24, tree: 0.1, elevDrop: 0 },
      look: { sunLow: '#FFD9A0' },
      landmarks: [
        { kind: 'hillhouses', r: 700, h: 110, seed: 11 },
        { kind: 'mountains', r: 1000, h: 150, seed: 5 },
        { kind: 'suspension', x: 260, y: 460, len: 620 }
      ],
      medals: { ta: [55.0, 52.4, 49.0], drift: [30700, 40500, 46500] }
    },
    {
      id: 'jeju', name: '제주', en: 'Jeju', country: '대한민국', flag: '🇰🇷', weather: 'morning', weatherName: '맑은 아침 (7시)',
      blurb: '현무암 돌담 사이 해안도로. 바닷가 직선엔 옆바람 — 바람 소리가 나면 차가 옆으로 밀려요!',
      map: [126.5, 33.4],
      width: 14, start: 150, aiK: 0.5, gimmick: 'wind', gimName: '옆바람', wind: [0, -1],
      corners: [
        [-180, -120, 30, { tag: 'street' }],
        [60, -170, 34, { tag: 'street' }],
        [230, -110, 30, { tag: 'street' }],
        [250, 20, 28, { tag: 'riverside', gim: 1 }],
        [80, 60, 40, { tag: 'riverside', gim: 1 }],
        [-120, 50, 36, { tag: 'street' }],
        [-220, -20, 30, { tag: 'street' }]
      ],
      grounds: [
        { kind: 'water', poly: [[-900, 92], [1200, 92], [1200, 600], [-900, 600]] },
        { kind: 'park', poly: [[-150, -95], [40, -140], [190, -90], [210, 0], [70, 30], [-100, 25], [-180, -20]] }
      ],
      pal: {
        sky: ['#8FD3F4', '#CDEBF7', '#FFF4D6'], fog: '#DCEFF5', ground: '#5E7A4E', asphalt: '#4A4C52', asphalt2: '#505258',
        line: '#F7F3E8', edge: '#FFE14D', curb: '#3A3A40', walk: '#6E7068', water: '#2F8FC9', waterHi: '#CFF3FF', park: '#FFE14D',
        blds: ['#EDE6D8', '#D9D2C2', '#F2C9A0', '#A9C4D6', '#E0B089'], roof: '#E06A3C', win: '#5A7A98', win2: '#7CA2CF',
        lamp: '#FFF4D8', rail: '#8A8F99', neon: ['#FF9A2E', '#FFE14D', '#3DB8FF']
      },
      scenery: { hMin: 5, hMax: 14, alleyH: [4, 8], gap: 9, depth: [8, 12], apt: 0, neon: 0, lampGap: 34, tree: 0.55, elevDrop: 0, fruit: '#FF9A2E' },
      look: { stoneWall: '#3A3A40' },
      landmarks: [
        { kind: 'mountains', r: 1200, h: 60, seed: 9, cone: [-200, -1400, 330] }
      ],
      medals: { ta: [55.2, 52.2, 48.0], drift: [8760, 9110, 10120] }
    },
    {
      id: 'dubai', name: '두바이풍', en: 'Desert City', country: '사막 도시', flag: '🏜️', weather: 'desert', weatherName: '한낮 사막',
      blurb: '뜨거운 한낮, 긴 사막 직선과 고속 코너. 모래가 덮인 코너는 미끄럽지만 드리프트 차지가 1.5배!',
      map: [55.3, 25.2],
      width: 15, start: 280, aiK: 0.4, gimmick: 'sand', gimName: '모래 구간',
      corners: [
        [-220, 0, 55, { tag: 'street' }],
        [220, 0, 60, { tag: 'street' }],
        [260, -120, 40, { tag: 'street', gimC: 22 }],
        [120, -170, 45, { tag: 'street' }],
        [-20, -105, 30, { tag: 'street', gimC: 22 }],
        [-170, -150, 45, { tag: 'street', gimC: 18 }]
      ],
      grounds: [
        { kind: 'plaza', poly: [[-140, -28], [160, -28], [160, -40], [-140, -40]] }
      ],
      pal: {
        sky: ['#4FA6E8', '#9FD0F2', '#F6E7C4'], fog: '#EBD9B0', ground: '#C99A55', asphalt: '#55504A', asphalt2: '#5B5650',
        line: '#F7F0DE', edge: '#FFD27A', curb: '#B58A4E', walk: '#D8B477', water: '#2F8FC9', waterHi: '#A9E0FF', park: '#7A9A4E',
        blds: ['#E8D4AE', '#D9C29A', '#C9B48E', '#B8C6D0', '#E0CFB0'], roof: '#B09A78', win: '#6A8FB0', win2: '#9CC2DD',
        lamp: '#FFF4D8', rail: '#A08A6A', neon: ['#FFD27A', '#3DB8FF', '#FF5A4E']
      },
      scenery: { hMin: 10, hMax: 40, alleyH: [6, 10], gap: 14, depth: [12, 20], apt: 0, neon: 0.03, lampGap: 40, tree: 0.06, elevDrop: 0 },
      look: { sandGround: '#E8C07A' },
      landmarks: [
        { kind: 'dunes', r: 800, h: 50, seed: 4 },
        { kind: 'spires', x: 700, y: -500, n: 6 }
      ],
      medals: { ta: [54.5, 52.2, 46.3], drift: [11300, 13900, 18600] }
    }
  ];
  G.cityById = function (id) { for (var i = 0; i < G.CITIES.length; i++) if (G.CITIES[i].id === id) return G.CITIES[i]; return G.CITIES[0]; };
})(typeof window !== 'undefined' ? window : globalThis);
