#!/usr/bin/env python3
"""
YouTube RSS 자동 연동 스크립트 (Step 2 — @EverGoodChurch 실데이터 최적화)
- YouTube 공식 Atom RSS 피드에서 늘좋은교회(@EverGoodChurch) 최신 설교 영상을 수집합니다 (API 키 불필요).
- 제목 없는 '늘좋은교회 실시간방송' 스트림, YouTube 쇼츠(Shorts), 비설교 영상은 자동 제외합니다.
- 조회수(Views), 좋아요/투표(Vote) 등 불필요한 메타데이터는 수집하지 않습니다.
- 이미 주보로 등록된 이번 주/다가오는 주일 말씀(previewVerses, meditation)은 보존합니다.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from collections.abc import Callable
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

KST = ZoneInfo("Asia/Seoul")
ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_SERMONS_JSON = ROOT_DIR / "data" / "sermons.json"
DEFAULT_CHANNEL_ID = "UCNGH64ZQv0BFFgNmJsFX-qQ"
DEFAULT_CHANNEL_HANDLE_URL = "https://www.youtube.com/@EverGoodChurch"
DEFAULT_CHANNEL_VIDEOS_URL = "https://www.youtube.com/@EverGoodChurch/videos"
# 행사·전야제 영상이 한꺼번에 올라와도 주일예배·RT예배(매월 마지막 주 1부)가 채널 RSS 15건 제한에 밀리지 않도록 전용 재생목록을 함께 수집
DEFAULT_SERMON_PLAYLISTS = (
    "PLkdY6-HMNjWz4C-GFtayUsWsCFwyRr5QN",  # 주일예배
    "PLkdY6-HMNjWxzjWq8SRvim6wA-RcVwUkF",  # RT예배 | 매월 마지막 주 09:00
)

XML_NS = {
    "atom": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
    "media": "http://search.yahoo.com/mrss/",
}

BIBLE_BOOKS = (
    "창세기|출애굽기|레위기|민수기|신명기|여호수아|사사기|룻기|사무엘상|사무엘하|"
    "열왕기상|열왕기하|역대상|역대하|에스라|느헤미야|에스더|욥기|시편|잠언|전도서|아가|"
    "이사야|예레미야|예레미야애가|에스겔|다니엘|호세아|요엘|아모스|오바댜|요나|미가|나훔|"
    "하박국|스바냐|학개|스가랴|말라기|마태복음|마가복음|누가복음|요한복음|사도행전|로마서|"
    "고린도전서|고린도후서|갈라디아서|에베소서|빌립보서|골로새서|데살로니가전서|데살로니가후서|"
    "디모데전서|디모데후서|디도서|빌레몬서|히브리서|야고보서|베드로전서|베드로후서|"
    "요한일서|요한이서|요한삼서|유다서|요한계시록|"
    "창|출|레|민|신|수|삿|룻|삼상|삼하|왕상|왕하|대상|대하|스|느|에|욥|시|잠|전|아|"
    "사|렘|애|겔|단|호|욜|암|옵|욘|미|나|합|습|학|슥|말|마|막|눅|요|행|롬|"
    "고전|고후|갈|엡|빌|골|살전|살후|딤전|딤후|딛|몬|히|약|벧전|벧후|요일|요이|요삼|유|계"
)

SCRIPTURE_RE = re.compile(
    rf"({BIBLE_BOOKS})\s*(\d{{1,3}})\s*(?:장|:)\s*(\d{{1,3}})?(?:\s*[-~–]\s*(\d{{1,3}}))?(?:\s*절)?"
)
KOREAN_DATE_RE = re.compile(r"(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일")
COMPACT_DATE_RE = re.compile(r"(?<!\d)(20\d{2})[.-]?(\d{2})[.-]?(\d{2})(?!\d)")
PREACHER_RE = re.compile(r"설교\s*[:：]\s*([가-힣]{2,4}\s*목사)")
BOILERPLATE_RE = re.compile(r"(?:http://goodch\.tv|늘좋은교회는\s*한국기독교총연합회).*$", re.DOTALL)

PART_INFO = {
    1: ("sun-1", "주일 1부 예배", "주일 오전 09:00"),
    2: ("sun-2", "주일 2부 예배", "주일 오전 11:00"),
    3: ("sun-3", "주일 3부 예배", "주일 오후 02:00"),
}

SERMON_KEYWORDS = ("주일", "RT예배", "수요예배", "금요기도회", "철야기도회", "새벽예배", "성탄감사예배", "송구영신", "감사예배", "설교")
SKIP_TITLES_RE = re.compile(r"^(?:늘좋은교회\s*실시간\s*방송)$")
SHORTS_TAG_RE = re.compile(
    r"(?:#shorts(?![a-z0-9_])|#short(?![a-z0-9_])|#쇼츠|[\[\(]\s*(?:shorts|쇼츠)\s*[\]\)])",
    re.IGNORECASE,
)
VIDEO_ID_RE = re.compile(r"(?:[?&]v=|/shorts/)([A-Za-z0-9_-]{11})")


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_NO_REDIRECT_OPENER = urllib.request.build_opener(_NoRedirectHandler)


SURNAMES = "김이박최정강조윤장임한오서신권황안송전홍유고문양손배백허남심노하곽성차주우구민류나진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용"
MISSIONARY_RE = re.compile(rf"(?<![가-힣])([{SURNAMES}]\s?[가-힣]\s?[가-힣])\s*선교사(?:\s*[(（]\s*([가-힣]{{2,6}})\s*[)）])?")
MISSIONARY_WORDS = {"전문인", "우리의", "이곳의", "현지인", "지교회", "선교지"}


def extract_video_id(url: str) -> str | None:
    match = VIDEO_ID_RE.search(url or "")
    return match.group(1) if match else None


def is_shorts_entry(link_href: str, title: str, description: str) -> bool:
    """RSS 링크(/shorts/) 또는 제목·설명의 쇼츠 표시로 쇼츠 여부를 판별합니다."""
    if "/shorts/" in (link_href or "").lower():
        return True
    if SHORTS_TAG_RE.search(title or "") or SHORTS_TAG_RE.search(description or ""):
        return True
    return False


def is_youtube_short(video_id: str, timeout: int = 10) -> bool:
    """
    YouTube /shorts/{video_id} HEAD 요청으로 쇼츠 여부를 확인합니다.
    - 쇼츠: HTTP 200 응답 (리다이렉트 없음)
    - 일반 영상: HTTP 303으로 /watch?v=... 리다이렉트
    """
    if not video_id:
        return False
    req = urllib.request.Request(
        f"https://www.youtube.com/shorts/{video_id}",
        method="HEAD",
        headers={"User-Agent": "EvergoodChurchBot/1.0 (+https://github.com/gocaleb/evergoodch)"},
    )
    try:
        with _NO_REDIRECT_OPENER.open(req, timeout=timeout) as resp:
            return resp.status == 200
    except urllib.error.HTTPError as err:
        if 300 <= err.code < 400:
            return False
        return False
    except OSError:
        return False


def tidy_missionaries(value):
    """자동으로 읽은 글의 선교사는 정해 둔 분만 성함으로, 나머지는 선교지와 직분으로만 적습니다."""
    if isinstance(value, dict):
        return {key: tidy_missionaries(item) for key, item in value.items()}
    if isinstance(value, list):
        return [tidy_missionaries(item) for item in value]
    if not isinstance(value, str) or "선교사" not in value:
        return value

    def tidy(match: re.Match) -> str:
        name, place = match.groups()
        return match.group(0) if name in MISSIONARY_WORDS else f"{place} 선교사" if place else "선교사"

    text = MISSIONARY_RE.sub(tidy, value)
    return text if text == value else re.sub(r"\s*[(（]\s*선교사\s*[)）]", "", text)


def to_json(data: dict) -> str:
    """홈페이지 데이터 파일에 적을 글. 자동으로 고치는 파일은 모두 이것으로 씁니다."""
    return json.dumps(tidy_missionaries(data), ensure_ascii=False, indent=2) + "\n"


def sanitize_description(text: str) -> str:
    cleaned = BOILERPLATE_RE.sub("", text or "")
    cleaned = re.sub(r"https?://\S+", "", cleaned)
    cleaned = re.sub(r"#\S+", "", cleaned)
    cleaned = re.sub(r"설교\s*[:：]\s*[가-힣]{2,4}\s*목사", "", cleaned)
    cleaned = re.sub(r"말씀\s*[:：]\s*", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" -·|")
    return cleaned


def is_sermon_video(title: str) -> bool:
    stripped = title.strip()
    if not stripped or SKIP_TITLES_RE.match(stripped):
        return False
    if SHORTS_TAG_RE.search(stripped):
        return False
    if any(k in stripped for k in ("율동", "전야축제", "FAMILY FESTIVAL", "특송", "주일학교")):
        return False
    return any(k in stripped for k in SERMON_KEYWORDS) or bool(SCRIPTURE_RE.search(stripped))


def detect_service_part(title: str) -> tuple[int | None, str]:
    if re.search(r"주일\s*1\s*부|1\s*부\s*예배|RT\s*예배", title, re.IGNORECASE):
        return 1, "주일 1부 예배"
    if re.search(r"주일\s*2\s*부|2\s*부\s*예배", title):
        return 2, "주일 2부 예배"
    if re.search(r"주일\s*3\s*부|3\s*부\s*예배", title):
        return 3, "주일 3부 예배"
    if "성탄감사예배" in title:
        return None, "성탄감사예배"
    if "송구영신" in title:
        return None, "송구영신 예배"
    if "수요예배" in title:
        return None, "수요예배"
    if "금요" in title or "철야" in title:
        return None, "금요기도회"
    if "새벽예배" in title or "새벽기도" in title:
        return None, "새벽예배"
    if re.search(r"주일\s*(?:낮\s*)?예배", title):
        return 2, "주일 2부 예배"
    return None, "예배 말씀"


def extract_scripture(title: str, description: str) -> str:
    for source in (title, description):
        match = SCRIPTURE_RE.search(source or "")
        if match:
            book, chapter, v_start, v_end = match.groups()
            unit = "편" if book in ("시편", "시") else "장"
            if v_start and v_end:
                return f"{book} {chapter}{unit} {v_start}–{v_end}절"
            if v_start:
                return f"{book} {chapter}{unit} {v_start}절"
            return f"{book} {chapter}{unit}"
    return "본문 확인"


def extract_preacher(description: str) -> str:
    match = PREACHER_RE.search(description or "")
    if match:
        name = match.group(1).strip()
        if "김완식" in name:
            return "김완식 담임목사"
        if "윤종혁" in name:
            return "윤종혁 부목사"
        return name
    if "윤종혁" in (description or ""):
        return "윤종혁 부목사"
    return "김완식 담임목사"


def extract_sermon_date(title: str, published_iso: str) -> str:
    m_ko = KOREAN_DATE_RE.search(title)
    if m_ko:
        y, mo, d = (int(x) for x in m_ko.groups())
        return f"{y:04d}-{mo:02d}-{d:02d}"
    m_num = COMPACT_DATE_RE.search(title)
    if m_num:
        y, mo, d = (int(x) for x in m_num.groups())
        if 1 <= mo <= 12 and 1 <= d <= 31:
            return f"{y:04d}-{mo:02d}-{d:02d}"
    try:
        dt = datetime.fromisoformat(published_iso.replace("Z", "+00:00"))
        return dt.astimezone(KST).strftime("%Y-%m-%d")
    except ValueError:
        return datetime.now(KST).strftime("%Y-%m-%d")


def extract_clean_title(raw_title: str, description: str, part_label: str, scripture: str) -> str:
    # 패턴 1: 대괄호 안에 "예배 - 설교제목 (본문)" 형태가 있는 경우
    bracket_match = re.search(r"\[[^\]]*예배\s*[-–:]\s*([^\]]+)\]", raw_title)
    if bracket_match:
        inner = SCRIPTURE_RE.sub("", bracket_match.group(1))
        inner = re.sub(r"\(\s*\)", "", inner).strip(" -·|")
        if len(inner) >= 3:
            return inner

    # 패턴 2: 설명란에 큰따옴표 설교 제목이 있는 경우 (예: "만군의 여호와의 열심으로 오신 예수 그리스도!")
    quote_match = re.search(r'"([^"]{4,60})"', description or "")
    if quote_match:
        return quote_match.group(1).strip()

    # 패턴 3: 설명란에 "말씀 : 설교제목 (성경본문)" 형태가 있는 경우
    word_match = re.search(r"말씀\s*[:：]\s*([^\n#]+)", description or "")
    if word_match:
        candidate = word_match.group(1)
        candidate = re.sub(r"설교\s*[:：].*$", "", candidate)
        candidate = SCRIPTURE_RE.sub("", candidate)
        candidate = re.sub(r"\(\s*\)", "", candidate).strip(" -·|")
        if len(candidate) >= 4:
            return candidate

    # 기본 정리
    title = raw_title.strip()
    title = re.sub(r"\[[^\]]*(?:주일|예배|늘좋은|\d{4}[.-]\d{1,2}[.-]\d{1,2})[^\]]*\]", "", title)
    title = re.sub(r"\([^)]*(?:1부|2부|3부|주일예배)[^)]*\)", "", title)
    title = KOREAN_DATE_RE.sub("", title)
    title = COMPACT_DATE_RE.sub("", title)
    title = re.sub(r"늘좋은교회\s*(?:주일\s*[123]부\s*예배|수요예배|금요기도회|새벽예배|성탄감사예배)?", "", title)
    title = SCRIPTURE_RE.sub("", title)
    title = re.sub(r"\(\s*\)|\[\s*\]", "", title)
    title = re.sub(r"^[\s\-:|/·]+|[\s\-:|/·]+$", "", title)
    title = re.sub(r"\s+", " ", title).strip()
    if len(title) >= 3:
        return title
    return f"{part_label} ({scripture})" if scripture != "본문 확인" else raw_title.strip()


def format_korean_sunday(date_str: str) -> str:
    try:
        dt = datetime.strptime(date_str, "%Y-%m-%d")
        return f"{dt.year}년 {dt.month}월 {dt.day}일 주일 말씀"
    except ValueError:
        return f"{date_str} 주일 말씀"


RETRYABLE_HTTP_CODES = {429, 500, 502, 503, 504}


def _fetch_url_text(
    url: str,
    timeout: int = 20,
    *,
    retries: int = 3,
    backoff_seconds: tuple[float, ...] = (2.0, 5.0, 10.0),
    sleep_fn: Callable[[float], None] = time.sleep,
) -> str:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "EvergoodChurchBot/1.0 (+https://github.com/gocaleb/evergoodch)"},
    )
    for attempt in range(retries + 1):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read().decode("utf-8")
        except urllib.error.HTTPError as err:
            if err.code not in RETRYABLE_HTTP_CODES or attempt >= retries:
                raise
            delay = backoff_seconds[min(attempt, len(backoff_seconds) - 1)]
            print(f"::warning::YouTube 응답 지연(HTTP {err.code}), {delay:.0f}초 후 재시도합니다 ({attempt + 1}/{retries}): {url}")
            sleep_fn(delay)
        except (urllib.error.URLError, OSError) as err:
            if attempt >= retries:
                raise
            delay = backoff_seconds[min(attempt, len(backoff_seconds) - 1)]
            print(f"::warning::YouTube 연결 일시 오류({err}), {delay:.0f}초 후 재시도합니다 ({attempt + 1}/{retries}): {url}")
            sleep_fn(delay)
    raise RuntimeError(f"Unreachable retry loop for {url}")


def fetch_rss_xml(channel_id: str) -> str:
    return _fetch_url_text(f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}")


def _fetch_once(url: str) -> str:
    return _fetch_url_text(url, retries=0)


# YouTube RSS는 몇 분씩 한꺼번에 503을 돌려줄 때가 있어, 실패한 피드만 간격을 늘려 가며 다시 읽습니다 (최대 약 10분).
FEED_ROUND_DELAYS = (20.0, 60.0, 180.0, 300.0)
# 이 기간 안에 한 번이라도 성공했다면 YouTube 일시 장애로 보고 실패로 알리지 않습니다.
MAX_STALE_DAYS = 3


def fetch_rss_xmls(
    channel_id: str,
    *,
    extra_playlist_ids: tuple[str, ...] | list[str] | None = None,
    fetch_fn: Callable[[str], str] = _fetch_once,
    sleep_fn: Callable[[float], None] = time.sleep,
) -> list[str]:
    """
    주일예배·RT예배 전용 재생목록, 일반 영상 피드(UULF), 채널 전체 피드를 함께 수집합니다.
    - 전용 재생목록을 함께 읽어 행사 영상이나 쇼츠가 많이 올라와도 주일예배가 15건 제한에 밀리지 않습니다.
    - 실패한 피드만 FEED_ROUND_DELAYS 간격으로 다시 읽고, 끝내 일부가 실패해도 나머지 피드로 이어갑니다.
    - 모든 피드가 끝까지 실패하면 마지막 오류를 올립니다.
    """
    playlist_ids = (
        DEFAULT_SERMON_PLAYLISTS
        if extra_playlist_ids is None and channel_id == DEFAULT_CHANNEL_ID
        else tuple(extra_playlist_ids or ())
    )
    urls: list[str] = [
        f"https://www.youtube.com/feeds/videos.xml?playlist_id={pid}" for pid in playlist_ids
    ]
    if channel_id.startswith("UC") and len(channel_id) > 2:
        urls.append(f"https://www.youtube.com/feeds/videos.xml?playlist_id=UULF{channel_id[2:]}")
    urls.append(f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}")

    fetched: dict[str, str] = {}
    last_error: Exception | None = None
    for delay in (0.0, *FEED_ROUND_DELAYS):
        pending = [url for url in urls if url not in fetched]
        if not pending:
            break
        if delay:
            print(f"YouTube RSS 피드 {len(pending)}개를 {delay:.0f}초 후 다시 읽습니다.", flush=True)
            sleep_fn(delay)
        for idx, url in enumerate(pending):
            if idx > 0:
                sleep_fn(1.0)
            try:
                fetched[url] = fetch_fn(url)
            except OSError as err:  # HTTPError, URLError, 시간 초과 포함
                last_error = err
                print(f"YouTube RSS 피드 조회 실패: {url} ({err})", flush=True)

    if not fetched and last_error is not None:
        raise last_error
    for url in urls:
        if url not in fetched:
            print(f"::warning::YouTube RSS 피드를 읽지 못해 건너뜁니다: {url}")
    return [fetched[url] for url in urls if url in fetched]


def parse_rss_entries(
    xml_sources: str | list[str],
    *,
    check_shorts_fn: Callable[[str], bool] | None = None,
) -> list[dict]:
    sources = [xml_sources] if isinstance(xml_sources, str) else list(xml_sources)
    entries: list[dict] = []
    seen_ids: set[str] = set()

    for xml_text in sources:
        root = ET.fromstring(xml_text)
        for entry in root.findall("atom:entry", XML_NS):
            video_id = (entry.findtext("yt:videoId", default="", namespaces=XML_NS) or "").strip()
            if not video_id or video_id in seen_ids:
                continue

            raw_title = (entry.findtext("atom:title", default="", namespaces=XML_NS) or "").strip()
            published = (entry.findtext("atom:published", default="", namespaces=XML_NS) or "").strip()
            link_el = entry.find("atom:link[@rel='alternate']", XML_NS)
            link_href = link_el.attrib.get("href", "") if link_el is not None else ""
            media_group = entry.find("media:group", XML_NS)
            description = ""
            if media_group is not None:
                description = media_group.findtext("media:description", default="", namespaces=XML_NS) or ""

            if is_shorts_entry(link_href, raw_title, description):
                seen_ids.add(video_id)
                continue
            if not is_sermon_video(raw_title):
                seen_ids.add(video_id)
                continue
            if check_shorts_fn is not None and check_shorts_fn(video_id):
                seen_ids.add(video_id)
                continue

            seen_ids.add(video_id)
            date_kst = extract_sermon_date(raw_title, published)
            part_num, part_label = detect_service_part(raw_title)
            scripture = extract_scripture(raw_title, description)
            preacher = extract_preacher(description)
            clean_title = extract_clean_title(raw_title, description, part_label, scripture)
            clean_desc = sanitize_description(description)
            summary = (
                clean_desc[:150] + ("..." if len(clean_desc) > 150 else "")
                if len(clean_desc) >= 12
                else f"{scripture} 본문으로 나눈 {part_label} 말씀입니다."
            )

            entries.append(
                {
                    "videoId": video_id,
                    "date": date_kst,
                    "partNum": part_num,
                    "partLabel": part_label,
                    "preacher": preacher,
                    "title": clean_title,
                    "scripture": scripture,
                    "youtubeUrl": f"https://www.youtube.com/watch?v={video_id}",
                    "summary": summary,
                }
            )

    entries.sort(key=lambda item: (item["date"], item["partNum"] or 0), reverse=True)
    return entries


def strip_shorts_from_sermons(
    existing: dict,
    *,
    check_shorts_fn: Callable[[str], bool] | None = None,
) -> dict:
    """
    기존 data/sermons.json에 쇼츠 링크가 들어 있으면 정리합니다.
    - 자동 추가된 항목(yt-*)은 목록에서 제거합니다.
    - 주보 요약 등 수동 항목이나 이번 주 말씀은 내용만 남기고 채널 영상 목록 주소로 되돌립니다.
    """
    cleaned = json.loads(json.dumps(existing, ensure_ascii=False))

    def is_short_url(url: str) -> bool:
        if not url:
            return False
        if "/shorts/" in url.lower():
            return True
        if check_shorts_fn is None:
            return False
        vid = extract_video_id(url)
        return bool(vid and check_shorts_fn(vid))

    for svc in cleaned.get("currentSunday", {}).get("services", []):
        if is_short_url(svc.get("youtubeUrl", "")):
            svc["youtubeUrl"] = DEFAULT_CHANNEL_VIDEOS_URL

    cleaned_archive: list[dict] = []
    for item in cleaned.get("archive", []):
        if is_short_url(item.get("youtubeUrl", "")):
            if str(item.get("id", "")).startswith("yt-"):
                continue
            item["youtubeUrl"] = DEFAULT_CHANNEL_VIDEOS_URL
        cleaned_archive.append(item)

    if "archive" in cleaned:
        cleaned["archive"] = cleaned_archive
    return cleaned


DAWN_PART = "새벽예배"
MAX_ARCHIVE_ITEMS = 10
MAX_DAWN_ITEMS = 7


def trim_archive(items: list[dict]) -> list[dict]:
    """새벽예배와 그 밖의 말씀을 따로 세어 남깁니다. 매일 올라오는 새벽예배가 지난 주 메시지를 밀어내지 않습니다."""
    limits = {True: MAX_DAWN_ITEMS, False: MAX_ARCHIVE_ITEMS}
    kept: list[dict] = []
    for item in items:
        is_dawn = item.get("part") == DAWN_PART
        if limits[is_dawn] > 0:
            limits[is_dawn] -= 1
            kept.append(item)
    return kept


def services_to_archive(sunday: dict) -> list[dict]:
    """금주의 말씀(currentSunday)을 지난 말씀(archive) 형식으로 바꿉니다."""
    return [
        {
            "id": f"{sunday['date']}-{s['id']}",
            "date": sunday["date"],
            "part": s["part"],
            "title": s["title"],
            "scripture": s["scripture"],
            "preacher": s["preacher"],
            "youtubeUrl": s.get("youtubeUrl", ""),
            "summary": s.get("meditation", ""),
        }
        for s in sunday.get("services", [])
    ]


def promote_preview(sermons: dict, preview: dict) -> dict:
    """
    주일이 된 '말씀 미리 보기'(data/preview.json)를 금주의 말씀(currentSunday)으로 옮깁니다.
    있던 금주의 말씀은 지난 말씀(archive)으로 내려가고, 영상 주소는 다음 동기화 때 연결됩니다.
    """
    date = preview.get("date", "")
    current = sermons.get("currentSunday", {})
    services = [s for s in preview.get("services", []) if s.get("title")]
    today = datetime.now(KST).strftime("%Y-%m-%d")
    if not date or not services or date > today or date <= current.get("date", ""):
        return sermons

    promoted = json.loads(json.dumps(sermons, ensure_ascii=False))
    promoted["archive"] = trim_archive(services_to_archive(current) + promoted.get("archive", []))
    promoted["currentSunday"] = {
        "date": date,
        "sundayLabel": format_korean_sunday(date),
        "services": services,
    }
    return promoted


def merge_sermons_data(existing: dict, entries: list[dict], channel_id: str | None) -> dict:
    updated = json.loads(json.dumps(existing, ensure_ascii=False))
    updated["updatedAt"] = datetime.now(KST).strftime("%Y-%m-%d")
    if channel_id:
        updated["youtubeChannelId"] = channel_id
    if not updated.get("youtubeChannelUrl") or "@evergoodch" in updated.get("youtubeChannelUrl", ""):
        updated["youtubeChannelUrl"] = DEFAULT_CHANNEL_HANDLE_URL

    if not entries:
        return updated

    existing_sunday_date = updated.get("currentSunday", {}).get("date", "")
    sunday_entries = [e for e in entries if e["partNum"] in (1, 2, 3)]
    latest_sunday_date = sunday_entries[0]["date"] if sunday_entries else ""

    keep_prev_notes = existing_sunday_date == latest_sunday_date

    # 현재 주보로 등록된 이번 주/다가오는 주일 말씀보다 같거나 최신인 주일 영상일 때만 currentSunday 갱신
    if sunday_entries and latest_sunday_date >= existing_sunday_date:
        # 새 주일이면 지난주 말씀은 섞지 않고 지난 말씀으로 내립니다.
        if not keep_prev_notes:
            updated["archive"] = services_to_archive(updated.get("currentSunday", {})) + updated.get("archive", [])

        existing_by_part_num: dict[int, dict] = {}
        for svc in updated.get("currentSunday", {}).get("services", []) if keep_prev_notes else []:
            p_num, _ = detect_service_part(svc.get("part", ""))
            if p_num:
                existing_by_part_num[p_num] = svc

        latest_by_part: dict[int, dict] = {}
        for e in sunday_entries:
            if e["date"] == latest_sunday_date and e["partNum"] not in latest_by_part:
                latest_by_part[e["partNum"]] = e

        new_services: list[dict] = []
        for part_num in (1, 2, 3):
            svc_id, part_label, time_label = PART_INFO[part_num]
            prev = existing_by_part_num.get(part_num, {})
            matched = latest_by_part.get(part_num)

            if matched:
                new_services.append(
                    {
                        "id": svc_id,
                        "part": prev.get("part", part_label) if keep_prev_notes else part_label,
                        "time": time_label,
                        "title": prev.get("title", matched["title"]) if keep_prev_notes else matched["title"],
                        "scripture": prev.get("scripture", matched["scripture"])
                        if keep_prev_notes
                        else matched["scripture"],
                        "preacher": matched["preacher"],
                        "youtubeUrl": matched["youtubeUrl"],
                        "previewVerses": prev.get("previewVerses", [])
                        if keep_prev_notes
                        else [f"{matched['scripture']} 말씀을 본문으로 예배를 함께 묵상해 보세요."],
                        "meditation": prev.get("meditation", "") if keep_prev_notes else matched["summary"],
                    }
                )
            elif prev:
                new_services.append(prev)

        if new_services:
            updated["currentSunday"] = {
                "date": latest_sunday_date,
                "sundayLabel": updated.get("currentSunday", {}).get("sundayLabel")
                if keep_prev_notes
                else format_korean_sunday(latest_sunday_date),
                "services": new_services,
            }

    # 아카이브 병합: 기존 수동 요약(예: 주보 4면 지난 주 메시지)에 같은 날짜·본문 영상 링크가 있으면 우선 결합
    featured_urls = {
        s.get("youtubeUrl")
        for s in updated.get("currentSunday", {}).get("services", [])
        if s.get("youtubeUrl") and "watch?v=" in s.get("youtubeUrl", "")
    }

    archive_list: list[dict] = list(updated.get("archive", []))
    used_video_urls: set[str] = set(featured_urls)

    for item in archive_list:
        for e in entries:
            if e["youtubeUrl"] in used_video_urls:
                continue
            same_date = item.get("date") == e["date"]
            same_scripture = item.get("scripture") and item.get("scripture") == e["scripture"]
            if same_date and (same_scripture or (e["partNum"] and f"{e['partNum']}부" in item.get("part", ""))):
                item["youtubeUrl"] = e["youtubeUrl"]
                used_video_urls.add(e["youtubeUrl"])
                break

    existing_urls = {a.get("youtubeUrl") for a in archive_list}
    for e in entries:
        if e["youtubeUrl"] in used_video_urls or e["youtubeUrl"] in existing_urls:
            continue
        archive_list.append(
            {
                "id": f"yt-{e['videoId']}",
                "date": e["date"],
                "part": e["partLabel"],
                "title": e["title"],
                "scripture": e["scripture"],
                "preacher": e["preacher"],
                "youtubeUrl": e["youtubeUrl"],
                "summary": e["summary"],
            }
        )
        existing_urls.add(e["youtubeUrl"])

    archive_list.sort(key=lambda x: x.get("date", ""), reverse=True)
    updated["archive"] = trim_archive(archive_list)
    return updated


def is_sync_stale(sermons: dict, today: str | None = None) -> bool:
    """마지막으로 성공한 동기화(updatedAt)가 MAX_STALE_DAYS일보다 오래되었거나 알 수 없으면 True."""
    try:
        last = datetime.strptime(sermons.get("updatedAt", ""), "%Y-%m-%d")
    except ValueError:
        return True
    now = datetime.strptime(today or datetime.now(KST).strftime("%Y-%m-%d"), "%Y-%m-%d")
    return (now - last).days > MAX_STALE_DAYS


def load_with_preview(output: Path, existing: dict) -> dict:
    """주일이 된 말씀 미리 보기가 있으면 금주의 말씀으로 옮깁니다."""
    preview_path = output.parent / "preview.json"
    if preview_path.exists():
        return promote_preview(existing, json.loads(preview_path.read_text(encoding="utf-8")))
    return existing


def write_json(output: Path, data: dict) -> None:
    output.write_text(to_json(data), encoding="utf-8")


def finish_without_feeds(output: Path, error: Exception) -> int:
    """
    YouTube RSS를 전혀 읽지 못했을 때의 마무리입니다. 기존 말씀은 그대로 두고 주보로 등록된 새 주일 말씀만 옮깁니다.
    updatedAt은 바꾸지 않으므로, 장애가 MAX_STALE_DAYS일을 넘기면 실패(1)로 알립니다.
    """
    existing = json.loads(output.read_text(encoding="utf-8")) if output.exists() else {}
    promoted = load_with_preview(output, existing)
    if promoted != existing:
        write_json(output, promoted)
    last = existing.get("updatedAt", "없음")
    if is_sync_stale(existing):
        print(f"::error::YouTube RSS를 {MAX_STALE_DAYS}일 넘게 읽지 못했습니다 (마지막 성공: {last}, 오류: {error}). 확인이 필요합니다.")
        return 1
    print(f"::warning::YouTube가 일시적으로 응답하지 않아 기존 말씀을 유지합니다 (마지막 성공: {last}, 오류: {error}). 다음 실행 때 다시 읽습니다.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="YouTube RSS 피드에서 설교 데이터를 data/sermons.json에 반영합니다.")
    parser.add_argument("--channel-id", default=os.environ.get("YOUTUBE_CHANNEL_ID", "").strip())
    parser.add_argument("--sample-xml", type=Path, help="오프라인 테스트용 YouTube RSS XML 파일 경로")
    parser.add_argument("--output", type=Path, default=DEFAULT_SERMONS_JSON)
    args = parser.parse_args()

    if not args.sample_xml and not args.channel_id:
        print("YOUTUBE_CHANNEL_ID가 설정되지 않아 YouTube RSS 동기화를 건너뜁니다.")
        return 0

    shorts_cache: dict[str, bool] = {}

    def check_shorts_cached(video_id: str) -> bool:
        if video_id not in shorts_cache:
            shorts_cache[video_id] = is_youtube_short(video_id)
        return shorts_cache[video_id]

    if args.sample_xml:
        xml_sources: list[str] = [args.sample_xml.read_text(encoding="utf-8")]
        check_shorts_fn: Callable[[str], bool] | None = None
    else:
        try:
            xml_sources = fetch_rss_xmls(args.channel_id)
        except OSError as err:
            return finish_without_feeds(args.output, err)
        check_shorts_fn = check_shorts_cached

    entries = parse_rss_entries(xml_sources, check_shorts_fn=check_shorts_fn)

    existing = json.loads(args.output.read_text(encoding="utf-8")) if args.output.exists() else {}
    existing = strip_shorts_from_sermons(existing, check_shorts_fn=check_shorts_fn)
    existing = load_with_preview(args.output, existing)
    merged = merge_sermons_data(existing, entries, args.channel_id or None)

    write_json(args.output, merged)
    print(f"YouTube RSS 동기화 완료: 설교 {len(entries)}개 반영 -> {args.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
