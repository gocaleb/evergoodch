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
import urllib.error
from datetime import timedelta
from io import BytesIO
from pathlib import Path
from unittest import mock

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "scripts"))

import generate_calendar  # noqa: E402
import import_published  # noqa: E402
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
    <link rel="alternate" href="https://www.youtube.com/watch?v=skipLive001"/>
    <published>2026-12-25T05:00:00+00:00</published>
    <media:group>
      <media:description>#늘좋은교회 http://goodch.tv</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>WFGOnt0sRrs</yt:videoId>
    <title>매일 참된 안식을 누리는 방법 [2026년 12월 20일 늘좋은교회 주일 2부 예배 - 하나님의 참된 안식을 누릴 오직의 믿음! (히브리서 4:1~13)]</title>
    <link rel="alternate" href="https://www.youtube.com/shorts/WFGOnt0sRrs"/>
    <published>2026-12-23T03:00:00+00:00</published>
    <media:group>
      <media:description>하나님의 인도하심을 확신하며 오늘의 말씀과 기도, 전도를 실천하는 법을 확인해 보세요.</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>rh8z4iKcstw</yt:videoId>
    <title>2026.11.1. 주일예배 선한일을 열심히 하는 제자들(딛2:7-15)#shorts</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=rh8z4iKcstw"/>
    <published>2026-11-02T03:00:00+00:00</published>
    <media:group>
      <media:description>#늘좋은교회</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>iR02wYziqhA</yt:videoId>
    <title>2026년 12월 25일 늘좋은교회 성탄감사예배</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=iR02wYziqhA"/>
    <published>2026-12-25T03:00:00+00:00</published>
    <media:group>
      <media:description>"만군의 여호와의 열심으로 오신 예수 그리스도!" (이사야 9:1~7) #늘좋은교회 #김완식목사 http://goodch.tv</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>C2q8B6RMCZg</yt:videoId>
    <title>2026년 12월 20일 늘좋은교회 주일 3부 예배</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=C2q8B6RMCZg"/>
    <published>2026-12-20T07:00:00+00:00</published>
    <media:group>
      <media:description>"남은 자만 돌아오리라!" (이사야 10:20~23) #늘좋은교회 #김완식목사 http://goodch.tv</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>Q4OT0ai3xq8</yt:videoId>
    <title>20261225 늘좋은교회 새벽예배 | 히브리서 4:12~13</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=Q4OT0ai3xq8"/>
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

SAMPLE_ORDER_OF_WORSHIP = """\f
예배순서
1/2부예배 오전 9시 / 11시 • 설교 / 김완식 목사
1부 : 첫 번째 제목 (행1:12-14)
2부 : 두 번째 제목 (히 4:14-16)
3부예배 오후 2시 • 설교 / 윤종혁 목사
사 13:6-16
세 번째 제목
수요예배 오전 11시 • 설교 / 김완식 목사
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


def sample_sermons() -> dict:
    """2026-12-27 주일 말씀과 지난 주 3부 메시지가 들어 있는 data/sermons.json 형식의 예시입니다."""
    services = [
        {"id": f"sun-{n}", "part": f"주일 {n}부 예배", "title": f"{n}부 말씀", "scripture": "", "preacher": "김완식 담임목사"}
        for n in (1, 2, 3)
    ]
    return {
        "currentSunday": {"date": "2026-12-27", "sundayLabel": "2026년 12월 27일 주일 말씀", "services": services},
        "archive": [
            {
                "id": "arc-2026-12-20-pm",
                "date": "2026-12-20",
                "part": "지난 주 메시지 (주일 3부)",
                "title": "남은 자만 돌아오리라!",
                "scripture": "이사야 10장 20–23절",
                "youtubeUrl": sync_youtube.DEFAULT_CHANNEL_VIDEOS_URL,
            }
        ],
    }


class AutomationTests(unittest.TestCase):
    def test_youtube_rss_parsing_and_merge(self) -> None:
        entries = sync_youtube.parse_rss_entries(SAMPLE_YOUTUBE_XML)
        # '늘좋은교회 실시간방송'과 쇼츠 2건(/shorts/ 링크, #shorts 태그)은 자동 제외되어 3건만 파싱됨
        self.assertEqual(len(entries), 3)

        by_id = {e["videoId"]: e for e in entries}
        self.assertNotIn("WFGOnt0sRrs", by_id)
        self.assertNotIn("rh8z4iKcstw", by_id)
        self.assertEqual(by_id["iR02wYziqhA"]["title"], "만군의 여호와의 열심으로 오신 예수 그리스도!")
        self.assertEqual(by_id["iR02wYziqhA"]["scripture"], "이사야 9장 1–7절")
        self.assertEqual(by_id["C2q8B6RMCZg"]["date"], "2026-12-20")
        self.assertEqual(by_id["C2q8B6RMCZg"]["partNum"], 3)
        self.assertEqual(by_id["Q4OT0ai3xq8"]["preacher"], "윤종혁 부목사")

        # 매주 바뀌는 data/sermons.json 대신 날짜를 정해 둔 말씀으로 검사합니다.
        merged = sync_youtube.merge_sermons_data(sample_sermons(), entries, "UCNGH64ZQv0BFFgNmJsFX-qQ")

        # 다가오는 주보 주일(2026-12-27)은 유지되고, 지난 주(2026-12-20) 3부 아카이브에 일반 영상 링크가 연결됨
        self.assertEqual(merged["currentSunday"]["date"], "2026-12-27")
        self.assertEqual(merged["youtubeChannelUrl"], "https://www.youtube.com/@EverGoodChurch")
        dec20_pm = next(a for a in merged["archive"] if a["date"] == "2026-12-20" and "이사야" in a["scripture"])
        self.assertEqual(dec20_pm["youtubeUrl"], "https://www.youtube.com/watch?v=C2q8B6RMCZg")

        serialized = json.dumps(merged, ensure_ascii=False).lower()
        self.assertNotIn('"views"', serialized)
        self.assertNotIn('"vote"', serialized)

    def test_youtube_shorts_excluded_and_cleaned(self) -> None:
        # 링크가 /watch?v=라도 check_shorts_fn이 쇼츠로 판별하면 제외됨
        entries = sync_youtube.parse_rss_entries(
            SAMPLE_YOUTUBE_XML,
            check_shorts_fn=lambda vid: vid == "Q4OT0ai3xq8",
        )
        self.assertEqual({e["videoId"] for e in entries}, {"iR02wYziqhA", "C2q8B6RMCZg"})

        # 기존 sermons.json에 쇼츠 링크가 들어 있으면 자동 항목은 삭제, 수동 요약·금주 말씀은 채널 영상 목록으로 복원
        sample = {
            "currentSunday": {
                "date": "2026-12-27",
                "services": [
                    {"id": "sun-2", "youtubeUrl": "https://www.youtube.com/shorts/shortSvc001"},
                    {"id": "sun-3", "youtubeUrl": "https://www.youtube.com/watch?v=luQkspm2MKw"},
                ],
            },
            "archive": [
                {"id": "yt-shortAuto01", "youtubeUrl": "https://www.youtube.com/watch?v=shortAuto01"},
                {"id": "arc-2026-12-20-am", "youtubeUrl": "https://www.youtube.com/watch?v=WFGOnt0sRrs"},
                {"id": "arc-2026-12-20-pm", "youtubeUrl": "https://www.youtube.com/watch?v=C2q8B6RMCZg"},
            ],
        }
        cleaned = sync_youtube.strip_shorts_from_sermons(
            sample,
            check_shorts_fn=lambda vid: vid in {"shortAuto01", "WFGOnt0sRrs"},
        )
        self.assertEqual(
            cleaned["currentSunday"]["services"][0]["youtubeUrl"],
            sync_youtube.DEFAULT_CHANNEL_VIDEOS_URL,
        )
        self.assertEqual(
            cleaned["currentSunday"]["services"][1]["youtubeUrl"],
            "https://www.youtube.com/watch?v=luQkspm2MKw",
        )
        self.assertEqual([a["id"] for a in cleaned["archive"]], ["arc-2026-12-20-am", "arc-2026-12-20-pm"])
        self.assertEqual(cleaned["archive"][0]["youtubeUrl"], sync_youtube.DEFAULT_CHANNEL_VIDEOS_URL)
        self.assertEqual(cleaned["archive"][1]["youtubeUrl"], "https://www.youtube.com/watch?v=C2q8B6RMCZg")

    def test_youtube_rss_retry_and_partial_fallback(self) -> None:
        # 일시적 HTTP 503은 재시도 후 정상 수신
        attempts = {"count": 0}
        sleeps: list[float] = []

        class _FakeResp:
            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def read(self):
                return b"<feed/>"

        def fake_urlopen(req, timeout=20):
            attempts["count"] += 1
            if attempts["count"] == 1:
                raise urllib.error.HTTPError(req.full_url, 503, "Service Unavailable", {}, BytesIO(b""))
            return _FakeResp()

        with mock.patch("urllib.request.urlopen", side_effect=fake_urlopen):
            text = sync_youtube._fetch_url_text(
                "https://www.youtube.com/feeds/videos.xml?channel_id=UCtest",
                retries=2,
                backoff_seconds=(1.0, 2.0),
                sleep_fn=sleeps.append,
            )
        self.assertEqual(text, "<feed/>")
        self.assertEqual(attempts["count"], 2)
        self.assertEqual(sleeps, [1.0])

        # UULF 피드가 성공하고 channel_id 피드가 503으로 실패해도 중단하지 않고 계속 진행
        def flaky_fetch(url: str) -> str:
            if "playlist_id=UULF" in url:
                return "<feed>uulf</feed>"
            raise urllib.error.HTTPError(url, 503, "Service Unavailable", {}, BytesIO(b""))

        xmls = sync_youtube.fetch_rss_xmls("UC1234567890", fetch_fn=flaky_fetch, sleep_fn=lambda _: None)
        self.assertEqual(xmls, ["<feed>uulf</feed>"])

        # 두 피드 모두 실패할 때만 오류 발생
        def always_fail(url: str) -> str:
            raise urllib.error.HTTPError(url, 503, "Service Unavailable", {}, BytesIO(b""))

        with self.assertRaises(urllib.error.HTTPError):
            sync_youtube.fetch_rss_xmls("UC1234567890", fetch_fn=always_fail, sleep_fn=lambda _: None)

        # 처음에 모두 503이어도 잠시 뒤 회복되면 실패한 피드만 다시 읽어 성공함
        calls: list[str] = []
        waits: list[float] = []

        def recovers_later(url: str) -> str:
            calls.append(url)
            if len(calls) <= 3:
                raise urllib.error.HTTPError(url, 503, "Service Unavailable", {}, BytesIO(b""))
            return url

        xmls = sync_youtube.fetch_rss_xmls("UC1234567890", fetch_fn=recovers_later, sleep_fn=waits.append)
        self.assertEqual(len(xmls), 2)
        self.assertIn("playlist_id=UULF", xmls[0])
        self.assertEqual(len(calls), 5)
        self.assertEqual([w for w in waits if w > 1], [20.0, 60.0])

        # 기본 채널 ID는 주일예배·RT예배 전용 재생목록 피드까지 함께 조회함
        requested_urls: list[str] = []

        def record_fetch(url: str) -> str:
            requested_urls.append(url)
            return "<feed/>"

        sync_youtube.fetch_rss_xmls(
            sync_youtube.DEFAULT_CHANNEL_ID,
            fetch_fn=record_fetch,
            sleep_fn=lambda _: None,
        )
        self.assertIn(
            "https://www.youtube.com/feeds/videos.xml?playlist_id=PLkdY6-HMNjWz4C-GFtayUsWsCFwyRr5QN",
            requested_urls,
        )
        self.assertIn(
            "https://www.youtube.com/feeds/videos.xml?playlist_id=PLkdY6-HMNjWxzjWq8SRvim6wA-RcVwUkF",
            requested_urls,
        )
        # RT예배는 주일 1부 예배로 인식됨
        self.assertTrue(sync_youtube.is_sermon_video("2026년 12월 27일 늘좋은교회ㅣRT예배"))
        self.assertEqual(
            sync_youtube.detect_service_part("2026년 12월 27일 늘좋은교회ㅣRT예배"),
            (1, "주일 1부 예배"),
        )

    def test_youtube_outage_keeps_data_and_alerts_only_when_stale(self) -> None:
        """YouTube 전체 장애: 최근에 성공했으면 말씀을 그대로 두고 통과, 오래되면 실패로 알림"""
        error = urllib.error.HTTPError("https://www.youtube.com", 503, "Service Unavailable", {}, BytesIO(b""))
        today = sync_youtube.datetime.now(sync_youtube.KST)
        for days, expected in ((0, 0), (3, 0), (4, 1)):
            with self.subTest(days=days), tempfile.TemporaryDirectory() as tmp:
                output = Path(tmp) / "sermons.json"
                updated_at = (today - timedelta(days=days)).strftime("%Y-%m-%d")
                original = json.dumps({"updatedAt": updated_at, "archive": []})
                output.write_text(original, encoding="utf-8")
                with (
                    mock.patch.object(sync_youtube, "fetch_rss_xmls", side_effect=error),
                    mock.patch.object(sys, "argv", ["sync_youtube.py", "--channel-id", "UCtest", "--output", str(output)]),
                ):
                    self.assertEqual(sync_youtube.main(), expected)
                self.assertEqual(output.read_text(encoding="utf-8"), original)

        # 장애 중에도 주보로 등록된 새 주일 말씀은 옮기고, 마지막 성공 날짜는 그대로 둠
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp) / "sermons.json"
            updated_at = today.strftime("%Y-%m-%d")
            preview = {"date": updated_at, "services": [{"id": "sun-2", "part": "주일 2부 예배", "title": "새 말씀"}]}
            (Path(tmp) / "preview.json").write_text(json.dumps(preview), encoding="utf-8")
            old = {"updatedAt": "2020-01-01", "currentSunday": {"date": "2020-01-01", "services": []}}
            output.write_text(json.dumps(old), encoding="utf-8")
            self.assertEqual(sync_youtube.finish_without_feeds(output, error), 1)
            saved = json.loads(output.read_text(encoding="utf-8"))
            self.assertEqual(saved["currentSunday"]["date"], updated_at)
            self.assertEqual(saved["updatedAt"], "2020-01-01")

    def test_bulletin_preserves_phone_and_extracts_offering_accounts(self) -> None:
        announcements, volunteers, offering_accounts = parse_bulletin.parse_bulletin_text(
            SAMPLE_BULLETIN_TEXT, "2026-12-27", mask_names=False
        )
        self.assertEqual(len(announcements), 2)
        joined_news = json.dumps(announcements, ensure_ascii=False)
        self.assertIn("010-3545-2142", joined_news)

        # 주보에 건축 헌금 계좌가 있어도 홈페이지에는 싣지 않음
        self.assertEqual(len(offering_accounts), 1)
        self.assertEqual(offering_accounts[0]["bank"], "우리은행")
        self.assertEqual(offering_accounts[0]["accountNumber"], "1005-300-980860")

        vol_map = {v["role"]: v["people"] for v in volunteers}
        self.assertEqual(vol_map["안내"], "박성준 장로, 정민혜 권사")
        self.assertEqual(vol_map["특송"], "초월망대")

        # 선택적 마스킹 옵션 검증
        _, masked_vols, _ = parse_bulletin.parse_bulletin_text(
            SAMPLE_BULLETIN_TEXT, "2026-12-27", mask_names=True
        )
        masked_map = {v["role"]: v["people"] for v in masked_vols}
        self.assertEqual(masked_map["안내"], "박*준 장로, 정*혜 권사")

    def test_real_bulletin_pdf(self) -> None:
        """실제 주보 PDF로 광고·봉사자·계좌가 원문대로 읽히는지 검증"""
        raw_text = parse_bulletin.extract_pdf_text(ROOT_DIR / "bulletins" / "2026-12-27.pdf")
        announcements, volunteers, accounts = parse_bulletin.parse_bulletin_text(raw_text, "2026-12-27")

        # 10건 중 3번은 PDF에 그림으로 들어 있어 읽을 수 없고, 그 사실을 알려야 함
        self.assertEqual(len(announcements), 9)
        self.assertEqual(parse_bulletin.find_unread_items(raw_text), [3])
        self.assertEqual(announcements[0]["title"], "2027년 표어")
        self.assertEqual(announcements[3]["title"], "오늘 오전 10시에 정기당회가 있습니다")

        joined = json.dumps(announcements, ensure_ascii=False)
        # 줄바꿈으로 끊긴 단어는 붙이고, 단어 사이 공백은 유지
        for phrase in ("하나님께 영광돌립니다", "박민성, 박민주", "본부 원단기도회", "복음운동을 위한", "함께 기도하며"):
            self.assertIn(phrase, joined)
        # 다음 구역(계좌·목회자 동향·쪽 번호)이 광고에 섞이지 않음
        for leaked in ("우리은행", "목회사모원", "늘좋은교회"):
            self.assertNotIn(leaked, joined)

        self.assertEqual(
            volunteers,
            [
                {"role": "기도", "people": "유형철 안수집사(1부), 정순자 장로(2부), 김혜영 권사(3부), 장우성 장로(봉헌)"},
                {"role": "특송", "people": "초월망대"},
                {"role": "헌금", "people": "정순자 장로(1부), 유바른 안수집사 · 서성미 권사(2부), 4여전도회(3부)"},
                {"role": "안내", "people": "박성준 장로, 정민혜 권사"},
            ],
        )
        self.assertEqual([a["accountNumber"] for a in accounts], ["1005-300-980860"])

        _, masked, _ = parse_bulletin.parse_bulletin_text(raw_text, "2026-12-27", mask_names=True)
        self.assertEqual(masked[2]["people"], "정*자 장로(1부), 유*른 안수집사 · 서*미 권사(2부), 4여전도회(3부)")

    def test_sermon_preview(self) -> None:
        services = parse_bulletin.parse_sermons(
            parse_bulletin.extract_pdf_text(ROOT_DIR / "bulletins" / "2026-12-27.pdf")
        )
        self.assertEqual(
            [(s["title"], s["scripture"]) for s in services],
            [
                ("평생 누려야 할 기도의 비밀!", "사도행전 1장 12–14절"),
                ("", ""),  # 2부 제목은 PDF에 그림으로 들어가 읽을 수 없음
                ("만국의 역사를 주관하시는 하나님!", "이사야 13장 6–16절"),
            ],
        )
        self.assertEqual(parse_bulletin.format_scripture("요일 1:5-2:2"), "요한일서 1장 5절–2장 2절")
        self.assertEqual(parse_bulletin.format_scripture("시 23:1"), "시편 23편 1절")

        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp)
            sermons = {
                "currentSunday": {
                    "date": "2020-01-05",
                    "services": [
                        {"id": "sun-1", "part": "주일 1부 예배", "title": "지난 말씀", "scripture": "", "preacher": ""}
                    ],
                },
                "archive": [],
            }
            (data_dir / "sermons.json").write_text(json.dumps(sermons), encoding="utf-8")

            problems = parse_bulletin.update_preview_json(data_dir, "2020-01-12", services)
            self.assertEqual(len(problems), 1)

            # 직접 적어 둔 2부 제목은 같은 주보를 다시 읽어도 남습니다.
            preview = json.loads((data_dir / "preview.json").read_text(encoding="utf-8"))
            preview["services"][1].update(title="직접 적은 제목", scripture="히브리서 4장 14–16절")
            (data_dir / "preview.json").write_text(json.dumps(preview), encoding="utf-8")
            self.assertEqual(parse_bulletin.update_preview_json(data_dir, "2020-01-12", services), [])

            # 다음 주보가 올라오면 지난 미리 보기는 금주의 말씀으로 옮겨집니다.
            parse_bulletin.update_preview_json(data_dir, "2099-01-04", services)
            moved = json.loads((data_dir / "sermons.json").read_text(encoding="utf-8"))
            self.assertEqual(moved["currentSunday"]["date"], "2020-01-12")
            self.assertEqual(moved["currentSunday"]["services"][1]["title"], "직접 적은 제목")
            self.assertEqual(moved["archive"][0]["title"], "지난 말씀")

            # 아직 오지 않은 주일은 옮기지 않습니다.
            upcoming = json.loads((data_dir / "preview.json").read_text(encoding="utf-8"))
            self.assertIs(sync_youtube.promote_preview(moved, upcoming), moved)

    def test_new_sunday_does_not_mix_last_week(self) -> None:
        video = {
            "date": "2027-01-03",
            "partNum": 2,
            "partLabel": "주일 2부 예배",
            "preacher": "김완식 담임목사",
            "title": "새해 말씀",
            "scripture": "시편 23편 1–6절",
            "youtubeUrl": "https://www.youtube.com/watch?v=newSunday01",
            "summary": "",
        }
        merged = sync_youtube.merge_sermons_data(sample_sermons(), [video], None)
        self.assertEqual(merged["currentSunday"]["date"], "2027-01-03")
        self.assertEqual([s["title"] for s in merged["currentSunday"]["services"]], ["새해 말씀"])
        self.assertEqual(
            [a["title"] for a in merged["archive"]], ["1부 말씀", "2부 말씀", "3부 말씀", "남은 자만 돌아오리라!"]
        )

        # 같은 주일의 1부 영상이 나중에 올라오면 2부와 함께 나옵니다.
        first = {**video, "partNum": 1, "title": "새해 1부", "youtubeUrl": "https://www.youtube.com/watch?v=newSunday02"}
        again = sync_youtube.merge_sermons_data(merged, [first], None)
        self.assertEqual([s["title"] for s in again["currentSunday"]["services"]], ["새해 1부", "새해 말씀"])
        self.assertEqual(len(again["archive"]), 4)

    def test_sunday_school_video_is_not_second_service(self) -> None:
        self.assertFalse(sync_youtube.is_sermon_video("2027년 1월 3일 주일학교 졸업 축하 영상"))
        self.assertIsNone(sync_youtube.detect_service_part("주일 풍경")[0])
        self.assertEqual(sync_youtube.detect_service_part("2027년 1월 3일 주일예배")[0], 2)

    def test_dawn_services_do_not_push_out_past_messages(self) -> None:
        dawn = [{"part": "새벽예배", "date": f"2027-01-{day:02d}"} for day in range(20, 0, -1)]
        sunday = [{"part": "지난 주 메시지 (주일 2부)", "date": "2026-12-27"}]
        kept = sync_youtube.trim_archive(dawn + sunday)
        self.assertEqual(kept, dawn[: sync_youtube.MAX_DAWN_ITEMS] + sunday)

    def test_weekday_errors(self) -> None:
        find = parse_bulletin.find_weekday_errors
        self.assertEqual(
            find("12월 31일(목) 밤 11시, 1월 1일(월) 오전 11시", "2026-12-27"),
            ["1월 1일은 금요일인데 주보에는 (월)로 적혀 있습니다."],
        )
        raw_text = parse_bulletin.extract_pdf_text(ROOT_DIR / "bulletins" / "2026-12-27.pdf")
        self.assertEqual(find(raw_text, "2026-12-27"), [])

    def test_past_bulletins_are_download_only(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)
            for day in ("2026-12-13", "2026-12-20"):
                (tmp / f"{day}.pdf").write_bytes(b"")
            (tmp / "2026-12-27.pdf").write_bytes((ROOT_DIR / "bulletins" / "2026-12-27.pdf").read_bytes())
            news_path = tmp / "news.json"
            before = json.loads((ROOT_DIR / "data" / "news.json").read_text(encoding="utf-8"))
            news_path.write_text(json.dumps(before, ensure_ascii=False), encoding="utf-8")

            # 지난 주보만 추가되면 현재 내용은 그대로이고 다운로드 목록만 최신순으로 늘어남
            command = [
                sys.executable, str(ROOT_DIR / "scripts" / "parse_bulletin.py"),
                "--bulletins-dir", str(tmp), "--output", str(news_path),
            ]
            subprocess.run(command, check=True, capture_output=True)
            after = json.loads(news_path.read_text(encoding="utf-8"))
            self.assertEqual([b["date"] for b in after["pastBulletins"]], ["2026-12-20", "2026-12-13"])
            self.assertEqual(after["announcements"], before["announcements"])

    def test_title_split_ignores_times_and_dates(self) -> None:
        split = parse_bulletin.split_title
        self.assertEqual(split("구역장 모임이 2:30에 있습니다."), ("구역장 모임이 2:30에 있습니다", ""))
        self.assertEqual(split("송구영신 12. 31(목) 밤에 모입니다. 참석 바랍니다."), ("송구영신 12. 31(목) 밤에 모입니다", "참석 바랍니다."))

    def run_parser(self, news_path: Path, text: str, date: str) -> subprocess.CompletedProcess:
        text_path = news_path.with_suffix(".txt")
        text_path.write_text(text, encoding="utf-8")
        return subprocess.run(
            [
                sys.executable,
                str(ROOT_DIR / "scripts" / "parse_bulletin.py"),
                "--text-file", str(text_path),
                "--date", date,
                "--output", str(news_path),
            ],
            capture_output=True,
            text=True,
        )

    def test_next_week_replaces_last_week(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            news_path = Path(tmpdir) / "news.json"
            original = (ROOT_DIR / "data" / "news.json").read_text(encoding="utf-8")

            # 정상 주보: 날짜·월 안내까지 새 주보 기준으로 바뀜
            news_path.write_text(original, encoding="utf-8")
            res = self.run_parser(news_path, SAMPLE_BULLETIN_TEXT + SAMPLE_ORDER_OF_WORSHIP, "2027-01-31")
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
            news = json.loads(news_path.read_text(encoding="utf-8"))
            self.assertEqual(news["nextWeekVolunteers"]["serviceDate"], "다음 주 (2027년 2월 7일) 및 2월 봉사자")
            self.assertEqual({a["date"] for a in news["announcements"]}, {"2027-01-31"})
            self.assertNotIn("needsReview", news["bulletin"])

            # 읽기 실패: 지난주 광고·봉사자는 남지 않고, 헌금 계좌는 유지되며, 확인이 필요하다고 알림
            news_path.write_text(original, encoding="utf-8")
            res = self.run_parser(news_path, "알아볼 수 없는 주보", "2027-01-03")
            self.assertEqual(res.returncode, parse_bulletin.EXIT_NEEDS_REVIEW)
            news = json.loads(news_path.read_text(encoding="utf-8"))
            self.assertEqual(len(news["announcements"]), 1)
            self.assertIn("주보에서 확인", news["announcements"][0]["title"])
            self.assertNotIn("유형철", json.dumps(news["nextWeekVolunteers"], ensure_ascii=False))
            self.assertEqual(news["offering"], json.loads(original)["offering"])
            self.assertTrue(news["bulletin"]["needsReview"])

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
            # 시각이 정해지지 않은 일정은 종일 일정으로 (종료일은 다음 날)
            self.assertIn("DTSTART;VALUE=DATE:20270118\nDTEND;VALUE=DATE:20270123", ics_text)
            self.assertIn("DTSTART;TZID=Asia/Seoul:20261231T230000", ics_text)

    def test_import_published_bulletin(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root, data = Path(tmp), Path(tmp) / "data"
            data.mkdir()
            put = lambda name, value: (data / name).write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")
            get = lambda name: json.loads((data / name).read_text(encoding="utf-8"))
            service = {"id": "sun-1", "part": "주일 1부 예배", "time": "", "preacher": "김완식 담임목사"}
            put("news.json", {"offering": {"accounts": ["원래 계좌"]}, "bulletin": {"date": "2020-01-05"}})
            put("preview.json", {"date": "2020-01-05", "services": [{**service, "title": "지난 말씀", "scripture": "요한복음 1장 1절"}]})
            put("events.json", {"pastoralSchedule": []})
            put("sermons.json", {"currentSunday": {"date": "2019-12-29", "services": []}, "archive": []})

            new = {**service, "title": "새 말씀", "scripture": "로마서 1장 1절"}
            url = "bulletins/2020-01-12.pdf"
            site = {
                "data/news.json": {"publishId": 5, "offering": {"accounts": ["바뀐 계좌"]}, "bulletin": {"date": "2020-01-12", "pdfUrl": url}},
                "data/preview.json": {"publishId": 5, "date": "2020-01-12", "services": [new]},
                "data/events.json": {"publishId": 4, "pastoralSchedule": []},
            }
            fetch = lambda path: b"%PDF-1.7" if path == url else json.dumps(site[path]).encode()

            with self.assertRaises(ValueError):  # 파일이 아직 다 바뀌지 않았으면 하나도 옮기지 않음
                import_published.import_published(root, fetch)
            self.assertNotIn("publishId", get("news.json"))

            site["data/events.json"]["publishId"] = 5
            self.assertEqual(import_published.import_published(root, fetch), "2020-01-12")
            self.assertEqual(get("news.json")["offering"], {"accounts": ["원래 계좌"]})
            self.assertEqual(get("sermons.json")["currentSunday"]["services"][0]["title"], "지난 말씀")
            self.assertTrue((root / url).read_bytes().startswith(b"%PDF-"))
            self.assertEqual(import_published.import_published(root, fetch), "")

            # 주일이 지나 '말씀 보기'로 옮겨진 뒤에 제목을 고쳐 다시 올린 경우
            put("sermons.json", {"currentSunday": {"date": "2020-01-12", "services": [{**new, "youtubeUrl": "영상"}]}, "archive": []})
            for name in ("news", "preview", "events"):
                site[f"data/{name}.json"]["publishId"] = 6
            site["data/preview.json"]["services"] = [{**new, "title": "고친 말씀", "previewVerses": ["1. 본문"]}]
            import_published.import_published(root, fetch)
            fixed = get("sermons.json")["currentSunday"]["services"][0]
            self.assertEqual((fixed["title"], fixed["youtubeUrl"], fixed["previewVerses"]), ("고친 말씀", "영상", ["1. 본문"]))


if __name__ == "__main__":
    unittest.main(verbosity=2)
