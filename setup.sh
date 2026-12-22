#!/usr/bin/env bash
# One script for everything Keizoku needs. Safe to run again.
#   ./setup.sh            install packages, make .env.local, create the local database, run migrations
#   ./setup.sh --android  also build the app bundle and add the Android project (needs Android Studio)
set -euo pipefail
cd "$(dirname "$0")"

echo "==> Installing packages"
npm install

echo "==> Copying animations"
mkdir -p public/lottie
cp -n ../lottie-files/keizoku/*.json public/lottie/ 2>/dev/null || true

if [ ! -f .env.local ]; then
  echo "==> Writing .env.local (local database, new auth secret)"
  SECRET=$(openssl rand -base64 32)
  cat > .env.local <<EOF
DATABASE_URL=postgres://localhost:5432/keizoku
BETTER_AUTH_SECRET=$SECRET
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
DISABLE_SIGNUP=false
EOF
  chmod 600 .env.local
fi

if grep -q "localhost:5432/keizoku" .env.local; then
  if command -v createdb >/dev/null 2>&1; then
    echo "==> Creating local database 'keizoku' (skipped if it exists)"
    createdb keizoku 2>/dev/null || true
  else
    echo "!! No local Postgres found. Put a Neon (or other) URL for a NEW database in .env.local, then run this again."
    exit 1
  fi
fi

echo "==> Creating tables"
npm run db:generate
npm run db:migrate

if [ "${1:-}" = "--android" ]; then
  echo "==> Building the app bundle and adding Android"
  npm run mobile:build
  [ -d mobile/android ] || npx cap add android
  npx cap sync android
fi

echo
echo "Done. Start it with: npm run dev   then open http://localhost:3000"
