#!/bin/zsh
# Builds a new kiosk version and prepares the two files the TVs read for self-update.
#   ./release.sh            bump versionCode, build, write dist/update.json + dist/merk-kiosk-<code>.apk
# Published as a GitHub release, the TVs check it every 6 h.
set -e
cd "${0:A:h}"
# TVs move to the address in base-url.txt with this release: refuse while the menu system does not answer there.
base=$(<base-url.txt)
curl -sf --max-time 15 -A "MerkKiosk-installer" "${base}screens.json" | python3 -c 'import json,sys; assert any(l["screens"] for l in json.load(sys.stdin)["locations"])' 2>/dev/null \
  || { echo "STOP: ${base}screens.json does not work yet, TVs would lose their menus. Nothing was released."; exit 1; }
export JAVA_HOME=$PWD/.toolchain/jdk/Contents/Home
code=$(( $(grep versionCode version.properties | cut -d= -f2) + 1 ))
name=${1:-1.$((code-1))}
printf 'versionCode=%s\nversionName=%s\n' $code $name > version.properties
.toolchain/gradle-8.10.2/bin/gradle -q assembleRelease --console=plain
mkdir -p dist
apk=dist/merk-kiosk-$code.apk
cp app/build/outputs/apk/release/app-release.apk $apk
cp $apk dist/latest.apk   
sha=$(shasum -a 256 $apk | cut -d' ' -f1)
cat > dist/update.json <<JSON
{"versionCode": $code, "versionName": "$name", "apk": "https://github.com/Seehank/Kiosk-TV/releases/download/v$name/merk-kiosk-$code.apk", "sha256": "$sha", "startUrl": "$base"}
JSON
echo "Built $apk ($name, code $code). TVs pick it up from the GitHub release (github.com/Seehank/Kiosk-TV)."

# Publish to the public GitHub repo: the installer and the TVs (releases/latest/download/update.json) read it.
if command -v gh >/dev/null; then
  gh release create "v$name" --repo Seehank/Kiosk-TV --target main --title "Merk Kiosk $name" \
    --notes "Kiosk $name (versionCode $code)." "$apk" dist/update.json && echo "Published GitHub release v$name."
fi
