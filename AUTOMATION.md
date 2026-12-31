# 늘좋은교회 홈페이지 자동화 운영 가이드 (Step 2)

Cloudflare Pages 정적 웹사이트는 `main` 브랜치의 `data/*.json` 및 `data/evergoodch.ics` 파일이 갱신되면 자동으로 최신 화면이 배포됩니다.

## 1. YouTube 설교 RSS 자동 연동 (`sync-youtube.yml`)

API 키 없이 YouTube 공식 RSS 피드만으로 최신 설교를 가져옵니다. (조회수·추천수 등 불필요한 메타데이터 제외)

1. GitHub 저장소 상단 **Settings → Secrets and variables → Actions → Variables** 탭으로 이동합니다.
2. **New repository variable**을 클릭해 아래 변수를 등록합니다.
   - Name: `YOUTUBE_CHANNEL_ID`
   - Value: 교회 유튜브 채널 ID (`UC...` 로 시작하는 24자리 문자열)
3. 매주 주일 오후(13시·16시·19시 KST 무렵)와 월~토 오전 10시·오후 8시 무렵에 자동 수집되며(GitHub 사정으로 몇 시간 늦을 수 있음), **Actions → Sync YouTube Sermons (RSS) → Run workflow** 버튼으로 수동 실행도 가능합니다.
4. 주일이 된 `data/preview.json`(말씀 미리 보기)은 금주의 말씀으로 옮기고, 있던 말씀은 아카이브로 내립니다.
5. 주일 본문(`previewVerses`)와 묵상 글(`meditation`)은 기존에 작성해 둔 내용이 있으면 자동으로 보존됩니다.
6. **쇼츠(Shorts) 자동 제외:** 일반 영상 피드(`UULF`) 우선 수집 + RSS `/shorts/` 링크·`#shorts`/`#쇼츠` 태그 필터 + `/shorts/{videoId}` HEAD 검증을 거쳐 쇼츠 영상은 연결하지 않습니다.
7. **YouTube 장애 대응:** YouTube RSS는 가끔 모든 피드에 HTTP 503을 돌려줍니다. 실패한 피드만 최대 약 10분 동안 다시 읽고, 그래도 안 되면 기존 말씀을 그대로 두고 경고만 남깁니다. 마지막 성공(`data/sermons.json`의 `updatedAt`)이 3일을 넘기면 그때 실패 메일로 알립니다.
8. **새벽예배 분리:** 새벽예배는 최근 7개, 그 밖의 지난 말씀은 최근 10개를 따로 남깁니다. `sermons.html`에서도 "새벽예배 말씀"으로 나누어 보여 줍니다.

## 2. 주보 PDF 업로드 & 자동 파싱 (`parse-bulletin.yml`)

> **2027년 새 주보부터는 이 방법을 쓰지 않습니다.** 주보 관리자의 "홈페이지에 올리기" 버튼을 쓰고, `import-bulletin.yml`이 저장소로 옮깁니다([설명](bulletin-admin/README.md)). 아래는 예전 모양의 주보 PDF에만 맞습니다.

1. GitHub 웹(또는 모바일 앱)에서 `bulletins/` 폴더로 들어가 **`YYYY-MM-DD.pdf`** (예: `2027-01-03.pdf`) 파일을 업로드하고 `main`에 커밋합니다.
2. `Parse Weekly Bulletin PDF` 워크플로우가 자동 실행되어 `data/news.json`과 `data/preview.json`(말씀 미리 보기)을 갱신합니다.
3. **자동 추출 항목:**
   - PDF 주보 다운로드 링크 (`bulletins/YYYY-MM-DD.pdf`)
   - 지난 주보 다운로드 목록: 화면에는 가장 최근 주보의 내용만 나오고, 이전 주보는 최근 12개까지 PDF 다운로드만 제공합니다. 이전 PDF를 `bulletins/`에서 지우지 마세요.
   - 주일 1·2·3부 설교 제목과 성경 본문: `preview.html`에 날짜와 함께 미리 나오고, 그 주일이 되면 "말씀 보기"로 넘어갑니다.
   - 주간 교회소식·광고
   - 온라인 헌금 계좌 안내 (성도님들의 원격 헌금을 돕기 위해 은행·계좌번호·예금주를 그대로 추출·표시)
   - 교회 및 목회자 연락처 보존
   - 다음 주 봉사자 목록 (성함 마스킹이 필요할 경우 `--mask-names` 옵션 선택 가능)
4. **읽지 못한 내용이 있을 때:**
   - 주보 편집 과정에서 **그림으로 들어간 문장**은 읽을 수 없습니다. 해당 광고 번호가 실행 결과에 경고로 표시되고, 주보 카드에 원본 확인 안내가 붙습니다.
   - 광고나 봉사자를 전혀 읽지 못하면 지난주 내용을 남기지 않고 PDF 안내 문구로 바꾼 뒤, 워크플로우를 실패로 표시해 알립니다. 같은 이름으로 PDF를 다시 올리면 다시 읽습니다.
   - `1월 1일(월)`처럼 날짜와 요일이 맞지 않으면 고치지 않고 알립니다. PDF를 고쳐 같은 이름으로 다시 올리면 다시 읽습니다.
   - 건축 헌금은 없으므로 주보에 계좌가 적혀 있어도 싣지 않습니다(`EXCLUDED_OFFERING_KEYWORDS`).
   - 헌금 계좌가 기존보다 적게 읽히면 기존 계좌를 그대로 유지하고 알립니다.
   - 설교 제목을 읽지 못하면 화면에 "설교 제목은 주보에서 확인해 주세요"로 나오고 실패로 알립니다. `data/preview.json`에 제목과 본문을 직접 적으면 됩니다.
5. 로컬에서 테스트하려면 `pip install pypdf`가 필요합니다.

## 3. 구글 캘린더 동기화 & `.ics` 일정 구독 (`sync-calendar.yml`)

1. **`data/events.json` 직접 관리:** 일정을 수정해 커밋하면 `data/evergoodch.ics`와 각 일정의 **구글 캘린더 추가** 링크가 자동 갱신됩니다.
2. **구글 캘린더 자동 연동(선택):**
   - 구글 캘린더 설정에서 교회 공개 캘린더의 **iCal 형식의 공개 주소(`.ics`)**를 복사합니다.
   - GitHub **Settings → Secrets and variables → Actions → Variables**에 `GOOGLE_CALENDAR_ICS_URL` 변수로 등록하면 매일 오전 6시(KST) 자동 동기화됩니다.
3. 성도님들은 `news.html`의 **전체 일정 캘린더 저장 (.ics)** 버튼으로 아이폰·안드로이드·아웃룩 캘린더에 한 번에 등록할 수 있습니다.

## 로컬 수동 테스트 명령어

```bash
# 캘린더 .ics 재생성
python3 scripts/generate_calendar.py

# 전체 자동화 단위 테스트 실행
python3 scripts/test_automation.py
```

## 4. 영어 자동 번역 (`translate-en.yml`)

주보, 설교, 일정, 기도제목이나 화면 글이 바뀌면 **새로 생긴 한글 문장만** 번역해 `data/en.json`에 저장합니다. 이미 번역된 문장은 다시 보내지 않습니다.

1. **처음 한 번 준비:** 저장소 **Settings → Secrets and variables → Actions → Secrets**에 아래 두 값을 등록합니다. 값은 파일이나 대화에 적지 마세요.
   - `CLOUDFLARE_API_TOKEN`: Cloudflare **Workers AI → REST API → Workers AI API 토큰 생성**에서 만든 토큰
   - `CLOUDFLARE_ACCOUNT_ID`: 같은 화면에 나오는 계정 ID
2. 등록하기 전에는 새 문장이 영어 화면에도 한글로 나오고, 실행 결과에 경고만 남습니다.
3. **비용:** Workers AI 무료 사용량은 하루 10,000 뉴런입니다. 문장 7개를 번역하는 데 약 11 뉴런을 썼습니다(2026-12-27 확인). 무료 요금제에서는 한도를 넘으면 요금이 나오지 않고 요청이 거절됩니다.
4. **고정 영어 바꾸기:** `data/en-glossary.json`을 고쳐 `main`에 커밋하면 이미 번역된 글까지 다시 맞춥니다.
5. 한글이 남거나 전화번호가 달라진 번역은 쓰지 않습니다. 번역하지 못한 문장이 있으면 워크플로우가 실패로 알립니다.
