# CONTRO

논란과 이슈를 주제로 글, 투표, 티어리스트, 이상형 월드컵을 공유하는 커뮤니티입니다.

## Windows에서 실행

Node.js 24 이상을 설치한 뒤 `START_WINDOWS.bat`을 실행하거나 PowerShell에서 `node local.mjs`를 실행합니다. 기본 주소는 각각 `http://127.0.0.1:8766`과 `http://127.0.0.1:8765`입니다. `CONTRO_PORT` 환경 변수로 직접 실행할 때 포트를 변경할 수 있습니다.

게시글과 계정은 실행한 컴퓨터의 `data/contro.sqlite`에 저장됩니다. 데이터베이스와 백업 파일은 GitHub에 포함되지 않으므로 다른 환경에서 실행하면 빈 데이터베이스로 시작합니다.

## 빌드

`node build.mjs --build`를 실행하면 호스팅용 출력이 `dist/`에 생성됩니다. `dist/`, 로컬 데이터, 런타임 실행 파일 및 환경 변수 파일은 Git에서 제외합니다.
