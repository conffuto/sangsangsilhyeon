import html
import io
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser

from pypdf import PdfReader


KDCA_BASE_URL = "https://dportal.kdca.go.kr"
NEWSLETTER_LIST_URL = (
    KDCA_BASE_URL + "/pot/bbs/BD_selectBbsList.do?q_bbsSn=1010"
)
API_URL = "http://127.0.0.1:8000/api/weekly-ili"
USER_AGENT = "SangsangsilhyeonWeeklyILI/1.0"
MAX_PDF_BYTES = 20 * 1024 * 1024
ISSUE_RE = re.compile(
    r"(?P<year>20\d{2})년\s*감염병\s*표본감시\s*주간소식지\s*"
    r"(?P<week>\d{1,2})주차"
)
ILI_RE = re.compile(
    r"인플루엔자\s*의사환자(?:\s*\(ILI\))?\s*분율은"
    r".{0,100}?1,000명당\s*(?P<ili>[\d,]+(?:\.\d+)?)\s*명",
    re.DOTALL,
)
WEEK_RE = re.compile(r"(\d{1,2})주")
VALUE_RE = re.compile(r"\d+(?:\.\d+)?")


class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []
        self._href = None
        self._text = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "a":
            self._href = dict(attrs).get("href")
            self._text = []

    def handle_data(self, data):
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self._href is not None:
            self.links.append((" ".join("".join(self._text).split()), self._href))
            self._href = None
            self._text = []


def fetch_url(url, max_bytes=MAX_PDF_BYTES):
    request = urllib.request.Request(
        url,
        headers={"User-Agent": USER_AGENT, "Accept": "*/*"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        body = response.read(max_bytes + 1)
    if len(body) > max_bytes:
        raise ValueError("Downloaded file exceeds the configured size limit")
    return body


def parse_latest_issue(listing_html):
    links = LinkParser()
    links.feed(listing_html)
    issues = []
    for title, href in links.links:
        match = ISSUE_RE.search(html.unescape(title))
        if not match or "q_bbsDocNo=" not in href:
            continue
        year, week = int(match.group("year")), int(match.group("week"))
        if not 1 <= week <= 53:
            continue
        issues.append(
            {
                "year": year,
                "week": week,
                "title": title,
                "url": urllib.parse.urljoin(KDCA_BASE_URL, href),
            }
        )
    if not issues:
        raise ValueError("No KDCA weekly surveillance newsletter was found")
    return max(issues, key=lambda issue: (issue["year"], issue["week"]))


def find_pdf_url(detail_html):
    links = LinkParser()
    links.feed(detail_html)
    for filename, href in links.links:
        if href and (
            ".pdf" in filename.lower()
            or "ND_fileDownload.do" in href
        ):
            url = urllib.parse.urljoin(KDCA_BASE_URL, href)
            if urllib.parse.urlparse(url).hostname != "dportal.kdca.go.kr":
                raise ValueError("Newsletter attachment is not hosted by KDCA")
            return url
    raise ValueError("The KDCA newsletter PDF attachment was not found")


def extract_pdf_text(pdf_bytes):
    reader = PdfReader(io.BytesIO(pdf_bytes), strict=False)
    if reader.is_encrypted:
        raise ValueError("The KDCA newsletter PDF is encrypted")
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def parse_ili(text):
    match = ILI_RE.search(text)
    if not match:
        raise ValueError("Could not extract the ILI rate from the KDCA PDF")
    value = float(match.group("ili").replace(",", ""))
    if not 0 <= value <= 1000:
        raise ValueError("Extracted ILI rate is outside the expected range")
    return value


def extract_ili(pdf_bytes):
    return parse_ili(extract_pdf_text(pdf_bytes))


def extract_ili_history(pdf_bytes, issue):
    text = extract_pdf_text(pdf_bytes)
    lines = text.splitlines()
    heading_index = next(
        (
            index
            for index, line in enumerate(lines)
            if "최근 10주간 인플루엔자 의사환자 분율" in line
        ),
        None,
    )
    if heading_index is None:
        raise ValueError("Could not find the 10-week ILI history table")

    weeks = None
    values = None
    for line in lines[heading_index + 1 : heading_index + 6]:
        if weeks is None and line.strip().startswith("구분"):
            weeks = [int(value) for value in WEEK_RE.findall(line)]
        elif weeks is not None and line.strip().startswith("전체"):
            values = [float(value) for value in VALUE_RE.findall(line)]
            break
    if not weeks or values is None or len(weeks) != len(values):
        raise ValueError("Could not read the weekly values from the ILI table")
    if any(not 1 <= week <= 53 for week in weeks):
        raise ValueError("The ILI table contains an invalid week")
    if any(not 0 <= value <= 1000 for value in values):
        raise ValueError("The ILI table contains a value outside the expected range")

    records = [
        {
            "year": issue["year"] if week <= issue["week"] else issue["year"] - 1,
            "week": week,
            "ili": value,
        }
        for week, value in zip(weeks, values)
    ]
    current = next(
        (
            record
            for record in records
            if (record["year"], record["week"])
            == (issue["year"], issue["week"])
        ),
        None,
    )
    if current is None or current["ili"] != parse_ili(text):
        raise ValueError("The ILI table does not match the report's current-week value")
    return records


def get_known_weeks():
    request = urllib.request.Request(
        API_URL, headers={"User-Agent": USER_AGENT}
    )
    with urllib.request.urlopen(request, timeout=10) as response:
        payload = json.loads(response.read().decode("utf-8"))
    return {
        (item["year"], item["week"])
        for item in payload.get("history", [])
    }


def send_to_api(issue, ili, record=None):
    payload = {
        "year": record["year"] if record else issue["year"],
        "week": record["week"] if record else issue["week"],
        "ili": ili,
        "report_title": issue["title"],
        "source_url": issue["url"],
    }
    request = urllib.request.Request(
        API_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "User-Agent": USER_AGENT,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", "replace")
        raise RuntimeError(
            "The weekly ILI API rejected the record: "
            + detail[:300]
        ) from error


def collect_latest():
    listing = fetch_url(NEWSLETTER_LIST_URL, max_bytes=2 * 1024 * 1024)
    issue = parse_latest_issue(listing.decode("utf-8", "replace"))
    detail = fetch_url(issue["url"], max_bytes=2 * 1024 * 1024)
    pdf_url = find_pdf_url(detail.decode("utf-8", "replace"))
    history = extract_ili_history(fetch_url(pdf_url), issue)
    known_weeks = get_known_weeks()
    saved = []
    for record in history:
        key = (record["year"], record["week"])
        if key in known_weeks:
            continue
        result = send_to_api(issue, record["ili"], record)
        if result.get("saved"):
            saved.append(record)
        known_weeks.add(key)
    return {
        "status": "saved" if saved else "duplicate",
        "issue": issue,
        "latest_ili": extract_ili_from_history(history, issue),
        "saved_weeks": len(saved),
    }


def extract_ili_from_history(history, issue):
    for record in history:
        if (record["year"], record["week"]) == (issue["year"], issue["week"]):
            return record["ili"]
    raise ValueError("The ILI history does not contain the latest report week")
