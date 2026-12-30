#!/bin/zsh
# Picks the menu screen from the computer (kiosk 1.17 or newer), nothing has to be clicked on the TV.
#   ./screen.sh <tv-ip> <page address>     the kiosk shows this page now and after every power on
#   ./screen.sh <tv-ip>                    only prints the screen chosen now
cd "${0:A:h}"
export TV_IP=${1:?usage: ./screen.sh <tv-ip> [page address]}
url=$2
base=$(<../base-url.txt)
if [[ -n "$url" ]] && [[ "$url" != "$base"?* || ! "$url" =~ '^https?://[A-Za-z0-9._/:%-]+$' ]]; then echo "bad address: $url"; exit 2; fi
# -f 32: also reaches a kiosk that was installed but never opened yet
out=$(./adb.sh shell "am broadcast -f 32 -n sk.merk.kiosk/.Screen${url:+ --es url '$url'}" 2>&1)
answer=$(print -r -- "$out" | sed -n 's/.*data="\(.*\)".*/\1/p')
if [[ -z "$answer" ]]; then echo "the kiosk did not answer (it needs version 1.17 or newer)"; exit 1; fi
echo "$answer"
[[ -z "$url" || "$answer" == "ok $url" ]]
