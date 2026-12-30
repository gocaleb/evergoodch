# 주보 관리자

초대받은 담당자 2~3명이 이름과 비밀번호로 로그인해, 여러 기기에서 같은 주보를 이어서 만드는 페이지입니다(2026-12-30 사용자 결정). Cloudflare Worker `evergoodch`로 돌아가며, 주소는 `/admin/`입니다. 홈페이지 정식 공개와는 별개인 시험용입니다.

**이 저장소는 공개입니다.** 비밀번호, 설정 주소, 초대 주소, 실제 성도 이름이 든 주보 내용을 여기에 올리지 마세요. 실제 내용은 Cloudflare 안에만 있습니다.

| 파일 | 하는 일 |
|---|---|
| `worker.js` | 로그인, 담당자 초대와 삭제, 함께 쓰는 저장 공간(Durable Object `Office`), 화면 보내기 |
| `store.js` | 주보 만들기 화면을 저장 공간에 연결. 여러 기기가 겹쳐 고치면 덮지 않고 물어봄 |
| `build.mjs` | `jubo-demo/en.html`(체험용과 같은 코드)로 `app/index.html`을 만듦 |
| `app/index.html` | 만들어진 결과. 직접 고치지 않음 |
| `app/qrcode.js` | qrcode-generator 1.4.4 (MIT) |

## 고치는 방법

1. 배치는 `jubo-demo/`에서 고칩니다. 그다음 `node bulletin-admin/build.mjs`를 실행합니다.
2. 커밋하고 올린 뒤 `node bulletin-admin/build.mjs --app`이 보여 주는 값을 Worker의 `APP`에 넣어 다시 배포합니다. 화면 파일은 그 커밋에서 받아 확인한 뒤 KV에 보관합니다.

Worker에 필요한 것: `APP`(json), `SETUP_HASH`와 `SETUP_UNTIL`(처음 설정 주소의 SHA-256과 기한), `KV`, `OFFICE`(Durable Object), `ENGLISH`(서비스 연결 `evergood-bulletin-english`). KV의 `seed`에는 처음 화면에 넣을 실제 내용(`sample`), 정한 영어(`own`), 옮겨 올 순서지(`docs`)가 있습니다.

관리자가 비밀번호를 잊으면 새 `SETUP_HASH`와 `SETUP_UNTIL`로 다시 배포하고, 그 주소로 관리자를 다시 정합니다. 주보 내용은 그대로 남습니다.

## 정한 것

- 가입 화면은 없습니다. 관리자가 만든 초대 주소(3일, 한 번)로만 비밀번호를 정합니다. 관리자까지 5명까지입니다.
- 로그인은 30일 동안 유지됩니다. 비밀번호를 여러 번 틀리면 15분 쉽니다.
- "새 표지 만들기"는 "현재 준비 중인 기능입니다. 제작자에게 문의하세요."라고만 알립니다. 표지는 그려 둔 표지와 절기별 그림에서 고릅니다.
