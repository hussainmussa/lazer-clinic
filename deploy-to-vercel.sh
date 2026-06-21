#!/usr/bin/env bash
# One-shot production deploy to Vercel.
#   1) vercel login        (do this first, once)
#   2) bash deploy-to-vercel.sh
#
# Links the project, pushes every var from .env.local into Vercel's PRODUCTION
# environment (skipping the dev-only DEV_LOGIN_* vars), then deploys to prod.
set -euo pipefail
cd "$(dirname "$0")"

echo "==> Checking Vercel login..."
if ! vercel whoami >/dev/null 2>&1; then
  echo "Not logged in. Run:  vercel login   then re-run this script."
  exit 1
fi
echo "    Logged in as: $(vercel whoami 2>/dev/null | tail -1)"

echo "==> Linking project (creates it on first run)..."
vercel link --yes >/dev/null
echo "    Linked."

echo "==> Pushing environment variables to PRODUCTION..."
count=0
while IFS= read -r line; do
  case "$line" in
    ''|\#*) continue ;;
  esac
  key="${line%%=*}"
  val="${line#*=}"
  case "$key" in
    DEV_LOGIN_*) echo "    skip  $key (dev-only)"; continue ;;
  esac
  # strip one layer of surrounding quotes if present
  val="${val%\"}"; val="${val#\"}"
  val="${val%\'}"; val="${val#\'}"
  [ -z "$key" ] && continue
  # replace any existing value, then add
  vercel env rm "$key" production -y >/dev/null 2>&1 || true
  if printf '%s' "$val" | vercel env add "$key" production >/dev/null 2>&1; then
    echo "    set   $key"
    count=$((count+1))
  else
    echo "    FAIL  $key"
  fi
done < <(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' .env.local)
echo "    $count variables set."

echo "==> Deploying to production (build runs on Vercel)..."
vercel --prod --yes
echo ""
echo "==> Done. The https://...vercel.app URL above is your live site."
