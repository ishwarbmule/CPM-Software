#!/bin/bash
# DE-CPM demo video builder — 1080p slideshow with blurred backdrops + caption chips
# NOTE: this sandbox SIGKILLs ffmpeg at process exit AFTER the file is fully written;
# all ffmpeg calls tolerate the kill and every scene is ffprobe-validated afterwards.
S=/home/z/my-project/docs/screenshots
OUT=/home/z/my-project/download
SC=/tmp/decpm-scenes
TXT=/tmp/decpm-captions
FONTB=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
FONT=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf
mkdir -p "$SC" "$TXT"

ENC="-c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -r 30"

caption_file () { printf '%s' "$2" > "$TXT/cap$1.txt"; }

# ---- caption texts ----
caption_file 02 "Step 1 · Sign in — the password picks your firm"
caption_file 03 "Step 2 · Pick your project at the gate"
caption_file 04 "Your project command center"
caption_file 05 "Step 3 · Raise a material request"
caption_file 06 "Step 4 · The vendor dispatches with photos"
caption_file 07 "The Vendor Partner App"
caption_file 08 "Site Engineer app · photo-proof tasks"
caption_file 09 "Machine Operator app · shifts and fuel"
caption_file 10 "Admin Panel · accounts, vendors, settings"
caption_file 11 "Team accounts and project permissions"
caption_file 12 "Reports & Analysis · all projects"
caption_file 13 "Single-project money view"
caption_file 14 "One-click Project Report PPTs"
caption_file 15 "Dark mode everywhere"
caption_file 16 "Every role gets its own locked door"

# ---- title card (5s) ----
printf 'DE-CPM' > "$TXT/t1.txt"
printf 'Construction Project Management — How-to Walkthrough' > "$TXT/t2.txt"
printf 'Sign in · Project gate · Materials · Vendor dispatch · Approvals · Reports · PPTs' > "$TXT/t3.txt"
printf 'Demo build: Domain Expansion (GST + Non-GST)' > "$TXT/t4.txt"
need () { local f=$1 d; d=$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$f" 2>/dev/null || echo 0); awk -v x="$d" 'BEGIN{print (x>=4.8)?0:1}'; }
if [ "$(need "$SC/01.mp4")" = "1" ]; then
ffmpeg -y -f lavfi -i color=c=0x16214D:s=1920x1080:d=5:r=30 -vf "\
drawtext=fontfile=$FONTB:textfile=$TXT/t1.txt:fontcolor=white:fontsize=150:x=(w-text_w)/2:y=(h/2)-170,\
drawtext=fontfile=$FONT:textfile=$TXT/t2.txt:fontcolor=0xD6DDF2:fontsize=44:x=(w-text_w)/2:y=(h/2)+10,\
drawtext=fontfile=$FONT:textfile=$TXT/t3.txt:fontcolor=0x8FA0C9:fontsize=26:x=(w-text_w)/2:y=(h/2)+110,\
drawtext=fontfile=$FONTB:textfile=$TXT/t4.txt:fontcolor=0x5F6FA8:fontsize=24:x=(w-text_w)/2:y=h-90,\
fade=t=in:st=0:d=0.5,fade=t=out:st=4.5:d=0.5" \
$ENC "$SC/01.mp4" 2>/dev/null || true
fi

# ---- screenshot scenes (6s each) ----
declare -a IMGS=(login ug-gate ug-dashboard ug-material ug-vendor-console ug-vendor ug-engineer ug-operator admin-panel admin-team analyst-console analyst-single-project ug-ppt dark-mode role-login)
for n in 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16; do
  idx=$((10#$n))
  img="${IMGS[$((idx-2))]}"
  if [ "$(need "$SC/$n.mp4")" = "1" ]; then
  ffmpeg -y -loop 1 -framerate 30 -t 6 -i "$S/$img.png" -filter_complex "\
[0:v]split[bg][fg];\
[bg]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,boxblur=32:2[bgb];\
[fg]scale=1740:960:force_original_aspect_ratio=decrease[fgs];\
[bgb][fgs]overlay=(W-w)/2:(H-h)/2[comp];\
[comp]drawtext=fontfile=$FONTB:textfile=$TXT/cap$n.txt:fontcolor=white:fontsize=40:box=1:boxcolor=0x16214D@0.85:boxborderw=16:x=(w-text_w)/2:y=h-88,\
fade=t=in:st=0:d=0.4,fade=t=out:st=5.6:d=0.4[v]" \
-map "[v]" $ENC "$SC/$n.mp4" 2>/dev/null || true
  fi
done

# ---- closing card (6s) ----
printf 'Run the site, not the paperwork.' > "$TXT/c1.txt"
printf 'Team: /        Admin: /?portal=admin' > "$TXT/c2.txt"
printf 'Vendors · Analysts · Engineers · Operators · Finance · Auditors each have their own door' > "$TXT/c3.txt"
printf 'DE-CPM · User Guide · Non-commercial license' > "$TXT/c4.txt"
if [ "$(need "$SC/17.mp4")" = "1" ]; then
ffmpeg -y -f lavfi -i color=c=0x16214D:s=1920x1080:d=6:r=30 -vf "\
drawtext=fontfile=$FONTB:textfile=$TXT/c1.txt:fontcolor=white:fontsize=88:x=(w-text_w)/2:y=(h/2)-120,\
drawtext=fontfile=$FONT:textfile=$TXT/c2.txt:fontcolor=0xD6DDF2:fontsize=40:x=(w-text_w)/2:y=(h/2)+20,\
drawtext=fontfile=$FONT:textfile=$TXT/c3.txt:fontcolor=0x8FA0C9:fontsize=26:x=(w-text_w)/2:y=(h/2)+110,\
drawtext=fontfile=$FONTB:textfile=$TXT/c4.txt:fontcolor=0x5F6FA8:fontsize=22:x=(w-text_w)/2:y=h-80,\
fade=t=in:st=0:d=0.5,fade=t=out:st=5.5:d=0.5" \
$ENC "$SC/17.mp4" 2>/dev/null || true
fi

# ---- validate every scene ----
FAIL=0
for f in "$SC"/01.mp4 "$SC"/02.mp4 "$SC"/03.mp4 "$SC"/04.mp4 "$SC"/05.mp4 "$SC"/06.mp4 "$SC"/07.mp4 "$SC"/08.mp4 "$SC"/09.mp4 "$SC"/10.mp4 "$SC"/11.mp4 "$SC"/12.mp4 "$SC"/13.mp4 "$SC"/14.mp4 "$SC"/15.mp4 "$SC"/16.mp4 "$SC"/17.mp4; do
  d=$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$f" 2>/dev/null || echo 0)
  ok=$(awk -v x="$d" 'BEGIN{print (x>=4.8)?1:0}')
  if [ "$ok" != "1" ]; then echo "INVALID SCENE: $f duration=$d"; FAIL=1; fi
done
if [ "$FAIL" != "0" ]; then echo "SCENE VALIDATION FAILED"; exit 1; fi

# ---- concat ----
LIST=/tmp/decpm-scenes/list.txt
: > "$LIST"
for f in "$SC"/01.mp4 "$SC"/02.mp4 "$SC"/03.mp4 "$SC"/04.mp4 "$SC"/05.mp4 "$SC"/06.mp4 "$SC"/07.mp4 "$SC"/08.mp4 "$SC"/09.mp4 "$SC"/10.mp4 "$SC"/11.mp4 "$SC"/12.mp4 "$SC"/13.mp4 "$SC"/14.mp4 "$SC"/15.mp4 "$SC"/16.mp4 "$SC"/17.mp4; do
  echo "file '$f'" >> "$LIST"
done
ffmpeg -y -f concat -safe 0 -i "$LIST" -c copy -movflags +faststart "$OUT/DE-CPM-Demo-Video.mp4" 2>/dev/null || true
ffprobe -v error -show_entries format=duration,size -of default=noprint_wrappers=1 "$OUT/DE-CPM-Demo-Video.mp4"
