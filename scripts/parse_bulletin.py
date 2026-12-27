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
import os
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from sync_youtube import BIBLE_BOOKS, PART_INFO, extract_preacher, promote_preview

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

# BIBLE_BOOKS는 66권의 전체 이름 다음에 약자가 같은 순서로 이어집니다.
_BOOKS = BIBLE_BOOKS.split("|")
BOOK_FULL_NAME = {name: _BOOKS[i % 66] for i, name in enumerate(_BOOKS)}
SCRIPTURE_REF = rf"(?:{BIBLE_BOOKS})\s*\d{{1,3}}\s*:\s*\d{{1,3}}(?:\s*[-~–]\s*(?:\d{{1,3}}\s*:\s*)?\d{{1,3}})?"

# 주보에 적혀 있어도 홈페이지에는 싣지 않는 헌금 (2026-12-27 사용자 결정: 건축 헌금은 없음)
EXCLUDED_OFFERING_KEYWORDS = ("건축",)

EXIT_NEEDS_REVIEW = 2  # news.json은 갱신했지만 사람이 확인해야 하는 상태

ISSUE_NO_RE = re.compile(r"\((20\d{2}-\d{1,2}호)\)")
PAGE_FOOTER_RE = re.compile(r"(?:\d+\s*)?(?:늘좋은교회|Ever Good Presbyterian Church)(?:\s*\d+)?")
NUMBERED_ITEM_RE = re.compile(r"^(\d{1,2})[.)](?!\d)\s*(.*)$", re.DOTALL)
BULLET_ITEM_RE = re.compile(r"^[-•·※▶]\s*(.*)$", re.DOTALL)
# 표의 묶음 이름("다음주", "1월 봉사자")은 있어도 되고 없어도 됩니다.
VOLUNTEER_ROW_RE = re.compile(
    r"^(?:(?:다음\s?주|\d{1,2}월(?:\s?봉사자)?|봉사자)\s{2,})?"
    r"([가-힣]{2,8}(?:\s?\([^)]*\))?)(?:\s*[:：]\s*|\s{2,})(\S.*)$"
)
ANNOUNCEMENT_TITLE_MAX = 45
PAST_BULLETINS_MAX = 12  # 오래된 게시판처럼 길어지지 않도록 최근 약 3개월분만 보여 줍니다.
CATEGORY_KEYWORDS = (
    ("새가족", ("새가족", "환영", "새로 오신")),
    ("선교", ("선교", "네팔", "에티오피아", "요르단", "페루", "캠프")),
    ("다음세대", ("렘넌트", "졸업", "교육")),
    ("예배", ("예배", "성찬", "송구영신")),
    ("기도", ("기도", "새벽", "원단")),
)
# 주보 봉사자 표에서 기도·특송은 다음 주, 헌금·안내는 월간 담당입니다.
WEEKLY_ROLES = {"기도": "기도", "특송": "특송"}
MONTHLY_ROLES = {"헌금": "헌금위원", "안내": "안내위원"}


def clean_line(text: str) -> str:
    return re.sub(r"\s{2,}", " ", (text or "")).strip()


def mask_single_name(token: str) -> str:
    """선택 옵션(--mask-names) 사용 시 한글 성명을 마스킹합니다."""
    token = token.strip()
    if not token or "*" in token:
        return token
    if any(org in token for org in ORG_KEYWORDS):
        return token

    service_suffix = ""
    service_match = re.search(r"\s*\([^)]*\)$", token)
    if service_match:
        service_suffix = service_match.group(0)
        token = token[: service_match.start()]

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
        return f"{token}{service_suffix}"

    if len(base) == 2:
        masked = f"{base[0]}*"
    elif len(base) == 4 and base[:2] in TWO_CHAR_SURNAMES:
        masked = f"{base[:2]}*{base[3]}"
    else:
        masked = f"{base[0]}*{base[-1]}"

    return f"{masked}{role_suffix}{service_suffix}"


def format_volunteer_people(people_str: str, mask_names: bool = False) -> str:
    """넓은 공백으로 나뉜 이름을 구분합니다. 같은 예배를 함께 맡은 분은 ' · '로 묶습니다."""
    people = [clean_line(p) for p in re.split(r"\s{2,}", people_str.strip()) if p.strip()]
    joined = ""
    for i, person in enumerate(people):
        joined += person
        if i == len(people) - 1:
            break
        shares_next_service = not person.endswith((")", ",")) and any(
            p.endswith(")") for p in people[i + 1 :]
        )
        joined += " · " if shares_next_service else " " if person.endswith(",") else ", "
    if not mask_names:
        return joined
    return "".join(
        part if re.fullmatch(r"\s*[,/·]\s*", part) else mask_single_name(part)
        for part in re.split(r"(\s*[,/·]\s*)", joined)
    )


def extract_pdf_text(pdf_path: Path) -> str:
    """
    화면에 보이는 위치 순서대로 텍스트를 추출합니다 (면 구분은 \\f).

    주보 PDF는 내부 저장 순서로 읽으면 제목들이 본문보다 먼저 몰려 나와 어느 항목이
    어느 제목에 속하는지 알 수 없으므로 layout 모드를 사용합니다. 다만 layout 모드는 줄 끝
    공백을 지우는데, 이 공백이 있어야 줄바꿈이 단어 사이인지 단어 중간인지 구분되므로
    기본 모드 결과에서 되살립니다.
    """
    try:
        from pypdf import PdfReader
    except ImportError as exc:
        raise RuntimeError(
            "pypdf 패키지가 필요합니다. `pip install pypdf` 후 다시 실행해 주세요."
        ) from exc

    pages: list[str] = []
    for page in PdfReader(str(pdf_path)).pages:
        space_ended = {
            clean_line(line) for line in (page.extract_text() or "").splitlines() if line.endswith(" ")
        }
        layout = page.extract_text(extraction_mode="layout") or ""
        pages.append(
            "\n".join(
                f"{line} " if clean_line(line) in space_ended else line for line in layout.splitlines()
            )
        )
    return "\f".join(pages)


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


def list_past_bulletins(bulletins_dir: Path, current_date: str) -> list[dict]:
    """현재 주보보다 앞선 주보 PDF를 최신순으로 돌려줍니다 (내용은 읽지 않고 다운로드만 제공)."""
    by_date: dict[str, dict] = {}
    for pdf in sorted(bulletins_dir.glob("*.pdf")):
        if not DATE_IN_FILENAME_RE.search(pdf.stem):
            continue
        date = infer_bulletin_date(pdf.name)
        if date < current_date:
            by_date[date] = {
                "date": date,
                "label": f"{format_korean_date(date)} 주보",
                "pdfUrl": f"bulletins/{pdf.name}",
            }
    return [by_date[d] for d in sorted(by_date, reverse=True)][:PAST_BULLETINS_MAX]


def update_past_bulletins(news_path: Path, bulletins_dir: Path, current_date: str) -> None:
    news = json.loads(news_path.read_text(encoding="utf-8"))
    news["pastBulletins"] = list_past_bulletins(bulletins_dir, current_date)
    news_path.write_text(json.dumps(news, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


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
        if purpose_raw and any(keyword in purpose_raw for keyword in EXCLUDED_OFFERING_KEYWORDS):
            continue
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


def detect_section(line: str) -> tuple[bool, str | None]:
    """(제목 줄인지 여부, 새로 시작되는 구역)을 돌려줍니다."""
    heading = re.sub(r"\s+", "", line)
    heading = re.sub(r"^[\[(■●▶]+|[\])]+$", "", heading)
    if heading in ("교회소식", "주간광고", "알림", "광고"):
        return True, "announcements"
    if heading in ("다음주봉사자", "다음주섬김이", "예배위원", "봉사위원"):
        return True, "volunteers"
    if re.fullmatch(r"예배순서|(?:\d+월)?목회자동향|지난주메시지", heading):
        return True, None
    if re.match(r"\*기타광고|•(?:온라인헌금안내|헌금계좌번호)", heading):
        return True, None
    return False, None


def split_title(text: str) -> tuple[str, str]:
    """광고 한 건을 (제목, 내용)으로 나눕니다. 내용이 제목과 같으면 빈 문자열입니다."""
    # 시각(8:30)이나 성경 구절(20:24)의 콜론은 제목 구분자로 보지 않습니다.
    colon = re.match(r"^([^:：.()]{2,36}?)\s*(?:(?<!\d)[:：]|[:：](?!\d))\s*(.+)$", text)
    if colon:
        return colon.group(1).strip(), colon.group(2).strip()

    # "12. 31(목)" 같은 날짜에서 끊기지 않도록 한글 뒤의 마침표만 문장 끝으로 봅니다.
    first, rest = (re.split(r"(?<=[가-힣)])\.\s+", text, maxsplit=1) + [""])[:2]
    if len(first) <= ANNOUNCEMENT_TITLE_MAX:
        return first.rstrip("."), rest.strip()
    return text[:ANNOUNCEMENT_TITLE_MAX].rsplit(" ", 1)[0] + "…", text


def categorize(text: str) -> str:
    if re.match(r"(?:20\d{2}년\s*)?(?:표어|미션)", text):
        return "표어·미션"
    for category, keywords in CATEGORY_KEYWORDS:
        if any(k in text for k in keywords):
            return category
    return "안내"


def parse_bulletin_text(
    raw_text: str, bulletin_date: str, mask_names: bool = False
) -> tuple[list[dict], list[dict], list[dict]]:
    """
    주보 텍스트에서 (주간 광고 목록, 다음 주 봉사자 목록, 온라인 헌금 계좌 목록)을 파싱합니다.
    전화번호와 온라인 헌금 계좌는 그대로 보존합니다.
    """
    items = [text for _, text in parse_announcement_items(raw_text) if text]
    announcements: list[dict] = []
    for index, text in enumerate(items, start=1):
        title, summary = split_title(text)
        announcements.append(
            {
                "id": f"news-{index}",
                "category": categorize(text),
                "date": bulletin_date,
                "title": title,
                "summary": summary,
                "detail": "",
            }
        )

    volunteers: list[dict] = []
    for line in section_lines(raw_text, "volunteers"):
        match = VOLUNTEER_ROW_RE.match(line.strip())
        if match:
            people = format_volunteer_people(match.group(2), mask_names=mask_names)
            volunteers.append({"role": clean_line(match.group(1)), "people": people})

    return announcements, volunteers, parse_offering_accounts(raw_text)


def section_lines(raw_text: str, wanted: str) -> list[str]:
    """해당 구역에 속한 줄만 모읍니다. 봉사자 표는 한 면을 넘지 않으므로 면이 바뀌면 끝냅니다."""
    collected: list[str] = []
    section: str | None = None
    for page in raw_text.split("\f"):
        if section == "volunteers":
            section = None
        for line in page.splitlines():
            stripped = line.strip()
            if not stripped or PAGE_FOOTER_RE.fullmatch(stripped):
                continue
            is_heading, new_section = detect_section(stripped)
            if is_heading:
                section = new_section
            elif section == wanted:
                collected.append(line)
    return collected


def parse_announcement_items(raw_text: str) -> list[tuple[int | None, str]]:
    """광고를 (번호, 본문) 목록으로 읽고, 다음 줄로 넘어간 문장을 이어 붙입니다."""
    items: list[tuple[int | None, str]] = []
    for line in section_lines(raw_text, "announcements"):
        body = line.lstrip()  # 줄 끝 공백은 단어 경계 표시이므로 남겨 둡니다.
        numbered = NUMBERED_ITEM_RE.match(body)
        bullet = BULLET_ITEM_RE.match(body)
        if numbered:
            items.append((int(numbered.group(1)), numbered.group(2)))
        elif bullet or not items:
            items.append((None, bullet.group(1) if bullet else body))
        else:
            number, text = items[-1]
            # 문장이 끝난 자리에서 줄이 바뀌었다면 공백이 없어도 띄웁니다.
            glue = " " if text.endswith((".", "!", "?", ",")) else ""
            items[-1] = (number, text + glue + body)
    return [(number, clean_line(text)) for number, text in items]


def format_scripture(ref: str) -> str:
    """'행1:12-14' -> '사도행전 1장 12–14절'"""
    match = re.fullmatch(
        rf"({BIBLE_BOOKS})\s*(\d+)\s*:\s*(\d+)(?:\s*[-~–]\s*(?:(\d+)\s*:\s*)?(\d+))?", ref.strip()
    )
    if not match:
        return ref.strip()
    book, chapter, first, last_chapter, last = match.groups()
    name = BOOK_FULL_NAME[book]
    unit = "편" if name == "시편" else "장"
    text = f"{name} {chapter}{unit} {first}"
    if last_chapter:
        return f"{text}절–{last_chapter}{unit} {last}절"
    return f"{text}–{last}절" if last else f"{text}절"


def parse_sermons(raw_text: str) -> list[dict]:
    """
    예배순서 면에서 주일 1·2·3부 설교 제목과 본문을 읽습니다.
    그림으로 들어가 읽을 수 없는 부는 title과 scripture를 빈 문자열로 둡니다.
    """
    page = next((p for p in raw_text.split("\f") if "예배순서" in re.sub(r"\s+", "", p)), "")
    found: dict[int, tuple[str, str]] = {}
    preachers: dict[int, str] = {}
    in_third = False
    third_ref = ""
    with_ref = re.compile(rf"(.+?)\s*\(({SCRIPTURE_REF})\)$")

    for raw_line in page.splitlines():
        line = clean_line(raw_line)
        compact = line.replace(" ", "")
        if not line:
            continue
        if compact.startswith("1/2부예배"):
            preachers[1] = preachers[2] = extract_preacher(line)
            continue
        if compact.startswith("3부예배"):
            in_third = True
            preachers[3] = extract_preacher(line)
            continue
        if compact.startswith(("수요예배", "금요기도회", "새벽기도회")):
            break

        body = re.sub(r"^(?:설\s*교|성경\s*봉독)\s+", "", line)
        numbered = re.match(r"([12])부\s*[:：]\s*(.+)$", body)
        if numbered and not in_third:
            sermon = with_ref.fullmatch(numbered.group(2))
            if sermon:
                found[int(numbered.group(1))] = (sermon.group(1), format_scripture(sermon.group(2)))
        elif in_third and 3 not in found:
            sermon = with_ref.fullmatch(body)
            if sermon:
                found[3] = (sermon.group(1), format_scripture(sermon.group(2)))
            elif re.fullmatch(SCRIPTURE_REF, body):
                third_ref = format_scripture(body)
            elif third_ref and not re.match(r"(?:기\s*도|특\s*송|축\s*도|찬\s*송)\s", body):
                found[3] = (body, third_ref)

    services = []
    for number, (service_id, part, time) in PART_INFO.items():
        title, scripture = found.get(number, ("", ""))
        services.append(
            {
                "id": service_id,
                "part": part,
                "time": time,
                "title": title,
                "scripture": scripture,
                "preacher": preachers.get(number, "김완식 위임목사"),
            }
        )
    return services


def update_preview_json(data_dir: Path, bulletin_date: str, services: list[dict]) -> list[str]:
    """'말씀 미리 보기'용 data/preview.json을 저장하고, 읽지 못한 설교를 알립니다."""
    preview_path = data_dir / "preview.json"
    sermons_path = data_dir / "sermons.json"
    previous = json.loads(preview_path.read_text(encoding="utf-8")) if preview_path.exists() else {}

    if previous.get("date") == bulletin_date:
        # 읽지 못한 제목을 사람이 직접 적어 두었으면 다시 읽을 때 지우지 않습니다.
        written = {s["id"]: s for s in previous.get("services", [])}
        services = [s if s["title"] else written.get(s["id"], s) for s in services]
    elif sermons_path.exists():
        # 새 주보로 덮어쓰기 전에, 지난 주일 말씀이 아직 옮겨지지 않았으면 먼저 옮깁니다.
        sermons = json.loads(sermons_path.read_text(encoding="utf-8"))
        promoted = promote_preview(sermons, previous)
        if promoted is not sermons:
            sermons_path.write_text(json.dumps(promoted, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    data = {"date": bulletin_date, "services": services}
    preview_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return [
        f"{s['part']} 설교 제목과 본문을 읽지 못했습니다. data/preview.json에 직접 적어 주세요."
        for s in services
        if not s["title"]
    ]


def find_unread_items(raw_text: str) -> list[int]:
    """번호는 있는데 글자가 없는 광고(PDF에 그림으로 들어간 항목)와 건너뛴 번호를 찾습니다."""
    items = {number: text for number, text in parse_announcement_items(raw_text) if number}
    return [n for n in range(1, max(items, default=0) + 1) if not items.get(n)]


def find_weekday_errors(raw_text: str, bulletin_date: str) -> list[str]:
    """
    "1월 1일(월)"처럼 날짜와 요일이 맞지 않는 곳을 찾습니다.
    날짜와 요일 중 어느 쪽이 틀렸는지 알 수 없으므로 고치지 않고 알리기만 합니다.
    """
    base = datetime.strptime(bulletin_date, "%Y-%m-%d")
    errors: list[str] = []
    for match in re.finditer(r"(\d{1,2})월\s*(\d{1,2})일\s*\(([월화수목금토일])\)", raw_text):
        month, day, written = int(match.group(1)), int(match.group(2)), match.group(3)
        candidates = []
        for year in (base.year - 1, base.year, base.year + 1):
            try:
                candidates.append(datetime(year, month, day))
            except ValueError:
                continue
        if not candidates:
            continue
        actual = "월화수목금토일"[min(candidates, key=lambda d: abs(d - base)).weekday()]
        message = f"{month}월 {day}일은 {actual}요일인데 주보에는 ({written})로 적혀 있습니다."
        if written != actual and message not in errors:
            errors.append(message)
    return errors


def update_news_json(
    news_path: Path,
    bulletin_date: str,
    pdf_relative_url: str,
    announcements: list[dict],
    volunteers: list[dict],
    offering_accounts: list[dict],
    issue_no: str = "",
    unread_items: list[int] | None = None,
    other_problems: list[str] | None = None,
) -> list[str]:
    """
    news.json을 새 주보 내용으로 갱신하고, 사람이 확인해야 할 문제 목록을 돌려줍니다.
    읽지 못한 광고·봉사자는 지난주 내용을 남기지 않고 PDF 안내로 바꿉니다.
    """
    updated = json.loads(news_path.read_text(encoding="utf-8")) if news_path.exists() else {}
    korean_date = format_korean_date(bulletin_date)
    problems: list[str] = list(other_problems or [])

    if not announcements:
        problems.append("광고를 하나도 읽지 못해 PDF 안내 문구로 바꿨습니다.")
        announcements = [
            {
                "id": "news-1",
                "category": "안내",
                "date": bulletin_date,
                "title": "이번 주 교회소식은 주보에서 확인해 주세요",
                "summary": "교회소식 페이지의 ‘PDF 주보 다운로드’ 버튼을 눌러 주세요.",
                "detail": "",
            }
        ]
    if not volunteers:
        problems.append("다음 주 봉사자를 읽지 못해 PDF 안내 문구로 바꿨습니다.")

    # 헌금 계좌는 잘못 지워지면 안 되므로, 기존보다 적게 읽혔으면 기존 계좌를 유지합니다.
    prev_offering = updated.get("offering", {})
    prev_accounts = prev_offering.get("accounts", [])
    if len(offering_accounts) < max(len(prev_accounts), 1):
        problems.append(
            f"헌금 계좌를 {len(offering_accounts)}건만 읽어 기존 {len(prev_accounts)}건을 그대로 두었습니다."
        )
        offering_accounts = prev_accounts

    updated["updatedAt"] = datetime.now(KST).strftime("%Y-%m-%d")
    updated["weekLabel"] = f"{korean_date} 주보" + (f" ({issue_no})" if issue_no else "")
    updated["bulletin"] = {
        "date": bulletin_date,
        "pdfUrl": pdf_relative_url,
    }
    if unread_items:
        updated["bulletin"]["statusNote"] = "아래 소식에 빠진 항목이 있을 수 있으니 주보도 함께 확인해 주세요."
    if problems:
        # 이 표시가 있으면 같은 날짜 주보를 다시 올렸을 때 건너뛰지 않고 다시 읽습니다.
        updated["bulletin"]["needsReview"] = True

    updated["announcements"] = announcements
    updated["offering"] = {
        "guide": prev_offering.get(
            "guide",
            "계좌이체를 통해서 헌금하시기를 원하시는 분은 아래 계좌로 입금하시고, [이름+헌금종류]를 기재해 주시기 바랍니다. 예) 늘좋은 십일조, 늘좋은 감사 등",
        ),
        "accounts": offering_accounts,
    }
    updated["nextWeekVolunteers"] = build_volunteer_section(volunteers, bulletin_date)

    news_path.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return problems


def build_volunteer_section(volunteers: list[dict], bulletin_date: str) -> dict:
    next_sunday = datetime.strptime(bulletin_date, "%Y-%m-%d") + timedelta(days=7)
    month = f"{next_sunday.month}월"

    def label(role: str) -> str:
        if role in WEEKLY_ROLES:
            return f"다음 주 {WEEKLY_ROLES[role]}"
        if role in MONTHLY_ROLES:
            return f"{month} {MONTHLY_ROLES[role]}"
        return role

    return {
        "serviceDate": f"다음 주 ({format_korean_date(next_sunday.strftime('%Y-%m-%d'))}) 및 {month} 봉사자",
        "privacyNote": f"주보에 게시된 다음 주 및 {month} 예배 봉사자 안내입니다.",
        "roles": [{"role": label(v["role"]), "people": v["people"]} for v in volunteers]
        or [{"role": "안내", "people": "주보에서 확인해 주세요."}],
    }


def warn(message: str) -> None:
    """GitHub Actions에서는 실행 결과 화면에 경고로 표시됩니다."""
    prefix = "::warning::" if os.environ.get("GITHUB_ACTIONS") else "[확인 필요] "
    print(f"{prefix}{message}")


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
            if (
                prev_bulletin.get("date") == bulletin_date
                and prev_bulletin.get("pdfUrl") == pdf_rel
                and not prev_bulletin.get("needsReview")
            ):
                # 지난 주보 PDF만 추가로 올린 경우에도 다운로드 목록은 갱신합니다.
                update_past_bulletins(args.output, args.bulletins_dir, bulletin_date)
                print(f"이미 반영된 주보({bulletin_date})이므로 재파싱을 건너뜁니다. (--force로 강제 실행 가능)")
                return 0

        raw_text = extract_pdf_text(pdf_path)

    announcements, volunteers, offering_accounts = parse_bulletin_text(
        raw_text, bulletin_date, mask_names=args.mask_names
    )
    issue_match = ISSUE_NO_RE.search(raw_text)
    unread_items = find_unread_items(raw_text)
    problems = update_news_json(
        args.output,
        bulletin_date,
        pdf_rel,
        announcements,
        volunteers,
        offering_accounts,
        issue_no=issue_match.group(1) if issue_match else "",
        unread_items=unread_items,
        other_problems=[
            *find_weekday_errors(raw_text, bulletin_date),
            *update_preview_json(args.output.parent, bulletin_date, parse_sermons(raw_text)),
        ],
    )
    update_past_bulletins(args.output, args.bulletins_dir, bulletin_date)
    print(
        f"주보 파싱 완료 ({bulletin_date}): 광고 {len(announcements)}건, 봉사자 {len(volunteers)}건, 헌금계좌 {len(offering_accounts)}건 -> {args.output}"
    )
    if unread_items:
        numbers = ", ".join(f"{n}번" for n in unread_items)
        warn(f"광고 {numbers}은 글자를 읽지 못했습니다 (PDF에 그림으로 들어간 항목일 수 있음).")
    for problem in problems:
        warn(problem)
    return EXIT_NEEDS_REVIEW if problems else 0


if __name__ == "__main__":
    sys.exit(main())
