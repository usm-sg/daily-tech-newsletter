#!/usr/bin/env python3
"""Fetch public RSS headlines. Stores metadata and short feed descriptions only."""
import json, re, hashlib
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

FEEDS = [
    ("The Verge", "https://www.theverge.com/rss/index.xml"),
    ("TechCrunch", "https://techcrunch.com/feed/"),
    ("Ars Technica", "https://feeds.arstechnica.com/arstechnica/index"),
    ("BleepingComputer", "https://www.bleepingcomputer.com/feed/"),
    ("MIT Technology Review", "https://www.technologyreview.com/feed/"),
]
OUT = Path("data/news.json")
LIMIT = 80

def clean(text):
    text = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", text).strip()[:650]

def category(title, desc):
    t=(title+" "+desc).lower()
    if any(x in t for x in ["artificial intelligence"," ai ","chatgpt","openai","llm","machine learning"]): return "AI"
    if any(x in t for x in ["cyber","hack","malware","ransomware","security breach"]): return "Cybersecurity"
    if any(x in t for x in ["chip","semiconductor","nvidia","processor","foundry"]): return "Semiconductors"
    if any(x in t for x in ["iphone","android","smartphone","samsung","google pixel","laptop"]): return "Consumer Tech"
    if any(x in t for x in ["software","windows","linux","app","browser","operating system"]): return "Software"
    return "Other"

def parse_date(value):
    try: return parsedate_to_datetime(value).isoformat()
    except Exception: return ""

def fetch(name, url):
    req=Request(url,headers={"User-Agent":"DailyTechNewsletterRSS/1.0 (personal news reader)"})
    with urlopen(req,timeout=25) as response: raw=response.read()
    root=ET.fromstring(raw)
    items=[]
    # RSS 2.0
    for item in root.findall(".//item"):
        title=clean(item.findtext("title"))
        link=(item.findtext("link") or "").strip()
        desc=clean(item.findtext("description"))
        pub=parse_date(item.findtext("pubDate") or "")
        if title and link: items.append((title,link,desc,pub))
    # Atom
    ns={"a":"http://www.w3.org/2005/Atom"}
    if not items:
        for item in root.findall(".//a:entry",ns):
            title=clean(item.findtext("a:title",default="",namespaces=ns))
            link_el=item.find("a:link",ns)
            link=link_el.attrib.get("href","") if link_el is not None else ""
            desc=clean(item.findtext("a:summary",default="",namespaces=ns) or item.findtext("a:content",default="",namespaces=ns))
            pub=item.findtext("a:published",default="",namespaces=ns) or item.findtext("a:updated",default="",namespaces=ns)
            if title and link: items.append((title,link,desc,pub))
    return [{"title":t,"url":u,"description":d,"date":p,"source":name,"category":category(t,d),
             "id":hashlib.sha1(u.encode()).hexdigest()[:12]} for t,u,d,p in items]

all_items=[]
for name,url in FEEDS:
    try:
        found=fetch(name,url); all_items.extend(found)
        print(f"{name}: {len(found)} items")
    except Exception as exc:
        print(f"WARNING: {name} feed failed: {exc}")

# De-duplicate and retain newest entries first where dates parse.
unique={item["url"]:item for item in all_items}
items=list(unique.values())
def sort_key(item):
    try: return datetime.fromisoformat(item["date"].replace("Z","+00:00")).timestamp()
    except Exception: return 0
items.sort(key=sort_key,reverse=True)
OUT.parent.mkdir(parents=True,exist_ok=True)
payload={"updated_at":datetime.now(timezone.utc).isoformat(),"stories":items[:LIMIT],
         "note":"RSS metadata for editorial use. Write original summaries; check publisher terms before reuse."}
OUT.write_text(json.dumps(payload,ensure_ascii=False,indent=2),encoding="utf-8")
print(f"Saved {min(len(items),LIMIT)} stories to {OUT}")
