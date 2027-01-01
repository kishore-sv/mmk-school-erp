#!/usr/bin/env sh
# Links local packages (packages/email, entitlements, payment) into server/node_modules.
# Run from repo root after git pull on EC2 before db:migrate or restarting the API.
set -eu
ROOT="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
cd "$ROOT/server"
bun install