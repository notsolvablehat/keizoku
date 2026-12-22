#!/bin/sh
# Packages for Keizoku's phone features, the same ones paisa uses. Run once, from anywhere.
#   - phone mode: Postgres inside the app (PGlite)
#   - reminders, app lock, backups saved as files and shared, keyboard handling
#   - updates: live updates of the app's screens (Capgo, self-hosted, no Capgo account) and Google Play's prompt
set -e
cd "$(dirname "$0")"
npm install \
  @electric-sql/pglite@^0.6.3 \
  @capacitor/local-notifications@^9 \
  @capacitor/filesystem@^9 \
  @capacitor/share@^9.0.2 \
  @capacitor/keyboard@^9 \
  @capgo/capacitor-native-biometric@^9 \
  @capgo/capacitor-updater@^9.1.4 \
  @capawesome/capacitor-app-update@^9.0.0
echo
echo "Done. Tell Claude it finished."
