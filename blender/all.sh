#!/bin/zsh
# everything after the textures: scene -> LM UVs -> bakes -> stall.glb/json, env.hdr -> previews.   blender/hold.sh ./all.sh [spp]
cd "$(dirname "$0")"; f='Error|line |TRIS|ATLAS|EXPORTED|ENV|SHOT|VER|CHECK'
./blender.sh -P scene.py 2>&1 | grep --line-buffered -E $f; ./blender.sh -P export.py 2>&1 | grep --line-buffered -E $f; ./bakes.sh ${1:-256}
(cd .. && node blender/pack.mjs && node blender/open.mjs blender/build/ropen public/m/stall.glb); ./blender.sh -P env.py 2>&1 | grep -E $f; (cd .. && uv run -q --with numpy --with scipy python tools/stall_env.py)
./blender.sh -P verify.py -- cams=A,Ap,B,Bp,C,Cp 2>&1 | grep --line-buffered -E $f; ./blender.sh -P preview.py -- cams=A,Ap,B,Bp,C,Cp spp=64 2>&1 | grep --line-buffered -E $f; echo ALL DONE
