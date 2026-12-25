// decode packed GLBs for Blender: node blender/open.mjs out/ a.glb …   (no meshopt, PNG textures)
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { basename } from 'node:path'
const need = createRequire(new URL('./node/', import.meta.url)); const imp = (m) => import(need.resolve(m)); const { NodeIO } = await imp('@gltf-transform/core'); const { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'); const { dequantize } = await imp('@gltf-transform/functions'); const { MeshoptDecoder, MeshoptEncoder } = await imp('meshoptimizer'); const sharp = (await imp('sharp')).default
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }); const [out, ...f] = process.argv.slice(2); mkdirSync(out, { recursive: true })
await Promise.all(f.map(async (p) => { const d = await io.read(p); await Promise.all(d.getRoot().listTextures().map(async (t) => { t.setImage(new Uint8Array(await sharp(Buffer.from(t.getImage())).png({ compressionLevel: 1 }).toBuffer())).setMimeType('image/png') })); await d.transform(dequantize()); for (const e of d.getRoot().listExtensionsUsed()) if (/meshopt|webp/i.test(e.extensionName)) e.dispose(); await io.write(`${out}/${basename(p)}`, d) }))
