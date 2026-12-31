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
| 10 | 2번 봇 곡선 (처음 봇 5층 30~40%, 잘함 70~80%, 무작위 ≤3%, 층 낙폭 ≤20pp, 1층 그대로) | `node games/02-block-raid/tools/bot-sim.js 1000` |
| 11 | 3번 데일리 시드 단위 테스트 | `node games/03-buggi-dig/tools/daily-test.js` |
| 12 | 운영 Pages 200 + 콘솔 에러 0 | `node tools/smoke.js --url https://jetbench.github.io/bwebgame/` |

## 결과 기록
- 2026-12-31 (회의 #12): 아래 「실행 기록」 참고.

## 실행 기록
- 2026-12-31 회의 #12 (로컬 file://): `tools/smoke.js` 5/5 통과(콘솔 에러 0, 가로 넘침 없음) · `tools/sprint12-check.js` 52/52 통과 · 2번 봇 1000판 처음 38.9% / 잘함 72.5% / 무작위 1.6%, 처음 봇 최대 층 낙폭 9.6pp, 1층 99.8% · 3번 `daily-test.js` ALL PASS.
