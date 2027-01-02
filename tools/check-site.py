"""Validate the static pages and build the ignored research downloads offline."""
import argparse
import hashlib
import html
import json
import os
import re
import subprocess
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree

from exports import downloads, RIGHTS
from publication import INDEX, PRODUCTIONS, DOWNLOADS, inventory

os.chdir(Path(__file__).resolve().parents[1])
BASE = "https://the-nut.sinaida.eu/"
ROOT = urlsplit(BASE)
PUBLIC = inventory()
AUTHOR = "Sinaida Krivchenko"
RIGHTS_SOURCES = {
    "https://www.apache.org/licenses/LICENSE-2.0",
    "https://creativecommons.org/licenses/by-nc-sa/4.0/",
    "https://creativecommons.org/publicdomain/zero/1.0/",
    "https://www.naturalearthdata.com/about/terms-of-use/",
    "https://archive.org/details/suiteforfullorch00tcha",
    "https://www.themorgan.org/music-manuscripts-and-printed-music/87036",
    "fonts/stahlbaum/FONTLOG.txt", "data/credits.json", INDEX, PRODUCTIONS,
}
TIERS = {"Primary": "Первоисточник", "Scholarly": "Исследование", "Institutional": "Организация",
         "Press": "Пресса", "Reference": "Справочник"}
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--write", action="store_true", help="also update tracked HTML and the country story indexes")
write = parser.parse_args().write
errors = []
# Read the same records used to render both lists. A checkout needs no prior build.
command = ["node", "tools/list-theatres.mjs", "--json"]
if not write:
    command.append("--check")
productions = json.loads(subprocess.check_output(command))


def url(name):
    return BASE if name == "index.html" else BASE + name


def clean(text):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", "", text)).split())


def country_index(suffix):
    """Include the city stories in the country search's single request."""
    name = f"data/countries{suffix}.json"
    countries = json.loads(Path(name).read_text())
    by_id = {country["id"]: country for country in countries}
    for country in countries:
        country.pop("stories", None)
    places = json.loads(Path(f"data/places{suffix}.json").read_text())
    for order, place in enumerate(places):
        story = {k: place[k] for k in ("head", "city", "text", "year", "lon", "lat")}
        story["order"] = order
        story["sources"] = [{k: source[k] for k in ("cite", "url", "kind", "lang")}
                            for source in place["sources"]]
        by_id[place["countryId"]].setdefault("stories", []).append(story)
    refresh(name, json.dumps(countries, ensure_ascii=False, separators=(",", ":")))
    return countries


# The home pages own the two site maps. All pages carry ordinary links even
# when scripts are disabled. The error page can appear at any directory depth.
FOOTER = re.compile(r'<footer class="foot">.*?</footer>', re.S)
HOMES = {"en": "index.html", "ru": "index.ru.html"}
footers = {lang: FOOTER.search(Path(name).read_text())[0] for lang, name in HOMES.items()}


def footer(name, lang):
    home = "/" if lang == "en" else HOMES[lang]
    markup = footers[lang].replace('href="#', f'href="{home}#')
    if name == "404.html":
        markup = re.sub(r'<a class="tongue".*?</a>', "", markup)
        return re.sub(r'href="(?=[\w.-]+\.html)', 'href="/', markup)
    other = name.replace(".ru.html", ".html") if lang == "ru" else name.replace(".html", ".ru.html")
    markup = re.sub(r'(<a class="tongue" [^>]*href=")[^"]+"', rf'\g<1>{other}"', markup)
    return markup.replace(f'href="{name}"', f'href="{name}" aria-current="page"')


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.name = path.name
        self.lang = "ru" if ".ru." in self.name else "en"
        self.ids, self.lands, self.refs, self.headings = set(), set(), set(), set()
        self.links, self.alternates, self.meta = [], {}, {}
        self.h1 = 0
        self.source = path.read_text()
        if self.name not in HOMES.values():
            updated, count = FOOTER.subn(lambda _: footer(self.name, self.lang), self.source)
            self.check(count == 1, "expected one site footer")
            if count == 1 and updated != self.source:
                refresh(self.name, updated)
                self.source = updated
        self.feed(self.source)
        self.close()

    def check(self, condition, message):
        if not condition:
            errors.append(f"{self.name}: {message}")

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            key = a["id"]
            self.check(key not in self.ids, f"duplicate id #{key}")
            self.ids.add(key)
            if tag in ("h3", "h4"):
                self.headings.add(key)
        if tag == "html":
            self.check(a.get("lang") == self.lang, "wrong language")
        if tag == "h1":
            self.h1 += 1
        if tag == "meta":
            self.meta[a.get("name", a.get("property"))] = a.get("content")
        if tag == "link" and a.get("rel") == "canonical":
            self.meta["canonical"] = a["href"]
        if tag == "link" and "hreflang" in a:
            self.alternates[a["hreflang"]] = a["href"]
        if "data-land" in a:
            self.lands.add("land-" + a["data-land"])
        for attr in ("aria-labelledby", "aria-describedby", "aria-controls", "for", "data-deep"):
            self.refs.update(a.get(attr, "").split())
        for attr in ("href", "src", "poster"):
            if attr in a:
                self.links.append(a[attr])
        if tag == "script":
            self.check("src" in a or a.get("type") == "application/ld+json", "inline script")
        self.check(tag != "style" and not any(k.startswith("on") for k in a), "inline style block or event handler")
        if a.get("target") == "_blank":
            self.check("noopener" in a.get("rel", "").split(), "missing noopener")

    def theatre_links(self):
        # The map uses two lists per country. The first is the venue directory.
        lists = re.findall(r'<ul class="stages">(.*?)</ul>', self.source, re.S)
        rows = Counter()
        for part in lists:
            for attrs, body in re.findall(r'<li([^>]*)>(.*?)</li>', part, re.S):
                links = tuple(map(html.unescape, re.findall(r'href="(https?://[^"]+)"', body)))
                rows[links, 'data-evidence="search"' in attrs, 'data-status="announced"' in attrs,
                     'data-status="announced"' in body] += 1
        return rows

    def validate(self):
        self.check(self.h1 == 1, f"found {self.h1} primary headings")
        # The volume panel and the current globe caption are created with their controls.
        dynamic = set()
        if self.name.startswith(("index.", "snowfall.")):
            dynamic.add("sound-panel")
        if self.name.startswith("index."):
            dynamic.add("t-place")
        for missing in self.refs - self.ids - dynamic:
            self.check(False, f"missing control or label #{missing}")
        for link in self.links:
            check_link(self.name, link)
        if self.name == "404.html":
            self.check(self.meta.get("robots") == "noindex", "must be noindex")
            return
        en = self.name.replace(".ru.html", ".html")
        self.check(self.meta.get("author") == AUTHOR, "missing or unexpected creator credit")
        if en == "rights.html":
            for link in RIGHTS_SOURCES - set(self.links):
                self.check(False, f"missing rights or source link {link}")
        self.check(self.alternates == {"en": url(en), "ru": url(en.replace(".html", ".ru.html")),
                                      "x-default": url(en)}, "incorrect language alternatives")
        self.check(self.meta.get("canonical") == self.meta.get("og:url") == url(self.name), "incorrect page URL")
        self.check(self.meta["description"] == self.meta["og:description"], "inconsistent description")
        title = clean(re.search(r"<title>(.*?)</title>", self.source)[1])
        self.check(title == clean(self.meta["og:title"]), "inconsistent title")
        data = {
            "@context": "https://schema.org",
            "@type": "CollectionPage" if en == "sources.html" else "WebPage",
            "url": url(self.name), "name": title, "description": self.meta["description"],
            "inLanguage": self.lang,
            "isPartOf": {"@type": "WebSite", "name": "The Nut", "url": BASE},
            "author": {"@type": "Person", "name": self.meta["author"], "url": "https://sinaida.eu/"},
            "usageInfo": url("rights.ru.html" if self.lang == "ru" else "rights.html"),
        }
        if en == "sources.html":
            data["relatedLink"] = [url(INDEX), url(PRODUCTIONS)]

        tag = '<script type="application/ld+json">'
        schema = tag + json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c") + "</script>\n"
        bare = re.sub(re.escape(tag) + r".*?</script>\n?", "", self.source, flags=re.S)
        refresh(self.name, bare.replace("</head>", schema + "</head>"))


def check_link(name, link):
    u = urlsplit(urljoin(url(name), link))
    if u.netloc != ROOT.netloc:
        return
    target = unquote(u.path[1:]) or "index.html"
    if target not in PUBLIC or (target not in DOWNLOADS and not Path(target).is_file()):
        errors.append(f"{name}: missing or unpublished {link}")
    elif u.fragment and target in pages and unquote(u.fragment) not in pages[target].ids:
        errors.append(f"{name}: missing target {link}")


def refresh(name, content):
    path = Path(name)
    if path.resolve() != Path.cwd() / path:
        raise ValueError(f"Unexpected output path {path}")
    if not path.exists() or path.read_text() != content:
        if write or name in DOWNLOADS:
            path.write_text(content)
        else:
            errors.append(f"{name}: stale generated content, run npm run generate")


def bibliography(page):
    # Limit the export to labelled references. Room lists and theatre leads use different evidence.
    records = {}
    pattern = r'<li id="([^"]+)"><p><b class="tier">(.*?)</b>(.*?)</p><p class="for">(.*?)</p></li>'
    for key, tier, entry, passages in re.findall(pattern, page.source, re.S):
        links = [html.unescape(s) for s in re.findall(r'href="(https?://[^"]+)"', entry)]
        uses = [url(html.unescape(s)) for s in re.findall(r'href="([^"]+)"', passages)]
        citation = clean(re.sub(r'<a [^>]*(?:target="_blank"|class="source-link")[^>]*>.*?</a>', "", entry))
        page.check(citation and links and uses and all("#" in s for s in uses), f"incomplete entry #{key}")
        records[key] = {"tier": tier, "entry": url(page.name) + "#" + key, "citation": citation,
                        "links": links, "passages": uses}
    page.check(len(records) == page.source.count('<a class="source-link"') > 0, "unparsed bibliography entries")
    return records


pages = {p.name: Page(p) for p in sorted(Path(".").glob("*.html"))}
for page in pages.values():
    page.validate()
for css in Path("css").glob("*.css"):
    for path in re.findall(r'''(?:url\(|@import\s+(?!url\())["']?([^)"'\s]+)''', css.read_text()):
        if not path.startswith(("data:", "#")):
            check_link(str(css), path)
for js in Path("js").glob("*.js"):
    code = js.read_text()
    for path in re.findall(r'''(?:from\s+|import\s*\(?\s*)['"](\.[^'"]+)['"]''', code):
        check_link(str(js), path)
    # Worker modules are resolved relative to their caller after versioning too.
    for path in re.findall(r'''new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)''', code):
        if path.endswith('/'):
            continue
        check_link(str(js), path)

# The newspaper font reserves its family name. Verify the intact upstream file
# recorded in README, including the glyphs that a web subset might discard.

sitemap = [node.text for node in ElementTree.parse("sitemap.xml").iterfind(".//{*}loc")]
if sorted(sitemap) != sorted(url(name) for name in pages if name != "404.html"):
    errors.append("sitemap.xml: expected every canonical URL exactly once")
for link in re.findall(r"\((https://the-nut\.sinaida\.eu/[^)]*)\)", Path("llms.txt").read_text()):
    check_link("llms.txt", link)
theatres = json.loads(Path("data/theatres.json").read_text())
venue_links = Counter()
for t in theatres:
    versions = t.get("also", [])
    links = tuple(v[key] for v in [t, *versions] for key in ("url", "proof") if v.get(key))
    announced = t.get("year_means") in ("announced", "excerpts announced")
    future = any(v["when"] == "Coming" or v.get("year_means") in ("announced", "excerpts announced")
                 for v in versions)
    venue_links[links, t["seen"] == "search", announced, future] += 1
for suffix in ("", ".ru"):
    story, catalogue = pages[f"index{suffix}.html"], pages[f"sources{suffix}.html"]
    catalogue.check(catalogue.theatre_links() == venue_links, "venue links or evidence labels differ from data")
    catalogue.check(story.lands == {x for x in catalogue.ids if x.startswith("land-")}, "country map mismatch")
    # These notes are also printed in the reading edition. Allow link markup,
    # nonbreaking spaces and a contributor credit following a country note.
    reader, evening = pages[f"text{suffix}.html"], pages[f"evening{suffix}.html"]
    paragraphs = {clean(p): p for p in re.findall(r"<p>(.*?)</p>", reader.source, re.S)}
    for country in country_index(suffix):
        if country.get("fact"):
            fact = clean(country["fact"])
            matches = fact in paragraphs or (country.get("thanks") and any(p.startswith(fact + " ") for p in paragraphs))
            reader.check(matches, f"country note differs for {country['id']}")
    notes = re.findall(r'<li id="(ref-[^"]+)"><p class="cite">.*?</p><p>(.*?)</p></li>', evening.source, re.S)
    evening.check({key for key, _ in notes} == {key for key in evening.ids if key.startswith("ref-")},
                  "unparsed programme notes")
    for key, note in notes:
        reader.check(f'href="{evening.name}#{key}"' in paragraphs.get(clean(note), ""),
                     f"programme note or citation differs for #{key}")
pages["text.html"].check(pages["text.html"].headings == pages["text.ru.html"].headings, "translated passage IDs differ")
en, ru = (bibliography(pages[f"sources{suffix}.html"]) for suffix in ("", ".ru"))
for suffix, entries in (("", en), (".ru", ru)):
    catalogue = pages[f"sources{suffix}.html"]
    readers = (pages[f"text{suffix}.html"],)
    citations = {link for page in readers for link in page.links}
    for key in entries:
        catalogue.check(f"{catalogue.name}#{key}" in citations, f"uncited reference #{key}")
    # Topics can share a heading. Accept any target within the citing
    # chapter or guide section, checking each language independently.
    for page in readers:
        for section in re.findall(r'<section\b.*?</section>', page.source, re.S):
            ids = re.findall(r' id="([^"]+)"', section)
            targets = {url(page.name) + "#" + anchor for anchor in ids}
            cited = set(re.findall(fr'href="{re.escape(catalogue.name)}#([^"]+)"', section))
            for key in cited & entries.keys():
                catalogue.check(not targets.isdisjoint(entries[key]["passages"]),
                                f"#{key} needs a return link to {page.name}#{ids[0] if ids else '(missing id)'}")
if en.keys() != ru.keys():
    errors.append("sources: translated entry IDs differ")
else:
    def chapters(name):
        return re.findall(r'<section class="chapter" id="([^"]+)"', pages[name].source)
    chapter_ids = dict(zip(chapters("text.html"), chapters("text.ru.html"), strict=True))
    for locale, mapping in (("text.html", chapter_ids), ("text.ru.html", dict(zip(chapter_ids.values(), chapter_ids)))):
        page = pages[locale]
        page.check(dict(re.findall(r'<section class="chapter" id="([^"]+)" data-translation="([^"]+)"', page.source)) == mapping,
                   "incorrect translated chapter link")
    equivalents = {**chapter_ids, **{"t-" + en_id: "t-" + ru_id for en_id, ru_id in chapter_ids.items()}}

    def translated(link):
        path, fragment = link.split("#", 1)
        return path.replace(".html", ".ru.html") + "#" + equivalents.get(fragment, fragment)

    for key, entry in en.items():
        if [translated(link) for link in entry["passages"]] != ru[key]["passages"]:
            errors.append(f"sources: mismatched translated passages #{key}")
        if TIERS.get(entry["tier"]) != ru[key]["tier"]:
            errors.append(f"sources: mismatched evidence type #{key}")
    metadata = {"author": AUTHOR, "rights": RIGHTS,
                "catalogues": [url("sources.html"), url("sources.ru.html")],
                "usageInfo": [url("rights.html"), url("rights.ru.html")]}
    references = [{"id": key, "en": entry, "ru": ru[key]} for key, entry in en.items()]
    ids = {p["id"] for p in productions}
    if len(ids) != len(productions) or not ids:
        errors.append("Production IDs must be unique")
    for i, lang in enumerate(("en", "ru")):
        catalogue = pages[("sources.html", "sources.ru.html")[i]]
        catalogue.check(ids == {key for key in catalogue.ids if key.startswith("venue-")}, "missing production IDs")
        for record in productions:
            catalogue.check(record[lang]["entry"] == url(catalogue.name) + "#" + record["id"], "wrong production link")
    if not errors:
        files = dict(downloads(references, productions, metadata["usageInfo"]))
        for name, data in ((INDEX, {"references": references}), (PRODUCTIONS, {"productions": productions})):
            files[name] = json.dumps({**metadata, **data}, ensure_ascii=False, separators=(",", ":")) + "\n"
        if files.keys() != DOWNLOADS:
            raise ValueError("Research downloads differ from the publication inventory")
        for name, content in files.items():
            refresh(name, content)
if errors:
    sys.exit("\n".join(sorted(set(errors))))
print(f"Verified {len(sitemap)} pages, {len(en)} bilingual references, {len(story.lands)} country links, "
      f"{len(theatres)} venues and {len(productions)} productions.")
