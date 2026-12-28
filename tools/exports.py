"""Static downloads. Export catalogue entries without guessing bibliographic fields."""
import csv
import io
import re

CREDIT = "The Nut · Sinaida Krivchenko"
RIGHTS = "Original writing and translations © 2026 Sinaida Krivchenko. All rights reserved. Linked sources retain their own terms."


def cell(value):
    # Quoting alone does not stop spreadsheets from interpreting a formula.
    s = str(value)
    return "'" + s if s.lstrip().startswith(("=", "+", "-", "@")) or s.startswith(("\t", "\r", "\n")) else s


def table(rows):
    buf = io.StringIO(newline="")
    writer = csv.writer(buf, lineterminator="\n")
    for row in rows:
        writer.writerow([cell(value) for value in row])
    return buf.getvalue()


def tex(s):
    replacements = {"\\": r"\textbackslash{}", "~": r"\textasciitilde{}", "^": r"\textasciicircum{}"}
    return "".join(replacements.get(c, "\\" + c if c in "#%&_{}$" else c) for c in s)


def reference_files(bibliography, lang, terms):
    rows = [["id", "tier", "citation", "entry", "sources", "passages", "catalogue", "rights", "usageInfo"]]
    bib, ris = [], []
    for record in bibliography:
        key, r = record["id"], record[lang]
        if not re.fullmatch(r"[a-zA-Z0-9._-]+", key):
            raise ValueError(f"Invalid citation key {key}")
        sources, passages = " | ".join(r["links"]), " | ".join(r["passages"])
        rows.append([key, r["tier"], r["citation"], r["entry"], sources, passages, CREDIT, RIGHTS, terms])
        # These are citations of this project's annotated records. The cited
        # works can have several contributors, editions, translations or dates.
        title = ("The Nut · Источники · " if lang == "ru" else "The Nut · Sources · ") + r["citation"]
        note = f'{r["tier"]} | {sources} | {passages} | {RIGHTS} {terms}'
        fields = {"author": "Krivchenko, Sinaida", "title": title, "url": r["entry"], "note": note}
        bib.append("@misc{nut-" + lang + "-" + key + ",\n" +
                   ",\n".join("  " + field + " = {" + (value if field == "url" else tex(value)) + "}" for field, value in fields.items()) + "\n}\n")
        ris.append("\n".join(["TY  - ELEC", f"ID  - nut-{lang}-{key}", "AU  - Krivchenko, Sinaida",
                              "TI  - " + title, "UR  - " + r["entry"], "N1  - " + note, "ER  -\n"]))
    return {"csv": table(rows), "bib": "\n".join(bib), "ris": "\n".join(ris)}


def production_file(productions, lang, terms):
    rows = [["id", "venue", "country", "kind", "name", "city", "by", "year", "year_means",
             "when", "announced", "seen", "description", "entry", "source", "proof", "history",
             "catalogue", "rights", "usageInfo"]]
    for p in productions:
        tr = p[lang]
        history = " | ".join(" ".join(filter(None, (item.get("date"), item["event"], item[lang],
                                                        item.get("supersedes")))) for item in p["history"])
        rows.append([p["id"], p["venue"], p["country"], p["kind"], tr["name"], tr["city"], p["by"],
                     p["year"], p["year_means"], p["when"], str(p["announced"]).lower(), p["seen"],
                     tr["description"], tr["entry"], p["url"], p["proof"], history, CREDIT, RIGHTS, terms])
    return table(rows)


def downloads(bibliography, productions, usage_info):
    for lang, suffix, terms in zip(("en", "ru"), ("", ".ru"), usage_info, strict=True):
        for ext, text in reference_files(bibliography, lang, terms).items():
            yield f"data/references{suffix}.{ext}", text
        yield f"data/productions{suffix}.csv", production_file(productions, lang, terms)
