# CLAUDE.md — 대한예수교장로회 늘좋은교회 홈페이지 (`evergoodch`)

이 문서는 Claude, Antigravity 등 모든 작업자가 이 저장소의 제작 방향, 디자인 원칙, 데이터 구조, 자동화 파이프라인, 그리고 향후 사진 교체 작업을 일관성 있게 이어갈 수 있도록 정리한 프로젝트 가이드입니다.

---

## 1. 프로젝트 개요 및 핵심 원칙

- **대상 교회:** 대한예수교장로회 늘좋은교회 (`Ever Good Presbyterian Church`)
  - 소속 교단: 한국기독교총연합회(한기총) 회원교단 대한예수교장로회 총회(개혁)
  - 창립일: 2000년 7월 14일
  - 위임목사: 김완식 (`Pastor Kim Wan-Sik`) / 부목사: 윤종혁
  - 시무장로: 김장철, 정순자, 장우성, 강해열, 김용녀, 박성준, 조미영
  - 파송 선교사: 장주하(요르단), 아론 디아스(페루) / 협력 선교지: 다니엘 목사(네팔), 킨다이 목사(에티오피아)
  - 주소: `06270 서울시 강남구 남부순환로365길 34` (3호선·신분당선 양재역 4번 출구 도보 약 10~12분, 770m)
- **호스팅 환경:** **Cloudflare Pages** (무빌드 정적 호스팅)
  - Framework preset: `None`
  - Build command: *(비워둠)*
  - Build output directory: `/`
- **기술 스택 원칙:** **순수 HTML / CSS / Vanilla JS**
  - React, Vite, Next.js, TailwindCSS 등 무거운 프레임워크·번들러를 추가하지 마세요.
  - HTML과 데이터를 완전히 분리해 `data/*.json` 갱신만으로 홈페이지가 자동 업데이트되는 구조를 유지하세요.

---

## 2. 디자인 · UX 및 콘텐츠 공개 원칙 (필수 준수)

### 디자인 & UX
- **톤앤매너:** 깔끔하고 따뜻한 미니멀리즘 교회 웹사이트 (베이직교회·삼일교회·분당우리교회 스타일 지향)
- **색상 토큰 (`css/style.css`):**
  - 배경: `#faf8f4` (따뜻한 아이보리) / `#f3eee5` (샌드)
  - 포인트: `#2c493e` (딥 올리브 그린) / `#8c6a43` (앤티크 오크 브라운)
  - 본문 잉크: `#201e1b` / 보조 `#504a42`
- **모바일 최우선(Mobile-First):**
  - **큰 글자 유지 (사용자 확정: 성도 평균 연령 고려):** `html { font-size: 112.5% }` (1rem = 18px) 기준 본문 18px~19.7px, 태그·날짜 같은 작은 글자도 `0.95rem`(약 17px) 이상, `word-break: keep-all`
  - 버튼·카드·메뉴 터치 영역 최소 `48px` 이상 유지
- **절대 금지 사항:**
  - 구식 게시판 리스트(40개 나열 등) 금지
  - `Views`, `Vote`, `Play` 같은 불필요한 메타데이터 노출 금지
  - 팝업창, 과한 장식, 어지러운 슬라이더 금지

### 연락처 및 헌금 계좌 공개 정책 (사용자 명시 확정)
> **중요:** 초기 기획서에는 비공개였으나, **사용자가 명시적으로 공개 노출을 확정**했습니다. 절대로 삭제하거나 마스킹 처리하지 마세요.
- **온라인 헌금 계좌 (원격 성도님 헌금 지원용 — 1-tap 복사 버튼 유지):**
  - 일반 헌금: **우리은행 `1005-300-980860`** / 예금주: **늘좋은교회**
  - 건축 헌금: **농협은행 `301-0391-5582-61`** / 예금주: **늘좋은교회**
- **교회 및 목회자 연락처 (성도님 긴급·심방 연락용):**
  - 교역자실: `(02)487-8691` / 팩스: `(02)488-3394`
  - 목양실: `(02)487-8591` (바로구원)
  - 휴대폰: `010-3545-2142`
  - 이메일: `ws2020@hanmail.net`

---

## 3. 메뉴 구조 및 파일 맵

상단 내비게이션은 5개 항목 이내로 간결하게 유지합니다 (`홈`, `교회소개`, `예배·말씀`, `교회소식`, `앨범·새가족` 드롭다운).

```text
/
├── index.html                   # 메인 (히어로 → 4대 빠른메뉴 → 주일 1·2·3부 설교 → 매일 20초 기도 → 소식·일정 → 앨범 → 온라인 헌금 → 푸터)
├── about.html                   # 교회소개 (2027 표어·3대 미션, 연혁, 섬기는 분들, 연락처, 양재역 오시는 길·버스정류장)
├── sermons.html                 # 예배·말씀 (실제 예배시간표, 최신 주일 1·2·3부 말씀 미리읽기, 지난 주 메시지 아카이브)
├── news.html                    # 교회소식 (최근 주보 내용 + PDF 주보 다운로드, 지난 주보는 다운로드만, 온라인 헌금 계좌, 주간 광고, 목회자 동향 일정표 + .ics/구글캘린더, 다음 주 봉사자)
├── gallery.html                 # 늘좋은 앨범 (구글 포토 공유 앨범 링크 카드)
├── welcome.html                 # 새가족 안내 (방문 3단계, 복음 메시지 '첫 번째 만남', 영접기도, 5대 확신 성경구절)
├── css/style.css                # 통합 반응형 디자인 시스템
├── js/main.js                   # JSON 렌더링, Popover 내비게이션, 요일별 20초 기도 순환(KST), 복사 버튼
├── images/                      # 교회 대표 이미지 (현재 임시 이미지 → 추후 실제 사진 교체 예정, images/README.md 참고)
├── bulletins/                   # 주간 주보 PDF 업로드 폴더 (현재 2026-12-27.pdf 반영)
├── .nojekyll                    # GitHub Pages 테스트 배포용 정적 서빙 설정
├── data/
│   ├── sermons.json             # 1·2·3부 주일 말씀 + YouTube RSS 자동 동기화 아카이브
│   ├── news.json                # 최근 주보 날짜·PDF 경로, 지난 주보 목록(pastBulletins), 온라인 헌금 계좌, 주간 광고, 다음 주 봉사자
│   ├── events.json              # 목회자 동향 및 주요 일정
│   ├── evergoodch.ics           # 자동 생성 RFC 5545 캘린더 피드 (Asia/Seoul)
│   ├── prayers.json             # 매일 20초 기도 (핵심 한 문장 prayerShort + 짧은 말씀 + 접어둔 상세 기도제목 details)
│   └── albums.json              # 구글 포토 공유 앨범 목록
├── scripts/
│   ├── sync_youtube.py          # @EverGoodChurch YouTube RSS 수집기 (API 키 불필요)
│   ├── parse_bulletin.py        # 주보 PDF 파싱 (광고·봉사자·헌금 계좌 추출, 지난 주보 목록, 요일 오류 알림, 동일 날짜 중복 덮어쓰기 방지)
│   ├── generate_calendar.py     # 구글 캘린더 병합 및 data/evergoodch.ics 생성기
│   └── test_automation.py       # 자동화 단위·통합 테스트
└── .github/workflows/
    ├── sync-youtube.yml         # YouTube RSS 정기/수동 동기화 (YOUTUBE_CHANNEL_ID=UCNGH64ZQv0BFFgNmJsFX-qQ 설정 완료)
    ├── parse-bulletin.yml       # bulletins/**/*.pdf 푸시 시 자동 실행
    └── sync-calendar.yml        # data/events.json 변경 및 매일 자동 .ics 갱신
```

---

## 4. 현재 남은 작업 (TODO — 사진 및 외부 링크 교체)

### ① 실제 교회 사진 교체 (최우선 예정 작업)
현재 `images/` 폴더의 5개 JPG는 **임시 생성 이미지**입니다. 사용자가 실제 교회 사진을 전달하면 **파일명을 그대로 덮어쓰기**만 하면 모든 HTML·JSON에 즉시 반영됩니다. 상세 매핑은 [`images/README.md`](images/README.md)를 참고하세요.

| 파일 경로 | 사용 위치 | 권장 비율 / 크기 | 비고 |
| --- | --- | --- | --- |
| `images/sanctuary-hero.jpg` | `index.html` 히어로 배경 | 16:9 가로 (1600×900 권장) | `fetchpriority="high"` 유지 |
| `images/worship-word.jpg` | `about.html` 교회소개, `data/albums.json` 4번 | 4:3 가로 (1200×900 권장) | 본당 예배·성찬·말씀 사진 권장 |
| `images/fellowship-community.jpg` | `welcome.html` 새가족, `data/albums.json` 3번 | 4:3 가로 (1200×900 권장) | 전교인 단체·환영 친교 사진 권장 |
| `images/album-outdoor-retreat.jpg` | `data/albums.json` 1번 카드 | 4:3 가로 (1200×900 권장) | 야외 친교·가족캠프 사진 권장 |
| `images/album-praise-night.jpg` | `data/albums.json` 2번 카드 | 4:3 가로 (1200×900 권장) | 렘넌트 특송·찬양 기도회 사진 권장 |

- **주의:** 기존 워드프레스(`evergoodch.cafe24.com`)는 Cafe24 봇 방지 JS 쿠키(`cupid.js`)가 걸려 있으므로 **외부 URL을 `<img src>`로 직접 핫링크하지 마세요.** 반드시 로컬 `images/` 폴더에 JPG/WebP 파일로 저장해 커밋해야 합니다.

### ② 구글 포토 공유 앨범 링크 교체
- `data/albums.json`의 각 항목 `googlePhotosUrl`은 현재 `https://photos.google.com/` 임시 링크입니다. 실제 구글 포토 공유 앨범 URL(`https://photos.app.goo.gl/...`)을 받으면 `data/albums.json`만 수정하면 됩니다.

---

## 5. 화면 확정 사항 (2026-12-27 사용자 결정, 임의로 되돌리지 마세요)

### 교회소식 화면
- **글자:** 성도 평균 연령이 높으므로 작게 하지 않습니다 (크기 기준은 2장).
- **날짜:** 광고 항목마다 날짜를 붙이지 않습니다. "주간 교회소식 · 광고" 제목 아래와 홈의 교회소식에 주보 날짜(`weekLabel`)를 한 번만 표시합니다.
- **광고:** 제목과 한 줄 요약만 보이고, 누르면 전체 내용이 펼쳐집니다.
- **주보:** 화면에는 가장 최근 주보의 내용만 싣습니다. 지난 주보는 페이지 맨 아래 "지난 주보"에서 PDF 다운로드만 제공합니다(최근 12개, 없으면 숨김). 버튼 문구는 "PDF 주보 다운로드"입니다.
- **봉사자:** "1부 유형철 안수집사, 2부 정순자 장로"처럼 예배를 먼저 씁니다. 한 줄에 들어가면 한 줄로, 넘치면 쉼표 뒤에서 줄을 바꿉니다. `data/news.json`에는 주보 그대로 `이름(1부)`로 두고 `js/main.js`의 `renderPeople`이 화면에서 순서를 바꿉니다.
- **안내 문구:** 파일 형식 설명처럼 성도에게 필요 없는 말은 넣지 않습니다.

### 매일 20초 기도 (홈 화면)
- **컨셉:** 성도님들이 잠깐 보고 머릿속에 오래 머물도록 하는 **‘매일 20초 기도’** 방식입니다. 긴 기도문을 펼치지 않고 **핵심 한 문장(`prayerShort`) + 짧은 말씀 구절(`verseShort`, `reference`)**만 우선 크게 노출합니다.
- **상세 기도제목:** 주보 5면의 2027 언약기도 및 4개 선교지(네팔·에티오피아·요르단·페루) 전체 항목은 `details` 배열에 보관하고 `<details class="prayer-details">` (`자세한 기도제목 보기`)로 접어 두어 필요할 때만 펼쳐 볼 수 있게 유지합니다.
- **카운트다운 타이머 금지:** 조급함을 주는 초시계·프로그레스 바 등 장식적인 타이머 UI는 넣지 않습니다.

### 주보 PDF 자동 읽기에서 알아 둘 점
- 이 주보 PDF는 내부 글자 순서가 화면과 다릅니다. `pypdf`의 `layout` 모드를 쓰는 이유이므로 기본 모드로 되돌리지 마세요. 되돌리면 광고가 0건이 되고 봉사자 칸에 표어가 들어갑니다.
- 일부 문장은 글자가 아닌 **그림**이라 읽을 수 없습니다(12월 27일 주보의 3번 새가족 환영, 봉사자 표의 "다음주 / 1월 봉사자" 칸). 그래서 기도·특송은 다음 주, 헌금·안내는 월간 담당으로 코드에 정해 두었습니다.
- 읽지 못하면 지난주 내용을 남기지 않고 안내 문구로 바꾸며, 워크플로우를 실패로 표시합니다. 자세한 동작은 [`AUTOMATION.md`](AUTOMATION.md) 2장을 참고하세요.
- `bulletins/2026-12-27.pdf`는 원본의 `1월 1일(월)`을 `(금)`으로 고친 파일입니다. 원본으로 덮어쓰지 마세요.
- 실제 주보로 검증한 것은 12월 27일 한 부뿐입니다. 새 주보를 올리면 결과를 확인하세요.

---

## 6. 코드 수정 시 기술적 주의사항

1. **공통 헤더/푸터 동기화:** 정적 HTML 6개 파일(`index.html`, `about.html`, `sermons.html`, `news.html`, `gallery.html`, `welcome.html`)에 헤더와 푸터 마크업이 공통으로 들어 있습니다. 메뉴나 연락처·푸터를 수정할 때는 **6개 HTML 모두 동일하게 반영**하고, 각 페이지의 `aria-current="page"` 위치를 유지하세요.
2. **내비게이션 구현 (`js/main.js` `initNavbar`):**
   - 네이티브 Popover API(`popover="auto"`) + `ResizeObserver` 기반 `is-wide` 전환 방식입니다.
   - `popover` 속성은 폴리필 호환을 위해 반드시 `setAttribute()`/`removeAttribute()`로 조작하세요.
3. **아코디언 & 반응형 표:**
   - 교회소식 광고는 제목과 한 줄 요약만 보이고, 누르면 전체 내용이 펼쳐집니다(`js/main.js` `renderNotice`, 홈·교회소식 공용).
   - 주일 말씀 미리 읽기는 네이티브 `<details class="scripture-accordion">` + `<summary>`를 사용합니다(`<summary>` 안에 `<h3>` 등 헤딩 태그를 넣지 마세요).
   - 표(`.table-wrapper > table.data-table`)는 CSS Container Query(`@container (width < 600px)`)로 모바일 카드형 전환되며, 각 `<td>`의 `data-label` 속성이 모바일 라벨로 사용됩니다.
4. **XSS 방지:** `js/main.js`에서 JSON 데이터를 `innerHTML`로 렌더링할 때는 반드시 `escapeHtml()`을 거치세요.
5. **YouTube RSS 동기화 (`scripts/sync_youtube.py`):**
   - `@EverGoodChurch` 채널의 제목 없는 `늘좋은교회 실시간방송`과 비설교 영상(율동·전야축제 등)은 자동 제외됩니다.
   - 다가오는 주보 주일(`currentSunday.date`)보다 이전 날짜 영상은 `currentSunday`를 덮어쓰지 않고 `archive`로 병합됩니다.
6. **검증 명령어 (수정 후 반드시 실행):**
   ```bash
   python3 scripts/test_automation.py
   node --check js/main.js
   for f in data/*.json; do jq empty "$f"; done
   ```

---

## 7. 최근 업데이트 및 Claude 점검 요청 기록

### 2026-12-27 (Antigravity 작업)
1. **GitHub Pages 테스트 배포 활성화 (`42922cf`)**
   - `.nojekyll` 추가 및 `gocaleb/evergoodch` 저장소 공개(Public) 전환 후 GitHub Pages 활성화 완료.
   - 테스트 배포 주소: `https://gocaleb.github.io/evergoodch/` (`main` 브랜치 `/` 루트, HTTPS 적용, 모든 상대 경로 정상 동작 확인).
   - 추후 실제 교회용 Cloudflare Pages 본 배포 완료 후 GitHub Pages 비활성화 및 비공개 전환 가능.
2. **‘매일 20초 기도’ 컨셉 개편**
   - 기존 `매일 1분 언약기도 & 선교지 기도`를 **‘매일 20초 기도’**(`Daily 20-Second Prayer`)로 전환.
   - **변경 파일:**
     - `data/prayers.json`: 요일별 `prayerShort`(기억에 남는 핵심 한 문장), `verseShort`(짧은 말씀), `details`(주보 5면 전체 항목 배열) 구조로 개편.
     - `js/main.js`: `initDailyPrayer()`가 한 문장 기도(`.prayer-core`)와 짧은 말씀(`.prayer-verse-line`)을 우선 표시하고, 상세 목록은 `<details class="prayer-details">`로 접어 제공(기존 `prayer`/`verse` 필드 하위 호환 유지).
     - `css/style.css`: `.prayer-core`, `.prayer-verse-line`, `.prayer-details`, `.prayer-details-list` 스타일 추가(큰 명조체, 넉넉한 여백, 48px 수준 터치 영역).
     - `index.html`, `about.html`, `README.md`, `CLAUDE.md`: 제목·설명·문서를 `매일 20초 기도` 기준으로 일괄 동기화.
   - **Claude 점검 요청 항목:**
     - [ ] `index.html`의 ‘매일 20초 기도’ 카드 글자 크기·대비·여백이 모바일과 데스크톱 모두에서 어르신 성도님들이 잠깐 읽고 기억하기에 편안한지 점검
     - [ ] `data/prayers.json`의 요일별 `prayerShort` 7개 문장이 주보 5면의 2027 언약기도 및 4개 선교지(네팔·에티오피아·요르단·페루) 핵심을 정확히 담고 있는지 문구 검수
     - [ ] `자세한 기도제목 보기` `<details>` 펼침/접기 및 요일 버튼(`일~토`) 전환 시 레이아웃 깨짐이나 접근성 이슈가 없는지 확인
     - [ ] GitHub Pages 테스트 주소(`https://gocaleb.github.io/evergoodch/`) 반영 확인
