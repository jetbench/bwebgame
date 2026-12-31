/* 게임 목록 (허브가 읽는다). fetch/JSON 대신 일반 script 라서 file:// 로 열어도 동작한다.
 * 새 게임 추가: games/NN-이름/ 폴더를 만들고 아래 배열에 한 줄 추가. 경로는 모두 상대 경로. */
window.BUGGI_GAMES = [
  {
    no: 1,
    status: 'live',
    title: '버기 스카이 레이드',
    titleEn: 'Buggi Sky Raid',
    desc: '버기 비행기로 아침 하늘을 날며 태엽 군단을 쏘아라! 보스 부위를 부숴 무기를 빼앗고, 탄을 스쳐 연어 폭탄을. 12스테이지와 표하슬핑 도감, 매일 바뀌는 「오늘의 비행」.',
    tags: ['종스크롤 슈팅', '보스전', '12스테이지', '오늘의 비행'],
    version: 'v0.2',
    playtime: '스테이지당 약 3분',
    href: 'games/01-sky-raid/index.html',
    preview: 'sky-raid',
    thumb: 'games/01-sky-raid/assets/thumb.svg',
    daily: '오늘의 비행'
  },
  {
    no: 2,
    status: 'live',
    title: '버기 블록 레이드',
    titleEn: 'Buggi Block Raid',
    desc: '조각을 놓아 줄을 지우면 그 색이 공격·방어·회복! 몬스터의 예고를 읽고 5층 보스까지. 첫 판 3수 튜토리얼, 다음 층 보스 미리보기(v0.3), 부적 균형·짝 줄 표시(v0.3.1).',
    tags: ['블록 퍼즐', '턴제 전투', '부적 빌드', '한 손'],
    version: 'v0.3.1',
    playtime: '한 판 약 3분',
    href: 'games/02-block-raid/index.html',
    preview: 'block-raid',
    thumb: 'games/02-block-raid/assets/thumb.svg'
  },
  {
    no: 3,
    status: 'live',
    title: '버기 땅굴 탐험대',
    titleEn: 'Buggi Dig',
    desc: '한 칸씩 파 내려가 같은 색 보석 3개로 배율을 터뜨려라! 금 간 바위는 다음 턴에 떨어져요. 산소가 남을 때 캠프로 돌아와야 내 것. 매일 바뀌는 「오늘의 지층」.',
    tags: ['턴제 땅파기', '보석 세트 배율', '더 갈까 돌아갈까', '오늘의 지층'],
    version: 'v0.2',
    playtime: '한 판 약 2~3분',
    href: 'games/03-buggi-dig/index.html',
    preview: 'buggi-dig',
    thumb: 'games/03-buggi-dig/assets/thumb.svg',
    daily: '오늘의 지층'
  },
  {
    no: 4,
    status: 'live',
    title: '버기 별길 항해',
    titleEn: 'Buggi Star Voyage',
    desc: '버기 혼자 우주선을 타고 태양계 끝까지! 산소·물·식량·전력을 지키고, 동면 캡슐로 먼 길을 건너고, 진짜 행성 자료로 그려진 행성에 내려가 탐험해요. 우주 소리와 자원 경고(v0.2).',
    tags: ['교육', '우주 생존', '행성 도감', '탐험'],
    version: 'v0.2',
    playtime: '약 20~30분',
    href: 'games/04-star-voyage/index.html',
    preview: 'star-voyage',
    thumb: 'games/04-star-voyage/assets/thumb.svg'
  },
  {
    no: 5,
    status: 'live',
    title: '버기 블록 직소',
    titleEn: 'Buggi Block Jigsaw',
    desc: '나무 조각을 끌고 톡 눌러 돌려 그림 틀을 빈틈없이 채우면 버기·표하슬핑 그림이 짠! 별 3개(완성·힌트 없이·목표 시간), 도감 12장, 매일 바뀌는 「오늘의 그림」.',
    tags: ['블록 직소', '그림 퍼즐', '도감 12장', '오늘의 그림'],
    version: 'v0.1',
    playtime: '한 판 약 1~5분',
    href: 'games/05-block-jigsaw/index.html',
    preview: 'block-jigsaw',
    thumb: 'games/05-block-jigsaw/assets/thumb.svg',
    daily: '오늘의 그림'
  },
  {
    no: 6,
    status: 'live',
    title: '버기 모험단: 레벨업',
    titleEn: 'Buggi Quest: Level Up',
    desc: '기사·마법사·요정으로 하나로 이어진 큰 세계(초원·숲·사막·동굴·얼음·화산)를 달리며 몰려오는 몬스터 무리를 스킬 한 방에! 직업마다 스킬 7개 중 4칸·변형, 랜덤 옵션 장비와 스킬을 바꾸는 전설, +10 강화, 어두운 던전, 매일 「오늘의 보스」. 마우스로 걷고 때리고, 오른쪽 클릭·QWER 로 스킬 (PC 전용).',
    tags: ['PC 전용', 'RPG', '핵앤슬래시', '던전', '오늘의 보스'],
    version: 'v0.3',
    playtime: '한 번 3~5분 · 이어하기',
    href: 'games/06-buggi-quest/index.html',
    preview: 'buggi-quest',
    thumb: 'games/06-buggi-quest/assets/thumb.svg',
    daily: '오늘의 보스'
  }
];
