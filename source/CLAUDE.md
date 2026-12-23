# 다시봄(Dasibom) 프로젝트 지침
유튜브 영상을 태그로 정리하는 설치형 웹앱(PWA). 설계: docs/설계서.md. 튜브폴더와 **별개 앱**(튜브폴더 폴더는 고치지 않는다).

## 명령
- 시험: `npm test` / 빌드: `npm run build` / 화면 흐름 시험: 빌드 후 `python3 e2e/flow.py`(playwright, 유튜브 모의 응답)
- 연결 폴더(VM)에서는 파일 삭제가 막혀 `npm install`이 실패할 수 있다. 작업 공간에 복사해 빌드한다.

## 승인 필요
설계 변경, 의존성 추가·제거, 데이터 삭제, git push·저장소 생성, 게시(GitHub Pages), 구글 설정.
승인된 의존성: react, react-dom / vite, @vitejs/plugin-react, typescript, vitest, @types/react, @types/react-dom, fake-indexeddb

## 규칙
- 화면 색은 src/styles.css의 이름표만 쓴다(라이트·다크 모두 점검). 터치 대상 44px 이상, 360px 폭 기준.
- 휴대폰에서는 앱이 파일을 만들지 않는다. 다른 폴더 접근 권한을 요청하지 않는다(동기화·사진 앱 원칙).
- IndexedDB 이름 `dasibom-db`, localStorage 접두어 `dasibom.` (같은 github.io 주소의 다른 앱과 구분).
- 저작권 표식: `src/main.tsx`, `public/sw.js` 2곳. `scripts/check-fingerprint.mjs`가 빌드 전후 검사. vite.config의 `comments.legal`을 지우면 화면 쪽 표식이 사라진다. 표식 문구는 설명서에 넣지 않는다.
- 라이선스 고지: `public/THIRD_PARTY_NOTICES.txt`는 `npm run notices`로만 만든다. 앱 진입점: 설정 > 정보.
- 사용설명서: `public/help.html`(설정 > 정보). 기능을 바꾸면 함께 고친다.
- 증빙: `증빙\`는 추가만 한다.
- 테마 선택값: localStorage `dasibom.theme`.

## 진행 상태 (2026-12-24)
- 1단계(담기·태그·검색·기록·백업)·2단계 동기화 구현·게시. 3단계(지인 배포) 준비 중: 점검 결과는 docs/점검표.md.
- 게시 주소 https://fics01287-arch.github.io/dasibom/ 에서 PC 유튜브 담기·재생 확인(2026-12-23). 미확인: 실제 안드로이드 설치·공유로 담기.
- 입력 상자는 휴대폰 '뒤로'·Esc로 닫힌다(CloseWatcher, src/ui/common.tsx).
- 공개 저장소 github.com/fics01287-arch/dasibom: `증빙\`는 올리지 않는다. main 맨 위 = 게시 파일(dist, GitHub Pages), 소스 = main의 `source/` 폴더(웹 올리기).
