#!/usr/bin/env bash
# Merge upstream PhoneBox into a new branch on top of the theme branch, for .github/workflows/upstream-sync.yml.
# Run from a checkout of the theme branch.
#
#   tools/upstream-sync.sh <upstream-url> <upstream-branch> <sync-branch>
#
# Writes status=... (and conflicts/workflows lists) to $GITHUB_OUTPUT, or to stdout outside Actions:
#   uptodate   nothing new upstream, no branch made
#   merged     sync-branch holds the clean merge; the caller pushes it
#   conflict   upstream touches lines the theme branch also changed; nothing is left merged (conflicts=<files>)
#   workflows  the merge is clean but changes .github/workflows, which the Actions token may not push, so the caller
#              cannot push it (only set when CAN_PUSH_WORKFLOWS is not 1; workflows=<files>)
set -euo pipefail
url=$1 branch=$2 sync=$3

out() { printf '%s\n' "$1" >> "${GITHUB_OUTPUT:-/dev/stdout}"; }
multi() { { echo "$1<<__EOF__"; printf '%s\n' "$2"; echo "__EOF__"; } >> "${GITHUB_OUTPUT:-/dev/stdout}"; }

git remote get-url upstream >/dev/null 2>&1 && git remote set-url upstream "$url" || git remote add upstream "$url"
git fetch --quiet upstream "$branch"

if [ "$(git rev-list --count "HEAD..upstream/$branch")" = 0 ]; then
  out status=uptodate
  exit 0
fi

base=$(git rev-parse HEAD)
git switch -q -C "$sync"
if ! git merge --no-ff --no-edit -m "Merge upstream $branch into the Solar Glass theme" "upstream/$branch" >/dev/null; then
  multi conflicts "$(git diff --name-only --diff-filter=U)"
  git merge --abort
  git switch -q - ; git branch -q -D "$sync"
  out status=conflict
  exit 0
fi

wf=$(git diff --name-only "$base" HEAD -- .github/workflows || true)
# only what upstream brought: files the theme branch itself changed in there were already pushed with it
wf=$(comm -12 <(echo "$wf" | sort) <(git diff --name-only "$(git merge-base "$base" "upstream/$branch")" "upstream/$branch" -- .github/workflows | sort) || true)
if [ -n "$wf" ] && [ "${CAN_PUSH_WORKFLOWS:-0}" != 1 ]; then
  multi workflows "$wf"
  git switch -q - ; git branch -q -D "$sync"
  out status=workflows
  exit 0
fi
out status=merged
