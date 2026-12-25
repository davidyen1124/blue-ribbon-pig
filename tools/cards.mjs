// The painted pictures → what the page loads.   node tools/cards.mjs [name …]
//   c-*  cut-outs: a white die-cut border is painted on, the outline is traced → public/art/<n>.webp + outline in src/cards.json
//   g*   page grounds, cover, endpaper → public/art/*.webp
import fs from 'node:fs'
import sharp from 'sharp'
// art/raw/*.png: the paintings as image_gen made them (local only); art/masters/*.webp: the same, compact, in the repo.
const RAW = fs.existsSync('art/raw') ? 'art/raw' : 'art/masters', EXT = RAW === 'art/raw' ? '.png' : '.webp', OUT = 'public/art'; fs.mkdirSync(OUT, { recursive: true })
const only = process.argv.slice(2), want = (n) => !only.length || only.includes(n)
const MAX = 1024, BORDER = 11, PAPER = [252, 247, 234]

/** Distance-ish dilation: a round brush of radius r over a 0/1 mask. */
function dilate(m, W, H, r) {
  const o = new Uint8Array(W * H), row = []; for (let y = -r; y <= r; y++) row.push(Math.floor(Math.sqrt(r * r - y * y)))
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!m[y * W + x]) continue; const edge = !m[y * W + x - 1] || !m[y * W + x + 1] || !m[(y - 1) * W + x] || !m[(y + 1) * W + x]; if (!edge) { o[y * W + x] = 1; continue } for (let j = -r; j <= r; j++) { const Y = y + j; if (Y < 0 || Y >= H) continue; const w = row[j + r]; o.fill(1, Y * W + Math.max(0, x - w), Y * W + Math.min(W - 1, x + w) + 1) } }
  return o
}
/** 4-connected areas of value v: [size, first pixel]; small ones are flipped. */
function flood(m, W, H, v, small) {
  const seen = new Uint8Array(W * H), st = []; let biggest = 0
  const all = []
  for (let i = 0; i < W * H; i++) { if (seen[i] || m[i] !== v) continue; const px = [i]; st.push(i); seen[i] = 1; while (st.length) { const p = st.pop(), x = p % W; for (const q of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < W * H && !seen[q] && m[q] === v) { seen[q] = 1; st.push(q); px.push(q) } } all.push(px); biggest = Math.max(biggest, px.length) }
  for (const px of all) if (px.length < small || (v === 1 && px.length < biggest)) for (const p of px) m[p] = 1 - v
}
/** Outlines of a mask as closed loops on pixel corners (outer anticlockwise in y-up, holes the other way). */
function loops(m, W, H) {
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : m[y * W + x]), next = new Map(), K = W + 1
  const add = (x0, y0, x1, y1) => { const k = y0 * K + x0; const l = next.get(k); if (l) l.push(y1 * K + x1); else next.set(k, [y1 * K + x1]) }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y)) { if (!at(x, y - 1)) add(x + 1, y, x, y); if (!at(x, y + 1)) add(x, y + 1, x + 1, y + 1); if (!at(x - 1, y)) add(x, y, x, y + 1); if (!at(x + 1, y)) add(x + 1, y + 1, x + 1, y) }
  const out = []
  while (next.size) { const s = next.keys().next().value; let k = s; const p = []; do { const l = next.get(k), n = l.pop(); if (!l.length) next.delete(k); p.push([k % K, Math.floor(k / K)]); k = n } while (k !== s); out.push(p) }
  return out
}
function simplify(p, e) { // Douglas–Peucker on a closed loop
  const far = (a, b) => { let d = -1, k = a; const [ax, ay] = p[a], [bx, by] = p[b % p.length], L = Math.hypot(bx - ax, by - ay) || 1e-6; for (let i = a + 1; i < b; i++) { const [x, y] = p[i % p.length]; const q = L < 1e-5 ? Math.hypot(x - ax, y - ay) : Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / L; if (q > d) { d = q; k = i } } return [d, k] }
  const keep = new Set([0]); let h = 0, hd = 0; p.forEach(([x, y], i) => { const d = Math.hypot(x - p[0][0], y - p[0][1]); if (d > hd) { hd = d; h = i } }); keep.add(h)
  const st = [[0, h], [h, p.length]]; while (st.length) { const [a, b] = st.pop(); if (b - a < 2) continue; const [d, k] = far(a, b); if (d > e) { keep.add(k); st.push([a, k], [k, b]) } }
  return [...keep].sort((a, b) => a - b).map((i) => p[i])
}
async function card(n) {
  // trim, scale, leave room for the border
  const t = await sharp(`${RAW}/${n}${EXT}`).ensureAlpha().trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 8 }).toBuffer({ resolveWithObject: true })
  const s = Math.min(1, (MAX - 2 * BORDER - 4) / Math.max(t.info.width, t.info.height)), P = BORDER + 2
  const w = Math.round(t.info.width * s), h = Math.round(t.info.height * s), W = w + 2 * P, H = h + 2 * P
  const { data: px } = await sharp(t.data).resize(w, h).extend({ top: P, bottom: P, left: P, right: P, background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer({ resolveWithObject: true })
  const m = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m[i] = px[i * 4 + 3] > 110 ? 1 : 0
  flood(m, W, H, 1, 60); let d = dilate(m, W, H, BORDER)
  flood(d, W, H, 0, 2600); flood(d, W, H, 1, 60)
  // the feet are cut straight: everything in the lowest border band is filled down to one line
  let base = 0; for (let y = H - 1; y >= 0 && !base; y--) { let c = 0; for (let x = 0; x < W; x++) c += m[y * W + x]; if (c > W * 0.02) base = y }
  for (let y = base + 1; y < H; y++) d.fill(0, y * W, (y + 1) * W)
  const out = Buffer.alloc(W * H * 3); for (let i = 0; i < W * H; i++) { const a = px[i * 4 + 3] / 255; for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(PAPER[c] * (1 - a) + px[i * 4 + c] * a) }
  await sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 88, smartSubsample: true }).toFile(`${OUT}/${n}.webp`)
  const L = loops(d, W, H).map((p) => simplify(p, 1.1)).filter((p) => p.length > 2)
  const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x, y] = p[i], [X, Y] = p[(i + 1) % p.length]; a += x * Y - X * y } return a / 2 }
  const outer = L.filter((p) => Math.abs(area(p)) > 400).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))
  // u, v in 0…1000 of the picture, v up from the straight foot
  const f = (p) => p.flatMap(([x, y]) => [Math.round(x / W * 2000) / 2, Math.round((base + 1 - y) / W * 2000) / 2])
  return { w: W, h: H, base: base + 1, out: f(outer[0]), holes: outer.slice(1).map(f) }
}
const J = 'src/cards.json', all = fs.existsSync(J) ? JSON.parse(fs.readFileSync(J, 'utf8')) : {}
const names = fs.readdirSync(RAW).filter((f) => f.endsWith(EXT)).map((f) => f.slice(0, -EXT.length)).filter(want)
await Promise.all(names.map(async (n) => {
  if (n.startsWith('c-')) { all[n.slice(2)] = await card(n); return }
  const size = n === 'cover' ? [1024, 1024] : n === 'endpaper' ? [768, 768] : [1536, 1024]
  await sharp(`${RAW}/${n}${EXT}`).resize(...size, { fit: 'cover' }).webp({ quality: 84, smartSubsample: true }).toFile(`${OUT}/${n}.webp`)
}))
fs.mkdirSync('src', { recursive: true }); fs.writeFileSync(J, '{\n' + Object.keys(all).sort().map((k) => JSON.stringify(k) + ':' + JSON.stringify(all[k])).join(',\n') + '\n}\n')
if (want('paint')) fs.copyFileSync('art/paint.webp', OUT + '/paint.webp')
let kb = 0; for (const f of fs.readdirSync(OUT)) kb += fs.statSync(`${OUT}/${f}`).size / 1024
for (const [k, c] of Object.entries(all)) if (want('c-' + k)) console.log(k.padEnd(11), `${c.w}×${c.h}`, 'points', c.out.length / 2, 'holes', c.holes.length)
console.log(names.length, 'pictures,', kb.toFixed(0), 'KB')
