#!/usr/bin/env bash
# Adds one file to the release for this version. Android and iPhone run this separately, so neither waits for the other.
set -euo pipefail
tag="v$(tr -d '[:space:]' < VERSION)"
if ! gh release view "$tag" >/dev/null 2>&1; then
  gh release create "$tag" --target "$GITHUB_SHA" --title "Equinox LM ${tag#v}" --notes-file .github/release-notes.md \
    || gh release view "$tag" >/dev/null   # the other build may have created it a moment ago
fi
gh release upload "$tag" "$1" --clobber
