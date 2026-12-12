#!/bin/sh
# From the repository root, pass the LiveRoom instrument folder and a work directory.
set -eu
bank=${1:-../AfterHoursBeats/LiveRoom/bank}
work=${2:-$(mktemp -d)}
mkdir -p "$work"
echo "Writing masters in $work"
c++ -std=c++17 -O3 -Wall -Wextra production/music/breakfast.cpp \
  $(pkg-config --cflags --libs sndfile) -o "$work/breakfast"
"$work/breakfast" "$bank" "$work/trio.wav" > "$work/samples.txt"

# Keep the piano dynamics. Ease the strongest attacks and let the last chord
# linger under the steam before the instrumental returns to the opening.
ffmpeg -v error -y -i "$work/trio.wav" -af \
  'highpass=f=28,acompressor=threshold=0.077:ratio=1.8:attack=14:release=310:knee=3,volume=3.5dB,afade=t=out:st=125.8:d=1.8' \
  -c:a pcm_s24le "$work/breakfast.wav"
ffmpeg -v error -y -i "$work/breakfast.wav" -c:a libmp3lame -b:a 192k \
  -metadata title='兩個人的早餐' -metadata artist='哼哼繪本' public/audio/breakfast.mp3

# Use a single media clock on iPhone. Print a quieter bed under speech, easing
# back up as the last page turns. No runtime volume changes or dual playback.
ffmpeg -v error -y -i public/audio/book.mp3 -i "$work/breakfast.wav" -filter_complex \
  "[0:a]aresample=48000,apad,atrim=end=127.6,asplit[detector][voice];
   [1:a]volume='if(lt(t,119.8),0.49,0.49+0.44*min(1,(t-119.8)/1.3))':eval=frame[bed];
   [bed][detector]sidechaincompress=threshold=0.021:ratio=1.24:attack=45:release=650:knee=3[ducked];
   [ducked]asplit[bg][check];
   [voice]pan=stereo|c0=c0|c1=c0[stereo];
   [stereo][bg]amix=inputs=2:normalize=0,volume=-1dB,alimiter=limit=0.81:attack=4:release=100:level=0:latency=1[story]" \
  -map '[check]' -c:a pcm_f32le "$work/bed.wav" \
  -map '[story]' -c:a libmp3lame -b:a 192k -metadata title='藍帶豬排' -metadata artist='哼哼繪本' \
  -metadata language=zho public/audio/story.mp3
