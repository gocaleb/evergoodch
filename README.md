# 대한예수교장로회 늘좋은교회 홈페이지 (`evergoodch`)

Cloudflare Pages 정적 호스팅을 위해 **순수 HTML / CSS / Vanilla JS**로 구축한 모바일 최우선(Mobile-First) 반응형 교회 홈페이지입니다. (Step 1)

## 폴더 구조

```text
/
├── index.html          # 메인 페이지 (히어로, 4대 빠른메뉴, 설교 미리읽기, 매일 1분 언약기도, 소식·일정, 앨범)
├── about.html          # 교회소개 (2027 표어, 비전, 연혁, 섬기는 분들, 오시는 길)
├── sermons.html        # 예배·말씀 (예배시간 안내, 최신 주일설교 1·2·3부, 말씀 미리읽기, 지난 설교 아카이브)
├── news.html           # 교회소식 (주보 PDF 원본 보기, 주간 광고, 목회자 동향 일정표, 다음 주 섬김이)
├── gallery.html        # 늘좋은 앨범 (구글 포토 공유 앨범 링크 카드)
├── welcome.html        # 새가족 안내 (환영 인사, 복음 메시지 '첫 번째 만남', 영접기도)
├── css/style.css       # 통합 반응형 디자인 시스템
├── js/main.js          # JSON 데이터 렌더링 및 네비게이션·아코디언·요일별 기도 로테이션
├── images/             # 교회 예배당 및 앨범 대표 이미지
└── data/
    ├── sermons.json    # 최신 설교 및 1·2·3부 본문 미리보기
    ├── news.json       # 주간 교회소식, 주보 PDF 링크, 다음 주 봉사자 (개인정보 마스킹)
    ├── events.json     # 목회자 동향 및 주요 일정
    ├── prayers.json    # 2027 언약기도 및 선교지(네팔·에티오피아·요르단·페루) 기도제목
    └── albums.json     # 구글 포토 공유 앨범 목록
```

## Cloudflare Pages 배포 설정

- **Framework preset:** None
- **Build command:** (비워둠)
- **Build output directory:** `/`

## 로컬 미리보기

```bash
python3 -m http.server 8080
```

## 다음 단계 (Step 2 이후 예정)

- GitHub Actions 기반 YouTube RSS 자동 수집 → `data/sermons.json` 갱신
- 주보 PDF 파싱 자동화 → `data/news.json` / `data/sermons.json` 갱신
- 구글 캘린더 / `.ics` 일정 연동 → `data/events.json` 갱신
