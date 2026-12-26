#!/usr/bin/env python3
"""
주보 PDF 파싱 자동화 스크립트 (Step 2)
- bulletins/ 폴더에 업로드된 최신 주보 PDF에서 주간 광고, 온라인 헌금 계좌, 다음 주 봉사자를 추출합니다.
- 온라인 헌금 계좌번호와 교회/목회자 연락처는 성도님들의 헌금과 긴급 연락을 돕기 위해 그대로 보존·표시합니다.
- 봉사자 성함 마스킹이 필요할 경우 --mask-names 옵션을 사용할 수 있습니다.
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

DATE_IN_FILENAME_RE = re.compile(r"(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})")
ROLE_TITLES = ("목사", "강도사", "전도사", "장로", "안수집사", "권사", "집사", "청년", "성도")
ORG_KEYWORDS = ("여전도회", "남선교회", "목장", "청년부", "교육부", "찬양대", "연합", "위원회", "전체", "부서", "망대")
TWO_CHAR_SURNAMES = ("남궁", "선우", "제갈", "황보", "사공", "서문", "독고")

OFFERING_ACCOUNT_RE = re.compile(
    r"(?:\(([^)]+)\)\s*)?"
    r"(우리은행|농협은행|국민은행|신한은행|하나은행|기업은행|카카오뱅크|토스뱅크|새마을금고|우체국|수협은행|신협)"
    r"\s+([\d-]+)"
    r"(?:\s*/\s*예금주\s*[:：]?\s*([^\n/]+))?"
)


def clean_line(text: str) -> str:
    return re.sub(r"\s{2,}", " ", (text or "")).strip()


def mask_single_name(token: str) -> str:
    """선택 옵션(--mask-names) 사용 시 한글 성명을 마스킹합니다."""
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


def format_volunteer_people(people_str: str, mask_names: bool = False) -> str:
    cleaned = clean_line(people_str)
    if not mask_names:
        return cleaned
    items = [item.strip() for item in re.split(r"[,/·]", cleaned) if item.strip()]
    return ", ".join(mask_single_name(item) for item in items)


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


def parse_offering_accounts(raw_text: str) -> list[dict]:
    """주보 텍스트에서 온라인 헌금 계좌 목록을 추출합니다."""
    accounts: list[dict] = []
    seen: set[str] = set()
    for match in OFFERING_ACCOUNT_RE.finditer(raw_text):
        purpose_raw, bank, number, holder = match.groups()
        account_num = number.strip()
        if account_num in seen:
            continue
        seen.add(account_num)
        purpose = f"{purpose_raw.strip()} 헌금" if purpose_raw else "일반 헌금 (십일조·감사 등)"
        accounts.append(
            {
                "purpose": purpose,
                "bank": bank.strip(),
                "accountNumber": account_num,
                "holder": (holder or "늘좋은교회").strip(),
            }
        )
    return accounts


def parse_bulletin_text(
    raw_text: str, bulletin_date: str, mask_names: bool = False
) -> tuple[list[dict], list[dict], list[dict]]:
    """
    주보 텍스트에서 (주간 광고 목록, 다음 주 봉사자 목록, 온라인 헌금 계좌 목록)을 파싱합니다.
    전화번호와 온라인 헌금 계좌는 그대로 보존합니다.
    """
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
    announcements: list[dict] = []
    volunteers: list[dict] = []
    offering_accounts = parse_offering_accounts(raw_text)

    section: str | None = None
    for line in lines:
        compact_heading = re.sub(r"\s+", "", line)

        if re.search(r"^(?:[\[\(■●▶]\s*)?(?:교회소식|주간광고|알림|광고)(?:\s*[\]\)])?$", compact_heading):
            section = "announcements"
            continue
        if re.search(r"^(?:[\[\(■●▶]\s*)?(?:다음주봉사자|다음주섬김이|예배위원|봉사위원)(?:\s*[\]\)])?$", compact_heading):
            section = "volunteers"
            continue
        if re.search(r"^(?:[\[\(■●▶]\s*)?(?:예배순서|목회자동향|\d+월목회자동향|지난주메시지)(?:\s*[\]\)])?$", compact_heading):
            section = None
            continue
        if line.startswith("* 기타 광고") or line.startswith("• 온라인 헌금안내") or line.startswith("• 헌금계좌번호"):
            section = None
            continue

        if section == "announcements":
            cleaned = clean_line(re.sub(r"^(?:\d+[.)]|[-•·※▶])\s*", "", line))
            if not cleaned or len(cleaned) < 4:
                continue

            split_match = re.match(r"^([^:：]{2,36})\s*[:：]\s*(.+)$", cleaned)
            if split_match:
                title, summary = split_match.group(1).strip(), split_match.group(2).strip()
            else:
                title = cleaned[:36] + ("..." if len(cleaned) > 36 else "")
                summary = cleaned

            category = "안내"
            if any(k in cleaned for k in ("예배", "성찬", "송구영신", "감사예배")):
                category = "예배"
            elif any(k in cleaned for k in ("기도", "새벽", "원단")):
                category = "기도"
            elif any(k in cleaned for k in ("선교", "네팔", "에티오피아", "요르단", "페루", "캠프")):
                category = "선교"
            elif any(k in cleaned for k in ("새가족", "환영", "새로 오신")):
                category = "새가족"
            elif any(k in cleaned for k in ("렘넌트", "졸업", "교육")):
                category = "다음세대"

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
                role = clean_line(match.group(1))
                people = format_volunteer_people(match.group(2), mask_names=mask_names)
                if role and people:
                    volunteers.append({"role": role, "people": people})

    return announcements[:12], volunteers[:12], offering_accounts


def update_news_json(
    news_path: Path,
    bulletin_date: str,
    pdf_relative_url: str,
    announcements: list[dict],
    volunteers: list[dict],
    offering_accounts: list[dict],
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
        "statusNote": "아래 버튼을 눌러 주보 PDF 원본(8면 전체)을 열람하실 수 있습니다.",
    }

    if announcements:
        updated["announcements"] = announcements

    if offering_accounts:
        prev_offering = updated.get("offering", {})
        updated["offering"] = {
            "guide": prev_offering.get(
                "guide",
                "계좌이체를 통해서 헌금하시기를 원하시는 분은 아래 계좌로 입금하시고, [이름+헌금종류]를 기재해 주시기 바랍니다. 예) 늘좋은 십일조, 늘좋은 감사 등",
            ),
            "accounts": offering_accounts,
        }

    if volunteers:
        prev_vol = updated.get("nextWeekVolunteers", {})
        updated["nextWeekVolunteers"] = {
            "serviceDate": prev_vol.get("serviceDate", "다음 주일 예배"),
            "privacyNote": prev_vol.get("privacyNote", "주보에 게시된 다음 주 및 월간 예배 봉사자 안내입니다."),
            "roles": volunteers,
        }

    news_path.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return updated


def main() -> int:
    parser = argparse.ArgumentParser(description="주보 PDF를 파싱해 data/news.json을 갱신합니다.")
    parser.add_argument("--pdf", type=Path, help="특정 주보 PDF 파일 경로")
    parser.add_argument("--text-file", type=Path, help="테스트용 텍스트 파일 경로")
    parser.add_argument("--date", help="주보 날짜 (YYYY-MM-DD)")
    parser.add_argument("--mask-names", action="store_true", help="봉사자 성함 마스킹 활성화")
    parser.add_argument("--force", action="store_true", help="이미 반영된 동일 날짜 주보라도 강제 재파싱")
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
        bulletin_date = args.date or infer_bulletin_date(pdf_path.name)
        try:
            pdf_rel = pdf_path.resolve().relative_to(ROOT_DIR).as_posix()
        except ValueError:
            pdf_rel = f"bulletins/{pdf_path.name}"

        if not args.force and args.output.exists():
            existing = json.loads(args.output.read_text(encoding="utf-8"))
            prev_bulletin = existing.get("bulletin", {})
            if prev_bulletin.get("date") == bulletin_date and prev_bulletin.get("pdfUrl") == pdf_rel:
                print(f"이미 반영된 주보({bulletin_date})이므로 재파싱을 건너뜁니다. (--force로 강제 실행 가능)")
                return 0

        raw_text = extract_pdf_text(pdf_path)

    announcements, volunteers, offering_accounts = parse_bulletin_text(
        raw_text, bulletin_date, mask_names=args.mask_names
    )
    update_news_json(
        args.output, bulletin_date, pdf_rel, announcements, volunteers, offering_accounts
    )
    print(
        f"주보 파싱 완료 ({bulletin_date}): 광고 {len(announcements)}건, 봉사자 {len(volunteers)}건, 헌금계좌 {len(offering_accounts)}건 -> {args.output}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
