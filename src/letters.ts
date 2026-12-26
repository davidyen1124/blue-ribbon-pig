// Words you can knock over: every character is an extruded block with an ink border.
import { ExtrudeGeometry, Group, Mesh, ShapePath, type BufferGeometry } from 'three'
import GLYPHS from './glyphs.json'
import { Color } from 'three'
import { casts, flatMat, nowFan } from './look'
type Set = 'T' | 'W'
const made = new Map<string, { front: BufferGeometry; back: BufferGeometry; w: number }>()
function glyph(set: Set, ch: string) {
  const key = set + ch, had = made.get(key); if (had) return had
  const r = (GLYPHS as Record<Set, Record<string, number[]>>)[set][ch]; if (!r) throw Error('no letter ' + ch)
  const p = new ShapePath(); for (let i = 1; i < r.length;) { const c = r[i++]; if (c === 0) p.moveTo(r[i++], r[i++]); else if (c === 1) p.lineTo(r[i++], r[i++]); else if (c === 2) p.quadraticCurveTo(r[i++], r[i++], r[i++], r[i++]); else p.bezierCurveTo(r[i++], r[i++], r[i++], r[i++], r[i++], r[i++]) }
  // TrueType outlines run clockwise
  const shapes = p.toShapes(), k = 1 / 1000, make = (size: number, depth: number, z: number, off = 0) => new ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelSize: size, bevelThickness: 14, bevelOffset: off, bevelSegments: 2, curveSegments: 5 }).translate(-r[0] / 2, 90, z).scale(k, k, k)
  const o = { front: set === 'T' ? make(4, 110, 30, -13) : make(2, 110, 30), back: make(36, 60, -60), w: r[0] * k }; made.set(key, o); return o
}
const mats = new WeakMap<object, Map<string, ReturnType<typeof flatMat>>>()
const mat = (hex: string, gloss = 0, pale = false) => { const f = nowFan(), k = hex + gloss + pale; let q = mats.get(f); if (!q) mats.set(f, (q = new Map())); let m = q.get(k); if (!m) q.set(k, (m = flatMat(hex, { gloss, side: 2, pale }))); return m }
/** One character, size tall, standing on y = 0. */
export function letter(set: Set, ch: string, size: number, color: string, ink = '#3a1a1c', gloss = 0) { const q = glyph(set, ch), g = new Group(); const side = '#' + new Color(color).lerp(new Color(ink), 0.62).getHexString(); g.add(casts(new Mesh(q.front, [mat(color, gloss, true), mat(side)])), casts(new Mesh(q.back, mat(ink, 0, true)))); g.scale.setScalar(size); g.userData.w = q.w * size; return g }
export const letterWidth = (set: Set, ch: string, size: number) => glyph(set, ch).w * size
