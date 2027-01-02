# 버기 게임랜드 (Buggi Gameland)

Original browser game collection built by the BWebGame team (planner, developer, designer, tester, market analyst).
버기와 친구들의 작은 브라우저 게임 모음. 순수 HTML/Canvas/JS, 빌드·설치 없음.

- **사이트**: https://jetbench.github.io/bwebgame/ (GitHub Pages, `main` 브랜치 루트, push하면 자동 배포)
- **허브**: 루트 `index.html` — 게임 카드 목록(번호, 이름, 한 줄 소개, 캔버스 미리보기, 플레이 버튼)
- **게임 목록**: `games/list.js`의 `window.BUGGI_GAMES` 배열(일반 script라 file://에서도 동작)
- **게임**: `games/NN-이름/` 폴더마다 하나. 모든 경로는 상대 경로(`/bwebgame/` 하위와 file:// 둘 다 동작)
- `docs/` 설계 문서와 회의 결정(`GDD.md`, `CHANGELOG.md`)
- `archive/` 폐기한 게임 보관(「먹실 홉」, 「와르르 버기 스쿼드」)

## 게임 목록
| 번호 | 게임 | 경로 |
|---|---|---|
| 01 | 버기 스카이 레이드 (Buggi Sky Raid) v0.2 | `games/01-sky-raid/index.html` (옛 주소 `games/01-buggi-squad/`는 이리로 이동) |
| 02 | 버기 블록 레이드 (Buggi Block Raid) v0.2 | `games/02-block-raid/index.html` |
| 03 | 버기 땅굴 탐험대 (Buggi Dig) v0.2 | `games/03-buggi-dig/index.html` |
| 04 | 버기 별길 항해 (Buggi Star Voyage) v0.2 | `games/04-star-voyage/index.html` |
| 05 | 버기 블록 직소 (Buggi Block Jigsaw, 가제) v0.1.1 | `games/05-block-jigsaw/index.html` |
| 06 | 버기 모험단: 레벨업 (Buggi Quest: Level Up) v0.3 | `games/06-buggi-quest/index.html` |
| 07 | 버기 분필길 수비대 (Buggi Chalk Guard) v0.2 | `games/07-buggi-chalk/index.html` |
| 08 | 버기 시티 드리프트 (Buggi City Drift, 가제) v0.4.1 | `games/08-city-drift/index.html` |
| 09 | 버기 매일 영어 (Buggi Daily English) v0.1.1 | `games/09-daily-english/index.html` |
| 10 | 버기 컬러 플로우 (Buggi Color Flow) v0.2 | `games/10-color-flow/index.html` |

## 01 · 버기 스카이 레이드
버기 비행기로 아침 하늘을 날며 태엽 군단을 쏘는 종스크롤 슈팅. 드래그로 움직이면 자동 발사, 색 아이템으로 무기 3색 Lv1~4(Lv3부터 윙맨), 보스 부위를 부수면 그 무기를 빼앗는 「부품 강탈」, 적 탄을 스쳐 채우는 연어 게이지(연어 돌진 + 폭탄 +1). 스테이지마다 중간보스·최종보스, 12스테이지, 첫 클리어마다 표하슬핑 도감 카드 1장. v0.2: 부위를 부수면 「강탈!」 도장과 함께 부품이 버기에게 날아와 붙고, 매일 바뀌는 「오늘의 비행」(하루 한 맵, 오늘 최고 점수)과 결과 공유 카드.

- **조작**: 드래그 = 이동(자동 발사), 폭탄 = 왼쪽 아래 버튼 / X·Space, 일시정지 = 오른쪽 위 / P·Esc. 격추되면 화면을 한 번 눌러 그 스테이지 처음부터(스테이지 기본 장비).
- 설계: `docs/GDD.md` 1번 게임, 봇 결과: `docs/sky-raid-bot-report.md`, 봇: `node games/01-sky-raid/tools/bot-sim.js 1000 --curve --strongN 300`, 오늘의 비행 시드 표: `node games/01-sky-raid/tools/bot-sim.js 200 --daily --write`(사용법은 파일 첫 주석).
- 예전 1번 「와르르 버기 스쿼드」는 `archive/buggi-squad/`에 보관.

## 03 · 버기 땅굴 탐험대
턴제 땅파기. 한 칸씩 파 내려가 같은 색 보석 3개로 세트 배율을 올리고, 산소가 남을 때 캠프 구멍으로 돌아와야 코인이 된다. 파낸 자리 위 바위는 1턴 전 금으로 예고하고 떨어진다. 산소통·곡괭이·헬멧 강화, 희귀 보석 도감 12칸. v0.2: 매일 바뀌는 「오늘의 지층」(하루 한 지층, 강화 없이 모두 같은 조건, 오늘 최고 기록, 이모지 격자 텍스트 공유).

- **조작**: 스와이프·칸 누르기 / 방향키·WASD = 한 칸, ❚❚ 또는 P·Esc = 일시정지, M = 소리.
- 설계: `docs/GDD.md` 3번 게임, 봇: `node games/03-buggi-dig/tools/bot-sim.js 1000 --json docs/bot/dig.json`, 결과: `docs/dig-bot-report.md`. 오늘의 지층 시드 검증: `node games/03-buggi-dig/tools/bot-sim.js --daily 30 --write` → `docs/dig-daily-table.md`, 시드 단위 테스트 `node games/03-buggi-dig/tools/daily-test.js`. 게임 공통 규약: `docs/CONVENTIONS.md`.

## 04 · 버기 별길 항해
교육 우주 생존 항해. 버기 혼자 우주선을 타고 지구에서 태양권 끝(약 120 AU)까지. 산소·물·식량·전력·선체·체력·마음을 지키고, 위기 카드(선택지마다 과학 한 줄)를 넘기고, 먼 길은 동면 캡슐로 건넌다. 궤도에서 행성을 스캔하면 실제 자료(NASA 행성 자료표) 도감 카드 + 퀴즈, 내려가면 그 행성 중력·대기·온도로 바뀌는 2D 탐험. v0.2: 우주 소리(작게·끄기), 자원 경고 2단계(30 주의·15 위험), 자원 SVG 아이콘, 저장 안전장치(다시하기 3번·사건 다시 섞기·막다른 도착 경고와 이전 궤도 저장).

- **조작**: 탭·클릭, 숫자 키 = 선택지, Enter = 주 버튼, Esc = 닫기, M = 소리. 탐험 ←→/A D, ↑/W/Space 점프·추진, Esc/R 귀환.
- 설계: `docs/GDD.md` 4번 게임, 과학 자료: `docs/star-voyage-facts.md`, 봇: `node games/04-star-voyage/tools/bot-sim.js 1000 --json docs/bot/star-voyage.json`, 결과: `docs/star-voyage-bot-report.md`. 저장 안전장치 재현 테스트: `node games/04-star-voyage/tools/bot-sim.js --save-test`.

## 05 · 버기 블록 직소 (가제)
원목 판에 파인 그림 실루엣 틀을 폴리오미노 나무 조각(2~5칸)으로 빈틈없이 채우면 크레용 그림이 「짠」 공개되는 블록 직소. 조각은 자기 자리의 그림 조각을 지니고(쉬움은 진하게, 어려움은 거의 원목), 놓을수록 그림이 드러난다. 그림 12장(쉬움·보통·어려움 4장씩), 별 3개(완성·힌트 없이·목표 시간), 힌트 1회, 도감 12칸, 매일 바뀌는 「오늘의 그림」(KST, 이모지 공유 글). 소리는 사이트 공용 `shared/audio.js` 를 처음 쓰는 게임.

- **조작**: 끌기 = 옮기기, 톡 = 90도 돌리기(끄는 중엔 다른 손가락 톡 / R·Space·휠·오른쪽 클릭), ‹ › = 트레이 쪽, 💡/H = 힌트, Ⅱ/P·Esc = 일시정지, M = 소리.
- 설계: `docs/block-jigsaw.md`(GDD 5번 요약), 해답 검증: `node games/05-block-jigsaw/tools/verify.js`, 봇: `node games/05-block-jigsaw/tools/bot-sim.js --runs 60 --json docs/bot/jigsaw-bot.json`, 실제 입력 확인: `node games/05-block-jigsaw/tools/play-check.js --shots docs/jigsaw-shots`.

## 06 · 버기 모험단: 레벨업
기사·마법사·요정(버기 가족 느낌의 오리지널 캐릭터)으로 하나로 이어진 큰 세계(마을 + 초원·숲·사막·동굴·얼음·화산, 순간이동·로딩 없음)를 걸으며 사냥 → 레벨업 → 장비 +10 강화하는 탑뷰 RPG. 손 떼면 자동 공격, 스킬 2~3개 + 긴 쿨 한 방 + 이동기, 5레벨마다 스킬 2택1. 몬스터가 무리로 몰려오고 정예가 섞임, 한 방에 우르르 쓰러지는 손맛(넉백·조각·짧은 타격 정지·연속 처치). 물약 5종·두루마리 3종(귀환·바람길·흉내 변신), 장비 10칸·가방 20칸(무게), 땅에 떨어진 장비 빛기둥·자동 줍기. 강화는 +3 까지 실패 없음·그 뒤 실패해도 한 단계만(사라짐 없음), 확률 공개, 재료는 사냥에서만. 지역 대장, 매일 「오늘의 보스」, 쉬는 동안 보상(최대 2시간), 공유 카드. 유료 요소 없음.

- **조작**: 끌기 = 걷기(가상 조이스틱), 손 떼면 자동 공격, 오른쪽 아래 원 = 스킬, 분홍 원 = 한 방, 왼쪽 하늘색 원 = 이동기. PC: WASD/클릭 이동, 1·2·3·4 (J·K·L·;) 스킬, U 스킬 창(7개 중 4칸 + 변형), R 한 방, X/Shift 이동기, Q 딸기 물약, E 하늘 물약, G 바람·용기 물약, H 귀환 두루마리, T 바람길 두루마리, V 흉내 두루마리, N 지도, B 가방, M 소리, F/Space 쉼터·도전의 돌, Esc 일시정지.
- 설계: `docs/buggi-quest-design.md`. 월드 BFS 검사: `node games/06-buggi-quest/tools/world-check.js`, 봇: `node games/06-buggi-quest/tools/bot-sim.js 3 --min 100 --json docs/bot/buggi-quest.json` (`--first10 40` 처음 10분, `--enhcheck` 강화 확률 1만 회, `--daily` 오늘의 보스), 브라우저 확인: `node games/06-buggi-quest/tools/check.js --shots docs/buggi-quest-shots`.

## 07 · 버기 분필길 수비대
손가락으로 그은 분필 길을 낙서 몹이 따라 오는 길 긋기 디펜스. 굴뚝(왼쪽) → 버기 집(오른쪽), 길 옆에 별 스티커(연사·큰 탄)를 붙여 막는다. 분필은 한 자루(화면 폭 × 1.6, 웨이브마다 40% 충전)라 어디서 구불릴지가 판단. 1턴 전에 빗금 원으로 예고된 비가 그 자리 분필을 지우고(지운 만큼 분필 반환), 몹은 끊긴 곳에서 집으로 곧장 온다. 크레용 빨강(따끔)·파랑(느릿), 둘이 겹치면 보라. 6웨이브 약 2분, 매일 모두 같은 「오늘의 비 예보」(KST, 이모지 공유 글).

- **조작**: ● 분필 끝에서 끌어 긋기(터치는 펜 끝이 손가락 34px 위), 아래 「★ 별」 → 길 옆 톡 = 별 붙이기, 「↶ 취소」 웨이브당 1번, 「▶ 바로 시작」, 웨이브 2·4 뒤 강화 카드 3장 중 1장(1·2·3 키). PC: Space/Enter 시작, Z 취소, 1·2·3 크레용, T 모드, Esc/P 일시정지, M 소리.
- 설계: `docs/GDD.md` 7번, 봇: `node games/07-buggi-chalk/tools/bot-sim.js --json docs/bot/chalk-bot-v02.json`, 실제 입력 확인: `node games/07-buggi-chalk/tools/play-check.js --shots docs/chalk-shots`.

## 08 · 버기 시티 드리프트 (가제)
버기 카트로 서울 밤 한강 다리·비 오는 도쿄 네온 고가·뉴욕 바둑판 거리(실제 지도가 아닌 오리지널 코스)를 달리는 기울어진 추적 시점 레이싱. 코너에서 Shift 드리프트로 게이지를 모으면 부스터 저장(최대 2개), 드리프트를 뗀 순간 가속 키를 다시 누르면 순간 부스트, 1.2초 안에 이어 가면 배수 ×5까지. 도시 레이스(AI 4대)·타임 어택(내 고스트)·드리프트 챌린지, 첫 판 1바퀴 그 뒤 2바퀴(약 1분), 서울 → 도쿄 → 뉴욕 해금.

- **조작(v0.2)**: PC = 방향키/WASD, **Shift 드리프트**, **Ctrl 또는 X 부스터**, 드리프트 뗀 순간 ↑ 다시 톡 = 순간 부스트, R 코스 복귀, Esc 일시정지, M 소리. 터치 = 자동 가속, 좌우로 끌기 = 조향, 아래로 쓸기 = 브레이크, 오른쪽 아래 [드리프트](꾹)·[부스터](톡), [드리프트] 떼고 한 번 더 톡 = 순간 부스트.
- 설계: `docs/GDD.md` 8번, 봇: `node games/08-city-drift/tools/bot-sim.js --runs 20 --json docs/bot/city-drift-bot.json`, 실제 화면 확인: `node games/08-city-drift/tools/play-check.js --json docs/bot/city-drift-play.json`(스샷 `docs/city-drift-shots/`).

## 09 · 버기 매일 영어
매일 일상회화 한 상황(인사·카페·식당·길 묻기·쇼핑·전화·약속·회사·학교·여행·호텔·병원·감정·집 14분류, 장면 126개)을 버기와 대화로 연습하는 학습 게임. 버기가 먼저 영어로 말하면(읽어 주기) 내 대사를 원어민 발음(보통·천천히·단어 하나)으로 듣고 마이크로 따라 말한다. 브라우저 음성 인식(en-US)으로 단어마다 초록·빨강 채점, 80% 넘으면 통과(별 1~3), 재도전 무제한. 세 마디를 모두 통과하면 그날 출석 도장(소급 없음) + 상황 카드. 달력·연속/최장/총 출석·7/30/100일 배지·틀린 문장 복습. 인식이 안 되는 브라우저·마이크 거부 때는 「스스로 체크」로도 출석.

- **조작**: 🔊 듣기 / 🐢 천천히 / 단어 톡 = 그 단어만, 버기 말풍선 🔊 = 상대 대사 다시, 🎤 따라 말하기(누를 때만 마이크 권한). PC: L 듣기, S 천천히, B 버기 대사, Space·R 말하기, Enter 다음, Esc 뒤로, M 소리.
- 설계: `docs/GDD.md` 9번, 상황 은행 `games/09-daily-english/js/scenes.js`(끝에만 붙이기), 단위 테스트 `node games/09-daily-english/tools/unit-test.js`(은행·결정성·채점·출석 63항목), 화면 확인 `node games/09-daily-english/tools/play-check.js`(인식·읽어 주기 목, 스샷 `docs/daily-english-shots/`).

## 10 · 버기 컬러 플로우
점 그림 둘레를 도는 컨베이어에 색 분대(버기 + 색 수레)를 올려, 바깥에 드러난 같은 색 구슬부터 지워 그림을 완성하는 퍼즐. 한 바퀴 돌고 탄이 남으면 대기칸(5칸)으로, 대기칸에 같은 색 3대가 모이면 0.3초 뒤 빅 버기로 자동 합체해 한 줄을 통째로 지운다. (v0.2) 스테이지에서는 빅 버기가 2대 몫 → 빅 + 같은 색 1대가 또 모이면 연쇄 ×2·×3 (오늘의 버기 그림은 v0.1 규칙 그대로). 15스테이지(? 구슬·잠긴 분대), 별·도감, 매일 바뀌는 「오늘의 버기 그림」(첫 판 공식, 3줄 공유).

- **조작**: 분대 줄·대기칸 톡. PC: 1~4 = 열, Q W E R T = 대기칸, P·Esc 일시정지, M 소리.
- 설계: `docs/GDD.md` 10번, 봇: `node games/10-color-flow/tools/bot-sim.js --json docs/bot/color-flow-bot.json`(`--tune 5,6` 으로 스테이지 값 찾기), 합체 단위 시험 `node games/10-color-flow/tools/unit-merge.js`, 데일리 v0.1 불변 `node games/10-color-flow/tools/daily-same.js`, 데일리 표 `node games/10-color-flow/tools/daily-table.js 2027-01-01 365`, 화면 확인 `node tools/check-all.js --only g10`.

## 실행
- `index.html`(허브)이나 `games/01-sky-raid/index.html`을 더블클릭하면 브라우저에서 바로 실행된다(file://).
- **로컬 서버**(선택, 모바일 기기 테스트용): 저장소 루트에서 `python -m http.server 8000`을 실행한 뒤 `http://localhost:8000/`을 연다.

## 새 게임 추가
1. `games/NN-이름/index.html`을 만든다(상대 경로만 쓰기, 허브로 가는 링크는 `../../index.html`).
2. `games/list.js` 배열에 한 줄 추가(`no`, `status: 'live'`, `title`, `desc`, `tags`, `href`, `preview`, `thumb`). 카드 그림은 `thumb`(게임 폴더의 `assets/thumb.svg`)면 허브를 고칠 필요 없다. 자세한 규약은 `docs/CONVENTIONS.md`.
