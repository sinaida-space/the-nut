"""One inventory for the offline checker and the deployable static files."""
import hashlib
import json
from pathlib import Path
from xml.etree import ElementTree
from urllib.parse import urlsplit

INDEX = "data/references.json"
PRODUCTIONS = "data/productions.json"
DOWNLOADS = {INDEX, PRODUCTIONS, *[f"data/{name}{s}.{ext}" for s in ("", ".ru")
                      for name, ext in (("references", "csv"), ("references", "bib"),
                                        ("references", "ris"), ("productions", "csv"))]}
ROOT_FILES = {"404.html", "LICENSE", "_headers", "humans.txt", "llms.txt", "robots.txt", "sitemap.xml",
              "site.webmanifest", "data/credits.json", *DOWNLOADS}
MAP_FILES = ("countries.json", "countries.ru.json", "land.bin", "places.json", "places.ru.json",
             "stagings.bin", "stagings.json", "world.json")


def assets():
    """Group binary assets by credit. Only publish material recorded in the inventory."""
    yield "identity", [Path("favicon.ico"), Path("assets/og.jpg"), *Path("assets/icons").glob("*.*")]
    for folder in sorted(Path("fonts").iterdir()):
        if folder.is_dir():
            yield "fonts/" + folder.name, [p for p in folder.iterdir() if p.suffix in {".ttf", ".woff2", ".txt"}]
    for folder in sorted(Path("media").iterdir()):
        if folder.is_dir():
            yield "media/" + folder.name, [p for p in folder.rglob("*") if p.is_file() and p.suffix != ".md"]


def fingerprint(files):
    digest = hashlib.sha256()
    for path in sorted(files):
        if path.is_symlink() or ".." in path.parts or path.resolve() != Path.cwd() / path:
            raise ValueError(f"{path} must be a regular file in this checkout")
        digest.update(path.as_posix().encode() + b"\0" + hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()


def inventory():
    names = ROOT_FILES | {"data/" + name for name in MAP_FILES}
    for node in ElementTree.parse("sitemap.xml").iterfind(".//{*}loc"):
        path = urlsplit(node.text).path.lstrip("/") or "index.html"
        if "/" in path or not path.endswith(".html") or path.startswith("."):
            raise ValueError(f"Unexpected sitemap page {path}")
        names.add(path)
    for folder in ("css", "js"):
        names.update(p.as_posix() for p in Path(folder).glob(f"*.{folder}") if not p.name.startswith("."))
    credits = json.loads(Path("data/credits.json").read_text())
    groups = dict(assets())
    if groups.keys() != credits.keys():
        raise ValueError(f"Unmatched asset credits: {sorted(groups.keys() ^ credits.keys())}")
    rights = [Path(name).read_text() for name in ("rights.html", "rights.ru.html")]
    for name, files in groups.items():
        entry = credits[name]
        if not files or not entry.get("credit") or not entry.get("terms"):
            raise ValueError(f"Missing files, credit or terms for {name}")
        if entry.get("sha256") != fingerprint(files):
            raise ValueError(f"Assets changed in {name}. Review attribution and update data/credits.json.")
        if name.startswith("fonts/"):
            licence = Path(entry["terms"])
            if licence not in files or "SIL OPEN FONT LICENSE" not in licence.read_text().upper():
                raise ValueError(f"Missing font licence for {name}")
        for doc in rights:
            if f'id="{entry["section"]}"' not in doc or any(link not in doc for link in entry.get("sources", [])):
                raise ValueError(f"Missing bilingual credits for {name}")
        names.update(p.as_posix() for p in files)
    return names


if __name__ == "__main__":
    for key, files in assets():
        print(key, fingerprint(files))
