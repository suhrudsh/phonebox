#!/usr/bin/env bash
# Open an "upstream sync needs attention" issue, or add a comment to the one already open, so a week of failures
# is one thread and not four. Used by .github/workflows/upstream-sync.yml (GH_TOKEN and GH_REPO come from there).
#
#   tools/upstream-sync-issue.sh "<title>" <body-file>
#
# Needs Issues enabled on the fork (Settings > General > Features); forks have them off by default. Fails if not,
# which fails the run, and GitHub emails failed runs.
set -euo pipefail
title=$1 body=$2
gh label create upstream-sync --color FBCA04 --description "Upstream PhoneBox sync needs attention" >/dev/null 2>&1 || true
n=$(gh issue list --label upstream-sync --state open --json number --jq '.[0].number // empty')
if [ -n "$n" ]; then
  gh issue comment "$n" --body-file "$body"
else
  gh issue create --label upstream-sync --title "$title" --body-file "$body"
fi
