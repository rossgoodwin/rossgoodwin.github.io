#!/usr/bin/env python3
"""Build sitemap.xml and the visitor-facing /sitemap/ page.

Run from the repo root after adding or changing anything:

    python3 make_sitemap.py

Two sources feed both outputs:
  1. Every file git tracks in this repo, minus the "exclude" patterns in
     sitemap_sources.json. "labels" there gives files a title, section
     and year; unlabeled files go in under their filename.
  2. The "pages" list in sitemap_sources.json: pages that other repos
     serve at rossgoodwin.com/<repo>/. Edit it by hand.

A third list, "repos", names public repos, mostly ones that serve no page
here. They show on /sitemap/ only, in their own section linking to GitHub,
and stay out of sitemap.xml, which lists rossgoodwin.com addresses alone.
A repo with a "coauthor" (name and url) gets a linked credit after its desc.

Dates come from git history, so run this in a full clone, not a shallow one.
"""

import html
import json
import os
import subprocess
from datetime import datetime, timezone
from fnmatch import fnmatch
from urllib.parse import quote
from xml.sax.saxutils import escape

BASE = "https://rossgoodwin.com/"
GITHUB = "https://github.com/rossgoodwin/"
SOURCES = "sitemap_sources.json"

SECTIONS = [
    ("projects", "Projects"),
    ("hypertext", "The Hypertext, blog archive"),
    ("writing", "Writing"),
    ("press", "Press"),
    ("cv", "CV"),
    ("text", "Text and data"),
    ("images", "Images"),
    ("audio", "Audio"),
]

BY_EXTENSION = {
    "pdf": "writing",
    "jpg": "images", "jpeg": "images", "png": "images", "gif": "images", "svg": "images",
    "mp3": "audio", "wav": "audio", "m4a": "audio",
}


def git(*args):
    return subprocess.run(
        ["git", *args], check=True, capture_output=True, text=True
    ).stdout.strip()


def last_commit(path):
    return git("log", "-1", "--format=%cI", "--", path) or now()


def first_year(path):
    dates = git("log", "--diff-filter=A", "--format=%cs", "--", path).split()
    return int(dates[-1][:4]) if dates else datetime.now().year


def now():
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def url_path(path):
    if path == "index.html":
        return ""
    if path.endswith("/index.html"):
        path = path[: -len("index.html")]
    return path


def size_label(nbytes):
    for unit in ("bytes", "KB", "MB", "GB"):
        if nbytes < 1024 or unit == "GB":
            return f"{nbytes:.0f} {unit}" if unit == "bytes" else f"{nbytes:.1f} {unit}"
        nbytes /= 1024


def collect():
    src = json.load(open(SOURCES))
    labels = src.get("labels", {})
    entries = []

    for f in git("ls-files").splitlines():
        if any(fnmatch(f, pat) for pat in src.get("exclude", [])):
            continue
        label = labels.get(f, {})
        ext = f.rsplit(".", 1)[-1].lower() if "." in f else ""
        is_page = f.endswith(".html") or f.endswith(".htm")
        entries.append({
            "path": url_path(f),
            "title": label.get("title", "Home" if f == "index.html" else f),
            "section": label.get("section", BY_EXTENSION.get(ext, "text")),
            "year": label.get("year", first_year(f)),
            "lastmod": last_commit(f),
            "desc": label.get("desc", ""),
            "xml_desc": label.get("xml_desc", False),
            "file": None if is_page else f"{ext.upper() or 'file'}, {size_label(os.path.getsize(f))}",
        })

    for p in src.get("pages", []):
        entries.append({**p, "file": None})

    stamp = max(e["lastmod"] for e in entries)
    entries.append({
        "path": "sitemap/", "title": "Sitemap", "section": None,
        "year": None, "lastmod": stamp, "file": None,
        "desc": "This page: every page and file on rossgoodwin.com, with a line on each.",
    })
    return entries


def write_xml(entries):
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        # Google Search Console rejects any tag outside the sitemap schema
        # (custom namespaces included), so the plain-words labels live on
        # /sitemap/ instead of in this file.
        f"  <!-- Every URL here is labeled in plain words at {BASE}sitemap/ -->",
    ]
    for e in sorted(entries, key=lambda e: (e["path"] != "", e["path"].lower())):
        lines += [
            "  <url>",
            f"    <loc>{escape(BASE + quote(e['path']))}</loc>",
            f"    <lastmod>{e['lastmod']}</lastmod>",
        ]
        # Comments pass Search Console where custom tags don't, so labels
        # marked "xml_desc" carry their desc here as one.
        if e.get("xml_desc") and e.get("desc"):
            note = e["desc"].replace("--", "- -")
            lines.append(f"    <!-- {note} -->")
        lines.append("  </url>")
    lines.append("</urlset>")
    with open("sitemap.xml", "w") as out:
        out.write("\n".join(lines) + "\n")


def item(e):
    href = "/" + quote(e["path"])
    meta = []
    if e.get("date"):
        meta.append(e["date"])
    elif e.get("year"):
        meta.append(str(e["year"]))
    if e.get("file"):
        meta.append(e["file"])
    meta_html = f' <span class="meta">{html.escape(" · ".join(meta))}</span>' if meta else ""
    desc_html = f'<div class="desc">{html.escape(e["desc"])}</div>' if e.get("desc") else ""
    return f'<li><a href="{href}">{html.escape(e["title"])}</a>{meta_html}{desc_html}</li>'


def repo_block():
    repos = json.load(open(SOURCES)).get("repos", [])
    if not repos:
        return ""
    items = []
    for r in sorted(repos, key=lambda r: (-r["year"], r["title"].lower())):
        href = html.escape(GITHUB + quote(r["name"]))
        text = html.escape(r.get("desc", ""))
        if r.get("coauthor"):
            co = r["coauthor"]
            text += (
                f' Co-written with <a href="{html.escape(co["url"])}">'
                f'{html.escape(co["name"])}</a>.'
            )
        desc = f'<div class="desc">{text.strip()}</div>' if text else ""
        items.append(
            f'<li><a href="{href}">{html.escape(r["title"])}</a>'
            f' <span class="meta">{r["year"]}</span>{desc}</li>'
        )
    return (
        f'<section class="card">\n<h2>On GitHub <span class="count">{len(repos)}</span></h2>\n'
        f'<p class="note">Public code, mostly without a page on this site.</p>\n'
        f"<ul>\n" + "\n".join(items) + "\n</ul>\n</section>"
    )


def write_page(entries):
    home = next(e for e in entries if e["path"] == "")
    blocks = []
    for key, name in SECTIONS:
        group = [e for e in entries if e["section"] == key and e is not home]
        if not group:
            continue
        if key == "hypertext":
            # Home page first, posts by date, categories last.
            group.sort(key=lambda e: (
                0 if e["path"].count("/") == 1 else 2 if "/category/" in e["path"] else 1,
                e.get("date", ""),
            ))
        else:
            group.sort(key=lambda e: (-(e.get("year") or 0), e["title"].lower()))
        items = "\n".join(item(e) for e in group)
        blocks.append(
            f'<section class="card">\n<h2>{name} <span class="count">{len(group)}</span></h2>\n'
            f"<ul>\n{items}\n</ul>\n</section>"
        )
    extra = repo_block()
    if extra:
        blocks.append(extra)
    total = len(entries)
    body = "\n\n".join(blocks)
    page = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="Every page and file on rossgoodwin.com.">
<link rel="shortcut icon" type="image/x-icon" href="/favicon.ico">
<link href="https://fonts.googleapis.com/css?family=Cousine:400,700,400italic,700italic" rel="stylesheet">
<title>Sitemap | Ross Goodwin</title>
<style>
body {{
  margin: 0;
  padding: 32px 20px 64px;
  font-family: 'Cousine', Courier, monospace;
  font-size: 15px;
  line-height: 1.5;
  background: #F2F1EF;
  color: #222;
}}
main {{ max-width: 760px; margin: 0 auto; }}
a {{ color: #C0392B; text-decoration: none; }}
a:hover, a:focus {{ color: #E74C3C; }}
a:active {{ background: #E74C3C; color: #FFF; }}
header {{ margin-bottom: 28px; }}
header .home {{ font-size: 13px; }}
h1 {{ font-size: 26px; margin: 8px 0 6px; }}
h1 .rg-glyphs {{ color: #C0392B; }}
h1 .rg-glyphs svg {{ margin: 10px 0 10px -7px; }}
header p {{ margin: 0; color: #555; }}
.card {{
  background: #FFF;
  border: 1px solid #D2D7D3;
  border-bottom-width: 3px;
  border-radius: 3px;
  padding: 18px 22px 10px;
  margin-bottom: 22px;
}}
h2 {{ font-size: 17px; margin: 0 0 10px; color: #96281B; }}
.count {{ font-weight: 400; color: #999; font-size: 13px; }}
ul {{ list-style: none; margin: 0; padding: 0; }}
li {{ padding: 6px 0; border-top: 1px solid #EEE; }}
li:first-child {{ border-top: 0; }}
.meta {{ color: #888; font-size: 12px; white-space: nowrap; margin-left: 6px; }}
.desc {{ color: #555; font-size: 13px; margin-top: 2px; }}
.note {{ color: #777; font-size: 13px; margin: -4px 0 8px; }}
li {{ padding: 9px 0; }}
footer {{ font-size: 13px; color: #777; margin-top: 8px; }}
</style>
</head>
<body>
<main>
<header>
<a class="home" href="/">rossgoodwin.com</a>
<h1><span class="rg-glyphs" data-unit="10">Sitemap</span></h1>
<p>Every page and file on this site, {total} in all, with a line on what each one holds.</p>
</header>

{body}

<footer>The same list in machine-readable form lives at <a href="/sitemap.xml">sitemap.xml</a>. Robots of any kind are welcome.</footer>
</main>
<script src="/js/rg.js?v=3"></script>
</body>
</html>
"""
    os.makedirs("sitemap", exist_ok=True)
    with open("sitemap/index.html", "w") as out:
        out.write(page)


def main():
    if git("rev-parse", "--is-shallow-repository") == "true":
        raise SystemExit(
            "Shallow clone: dates would be wrong. "
            "Run: git fetch --filter=blob:none --unshallow"
        )
    entries = collect()
    write_xml(entries)
    write_page(entries)
    print(f"sitemap.xml and sitemap/index.html: {len(entries)} URLs")


if __name__ == "__main__":
    main()
