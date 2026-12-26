// Pages 7 to 12.
import { Group, Quaternion, Vector3 } from 'three'
import { Actor } from './actor'
import { TOP } from './book'
import type { Co } from './co'
import { letter, letterWidth } from './letters'
import { during, ruler, sky, type Scene } from './scenes1'
import { S } from './sound'
import { X, type Stage } from './stage'
import { clamp, damp, lerp, pick, rand, Spring, ss } from './util'
const { sin, cos, PI, abs, max, min, exp } = Math
const V = (x: number, y: number, z: number) => new Vector3(x, y, z), warm = (s: Stage, r: number, g: number, b: number) => s.tint.setRGB(r, g, b)
const talking = () => X.t < X.sayEnd
const CRUMBS = ['#e0a04c', '#c98534', '#f0bd6c', '#b8742a'], CONF = ['#ffcf2e', '#ef5a4c', '#4fb3e8', '#7ac25a', '#ffffff']
/** Flour, egg, breadcrumbs: the same three steps for whoever is next. */
function* flour(s: Stage, a: Actor): Co { S.play('flour_poof'); for (let i = 0; i < 4; i++) { X.fx.puff(s.at(a.pos.x + rand(-0.08, 0.08), 0.2 + rand(0, 0.25), a.pos.z + 0.06), 6, 0.07, '#ffffff', 0.5, 1); a.coat('flour', (i + 1) / 4); a.thump(1.5); yield 0.09 } a.flash('#ffffff', 0.9) }
function* crumbs(s: Stage, a: Actor): Co { S.play('breadcrumbs'); s.par(during(s, 0.9, () => { if (rand() < 0.8) X.fx.rain(s.at(a.pos.x, 0.62, a.pos.z + 0.03), 6, 0.14, CRUMBS, 0.01, 0.4, 1.4) })); for (let i = 0; i < 6; i++) { a.coat('crumb', (i + 1) / 6); a.jiggle(rand(-3, 3), 2); yield 0.12 } S.play('crunch') }

// ───────── 7: relax
const spa: Scene = {
  title: '放鬆一下', art: ['c-spa', 'c-steam'], music: 'home', build(s) {
    warm(s, 1.03, 0.99, 0.95); s.card('spa', 0, -0.45, 1.66); const st = s.card('steam', 0.05, -0.36, 1.1); s.tick((_, t) => { st.bend = 0.12 * sin(t * 0.9) })
    const P = s.actor('pai', -0.5, 0.1, { yaw: 0.2, face: 'happy' }), W = s.actor('wolf', 0.3, -0.24, { s: 0.42, wear: 'hat stache', yaw: -0.3, face: 'smug' }), bl = s.prop('bowl', -0.03, 0.06, 0.64), eggs = s.liquid(bl, 0.385, 0.26, '#ffd24a', '#f0a81e', 0.15), du = s.prop('duck', 0.07, 0.12, 0.28, { y: 0.17 }), pl = s.prop('plate', 0.62, 0.1, 0.46); void eggs; P.glaze(0.45); s.lines.set(P, ['x1', 'x2']).set(W, ['x9', 'x10'])
    const heap = s.blot(0.62, 0.1, 0.19, '#e0a04c', '#b8742a'); heap.item.mount.visible = true; heap.mesh.position.y = 0.04; const bag = s.prop('flour', -0.82, 0.0, 0.62), sl = [s.prop('lemon', -0.78, 0.25, 0.3), s.prop('timer', 0.9, 0.27, 0.36)]; void sl; void pl
    const hm = s.prop('ham', 0, 0, 0.7), ch = s.prop('cheese', 0, 0, 0.72); for (const q of [hm, ch]) { q.item.free = true; q.visible = false } s.tick((_, t) => { du.position.y = 0.17 + 0.006 * sin(t * 3); du.rotation.z = 0.1 * sin(t * 2) })
    s.par((function* (): Co {
      yield 0.3; s.look(W, [P]); yield s.say('n7a'); s.shot({ near: 1.32 }); s.look(P, [W])
      yield s.tag('敷臉', { at: () => V(-0.72, 0.44, 0.06) }); s.par(s.say('w7a', W, { face: 'happy', pose: 'spread' })); yield during(s, 0.4, (k) => { bag.item.x = lerp(-0.82, -0.62, k); bag.position.y = 0.6 * k; bag.rotation.z = -2.2 * ss(0.4, 1, k) }); P.mood('bliss'); yield flour(s, P); yield during(s, 0.35, (k) => { bag.item.x = lerp(-0.62, -0.82, k); bag.position.y = 0.6 * (1 - k); bag.rotation.z = -2.2 * (1 - k) }); yield () => !talking(); yield 0.3
      yield s.tag('泡澡', { at: () => V(-0.03, 0.4, 0.1) }); s.par(s.say('w7b', W, { face: 'happy' })); P.mood('happy'); yield s.leap(P, -0.05, 0.03, 0.4, 0.55, 0.06); S.play('egg_land'); S.play('bath_plop', { v: 0.6 }); X.fx.drops(s.at(-0.03, 0.22, 0.06), 18, '#ffcf3a', 0.013, 1.1); P.coat('egg', 1); P.mood('bliss'); P.pose = 'spread'; for (let i = 0; i < 6; i++) { X.fx.bubbles(s.at(-0.03, 0.22, 0.08), 2, 0.14); yield 0.16 } yield () => !talking(); yield 0.3
      yield s.tag('去角質', { at: () => V(0.62, 0.3, 0.14) }); s.par(s.say('w7c', W, { face: 'greedy' })); P.pose = 'none'; yield s.leap(P, 0.62, 0.09, 0.36, 0.5, 0.03); yield crumbs(s, P); yield () => !talking(); P.mood('bliss'); S.play('gulp'); W.mood('greedy'); yield 0.3
      s.shot({ x: 0.3, near: 1.3 }); yield s.say('p7a', P, { face: 'bliss', pose: 'relax' }); W.yaw = 0.4; s.look(P, [W]); s.look(W, [P]); yield s.say('w7d', W, { face: 'happy', pose: 'wave' }); P.mood('happy'); P.face('joy', 2.2); yield 1.1
      const drop = function* (q: typeof hm, y: number): Co { q.visible = true; q.item.x = P.pos.x; q.item.z = P.pos.z; yield during(s, 0.4, (k) => { q.position.y = TOP + lerp(1.4, y, k * k) }); P.thump(7); S.play('slap'); P.face('shock', 1.1) }
      s.par(s.say('n7b')); yield 0.55; yield drop(hm, 0.41); yield 1.25; yield drop(ch, 0.43); yield () => !talking(); s.look(X.cam.pos); P.mood('flatly'); W.mood('innocent'); S.play('record_scratch'); yield 0.8; s.par(s.say('n7c')); yield during(s, 0.8, (k) => { for (const q of [hm, ch]) { q.position.y = TOP + 0.42 + k * k * 1.2; q.rotation.y += 0.1 } }); hm.visible = ch.visible = false; yield () => !talking(); s.look(null); P.mood('happy'); s.shot()
    })())
  },
}
// ───────── 8: the final exam
const exam: Scene = {
  title: '畢業考', ink: ['#ffcf2e', '#3a1016'], art: ['c-stove', 'c-flames'], music: 'chase', build(s) {
    warm(s, 1.05, 0.86, 0.78); s.day = 0.92; s.glowAt.set(0.2, 0.35, 0.05, 3); s.glow.setRGB(0.75, 0.32, 0.06); s.card('stove', 0, -0.46, 1.6); const fl = [s.card('flames', 0.2, -0.36, 1.05), s.card('flames', 0.16, 0.06, 0.6, { fall: -1 })]; fl.forEach((c, i) => { c.look.uLit.value = 0.9; s.tick((_, t) => { c.bend = 0.5 * sin(t * 7 + i * 2) + 0.3 * sin(t * 11) }) })
    const wk = s.prop('wok', 0.16, -0.13, 0.56), oil = s.liquid(wk, 0.665, 0.36, '#f0a020', '#c96a10', 0.9), pk = s.prop('plank', -0.54, -0.06, 0.62, { yaw: PI / 2 }), P = s.actor('pai', -0.48, -0.06, { yaw: 1, face: 'happy' }), W = s.actor('wolf', 0.64, -0.22, { s: 0.43, wear: 'hat stache', yaw: -0.5, face: 'happy' }); void pk; oil.material.uniforms.uWave.value = 0.012; const ph = 0.64 * 0.62; P.pos.y = ph; P.coat('crumb', 1)
    const fk = s.prop('fork', 0.62, -0.2, 0.42), kn = s.prop('knife', 0.62, -0.2, 0.42), G = s.actor('gong', -1.3, 0.28, { yaw: 1.2, face: 'scared' }), gi = s.of(G); gi.later(); let armed = false; s.lines.set(W, ['x10']).set(P, ['x2'])
    s.tick((dt, t) => { if (rand() < dt * 12) X.fx.bubbles(s.at(0.16, 0.22, -0.13), 1, 0.27, ['#ffd98a', '#ffb84a', '#fff0c0']); if (rand() < dt * 5) X.fx.steam(s.at(rand(-0.1, 0.42), 0.27, -0.13), 0.04, '#fff0d8'); W.hands = armed ? [V(0.36, 0.95 + 0.03 * sin(t * 9), 0.2), V(-0.36, 0.95 - 0.03 * sin(t * 9), 0.2)] : [null, null]; for (const [q, k] of [[fk, 0], [kn, 1]] as const) { q.visible = armed; const p = W.handAt(k, V(0, 0, 0)); q.item.x = p.x; q.item.z = p.z + 0.012; q.position.y = p.y - TOP - 0.06 } })
    s.leave = () => { S.loop('oil_boil_loop', 0); X.now(false); W.mood('shock'); s.halt(W); W.pose = 'panic'; armed = false; S.say('w8c'); X.ui.balloon('等一下，不要翻！', () => W.topWorld(V(0, 0, 0)), () => W.mouthWorld(V(0, 0, 0)), true); setTimeout(() => X.ui.unballoon(), 900) }
    s.par((function* (): Co {
      S.loop('oil_boil_loop', 0.4); yield 0.3; yield s.say('n8a'); s.shot({ x: 0.03, near: 1.34 }); s.look(W, [P]); s.look(P, [W]); yield s.say('p8a', P, { face: 'happy', pose: 'wave' }); armed = true; S.play('cutlery'); W.mood('greedy'); yield s.say('w8a', W, { face: 'greedy' }); P.yaw = 1.5; s.par(s.walk(P, -0.36, -0.06, 0.14)); S.play('boing', { v: 0.5 }); yield 0.5
      gi.up = true; G.pos.x = -0.97; S.play('skid'); yield s.walk(G, -0.62, 0.27, 0.8); G.yaw = 0.9; s.look(G, [P]); yield s.say('o8', G, { face: 'scared', pose: 'panic', shout: true })
      s.halt(P); P.yaw = 0.1; P.mood('flatly'); S.song(''); S.loop('oil_boil_loop', 0.15); s.shot({ x: -0.28, near: 1.3, ease: 1.6 }); s.look(X.cam.pos, [P]); yield 0.9; yield s.say('p8b', P, { face: 'worry', pose: 'chin' }); yield 0.45; yield s.say('n8b'); P.mood('shock'); yield 0.7
      s.shot({ x: 0.05, near: 1.3, ease: 6 }); S.song('chase'); S.loop('oil_boil_loop', 0.55); W.mood('rage'); X.cam.shake(0.8); s.glow.setRGB(1.3, 0.45, 0.08); s.par(s.say('w8b', W, { face: 'rage', shout: true })); S.play('growl'); yield 0.8; P.mood('scared'); P.pose = 'panic'; s.look(W, [P]); X.now(true); yield s.say('p8c', P, { face: 'scared', shout: true })
      let on = true; const old = s.leave!; s.leave = (d) => { on = false; old(d) }; s.par((function* (): Co { while (on) { yield s.leap(W, 0.34, 0.24, 0.25, 0.5); S.play('growl'); X.cam.shake(0.5); yield s.leap(W, -0.08, 0.26, 0.2, 0.45); yield s.leap(P, -0.6, -0.06, 0.3, 0.4, ph); S.play('piglet_squeal'); W.thump(5); yield 0.5; yield s.leap(P, -0.4, -0.06, 0.25, 0.4, ph); yield s.leap(W, 0.45, 0.2, 0.3, 0.5); yield 0.7 } })()); yield 2.6; yield s.say('p8d', P, { face: 'scared', shout: true }); yield 14; yield s.say('p8d', P, { face: 'scared', shout: true })
    })())
  },
}
// ───────── 9: thin
const thin: Scene = {
  title: '薄片', art: [], music: 'home', build(s) {
    warm(s, 1, 1, 0.97); const W = s.actor('wolf', 0.02, 0.02, { s: 0.44, wear: 'hat stache', face: 'dizzy' }), P = s.actor('pai', -0.44, 0.12, { yaw: 0.4, face: 'happy' }), fan = s.prop('fan', -0.78, -0.1, 0.66, { yaw: 0.95 }), pump = s.prop('pump', 0.5, 0.12, 0.62); P.coat('crumb', 0.35); W.flat = 1; s.lines.set(P, ['x1', 'x2']).set(W, ['x10'])
    s.top = 0.95; const lie = { v: 1 }, wind = { v: 0 }; P.pos.y = 1.6; P.grounded = false; P.root.visible = pump.visible = false; let blown = false
    s.tick((dt, t) => { if (!blown) { W.pitch = -PI / 2 * lie.v + wind.v * 0.35 * sin(t * 13); W.pos.y = lie.v * 0.02 } fan.turn!.rotation.z += dt * wind.v * 26; if (wind.v > 0.1) { if (rand() < dt * 14) X.fx.puff(s.at(-0.6, 0.4 + rand(-0.1, 0.1), rand(-0.05, 0.1)), 1, 0.016, '#eaf6ff', 0.1, 0.5, 0); W.shake = wind.v } })
    s.leave = () => S.loop('fan_loop', 0)
    s.par((function* (): Co {
      yield 0.2; P.root.visible = true; S.play('cartoon_fall'); yield during(s, 0.5, (k) => { P.pos.y = 1.6 * (1 - k * k) }); P.grounded = true; P.thump(9); S.play('thud'); X.fx.puff(s.at(-0.44, 0.03, 0.12), 8, 0.035, '#fff4dc', 0.5, 0.6, 0.1); P.face('dizzy', 0.9); s.look(W, [P]); yield s.say('n9a')
      s.shot({ near: 1.3 }); S.play('paper_wobble'); yield during(s, 0.9, (k) => { lie.v = 1 - ss(0, 1, k); W.shake = 1 }); W.mood('worry'); yield s.say('w9a', W, { face: 'shock', pose: 'spread' }); s.look(P, [W]); yield s.say('p9a', P, { face: 'smug', pose: 'point' })
      yield s.tag('開電風扇', { at: () => V(-0.72, 0.2, 0.06), big: true }); S.play('fan_click'); S.loop('fan_loop', 0.6); W.mood('scared'); W.pose = 'up'; yield during(s, 1.5, (k) => { wind.v = k * k; W.roll = -0.35 * k * k }); S.play('paper_wobble'); blown = true; S.play('whoosh'); S.play('cartoon_fall')
      // he sails off the page and flat against the screen, right in front of the reader's eyes: one wolf, one flight
      const w0 = V(0, 0, 0), w1 = V(0, 0, 0), q0 = new Quaternion(), sc = V(0, 0, 0), hold = new Group(), GS = 0.2; const g = new Actor('wolf', 0.44); g.free = true; g.wear('hat').wear('stache'); g.flat = 1; g.mood('scared'); g.pose = 'up'; for (let i = 0; i < 50; i++) g.update(1 / 30)
      let fly = 0, gy = -0.09, slide = 0, gone = false, up0 = 0; W.root.updateWorldMatrix(true, false); W.root.matrixWorld.decompose(w0, q0, sc); up0 = sc.x; w0.add(w1.set(0, 0.5 * up0, 0).applyQuaternion(q0)); hold.add(g.root); X.scene.add(hold)
      const put = (dt: number) => { if (gone) return; const c = X.eye, k = ss(0, 1, fly); gy -= slide * dt; w1.set(0, gy + 0.004 * sin(X.t * 30) * min(1, slide * 6), -1).applyQuaternion(c.quaternion).add(c.position); hold.position.lerpVectors(w0, w1, k); hold.position.y += 0.35 * sin(k * PI); hold.quaternion.slerpQuaternions(q0, c.quaternion, k); const S = lerp(up0, GS, k); g.root.scale.setScalar(S); g.roll = 0.16 * k - PI * 2 * k; g.root.position.set(sin(g.roll) * 0.5 * S, -cos(g.roll) * 0.5 * S, 0); g.update(dt); if (gy < -0.8) { gone = true; hold.removeFromParent() } }
      s.leave = () => { S.loop('fan_loop', 0); hold.removeFromParent() }; put(0); W.root.visible = false; s.tick(put); yield during(s, 0.75, (k) => { fly = k }); fly = 1
      S.play('glass_smack'); X.cam.shake(1.2); s.boom('啪！', -0.35, 0.75, 0.15, 0.24, '#ff7a5a'); g.mood('dizzy'); g.pose = 'spread'; g.thump(4); P.pose = 'cheer'; P.mood('joy'); yield 1.1; S.play('glass_squeak'); slide = 0.16; yield 1.2; s.par(s.say('n9b')); g.pose = 'up'; slide = 0.32; yield 1.1; slide = 1.3; S.play('cartoon_fall', { v: 0.6 }); S.loop('fan_loop', 0); wind.v = 0; yield () => !talking() && gone
      // … and comes down again like any sheet of paper
      P.pose = 'none'; P.mood('happy'); s.look(P, [W]); W.root.scale.setScalar(0.44); W.pose = 'spread'; W.mood('dizzy'); W.pos.set(0.02, 1.7, 0.02); W.root.visible = true; S.play('paper_wobble'); yield during(s, 1.7, (k) => { const a = 1 - k; W.pos.set(0.02 + 0.3 * sin(k * PI * 3) * a, 1.7 * a, 0.02); W.roll = 0.55 * cos(k * PI * 3) * a; W.pitch = -0.5 * a }); W.roll = 0; blown = false; lie.v = 0; W.thump(3); S.play('plate', { v: 0.4 }); W.pose = 'hips'; W.mood('angry'); yield 0.5; pump.visible = true; S.play('popup'); s.look(P, [W]); yield s.say('w9b', W, { face: 'angry' })
      const fat = [0.03, 0.09, 0.17, 0.27]; for (let i = 0; i < 4; i++) { yield s.tag(i ? ['再打', '再來', '最後一下'][i - 1] : '打氣', { at: () => V(0.5, 0.5, 0.14), auto: 7 }); s.par(during(s, 0.4, (k) => { pump.turn!.position.y = 0.42 - 0.16 * sin(k * PI) })); S.play('pump'); yield 0.15; W.flat = 0; W.fat = fat[i]; W.fatHead = fat[i] * 0.55; W.thump(-4); S.play('stretch', { r: 1 + i * 0.12 }); W.mood((['o', 'worry', 'scared', 'shock'] as const)[i]); W.pose = i > 1 ? 'spread' : 'none'; if (i === 2) { s.par(s.say('w9c', W, { face: 'scared', shout: true })) } yield 0.35 }
      s.shot({ near: 1.36 }); W.tremble = 3; S.play('stretch', { r: 1.4 }); yield 1; S.play('balloon_fly'); W.tremble = 0; s.look(null); W.grounded = false; s.boom('噗～', 0.35, 0.8, 0.1, 0.22, '#ffd23a')
      yield during(s, 2.3, (k) => { const a = k * 15, r = 0.62 * (1 - 0.25 * k); W.pos.set(0.02 + sin(a) * r, 0.35 + 0.35 * sin(a * 0.7) + k * 0.55, 0.0 + cos(a) * 0.32 - 0.1); W.roll = -a * 1.4; W.fat = 0.27 * (1 - k); W.fatHead = 0.15 * (1 - k); if (rand() < 0.5) X.fx.puff(s.at(W.pos.x, W.pos.y + 0.1, W.pos.z), 1, 0.025, '#ffffff', 0.2, 0.5, 0) }); yield during(s, 0.45, (k) => { W.pos.y += 0.05; W.pos.z -= 0.02; W.root.scale.setScalar(0.44 * (1 - k * 0.75)) }); s.of(W).up = false; W.root.visible = false; S.play('sparkle'); X.fx.stars(s.at(0.1, 1.15, -0.4), 5, 0.03, 0.4); P.pose = 'wave'; yield 0.5; s.shot()
    })())
  },
}
// ───────── 10: by the recipe
const recipe: Scene = {
  title: '照食譜做', art: ['c-pantry'], music: 'chase', build(s) {
    warm(s, 1.03, 0.98, 0.9); s.card('pantry', -0.06, -0.45, 1.5); s.glowAt.set(0.5, 0.3, 0, 5); s.glow.setRGB(0.4, 0.18, 0.04); const wk = s.prop('wok', 0.52, -0.1, 0.5), oil = s.liquid(wk, 0.665, 0.36, '#f0a020', '#c96a10', 0.9); void oil
    const P = s.actor('pai', -0.6, 0.1, { yaw: 0.45, face: 'worry' }), Hn = s.actor('hen', 1.1, 0.25, { s: 0.4, yaw: -0.5, face: 'rage' }), W = s.actor('wolf', -0.14, 0.0, { s: 0.42, wear: 'hat stache', face: 'dizzy' }), wi = s.of(W), hi = s.of(Hn); wi.later(); hi.later(); P.coat('crumb', 0.2); s.lines.set(P, ['x1', 'x2']).set(Hn, ['x8']).set(W, ['x10'])
    s.leave = () => S.loop('oil_boil_loop', 0); s.tick((dt) => { if (rand() < dt * 7) X.fx.bubbles(s.at(0.52, 0.2, -0.1), 1, 0.22, ['#ffd98a', '#ffb84a', '#fff0c0']) })
    s.par((function* (): Co {
      S.loop('oil_boil_loop', 0.22); yield 0.25; S.play('cartoon_fall'); wi.up = true; W.grounded = false; yield during(s, 0.55, (k) => { W.pos.y = 1.7 * (1 - k * k); W.roll = (1 - k) * 5 }); W.roll = 0; W.grounded = true; W.thump(12); S.play('thud'); S.play('crash', { v: 0.6 }); X.cam.shake(0.7); X.fx.puff(s.at(-0.14, 0.04, 0.05), 12, 0.05, '#f4e4c4', 0.8, 0.7, 0.1)
      yield s.say('n10a'); hi.up = true; Hn.pos.x = 0.95; S.play('door_shut'); S.play('cluck'); yield s.walk(Hn, 0.21, 0.19, 0.9); Hn.yaw = -0.6; s.shot({ near: 1.34 }); Hn.hop(1.3); S.play('hen_scream'); X.fx.feathers(s.at(0.21, 0.3, 0.19), 12); yield s.say('h10a', Hn, { face: 'rage', pose: 'panic', shout: true })
      s.look(Hn, [P, W]); yield s.say('p10a', P, { face: 'scared', pose: 'point' }); W.mood('worry'); s.look(W, [Hn, P]); Hn.mood('angry'); s.look(Hn, [W]); yield s.say('w10a', W, { face: 'worry', pose: 'spread' }); S.play('growl', { r: 1.6, v: 0.4 })
      yield s.tag('敷臉', { at: () => V(-0.14, 0.92, 0.05) }); s.par(s.say('p10b', P, { face: 'joy', pose: 'up', shout: true })); yield flour(s, W); W.face('eww', 1); yield () => !talking()
      yield s.tag('泡澡', { at: () => V(-0.14, 0.92, 0.05) }); s.par(s.say('p10c', P, { face: 'joy', pose: 'up', shout: true })); const bw = s.prop('bowl', -0.14, 0.0, 0.5); bw.item.free = true; S.play('whoosh'); yield during(s, 0.35, (k) => { bw.position.y = lerp(1.5, 0.78, k); bw.rotation.z = PI * ss(0.5, 1, k) }); S.play('egg_land'); S.play('splash', { v: 0.6 }); W.coat('egg', 1); W.thump(8); W.face('strain', 1.2); X.fx.drops(s.at(-0.14, 0.66, 0.05), 26, '#ffcf3a', 0.014, 0.9); s.par(during(s, 0.8, (k) => { bw.position.y = 0.78 + 0.5 * k * (1 - k) * 2 - k * 1.2; bw.item.x = -0.14 - k * 0.7; bw.rotation.z = PI + k * 5; if (k >= 1) bw.visible = false })); yield () => !talking()
      yield s.tag('去角質', { at: () => V(-0.14, 0.92, 0.05) }); s.par(s.say('p10d', P, { face: 'joy', pose: 'up', shout: true })); yield crumbs(s, W); W.mood('worry'); yield () => !talking(); s.look(null, [W]); yield s.say('w10b', W, { face: 'worry', pose: 'pray' })
      yield s.say('n10b'); s.look(Hn, [P]); yield s.tag('下鍋', { at: () => V(0.52, 0.46, -0.04), big: true })
      s.par(s.leap(Hn, 0.08, 0.1, 0.32, 0.34)); yield 0.28; S.play('bonk'); S.play('hen_scream', { v: 0.6 }); s.boom('砰！', 0.02, 0.5, 0.2, 0.2, '#ff7a5a'); X.cam.shake(0.9); W.mood('shock'); X.fx.feathers(s.at(0.1, 0.3, 0.1), 8); s.par(during(s, 0.7, (k) => { W.roll = -k * PI * 2 })); yield s.leap(W, 0.52, -0.1, 0.62, 0.7, -0.1); W.roll = 0; S.play('oil_drop_in'); s.boom('滋～', 0.5, 0.75, 0.05, 0.22, '#ffb020', 1.3); X.cam.shake(0.8); X.fx.drops(s.at(0.52, 0.3, -0.05), 34, '#f0a020', 0.013, 1.5); for (let i = 0; i < 5; i++) X.fx.puff(s.at(0.52, 0.3, -0.05), 5, 0.06, '#fff2dc', 0.5, 1.3, 0.6); S.loop('oil_boil_loop', 0.6); s.tick((_, t) => { W.pos.y = -0.1 + 0.012 * sin(t * 5); W.roll = 0.06 * sin(t * 2.2) }); W.pose = 'panic'; yield 1.4
      for (let i = 0; i < 10; i++) { W.glaze(i / 10 * 0.75, '#b8641e'); yield 0.09 } W.mood('bliss'); W.pose = 'relax'; S.loop('oil_boil_loop', 0.3); s.shot({ x: 0.34, near: 1.3 }); yield 0.5; yield s.say('w10c', W, { face: 'bliss' }); Hn.mood('smug'); Hn.pose = 'hips'; P.pose = 'cheer'; P.mood('joy'); S.play('timer_ding'); yield 0.6; s.shot()
    })()); void cos; void clamp
  },
}
// ───────── 11: grand opening
const shop: Scene = {
  title: '新店開幕', art: ['c-shop', 'c-skyline', 'c-lanterns', 'c-flames'], music: 'party', build(s) {
    warm(s, 0.98, 0.9, 1.04); s.day = 0.95; s.glowAt.set(0, 0.6, -0.2, 2.4); s.glow.setRGB(0.45, 0.25, 0.08); s.card('skyline', 0, -0.485, 1.96); const sh = s.card('shop', 0, -0.4, 1.02); s.card('lanterns', 0, -0.465, 1.92); void sh
    const sign: Group[] = []; [...'藍帶狼排'].forEach((ch, i) => { const w = letterWidth('T', ch, 0.105) * 1.02, x = (i - 1.5) * w, q = letter('T', ch, 0.105, '#ffd23a', '#14285e', 1), it = s.item(x, -0.385, 0.66, q); it.hinge = 1; q.position.y = 0.424; q.position.z = 0.012; sign.push(q) })
    s.prop('table', 0, 0.02, 0.66); const top = 0.378 * 0.66, pl = s.prop('plate', 0, 0.02, 0.5, { y: top }), W = s.actor('wolf', 0, 0.02, { s: 0.31, face: 'bliss' }); void pl; W.coat('crumb', 1); W.glaze(0.55, '#b8641e'); W.pose = 'hips'; s.prop('lemon', 0.2, 0.13, 0.22, { y: top + 0.03 }); s.prop('parsley', -0.2, 0.13, 0.34, { y: top + 0.03 })
    // the cutlet lies on the plate on his side, like the girl on a calendar. We always see his face
    const flip = { k: 0, up: 0 }; s.tick(() => { const k = flip.k; W.pitch = -0.42 - PI * 2 * k; W.roll = PI / 2; W.neck.set(0.2, 0, -1.05); W.pos.set(0.19, top + 0.11 + flip.up, 0.0) })
    const P = s.actor('pai', -0.44, 0.12, { yaw: 0.3, wear: 'hat ribbon', face: 'joy' }), M = s.actor('mama', 0.47, 0.03, { yaw: -0.35 }), xi = s.actor('xiang', -0.86, -0.12, { yaw: 0.4, s: 0.34, face: 'happy' }), go = s.actor('gong', 0.75, 0.2, { yaw: -0.4, s: 0.32, face: 'happy' }), so = s.actor('song', -0.74, 0.2, { yaw: 0.4, s: 0.32, face: 'happy' }), xu = s.actor('xue', 0.86, -0.14, { yaw: -0.4, s: 0.34, face: 'flatly' }), A = s.actor('agong', 0.47, 0.32, { s: 0.22, yaw: -0.2, face: 'angry' }); s.of(A).later(); s.lines.set(P, ['x1', 'x2']).set(M, ['x7']).set(xi, ['x3', 'x14']).set(go, ['x4']).set(so, ['x5']).set(xu, ['x6']).set(A, ['x13']).set(W, ['x10'])
    const kids = [xi, go, so, xu]
    s.par((function* (): Co {
      yield 0.25; S.play('fanfare'); X.fx.rain(s.at(0, 1, 0.1), 70, 0.8, CONF, 0.01, 0.3, 2.8); S.play('cheer', { v: 0.6 }); for (const a of [...kids, P]) { a.pose = 'cheer'; a.hop(rand(0.6, 1.1)) } yield 0.8; yield s.say('n11a'); for (const a of [...kids, P]) a.pose = 'none'; P.pose = 'hips'; sign.forEach((q, i) => s.par((function* (): Co { yield i * 0.12; S.play('letter_pop'); yield during(s, 0.35, (k) => q.scale.setScalar(0.105 * (1 + 0.6 * sin(k * PI)))) })())); S.play('neon_on', { v: 0.5 }); s.shot({ near: 1.3 }); yield s.say('n11b')
      s.shot({ x: 0.02, near: 1.3 }); s.look(W, [P, M]); W.mood('innocent'); yield s.say('w11a', W, { face: 'innocent' }); yield s.tag('翻面', { at: () => V(0, 0.1, 0.17), big: true }); S.play('egg_flip'); W.mood('shock'); yield during(s, 0.8, (k) => { flip.up = 1.5 * k * (1 - k); flip.k = k }); flip.up = 0; W.pose = 'relax'; S.play('egg_land', { v: 0.7 }); S.play('sizzle_loop', { v: 0.3 }); W.thump(6); X.fx.rain(s.at(0, top + 0.15, 0.06), 16, 0.2, CRUMBS, 0.008, 0.2, 1); W.mood('bliss'); yield 0.35; yield s.say('w11b', W, { face: 'bliss' })
      s.shot({ x: 0.02, near: 1.3 }); s.par(s.say('n11c')); yield 0.98; for (let i = 0; i < 5; i++) { const st = s.prop('star', -0.3 + i * 0.15, -0.33, 0.34, { y: 0.735 - abs(i - 2) * 0.025 }), sp = new Spring(0, 260, 11); st.scale.setScalar(0.001); s.tick((dt, t) => { st.scale.setScalar(max(0.001, sp.to(1, dt) * (i === 4 ? 0.32 : 0.36))); st.rotation.y = 0.35 * sin(t * 2 + i) }); S.play('star_ding_' + (i + 1), { v: i === 4 ? 0.75 : 0.45 }); yield 0.2 } yield () => !talking(); yield 0.3
      s.of(A).pop(); S.play('plate'); s.look(A, [P, M, ...kids]); yield 0.3; yield s.say('a11', A, { face: 'angry' }); M.pose = 'chin'; S.play('crunch'); M.thump(3); X.fx.rain(s.at(0.42, 0.42, 0.12), 8, 0.05, CRUMBS, 0.007, 0.2, 0.8); yield 0.6; s.look(null, [M]); yield s.say('m11a', M, { face: 'flatly' }); W.face('sad', 2); s.shot({ near: 1.3 }); s.look(M, [P]); P.hop(); yield s.say('p11', P, { face: 'joy', pose: 'up' }); s.look(P, [M]); X.fx.hearts(M.topWorld(), 5); yield s.say('m11b', M, { face: 'love' }); X.fx.hearts(P.topWorld(), 4); S.play('sparkle'); s.shot()
    })()); void exp; void damp
  },
}
// ───────── 12: good night
const night: Scene = {
  title: '晚安', ink: ['#ffd23a', '#1b2358'], art: ['c-nighthills', 'c-sleepmoon', 'cover', 'endpaper'], music: 'cover', build(s) {
    warm(s, 0.8, 0.84, 1.12); s.day = 0.72; const m = sky(s, 'sleepmoon', 0.42, 0.24, -0.475, 0.52); m.look.uLit.value = 0.75; s.glowAt.set(0.42, 0.55, -0.2, 2); s.glow.setRGB(0.34, 0.3, 0.12); s.card('nighthills', 0, -0.43, 1.96)
    const row: [string, number, number, number][] = [['xiang', -0.8, 0.0, 0.34], ['gong', -0.53, 0.1, 0.34], ['pai', 0.03, 0.08, 0.36], ['song', 0.38, 0.1, 0.34], ['xue', 0.72, 0.02, 0.34], ['mama', -0.25, -0.12, 0.38]], A = row.map(([w, x, z, q]) => { const a = s.actor(w, x, z, { s: q, yaw: rand(-0.15, 0.15) }); a.asleep = true; a.roll = rand(-0.1, 0.1); return a }), P = A[2]; P.wear('ribbon')
    const st = Array.from({ length: 5 }, (_, i) => s.prop('star', -0.8 + i * 0.27, -0.44, 0.2, { y: 0.5 + 0.16 * ((i * 7) % 3) / 2 })); s.tick((_, t) => { st.forEach((q, i) => { q.rotation.z = 0.3 * sin(t + i); q.scale.setScalar(0.15 + 0.02 * sin(t * 2.3 + i * 2)) }); if (rand() < 0.012 && s.live > 0 && A[0].asleep) S.play('snort', { v: 0.25 }) })
    s.par((function* (): Co {
      yield 0.6; s.shot({ ease: 0.8 }); yield s.say('n12a', undefined, { after: 0.8 }); yield s.say('n12b', undefined, { after: 0.4 }); S.level(0.35, 1.2); yield 1.6
      yield s.say('n12c', undefined, { after: 0.5 }); for (const a of A) { a.asleep = false; a.roll = 0; a.mood('o') } s.look(X.cam.pos); S.play('oink', { v: 0.3 }); yield 1.1
      // out of the book
      X.lock(true); const D = X.stall, man = D.man, BOTH = { pts: [[-1.06, 0, 0.43], [1.06, 0, 0.43], [-0.9, 2.72, -2.6], [0.9, 2.72, -2.6]], pitch: 0.3 }
      man.mood('happy'); man.root.visible = true; S.song('', 1.6); S.loop('stew_loop', 0.38); s.shot({ ...BOTH, ease: 1 }); s.look(V(0, 1.8, -2.4)); for (const a of A) a.mood('worry'); s.par(during(s, 2.4, (k) => { D.a = 1 - 0.86 * ss(0, 1, k) })); yield s.say('n12d', undefined, { after: 0.5 })
      for (const i of [0, 2, 1]) { S.play('lamp_click'); D.lamp(i, true); yield 0.42 } S.song('stall'); S.play('neon_on', { v: 0.3 }); s.tint.setRGB(1.0, 0.72, 0.66); s.day = 0.8; s.glow.setRGB(0.5, 0.12, 0.06); s.glowAt.set(0, 1.6, -1.4, 0.5); man.look = X.cam.pos; const talk = function* (id: string, face: Parameters<Actor['face']>[0], after = 0.5): Co { man.face(face, 6); s.speaking = man; yield s.say(id, undefined, { after: 0 }); s.speaking = null; man.voice = 0; yield after }; s.tick(() => { if (s.speaking === man) { const v = S.mouth(); man.voice = v ?? 0.3 + 0.4 * abs(sin(s.t * 12)) } })
      yield 0.4; man.pose = 'hips'; yield talk('n12e', 'happy', 0.6); for (const a of A) a.mood('shock'); man.look = V(0, 0, 0); yield talk('n12f', 'sad', 0.6); S.play('chop', { v: 1 }); man.look = X.cam.pos; man.mood('smug'); yield 1.5; yield talk('n12g', 'happy', 0.1)
      yield s.tag('手舉高', { at: () => V(0, 1.1, -1.5), big: true, auto: 9 })
      // he pulls the tape straight between his two hands, in front of the reader
      const tp = ruler(3.4, 0.24, 0.05, 20), h0 = V(0, 0, 0), h1 = V(0, 0, 0), L = V(-0.6, 1.26, 0.62), R = V(-0.42, 1.26, 0.62); X.scene.add(tp.g); man.hands = [R, L]; s.tick(() => { man.handAt(1, h0); man.handAt(0, h1); tp.g.position.set(h0.x - 0.06, h0.y, h0.z + 0.13); tp.g.rotation.z = Math.atan2(h1.y - h0.y, max(0.2, h1.x - h0.x)); tp.show(h1.x - h0.x + 0.14) }); tp.g.visible = false; yield 0.35; tp.g.visible = true
      S.play('tape_out'); S.play('whoosh'); yield during(s, 0.55, (k) => { R.x = lerp(-0.42, 0.6, ss(0, 1, k)) }); X.cam.shake(0.25); man.mood('o'); yield 0.8; man.mood('smug'); yield talk('n12h', 'happy', 0.4); yield during(s, 0.25, (k) => { R.x = lerp(0.6, -0.42, k * k) }); S.play('tape_snap'); tp.g.visible = false; man.hands = [null, null]; man.pose = 'hips'
      // … and the reader has a name, like everybody else in this book
      const name = new Group(), mark = new Group(); [...'控肉'].forEach((ch, i) => { const g = letter('W', ch, 0.62, '#ffd23a', '#7a0f1c', 1); g.position.x = i ? 0.33 : -0.33; name.add(g) }); [...'合格'].forEach((ch, i) => { const g = letter('W', ch, 0.32, '#ffffff', '#6a1b9a', 1); g.position.x = i ? 0.16 : -0.16; mark.add(g) }); name.position.set(-0.12, 0.98, -1.4); mark.position.set(0.9, 1.0, -1.3); mark.rotation.z = 0.24; name.visible = mark.visible = false; X.scene.add(name, mark)
      s.par((function* (): Co { yield 1.5; name.visible = true; S.play('popup'); yield during(s, 0.3, (k) => name.scale.setScalar(0.4 + 0.6 * k + 0.25 * sin(k * PI))) })()); yield talk('n12j', 'happy', 0.1); mark.visible = true; yield during(s, 0.12, (k) => mark.scale.setScalar(3 - 2 * k)); S.play('stamp'); X.cam.shake(0.8); man.thump(2); man.face('joy', 2); yield 1.3; name.removeFromParent(); mark.removeFromParent()
      // the only way out
      s.look(X.cam.pos); for (const a of A) { a.mood('scared'); a.pose = 'panic' } S.play('piglet_squeal', { v: 0.7 }); yield 0.5; yield s.say('p12', P, { face: 'scared', shout: true }); man.look = V(0, 0, 0); man.mood('o')
      yield s.tag('關書', { at: () => V(0.62, 0.42, 0.1), big: true, auto: 9 }); X.ui.unballoon(); S.play('cover_open'); s.par(during(s, 0.8, (k) => { X.book.shutting = min(0.999, k * k) })); yield 0.8; const C = X.shut(); C.shot({ ...BOTH, top: s.top, ease: 5 }); S.play('page_land'); S.play('crash', { v: 0.7 }); S.play('thud'); X.cam.shake(1.2); D.jolt(); X.fx.puff(V(0.55, 0.1, 0.42), 14, 0.05, '#efe2c4', 0.7, 0.8, 0.1); S.song('', 0.3); man.mood('shock'); man.pose = 'none'; yield 1.2
      man.pose = 'hips'; yield talk('n12k', 'sad', 0.4); for (const i of [1, 2, 0]) { S.play('lamp_click'); D.lamp(i, false); yield 0.4 } s.tint.setRGB(0.9, 0.9, 1.05); s.day = 0.62; s.glow.setRGB(0, 0, 0); C.shot({ ease: 1.4 }); s.par(during(s, 1.4, (k) => { D.a = 0.14 + 0.4 * k })); yield 1.5; man.root.visible = false
      C.peek(1); S.play('sniff', { v: 0.7 }); yield 1.1; S.play('oink', { v: 0.4 }); yield 0.5; yield s.say('n12i', undefined, { after: 0.7 })
      S.loop('stew_loop', 0); S.play('lamp_click'); X.dark(1); D.a = 0; s.leave = undefined; yield 1.5; S.play('chop_last', { v: 0.9, delay: 1.2 }); X.end()
    })()); void pick; void damp
  },
}
export const SCENES2 = [spa, exam, thin, recipe, shop, night]
