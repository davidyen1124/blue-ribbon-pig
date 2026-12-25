// Little scripts: a generator yields seconds to wait, a condition to wait for, or another script.
export type Co = Generator<number | (() => unknown) | Co, void, void>
interface Task { stack: Co[]; wait: number; until?: () => unknown }
export class Scripts {
  private list: Task[] = []
  run(g: Co) { const t: Task = { stack: [g], wait: 0 }; this.list.push(t); return t }
  stop() { this.list = [] }
  get busy() { return this.list.length > 0 }
  update(dt: number) {
    for (const t of [...this.list]) {
      if (!this.list.includes(t)) continue
      if (t.wait > 0) { t.wait -= dt; if (t.wait > 0) continue }
      if (t.until) { if (!t.until()) continue; t.until = undefined }
      for (let n = 0; n < 30; n++) {
        const g = t.stack[t.stack.length - 1]; if (!g) { this.list = this.list.filter((q) => q !== t); break }
        const r = g.next(); if (r.done) { t.stack.pop(); continue }
        const v = r.value; if (typeof v === 'number') { t.wait = v; break } if (typeof v === 'function') { if (!v()) { t.until = v; break } } else t.stack.push(v)
      }
    }
  }
}
