// The reader's eyes. A shot names what must be seen (a box on the page); the camera finds the distance for any screen.
import { PerspectiveCamera, Vector3 } from 'three'
import { G } from './look'
import type { Camera, Shot } from './stage'
import { clamp, damp, lerp } from './util'
const { sin, cos, tan, PI, max } = Math
export const WIDE: Shot = { x: 0, y: 0.215, z: -0.03, w: 2.2, h: 1.1, pw: 1.42, pitch: 0.56, yaw: 0, ease: 3.2 }
export class Eye implements Camera {
  cam = new PerspectiveCamera(30, 1, 0.08, 60); private goal = new PerspectiveCamera(30, 1, 0.08, 60); pos = this.cam.position; s: Shot = { ...WIDE }; private W = 1; private H = 1; private q = 0; private p = new Vector3(0, 2, 3); private c = new Vector3(); private gp = new Vector3(); private gc = new Vector3(); private snap = true
  /** Room for words and buttons: top, bottom (pixels). */
  pad = { top: 0, bottom: 0 }; lean = { x: 0, y: 0 }; private l = { x: 0, y: 0 }; still = false
  size(w: number, h: number) { this.W = w; this.H = h; for (const c of [this.cam, this.goal]) { c.aspect = w / h; c.fov = w < h ? 34 : 30; c.updateProjectionMatrix() } this.aim(); this.snap = true }
  shot(s: Partial<Shot>) { this.s = { ...WIDE, ...s }; this.aim() }
  cut() { this.snap = true }
  private aim() {
    const s = this.s, tall = this.W / this.H < 0.85, T = tan(this.cam.fov * PI / 360), H = this.H, use = max(0.3, (H - this.pad.top - this.pad.bottom) / H), w = tall && s.pw ? s.pw : s.w, pitch = s.pitch + (tall ? 0.2 : 0)
    const dh = s.h / 2 / T / use, d = max(dh, w / 2 / (T * this.cam.aspect) / 0.96) + 0.12; this.gc.set(s.x, s.y + 0.06, s.z); const down = ((this.pad.bottom - this.pad.top) / 2 / H - (tall ? Math.min(0.055, (1 - dh / d) * 0.2) : 0)) * 2 * d * T
    this.gp.set(this.gc.x + sin(s.yaw) * cos(pitch) * d, this.gc.y + sin(pitch) * d, this.gc.z + cos(s.yaw) * cos(pitch) * d)
    // move the picture up or down so that the box sits in the free part of the screen
    const ux = -sin(s.yaw) * sin(pitch), uy = cos(pitch), uz = -cos(s.yaw) * sin(pitch); for (const v of [this.gp, this.gc]) { v.x -= ux * down; v.y -= uy * down; v.z -= uz * down }
    this.goal.position.copy(this.gp); this.goal.lookAt(this.gc); this.goal.updateMatrixWorld(); this.goal.matrixWorldInverse.copy(this.goal.matrixWorld).invert()
  }
  /** Moves back until there is room for a balloon over somebody's head. */
  fit(p: Vector3, room: number) { for (let i = 0; i < 16; i++) { const q = this.project(p), s = this.s, l = this.W * 0.12; if (q.y >= room && q.x > l && q.x < this.W - l) return; this.s = { ...s, h: s.h * 1.045, w: s.w * 1.035, pw: (s.pw ?? s.w) * 1.03, y: q.y < room ? s.y + 0.014 : s.y, x: q.x < l ? s.x - 0.03 : q.x > this.W - l ? s.x + 0.03 : s.x }; this.aim() } }
  setPad(top: number, bottom: number) { if (Math.abs(top - this.pad.top) + Math.abs(bottom - this.pad.bottom) < 1) return; this.pad = { top, bottom }; this.aim() }
  shake(v: number) { this.q = Math.min(1.4, this.q + v) }
  project(p: Vector3) { const v = p.clone().project(this.goal); return { x: (v.x + 1) / 2 * this.W, y: (1 - v.y) / 2 * this.H } }
  update(dt: number) {
    const e = this.s.ease; if (this.snap) { this.p.copy(this.gp); this.c.copy(this.gc); this.snap = false }
    const k = 1 - Math.exp(-e * dt); this.p.lerp(this.gp, k); this.c.lerp(this.gc, k); this.l.x = damp(this.l.x, this.lean.x, 4, dt); this.l.y = damp(this.l.y, this.lean.y, 4, dt); this.q = max(0, this.q - dt * 2.6)
    const a = this.still ? 0 : this.q * this.q * 0.014, t = G.uTime.value * 38, d = this.p.distanceTo(this.c) * 0.028, y = lerp(0, 1, clamp(this.p.y))
    this.cam.position.set(this.p.x + this.l.x * d + sin(t) * a, this.p.y + this.l.y * d * 0.6 * y + sin(t * 1.27 + 2) * a, this.p.z); this.cam.lookAt(this.c); this.cam.rotateZ(sin(t * 0.8) * a * 0.6)
  }
}
