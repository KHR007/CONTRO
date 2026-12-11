# CONTRO

논란과 이슈를 주제로 글, 투표, 티어리스트, 이상형 월드컵을 공유하는 커뮤니티입니다.

## Windows에서 실행

Node.js 24 이상을 설치한 뒤 `START_WINDOWS.bat`을 실행하거나 PowerShell에서 `node local.mjs`를 실행합니다. 기본 주소는 각각 `http://127.0.0.1:8766`과 `http://127.0.0.1:8765`입니다. `CONTRO_PORT` 환경 변수로 직접 실행할 때 포트를 변경할 수 있습니다.

게시글과 계정은 실행한 컴퓨터의 `data/contro.sqlite`에 저장됩니다. 데이터베이스와 백업 파일은 GitHub에 포함되지 않으므로 다른 환경에서 실행하면 빈 데이터베이스로 시작합니다.

## 빌드

`node build.mjs --build`를 실행하면 호스팅용 출력이 `dist/`에 생성됩니다. `dist/`, 로컬 데이터, 런타임 실행 파일 및 환경 변수 파일은 Git에서 제외합니다.

## Vercel 준비

Vercel 설정은 `vercel.json`과 `api/[...path].mjs`에 있습니다. 빌드는 `npm run build`이며 정적 출력은 `public/`입니다. `TURSO_DATABASE_URL`과 `TURSO_AUTH_TOKEN`은 서버 환경 변수로만 설정해야 하며 코드, 브라우저, Git에 넣지 않습니다.

빈 libSQL 호환 데이터베이스를 만든 뒤 안전한 로컬 환경에서 위 두 환경 변수를 설정하고 `node scripts/init-remote.mjs`를 한 번 실행합니다. 이 명령은 테이블이 이미 존재하면 중단합니다. 로컬 SQLite와 온라인 데이터베이스는 별도이며 로컬 게시물이나 계정은 자동 업로드되지 않습니다.

`node tests/remote-adapter.test.mjs`로 모의 데이터베이스를 이용한 API 및 트랜잭션 검사를 실행할 수 있습니다. 실제 서비스에 공개하기 전에 원격 데이터베이스 연결과 Vercel 배포, 인증 및 보안 검증을 추가로 수행해야 합니다.
