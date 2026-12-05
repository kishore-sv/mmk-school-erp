#!/usr/bin/env bash
# Layout contract: run after every safe-area / keyboard layout change.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
errors=0

fail() {
  echo "layout-contract: $1"
  errors=$((errors + 1))
}

if rg -q "SafeAreaProvider" app/_layout.tsx 2>/dev/null; then
  fail "app/_layout.tsx must not nest SafeAreaProvider (Expo Router already provides one)"
fi

if rg -q "KeyboardProvider" app/_layout.tsx 2>/dev/null; then
  fail "KeyboardProvider must be scoped (auth/communication), not in app/_layout.tsx"
fi

if rg -q "flexGrow:\s*1" components/auth/auth-form-scroll.tsx 2>/dev/null; then
  fail "auth-form-scroll must not use flexGrow:1 (causes floating form + bottom gap)"
fi

for file in app/\(auth\)/_layout.tsx app/\(parent\)/communication/_layout.tsx app/\(teacher\)/communication/_layout.tsx; do
  if [[ -f "$file" ]] && ! rg -q "KeyboardRouteProvider" "$file" 2>/dev/null; then
    fail "$file must wrap routes with KeyboardRouteProvider"
  fi
done

if [[ "$errors" -gt 0 ]]; then
  echo "layout-contract: FAILED ($errors)"
  exit 1
fi

echo "layout-contract: OK"
exit 0