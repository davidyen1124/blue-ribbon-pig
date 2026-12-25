// build/stall_raw.glb + build/layout.json + build/bake/ranges.json -> public/m/stall.glb (WebP textures, meshopt) + public/m/stall.json.  node blender/pack.mjs   (from the repo root)
import { createRequire } from 'node:module'
import { statSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
const need = createRequire(new URL('./node/', import.meta.url)); const imp = (m) => import(need.resolve(m))
const { NodeIO, Logger } = await imp('@gltf-transform/core'); const { ALL_EXTENSIONS, EXTTextureWebP, EXTMeshoptCompression, KHRMaterialsEmissiveStrength } = await imp('@gltf-transform/extensions'); const { dedup, prune, quantize, reorder, weld } = await imp('@gltf-transform/functions')
const { MeshoptDecoder, MeshoptEncoder } = await imp('meshoptimizer'); const sharp = (await imp('sharp')).default; await MeshoptEncoder.ready
const lay = JSON.parse(readFileSync('blender/build/layout.json')); const rg = existsSync('blender/build/bake/ranges.json') ? JSON.parse(readFileSync('blender/build/bake/ranges.json')) : {}
// [colour px, normal px, orm px, quality]; 0 = no map, the material's own numbers stay
const T = { block: [2560, 0, 512, 90], steel: [1536, 512, 512, 84], tile: [1536, 512, 512, 86], tilefront: [1024, 0, 256, 82], plaster: [768, 0, 0, 66], floor: [768, 0, 0, 66], iron: [512, 0, 0, 66], cloth: [768, 0, 0, 78], bag: [768, 0, 0, 80], sausage: [512, 256, 0, 80], paper: [768, 256, 0, 78], dial: [768, 0, 0, 82], calc: [980, 0, 0, 82], radio: [900, 0, 0, 80], clock: [384, 0, 0, 80], meter: [256, 0, 0, 80], tin: [1024, 0, 0, 80], steel2: [768, 0, 0, 78], blade: [768, 0, 0, 78],
  art_board: [2048, 0, 0, 84], art_calendar: [768, 0, 0, 82], 'art_sign-1': [900, 0, 0, 84], 'art_sign-2': [900, 0, 0, 84], ph_cardboard_box_01: [512, 0, 0, 74], ph_plastic_crate_02: [512, 0, 0, 72], ph_oil_tin: [256, 0, 0, 74], ph_plastic_bottle_gallon: [256, 0, 0, 74], ph_rollershutter_door: [512, 0, 0, 70] }
const DEF = [440, 0, 0, 82]
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }); const d = await io.read('blender/build/stall_raw.glb'); d.createExtension(EXTTextureWebP).setRequired(true); const done = new Set()
const shrink = async (t, px, q) => { if (done.has(t)) return; done.add(t); const im = sharp(Buffer.from(t.getImage())); const m = await im.metadata(); const s = Math.min(1, px / Math.max(m.width, m.height)); t.setImage(new Uint8Array(await im.resize(Math.round(m.width * s), Math.round(m.height * s), { kernel: 'lanczos3' }).webp({ quality: q, effort: 6, smartSubsample: true }).toBuffer())).setMimeType('image/webp').setURI('') }
const glowX = d.createExtension(KHRMaterialsEmissiveStrength)
for (const m of d.getRoot().listMaterials()) {
  const n = m.getName().replace(/\.\d+$/, ''), p = T[n] ?? DEF, c = m.getBaseColorTexture(), nn = m.getNormalTexture(), o = m.getMetallicRoughnessTexture()
  if (c) await shrink(c, p[0], p[3]); if (nn) { if (p[1]) await shrink(nn, p[1], 82); else m.setNormalTexture(null) }
  if (o) { if (p[2]) await shrink(o, p[2], 78); else m.setMetallicRoughnessTexture(null) }
  if (!m.getMetallicRoughnessTexture()) { const k = { block: .72, tilefront: .3, plaster: .9, floor: .7 }[n]; if (k) m.setRoughnessFactor(k); if (n.startsWith('ph_')) m.setRoughnessFactor(.75).setMetallicFactor(0) } else m.setRoughnessFactor(1)
  if (lay.glb[n]) m.setBaseColorFactor([...lay.glb[n], 1]).setBaseColorTexture(null)
  m.setOcclusionTexture(null).setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]).setDoubleSided(false).setAlphaMode('OPAQUE'); for (const x of m.listExtensions()) x.dispose()
  if (n === 'art_board') m.setEmissiveTexture(m.getBaseColorTexture()).setEmissiveFactor([1, 1, 1]).setExtension('KHR_materials_emissive_strength', glowX.createEmissiveStrength().setEmissiveStrength(1.5))          // the page multiplies emissive by the B light
  if (n === 'altar') m.setEmissiveFactor([1, .05, .02])
}
d.setLogger(new Logger(Logger.Verbosity.ERROR)); await d.transform(dedup(), weld(), prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }))
for (const me of d.getRoot().listMeshes()) for (const p of me.listPrimitives()) { const a = p.getAttribute('POSITION'), v = a.getArray(); for (let i = 0; i < v.length; i++) v[i] = Math.round(v[i] * 16384) / 16384 }        // positions stay float so every node keeps its pivot
await d.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(NORMAL|TEXCOORD)/, quantizeNormal: 10, quantizeTexcoord: 14 }))
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER ?? 'filter' }); await io.write('public/m/stall.glb', d)
const lm = {}; for (const [n, at] of Object.entries(lay.meshes)) { if (rg[`${at}_a`]) lm[n] = { a: { file: `l/${at}_a.webp`, range: rg[`${at}_a`] }, b: { file: `l/${at}_b.webp`, range: rg[`${at}_b`] } } }
writeFileSync('public/m/stall.json', JSON.stringify({ uv: 1, lightmaps: lm, movers: lay.movers, bulbs: ['bulb_1', 'bulb_2', 'bulb_3'], glow: { bulb: { set: 'b', color: [26, 17.2, 8.8] }, art_board: { set: 'b', map: true, strength: 1.5 }, altar: { set: 'b', color: [1.6, .08, .032] } }, env: 'm/env.hdr' }, null, 1))
let tr = 0, pr = 0; for (const n of d.getRoot().listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) { tr += p.getIndices().getCount() / 3; pr++ }
const L = d.getRoot().listTextures().map((t) => [t.getImage().byteLength, t.getName()]).sort((a, b) => b[0] - a[0]); console.log('stall.glb', (statSync('public/m/stall.glb').size / 1e6).toFixed(2), 'MB', tr, 'tris', pr, 'draws', L.length, 'textures', (L.reduce((s, l) => s + l[0], 0) / 1e6).toFixed(2), 'MB:', L.slice(0, 10).map((l) => l[1] + ' ' + (l[0] >> 10)).join(', '))
