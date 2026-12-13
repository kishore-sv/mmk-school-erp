#!/usr/bin/env sh
set -eu

ROOT="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
SOURCE_LOGO="$ROOT/websites/landing/public/app-square-logo.png"
SW="$ROOT/websites/landing/public/sw.js"

for dir in \
  "$ROOT/websites/landing/public" \
  "$ROOT/websites/blogs/public" \
  "$ROOT/school-admin/public" \
  "$ROOT/platform-admin/public" \
  "$ROOT/portal/public" \
  "$ROOT/admission-portal/public"
do
  mkdir -p "$dir/icons"
  sips -z 192 192 "$SOURCE_LOGO" --out "$dir/icons/icon-192.png" >/dev/null
  sips -z 512 512 "$SOURCE_LOGO" --out "$dir/icons/icon-512.png" >/dev/null
  cp "$SW" "$dir/sw.js"
done

echo "Synced PWA icons and sw.js to all web apps."