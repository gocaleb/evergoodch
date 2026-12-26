#!/usr/bin/env python3
"""
Step 2 자동화 파이프라인 단위·통합 테스트
- YouTube RSS 파싱 및 조회수/투표 메타데이터 미포함 검증
- 주보 텍스트 파싱: 주간 광고, 온라인 헌금 계좌 추출, 연락처 보존 및 선택적 마스킹 검증
- RFC 5545 .ics 생성 및 외부 구글 캘린더 .ics 병합 검증
"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "scripts"))

import generate_calendar  # noqa: E402
import parse_bulletin  # noqa: E402
import sync_youtube  # noqa: E402

SAMPLE_YOUTUBE_XML = """<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015"
      xmlns:media="http://search.yahoo.com/mrss/"
      xmlns="http://www.w3.org/2005/Atom">
  <title>EverGood Church (늘좋은교회)</title>
  <entry>
    <yt:videoId>skipLive001</yt:videoId>
    <title>늘좋은교회 실시간방송</title>
    <published>2026-12-25T05:00:00+00:00</published>
    <media:group>
      <media:description>#늘좋은교회 http://goodch.tv</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>iR02wYziqhA</yt:videoId>
    <title>2026년 12월 25일 늘좋은교회 성탄감사예배</title>
    <published>2026-12-25T03:00:00+00:00</published>
    <media:group>
      <media:description>"만군의 여호와의 열심으로 오신 예수 그리스도!" (이사야 9:1~7) #늘좋은교회 #김완식목사 http://goodch.tv</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>WFGOnt0sRrs</yt:videoId>
    <title>매일 참된 안식을 누리는 방법 [2026년 12월 20일 늘좋은교회 주일 2부 예배 - 하나님의 참된 안식을 누릴 오직의 믿음! (히브리서 4:1~13)]</title>
    <published>2026-12-23T03:00:00+00:00</published>
    <media:group>
      <media:description>하나님의 인도하심을 확신하며 오늘의 말씀과 기도, 전도를 실천하는 법을 확인해 보세요.</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>Q4OT0ai3xq8</yt:videoId>
    <title>20261225 늘좋은교회 새벽예배 | 히브리서 4:12~13</title>
    <published>2026-12-24T21:00:00+00:00</published>
    <media:group>
      <media:description>#늘좋은교회 #새벽예배 말씀 : 히브리서 4:12~13 설교 : 윤종혁 목사 http://goodch.tv</media:description>
    </media:group>
  </entry>
</feed>
"""

SAMPLE_BULLETIN_TEXT = """
대한예수교장로회 늘좋은교회 주보 (2026년 12월 27일)

[교회소식]
1. 송구영신 예배: 12월 31일(목) 밤 11시에 진행됩니다. 문의 010-3545-2142
2. 신년 감사예배: 다음 주(1월 3일) 2부 예배(11시)는 신년 감사예배로 드립니다.

* 기타 광고
• 온라인 헌금안내: 계좌이체를 통해서 헌금하시기를 원하시는 분은 아래 계좌로 입금하시고, [이름+헌금종류]를 기재해 주시기 바랍니다.
• 헌금계좌번호 안내: 우리은행 1005-300-980860 / 예금주: 늘좋은교회
(건축) 농협은행 301-0391-5582-61 / 예금주: 늘좋은교회

[다음 주 봉사자]
기도: 유형철 안수집사(1부), 정순자 장로(2부)
특송: 초월망대
안내: 박성준 장로, 정민혜 권사
"""

SAMPLE_EXTERNAL_ICS = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:ext-20270123@google.com
DTSTART;TZID=Asia/Seoul:20270123T140000
DTEND;TZID=Asia/Seoul:20270123T160000
SUMMARY:렘넌트 데이
LOCATION:본당 예배실
DESCRIPTION:문의 교역자실 02-487-8691 / 010-3545-2142
END:VEVENT
END:VCALENDAR
"""


class AutomationTests(unittest.TestCase):
    def test_youtube_rss_parsing_and_merge(self) -> None:
        entries = sync_youtube.parse_rss_entries(SAMPLE_YOUTUBE_XML)
        # '늘좋은교회 실시간방송'은 자동 제외되어 3건만 파싱됨
        self.assertEqual(len(entries), 3)

        by_id = {e["videoId"]: e for e in entries}
        self.assertEqual(by_id["iR02wYziqhA"]["title"], "만군의 여호와의 열심으로 오신 예수 그리스도!")
        self.assertEqual(by_id["iR02wYziqhA"]["scripture"], "이사야 9장 1–7절")
        self.assertEqual(by_id["WFGOnt0sRrs"]["date"], "2026-12-20")
        self.assertEqual(by_id["WFGOnt0sRrs"]["partNum"], 2)
        self.assertEqual(by_id["Q4OT0ai3xq8"]["preacher"], "윤종혁 부목사")

        existing = json.loads((ROOT_DIR / "data" / "sermons.json").read_text(encoding="utf-8"))
        merged = sync_youtube.merge_sermons_data(existing, entries, "UCNGH64ZQv0BFFgNmJsFX-qQ")

        # 다가오는 주보 주일(2026-12-27)은 유지되고, 지난 주(2026-12-20) 아카이브에 실제 영상 링크가 연결됨
        self.assertEqual(merged["currentSunday"]["date"], "2026-12-27")
        self.assertEqual(merged["youtubeChannelUrl"], "https://www.youtube.com/@EverGoodChurch")
        dec20 = next(a for a in merged["archive"] if a["date"] == "2026-12-20" and "히브리서" in a["scripture"])
        self.assertEqual(dec20["youtubeUrl"], "https://www.youtube.com/watch?v=WFGOnt0sRrs")

        serialized = json.dumps(merged, ensure_ascii=False).lower()
        self.assertNotIn('"views"', serialized)
        self.assertNotIn('"vote"', serialized)

    def test_bulletin_preserves_phone_and_extracts_offering_accounts(self) -> None:
        announcements, volunteers, offering_accounts = parse_bulletin.parse_bulletin_text(
            SAMPLE_BULLETIN_TEXT, "2026-12-27", mask_names=False
        )
        self.assertEqual(len(announcements), 2)
        joined_news = json.dumps(announcements, ensure_ascii=False)
        self.assertIn("010-3545-2142", joined_news)

        self.assertEqual(len(offering_accounts), 2)
        self.assertEqual(offering_accounts[0]["bank"], "우리은행")
        self.assertEqual(offering_accounts[0]["accountNumber"], "1005-300-980860")
        self.assertEqual(offering_accounts[1]["bank"], "농협은행")
        self.assertEqual(offering_accounts[1]["accountNumber"], "301-0391-5582-61")
        self.assertIn("건축", offering_accounts[1]["purpose"])

        vol_map = {v["role"]: v["people"] for v in volunteers}
        self.assertEqual(vol_map["안내"], "박성준 장로, 정민혜 권사")
        self.assertEqual(vol_map["특송"], "초월망대")

        # 선택적 마스킹 옵션 검증
        _, masked_vols, _ = parse_bulletin.parse_bulletin_text(
            SAMPLE_BULLETIN_TEXT, "2026-12-27", mask_names=True
        )
        masked_map = {v["role"]: v["people"] for v in masked_vols}
        self.assertEqual(masked_map["안내"], "박*준 장로, 정*혜 권사")

    def test_calendar_ics_generation_and_external_merge(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)
            events_path = tmp / "events.json"
            ics_path = tmp / "evergoodch.ics"
            sample_ics_path = tmp / "ext.ics"

            events_path.write_text((ROOT_DIR / "data" / "events.json").read_text(encoding="utf-8"), encoding="utf-8")
            sample_ics_path.write_text(SAMPLE_EXTERNAL_ICS, encoding="utf-8")

            res = subprocess.run(
                [
                    sys.executable,
                    str(ROOT_DIR / "scripts" / "generate_calendar.py"),
                    "--sample-ics",
                    str(sample_ics_path),
                    "--events-json",
                    str(events_path),
                    "--ics-output",
                    str(ics_path),
                ],
                check=True,
                capture_output=True,
                text=True,
            )
            self.assertIn("캘린더 생성 완료", res.stdout)

            ics_text = ics_path.read_text(encoding="utf-8")
            self.assertIn("BEGIN:VCALENDAR", ics_text)
            self.assertIn("TZID:Asia/Seoul", ics_text)
            self.assertIn("010-3545-2142", ics_text)


if __name__ == "__main__":
    unittest.main(verbosity=2)
