// The real place around the book: a pork stall after closing time, built and lit in Blender (docs/3D-notes.md).
// Light set A is the reading lamp; light set B is the stall's own three red lamps.
import { EquirectangularReflectionMapping, Group, Mesh, MeshBasicMaterial, PMREMGenerator, Quaternion, SRGBColorSpace, TextureLoader, Vector3, Vector4, type MeshStandardMaterial, type Object3D, type Scene, type Texture, type WebGLRenderer } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { Actor } from './actor'
import { G, SHADOW, url } from './look'
import { again, damp, grab, rand, Spring } from './util'
const { sin, PI } = Math
interface Info { lightmaps: Record<string, { a: { file: string; range: number }; b: { file: string; range: number } }>; movers: Record<string, unknown> }
/** The colours of a photograph: filmic curve, then sRGB. */
const FILM = 'vec3 film(vec3 x){ x*=1.0; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return mix(x*12.92,1.055*pow(max(x,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,x)); }'
export class Stall {
  group = new Group(); u = { uKA: { value: 1 }, uKB: { value: 0 }, uBook: { value: new Vector4(-1.05, 1.05, -0.53, 0.43) } }; a = 1; b = 0; private node: Record<string, Object3D> = {}; private swing: { o: Object3D; q: Quaternion; s: Spring; k: number }[] = []; private bulbs: MeshBasicMaterial[] = []; private lamps = [0, 0, 0]; man!: Actor; private needle = new Spring(0, 30, 2)
  board?: MeshStandardMaterial
  async load(gl: WebGLRenderer, scene: Scene, onP: (f: number) => void) {
    const tex = new TextureLoader(), [info, glb] = await Promise.all([grab(url('m/stall.json')).then((r) => r.json() as Promise<Info>), again(() => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url('m/stall.glb'), (e) => onP(e.total ? e.loaded / e.total : 0.5)))])
    const files = new Map<string, Texture>(); await Promise.all([...new Set(Object.values(info.lightmaps).flatMap((l) => [l.a.file, l.b.file]))].map(async (f) => { const t = await again(() => tex.loadAsync(url('l/' + f.replace(/^.*\//, '')))); t.flipY = false; t.channel = 1; t.colorSpace = SRGBColorSpace; t.anisotropy = 4; files.set(f, t) }))
    try { const h = await new HDRLoader().loadAsync(url('m/env.hdr')); h.mapping = EquirectangularReflectionMapping; const pm = new PMREMGenerator(gl); scene.environment = pm.fromEquirectangular(h).texture; h.dispose(); pm.dispose() } catch { /* duller steel */ }
    this.group.add(glb.scene); this.group.scale.setScalar(10 / 3); glb.scene.updateMatrixWorld(true); glb.scene.traverse((o) => { if (o.name) this.node[o.name] = o })
    glb.scene.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; let up: Object3D | null = m, L: Info['lightmaps'][string] | undefined, top = ''; while (up && !L) { L = info.lightmaps[up.name]; up = up.parent } for (up = m; up; up = up.parent) if (/^(bulb|shade)_/.test(up.name)) { top = up.name; break } this.light(m, L && files.get(L.a.file) ? { a: files.get(L.a.file)!, b: files.get(L.b.file)!, ra: L.a.range, rb: L.b.range } : null, top) })
    for (const n of ['shade_1', 'shade_2', 'shade_3']) { const o = this.node[n]; if (o) this.swing.push({ o, q: o.quaternion.clone(), s: new Spring(0, 9, 0.35), k: rand(6) }) } scene.add(this.group)
    this.man = new Actor('butcher', 2.32); this.man.free = true; this.man.root.position.set(0, -1.72, -2.86); this.man.root.visible = false; scene.add(this.man.root)
  }
  private light(m: Mesh, L: { a: Texture; b: Texture; ra: number; rb: number } | null, top: string) {
    const mat = (m.material = (m.material as MeshStandardMaterial).clone()) as MeshStandardMaterial; if (mat.map) mat.map.anisotropy = 8; mat.toneMapped = false
    if (top.startsWith('bulb')) { const b = new MeshBasicMaterial({ color: 0x000000, toneMapped: false }); m.material = b; this.bulbs[+top.slice(-1) - 1] = b; return }
    if (L) { mat.lightMap = L.a; mat.lightMapIntensity = L.ra * PI } const uB = { value: L?.b ?? null }, uRB = { value: (L?.rb ?? 0) * PI }, em = mat.emissiveMap || mat.emissive.getHex() ? 1 : 0; if (em) this.board = mat
    mat.customProgramCacheKey = () => `stall${L ? 'l' : ''}${em}`
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, { tLmB: uB, uRB, tShadow: G.tShadow, uSM: G.uSM, uShadowOn: G.uShadowOn, uPass: G.uPass })
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uKA,uKB,uRB; uniform vec4 uBook; uniform sampler2D tLmB; varying vec3 vWP,vWN;\n${SHADOW}\n${FILM}`)
        .replace('#include <lights_fragment_begin>', 'vec3 geometryPosition=-vViewPosition; vec3 geometryNormal=normal; vec3 geometryViewDir=normalize(vViewPosition); vec3 geometryClearcoatNormal=vec3(0.); vec3 irradiance=vec3(0.); vec3 iblIrradiance=vec3(0.); vec3 radiance=vec3(0.); vec3 clearcoatRadiance=vec3(0.);')
        .replace('#include <lights_fragment_maps>', `${L ? 'vec3 la=texture2D(lightMap,vLightMapUv).rgb*lightMapIntensity*uKA, lb=texture2D(tLmB,vLightMapUv).rgb*uRB*uKB;' : 'vec3 la=vec3(1.,.82,.6)*(.35+.3*vWN.y)*uKA, lb=vec3(1.,.42,.3)*(.6+.4*vWN.y)*uKB;'}
          if(vWP.y<.3&&vWP.y>-.2){ vec2 q=max(max(uBook.xz-vWP.xz,vWP.xz-uBook.yw),vec2(0.)); float d=length(q)+max(0.,-vWP.y)*3.; float ao=1.-.62*exp(-d*7.); la*=ao*mix(.30,1.,lit(vWP,vec3(0.,1.,0.),0.)); lb*=ao*mix(.55,1.,lit(vWP,vec3(0.,1.,0.),0.)); }
          vec3 sum=la+lb; irradiance+=sum;
          #ifdef USE_ENVMAP
          radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*clamp(dot(sum,vec3(.33))*.5,0.,1.2);
          #endif`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=uKB;')
        .replace('#include <colorspace_fragment>', 'gl_FragColor.rgb=film(gl_FragColor.rgb);')
    }
  }
  /** Lamp 0…2 of the stall. */
  lamp(i: number, on: boolean) { this.lamps[i] = on ? 1 : 0; const w = this.swing[i]; if (w) w.s.v += 0.5 }
  update(dt: number, t: number) {
    const n = this.lamps.reduce((x, y) => x + y, 0) / 3; this.b = damp(this.b, n, 12, dt); this.u.uKA.value = this.a; this.u.uKB.value = this.b
    this.bulbs.forEach((b, i) => { const v = b.color.r, w = damp(v, this.lamps[i], 14, dt); b.color.setRGB(w, w * 0.92, w * 0.74) })
    for (const w of this.swing) { const a = w.s.to(0, dt) + 0.012 * sin(t * 0.8 + w.k); w.o.quaternion.copy(w.q).multiply(q0.setFromAxisAngle(Z, a)) }
    const f = this.node.flychaser; if (f) f.rotateY(dt * (this.b > 0.1 ? 3 : 0.9)); const nd = this.node.needle; if (nd) nd.rotation.z = this.needle.to(0, dt); if (this.man.root.visible) { this.man.update(dt); this.man.root.rotation.y = this.man.yaw }
  }
  jolt() { this.needle.v += rand(4, 8); for (const w of this.swing) w.s.v += rand(-0.25, 0.25) }
}
const q0 = new Quaternion(), Z = new Vector3(0, 0, 1)
