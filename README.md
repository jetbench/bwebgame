# 버기 게임랜드 (Buggi Gameland)

Original browser game collection built by the BWebGame team (planner, developer, designer, tester, market analyst).
버기와 친구들의 작은 브라우저 게임 모음. 순수 HTML/Canvas/JS, 빌드·설치 없음.

- **사이트**: https://jetbench.github.io/bwebgame/ (GitHub Pages, `main` 브랜치 루트, push하면 자동 배포)
- **허브**: 루트 `index.html` — 게임 카드 목록(번호, 이름, 한 줄 소개, 캔버스 미리보기, 플레이 버튼)
- **게임 목록**: `games/list.js`의 `window.BUGGI_GAMES` 배열(일반 script라 file://에서도 동작)
- **게임**: `games/NN-이름/` 폴더마다 하나. 모든 경로는 상대 경로(`/bwebgame/` 하위와 file:// 둘 다 동작)
- `docs/` 설계 문서와 회의 결정(`GDD.md`, `CHANGELOG.md`)
- `archive/` 폐기한 게임 보관(「먹실 홉」)

## 게임 목록
| 번호 | 게임 | 경로 |
|---|---|---|
| 01 | 와르르 버기 스쿼드 (Buggi Crash Squad) v0.3 | `games/01-buggi-squad/index.html` |
| 02 | 곧 공개 | — |

## 01 · 와르르 버기 스쿼드
숫자 블록 벽이 내려온다! 초록 버기를 드래그로 움직이면 손가락 쪽으로 공이 자동 연사된다. 블록을 와르르 부숴 경험치를 모으고 레벨업 카드(같은 카드 2번 = 진화, 진화 2개 = 합성)로 빌드를 키운다. 방울에 갇힌 노란 친구들을 구출하면 옆에 서서 같이 쏜다. 2:30을 버티면 화면 안에 보스 블록이 나타난다. 최고 기록은 점수다.

- **조작**: 드래그 = 이동 + 조준(엄지가 버기 근처면 좌우로 민 방향으로 조준이 돈다), 손을 떼도 마지막 방향으로 계속 발사. 키보드 ←/→, 게임오버 화면에서 Space 또는 탭으로 다시 시작. 오른쪽 위 집 버튼 = 게임 모음으로(판 도중에는 두 번).

## 실행
- `index.html`(허브)이나 `games/01-buggi-squad/index.html`을 더블클릭하면 브라우저에서 바로 실행된다(file://).
- **로컬 서버**(선택, 모바일 기기 테스트용): 저장소 루트에서 `python -m http.server 8000`을 실행한 뒤 `http://localhost:8000/`을 연다.

## 새 게임 추가
1. `games/NN-이름/index.html`을 만든다(상대 경로만 쓰기, 허브로 가는 링크는 `../../index.html`).
2. `games/list.js` 배열에 한 줄 추가(`no`, `status: 'live'`, `title`, `desc`, `tags`, `href`, `preview`). 미리보기 그림은 허브 `index.html`의 미리보기 함수에 추가한다.
