#!/usr/bin/env python3
"""Copy a Home Assistant integration's docs from its public repo into this site.

The public repo's markdown is the only source: this script writes a rewritten copy
into ha/<slug>/ (never edit it by hand) and the sidebar into _data/ha_docs/<slug>.yml.
See README.md, "Home Assistant integration docs".

Usage: tools/sync_ha_docs.py climate_cruise_pid [...]
"""

import re
import shutil
import sys
from dataclasses import dataclass
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
REPOS = SITE.parent / "home-assistant"  # the public repos' clones, beside this one

# Each integration: its public repo (clone folder, GitHub slug), the index page and the
# other pages in sidebar order, as paths in the repo with their sidebar titles.
INTEGRATIONS = {
    "climate_cruise_pid": {
        "repo": "homeassistant_climate_cruise_pid",
        "github": "ThomasRobertFr/homeassistant_climate_cruise_pid",
        "demo": "pid",  # its tab on /ha/demo/ (ha/demo/index.html)
        "index": "README.md",
        "pages": [
            ("custom_components/climate_cruise_pid/docs/tuning.md", "Tuning guide"),
            ("custom_components/climate_cruise_pid/docs/configuration.md", "Configuration"),
            ("custom_components/climate_cruise_pid/docs/features.md", "Features"),
            ("custom_components/climate_cruise_pid/docs/behaviour.md", "How it behaves"),
            ("custom_components/climate_cruise_pid/docs/design.md", "Design notes"),
        ],
    },
    "ambiance": {
        "repo": "homeassistant_ambiance",
        "github": "ThomasRobertFr/homeassistant_ambiance",
        "demo": "ambiance",
        "index": "README.md",
        "pages": [
            ("custom_components/ambiance/docs/getting-started.md", "Getting started"),
            ("custom_components/ambiance/docs/room-file.md", "Room file"),
            ("custom_components/ambiance/docs/features.md", "Features"),
            ("custom_components/ambiance/docs/behaviour.md", "How it behaves"),
            ("custom_components/ambiance/docs/design.md", "Design notes"),
        ],
    },
    "vigie": {
        "repo": "homeassistant_vigie",
        "github": "ThomasRobertFr/homeassistant_vigie",
        "demo": "vigie",
        "index": "README.md",
        "pages": [
            ("custom_components/vigie_alarm/docs/configuration.md", "Configuration"),
            ("custom_components/vigie_alarm/docs/modes.md", "Modes, visits and test alarms"),
            ("custom_components/vigie_alarm/docs/setup.md", "External services"),
            ("custom_components/vigie_alarm/docs/frigate.md", "Vigie with Frigate"),
            ("custom_components/vigie_alarm/docs/panel.md", "The panel and the cards"),
            ("custom_components/vigie_alarm/docs/automations.md", "Automations"),
            ("custom_components/vigie_alarm/docs/whatsapp.md", "WhatsApp"),
            ("custom_components/vigie_alarm/docs/how-it-works.md", "How it works"),
            ("custom_components/vigie_alarm/docs/upgrading.md", "Upgrading"),
            ("custom_components/vigie_alarm/docs/migrating-from-alarmo.md", "Migrating from Alarmo"),
            ("custom_components/vigie_alarm/docs/development.md", "Development"),
        ],
    },
}

ASSETS = {".svg", ".png", ".jpg", ".jpeg", ".gif", ".webp"}
HTML_TAGS = {
    "a", "b", "br", "code", "details", "div", "em", "i", "img", "kbd", "li", "ol", "p", "pre",
    "span", "strong", "sub", "summary", "sup", "table", "tbody", "td", "th", "thead", "tr", "ul",
}
LINK_RE = re.compile(r"(!?\[[^\]]*\])\(([^)\s]+)\)")
FAKE_TAG_RE = re.compile(r"<(/?)([A-Za-z_][\w-]*)>")
DEMO_BUTTON_RE = re.compile(r"^\[!\[[^\]]*\]\([^)]*live-demo\.svg\)\]\(https://www\.thomas-robert\.fr/ha/demo/[^)]*\)\n+", re.M)
IMG_RE = re.compile(r'(<img\b[^>]*?\bsrc=")([^"]+)(")')  # an HTML image (one given a width): its src


@dataclass
class Page:
    src: Path  # path in the repo
    slug: str  # "" for the index
    title: str  # the page's H1
    nav_title: str


def map_lines(text, line_fn, prose_fn):
    """Outside fenced code blocks: apply line_fn to each line, then prose_fn to its non-code parts."""
    out, in_fence = [], False
    for line in text.split("\n"):
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
        elif not in_fence:
            line = line_fn(line)  # whole line: a link's label may hold a code span
            line = "".join(p if p.startswith("`") else prose_fn(p) for p in re.split(r"(`+[^`]*`+)", line))
        out.append(line)
    return "\n".join(out)


def escape_fake_tags(prose):
    """`<zone>` in prose is a placeholder, not HTML: show it as text."""
    return FAKE_TAG_RE.sub(lambda m: m.group(0) if m.group(2).lower() in HTML_TAGS else f"&lt;{m.group(1)}{m.group(2)}&gt;", prose)


def first_heading(text):
    return re.search(r"^# (.+)$", text, re.M).group(1).strip()


class Sync:
    def __init__(self, name):
        conf = INTEGRATIONS[name]
        self.repo = REPOS / conf["repo"]
        self.github = conf["github"]
        self.demo = conf["demo"]
        self.slug = name.replace("_", "-")
        self.base_url = f"/ha/{self.slug}/"
        self.out = SITE / "ha" / self.slug
        index = Path(conf["index"])
        self.pages = [Page(index, "", first_heading(self.read(index)), "Overview")]
        for path, nav_title in conf["pages"]:
            path = Path(path)
            self.pages.append(Page(path, path.stem, first_heading(self.read(path)), nav_title))
        self.by_src = {p.src: p for p in self.pages}
        self.assets = {}  # path in the repo -> path under ha/<slug>/

    def read(self, path):
        return (self.repo / path).read_text()

    def page_url(self, page, anchor=""):
        return f"{self.base_url}{page.slug + '/' if page.slug else ''}{anchor}"

    def rewrite_link(self, page, m):
        label, href = m.group(1), m.group(2)
        blob = f"https://github.com/{self.github}/blob/main/"
        if href.startswith(blob):  # an absolute link into the repo itself
            path, _, anchor = href[len(blob):].partition("#")
            dest = Path(path)
        elif re.match(r"^[a-z]+:|^#|^/", href):
            return m.group(0)
        else:
            path, _, anchor = href.partition("#")
            dest = (self.repo / page.src.parent / path).resolve().relative_to(self.repo.resolve())
        anchor = f"#{anchor}" if anchor else ""
        if dest in self.by_src:
            return f"{label}({self.page_url(self.by_src[dest], anchor)})"
        if dest.suffix.lower() in ASSETS and (self.repo / dest).is_file():
            self.assets[dest] = dest.name
            return f"{label}({self.base_url}assets/{dest.name})"
        return f"{label}({blob}{dest}{anchor})"  # anything else: the file on GitHub

    def rewrite_img(self, page, m):
        """An `<img src="…">`'s src, rewritten as a markdown image's link would be."""
        link = self.rewrite_link(page, LINK_RE.match(f"![]({m.group(2)})"))
        return m.group(1) + link[len("![]("):-1] + m.group(3)

    def convert(self, page):
        text = DEMO_BUTTON_RE.sub("", self.read(page.src))  # the README's demo button: the layout has its own
        text = map_lines(text, lambda line: IMG_RE.sub(lambda m: self.rewrite_img(page, m),
                                                       LINK_RE.sub(lambda m: self.rewrite_link(page, m), line)),
                         escape_fake_tags)
        text = re.sub(r"^# .+\n+", "", text, count=1, flags=re.M)  # the layout shows the title
        return text.replace("<details>", '<details markdown="1">')  # kramdown reads markdown inside only when asked

    def run(self):
        if self.out.exists():
            shutil.rmtree(self.out)
        (self.out / "assets").mkdir(parents=True)
        converted = {}
        for page in self.pages:
            text = converted[page.src] = self.convert(page)
            front = {
                "title": page.title,
                "nav-title": page.nav_title,
                "permalink": self.page_url(page),
                "integration": self.slug,
                "source": f"https://github.com/{self.github}/blob/main/{page.src}",
            }
            header = "\n".join(f"{k}: {yaml_str(v)}" for k, v in front.items())
            (self.out / f"{page.slug or 'index'}.md").write_text(f"---\n{header}\n---\n\n{text}")
        for src, name in self.assets.items():
            shutil.copy(self.repo / src, self.out / "assets" / name)

        # for the hub page: the tagline is the first sentence of the index's first paragraph of
        # prose, the summary its next paragraph (markdown), the hero its first image copied from the repo
        prose = [p for p in self.read(self.pages[0].src).split("\n\n") if p[:1].isalpha() or p.startswith("**")]
        tagline = re.sub(r"\*\*(.+?)\*\*", r"\1", " ".join(prose[0].split())).split(". ")[0].rstrip(".") + "."
        summary = " ".join(prose[1].split()) if len(prose) > 1 else ""
        # the first repo image (not a badge), markdown or a centred HTML <img>
        imgs = re.finditer(r'!\[([^\]]*)\]\((/[^)\s]+)|<img\b[^>]*\bsrc="(/[^"]+)"[^>]*>', converted[self.pages[0].src])
        first = next(imgs, None)
        if first and first.group(3):
            alt = re.search(r'\balt="([^"]*)"', first.group(0))
            hero = (alt.group(1) if alt else "", first.group(3))
        else:
            hero = first and (first.group(1), first.group(2))
        data = SITE / "_data" / "ha_docs"
        data.mkdir(parents=True, exist_ok=True)
        nav = "\n".join(f"  - title: {yaml_str(p.nav_title)}\n    url: {yaml_str(self.page_url(p))}" for p in self.pages)
        (data / f"{self.slug}.yml").write_text(
            "# Written by tools/sync_ha_docs.py\n"
            f"name: {yaml_str(self.pages[0].title)}\ntagline: {yaml_str(tagline)}\n"
            f"summary: {yaml_str(summary)}\n"
            + (f"hero: {yaml_str(hero[1])}\nhero-alt: {yaml_str(hero[0])}\n" if hero else "")
            + f"demo: {yaml_str(self.demo)}\n"
            f"github: {yaml_str('https://github.com/' + self.github)}\npages:\n{nav}\n"
        )
        print(f"{self.slug}: {len(self.pages)} pages, {len(self.assets)} images -> {self.out.relative_to(SITE)}/")


def yaml_str(value):
    return '"' + str(value).replace("\\", "\\\\").replace('"', '\\"') + '"'


if __name__ == "__main__":
    if len(sys.argv) < 2 or any(a not in INTEGRATIONS for a in sys.argv[1:]):
        sys.exit(f"usage: {sys.argv[0]} {{{','.join(INTEGRATIONS)}}} [...]")
    for arg in sys.argv[1:]:
        Sync(arg).run()
