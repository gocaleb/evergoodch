# 교회 이미지 교체 가이드 (`images/`)

현재 이 폴더의 JPG 파일 5개는 초기 레이아웃 확인용 **임시 이미지**입니다.
실제 늘좋은교회 사진으로 교체하실 때는 **아래 파일명 그대로 덮어쓰기**하시면 HTML/JSON 수정 없이 즉시 반영됩니다.

| 파일명 | 적용 페이지 / 섹션 | 권장 비율 및 크기 | 기존 카페24 앨범 추천 후보 |
| --- | --- | --- | --- |
| `sanctuary-hero.jpg` | `index.html` 메인 히어로 배경 | 16:9 가로 (1600×900, 300KB 이하 권장) | 창립17주년 기념예배 (`IMG_1625.JPG`) |
| `worship-word.jpg` | `about.html` 교회소개 / `albums.json` 4번 | 4:3 가로 (1200×900) | 2017년 부활절 성찬예식 (`IMG_1320.JPG`) |
| `fellowship-community.jpg` | `welcome.html` 새가족 / `albums.json` 3번 | 4:3 가로 (1200×900) | 2016 성탄전야 단체사진 (`IMG_5253.JPG`) |
| `album-outdoor-retreat.jpg` | `albums.json` 1번 앨범 썸네일 | 4:3 가로 (1200×900) | 2016 가족캠프 (`DSC03548.jpg` / `30.jpg`) |
| `album-praise-night.jpg` | `albums.json` 2번 앨범 썸네일 | 4:3 가로 (1200×900) | 렘넌트 주일 특송 (`IMG_1462.JPG`) |

## 주의사항
- `evergoodch.cafe24.com` 주소의 이미지를 외부 URL로 직접 링크하면 Cafe24 봇 방지 쿠키 때문에 화면에서 깨질 수 있습니다. 반드시 이미지 파일을 이 `images/` 폴더에 직접 저장해 주세요.
- 앨범 사진 교체와 함께 `data/albums.json`의 `title`, `date`, `alt`, `googlePhotosUrl`도 실제 행사에 맞게 함께 수정하시면 좋습니다.
