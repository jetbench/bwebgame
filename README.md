# BWebGame

Original browser game built by the BWebGame team (planner, developer, designer, tester, market analyst).

- `docs/` design docs and meeting decisions (`GDD.md`, `CHANGELOG.md`)
- `game/` playable build (open `game/index.html`)

## 먹실 홉 (Ink Thread Hop) 실행 방법
- **그냥 열기**: `game/index.html`을 더블클릭하면 브라우저에서 바로 실행된다(file://). 빌드나 설치는 필요 없다.
- **로컬 서버**(선택, 모바일 기기 테스트용): 저장소 루트에서 `python -m http.server 8000`을 실행한 뒤 `http://localhost:8000/game/`을 연다.

조작: 화면을 누르고 있으면 실을 걸고, 떼면 날아간다(마우스·터치·스페이스바).
