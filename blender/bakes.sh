#!/bin/zsh
# bakes -> filled -> denoised -> public/l/*.webp: blender/bakes.sh [spp] [atlas:g …]
cd "$(dirname "$0")"; S=${1:-256}; shift; W=("$@"); (( $#W )) || W=(block:a block:b block:a0 block:b0 counter:a counter:b back:a back:b far:a far:b movers:a movers:b)
./blender.sh -P bake.py -- jobs=${(j:,:)W} spp=$S 2>&1 | grep --line-buffered -E "BAKED|MASK|Error|line "
F=(${W//:/_}); (cd .. && uv run -q --python 3.12 --with openexr --with numpy --with scipy python tools/stall_fill.py $F)
./blender.sh -P denoise.py -- in=${(j:,:)${F[@]/%/_f.exr}/#/build/bake/} 2>&1 | grep -E "denoised|Error|line "
(cd .. && uv run -q --python 3.12 --with openexr --with numpy --with pillow python tools/stall_lm.py); echo BAKES DONE
