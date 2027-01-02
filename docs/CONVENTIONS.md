# 게임 공통 규약 (버기 게임랜드)

새 게임을 만들 때 이 한 장을 따른다. 1·2번 코드는 이 규약 이전에 만들어져 조금 다르다 — 고치지 않고 **차이만 적는다**.

## 1. 폴더 구조
```
games/NN-이름/
  index.html          일반 <script> 여러 개 (빌드·ES 모듈·fetch 없음 → file:// 로 열려야 함)
  js/config.js        수치·팔레트·저장 키 전부 (G.CONFIG) — 밸런스는 여기만
  js/core.js          (턴제면) DOM 없는 순수 규칙, 시드 난수, 상태 = JSON 하나 → node 봇이 그대로 씀
  js/storage.js       localStorage 래퍼, 절대 throw 안 함 (시크릿·저장 막힘이면 메모리)
  js/audio.js fx.js sprites.js render.js main.js
  assets/             thumb.svg(허브 카드), buggi.png/svg, 필요한 표하슬핑 PNG
  tools/bot-sim.js    node vm 에 config/core 를 올려 돌리는 봇 (결과는 docs/bot/*.json)
```
- 전역은 `window.G` 하나. 모든 경로는 상대 경로(허브로 가는 링크 `../../index.html`).
- 논리 화면 360×640 세로, `scale = min(w/360, h/640)` 가운데 맞춤, DPR 상한 3. 터치 영역 44px 이상.
- `G.debug`(테스트 훅)는 file://·localhost·127.0.0.1 에서만 만든다(1번과 같은 규칙). 운영 주소에서는 `?bot` 이 붙어도 `window.G.debug === undefined` (2번도 2026-12-31 패치로 같은 규칙).

## 2. 저장 키 접두사
| 게임 | 접두사 | 키 (config.keys 한곳에서 정함) |
|---|---|---|
| 01 버기 스카이 레이드 | `buggisky_` (+ v0.2 새 키 `buggi1_`) | best, mute, shake, cleared, cards, onboard, complete, milestone · `buggi1_daily` ({date, best, tries, done} — v0.2.1 done = 끝난 판 수) |
| 02 버기 블록 레이드 | `buggi2_` | best_floor(v0.4: 전체 층 번호 (스테이지-1)×5+층), stars, upgrades, mute, shake, run(v0.4: v2, 옛 v1 변환), onboard(v0.1 손 힌트를 봤음), tut2(v0.2.1: 3수 튜토리얼을 봤음 — onboard 와 따로), stages(v0.4 {st 별, hard, seen}) |
| 03 버기 땅굴 탐험대 | `buggi3_` | coins, upgrades, dex, best_depth, best_pay, runs, mute, shake, onboard, run · daily(v0.2 오늘의 지층) · daily_run(v0.2.2 오늘의 지층 공식 판 이어하기) |
| 04 버기 별길 항해 | `buggi4_` (`SV.KEYS`) | save, prev(v0.2), dex, crew, shake, mute(v0.2, '1' = 끔), best, seen |
| 05 버기 블록 직소 | `buggi5_` | stars, best, dex, mute('1' = 끔), shake, onboard, run · daily(오늘의 그림 {date, done, stars, time, hint, pieces, diff, plays}) |
| 06 버기 모험단: 레벨업 | `buggi6_` | save(캐릭터 하나 JSON, v:1 · pots{hp,hpL,mp,haste,brave} · scrolls{home,tele,morph} · buff{haste,brave,morph}(남은 초) · morphType · lastKill · autoAt · autoPick · gear 10칸 {w,a,helm,cape,glove,boots,off,ringL,ringR,neck}, 빈 칸 null) · save_bak(깨진 저장을 옮겨 둠) · mute('1' = 끔) · shake('on'/'off') · onboard · daily(오늘의 보스 {date, tries, cleared, best}) |
| 07 버기 분필길 수비대 (2027-01-03 종료) | `buggi7_` | 예약만 — 게임은 지움, 키 접두사는 다시 쓰지 않음. 허브도 더 안 읽음 |
| 08 버기 시티 드리프트 | `buggi8_` | coins, cars, car, paint({차: 색}), best({도시: {race, raceT, ta, drift, mult}}), ghost_{도시}_{모드}_{바퀴}({t, f}), mute('1' = 끔), shake('on'/'off'), quality('auto'/'high'/'low'), onboard('1' = 첫 판 끝 → 2바퀴) · daily(v0.2 오늘의 도시, 아직 안 씀) — **차이 메모**: 레이싱이라 논리 360×640 대신 캔버스 실제 크기 전체 화면 |
| 09 버기 매일 영어 | `buggi9_` | history({날짜: [{id, best, stars, passed, self, tries, wrong, fixed}] × 3} — 그날 연습했을 때만 생김, 최근 400일), stamps(['YYYY-MM-DD'] 출석 도장, 오늘만 찍힘), cards({장면 ID: {date, stars}} 상황 카드), mute('1' = 끔), onboard('1') — **차이 메모**: 캔버스 게임이 아니라 DOM 화면(꽃가루만 캔버스), 논리 360×640 대신 최대 너비 480 세로 흐름. 흔들림 없음 |
| 10 버기 컬러 플로우 (2027-01-03 종료) | `buggi10_` | 예약만 — 게임은 지움, 키 접두사는 다시 쓰지 않음. 허브도 더 안 읽음 |
| 11 버기 스포츠 대회 | `buggi11_` | best({hj, sp, cu: {score, at}} 종목별 내 최고) · ghost({hj:{score}, sp:[거리 0.1초마다], cu:[[x,y]…]} 최고 판 고스트) · daily(오늘의 기록 도전 {date, tries, done, off:{hj,sp,cu}, prac:{…}} — tries 는 대회 첫 입력 때 +1, 첫 대회의 첫 시도만 off, 자정 넘긴 판은 시작한 날짜로, 저장된 날이 더 뒤면 안 덮음) · mute('1' = 끔) · shake('on'/'off') · crowd('on'/'off' 관중 환호) · mode('tap' 좌우 탭 / 'hold' 꾹 누르기 리듬) · onboard('1') · stats({meets, tries}) — 허브 「오늘」 띠는 아직 안 읽음 |
| (보관) 와르르 버기 스쿼드 | `buggicrash_` | best_score, coins, mute, onboard, runs, shake, stage, stage_sel, upgrades |
- 새 게임은 `buggiN_`(N = 번호). 다른 게임 키는 읽지도 쓰지도 않는다.
- **허브는 읽기 전용 예외**(2026-12-31 회의 #11): 루트 `index.html` 의 「오늘의 버기」 띠만 `buggi1_daily`·`buggi3_daily`·`buggi3_daily_run`(회의 #12) 을 **읽는다**(쓰지 않음). 허브 자기 키는 `buggi_hub_` 접두(`buggi_hub_fx` 새해 꽃가루 'off'/'on', `buggi_hub_stamp` 새해 도장 날짜 목록, `buggi_hub_week1` 첫 주 기록 카드를 띄움 '1'). (회의 #16·#18) 띠는 `buggi5_daily`·`buggi5_run_daily`·`buggi7_daily` 도 읽는다. (회의 #18) 1/8~1/14 「첫 주 기록」 카드만 게임별 최고 기록 키 `buggisky_best`·`buggi2_best_floor`·`buggi3_best_depth`·`buggi4_best`·`buggi5_best`·`buggi7_best` 를 **읽는다**(쓰지 않음, 6번 제외). (2027-01-03) 7·10번 종료로 `buggi7_*`·`buggi10_*` 는 더 안 읽는다. 데일리 저장 모양을 바꾸면 허브 띠도 같이 고친다. 게임으로는 `#daily` 해시로 들어가며, 게임 첫 화면의 데일리 버튼과 같은 길이어야 한다(잠금 우회 없음).
- 1번은 v0.1 키(`buggisky_`)를 그대로 두고(옛 저장 호환), v0.2 에 새로 생긴 오늘의 비행 키만 `buggi1_daily`.

## 3. 화면 흔들림
- **켜기/끄기 토글 하나**. 저장값은 문자열 **`'on'` / `'off'`**. 저장값이 없으면 `prefers-reduced-motion: reduce` 면 off, 아니면 on.
- 세기 ≤ 2px, 지속 ≤ 120ms(지수 감쇠), 무작위 떨림 대신 사인 오프셋. 겹치면 `큰 값 + 작은 값 30%`, 상한 넘지 않음.
- 바꾸는 곳: 첫 화면과 일시정지 메뉴(둘 다). 누르면 바로 저장 + 미리보기 흔들림.
- **차이 메모**: 보관한 와르르 버기(`buggicrash_shake`)만 `'1'`(켬) / `'0'`(끔)으로 저장한다. 1번 스카이 레이드는 v0.2(2026-12-31)에서 `'on'`/`'off'` 로 옮겼다 — 옛 `'1'`/`'0'` 은 읽을 때 `'on'`/`'off'` 로 고쳐 적어 기존 설정이 그대로 남는다.

## 4. 공통 동작
- 화면 전환(visibilitychange hidden)·창 blur 때 자동 일시정지 + 진행 저장. 일시정지 동안 게임 시간·타이머(턴 연출·사건 타이머 포함)가 흐르지 않아야 한다(1~4번 모두 2026-12-31 기준 지킴).
- 확인 창은 `window.confirm()` 대신 게임 안 창(4번 「새 항해」 참고).
- 실패 보상 없음(2026-12-22 주인 결정): 진 판에는 코인·아이템·위로 보상을 주지 않는다. 정보(무엇 때문에, 얼마나 왔는지)만.
- 허브로 돌아가는 버튼(회의 #14 「게임랜드」 버튼): 그림은 공용 `shared/home.svg`, 첫 화면·결과 화면 왼쪽 위(12px, 아이콘 44×44 / 라벨 「게임랜드」 높이 44·너비 96+·15px 굵게), 플레이 중엔 일시정지 메뉴 맨 아래 줄 「게임랜드로」. 누르면 scale 0.92 120ms 뒤 이동(저장 먼저). 캔버스 게임은 `games/01-sky-raid/js/home.js` 를 복사해 `G.home.draw / G.home.press` 로 쓴다.
- 소리는 WebAudio 합성(파일 없음), 첫 입력에서 연다. 음소거 버튼 + M 키.
- 다른 회사 게임·캐릭터·아트 재현 금지. 버기는 몸·얼굴·팔다리를 그대로 두고 소품만 더한다(`sprites.js` 는 굽기만, 늘이거나 뒤집지 않음).

## 5. 복사 규칙
- **예외**: 사이트 공용 그림 `shared/home.svg`(「게임랜드」 버튼)만 게임들이 상대 경로 `../../shared/home.svg` 로 함께 쓴다(회의 #14).
- **예외 2 (2026-12-31, 5번)**: 공용 소리 엔진 `shared/audio.js`(`window.BuggiAudio.create({volume, muted, onMute})` → `play(fn(tone, noise, ...))`). 5번이 처음 쓰고, 1~4번은 아직 각자 `js/audio.js`. 옮길 땐 한 게임씩 소리를 들어 보고, 공용 파일을 고치면 쓰는 게임 모두 다시 확인. 공용 파일을 못 읽어도 게임은 소리 없이 동작해야 한다.
- 다른 게임의 파일이 필요하면 **복사**해서 쓴다(게임끼리 `<script src="../01-...">` 로 공유하지 않음 → 한 게임을 고쳐도 다른 게임이 안 깨짐).
- 복사한 파일 첫 줄 주석에 출처를 적는다: `/* 출처: games/02-block-raid/js/storage.js 복사 → 바꾼 점 */`.
- 버기 그림: `assets/buggi.png`(2x)·`buggi.svg` 를 복사. 원본이 필요하면 주인 원본을 저장소 `assets/` 로 복사(devtools 저장소는 읽기만).
- 표하슬핑: 원본 PNG 를 표정·외형 그대로 복사해 쓴다(어두운 배경엔 dark 판).

## 6. 허브 등록
1. `games/list.js` 의 `window.BUGGI_GAMES` 에서 그 번호 칸을 `status: 'live'` 로 바꾸고 `title`, `titleEn`, `desc`(한 줄 소개), `tags`, `version`, `playtime`, `href`, `preview`, `thumb` 를 채운다.
2. 카드 그림은 `thumb: 'games/NN-이름/assets/thumb.svg'`(320×200, 16:10, 주요 모양 외곽선 `#10151C` 2px) — 허브가 알아서 꽉 차게 그린다. 2026-12-31(회의 #10)부터 1~4번 모두 thumb.svg(1번 캔버스 미리보기는 그림을 못 읽을 때만). 데일리 모드가 있으면 `daily: '오늘의 ○○'` → 카드 그림 왼쪽 아래 노란 뱃지.
3. README 게임 표에 한 줄, `docs/GDD.md` 에 섹션, `docs/CHANGELOG.md` 에 항목.
