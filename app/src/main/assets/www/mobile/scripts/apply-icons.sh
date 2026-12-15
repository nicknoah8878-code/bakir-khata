#!/usr/bin/env bash
# Capacitor এর ডিফল্ট আইকনের বদলে বাকির খাতা লোগো বসায়। ব্যর্থ হলেও বিল্ড থামে না।
set -u
LOGO="${1:?logo path}"
RES="${2:?android res dir}"
BG="#0D3361"

if command -v magick >/dev/null 2>&1; then IM="magick"; elif command -v convert >/dev/null 2>&1; then IM="convert"; else
  echo "::warning::ImageMagick পাওয়া যায়নি, ডিফল্ট আইকন থাকবে।"; exit 0
fi

declare -A SIZE=( [mdpi]=48 [hdpi]=72 [xhdpi]=96 [xxhdpi]=144 [xxxhdpi]=192 )
declare -A FG=( [mdpi]=108 [hdpi]=162 [xhdpi]=216 [xxhdpi]=324 [xxxhdpi]=432 )

for d in "${!SIZE[@]}"; do
  dir="$RES/mipmap-$d"
  [ -d "$dir" ] || continue
  s=${SIZE[$d]}; f=${FG[$d]}; inner=$(( f * 60 / 100 ))
  $IM "$LOGO" -resize "${s}x${s}" "$dir/ic_launcher.png"
  $IM "$LOGO" -resize "${s}x${s}" \( +clone -alpha extract -fill black -colorize 100 -fill white -draw "circle $((s/2)),$((s/2)) $((s/2)),0" \) -alpha off -compose copy_opacity -composite "$dir/ic_launcher_round.png"
  $IM "$LOGO" -resize "${inner}x${inner}" -background none -gravity center -extent "${f}x${f}" "$dir/ic_launcher_foreground.png"
done

mkdir -p "$RES/values"
cat > "$RES/values/ic_launcher_background.xml" <<XML
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">$BG</color>
</resources>
XML
echo "আইকন বসানো হয়েছে।"
exit 0
