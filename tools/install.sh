#!/usr/bin/env bash
# Install the newest PhoneBox build on the connected phone: waits for the APK job of the latest solar-ci run, downloads it, adb installs it.
# Needs gh (signed in) and adb. Run it a few seconds after pushing, once GitHub has registered the run.
set -uo pipefail
repo=suhrudsh/phonebox
rid=$(gh run list -R "$repo" -w solar-ci.yml -b theme/solar-glass -L1 --json databaseId -q '.[0].databaseId') || exit 1
echo "Run $rid: $(gh run view "$rid" -R "$repo" --json displayTitle -q .displayTitle)"
while :; do
  st=$(gh run view "$rid" -R "$repo" --json jobs -q '.jobs[]|select(.name=="APK")|.conclusion')
  [ "$st" = success ] && break
  case "$st" in failure|cancelled) echo "APK build $st"; exit 1;; esac
  echo "waiting for the APK build..."; sleep 10
done
dir=$(mktemp -d)
for i in 1 2 3 4 5 6; do gh run download "$rid" -R "$repo" -n phonebox-apk -D "$dir" 2>/dev/null && break; sleep 10; done
adb devices | grep -qw device || { echo "no phone found: check adb devices"; exit 1; }
adb install -r "$dir/app-debug.apk"
