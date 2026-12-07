#!/usr/bin/env bash
# Download the latest successful solar-ci APK and install it with adb. Needs gh and adb.
set -euo pipefail
repo=suhrudsh/phonebox
rid=$(gh run list -R "$repo" -w solar-ci.yml -b theme/solar-glass -s success -L1 --json databaseId -q '.[0].databaseId')
[ -n "$rid" ] || { echo "no successful solar-ci run found"; exit 1; }
dir=$(mktemp -d)
gh run download "$rid" -R "$repo" -n phonebox-apk -D "$dir"
adb devices | grep -qw device || { echo "no phone connected (adb devices)"; exit 1; }
adb install -r "$dir"/*.apk
