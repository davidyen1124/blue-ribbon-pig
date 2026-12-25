// Effects (CC0 recordings), music (ACE-Step, made on our own computer) and voices (ElevenLabs). A name picks one of its takes.
import { url } from './look'
import VOICE from './voice.json'
interface Clip { file: string; dur?: number; loop?: [number, number] }
interface PlayOpts { v?: number; r?: number; x?: number; delay?: number }
type Loop = { src: AudioBufferSourceNode; g: GainNode; name: string }
export const LINES = VOICE as Record<string, { w: string; t: string; d: number }>
const rnd = (a: number, b: number) => a + Math.random() * (b - a), base = () => url('audio/')
const MUSIC = 0.34, FX = 0.8
export class Sound {
  ctx: AudioContext | null = null; on = true; private master!: GainNode; private fx!: GainNode; private mus!: GainNode; private talk!: GainNode
  private idx: Record<string, Clip> = {}; private takes = new Map<string, string[]>(); private buf = new Map<string, AudioBuffer>(); private last = new Map<string, number>(); private lastTake = new Map<string, number>()
  private data = new Map<string, Promise<ArrayBuffer | null>>(); private loops = new Map<string, Loop>(); private music?: Loop; private want = ''; private suspect = 0; private rebuilt = 0; private at = 0
  private env = new Map<string, Float32Array>(); private saying?: { id: string; src: AudioBufferSourceNode; t0: number; g: GainNode }
  constructor() {
    const act = () => this.wake(); for (const e of ['touchend', 'click', 'keydown', 'mousedown', 'pointerup']) window.addEventListener(e, act, { capture: true, passive: true })
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.ctx?.suspend().catch(() => {}); else { this.suspect = performance.now(); this.rebuilt = 0; if (this.on) void this.ctx?.resume().catch(() => {}) } })
    window.addEventListener('pagehide', () => void this.ctx?.suspend().catch(() => {}))
  }
  wake() {
    if (!this.on) return
    try { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'playback' } catch { /* older Safari */ }
    // after a tab switch iPhones can hand back a context whose clock no longer runs: make a new one
    if (this.ctx && this.suspect && performance.now() - this.suspect > 150 && this.rebuilt < 2 && (this.ctx.state !== 'running' || this.ctx.currentTime === this.at)) { this.rebuilt++; void this.ctx.close().catch(() => {}); this.ctx = null }
    if (!this.ctx) this.build(); const c = this.ctx!; if (c.state !== 'running') void c.resume().catch(() => {})
    this.at = c.currentTime; if (c.state === 'running' && performance.now() - this.suspect > 600) this.suspect = 0
  }
  private build() {
    const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' })); this.master = c.createGain(); this.master.gain.value = this.on ? 0.86 : 0
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16
    this.fx = c.createGain(); this.fx.gain.value = FX; this.mus = c.createGain(); this.mus.gain.value = MUSIC; this.talk = c.createGain(); this.talk.gain.value = 1.05; for (const n of [this.fx, this.mus, this.talk]) n.connect(comp); comp.connect(this.master); this.master.connect(c.destination)
    const old = [...this.loops.values()]; this.loops.clear(); this.music = undefined; for (const l of old) this.loop(l.name, l.g.gain.value); if (this.want) { const m = this.want; this.want = ''; this.song(m) }
    for (const n of this.data.keys()) void this.decode(n)
  }
  async index() { try { this.idx = await (await fetch(base() + 's/index.json')).json() } catch { return } for (const n of Object.keys(this.idx)) { const k = n.replace(/_\d+$/, ''); if (!this.takes.has(k)) this.takes.set(k, []); this.takes.get(k)!.push(n); if (k !== n && !this.takes.has(n)) this.takes.set(n, [n]) } for (const [k, f] of Object.entries(await (await fetch(base() + 'm/index.json')).json().catch(() => ({})) as Record<string, Clip>)) this.idx['m:' + k] = f }
  private file(n: string) { return n.startsWith('v:') ? `v/${n.slice(2)}.m4a` : n.startsWith('m:') ? 'm/' + this.idx[n]?.file : 's/' + this.idx[n]?.file }
  /** Fetches files; decoding waits for the first tap. */
  private get(n: string) { let p = this.data.get(n); if (!p) this.data.set(n, (p = fetch(base() + this.file(n)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null))); return p }
  private busy = new Map<string, Promise<void>>()
  private decode(n: string) {
    if (!this.ctx || this.buf.has(n)) return Promise.resolve(); let b = this.busy.get(n); if (b) return b
    b = (async () => { const d = await this.get(n); if (!d) { this.data.delete(n); return } try { const c = this.ctx!; const a = await c.decodeAudioData(d.slice(0)); this.buf.set(n, a); if (n.startsWith('v:')) this.env.set(n, envelope(a)); if ('m:' + this.want === n && !this.music) { const m = this.want; this.want = ''; this.song(m) } } catch { /* silent */ } })().finally(() => this.busy.delete(n)); this.busy.set(n, b); return b
  }
  async load(names: string[]) { await Promise.all(names.map(async (n) => { await this.get(n); await this.decode(n) })) }
  async allFx() { const q = Object.keys(this.idx).filter((n) => !n.startsWith('m:')); await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) await this.load([q.shift()!]) })) }
  toggle(on: boolean) { this.on = on; if (on) this.wake(); if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.86 : 0, this.ctx.currentTime, 0.03) }
  private take(name: string) { const t = this.takes.get(name); if (!t) return; let i = Math.floor(Math.random() * t.length); if (t.length > 1 && i === this.lastTake.get(name)) i = (i + 1) % t.length; this.lastTake.set(name, i); return t[i] }
  /** x −1…1 = left, right on the page. */
  play(name: string, o: PlayOpts = {}) {
    const c = this.ctx; if (!c || !this.on || c.state !== 'running') return 0; const now = c.currentTime; if (now - (this.last.get(name) ?? -9) < 0.045) return 0; this.last.set(name, now)
    const n = this.take(name), b = n && this.buf.get(n); if (!b) return 0
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = (o.r ?? 1) * rnd(0.96, 1.04); g.gain.value = o.v ?? 1; p.pan.value = Math.max(-0.6, Math.min(0.6, (o.x ?? 0) * 0.6)); s.connect(g).connect(p).connect(this.fx); s.start(now + (o.delay ?? 0)); return b.duration
  }
  loop(name: string, v: number, r = 1) {
    const c = this.ctx, l = this.loops.get(name); if (l) { if (!c) return; l.g.gain.setTargetAtTime(v, c.currentTime, 0.09); l.src.playbackRate.setTargetAtTime(r, c.currentTime, 0.1); if (v <= 0) { this.loops.delete(name); l.src.stop(c.currentTime + 0.5) } return }
    if (v <= 0 || !c) return; const n = this.take(name), b = n && this.buf.get(n); if (!b || !n) return
    const s = c.createBufferSource(), g = c.createGain(), q = this.idx[n].loop; s.buffer = b; s.loop = true; if (q) { s.loopStart = q[0]; s.loopEnd = q[1] } s.playbackRate.value = r; g.gain.value = 0; g.gain.setTargetAtTime(v, c.currentTime, 0.09); s.connect(g).connect(this.fx); s.start(0, q ? q[0] : 0); this.loops.set(name, { src: s, g, name })
  }
  stopLoops() { for (const n of [...this.loops.keys()]) this.loop(n, 0) }
  song(name: string, fade = 0.8) {
    if (this.want === name) return; this.want = name; const c = this.ctx; if (!c) return
    if (this.music) { const m = this.music; m.g.gain.setTargetAtTime(0, c.currentTime, fade / 3); m.src.stop(c.currentTime + fade * 2); this.music = undefined }
    if (!name) return; const b = this.buf.get('m:' + name); if (!b) { void this.load(['m:' + name]); return }
    const s = c.createBufferSource(), g = c.createGain(), q = this.idx['m:' + name]?.loop; s.buffer = b; s.loop = true; if (q) { s.loopStart = q[0]; s.loopEnd = q[1] } g.gain.value = 0; g.gain.setTargetAtTime(1, c.currentTime + 0.05, fade / 3); s.connect(g).connect(this.mus); s.start(); this.music = { src: s, g, name }
  }
  /** Music level for a moment: 1 normal. */
  level(v: number, secs = 0.3) { const c = this.ctx; if (c) this.mus.gain.setTargetAtTime(MUSIC * v, c.currentTime, secs) }
  /** Starts a line; returns how long it takes. Works silently too. */
  say(id: string) { this.hush(); const c = this.ctx, b = this.buf.get('v:' + id), d = LINES[id]?.d ?? 1.5; if (!c || !this.on || c.state !== 'running' || !b) return d; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.connect(g).connect(this.talk); s.start(); this.saying = { id, src: s, t0: c.currentTime, g }; this.mus.gain.setTargetAtTime(MUSIC * 0.5, c.currentTime, 0.08); this.mus.gain.setTargetAtTime(MUSIC, c.currentTime + b.duration + 0.2, 0.4); return b.duration }
  /** Loudness of the line right now, 0…1; null when nothing can be heard. */
  mouth() { const s = this.saying, c = this.ctx; if (!s || !c) return null; const e = this.env.get('v:' + s.id); if (!e) return null; const i = Math.floor((c.currentTime - s.t0) * 40); return i < e.length ? e[i] : 0 }
  hush() { const s = this.saying, c = this.ctx; if (s && c) { s.g.gain.setTargetAtTime(0, c.currentTime, 0.02); try { s.src.stop(c.currentTime + 0.12) } catch { /* over already */ } } this.saying = undefined }
}
/** 40 loudness values a second. */
function envelope(b: AudioBuffer) { const d = b.getChannelData(0), n = Math.floor(b.sampleRate / 40), o = new Float32Array(Math.ceil(d.length / n)); let top = 0.02; for (let i = 0; i < o.length; i++) { let s = 0; const e = Math.min(d.length, (i + 1) * n); for (let k = i * n; k < e; k += 3) s += d[k] * d[k]; o[i] = Math.sqrt(s / (n / 3)); top = Math.max(top, o[i]) } for (let i = 0; i < o.length; i++) o[i] = Math.min(1, Math.max(0, o[i] / top * 1.25 - 0.08)); return o }
export const S = new Sound()
