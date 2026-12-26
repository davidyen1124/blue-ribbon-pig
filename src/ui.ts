// Words on top of the picture: the paper strip, the balloons, the paper tags, the page buttons.
import type { Vector3 } from 'three'
import { X } from './stage'
import { clamp } from './util'
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
/** Lines break after commas and full stops first, and inside a clause only when they must. */
const words = (el: Element, t: string) => el.replaceChildren(...(t.match(/[^，。！？…：；]+[，。！？…：；]*|[，。！？…：；]+/g) ?? [t]).map((x) => { const s = document.createElement('span'); s.textContent = x; return s }))
interface Pin { el: HTMLElement; at: () => Vector3 }
export class UI {
  cap = $('cap'); private bal = $('bal'); private tags = $('tags'); next = $<HTMLButtonElement>('next'); prev = $<HTMLButtonElement>('prev'); snd = $<HTMLButtonElement>('snd'); private now: { top: () => Vector3; mouth: () => Vector3; under?: () => Vector3 } | null = null; private pins: Pin[] = []; private capT = ''
  narrate(t: string) { if (t === this.capT) return; this.capT = t; const p = document.createElement('p'); words(p, t); this.cap.replaceChildren(p); this.cap.hidden = !t }
  /** A balloon is put in place once and stays there. */
  balloon(t: string, top: () => Vector3, mouth: () => Vector3, shout = false, under?: () => Vector3) {
    const b = this.bal; b.hidden = false; b.className = shout ? 'shout' : ''; words(b.firstElementChild!, t); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; this.now = { top, mouth, under }; this.seat(); return ++this.no
  }
  private no = 0
  /** Takes the balloon away, unless somebody else is talking by now. */
  unballoon(n = this.no) { if (n !== this.no) return; this.bal.hidden = true; this.now = null }
  private seat() {
    const n = this.now; if (!n) return; const b = this.bal, W = innerWidth, H = this.seen(), m = 10, sL = this.safe('l'), sR = this.safe('r'), sT = this.safe('t'); b.style.left = b.style.top = '0px'; const w = b.offsetWidth, h = b.offsetHeight, a = X.cam.project(n.top()), c = X.cam.project(n.mouth()), low = H - this.bottom() - 6
    let x = clamp(a.x - w / 2, m + sL, W - m - sR - w), y = a.y - h - 20; const minY = m + sT
    b.classList.remove('l', 'r', 'u')
    if (n.under) { const u = X.cam.project(n.under()); x = clamp(u.x - w / 2, m + sL, W - m - sR - w); y = u.y + 16; if (this.pins.some((p) => p.el.offsetTop < y + h + 4 && p.el.offsetTop + p.el.offsetHeight > y)) { x = Math.min(c.x + Math.abs(u.y - c.y) * 1.5 + 24, W - m - sR - w); y = c.y - h / 2; b.classList.add('r'); b.style.setProperty('--t', h / 2 + 'px') } else { b.classList.add('u'); b.style.setProperty('--t', clamp(u.x - x, 26, w - 26) + 'px') } } else
    if (y < minY) { // no room above: beside the head
      const R = a.x < W / 2, half = Math.max(40, Math.abs(c.y - a.y) * 1.1); y = clamp(c.y - h * 0.6, minY, low - h); x = R ? Math.min(c.x + half + 14, W - m - sR - w) : Math.max(c.x - half - 14 - w, m + sL); if (R ? x > c.x + 14 : x + w < c.x - 14) { b.classList.add(R ? 'r' : 'l'); b.style.setProperty('--t', clamp(c.y - y, 18, h - 18) + 'px') } else { x = clamp(a.x - w / 2, m + sL, W - m - sR - w); y = minY; b.style.setProperty('--t', clamp(c.x - x, 26, w - 26) + 'px') }
    } else { y = Math.min(y, low - h); b.style.setProperty('--t', clamp(c.x - x, 26, w - 26) + 'px') }
    const s = this.snd, sl = s.offsetLeft - 8, sb = s.offsetTop + s.offsetHeight + 6; if (x + w > sl && y < sb) { if (sl - w > m + sL && c.x < sl - 30) { x = sl - w; b.style.setProperty('--t', clamp(c.x - x, 26, w - 26) + 'px') } else y = sb }
    b.style.left = Math.round(x) + 'px'; b.style.top = Math.round(y) + 'px'
  }
  /** Height of the picture that is not behind Safari's bars. */
  seen() { return Math.min(document.getElementById('c')!.clientHeight, innerHeight) }
  safe(s: 'l' | 'r' | 't' | 'b') { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s' + s)) || 0 }
  /** Height of the strip and the buttons. */
  bottom() { return document.getElementById('foot')!.offsetHeight }
  tag(label: string, at: () => Vector3, go: () => void, big = false) {
    const b = document.createElement('button'); b.className = 'tag' + (big ? ' big' : ''); b.innerHTML = '<i></i><span></span>'; b.lastElementChild!.textContent = label; b.style.setProperty('--r', (Math.random() * 6 - 3).toFixed(1) + 'deg'); let used = false; b.onclick = (e) => { e.stopPropagation(); if (used) return; used = true; b.classList.add('hit'); go() }; const pin = { el: b, at }; this.pins.push(pin); this.tags.append(b); this.put(pin);
    return () => { this.pins = this.pins.filter((p) => p !== pin); b.classList.add('off'); b.disabled = true; setTimeout(() => b.remove(), 260) }
  }
  /** As near to its thing as the other tags, the balloon and the sound button allow. */
  private put(p: Pin) {
    const W = innerWidth, H = this.seen(), q = X.cam.project(p.at()), w = p.el.offsetWidth, h = p.el.offsetHeight, g = 7, x0 = 8 + this.safe('l'), x1 = W - 8 - this.safe('r') - w, y0 = 8 + this.safe('t'), y1 = H - this.bottom() - h - 6, x = clamp(q.x - w / 2, x0, x1), y = clamp(q.y - h / 2, y0, y1)
    const box = (e: HTMLElement) => ({ l: e.offsetLeft - g, r: e.offsetLeft + e.offsetWidth + g, t: e.offsetTop - g, b: e.offsetTop + e.offsetHeight + g }), O = [...this.pins.filter((o) => o !== p).map((o) => box(o.el)), box(this.snd), ...(this.bal.hidden ? [] : [box(this.bal)])], hit = (x: number, y: number) => O.some((o) => x < o.r && x + w > o.l && y < o.b && y + h > o.t)
    let best = [x, y], far = hit(x, y) ? 1e9 : 0; if (far) { const xs = [x, ...O.flatMap((o) => [o.l - w, o.r])], ys = [y, ...O.flatMap((o) => [o.t - h, o.b])]; for (const a of xs) for (const b of ys) { const d = Math.hypot(a - x, b - y); if (d < far && a >= x0 && a <= x1 && b >= y0 && b <= y1 && !hit(a, b)) { far = d; best = [a, b] } } }
    p.el.style.left = Math.round(best[0]) + 'px'; p.el.style.top = Math.round(best[1]) + 'px'
  }
  /** After the window changed. */
  again() { const n = this.now; if (n?.under) this.bal.hidden = true; else this.seat(); for (const p of this.pins) this.put(p); if (n?.under) { this.bal.hidden = false; this.seat() } }
  /** The reader wants to go on too early: the tags to press jump, else whatever is being said. */
  nudge() { const t = this.pins.map((p) => p.el), l = t.length ? t : [this.bal, this.cap].filter((e) => !e.hidden).slice(0, 1); for (const e of l) e.animate({ translate: ['0 0', '-10px 0', '9px 0', '-7px 0', '5px 0', '0 0'] }, 420); return l.length > 0 }
  clear() { this.unballoon(); for (const p of this.pins) p.el.remove(); this.pins = []; this.narrate('') }
}
