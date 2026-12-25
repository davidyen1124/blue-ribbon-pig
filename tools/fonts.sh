#!/bin/zsh
# Cuts the two typefaces down to the characters the book uses → public/fonts/{kai,round}.woff2, and rebuilds the 3D letters.
# 芫荽 Iansui (narrator) and 粉圓 Huninn (balloons, buttons), both SIL OFL.
set -e; cd ${0:A:h:h}; P=~/Projects/RiceBallRiot/.venv/bin/python; T=$(mktemp); mkdir -p public/fonts
{ cat src/*.ts src/voice.json index.html; print -r -- '0123456789！？，。、…～「」：・—— ' } > $T
for f o in iansui kai huninn round; do $P -m fontTools.subset art/fonts/$f.ttf --text-file=$T --layout-features='kern,palt' --flavor=woff2 --output-file=public/fonts/$o.woff2 & done; wait
$P -c "import json; from fontTools.ttLib import TTFont; json.dump({n: ''.join(sorted(chr(c) for c in TTFont(f'public/fonts/{n}.woff2').getBestCmap() if c > 0x2000)) for n in ('kai', 'round')}, open('tools/fonts.json', 'w'), ensure_ascii=False)"
node tools/glyphs.mjs; ls -la public/fonts; rm $T
