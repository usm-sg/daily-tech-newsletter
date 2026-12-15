
#!/usr/bin/env python3

"""
Daily Tech Newsletter RSS Collector
English + Myanmar newsletter
No AI API required.
"""

import json
import re
import html
import hashlib

from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET


# --------------------------------------------------
# RSS SOURCES
# --------------------------------------------------

FEEDS = [
    ("The Verge", "https://www.theverge.com/rss/index.xml"),
    ("TechCrunch", "https://techcrunch.com/feed/"),
    ("Ars Technica", "https://feeds.arstechnica.com/arstechnica/index"),
    ("BleepingComputer", "https://www.bleepingcomputer.com/feed/"),
    ("MIT Technology Review", "https://www.technologyreview.com/feed/"),
]

OUTPUT_FILE = Path("data/news.json")

MAX_STORIES = 100


# --------------------------------------------------
# TEXT CLEANING
# --------------------------------------------------

def clean_text(value, limit=1200):

    if not value:
        return ""

    # Decode HTML entities
    value = html.unescape(value)

    # Remove HTML tags
    value = re.sub(
        r"<[^>]+>",
        " ",
        value
    )

    # Remove scripts and styles if present
    value = re.sub(
        r"\s+",
        " ",
        value
    )

    value = html.unescape(value)

    return value.strip()[:limit]


# --------------------------------------------------
# CATEGORY DETECTION
# --------------------------------------------------

def detect_category(title, description):

    text = (title + " " + description).lower()

    if any(x in text for x in [
        "artificial intelligence",
        "chatgpt",
        "openai",
        "machine learning",
        "llm",
        "generative ai"
    ]):
        return "AI"

    if any(x in text for x in [
        "cybersecurity",
        "cyber attack",
        "hacking",
        "malware",
        "ransomware",
        "data breach"
    ]):
        return "Cybersecurity"

    if any(x in text for x in [
        "semiconductor",
        "chip",
        "nvidia",
        "processor",
        "foundry"
    ]):
        return "Semiconductors"

    if any(x in text for x in [
        "smartphone",
        "iphone",
        "android",
        "samsung",
        "pixel",
        "laptop"
    ]):
        return "Consumer Tech"

    if any(x in text for x in [
        "software",
        "windows",
        "linux",
        "browser",
        "application",
        "operating system"
    ]):
        return "Software"

    return "Other"


# --------------------------------------------------
# DATE CONVERSION
# --------------------------------------------------

def format_date(value):

    if not value:
        return ""

    try:

        dt = parsedate_to_datetime(value)

        return dt.isoformat()

    except Exception:

        try:

            return datetime.fromisoformat(
                value.replace("Z", "+00:00")
            ).isoformat()

        except Exception:

            return ""


# --------------------------------------------------
# RSS FETCHER
# --------------------------------------------------

def fetch_feed(source_name, feed_url):

    print("Fetching:", source_name)

    request = Request(
        feed_url,
        headers={
            "User-Agent": "DailyTechNewsletter/1.0"
        }
    )

    with urlopen(request, timeout=30) as response:

        content = response.read()

    root = ET.fromstring(content)

    results = []

    # RSS FORMAT
    for item in root.findall(".//item"):

        title = clean_text(
            item.findtext("title"),
            300
        )

        link = (
            item.findtext("link") or ""
        ).strip()

        description = clean_text(
            item.findtext("description"),
            1200
        )

        date = format_date(
            item.findtext("pubDate") or ""
        )

        if title and link:

            results.append(
                make_story(
                    source_name,
                    title,
                    link,
                    description,
                    date
                )
            )

    # ATOM FORMAT
    namespace = {
        "a": "http://www.w3.org/2005/Atom"
    }

    if not results:

        for item in root.findall(".//a:entry", namespace):

            title = clean_text(
                item.findtext(
                    "a:title",
                    default="",
                    namespaces=namespace
                ),
                300
            )

            link_element = item.find(
                "a:link",
                namespace
            )

            link = (
                link_element.attrib.get("href", "")
                if link_element is not None
                else ""
            )

            description = clean_text(
                item.findtext(
                    "a:summary",
                    default="",
                    namespaces=namespace
                )
                or item.findtext(
                    "a:content",
                    default="",
                    namespaces=namespace
                ),
                1200
            )

            date = (
                item.findtext(
                    "a:published",
                    default="",
                    namespaces=namespace
                )
                or item.findtext(
                    "a:updated",
                    default="",
                    namespaces=namespace
                )
            )

            date = format_date(date)

            if title and link:

                results.append(
                    make_story(
                        source_name,
                        title,
                        link,
                        description,
                        date
                    )
                )

    print("Collected:", len(results))

    return results


# --------------------------------------------------
# STORY CREATION
# --------------------------------------------------

def make_story(
    source,
    title,
    url,
    description,
    date
):

    story_id = hashlib.sha1(
        url.encode("utf-8")
    ).hexdigest()[:12]

    return {

        "id": story_id,

        "title": title,

        "url": url,

        "description": description,

        "date": date,

        "source": source,

        "category": detect_category(
            title,
            description
        )

    }


# --------------------------------------------------
# MAIN PROCESS
# --------------------------------------------------

def main():

    all_stories = []

    for source, feed_url in FEEDS:

        try:

            stories = fetch_feed(
                source,
                feed_url
            )

            all_stories.extend(stories)

        except Exception as error:

            print(
                "WARNING:",
                source,
                "failed:",
                str(error)
            )

    # Remove duplicate URLs
    unique_stories = {}

    for story in all_stories:

        unique_stories[story["url"]] = story

    stories = list(
        unique_stories.values()
    )

    # Sort newest first
    def date_sort(story):

        try:

            dt = datetime.fromisoformat(
                story["date"].replace("Z", "+00:00")
            )

            return dt.timestamp()

        except Exception:

            return 0

    stories.sort(
        key=date_sort,
        reverse=True
    )

    stories = stories[:MAX_STORIES]

    # Save JSON
    OUTPUT_FILE.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    output = {

        "updated_at": datetime.now(
            timezone.utc
        ).isoformat(),

        "stories": stories,

        "total_stories": len(stories),

        "note": (
            "RSS metadata for editorial use. "
            "Write original summaries and verify facts."
        )

    }

    OUTPUT_FILE.write_text(
        json.dumps(
            output,
            ensure_ascii=False,
            indent=2
        ),
        encoding="utf-8"
    )

    print("--------------------------------")
    print("Newsletter RSS collection done")
    print("Total stories:", len(stories))
    print("Output:", OUTPUT_FILE)
    print("--------------------------------")


if __name__ == "__main__":

    main()
    
