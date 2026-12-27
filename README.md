# 대한예수교장로회 늘좋은교회 홈페이지 (`evergoodch`)

Cloudflare Pages 정적 호스팅을 위해 **순수 HTML / CSS / Vanilla JS**로 구축한 모바일 최우선(Mobile-First) 반응형 교회 홈페이지 및 GitHub Actions 자동화 파이프라인입니다. (Step 1 + Step 2 완료)

## 폴더 구조

```text
/
├── index.html                   # 메인 페이지 (히어로, 4대 빠른메뉴, 주일 말씀 보기, 매일 1분 언약기도, 소식·일정, 앨범)
├── about.html                   # 교회소개 (2027 표어, 비전, 연혁, 섬기는 분들, 오시는 길)
├── sermons.html                 # 예배·말씀 (예배시간 안내, 최신 주일설교 1·2·3부, 말씀 보기, 지난 설교 아카이브)
├── preview.html                 # 말씀 미리 보기 (다가오는 주일)
├── news.html                    # 교회소식 (최근 주보 내용, PDF 주보 다운로드, 지난 주보, 목회자 동향 일정표 + .ics/구글캘린더, 다음 주 섬김이)
├── gallery.html                 # 늘좋은 앨범 (구글 포토 공유 앨범 링크 카드)
├── welcome.html                 # 새가족 안내 (환영 인사, 복음 메시지 '첫 번째 만남', 영접기도)
├── css/style.css                # 통합 반응형 디자인 시스템
├── js/main.js                   # JSON 데이터 렌더링, 네비게이션, 아코디언, 요일별 기도 로테이션
├── images/                      # 교회 예배당 및 앨범 대표 이미지
├── bulletins/                   # 주간 주보 PDF 업로드 폴더 (YYYY-MM-DD.pdf)
├── data/
│   ├── sermons.json             # 최신 설교 및 1·2·3부 본문
│   ├── news.json                # 주간 교회소식, 주보 PDF 링크, 다음 주 봉사자, 온라인 헌금 계좌
│   ├── events.json              # 목회자 동향 및 주요 일정
│   ├── evergoodch.ics           # 자동 생성 RFC 5545 교회 일정 캘린더 피드
│   ├── prayers.json             # 2027 언약기도 및 선교지(네팔·에티오피아·요르단·페루) 기도제목
│   └── albums.json              # 구글 포토 공유 앨범 목록
├── scripts/
│   ├── sync_youtube.py          # YouTube RSS 수집기 (API 키 불필요)
│   ├── parse_bulletin.py        # 주보 PDF 파서 (광고·봉사자·헌금 계좌 추출, 연락처와 계좌는 그대로 공개)
│   ├── generate_calendar.py     # 구글 캘린더 병합 및 data/evergoodch.ics 생성기
│   └── test_automation.py       # 자동화 스크립트 단위·통합 테스트
└── .github/workflows/
    ├── sync-youtube.yml         # YouTube RSS 정기/수동 동기화
    ├── parse-bulletin.yml       # 주보 PDF 업로드 시 자동 파싱
    └── sync-calendar.yml        # 일정 변경 및 매일 자동 .ics 재생성
```

## Cloudflare Pages 배포 설정

- **Framework preset:** `None`
- **Build command:** *(비워둠)*
- **Build output directory:** `/`

## 운영 및 협업 문서

- AI 작업 도구 안내 (Antigravity 등은 이 파일을 먼저 읽음): [`AGENTS.md`](AGENTS.md)
- 전체 제작 방향 · 디자인/콘텐츠 원칙 · 코드 수정 주의사항: [`CLAUDE.md`](CLAUDE.md)
- 임시 이미지 → 실제 교회 사진 교체 가이드: [`images/README.md`](images/README.md)
- Step 2 자동화(YouTube RSS · 주보 PDF · 캘린더 `.ics`) 운영 가이드: [`AUTOMATION.md`](AUTOMATION.md)
