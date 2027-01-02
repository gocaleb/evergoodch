#!/usr/bin/env python3
"""
주보 관리자에서 "홈페이지에 올리기"로 올린 내용을 저장소에 옮깁니다.
- 홈페이지(Worker)는 올린 즉시 새 내용을 보여 주고, 이 스크립트가 같은 파일을 받아 저장소에 남깁니다.
  그래야 영어 번역, 일정 파일(.ics), 유튜브 연결, 테스트 주소가 이어서 바뀝니다. 비밀번호나 키는 쓰지 않습니다.
- publishId가 저장소의 것보다 클 때만 옮깁니다. 헌금 계좌는 옮기지 않고 저장소의 것을 지킵니다.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
import urllib.request
from pathlib import Path
from typing import Callable

from sync_youtube import promote_preview, write_json

ROOT_DIR = Path(__file__).resolve().parent.parent
SITE = "https://evergoodch.djng18.workers.dev/"
PDF_RE = re.compile(r"bulletins/(\d{4}-\d{2}-\d{2})\.pdf")
MAX_BYTES = 10_000_000
HOUR = 3_600_000


def download(path: str) -> bytes:
    request = urllib.request.Request(SITE + path, headers={"User-Agent": "bulletin-import", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(request, timeout=30) as response:
        body = response.read(MAX_BYTES + 1)
    if len(body) > MAX_BYTES:
        raise ValueError(f"파일이 너무 큽니다: {path}")
    return body


def update_current_sunday(sermons: dict, preview: dict) -> dict:
    """이미 '말씀 보기'로 옮겨진 주일의 제목이나 본문을 주보에서 고쳤으면 함께 고칩니다."""
    current = sermons.get("currentSunday", {})
    if current.get("date") != preview["date"]:
        return sermons
    fixed = {s["id"]: s for s in preview["services"] if s.get("title")}
    updated = json.loads(json.dumps(sermons, ensure_ascii=False))
    for service in updated["currentSunday"].get("services", []):
        new = fixed.get(service.get("id"))
        if not new:
            continue
        if service.get("scripture") != new["scripture"]:
            # 본문이 바뀌면 예전 본문에 붙어 있던 묵상 글은 맞지 않습니다.
            service.pop("meditation", None)
        # 성경 내용은 담당자가 적은 그대로 두고, 지웠으면 함께 지웁니다.
        service.update(title=new["title"], scripture=new["scripture"], previewVerses=new.get("previewVerses", []))
    return updated


def import_published(root: Path, fetch: Callable[[str], bytes] = download) -> str:
    """옮긴 주보 날짜를 돌려줍니다. 새로 올린 것이 없으면 빈 문자열입니다."""
    data = root / "data"
    read = lambda name: json.loads((data / name).read_text(encoding="utf-8"))
    mine = read("news.json")
    news = json.loads(fetch("data/news.json"))
    publish_id = news.get("publishId", 0)
    if publish_id <= mine.get("publishId", 0):
        return ""

    preview = json.loads(fetch("data/preview.json"))
    events = json.loads(fetch("data/events.json"))
    date = news["bulletin"]["date"]
    if {preview.get("publishId"), events.get("publishId")} != {publish_id} or preview["date"] != date:
        raise ValueError("홈페이지 파일이 아직 모두 바뀌지 않았습니다. 다음 실행 때 다시 옮깁니다.")
    if news["bulletin"]["pdfUrl"] != f"bulletins/{date}.pdf" or not PDF_RE.fullmatch(news["bulletin"]["pdfUrl"]):
        raise ValueError("주보 PDF 주소가 맞지 않습니다.")

    # 이번 주보와, 저장소에 아직 없는 지난 주보의 PDF
    pdfs = {}
    for url in [news["bulletin"]["pdfUrl"], *(b["pdfUrl"] for b in news.get("pastBulletins", []))]:
        if PDF_RE.fullmatch(url) and (url == news["bulletin"]["pdfUrl"] or not (root / url).exists()):
            body = fetch(url)
            if not body.startswith(b"%PDF-"):
                raise ValueError(f"PDF가 아닙니다: {url}")
            pdfs[url] = body

    # 새 주보로 덮기 전에, 주일이 지난 말씀이 아직 옮겨지지 않았으면 먼저 옮깁니다.
    sermons = read("sermons.json")
    updated = update_current_sunday(promote_preview(sermons, read("preview.json")), preview)
    if updated != sermons:
        write_json(data / "sermons.json", updated)
    news["offering"] = mine["offering"]
    write_json(data / "preview.json", preview)
    write_json(data / "events.json", events)
    write_json(data / "news.json", news)
    (root / "bulletins").mkdir(exist_ok=True)
    for url, body in pdfs.items():
        (root / url).write_bytes(body)
    return date


def waiting_ms(fetch: Callable[[str], bytes] = download) -> float:
    """마지막으로 올린 뒤 지난 시간. publishId가 올린 시각(밀리초)입니다."""
    try:
        return time.time() * 1000 - json.loads(fetch("data/news.json")).get("publishId", 0)
    except (OSError, ValueError):
        return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="홈페이지에 올린 주보를 저장소에 옮깁니다.")
    parser.add_argument("--root", type=Path, default=ROOT_DIR)
    args = parser.parse_args()
    try:
        date = import_published(args.root)
    except (OSError, ValueError, KeyError, TypeError) as error:
        # 잠깐 끊긴 것은 다음 실행 때 저절로 풀립니다. 세 시간이 지나도 옮기지 못했을 때만 실패로 알리고, 알림이 계속 가지 않게 한 시간 뒤에는 그칩니다.
        stuck = 3 * HOUR < waiting_ms() < 4 * HOUR
        print(f"::{'error' if stuck else 'warning'}::올린 주보를 옮기지 못했습니다: {error}")
        return 1 if stuck else 0
    print(f"주보를 옮겼습니다: {date}" if date else "새로 올린 주보가 없습니다.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
