# 주보 PDF 업로드 폴더 (`bulletins/`)

매주 주보 PDF 파일을 **`YYYY-MM-DD.pdf`** 형식으로 이 폴더에 업로드하면 GitHub Actions(`Parse Weekly Bulletin PDF`)가 자동으로 실행됩니다.

- 예시 파일명: `2027-01-03.pdf`
- 자동 반영 항목:
  1. `news.html`의 **주보 PDF 원본 보기** 링크 자동 활성화
  2. 주간 교회소식·광고 추출 (`data/news.json`)
  3. 다음 주 섬김이 성함 자동 마스킹 (예: `김철수 장로` → `김*수 장로`)
  4. 개인 휴대폰 번호(`010-...`) 및 헌금계좌번호 자동 차단
