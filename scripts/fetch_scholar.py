#!/usr/bin/env python3
"""Sync the homepage publication list from Google Scholar.

Writes data/publications.json and data/publications.js (the page loads the .js
file so it also works when index.html is opened straight from disk).

Sources, tried in order:
  1. The public Google Scholar profile page (no key needed).
  2. SerpAPI, if the SERPAPI_KEY environment variable is set. Use this when
     Scholar blocks GitHub's runners (it sometimes returns a CAPTCHA page).

If every source fails, the existing data files are left untouched and the
script exits 0, so a blocked run never wipes the page.

Usage:  python scripts/fetch_scholar.py [--dry-run]
"""
import datetime as dt
import json
import os
import random
import re
import sys
import time
from pathlib import Path

import requests
from bs4 import BeautifulSoup

SCHOLAR_ID = os.environ.get("SCHOLAR_ID", "cgB5v7AAAAAJ")
ROOT = Path(__file__).resolve().parent.parent
JSON_PATH = ROOT / "data" / "publications.json"
JS_PATH = ROOT / "data" / "publications.js"
BASE = "https://scholar.google.com"
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/126.0 Safari/537.36"
    ),
    "Accept-Language": "en-US,en;q=0.9",
}
MAX_DETAIL_FETCHES = 10  # per run, to stay polite


class FetchError(Exception):
    pass


def norm_title(t):
    return re.sub(r"[^a-z0-9]", "", (t or "").lower())


def to_int(s):
    digits = re.sub(r"[^0-9]", "", s or "")
    return int(digits) if digits else 0


def get(url, params=None):
    r = requests.get(url, params=params, headers=HEADERS, timeout=30)
    if r.status_code != 200:
        raise FetchError(f"HTTP {r.status_code} for {r.url}")
    if "gs_captcha" in r.text or "unusual traffic" in r.text:
        raise FetchError("Google Scholar returned a CAPTCHA page")
    return r.text


# ---------------------------------------------------------------- source 1
def parse_profile(html):
    soup = BeautifulSoup(html, "html.parser")
    rows = soup.select("tr.gsc_a_tr")
    name_el = soup.select_one("#gsc_prf_in")
    if not name_el:
        raise FetchError("profile page did not contain a profile")
    stats = [to_int(td.get_text()) for td in soup.select("#gsc_rsb_st td.gsc_rsb_std")]
    pubs = []
    for row in rows:
        a = row.select_one("a.gsc_a_at")
        if not a:
            continue
        grays = row.select("div.gs_gray")
        authors = grays[0].get_text(strip=True) if grays else ""
        venue = ""
        if len(grays) > 1:
            for span in grays[1].select("span"):
                span.decompose()
            venue = grays[1].get_text(strip=True).rstrip(", ")
        cite_el = row.select_one("td.gsc_a_c a")
        year_el = row.select_one("td.gsc_a_y span")
        href = a.get("href") or a.get("data-href") or ""
        pubs.append({
            "title": a.get_text(strip=True),
            "authors": authors,
            "venue": venue,
            "year": to_int(year_el.get_text()) if year_el else None,
            "citations": to_int(cite_el.get_text()) if cite_el else 0,
            "url": (BASE + href) if href.startswith("/") else (href or None),
        })
    return {
        "name": name_el.get_text(strip=True),
        "stats": {
            "citations": stats[0] if len(stats) > 0 else None,
            "citations_recent": stats[1] if len(stats) > 1 else None,
            "h_index": stats[2] if len(stats) > 2 else None,
            "i10_index": stats[4] if len(stats) > 4 else None,
        },
        "publications": pubs,
    }


def parse_detail_authors(html):
    soup = BeautifulSoup(html, "html.parser")
    for field in soup.select("div.gs_scl"):
        label = field.select_one(".gsc_oci_field")
        value = field.select_one(".gsc_oci_value")
        if label and value and label.get_text(strip=True).lower() == "authors":
            return value.get_text(strip=True)
    return None


def fetch_direct():
    html = get(f"{BASE}/citations", {
        "user": SCHOLAR_ID, "hl": "en", "cstart": 0, "pagesize": 100, "sortby": "pubdate",
    })
    data = parse_profile(html)
    data["source"] = "google-scholar"
    return data


def fill_full_authors(data, budget=MAX_DETAIL_FETCHES):
    """Scholar's list view abbreviates names (J Cai) and truncates long lists.
    Fetch the paper's detail page for full names, a few per run."""
    for p in data["publications"]:
        if budget <= 0:
            break
        if not p.get("url") or not looks_abbreviated(p["authors"]):
            continue
        try:
            time.sleep(random.uniform(2, 5))
            full = parse_detail_authors(get(p["url"]))
            if full:
                p["authors"] = full
        except Exception as e:  # keep the abbreviated list
            print(f"  could not fetch authors for '{p['title'][:50]}': {e}")
        budget -= 1


# ---------------------------------------------------------------- source 2
def fetch_serpapi(key):
    r = requests.get("https://serpapi.com/search.json", params={
        "engine": "google_scholar_author", "author_id": SCHOLAR_ID,
        "hl": "en", "num": 100, "sort": "pubdate", "api_key": key,
    }, timeout=60)
    if r.status_code != 200:
        raise FetchError(f"SerpAPI HTTP {r.status_code}")
    j = r.json()
    if "error" in j:
        raise FetchError(f"SerpAPI: {j['error']}")
    table = {}
    for item in (j.get("cited_by") or {}).get("table", []):
        table.update(item)
    pubs = [{
        "title": a.get("title", ""),
        "authors": a.get("authors", ""),
        "venue": a.get("publication", ""),
        "year": to_int(a.get("year")) or None,
        "citations": (a.get("cited_by") or {}).get("value") or 0,
        "url": a.get("link"),
    } for a in j.get("articles", [])]
    return {
        "name": (j.get("author") or {}).get("name"),
        "stats": {
            "citations": (table.get("citations") or {}).get("all"),
            "citations_recent": next((v for k, v in (table.get("citations") or {}).items() if k != "all"), None),
            "h_index": (table.get("h_index") or {}).get("all"),
            "i10_index": (table.get("i10_index") or {}).get("all"),
        },
        "publications": pubs,
        "source": "serpapi",
    }


# ---------------------------------------------------------------- merging
def looks_abbreviated(authors):
    if not authors:
        return True
    if authors.rstrip().endswith("..."):
        return True
    names = [n.strip() for n in authors.split(",") if n.strip()]
    return all(len(n.split()[0]) <= 2 for n in names if n.split())


def same_people(short, full):
    """True if `short` (e.g. 'J Cai, X Wang, ...') is an abbreviation of `full`."""
    s = [n.strip() for n in short.replace("...", "").split(",") if n.strip()]
    f = [n.strip() for n in full.split(",") if n.strip()]
    if not s or len(s) > len(f):
        return False
    return all(a.split()[-1].lower() == b.split()[-1].lower() for a, b in zip(s, f))


def merge_with_previous(new, old):
    """Keep full author lists we already have, so names are fetched only once."""
    prev = {norm_title(p["title"]): p for p in (old or {}).get("publications", [])}
    for p in new["publications"]:
        o = prev.get(norm_title(p["title"]))
        if not o:
            continue
        if looks_abbreviated(p["authors"]) and not looks_abbreviated(o.get("authors", "")) \
                and same_people(p["authors"], o["authors"]):
            p["authors"] = o["authors"]
        if not p.get("url") and o.get("url"):
            p["url"] = o["url"]
    return new


def load_previous():
    try:
        return json.loads(JSON_PATH.read_text(encoding="utf-8"))
    except Exception:
        return None


def comparable(d):
    return {k: v for k, v in (d or {}).items() if k not in ("updated", "source")}


def write(data):
    JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, ensure_ascii=False, indent=2)
    JSON_PATH.write_text(text + "\n", encoding="utf-8")
    JS_PATH.write_text(
        "// Generated by scripts/fetch_scholar.py. Do not edit by hand:\n"
        "// put links and corrections in data/overrides.js instead.\n"
        f"window.SCHOLAR_DATA = {text};\n",
        encoding="utf-8",
    )


def main():
    dry = "--dry-run" in sys.argv
    old = load_previous()
    data, errors = None, []

    try:
        data = fetch_direct()
        data = merge_with_previous(data, old)
        fill_full_authors(data)
    except Exception as e:
        errors.append(f"Google Scholar: {e}")
        data = None

    key = os.environ.get("SERPAPI_KEY")
    if data is None and key:
        try:
            data = merge_with_previous(fetch_serpapi(key), old)
        except Exception as e:
            errors.append(f"SerpAPI: {e}")
            data = None

    if data is None or not data["publications"]:
        print("No fresh data, keeping the current publication list.")
        for e in errors:
            print("  " + e)
        if not key:
            print("  Tip: add a SERPAPI_KEY repository secret as a fallback.")
        return 0

    old_n = len((old or {}).get("publications", []))
    if old_n and len(data["publications"]) < old_n // 2:
        print(f"Got {len(data['publications'])} papers but had {old_n}; looks partial, not saving.")
        return 0

    data["publications"].sort(key=lambda p: (-(p.get("year") or 0), -(p.get("citations") or 0)))
    data["scholar_id"] = SCHOLAR_ID
    data["updated"] = dt.date.today().isoformat()

    if comparable(data) == comparable(old):
        print("Publications unchanged.")
        return 0
    print(f"Fetched {len(data['publications'])} papers via {data['source']}.")
    if dry:
        print(json.dumps(data, ensure_ascii=False, indent=2))
    else:
        write(data)
    return 0


if __name__ == "__main__":
    sys.exit(main())
