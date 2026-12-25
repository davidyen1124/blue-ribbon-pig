// npm run check: everything the script and the scenes name is really there.   node tools/check.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { SCRIPT } from './lines.mjs'
const read = (f) => readFileSync(f, 'utf8'), json = (f) => JSON.parse(read(f)), bad = [], need = (ok, msg) => ok || bad.push(msg)
const src = readdirSync('src').filter((f) => f.endsWith('.ts')).map((f) => read('src/' + f)).join('\n'), scenes = read('src/scenes1.ts') + read('src/scenes2.ts') + read('src/stage.ts') + read('src/main.ts')

// Voices: every line is recorded, says what the page shows, and is used.
const voice = json('src/voice.json'), ids = SCRIPT
for (const { id, who, text } of ids) {
  const v = voice[id]; need(v, `line ${id} is not recorded`); if (!v) continue
  need(v.t === text && v.w === who, `line ${id}: the page shows “${v.t}”, the script says “${text}”`); need(existsSync(`public/audio/v/${id}.m4a`), `no file for ${id}`); need(new RegExp(`['"\`]${id}['"\`]`).test(scenes), `line ${id} is never said`)
}
for (const id of Object.keys(voice)) need(ids.some((l) => l.id === id), `${id} is recorded but not in the script`)
for (const f of readdirSync('public/audio/v')) need(voice[f.replace('.m4a', '')], `public/audio/v/${f} belongs to no line`)

// Effects and music.
const fx = json('public/audio/s/index.json'), music = json('public/audio/m/index.json'), has = (n) => fx[n] || fx[n + '_1']
for (const [, n] of src.matchAll(/S\.(?:play|loop)\(\s*'([a-z_0-9]+)'\s*[,)]/g)) need(has(n), `no sound “${n}”`)
for (const [, n] of src.matchAll(/\bsnd: '([a-z_0-9]+)'/g)) need(has(n), `no sound “${n}”`)
for (const l of src.split('\n').filter((l) => l.startsWith('const NOISE'))) for (const [, n] of l.matchAll(/: '([a-z_]+)'/g)) need(has(n), `no sound “${n}”`)
for (const [, n] of src.matchAll(/S\.song\('([a-z]+)'/g)) need(music[n], `no music “${n}”`)
for (const [n, c] of Object.entries(fx)) need(existsSync('public/audio/s/' + c.file), `no file for ${n}`)
for (const [n, c] of Object.entries(music)) { need(existsSync('public/audio/m/' + c.file), `no file for ${n}`); need(!c.loop || (c.loop[0] < c.loop[1] && c.loop[1] <= c.dur + 0.05), `${n}: bad loop`) }

// Every character on the page is in the two typefaces, every big letter has a shape.
const chars = new Set([...Object.values(voice).map((v) => v.t).join(''), ...[...scenes.matchAll(/'([^'\n]*[\u3000-\u9fff\uff00-\uffef][^'\n]*)'/g)].map((m) => m[1]).join('')].filter((c) => c > '\u2000'))
const cmap = json('tools/fonts.json'); for (const f of ['kai', 'round']) { need(existsSync(`public/fonts/${f}.woff2`), `no font ${f}`); const on = new Set(cmap[f]); for (const c of chars) need(on.has(c), `“${c}” is not in ${f}.woff2 (run tools/fonts.sh)`) }
const glyphs = json('src/glyphs.json'); for (const [, t] of scenes.matchAll(/\btitle\('([^']+)'/g)) for (const c of t) need(glyphs.T[c], `no 3D letter “${c}”`)
for (const [, t] of scenes.matchAll(/\bboom\('([^']+)'/g)) for (const c of t) need(glyphs.W[c], `no 3D letter “${c}”`)

// Pictures, models, the stall and what a shared link shows.
for (const n of Object.keys(json('src/cards.json'))) need(existsSync(`public/art/c-${n}.webp`), `no picture for the card ${n}`)
for (let i = 1; i <= 12; i++) need(existsSync(`public/art/g${i}.webp`), `no ground for page ${i}`)
for (const f of ['art/cover.webp', 'art/endpaper.webp', 'm/book.pig', 'm/stall.glb', 'm/stall.json', 'm/env.hdr', 'og.jpg', 'favicon.png', 'icon-180.png', '404.html', 'licenses.txt']) need(existsSync('public/' + f), `no public/${f}`)
for (const l of Object.values(json('public/m/stall.json').lightmaps)) for (const s of [l.a, l.b]) need(existsSync('public/l/' + s.file.replace(/^.*\//, '')), `no lightmap ${s.file}`)

let bytes = 0; const add = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) f.isDirectory() ? add(`${d}/${f.name}`) : (bytes += statSync(`${d}/${f.name}`).size) }; add('public')
if (bad.length) { console.error(bad.join('\n') + `\n${bad.length} problems`); process.exit(1) }
console.log(`${ids.length} lines, ${Object.keys(fx).length} sounds, ${Object.keys(music).length} songs, ${chars.size} characters: all there. ${(bytes / 1e6).toFixed(1)} MB`)
