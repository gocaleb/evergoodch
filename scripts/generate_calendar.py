#!/usr/bin/env python3
"""
구글 캘린더 동기화 및 RFC 5545 (.ics) 생성 스크립트 (Step 2)
- 선택적으로 GOOGLE_CALENDAR_ICS_URL(공개 구글 캘린더 iCal 주소)을 가져와 data/events.json에 병합합니다.
- data/events.json의 모든 교회·목회자 일정을 data/evergoodch.ics로 생성합니다.
- 각 일정의 구글 캘린더 빠른 추가 링크(googleCalendarUrl)도 함께 갱신합니다.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from sync_youtube import tidy_missionaries

KST = ZoneInfo("Asia/Seoul")
ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_EVENTS_JSON = ROOT_DIR / "data" / "events.json"
DEFAULT_ICS_OUTPUT = ROOT_DIR / "data" / "evergoodch.ics"

WEEKDAY_KO = ("월", "화", "수", "목", "금", "토", "일")


def sanitize_text(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def escape_ics(text: str) -> str:
    return (
        (text or "")
        .replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace("\r\n", "\\n")
        .replace("\n", "\\n")
    )


def is_all_day(event: dict) -> bool:
    """시각이 적혀 있지 않은 일정은 임의의 시각을 넣지 않고 종일 일정으로 만듭니다."""
    return not re.search(r"\d{1,2}\s*:\s*\d{2}", event.get("timeLabel", ""))


def all_day_range(event: dict) -> tuple[str, str]:
    """캘린더 규격상 종료일은 마지막 날의 다음 날입니다."""
    start = datetime.strptime(event["date"], "%Y-%m-%d")
    end = datetime.strptime(event.get("endDate") or event["date"], "%Y-%m-%d") + timedelta(days=1)
    return start.strftime("%Y%m%d"), end.strftime("%Y%m%d")


def parse_start_end_kst(event: dict) -> tuple[datetime, datetime]:
    date_str = event.get("date", "")
    base_date = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=KST)
    time_label = event.get("timeLabel", "")

    hour, minute = 10, 0
    time_match = re.search(r"(오전|오후)?\s*(\d{1,2})\s*:\s*(\d{2})", time_label)
    if time_match:
        ampm, h_str, m_str = time_match.groups()
        hour = int(h_str)
        minute = int(m_str)
        if ampm == "오후" and hour < 12:
            hour += 12
        elif ampm == "오전" and hour == 12:
            hour = 0

    start_dt = base_date.replace(hour=hour, minute=minute, second=0, microsecond=0)

    # 종료일/시간 계산 (다일 일정이면 종료일 반영, 기본 1시간 30분)
    end_date_str = event.get("endDate")
    if end_date_str:
        end_base = datetime.strptime(end_date_str, "%Y-%m-%d").replace(tzinfo=KST)
        end_dt = end_base.replace(hour=min(hour + 1, 23), minute=minute, second=0, microsecond=0)
    else:
        end_dt = start_dt + timedelta(hours=1, minutes=30)

    return start_dt, end_dt


def build_google_calendar_url(event: dict, start_dt: datetime, end_dt: datetime) -> str:
    dates_param = f"{start_dt.strftime('%Y%m%dT%H%M%S')}/{end_dt.strftime('%Y%m%dT%H%M%S')}"
    if is_all_day(event):
        dates_param = "/".join(all_day_range(event))
    params = {
        "action": "TEMPLATE",
        "text": f"[늘좋은교회] {event.get('title', '')}",
        "dates": dates_param,
        "ctz": "Asia/Seoul",
        "location": event.get("location") or "",
        "details": event.get("note", ""),
    }
    return "https://calendar.google.com/calendar/render?" + urllib.parse.urlencode(params)


def unfold_ics_lines(ics_text: str) -> list[str]:
    unfolded: list[str] = []
    for raw_line in ics_text.replace("\r\n", "\n").splitlines():
        if raw_line.startswith((" ", "\t")) and unfolded:
            unfolded[-1] += raw_line[1:]
        else:
            unfolded.append(raw_line)
    return unfolded


def parse_ics_datetime(raw_val: str) -> datetime | None:
    val = raw_val.strip()
    try:
        if val.endswith("Z") and len(val) >= 16:
            dt = datetime.strptime(val[:15], "%Y%m%dT%H%M%S").replace(tzinfo=ZoneInfo("UTC"))
            return dt.astimezone(KST)
        if "T" in val and len(val) >= 15:
            return datetime.strptime(val[:15], "%Y%m%dT%H%M%S").replace(tzinfo=KST)
        if len(val) >= 8:
            return datetime.strptime(val[:8], "%Y%m%d").replace(hour=10, minute=0, tzinfo=KST)
    except ValueError:
        return None
    return None


def format_korean_time(dt: datetime) -> str:
    prefix = "오전" if dt.hour < 12 else "오후"
    h12 = dt.hour % 12 or 12
    return f"{prefix} {h12:02d}:{dt.minute:02d}"


def parse_external_ics(ics_text: str) -> list[dict]:
    """외부 구글 캘린더 공개 .ics 피드를 data/events.json 형식으로 변환합니다."""
    lines = unfold_ics_lines(ics_text)
    events: list[dict] = []
    in_event = False
    current: dict[str, str] = {}

    for line in lines:
        if line == "BEGIN:VEVENT":
            in_event = True
            current = {}
            continue
        if line == "END:VEVENT":
            in_event = False
            dtstart = parse_ics_datetime(current.get("DTSTART", ""))
            summary = sanitize_text(current.get("SUMMARY", "").replace("\\,", ",").replace("\\;", ";"))
            if dtstart and summary:
                date_str = dtstart.strftime("%Y-%m-%d")
                weekday = WEEKDAY_KO[dtstart.weekday()]
                location = sanitize_text(current.get("LOCATION", "본당 예배실").replace("\\,", ","))
                note = sanitize_text(current.get("DESCRIPTION", "").replace("\\n", " ").replace("\\,", ","))[:100]
                uid = current.get("UID") or hashlib.sha1(f"{date_str}-{summary}".encode()).hexdigest()[:10]
                events.append(
                    {
                        "id": f"gcal-{re.sub(r'[^a-zA-Z0-9_-]', '', uid)[:24]}",
                        "date": date_str,
                        "dateLabel": f"{dtstart.month}월 {dtstart.day}일 ({weekday})",
                        "timeLabel": format_korean_time(dtstart),
                        "category": "교회 일정",
                        "title": summary,
                        "location": location or "본당 예배실",
                        "note": note or "늘좋은교회 공식 일정",
                    }
                )
            continue

        if in_event and ":" in line:
            key_part, value = line.split(":", 1)
            key = key_part.split(";", 1)[0].upper()
            current[key] = value

    events.sort(key=lambda e: (e["date"], e["timeLabel"]))
    return events


def fetch_url(url: str) -> str:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "EvergoodChurchBot/1.0 (+https://github.com/gocaleb/evergoodch)"},
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read().decode("utf-8")


def generate_ics_content(schedule: list[dict]) -> str:
    dtstamp = datetime.now(ZoneInfo("UTC")).strftime("%Y%m%dT%H%M%SZ")
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Evergood Church//Schedule//KO",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:대한예수교장로회 늘좋은교회 일정",
        "X-WR-TIMEZONE:Asia/Seoul",
        "BEGIN:VTIMEZONE",
        "TZID:Asia/Seoul",
        "BEGIN:STANDARD",
        "TZOFFSETFROM:+0900",
        "TZOFFSETTO:+0900",
        "TZNAME:KST",
        "DTSTART:19700101T000000",
        "END:STANDARD",
        "END:VTIMEZONE",
    ]

    for event in schedule:
        start_dt, end_dt = parse_start_end_kst(event)
        uid_base = event.get("id") or hashlib.sha1(f"{event.get('date')}-{event.get('title')}".encode()).hexdigest()[:12]
        if is_all_day(event):
            first_day, day_after = all_day_range(event)
            when = [f"DTSTART;VALUE=DATE:{first_day}", f"DTEND;VALUE=DATE:{day_after}"]
        else:
            when = [
                f"DTSTART;TZID=Asia/Seoul:{start_dt.strftime('%Y%m%dT%H%M%S')}",
                f"DTEND;TZID=Asia/Seoul:{end_dt.strftime('%Y%m%dT%H%M%S')}",
            ]
        lines.extend(
            [
                "BEGIN:VEVENT",
                f"UID:{uid_base}@evergoodch.org",
                f"DTSTAMP:{dtstamp}",
                *when,
                f"SUMMARY:{escape_ics(event.get('title', ''))}",
                f"LOCATION:{escape_ics(event.get('location') or '')}",
                f"DESCRIPTION:{escape_ics(event.get('note', ''))}",
                "END:VEVENT",
            ]
        )

    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="교회 일정을 동기화하고 data/evergoodch.ics를 생성합니다.")
    parser.add_argument("--google-ics-url", default=os.environ.get("GOOGLE_CALENDAR_ICS_URL", "").strip())
    parser.add_argument("--sample-ics", type=Path, help="오프라인 테스트용 외부 .ics 파일 경로")
    parser.add_argument("--events-json", type=Path, default=DEFAULT_EVENTS_JSON)
    parser.add_argument("--ics-output", type=Path, default=DEFAULT_ICS_OUTPUT)
    args = parser.parse_args()

    data = json.loads(args.events_json.read_text(encoding="utf-8")) if args.events_json.exists() else {}
    schedule: list[dict] = list(data.get("pastoralSchedule", []))

    if args.sample_ics or args.google_ics_url:
        ext_text = args.sample_ics.read_text(encoding="utf-8") if args.sample_ics else fetch_url(args.google_ics_url)
        external_events = parse_external_ics(ext_text)
        merged_by_key = {(e["date"], e["title"]): e for e in schedule}
        for ext in external_events:
            merged_by_key[(ext["date"], ext["title"])] = ext
        schedule = sorted(merged_by_key.values(), key=lambda x: (x.get("date", ""), x.get("timeLabel", "")))

    schedule = tidy_missionaries(schedule)
    for event in schedule:
        start_dt, end_dt = parse_start_end_kst(event)
        event["googleCalendarUrl"] = build_google_calendar_url(event, start_dt, end_dt)

    data["updatedAt"] = datetime.now(KST).strftime("%Y-%m-%d")
    data["icsUrl"] = "data/evergoodch.ics"
    data["pastoralSchedule"] = schedule

    args.events_json.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    ics_content = generate_ics_content(schedule)
    args.ics_output.write_text(ics_content, encoding="utf-8")

    print(f"캘린더 생성 완료: {len(schedule)}건 -> {args.ics_output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
