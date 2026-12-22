/* 게임 목록 (허브가 읽는다). fetch/JSON 대신 일반 script 라서 file:// 로 열어도 동작한다.
 * 새 게임 추가: games/NN-이름/ 폴더를 만들고 아래 배열에 한 줄 추가. 경로는 모두 상대 경로. */
window.BUGGI_GAMES = [
  {
    no: 1,
    status: 'live',
    title: '와르르 버기 스쿼드',
    titleEn: 'Buggi Crash Squad',
    desc: '내려오는 젤리 몬스터를 공으로 와르르! 하트 5칸으로 젤리탄을 피하고, 중간보스 왕방울과 철통 대장을 깨서 다음 스테이지로.',
    tags: ['공 튕기기', '몬스터', '스테이지', '터치'],
    version: 'v0.3',
    playtime: '한 판 약 3분',
    href: 'games/01-buggi-squad/index.html',
    preview: 'buggi-squad'
  },
  {
    no: 2,
    status: 'live',
    title: '버기 블록 레이드',
    titleEn: 'Buggi Block Raid',
    desc: '조각을 놓아 줄을 지우면 그 색이 공격·방어·회복! 몬스터의 예고를 읽고 5층 보스까지.',
    tags: ['블록 퍼즐', '턴제 전투', '부적 빌드', '한 손'],
    version: 'v0.1',
    playtime: '한 판 약 3분',
    href: 'games/02-block-raid/index.html',
    preview: 'block-raid',
    thumb: 'games/02-block-raid/assets/thumb.svg'
  },
  {
    no: 3,
    status: 'soon',
    title: '곧 공개',
    desc: '버기의 다음 놀이를 만들고 있어요.',
    tags: [],
    preview: 'soon'
  }
];
