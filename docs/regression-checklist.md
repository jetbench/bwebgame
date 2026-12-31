# 회귀 체크리스트 (회의 #12~)

배포 전마다 돌린다. 준비: 아무 폴더에 `npm i playwright-core` → `PW_CORE=<그 폴더>/node_modules/playwright-core`, Chromium 은 `%LOCALAPPDATA%/ms-playwright/chromium-NNNN` 를 자동으로 찾음(아니면 `CHROME=경로`).

| # | 확인 | 방법 |
|---|---|---|
| 1 | 허브 + 1~4번 게임이 375×667 에서 열리고 콘솔 에러 0, 가로 넘침 없음 | `node tools/smoke.js` (운영: `--url https://jetbench.github.io/bwebgame/`) |
| 2 | 3번 오늘의 지층 첫 판 중간 이탈 → 다시 #daily → 같은 판 이어짐, 공식 기록 | `node tools/sprint12-check.js` (1a~1c) |
| 3 | 다음 날 열면 그 판 「귀환 못 함」 0점 + 저장 삭제, 일반 이어하기 보존 | 〃 (2, 2b, 2c) |
| 4 | 3번 캠프에 머문 채 자정 → 1분 안에 새 날 | 〃 (2d) |
| 5 | 1번 오늘의 비행 시작만 하고 나오면 허브 「▶ 지금 시작」, 끝난 판이면 「✓ N점」 | 〃 (3a, 3b) |
| 6 | 허브 켠 채 23:59 → 1분 뒤 새해 문구, 복사 글 날짜 = 화면 | 〃 (4a, 4b) |
| 7 | v0.1 저장(buggi2_onboard=1)이 있어도 2번 튜토리얼 | 〃 (5, 5b) |
| 8 | 375px 띠 한 줄·잘림 없음(제목 14px·안내 12px), 밝은/다크 | 〃 (6) |
| 9 | 1/1 새해 허브: 배지·표하슬핑 72px·꽃가루 14장 1회·✨ 토글·reduced-motion 없음·대비 4.5:1 이상 | 〃 (③) |
| 10 | 2번 봇 곡선 (처음 봇 5층 30~40%, 잘함 70~80%, 무작위 ≤3%, 층 낙폭 ≤20pp, 1층 99%대) | `node games/02-block-raid/tools/bot-sim.js 1000` |
| 11 | 3번 데일리 시드 단위 테스트 | `node games/03-buggi-dig/tools/daily-test.js` |
| 12 | 운영 Pages 200 + 콘솔 에러 0 | `node tools/smoke.js --url https://jetbench.github.io/bwebgame/` |
| 13 | 3번 오늘의 지층 **시작 직후 이탈**(한 칸도 안 팜, 허브 버튼·탭 닫기) → 다시 들어오면 **공식 판**(연습 아님), 옛 버그 상태(plays 1·기록 없음)도 공식 판으로 회복 | `node tools/sprint13-check.js` (1a~1c, 3a~3c) |
| 14 | 허브 3번 「✓ 도전함/했음」·새해 도장은 **끝난 판(best) 기준**: 시작만 → 「▶ 지금 시작」, 진행 중 → 「▶ 이어하기」, 끝남 → 「✓ N점/귀환 못 함」 | 〃 (2a~2c, 4c) |
| 15 | ?devnow 12/31 23:59 공식 판 → 1/1 00:01: 12/31 「귀환 못 함」 0점, 1/1 첫 판 공식. 캠프 단계로 넘기면 0점 기록 없이 지우기만 | 〃 (4a~4d) |
| 16 | 다른 탭 경합: 날짜 넘김 0점(stale)보다 귀환 점수가 우선, 진짜 기록은 안 덮음 | 〃 (5a~5c) |
| 17 | 3번 일시정지 문구: 공식 판 「오늘 안에 다시 오면 이 판을 이어서 해요 / 자정이 지나면 「귀환 못 함」 0점」, 연습 판 「연습 판은 저장 안 돼요」 | 〃 (6a, 6b) |
| 18 | 2번 부적 카드 짝 줄 표시·설명 글 카드 안 | `node tools/sprint13-check.js` (8) |
| 19 | 1·3번 데일리 표 끝(`FIX_END`) 14일 전부터 **개발 주소에서만** 콘솔 경고 | 〃 (9) |
| 20 | 2번 부적 균형: 부적 하나만 쥔 처음 봇 5층 최고-최저 ≤15pp | `node games/02-block-raid/tools/bot-sim.js 1000 --charm-table` |
| 21 | 허브 켠 채 ?devnow 2026-12-31T23:58 → 0시 뒤 1분 안에 새해 배지·꽃가루 **1회**·도장판 켜짐, 공유 「🎉 2027 첫 기록」 | `node tools/sprint14-check.js` (A) |
| 22 | 1/1·1/2 시드 = 운영 표(1번 `docs/bot/sky-raid-daily.json`, 3번 `docs/bot/dig-daily.json`), 12/31 과 다름, 3번 공유 「2027 첫 기록」은 1/1 만 | 〃 (B) |
| 23 | 3번 1/1 23:58 공식 판 → 1/2 00:03 일시정지 「날짜가 바뀌었어요…」 → 귀환 「1/1 기록 N점! (시작한 날)」 → 허브 1/1 칸 도장(소급). 기록 안 된 귀환은 「기록 안 됨」 | 〃 (C) |
| 24 | 지켜주기: 1/3 에 1/2 빈 날 → 지켜줌 1개, 1/5 에 1/4 두 번째 빈 날 → 빈칸, 오늘·미래 칸 대상 아님, 「지켜주기 1장/사용함」 | 〃 (D) |
| 25 | 7칸 = 도장 + 지켜줌 → 표하슬핑 축하 배지 (오늘 칸이 비면 없음) | 〃 (E) |
| 26 | 1/2 새해 문구·꽃가루 꺼짐(도장판은 켜짐), 1/8 도장판 꺼짐 | 〃 (F, G) |
| 27 | 375px 도장판 잘림·가로 넘침 없음, 글자 대비 4.5:1 이상 | 〃 (H) |
| 28 | 「게임랜드」 버튼: 1~4번 타이틀 왼쪽 위(12,12) 라벨 44 높이·96+ 너비·15px, `shared/home.svg` 보임, 플레이 중 일시정지 맨 아래 줄 「게임랜드로」, 누르면 0.92 → 허브, 저장 유지(2번 판·3번 이어하기) | `node tools/sprint14-check.js` (②) |

## 결과 기록
- 2026-12-31 (회의 #12·#13): 아래 「실행 기록」 참고.

## 실행 기록
- 2026-12-31 회의 #12 (로컬 file://): `tools/smoke.js` 5/5 통과(콘솔 에러 0, 가로 넘침 없음) · `tools/sprint12-check.js` 52/52 통과 · 2번 봇 1000판 처음 38.9% / 잘함 72.5% / 무작위 1.6%, 처음 봇 최대 층 낙폭 9.6pp, 1층 99.8% · 3번 `daily-test.js` ALL PASS.
- 2026-12-31 회의 #13 ① (로컬 file://): `tools/sprint13-check.js` 23/23 통과 · `tools/sprint12-check.js` 52/52 통과 · `tools/smoke.js` 5/5 통과 · 3번 `daily-test.js` ALL PASS.
- 2026-12-31 회의 #13 ②③ (로컬 file://): `tools/sprint13-check.js` 28/28 · `sprint12-check.js` 52/52 · `smoke.js` 5/5 · 3번 `daily-test.js` ALL PASS · 2번 봇 1000판 처음 39.7% / 잘함 71.5% / 무작위 2.1%, 1층 99.8%, 최대 층 낙폭 7.6pp · 부적 표 처음 봇 격차 2.4pp.
- 2026-12-31 회의 #14 ① (로컬 file://): `tools/sprint14-check.js` (A)~(H) 30/30 · `sprint13-check.js` 28/28 · `sprint12-check.js` 52/52 · `smoke.js` 5/5 · 3번 `daily-test.js` ALL PASS.
- 2026-12-31 회의 #14 ② (로컬 file://): `tools/sprint14-check.js` 49/49 (① 30 + ② 19) · `sprint13-check.js` 28/28 · `sprint12-check.js` 52/52 · `smoke.js` 5/5 · 3번 `daily-test.js` ALL PASS.
- 2026-12-31 5번 v0.1 (로컬 file://): `tools/smoke.js` 6/6(허브 + 5게임) · `sprint12-check.js` 52/52 · `sprint13-check.js` 28/28 · `sprint14-check.js` (아래 실행 기록 참고) · 5번 `verify.js` 3,977 퍼즐 · `bot-sim.js` 쉬움 첫 판 90% 65s · `play-check.js` 21/21.
