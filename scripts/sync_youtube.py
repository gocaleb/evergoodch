#!/usr/bin/env python3
"""
YouTube RSS 자동 연동 스크립트 (Step 2)
- YouTube 공식 Atom RSS 피드에서 최신 설교 영상을 수집합니다 (API 키 불필요).
- 조회수(Views), 좋아요/투표(Vote), 재생수 등 불필요한 메타데이터는 수집하지 않습니다.
- 기존 data/sermons.json의 수동 작성 본문(previewVerses)과 묵상(meditation)은 보존합니다.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

KST = ZoneInfo("Asia/Seoul")
ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_SERMONS_JSON = ROOT_DIR / "data" / "sermons.json"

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
MOBILE_RE = re.compile(r"01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}")
ACCOUNT_RE = re.compile(
    r"(?:국민|신한|우리|하나|농협|기업|카카오뱅크|토스뱅크|새마을|우체국|수협|신협|계좌)\s*[:：]?\s*[\d-]{8,}"
)

PART_INFO = {
    1: ("sun-1", "주일 1부 예배", "주일 오전 09:00"),
    2: ("sun-2", "주일 2부 예배", "주일 오전 11:00"),
    3: ("sun-3", "주일 3부 예배", "주일 오후 02:00"),
}


def sanitize_text(text: str) -> str:
    cleaned = MOBILE_RE.sub("", text or "")
    cleaned = ACCOUNT_RE.sub("", cleaned)
    cleaned = re.sub(r"https?://\S+", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def detect_service_part(title: str) -> int | None:
    if re.search(r"1\s*부", title):
        return 1
    if re.search(r"2\s*부", title):
        return 2
    if re.search(r"3\s*부", title):
        return 3
    if "주일" in title:
        return 2
    return None


def extract_scripture(title: str, description: str) -> str:
    for source in (title, description):
        match = SCRIPTURE_RE.search(source or "")
        if match:
            book, chapter, v_start, v_end = match.groups()
            if v_start and v_end:
                return f"{book} {chapter}장 {v_start}–{v_end}절"
            if v_start:
                return f"{book} {chapter}장 {v_start}절"
            return f"{book} {chapter}장"
    return "본문 확인"


def clean_sermon_title(raw_title: str) -> str:
    title = raw_title.strip()
    title = re.sub(r"\[[^\]]*(?:주일|예배|늘좋은|\d{4}[.-]\d{1,2}[.-]\d{1,2})[^\]]*\]", "", title)
    title = re.sub(r"\([^)]*(?:1부|2부|3부|주일예배)[^)]*\)", "", title)
    title = re.sub(r"^(?:20\d{2}[./-]\d{1,2}[./-]\d{1,2}\s*[-|:]?\s*)", "", title)
    title = re.sub(r"^(?:주일\s*[123]부\s*(?:예배)?\s*[-|:]?\s*)", "", title)
    title = re.sub(r"\s*[|]\s*(?:늘좋은교회|주일예배).*$", "", title)
    title = SCRIPTURE_RE.sub("", title)
    title = re.sub(r"\(\s*\)|\[\s*\]", "", title)
    title = re.sub(r"^[\s\-:|/·]+|[\s\-:|/·]+$", "", title)
    title = re.sub(r"\s+", " ", title).strip()
    return title or raw_title.strip()


def to_kst_date(iso_str: str) -> str:
    try:
        dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
        return dt.astimezone(KST).strftime("%Y-%m-%d")
    except ValueError:
        return datetime.now(KST).strftime("%Y-%m-%d")


def format_korean_sunday(date_str: str) -> str:
    try:
        dt = datetime.strptime(date_str, "%Y-%m-%d")
        return f"{dt.year}년 {dt.month}월 {dt.day}일 주일 말씀"
    except ValueError:
        return f"{date_str} 주일 말씀"


def fetch_rss_xml(channel_id: str) -> str:
    url = f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "EvergoodChurchBot/1.0 (+https://github.com/gocaleb/evergoodch)"},
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read().decode("utf-8")


def parse_rss_entries(xml_text: str) -> list[dict]:
    root = ET.fromstring(xml_text)
    entries: list[dict] = []

    for entry in root.findall("atom:entry", XML_NS):
        video_id = (entry.findtext("yt:videoId", default="", namespaces=XML_NS) or "").strip()
        raw_title = (entry.findtext("atom:title", default="", namespaces=XML_NS) or "").strip()
        published = (entry.findtext("atom:published", default="", namespaces=XML_NS) or "").strip()
        media_group = entry.find("media:group", XML_NS)
        description = ""
        if media_group is not None:
            description = media_group.findtext("media:description", default="", namespaces=XML_NS) or ""

        if not video_id or not raw_title:
            continue

        date_kst = to_kst_date(published)
        part_num = detect_service_part(raw_title)
        scripture = extract_scripture(raw_title, description)
        clean_title = clean_sermon_title(raw_title)
        clean_desc = sanitize_text(description)
        summary = clean_desc[:140] + ("..." if len(clean_desc) > 140 else "") if clean_desc else f"{scripture} 본문으로 나눈 말씀입니다."

        entries.append(
            {
                "videoId": video_id,
                "date": date_kst,
                "partNum": part_num,
                "partLabel": PART_INFO[part_num][1] if part_num in PART_INFO else "예배 말씀",
                "title": clean_title,
                "scripture": scripture,
                "youtubeUrl": f"https://www.youtube.com/watch?v={video_id}",
                "summary": summary,
            }
        )

    entries.sort(key=lambda item: item["date"], reverse=True)
    return entries


def merge_sermons_data(existing: dict, entries: list[dict], channel_id: str | None) -> dict:
    updated = json.loads(json.dumps(existing, ensure_ascii=False))
    today_kst = datetime.now(KST).strftime("%Y-%m-%d")
    updated["updatedAt"] = today_kst

    if channel_id:
        updated["youtubeChannelUrl"] = f"https://www.youtube.com/channel/{channel_id}"

    if not entries:
        return updated

    sunday_entries = [e for e in entries if e["partNum"] in (1, 2, 3)]
    latest_date = sunday_entries[0]["date"] if sunday_entries else entries[0]["date"]

    # Map existing Sunday services by part label to preserve manual previewVerses & meditation
    existing_services_by_part: dict[str, dict] = {}
    for svc in updated.get("currentSunday", {}).get("services", []):
        existing_services_by_part[svc.get("part", "")] = svc

    latest_by_part: dict[int, dict] = {}
    for e in sunday_entries:
        if e["date"] == latest_date and e["partNum"] not in latest_by_part:
            latest_by_part[e["partNum"]] = e

    new_services: list[dict] = []
    for part_num in (1, 2, 3):
        svc_id, part_label, time_label = PART_INFO[part_num]
        prev = existing_services_by_part.get(part_label, {})
        matched = latest_by_part.get(part_num)

        if matched:
            same_title_or_date = (
                updated.get("currentSunday", {}).get("date") == latest_date
                or prev.get("title") == matched["title"]
            )
            new_services.append(
                {
                    "id": svc_id,
                    "part": part_label,
                    "time": time_label,
                    "title": matched["title"],
                    "scripture": matched["scripture"] if matched["scripture"] != "본문 확인" else prev.get("scripture", "본문 확인"),
                    "preacher": prev.get("preacher", "담임목사"),
                    "youtubeUrl": matched["youtubeUrl"],
                    "previewVerses": prev.get("previewVerses", []) if same_title_or_date else [
                        f"{matched['scripture']} 말씀을 본문으로 예배를 준비해 보세요."
                    ],
                    "meditation": prev.get("meditation", "") if same_title_or_date else matched["summary"],
                }
            )
        elif prev:
            new_services.append(prev)

    if new_services:
        updated["currentSunday"] = {
            "date": latest_date,
            "sundayLabel": format_korean_sunday(latest_date),
            "services": new_services,
        }

    # Build clean archive (latest 12 videos, excluding current Sunday's featured links, no views/votes)
    featured_urls = {s.get("youtubeUrl") for s in new_services}
    archive_map: dict[str, dict] = {}

    for e in entries:
        if e["youtubeUrl"] in featured_urls:
            continue
        key = e["youtubeUrl"]
        archive_map[key] = {
            "id": f"yt-{e['videoId']}",
            "date": e["date"],
            "part": e["partLabel"],
            "title": e["title"],
            "scripture": e["scripture"],
            "preacher": "담임목사",
            "youtubeUrl": e["youtubeUrl"],
            "summary": e["summary"],
        }

    for old in existing.get("archive", []):
        key = old.get("youtubeUrl") or old.get("id")
        if key and key not in archive_map and key not in featured_urls:
            archive_map[key] = old

    archive_sorted = sorted(archive_map.values(), key=lambda x: x.get("date", ""), reverse=True)[:12]
    updated["archive"] = archive_sorted
    return updated


def main() -> int:
    parser = argparse.ArgumentParser(description="YouTube RSS 피드에서 설교 데이터를 data/sermons.json에 반영합니다.")
    parser.add_argument("--channel-id", default=os.environ.get("YOUTUBE_CHANNEL_ID", "").strip())
    parser.add_argument("--sample-xml", type=Path, help="오프라인 테스트용 YouTube RSS XML 파일 경로")
    parser.add_argument("--output", type=Path, default=DEFAULT_SERMONS_JSON)
    args = parser.parse_args()

    if not args.sample_xml and not args.channel_id:
        print("YOUTUBE_CHANNEL_ID가 설정되지 않아 YouTube RSS 동기화를 건너뜁니다.")
        return 0

    xml_text = args.sample_xml.read_text(encoding="utf-8") if args.sample_xml else fetch_rss_xml(args.channel_id)
    entries = parse_rss_entries(xml_text)

    existing = json.loads(args.output.read_text(encoding="utf-8")) if args.output.exists() else {}
    merged = merge_sermons_data(existing, entries, args.channel_id or None)

    args.output.write_text(json.dumps(merged, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"YouTube RSS 동기화 완료: {len(entries)}개 영상 처리 -> {args.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
