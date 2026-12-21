#!/usr/bin/env sh
# Downloads taste-skill's assets/ folder (about 112 MB) next to its SKILL.md. Not committed (see .gitignore).
set -e
dir=$(cd "$(dirname "$0")" && pwd)/design-taste-frontend
tmp=$(mktemp -d)
git clone --depth 1 --filter=blob:none --sparse https://github.com/Leonxlnx/taste-skill "$tmp/taste"
git -C "$tmp/taste" sparse-checkout set skills/taste-skill/assets
rm -rf "$dir/assets" && mv "$tmp/taste/skills/taste-skill/assets" "$dir/assets"
rm -rf "$tmp"
echo "taste-skill assets installed in $dir/assets"
