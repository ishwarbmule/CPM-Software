#!/bin/bash
# Full DE-CPM demo render: 8 chapter chunks -> concat -> single 600s MP4
cd /home/z/my-project/ppt-build/video
set -e
for n in 1 2 3 4 5 6 7 8; do
  echo "=== Ch$n start $(date +%H:%M:%S) ==="
  ./node_modules/.bin/remotion render Ch$n out/Ch$n.mp4 --crf=30 --concurrency=2 --log=error
  echo "=== Ch$n done $(date +%H:%M:%S) size=$(du -h out/Ch$n.mp4 | cut -f1) ==="
done
echo "=== concat $(date +%H:%M:%S) ==="
cd out
: > list.txt
for n in 1 2 3 4 5 6 7 8; do echo "file 'Ch$n.mp4'" >> list.txt; done
ffmpeg -y -v error -f concat -safe 0 -i list.txt -c copy ../out/DE-CPM-Demo-Walkthrough.mp4
echo "=== final duration ==="
ffprobe -v error -show_entries format=duration,size -of default=nw=1 ../out/DE-CPM-Demo-Walkthrough.mp4
echo "=== ALL DONE $(date +%H:%M:%S) ==="
