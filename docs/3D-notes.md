# The stall: how it is built

One place, from Python scripts: `public/m/stall.glb`, `public/m/stall.json`, `public/m/env.hdr`, `public/l/*.webp`. Brief: [3D.md](3D.md).
Units are metres in three.js axes (x right, y up, z to the reader); origin = middle of the chopping block's top. The page scales by 10/3.

## Rebuild
```
python3 tools/fetch_pht.py 2k oak_veneer_05 white_oak_veneer washed_grey_oak_veneer painted_plaster_wall concrete_floor_02 painted_metal_shutter worn_corrugated_iron rusty_metal_04 waffle_pique_cotton
python3 tools/fetch_phm.py 1k cardboard_box_01 plastic_crate_02 rollershutter_door oil_tin plastic_bottle_gallon
uv run --python 3.12 --with pillow --with numpy --with scipy python tools/stall_tex.py [name …]
mkdir -p blender/node && (cd blender/node && npm init -y && npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer@1 sharp)
blender/hold.sh ./all.sh 256                   # scene, UVs, bakes, glb, env, pictures: about 15 minutes
```
Change only a colour or a texture: `scene.py`, `export.py`, `pack.mjs` (the lightmaps stay right as long as no shape changed).
Change any shape: all of `all.sh`, because `export.py` packs new lightmap UVs.

| Script | Does |
|---|---|
| `tools/stall_tex.py` | every texture: the block (planks cut from scans, knife marks, wear), steel, tiles, dial, keys, bags, sausages |
| `blender/scene.py` (`kit.py`, `shapes.py`) | models everything → `build/scene.blend`, 5 s |
| `blender/light.py` | the two light sets |
| `blender/preview.py` | Cycles pictures: views A, Ap, B, Bp, C, Cp and close-ups (`cams=left,right,wood,rail,hang,ham,wall`) |
| `blender/export.py` | second UV set `LM`, joins static things, checks the book's free space → `lm.blend`, `stall_raw.glb`, `layout.json` |
| `blender/bakes.sh` | `bake.py` → `stall_fill.py` → `denoise.py` → `stall_lm.py` → `public/l` |
| `blender/pack.mjs` | textures to WebP, meshopt, `stall.json` |
| `blender/env.py` + `tools/stall_env.py` | `env.hdr` from (0, .35, .1), light B |
| `blender/open.mjs` + `verify.py` | the page's picture from the exported files only (`build/previews/glb_*.jpg`) |

## What the page gets
- Nodes `block`, `counter`, `back`, `far` (static), `board` (the lightbox face), `altar` (two red candle bulbs, no lightmap).
- Movers, each an empty with a child `<name>_mesh`: `cleaver`, `needle` (turns about its own z), `flychaser` (about y), `shade_1..3` (pivot at the ceiling end of the cable), `bulb_1..3` (children of their shades).
- Light = `texel × range` (sRGB-coded WebP, linear after decoding), already irradiance / π: `lightMapIntensity = range × π`. UV set 1, `flipY = false`. One exposure for A and B.
- Emissive in the GLB: `art_board` (strength 1.5) and `altar`; meant to be multiplied by the B light. Bulbs in the pictures: linear (26, 17.2, 8.8).
- `metalness` is .3–.7 on steel, on purpose: with 1 the lightmap would do nothing and the steel would be black in light A.

## Light
- A: one 3000 K bulb at (.1, .95, .35) under a shade. B: three bulbs in red shades, red light leaking through and behind them, the board, a cold tube far left, a little cold light in the aisle, a weak street fill from the front.
- The static bakes include the cleaver's shadow and the lamps at rest. They leave out the fly chaser (it turns) and the book.
- `bakes.sh 256 block:a0 block:b0` also bakes the block without the cleaver, into `build/bake/`, if the page ever picks it up.

## Traps
- The awning, board and lamps hide what is above y ≈ 1.15 in view B; the board needs a lower, further camera: view C, (0, .16, 1.75) → (0, .60, −.6), fov 50.
- A shade is two skins: translucent red outside, dark red inside that lets light through (`glb` colour on the material = the sum of both). Red all through washes out to pink next to the bulb.
- Point lights inside the shade light only the inside: the red glow on rail and wall needs its own lamps outside (`Bred`, `Bglow`).
- Bake with specular, metal, emission and normal maps off, or light ÷ colour goes wrong.
- `stall_fill.py` must run before the denoiser, or every UV seam gets a dark line.
- After `bpy.ops.object.join()` the joined objects are gone: collect the lists first.

## Poly Haven (CC0)
Textures: oak_veneer_05, white_oak_veneer, washed_grey_oak_veneer, painted_plaster_wall, concrete_floor_02, painted_metal_shutter, worn_corrugated_iron, rusty_metal_04, waffle_pique_cotton.
Models: Cardboard Box 01 (Rahul Chaudhary), Plastic Crate 02 (Fabi_G), Rollershutter Door (MP), Oil Tin (Niklas), Plastic Bottle Gallon (Rahul Chaudhary).
