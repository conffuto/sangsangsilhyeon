import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from server import DuplicateIssue, IssueConflict, save_weekly_ili
from server import validate_record
from weekly_ili import extract_ili, extract_ili_history, parse_latest_issue


class NewsletterParsingTests(unittest.TestCase):
    def test_selects_latest_surveillance_newsletter(self):
        listing = """
        <a href="/pot/bbs/BD_selectBbs.do?q_bbsDocNo=old">
          2026년 감염병 표본감시 주간소식지 46주차
        </a>
        <a href="/pot/bbs/BD_selectBbs.do?q_bbsDocNo=other">
          2026년 47주차 감염병 매개체 감시 주간소식지
        </a>
        <a href="/pot/bbs/BD_selectBbs.do?q_bbsDocNo=new">
          2026년 감염병 표본감시 주간소식지 47주차
        </a>
        """
        issue = parse_latest_issue(listing)
        self.assertEqual((issue["year"], issue["week"]), (2026, 47))
        self.assertIn("q_bbsDocNo=new", issue["url"])

    def test_extracts_ili_value_from_newsletter_text(self):
        pdf_text = (
            "인플루엔자 의사환자(ILI) 분율은 외래환자 1,000명당 "
            "41.1명으로 최근 5주 연속 증가"
        )

        class FakePage:
            def extract_text(self):
                return pdf_text

        class FakeReader:
            pages = [FakePage()]
            is_encrypted = False

        with patch("weekly_ili.PdfReader", return_value=FakeReader()):
            self.assertEqual(extract_ili(b"pdf bytes"), 41.1)

    def test_fails_when_ili_is_missing(self):
        class FakePage:
            def extract_text(self):
                return "This report does not include an ILI value."

        class FakeReader:
            pages = [FakePage()]
            is_encrypted = False

        with patch("weekly_ili.PdfReader", return_value=FakeReader()):
            with self.assertRaises(ValueError):
                extract_ili(b"pdf bytes")

    def test_extracts_weekly_history_for_recent_trend(self):
        pdf_text = """
        인플루엔자 의사환자(ILI) 분율은 외래환자 1,000명당 41.1명으로
        <의원급 의료기관 최근 10주간 인플루엔자 의사환자 분율>
        구분 38주 39주 40주 41주 42주 43주 44주 45주 46주 47주
        전체 32.3 33.0 23.6 21.6 17.7 19.2 22.8 28.9 37.0 41.1
        7-12세 77.7 61.0 42.0 44.7 47.8 49.0 60.9 73.5 98.9 100.5
        """

        class FakePage:
            def extract_text(self):
                return pdf_text

        class FakeReader:
            pages = [FakePage()]
            is_encrypted = False

        issue = {"year": 2026, "week": 47}
        with patch("weekly_ili.PdfReader", return_value=FakeReader()):
            history = extract_ili_history(b"pdf bytes", issue)
        self.assertEqual(len(history), 10)
        self.assertEqual(history[0], {"year": 2026, "week": 38, "ili": 32.3})
        self.assertEqual(history[-1], {"year": 2026, "week": 47, "ili": 41.1})

    def test_assigns_previous_year_to_weeks_before_new_season(self):
        pdf_text = """
        인플루엔자 의사환자(ILI) 분율은 외래환자 1,000명당 19.0명으로
        <의원급 의료기관 최근 10주간 인플루엔자 의사환자 분율>
        구분 48주 49주 50주 51주 52주 1주 2주 3주
        전체 12.0 13.0 14.0 15.0 16.0 17.0 18.0 19.0
        """

        class FakePage:
            def extract_text(self):
                return pdf_text

        class FakeReader:
            pages = [FakePage()]
            is_encrypted = False

        issue = {"year": 2027, "week": 3}
        with patch("weekly_ili.PdfReader", return_value=FakeReader()):
            history = extract_ili_history(b"pdf bytes", issue)
        self.assertEqual(
            [(record["year"], record["week"]) for record in history],
            [
                (2026, 48),
                (2026, 49),
                (2026, 50),
                (2026, 51),
                (2026, 52),
                (2027, 1),
                (2027, 2),
                (2027, 3),
            ],
        )


class WeeklyIliStorageTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.database = Path(self.temp_dir.name) / "weekly.sqlite3"
        self.record = {
            "year": 2026,
            "week": 47,
            "ili": 41.1,
            "report_title": "2026년 감염병 표본감시 주간소식지 47주차",
            "source_url": (
                "https://dportal.kdca.go.kr/pot/bbs/"
                "BD_selectBbs.do?q_bbsDocNo=123"
            ),
        }

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_duplicate_week_is_not_inserted_twice(self):
        save_weekly_ili(self.record, self.database)
        with self.assertRaises(DuplicateIssue):
            save_weekly_ili(self.record, self.database)

    def test_conflicting_value_for_same_week_is_rejected(self):
        save_weekly_ili(self.record, self.database)
        conflicting = dict(self.record, ili=40.0)
        with self.assertRaises(IssueConflict):
            save_weekly_ili(conflicting, self.database)

    def test_rejects_non_kdca_source(self):
        with self.assertRaises(ValueError):
            validate_record(dict(self.record, source_url="https://example.com/report"))


if __name__ == "__main__":
    unittest.main()
