#!/usr/bin/env bash
# Uploads dist/ to the published releases that miss some of its files. Needs gh and the full git history.
set -euo pipefail

gh api "repos/{owner}/{repo}/releases?per_page=100" \
  --jq '.[] | select(.draft | not) | [.tag_name, ([.assets[].name] | join(" "))] | @tsv' |
  while IFS=$'\t' read -r tag present; do
    git rev-parse -q --verify "refs/tags/$tag" >/dev/null || git fetch -q origin "refs/tags/$tag:refs/tags/$tag"
    folder=$(mktemp -d)
    git archive "$tag" dist | tar -x -C "$folder"
    missing=()
    for file in "$folder"/dist/*; do
      [[ " $present " == *" $(basename "$file") "* ]] || missing+=("$file")
    done
    if ((${#missing[@]})); then
      gh release upload "$tag" "${missing[@]}" </dev/null
      echo "$tag: ${#missing[@]} files attached"
    else
      echo "$tag: complete"
    fi
  done
