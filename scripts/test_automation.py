#!/usr/bin/env python3
"""
Step 2 자동화 파이프라인 단위·통합 테스트
- YouTube RSS 파싱 및 조회수/투표 메타데이터 미포함 검증
- 주보 PDF 텍스트 파싱, 성함 자동 마스킹, 휴대폰·계좌번호 차단 검증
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
  <title>늘좋은교회</title>
  <entry>
    <yt:videoId>vidSun01AAA</yt:videoId>
    <title>[2027.01.03] 주일 1부 예배 - 새해의 첫 걸음 (행 20:24) | 늘좋은교회</title>
    <published>2027-01-03T01:30:00+00:00</published>
    <media:group>
      <media:description>사도행전 20:24 말씀으로 새해를 엽니다. 문의 010-1234-5678</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>vidSun02BBB</yt:videoId>
    <title>2027.01.03 주일 2부 예배 | 영원한 작품을 남기는 교회 (에베소서 2장 8-10절)</title>
    <published>2027-01-03T03:00:00+00:00</published>
    <media:group>
      <media:description>은혜로 구원받은 성도의 소명을 나눕니다.</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>vidOld03CCC</yt:videoId>
    <title>[주일 2부] 감사로 드리는 예배 (시편 23:1-6)</title>
    <published>2026-12-20T03:00:00+00:00</published>
    <media:group>
      <media:description>지난 주일 설교 영상입니다.</media:description>
    </media:group>
  </entry>
</feed>
"""

SAMPLE_BULLETIN_TEXT = """
대한예수교장로회 늘좋은교회 주보 (2027년 1월 3일)

[교회소식]
1. 신년감사주일: 오늘 예배는 2027년 표어 선포와 성찬식으로 드립니다.
2. 신년 특별새벽기도회: 1월 4일(월)부터 8일(금) 오전 5시 30분 본당에서 모입니다. 문의 홍길동 010-9876-5432
3. 온라인 헌금 계좌 안내: 국민은행 123456-01-987654 예금주 늘좋은교회
4. 선교지 중보기도: 네팔·에티오피아·요르단·페루 선교 현장을 위해 함께 기도해 주세요.

[다음 주 섬김이]
1부 대표기도: 김철수 장로
2부 대표기도: 이영희 권사
안내 및 새가족: 박민수 안수집사, 최지영 집사
식당 봉사: 3여전도회, 남궁민수 청년
"""

SAMPLE_EXTERNAL_ICS = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:ext-20270117@google.com
DTSTART;TZID=Asia/Seoul:20270117T140000
DTEND;TZID=Asia/Seoul:20270117T160000
SUMMARY:신년 목장 리더 모임
LOCATION:교육관 2층 세미나실
DESCRIPTION:2027년 상반기 소그룹 나눔 방향 공유 (연락 010-1111-2222)
END:VEVENT
END:VCALENDAR
"""


class AutomationTests(unittest.TestCase):
    def test_youtube_rss_parsing_and_merge(self) -> None:
        entries = sync_youtube.parse_rss_entries(SAMPLE_YOUTUBE_XML)
        self.assertEqual(len(entries), 3)
        self.assertEqual(entries[0]["date"], "2027-01-03")
        self.assertEqual(entries[0]["partNum"], 1)
        self.assertIn("20장 24절", entries[0]["scripture"])
        self.assertNotIn("010-1234-5678", entries[0]["summary"])

        existing = json.loads((ROOT_DIR / "data" / "sermons.json").read_text(encoding="utf-8"))
        merged = sync_youtube.merge_sermons_data(existing, entries, "UC_TEST_CHANNEL_12345678")

        self.assertEqual(merged["youtubeChannelUrl"], "https://www.youtube.com/channel/UC_TEST_CHANNEL_12345678")
        self.assertEqual(merged["currentSunday"]["date"], "2027-01-03")
        part1 = next(s for s in merged["currentSunday"]["services"] if s["part"] == "주일 1부 예배")
        self.assertEqual(part1["youtubeUrl"], "https://www.youtube.com/watch?v=vidSun01AAA")
        # Views/Vote 메타데이터 미포함 확인
        serialized = json.dumps(merged, ensure_ascii=False).lower()
        self.assertNotIn('"views"', serialized)
        self.assertNotIn('"vote"', serialized)

    def test_bulletin_pii_sanitization_and_name_masking(self) -> None:
        announcements, volunteers = parse_bulletin.parse_bulletin_text(SAMPLE_BULLETIN_TEXT, "2027-01-03")
        self.assertEqual(len(announcements), 3)  # 계좌 안내 줄은 자동 제거됨

        joined_news = json.dumps(announcements, ensure_ascii=False)
        self.assertNotIn("010-9876-5432", joined_news)
        self.assertNotIn("123456-01-987654", joined_news)
        self.assertIn("02-487-8691", joined_news)

        vol_map = {v["role"]: v["people"] for v in volunteers}
        self.assertEqual(vol_map["1부 대표기도"], "김*수 장로")
        self.assertEqual(vol_map["2부 대표기도"], "이*희 권사")
        self.assertEqual(vol_map["안내 및 새가족"], "박*수 안수집사, 최*영 집사")
        self.assertEqual(vol_map["식당 봉사"], "3여전도회, 남궁*수 청년")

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

            updated_events = json.loads(events_path.read_text(encoding="utf-8"))
            titles = [e["title"] for e in updated_events["pastoralSchedule"]]
            self.assertIn("신년 목장 리더 모임", titles)
            self.assertEqual(updated_events["icsUrl"], "data/evergoodch.ics")
            for ev in updated_events["pastoralSchedule"]:
                self.assertTrue(ev["googleCalendarUrl"].startswith("https://calendar.google.com/calendar/render?"))

            ics_text = ics_path.read_text(encoding="utf-8")
            self.assertIn("BEGIN:VCALENDAR", ics_text)
            self.assertIn("TZID:Asia/Seoul", ics_text)
            self.assertIn("SUMMARY:신년 목장 리더 모임", ics_text)
            self.assertNotIn("010-1111-2222", ics_text)


if __name__ == "__main__":
    unittest.main(verbosity=2)
