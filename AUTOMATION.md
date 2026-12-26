# 늘좋은교회 홈페이지 자동화 운영 가이드 (Step 2)

Cloudflare Pages 정적 웹사이트는 `main` 브랜치의 `data/*.json` 및 `data/evergoodch.ics` 파일이 갱신되면 자동으로 최신 화면이 배포됩니다.

## 1. YouTube 설교 RSS 자동 연동 (`sync-youtube.yml`)

API 키 없이 YouTube 공식 RSS 피드만으로 최신 설교를 가져옵니다. (조회수·추천수 등 불필요한 메타데이터 제외)

1. GitHub 저장소 상단 **Settings → Secrets and variables → Actions → Variables** 탭으로 이동합니다.
2. **New repository variable**을 클릭해 아래 변수를 등록합니다.
   - Name: `YOUTUBE_CHANNEL_ID`
   - Value: 교회 유튜브 채널 ID (`UC...` 로 시작하는 24자리 문자열)
3. 이후 매주 주일 오후(13시·16시·19시 KST) 및 매일 오전 10시에 자동 수집되며, **Actions → Sync YouTube Sermons (RSS) → Run workflow** 버튼으로 수동 실행도 가능합니다.
4. 주일 본문 미리 읽기(`previewVerses`)와 묵상 글(`meditation`)은 기존에 작성해 둔 내용이 있으면 자동으로 보존됩니다.

## 2. 주보 PDF 업로드 & 자동 파싱 (`parse-bulletin.yml`)

1. GitHub 웹(또는 모바일 앱)에서 `bulletins/` 폴더로 들어가 **`YYYY-MM-DD.pdf`** (예: `2027-01-03.pdf`) 파일을 업로드하고 `main`에 커밋합니다.
2. `Parse Weekly Bulletin PDF` 워크플로우가 자동 실행되어 `data/news.json`을 갱신합니다.
3. **개인정보 자동 보호 규칙:**
   - 개인 휴대폰 번호(`010-XXXX-XXXX`)는 교역자실 대표번호 안내로 자동 치환됩니다.
   - 은행 계좌번호 및 헌금계좌 안내 줄은 자동 제거됩니다.
   - 다음 주 섬김이 성함은 `김*수 장로` 형태로 자동 마스킹됩니다.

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
