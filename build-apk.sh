#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK directory}"
: "${JAVA_HOME:?Set JAVA_HOME to a JDK 17 or newer}"
BT="$ANDROID_HOME/build-tools/35.0.0"
PLATFORM="$ANDROID_HOME/platforms/android-35/android.jar"
OUT=build/manual
mkdir -p "$OUT"/{res,gen,classes,dex}
"$BT/aapt2" compile --dir app/src/main/res -o "$OUT/resources.zip"
"$BT/aapt2" link -I "$PLATFORM" --manifest app/src/main/AndroidManifest.xml --java "$OUT/gen" -A app/src/main/assets -o "$OUT/unsigned.apk" "$OUT/resources.zip"
"$JAVA_HOME/bin/javac" -encoding UTF-8 -source 17 -target 17 -classpath "$PLATFORM" -d "$OUT/classes" $(find app/src/main/java "$OUT/gen" -name '*.java')
"$BT/d8" --min-api 26 --lib "$PLATFORM" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
(cd "$OUT/dex"; zip -q ../unsigned.apk classes*.dex)
"$BT/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
KEYSTORE="${ARTHA_KEYSTORE:-$HOME/.android/artha-beta.jks}"
if [ -z "${ARTHA_KEYSTORE_PASS:-}" ]; then
  read -rsp "Local signing key password: " ARTHA_KEYSTORE_PASS
  printf '\n'
fi
if [ "${#ARTHA_KEYSTORE_PASS}" -lt 6 ]; then
  echo "Use a keystore password of at least six characters." >&2
  exit 1
fi
export ARTHA_KEYSTORE_PASS
if [ ! -f "$KEYSTORE" ]; then
  mkdir -p "$(dirname "$KEYSTORE")"
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KEYSTORE" -storepass:env ARTHA_KEYSTORE_PASS -keypass:env ARTHA_KEYSTORE_PASS -alias artha -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Artha Beta, O=Artha, C=IN"
fi
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-key-alias artha --ks-pass env:ARTHA_KEYSTORE_PASS --key-pass env:ARTHA_KEYSTORE_PASS --out "$OUT/Artha-beta.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify --verbose "$OUT/Artha-beta.apk"
"$BT/aapt" dump badging "$OUT/Artha-beta.apk" | head -15
