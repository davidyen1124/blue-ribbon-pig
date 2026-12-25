// Browsers build a shader the first time something is drawn, and the picture stops while they do. So one of every kind is drawn while the
// bar is still filling, and kept, so that closing a page never throws a shader away.
import { BoxGeometry, BufferAttribute, Group, Mesh, type Material } from 'three'
import { Actor } from './actor'
import { cardMesh } from './art'
import { letter } from './letters'
import { bodyMat, bodyUniforms, flatMat, liquidMat, type Lamp } from './look'
import { model } from './models'
import { X } from './stage'

const kept = new Group()
export async function warm(gl: import('three').WebGLRenderer, lamp: Lamp) {
  const box = new BoxGeometry(0.1, 0.1, 0.1); box.setAttribute('k', new BufferAttribute(new Float32Array(24), 1)); const u = bodyUniforms(), add = (m: Material) => { const x = new Mesh(box, m); kept.add(x) }
  const a = new Actor('pai', 0.2).wear('hat').wear('scarf').wear('ribbon'), w = new Actor('wolf', 0.2); kept.add(a.root, w.root)
  const p = model('platter').parts[0]; for (const outline of [false, true]) kept.add(new Mesh(p.geo, bodyMat(u, { rigid: true, outline, gloss: 2 })))
  for (const o of [{}, { outline: true }, { side: 2 as const }, { side: 2 as const, gloss: 1 }]) add(flatMat('#ffffff', o)); for (const o of [{}, { alpha: 0.5 }]) add(liquidMat('#fff', '#ccc', o)); kept.add(cardMesh('cloud', 0.2).mesh, letter('W', '完', 0.2, '#fff'))
  X.scene.add(kept); kept.position.set(0, 0.3, 0); const back: (() => void)[] = []; X.scene.traverse((o) => { const f = o.frustumCulled, v = o.visible; o.frustumCulled = false; o.visible = true; back.push(() => { o.frustumCulled = f; o.visible = v }) })
  X.fx.puff(kept.position, 1); X.fx.drip(kept.position, '#fff'); X.fx.stars(kept.position, 1); X.fx.hearts(kept.position, 1); X.fx.feathers(kept.position, 1); X.fx.rain(kept.position, 1, 0.1, ['#fff']); X.fx.update(0.1)
  await gl.compileAsync(X.scene, X.eye); lamp.draw(gl, X.scene); gl.render(X.scene, X.eye); X.fx.clear(); back.forEach((f) => f()); kept.visible = false
}
