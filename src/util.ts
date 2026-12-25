const { max, min, exp, PI } = Math
export const clamp = (x: number, a = 0, b = 1) => max(a, min(b, x)), lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const ss = (a: number, b: number, x: number) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - exp(-k * dt))
export const wrapA = (a: number) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a }
export const rand = (a = 1, b?: number) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]
/** Damped spring. */
export class Spring { v = 0; constructor(public x = 0, public k = 160, public c = 14) {} to(t: number, dt: number) { const n = max(1, Math.ceil(dt / 0.012)); for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * dt / n; this.x += this.v * dt / n } return this.x } }
/** Bad reception: three more tries before giving up. */
export async function again<T>(f: () => Promise<T>, tries = 3): Promise<T> { for (let i = 0; ; i++) try { return await f() } catch (e) { if (i >= tries) throw e; await new Promise((r) => setTimeout(r, 400 * 3 ** i)) } }
/** fetch() that treats 404 and friends as a failure. */
export const grab = (u: string) => again(async () => { const r = await fetch(u); if (!r.ok) throw Error(r.status + ' ' + u); return r })
