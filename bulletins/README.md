# 주보 PDF 업로드 폴더 (`bulletins/`)

매주 주보 PDF 파일을 **`YYYY-MM-DD.pdf`** 형식으로 이 폴더에 업로드하면 GitHub Actions(`Parse Weekly Bulletin PDF`)가 자동으로 실행됩니다.

- 현재 반영된 주보: `2026-12-27.pdf` (2026-52호)
- 자동 반영 항목:
  1. `news.html`의 **PDF 주보 다운로드** 버튼과 **지난 주보** 목록 자동 연결
  2. 주간 교회소식·광고 추출 (`data/news.json`)
  3. 온라인 헌금 계좌(우리은행) 자동 추출 및 복사 버튼 연동
  4. 다음 주 봉사자 안내 반영 (연락처 및 계좌번호 보존)
