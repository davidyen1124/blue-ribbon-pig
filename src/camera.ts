// The reader's eyes. The whole book is always in the picture, from its front edge to the top of the scenery, on any screen: the camera
// knows the corners of the box that must be seen and stands exactly as far away as they need.
import { PerspectiveCamera, Vector3 } from 'three'
import { G } from './look'
import type { Camera, Shot } from './stage'
import { damp, lerp } from './util'
const { sin, tan, PI, max, min } = Math
export const WIDE: Shot = { x: 0, near: 2.1, top: 0.8, pitch: 0.55, ease: 3 }
export class Eye implements Camera {
  cam = new PerspectiveCamera(30, 1, 0.08, 60); private goal = new PerspectiveCamera(30, 1, 0.08, 60); pos = this.cam.position; s: Shot = { ...WIDE }; private W = 1; private H = 1; private q = 0; private p = new Vector3(0, 2, 3); private c = new Vector3(); private gp = new Vector3(); private gc = new Vector3(); private snap = true
  /** Room for words and buttons: top, bottom (pixels). */
  pad = { top: 0, bottom: 0 }; lean = { x: 0, y: 0 }; private l = { x: 0, y: 0 }; still = false
  size(w: number, h: number) { this.W = w; this.H = h; for (const c of [this.cam, this.goal]) { c.aspect = w / h; c.fov = w < h ? 32 : 28; c.updateProjectionMatrix() } this.aim(); this.snap = true }
  shot(s: Partial<Shot>) { this.s = { ...WIDE, ...s }; this.aim() }
  cut() { this.snap = true }
  private aim() {
    const s = this.s, tall = this.W / this.H < 0.85, T = tan(this.cam.fov * PI / 360), H = this.H, Tx = T * this.cam.aspect * 0.965, pitch = s.pitch + (tall && !s.pts ? 0.24 : 0), yaw = s.pts ? 0 : s.x * 0.13
    // how far above and below the middle the free part of the picture reaches
    const Tt = T * (1 - 2 * this.pad.top / H), Tb = T * (1 - 2 * this.pad.bottom / H), cp = Math.cos(pitch), sp = sin(pitch), cy = Math.cos(yaw), sy = sin(yaw), pts: number[][] = []
    const half = 1.06, mid = 0
    if (s.pts) pts.push(...s.pts)
    else for (const x of [mid - half, mid + half]) pts.push([x, 0, 0.43], [x, 0, -0.53], [x * 0.94, s.top + 0.09, -0.46], [x * 0.94, min(s.top, 0.62) + 0.06, 0.2])
    // axes of the picture: right, up, towards the reader
    let r = -9, l = -9, t = -9, b = -9; for (const [x, y, z] of pts) { const X = x * cy - z * sy, h = x * sy + z * cy, Y = y * cp - h * sp, Z = y * sp + h * cp; r = max(r, X + Tx * Z); l = max(l, -X + Tx * Z); t = max(t, Y + Tt * Z); b = max(b, -Y + Tb * Z) }
    const d = max((r + l) / (2 * Tx), (t + b) / (Tt + Tb)), X = (r - l) / 2, lo = t - Tt * d, hi = Tb * d - b, Y = lerp(lo, hi, tall ? 0.56 : 0.5), at = (Z: number, o: Vector3) => { const h = Z * cp - Y * sp; return o.set(X * cy + h * sy, Y * cp + Z * sp, h * cy - X * sy) }
    at(d, this.gp); at(d - 2.4, this.gc); this.goal.position.copy(this.gp); this.goal.lookAt(this.gc); this.goal.updateMatrixWorld(); this.goal.matrixWorldInverse.copy(this.goal.matrixWorld).invert()
  }
  setPad(top: number, bottom: number) { if (Math.abs(top - this.pad.top) + Math.abs(bottom - this.pad.bottom) < 1) return; this.pad = { top, bottom }; this.aim() }
  shake(v: number) { this.q = min(1.2, this.q + v) }
  project(p: Vector3) { const v = p.clone().project(this.goal); return { x: (v.x + 1) / 2 * this.W, y: (1 - v.y) / 2 * this.H } }
  update(dt: number) {
    const e = this.s.ease; if (this.snap) { this.p.copy(this.gp); this.c.copy(this.gc); this.snap = false }
    const k = 1 - Math.exp(-e * dt); this.p.lerp(this.gp, k); this.c.lerp(this.gc, k); this.l.x = damp(this.l.x, this.lean.x, 4, dt); this.l.y = damp(this.l.y, this.lean.y, 4, dt); this.q = max(0, this.q - dt * 2.6)
    const a = this.still ? 0 : this.q * this.q * 0.012, t = G.uTime.value * 38, d = 0.05
    this.cam.position.set(this.p.x + this.l.x * d + sin(t) * a, this.p.y + this.l.y * d * 0.6 + sin(t * 1.27 + 2) * a, this.p.z); this.cam.lookAt(this.c); this.cam.rotateZ(sin(t * 0.8) * a * 0.6)
  }
}
