import json
import logging
import math
import os
import sqlite3
import threading
import time
from contextlib import closing
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

import weekly_ili


ROOT = Path(__file__).resolve().parent
DATABASE = Path(os.environ.get("ILI_DATABASE", ROOT / "data" / "weekly_ili.sqlite3"))
HOST = "127.0.0.1"
PORT = int(os.environ.get("PORT", "8000"))
CHECK_INTERVAL_SECONDS = 24 * 60 * 60
MAX_REQUEST_BYTES = 16 * 1024
LOGGER = logging.getLogger("weekly-ili")
CHECK_STATE = {"last_checked": None, "last_error": None}
CHECK_STATE_LOCK = threading.Lock()


class DuplicateIssue(Exception):
    def __init__(self, existing):
        self.existing = existing


class IssueConflict(Exception):
    pass


def connect_database(path=DATABASE):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS weekly_ili (
            year INTEGER NOT NULL,
            week INTEGER NOT NULL,
            ili REAL NOT NULL,
            report_title TEXT NOT NULL,
            source_url TEXT NOT NULL,
            collected_at TEXT NOT NULL,
            PRIMARY KEY (year, week)
        )
        """
    )
    return connection


def row_to_dict(row):
    return dict(row) if row else None


def get_history(path=DATABASE):
    with closing(connect_database(path)) as connection:
        rows = connection.execute(
            """
            SELECT year, week, ili, report_title, source_url, collected_at
            FROM weekly_ili
            ORDER BY year DESC, week DESC
            """
        ).fetchall()
    return [row_to_dict(row) for row in rows]


def save_weekly_ili(record, path=DATABASE):
    year = record["year"]
    week = record["week"]
    with closing(connect_database(path)) as connection:
        connection.execute("BEGIN IMMEDIATE")
        existing = connection.execute(
            "SELECT * FROM weekly_ili WHERE year = ? AND week = ?",
            (year, week),
        ).fetchone()
        if existing:
            current = row_to_dict(existing)
            if current["ili"] != record["ili"]:
                raise IssueConflict(
                    "The stored value for this week differs from the submitted value"
                )
            raise DuplicateIssue(current)
        connection.execute(
            """
            INSERT INTO weekly_ili
                (year, week, ili, report_title, source_url, collected_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                year,
                week,
                record["ili"],
                record["report_title"],
                record["source_url"],
                datetime.now(timezone.utc).isoformat(timespec="seconds"),
            ),
        )
        connection.commit()
    return True


def validate_record(payload):
    if not isinstance(payload, dict):
        raise ValueError("JSON object required")
    year, week, ili = payload.get("year"), payload.get("week"), payload.get("ili")
    if type(year) is not int or not 2000 <= year <= 2100:
        raise ValueError("year must be an integer between 2000 and 2100")
    if type(week) is not int or not 1 <= week <= 53:
        raise ValueError("week must be an integer between 1 and 53")
    if isinstance(ili, bool) or not isinstance(ili, (int, float)):
        raise ValueError("ili must be a number")
    if not math.isfinite(ili) or not 0 <= ili <= 1000:
        raise ValueError("ili must be a finite number between 0 and 1000")
    title = payload.get("report_title")
    source_url = payload.get("source_url")
    if not isinstance(title, str) or "감염병 표본감시 주간소식지" not in title:
        raise ValueError("report_title must identify the KDCA weekly newsletter")
    parsed_url = urlparse(source_url or "")
    if (
        parsed_url.scheme != "https"
        or parsed_url.hostname != "dportal.kdca.go.kr"
        or not parsed_url.path.endswith("/pot/bbs/BD_selectBbs.do")
    ):
        raise ValueError("source_url must link to the KDCA newsletter page")
    return {
        "year": year,
        "week": week,
        "ili": float(ili),
        "report_title": title[:300],
        "source_url": source_url,
    }


def check_for_new_issue():
    checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    try:
        result = weekly_ili.collect_latest()
        with CHECK_STATE_LOCK:
            CHECK_STATE.update(last_checked=checked_at, last_error=None)
        LOGGER.info("KDCA check completed: %s", result["status"])
    except Exception as error:
        with CHECK_STATE_LOCK:
            CHECK_STATE.update(last_checked=checked_at, last_error=str(error))
        LOGGER.exception("KDCA weekly newsletter check failed")


def run_scheduler():
    while True:
        check_for_new_issue()
        time.sleep(CHECK_INTERVAL_SECONDS)


class RequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path in ("/api/weekly-ili", "/api/weekly-ili/"):
            history = get_history()
            with CHECK_STATE_LOCK:
                status = dict(CHECK_STATE)
            self.send_json(
                200,
                {
                    "latest": history[0] if history else None,
                    "history": history,
                    "status": status,
                },
            )
            return
        if self.path == "/api/health":
            self.send_json(200, {"ok": True})
            return
        super().do_GET()

    def do_POST(self):
        if self.path != "/api/weekly-ili":
            self.send_json(404, {"error": "Not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= MAX_REQUEST_BYTES:
                raise ValueError("Invalid request body size")
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            record = validate_record(payload)
        except (ValueError, UnicodeDecodeError, json.JSONDecodeError) as error:
            self.send_json(400, {"error": str(error)})
            return
        try:
            save_weekly_ili(record)
        except DuplicateIssue as error:
            self.send_json(
                200,
                {"saved": False, "duplicate": True, "existing": error.existing},
            )
            return
        except IssueConflict as error:
            self.send_json(409, {"error": str(error)})
            return
        self.send_json(201, {"saved": True, "record": record})


def main():
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    weekly_ili.API_URL = (
        f"http://{HOST}:{PORT}/api/weekly-ili"
    )
    server = ThreadingHTTPServer((HOST, PORT), RequestHandler)
    threading.Thread(target=run_scheduler, daemon=True).start()
    LOGGER.info("Local dashboard/API listening at http://%s:%s", HOST, PORT)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        LOGGER.info("Stopping local server")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
