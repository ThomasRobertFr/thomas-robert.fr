#!/usr/bin/env python3
"""Check every internal link of a built docs site: the target page exists, and so does its #anchor.

Usage: tools/check_ha_docs_links.py <built site> <docs folder in it>
  e.g. tools/check_ha_docs_links.py _site ha
"""

import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlparse


class Collect(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.links, self.text = set(), [], []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.add(a["id"])
        if tag == "a" and a.get("href"):
            self.links.append(a["href"])
        if tag == "img" and a.get("src"):
            self.links.append(a["src"])


def page_file(root, path):
    f = root / path.lstrip("/")
    if f.is_dir() or path.endswith("/"):
        f = f / "index.html"
    return f


def main(root, prefix):
    root = Path(root)
    files = sorted((root / prefix).rglob("*.html"))
    parsed = {}
    for f in files:
        c = Collect()
        c.feed(f.read_text())
        parsed[f.resolve()] = c

    errors, checked = [], 0
    for f, c in parsed.items():
        url = "/" + str(f.relative_to(root.resolve())).replace("index.html", "")
        for href in c.links:
            u = urlparse(href)
            if u.scheme or href.startswith("//") or href.startswith("mailto:"):
                continue
            target = urlparse(urljoin(url, href))
            if not target.path.startswith("/" + prefix.strip("./")) and prefix != ".":
                continue  # the rest of the site
            checked += 1
            tf = page_file(root, unquote(target.path)).resolve()
            if not tf.exists():
                errors.append(f"{url}: {href} -> missing {tf.relative_to(root.resolve())}")
                continue
            if target.fragment and tf.suffix == ".html":
                tc = parsed.get(tf)
                if tc is None:
                    tc = Collect()
                    tc.feed(tf.read_text())
                if unquote(target.fragment) not in tc.ids:
                    errors.append(f"{url}: {href} -> no #{target.fragment}")

    print(f"{len(files)} pages, {checked} internal links checked, {len(errors)} broken")
    for e in errors:
        print("  " + e)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:3]))
