# BWebGame

Original browser game built by the BWebGame team (planner, developer, designer, tester, market analyst).

- `docs/` design docs and meeting decisions (`GDD.md`, `CHANGELOG.md`)
- `game/` playable build (open `game/index.html`)

## 와르르 버기 스쿼드 (Buggi Crash Squad)
숫자 블록 벽이 내려온다! 초록 버기를 드래그로 움직이면 손가락 쪽으로 공이 자동 연사된다. 블록을 와르르 부숴 경험치를 모으고 레벨업 카드(같은 카드 2번 = 진화)로 빌드를 키운다. 방울에 갇힌 노란 친구들을 구출하면 옆에 서서 같이 쏜다. 2:30을 버티면 화면 안에 보스 블록이 나타난다. 최고 기록은 점수다.

- **실행**: `game/index.html`을 더블클릭하면 브라우저에서 바로 실행된다(file://). 빌드나 설치는 필요 없다.
- **로컬 서버**(선택, 모바일 기기 테스트용): 저장소 루트에서 `python -m http.server 8000`을 실행한 뒤 `http://localhost:8000/game/`을 연다.
- **조작**: 드래그 = 이동 + 조준, 손을 떼도 마지막 방향으로 계속 발사. 키보드 ←/→, 게임오버 화면에서 Space 또는 탭으로 다시 시작.
- 설계 문서: `docs/GDD.md`, 변경 기록: `docs/CHANGELOG.md`
- 이전 게임 「먹실 홉」(폐기)은 `archive/ink-hop/`에 보관돼 있다.
