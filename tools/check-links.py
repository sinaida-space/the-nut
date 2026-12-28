"""Check published citations. A failed HEAD on an HTML article gets a headers-only GET check."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
import os
from pathlib import Path
from time import sleep
from urllib.error import HTTPError, URLError
from http.client import HTTPException
from urllib.parse import urldefrag, urljoin, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request


class Citations(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = {}

    def handle_starttag(self, name, attrs):
        if name != "a":
            return
        target = urldefrag(dict(attrs).get("href") or "").url
        url = urlsplit(target)
        if url.scheme in ("https", "http") and url.hostname != "the-nut.sinaida.eu":
            self.links.setdefault(target, set()).add(self.page)


class HeadRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        url = urljoin(req.full_url, newurl)
        if urlsplit(url).scheme not in ("http", "https"):
            return None
        return Request(url, method="HEAD", headers=req.headers)


def probe(client, url, method="HEAD"):
    headers = {"Accept": "text/html" if method == "GET" else "*/*", "User-Agent": "TheNut-Citations/1.0 (+https://the-nut.sinaida.eu/rights.html)"}
    try:
        # A few news sites return 404 on HEAD for articles that readers can open.
        # Only retry article paths. Never download the response body.
        with client.open(Request(url, method=method, headers=headers), timeout=12) as response:
            return response.status
    except HTTPError as error:
        error.close()
        if (method == "HEAD" and error.code in (404, 405, 410)
                and Path(urlsplit(url).path).suffix.lower() in ("", ".html", ".htm")):
            return probe(client, url, "GET")
        return error.code
    except (URLError, OSError, HTTPException, ValueError, UnicodeError) as error:
        return str(error)


def check(urls):
    client = build_opener(HeadRedirect())
    results = []
    for i, url in enumerate(urls):
        if i:
            sleep(1)
        status = probe(client, url)
        if not isinstance(status, int) or not 200 <= status < 300:
            results.append((url, status))
        if status == 429:
            results.extend((link, "deferred after rate limit") for link in urls[i + 1:])
            break
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--list", action="store_true", help="Print URLs without network access")
    parser.add_argument("--match", help="Only check published links containing this text")
    parser.add_argument("--limit", type=int, help="Limit total URLs for a quick sample")
    args = parser.parse_args()
    os.chdir(Path(__file__).resolve().parents[1])
    citations = Citations()
    for path in sorted(Path(".").glob("*.html")):
        citations.page = path.name
        citations.feed(path.read_text())
    urls = [url for url in sorted(citations.links) if not args.match or args.match in url][:args.limit]
    if not urls:
        parser.error("No published links matched")
    if args.list:
        print(*urls, sep="\n")
        return
    by_host = {}
    for url in urls:
        by_host.setdefault(urlsplit(url).hostname, []).append(url)
    missing = 0
    review = 0
    with ThreadPoolExecutor(max_workers=6) as pool:
        for group in pool.map(check, by_host.values()):
            for url, status in group:
                gone = status in (404, 410)
                missing += gone
                review += not gone
                print("Check" if gone else "Review", status, url, ", ".join(sorted(citations.links[url])), flush=True)
    print(f"{len(urls)} links, {missing} possible missing, {review} inconclusive. Confirm all findings by reading the sources.")
    if missing or (urls and review == len(urls)):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
