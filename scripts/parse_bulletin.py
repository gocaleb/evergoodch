#!/usr/bin/env python3
"""
주보 PDF 파싱 및 개인정보 마스킹·차단 자동화 스크립트 (Step 2)
- bulletins/ 폴더에 업로드된 최신 주보 PDF에서 주간 광고와 다음 주 섬김이를 추출합니다.
- 개인 휴대폰 번호(010-...)와 헌금계좌번호는 자동 차단(제거)합니다.
- 봉사자 성함은 개인정보 보호를 위해 자동 마스킹합니다 (예: 김철수 장로 -> 김*수 장로).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

KST = ZoneInfo("Asia/Seoul")
ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_BULLETINS_DIR = ROOT_DIR / "bulletins"
DEFAULT_NEWS_JSON = ROOT_DIR / "data" / "news.json"

MOBILE_RE = re.compile(r"01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}")
BANK_ACCOUNT_RE = re.compile(
    r"(?:(?:국민|KB|신한|우리|하나|농협|NH|기업|IBK|카카오뱅크|토스뱅크|새마을|우체국|수협|신협|SC제일|씨티|부산|대구|경남|광주|전북|제주)\s*(?:은행)?\s*)?"
    r"(?:헌금\s*)?(?:계좌(?:번호)?\s*[:：]?\s*)?"
    r"(?:\d{3,6}[-\s]\d{2,6}[-\s]\d{4,7}(?:[-\s]\d{1,3})?|\d{11,14})"
)
BANK_LABEL_LINE_RE = re.compile(r"(?:헌금\s*계좌|온라인\s*헌금|계좌\s*안내|예금주)", re.IGNORECASE)

DATE_IN_FILENAME_RE = re.compile(r"(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})")
ROLE_TITLES = ("목사", "강도사", "전도사", "장로", "안수집사", "권사", "집사", "청년", "성도")
ORG_KEYWORDS = ("여전도회", "남선교회", "목장", "청년부", "교육부", "찬양대", "연합", "위원회", "전체", "부서")
TWO_CHAR_SURNAMES = ("남궁", "선우", "제갈", "황보", "사공", "서문", "독고")


def sanitize_pii(text: str) -> str:
    """개인 휴대폰 번호와 계좌번호를 원천 차단합니다."""
    if not text:
        return ""
    cleaned = MOBILE_RE.sub("__OFFICE_CONTACT__", text)
    cleaned = BANK_ACCOUNT_RE.sub("", cleaned)
    cleaned = cleaned.replace("__OFFICE_CONTACT__", "(문의: 교역자실 02-487-8691)")
    cleaned = re.sub(r"\(\s*\)", "", cleaned)
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip(" ·:-")
    return cleaned


def mask_single_name(token: str) -> str:
    """한글 성명을 개인정보 보호 규칙에 따라 마스킹합니다."""
    token = token.strip()
    if not token or "*" in token:
        return token
    if any(org in token for org in ORG_KEYWORDS):
        return token

    role_suffix = ""
    base = token
    for role in ROLE_TITLES:
        if base.endswith(role) and len(base) > len(role):
            role_suffix = f" {role}"
            base = base[: -len(role)].strip()
            break

    # 이미 띄어쓰기로 분리된 경우 ("김철수 장로")
    parts = base.split()
    if len(parts) == 2 and parts[1] in ROLE_TITLES:
        base = parts[0]
        role_suffix = f" {parts[1]}"

    if not re.fullmatch(r"[가-힣]{2,4}", base):
        return token

    if len(base) == 2:
        masked = f"{base[0]}*"
    elif len(base) == 4 and base[:2] in TWO_CHAR_SURNAMES:
        masked = f"{base[:2]}*{base[3]}"
    else:
        masked = f"{base[0]}*{base[-1]}"

    return f"{masked}{role_suffix}"


def mask_volunteer_people(people_str: str) -> str:
    """쉼표·중점으로 구분된 봉사자 목록의 성함을 자동 마스킹합니다."""
    cleaned = sanitize_pii(people_str)
    items = [item.strip() for item in re.split(r"[,/·]", cleaned) if item.strip()]
    masked_items = [mask_single_name(item) for item in items]
    return ", ".join(masked_items)


def extract_pdf_text(pdf_path: Path) -> str:
    try:
        from pypdf import PdfReader
    except ImportError as exc:
        raise RuntimeError(
            "pypdf 패키지가 필요합니다. `pip install pypdf` 후 다시 실행해 주세요."
        ) from exc

    reader = PdfReader(str(pdf_path))
    pages = [page.extract_text() or "" for page in reader.pages]
    return "\n".join(pages)


def find_latest_bulletin_pdf(bulletins_dir: Path) -> Path | None:
    if not bulletins_dir.exists():
        return None
    pdfs = list(bulletins_dir.glob("*.pdf"))
    if not pdfs:
        return None

    def sort_key(p: Path) -> tuple[str, float]:
        match = DATE_IN_FILENAME_RE.search(p.stem)
        date_key = "".join(match.groups()) if match else "00000000"
        return (date_key, p.stat().st_mtime)

    pdfs.sort(key=sort_key, reverse=True)
    return pdfs[0]


def infer_bulletin_date(filename: str) -> str:
    match = DATE_IN_FILENAME_RE.search(filename)
    if match:
        y, m, d = match.groups()
        return f"{y}-{m}-{d}"
    return datetime.now(KST).strftime("%Y-%m-%d")


def format_korean_date(date_str: str) -> str:
    try:
        dt = datetime.strptime(date_str, "%Y-%m-%d")
        return f"{dt.year}년 {dt.month}월 {dt.day}일"
    except ValueError:
        return date_str


def parse_bulletin_text(raw_text: str, bulletin_date: str) -> tuple[list[dict], list[dict]]:
    """
    주보 텍스트에서 (주간 광고 목록, 다음 주 섬김이 목록)을 파싱합니다.
    계좌번호·헌금계좌 안내 줄과 개인 휴대폰 번호는 자동 제외/치환됩니다.
    """
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
    announcements: list[dict] = []
    volunteers: list[dict] = []

    section: str | None = None
    for line in lines:
        if BANK_LABEL_LINE_RE.search(line):
            continue

        if re.search(r"^(?:[\[\(■●▶]\s*)?(?:교회\s*소식|주간\s*광고|알림|광고)(?:\s*[\]\)])?$", line):
            section = "announcements"
            continue
        if re.search(r"^(?:[\[\(■●▶]\s*)?(?:다음\s*주\s*섬김이|다음주\s*봉사|예배\s*위원|봉사\s*위원)(?:\s*[\]\)])?$", line):
            section = "volunteers"
            continue
        if re.search(r"^(?:[\[\(■●▶]\s*)?(?:예배\s*순서|헌금\s*위원|목회자\s*동향|성경\s*읽기)(?:\s*[\]\)])?$", line):
            section = None
            continue

        if section == "announcements":
            cleaned = sanitize_pii(re.sub(r"^(?:\d+[.)]|[-•·※▶])\s*", "", line))
            if not cleaned or len(cleaned) < 4:
                continue

            # "제목: 내용" 형태 분리
            split_match = re.match(r"^([^:：]{2,36})\s*[:：]\s*(.+)$", cleaned)
            if split_match:
                title, summary = split_match.group(1).strip(), split_match.group(2).strip()
            else:
                title = cleaned[:34] + ("..." if len(cleaned) > 34 else "")
                summary = cleaned

            category = "안내"
            if any(k in cleaned for k in ("예배", "성찬", "송구영신")):
                category = "예배"
            elif any(k in cleaned for k in ("기도", "새벽", "금요")):
                category = "기도"
            elif any(k in cleaned for k in ("선교", "네팔", "에티오피아", "요르단", "페루")):
                category = "선교"
            elif any(k in cleaned for k in ("새가족", "환영")):
                category = "새가족"

            announcements.append(
                {
                    "id": f"news-{len(announcements) + 1}",
                    "category": category,
                    "date": bulletin_date,
                    "title": title,
                    "summary": summary,
                    "detail": "",
                }
            )

        elif section == "volunteers":
            match = re.match(r"^(?:[-•·]\s*)?([^:：]{2,24})\s*[:：]\s*(.+)$", line)
            if match:
                role = sanitize_pii(match.group(1))
                people = mask_volunteer_people(match.group(2))
                if role and people:
                    volunteers.append({"role": role, "people": people})

    return announcements[:10], volunteers[:12]


def update_news_json(
    news_path: Path,
    bulletin_date: str,
    pdf_relative_url: str,
    announcements: list[dict],
    volunteers: list[dict],
) -> dict:
    existing = json.loads(news_path.read_text(encoding="utf-8")) if news_path.exists() else {}
    korean_date = format_korean_date(bulletin_date)

    updated = json.loads(json.dumps(existing, ensure_ascii=False))
    updated["updatedAt"] = datetime.now(KST).strftime("%Y-%m-%d")
    updated["weekLabel"] = f"{korean_date} 주보"
    updated["bulletin"] = {
        "title": f"{korean_date} 주보 (PDF)",
        "date": bulletin_date,
        "pdfUrl": pdf_relative_url,
        "statusNote": "아래 버튼을 눌러 주보 PDF 원본을 열람하실 수 있습니다.",
    }

    if announcements:
        updated["announcements"] = announcements

    if volunteers:
        prev_vol = updated.get("nextWeekVolunteers", {})
        updated["nextWeekVolunteers"] = {
            "serviceDate": prev_vol.get("serviceDate", "다음 주일 예배"),
            "privacyNote": "개인정보 보호를 위해 성도님 성함 일부를 자동 마스킹해 안내합니다.",
            "roles": volunteers,
        }

    news_path.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return updated


def main() -> int:
    parser = argparse.ArgumentParser(description="주보 PDF를 파싱해 data/news.json을 갱신합니다.")
    parser.add_argument("--pdf", type=Path, help="특정 주보 PDF 파일 경로")
    parser.add_argument("--text-file", type=Path, help="테스트용 텍스트 파일 경로")
    parser.add_argument("--date", help="주보 날짜 (YYYY-MM-DD)")
    parser.add_argument("--bulletins-dir", type=Path, default=DEFAULT_BULLETINS_DIR)
    parser.add_argument("--output", type=Path, default=DEFAULT_NEWS_JSON)
    args = parser.parse_args()

    if args.text_file:
        raw_text = args.text_file.read_text(encoding="utf-8")
        bulletin_date = args.date or infer_bulletin_date(args.text_file.name)
        pdf_rel = f"bulletins/{bulletin_date}.pdf"
    else:
        pdf_path = args.pdf or find_latest_bulletin_pdf(args.bulletins_dir)
        if not pdf_path or not pdf_path.exists():
            print("bulletins/ 폴더에 처리할 주보 PDF가 없어 파싱을 건너뜁니다.")
            return 0
        raw_text = extract_pdf_text(pdf_path)
        bulletin_date = args.date or infer_bulletin_date(pdf_path.name)
        try:
            pdf_rel = pdf_path.resolve().relative_to(ROOT_DIR).as_posix()
        except ValueError:
            pdf_rel = f"bulletins/{pdf_path.name}"

    announcements, volunteers = parse_bulletin_text(raw_text, bulletin_date)
    update_news_json(args.output, bulletin_date, pdf_rel, announcements, volunteers)
    print(
        f"주보 파싱 완료 ({bulletin_date}): 광고 {len(announcements)}건, 섬김이 {len(volunteers)}건 -> {args.output}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
