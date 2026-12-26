#!/bin/bash
# Builds Benchtop.apk from the web app one folder up, using only Debian/Ubuntu packages
# (aapt2, dalvik-exchange, zipalign, apksigner, default-jdk) — no Android Studio, no Gradle.
#
#   sudo apt-get install -y aapt apksigner zipalign dalvik-exchange android-framework-res default-jdk
#   ./build.sh
#
# The APK is signed with a key kept in android/keystore (made on the first run). Keep that file:
# an update must be signed with the same key or Android refuses to install it over the old one.
set -euo pipefail
cd "$(dirname "$0")"
unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS 2>/dev/null || true   # keeps the build output readable
APP=..
OUT=build
PKG=app.benchtop.lab
FRAMEWORK=${FRAMEWORK:-/usr/share/android-framework-res/framework-res.apk}
PLATFORM_JAR=${PLATFORM_JAR:-$(ls "$PWD"/libs/android-*.jar 2>/dev/null | head -1 || true)}
# The Android APIs to compile against. Not an SDK install: one jar from Maven Central (~130 MB, once).
ANDROID_JAR_URL=https://repo1.maven.org/maven2/org/robolectric/android-all/14-robolectric-10818077/android-all-14-robolectric-10818077.jar
if [ -z "$PLATFORM_JAR" ]; then
  mkdir -p libs
  echo "0/7 fetching the Android platform jar (once)"
  curl -fL --progress-bar -o libs/android-all.jar "$ANDROID_JAR_URL"
  PLATFORM_JAR="$PWD/libs/android-all.jar"
fi
KEYSTORE=keystore/benchtop.jks
KS_PASS=benchtop

[ -f "$FRAMEWORK" ] || { echo "framework-res.apk not found: install android-framework-res"; exit 1; }
[ -f "$PLATFORM_JAR" ] || { echo "No Android platform jar; set PLATFORM_JAR or let the script fetch one"; exit 1; }

rm -rf "$OUT"; mkdir -p "$OUT/flat" "$OUT/gen" "$OUT/classes" "$OUT/assets/app"

echo "1/7 web app -> assets"
for f in index.html css js fonts manifest.webmanifest; do cp -r "$APP/$f" "$OUT/assets/app/"; done
mkdir -p "$OUT/assets/app/icons"          # only the icons the page itself asks for
for f in icon.svg icon-180.png icon-192.png icon-512.png icon-maskable-512.png; do cp "$APP/icons/$f" "$OUT/assets/app/icons/"; done
rm -f "$OUT/assets/app/js/.eslintrc" 2>/dev/null || true

echo "2/7 compile resources"
find res -type f \( -name '*.png' -o -name '*.xml' \) -print0 | xargs -0 -P 4 -n 20 aapt2 compile -o "$OUT/flat" >/dev/null

echo "3/7 link resources + manifest + assets"
aapt2 link -o "$OUT/base.apk" \
  -I "$FRAMEWORK" \
  --manifest AndroidManifest.xml \
  --java "$OUT/gen" \
  -A "$OUT/assets" \
  --min-sdk-version 24 --target-sdk-version 33 \
  --no-version-vectors \
  "$OUT"/flat/*.flat

echo "4/7 compile java"
javac --release 8 -nowarn -Xlint:-options -encoding UTF-8 \
  -classpath "$PLATFORM_JAR" \
  -d "$OUT/classes" $(find java "$OUT/gen" -name '*.java')

echo "5/7 dex"
dalvik-exchange --dex --min-sdk-version=24 --output="$OUT/classes.dex" "$OUT/classes"

echo "6/7 package"
cp "$OUT/base.apk" "$OUT/unaligned.apk"
(cd "$OUT" && zip -q -X unaligned.apk classes.dex)
zipalign -f -p 4 "$OUT/unaligned.apk" "$OUT/aligned.apk"

echo "7/7 sign"
if [ ! -f "$KEYSTORE" ]; then
  mkdir -p keystore
  keytool -genkeypair -v -keystore "$KEYSTORE" -alias benchtop -keyalg RSA -keysize 2048 \
    -validity 10950 -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -dname "CN=Benchtop, OU=Lab, O=Benchtop, L=, S=, C=" >/dev/null 2>&1
  echo "    made a new signing key at $KEYSTORE — keep it to be able to update the app"
fi
apksigner sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --min-sdk-version 24 --v1-signing-enabled true --v2-signing-enabled true \
  --out Benchtop.apk "$OUT/aligned.apk"
apksigner verify --print-certs Benchtop.apk | head -3
ls -la Benchtop.apk
