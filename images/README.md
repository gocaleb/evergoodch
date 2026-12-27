# 교회 이미지 안내 (`images/`)

같은 파일명으로 덮어쓰면 HTML 수정 없이 바뀝니다. 사진 내용이 달라지면 해당 HTML의 `alt`도 고쳐 주세요.

| 파일명 | 쓰이는 곳 | 권장 크기 | 현재 상태 |
| --- | --- | --- | --- |
| `sanctuary-hero.jpg` | `index.html` 첫 화면 | 1600×900 | **실제 사진:** 2017년 집중신학원, 본당 |
| `worship-word.jpg` | `about.html` | 1200×900 | **실제 사진:** 2017년 부활절 성찬예식 |
| `fellowship-community.jpg` | `welcome.html` | 1200×900 | **실제 사진:** 2016년 성탄전야 단체사진 (원본 960×720) |
| `album-outdoor-retreat.jpg` | 숨겨진 앨범 1번 | 1200×900 | 임시 생성 이미지 |
| `album-praise-night.jpg` | 숨겨진 앨범 2번 | 1200×900 | 임시 생성 이미지 |

## 알아 둘 점
- 실제 사진은 예전 홈페이지(`evergoodch.cafe24.com`)의 "늘좋은 앨범"에서 가져왔습니다. 그 주소를 `<img src>`로 직접 연결하면 봇 방지 쿠키 때문에 깨지므로 반드시 이 폴더에 저장하세요.
- `data/albums.json`의 4개 앨범은 제목과 날짜가 예시라 화면에서 숨겨져 있습니다. 실제 앨범을 넣을 때 사진, 제목, 날짜, `alt`, `googlePhotosUrl`을 함께 바꿔 주세요.
