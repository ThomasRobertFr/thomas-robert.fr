#!/usr/bin/env bash
# Build the site, then the search index of the Home Assistant docs (Pagefind, config in pagefind.yml).
# Usage: tools/build.sh          builds into docs/, the folder GitHub Pages serves
#        tools/build.sh _site    builds into _site/ (ignored by git), to look at it locally
set -euo pipefail
cd "$(dirname "$0")/.."
dest="${1:-docs}"
export LANG=en_US.UTF-8 LANGUAGE=en_US.UTF-8 LC_ALL=en_US.UTF-8
bundle exec jekyll build --destination "$dest"
npx -y pagefind@1.3.0 --site "$dest"
