#!/usr/bin/env python3
"""Build the Home Assistant demos' static files into this site (ha/demo/<slug>/), for the page ha/demo/index.html.

Each integration's public repo ships its demo (tools/<name>_ui/serve.py); this runs its `--out` into ha/demo/<slug>/.
Never edit those folders by hand. See README.md, "Home Assistant demo".

Usage: tools/sync_ha_demo.py                       # from the public repos' clones, beside this site's folder
       tools/sync_ha_demo.py pid ambiance          # only these demos
       tools/sync_ha_demo.py --from-config PATH    # from the private config repo (before publishing)
"""

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
REPOS = SITE.parent / "home-assistant"  # the public repos' clones, beside this one

# slug -> (public repo's clone folder, the demo's folder in it)
DEMOS = {
    "vigie": ("homeassistant_vigie", "tools/vigie_ui"),
    "pid": ("homeassistant_climate_cruise_pid", "tools/pid_ui"),
    "ambiance": ("homeassistant_ambiance", "tools/ambiance_ui"),
}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--from-config", type=Path, help="build from the config repo instead of the public clones")
    ap.add_argument("demos", nargs="*", help=f"only these ({', '.join(DEMOS)}); default all")
    args = ap.parse_args()
    unknown = set(args.demos) - set(DEMOS)
    if unknown:
        sys.exit(f"unknown demo {sorted(unknown)}: {', '.join(DEMOS)}")
    for slug, (clone, folder) in DEMOS.items():
        if args.demos and slug not in args.demos:
            continue
        root = args.from_config or REPOS / clone
        serve = root / folder / "serve.py"
        if not serve.exists():
            sys.exit(f"{serve} doesn't exist: publish that integration first, or use --from-config")
        out = SITE / "ha" / "demo" / slug
        shutil.rmtree(out, ignore_errors=True)
        subprocess.run(["uv", "run", str(serve), "--out", str(out)], check=True, cwd=SITE)
        print(f"{slug}: {sum(f.stat().st_size for f in out.rglob('*') if f.is_file()) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
