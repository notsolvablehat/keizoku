#!/bin/bash
# Makes Keizoku's Google Play upload key, once. Run it yourself: it asks for a password, which only you see.
#
#   - The key goes to ~/keizoku-keys/keizoku-upload.jks, outside the repo.
#   - mobile/android/keystore.properties (git-ignored) tells Gradle where it is.
#
# Back up ~/keizoku-keys/ and the password somewhere safe (a password manager). Google Play keeps the real
# app-signing key; this upload key only proves uploads come from you. If it's ever lost, Google can
# reset it, but that takes a few days.
set -euo pipefail

KEY_DIR="$HOME/keizoku-keys"
KEYSTORE="$KEY_DIR/keizoku-upload.jks"
PROPS="$(cd "$(dirname "$0")" && pwd)/mobile/android/keystore.properties"
KEYTOOL="/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/keytool"
[ -x "$KEYTOOL" ] || KEYTOOL="/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home/bin/keytool"
[ -x "$KEYTOOL" ] || KEYTOOL="keytool"

if [ -f "$KEYSTORE" ]; then
  echo "An upload key already exists at $KEYSTORE. Not touching it."
  exit 1
fi

read -r -s -p "Choose a password for the upload key (at least 6 characters): " PASS; echo
read -r -s -p "Type it again: " PASS2; echo
[ "$PASS" = "$PASS2" ] || { echo "The passwords don't match."; exit 1; }
[ ${#PASS} -ge 6 ] || { echo "Too short."; exit 1; }

mkdir -p "$KEY_DIR"
chmod 700 "$KEY_DIR"
"$KEYTOOL" -genkeypair -v \
  -keystore "$KEYSTORE" -storetype PKCS12 \
  -alias upload -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass "$PASS" -keypass "$PASS" \
  -dname "CN=Keizoku, O=Keizoku, C=IN"

cat > "$PROPS" <<PROPS_EOF
storeFile=$KEYSTORE
storePassword=$PASS
keyAlias=upload
keyPassword=$PASS
PROPS_EOF
chmod 600 "$PROPS"

echo
echo "Done. Upload key: $KEYSTORE"
echo "Back up $KEY_DIR and the password now."
