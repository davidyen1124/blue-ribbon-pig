// How everything is drawn. The book: gouache, crayon grain, a wobbly ink line. Paint and lines stand still: anything that redraws itself looks like flicker.
// The stall around it: a photograph (baked light). All colours in the book's shaders are display colours, like mixing paint.
import {
  AdditiveBlending, BackSide, Color, DataTexture, DepthTexture, DoubleSide, FrontSide, GLSL3, LinearFilter, LinearMipmapLinearFilter, Matrix4, NearestFilter, NormalBlending, OrthographicCamera,
  RepeatWrapping, RGBAFormat, ShaderMaterial, TextureLoader, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderTarget, type IUniform, type Object3D, type Scene, type Texture, type WebGLRenderer,
} from 'three'

export const url = (p: string) => new URL(p, document.baseURI).href
const paint = new TextureLoader().load(url('art/paint.webp')); paint.wrapS = paint.wrapT = RepeatWrapping; paint.anisotropy = 4
const blank = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, RGBAFormat); blank.needsUpdate = true

/** Shared by everything drawn. */
export const G = {
  uTime: { value: 0 }, tPaint: { value: paint as Texture },
  /** Light in the book 0…1, its colour, and one coloured glow (oil, lamps): place + reach, colour. */
  uDay: { value: 1 }, uTint: { value: new Color(1, 1, 1) }, uGlow: { value: new Vector4(0, 0.4, 0, 1) }, uGlowC: { value: new Color(0, 0, 0) },
  tShadow: { value: blank as Texture }, uSM: { value: new Matrix4() }, uShadowOn: { value: 1 }, uPass: { value: 0 },
} satisfies Record<string, IUniform>
export function tickLook(t: number) { G.uTime.value = t }
/** A colour as it looks on screen. */
export const rgb = (hex: string) => new Color().setStyle(hex).convertLinearToSRGB()

/** Where the reading lamp is. */
export const SUN = new Vector3(-0.42, 1, 0.5).normalize()
export const SHADOW = /* glsl */ `
uniform sampler2D tShadow; uniform mat4 uSM; uniform float uShadowOn;
float lit(vec3 P,vec3 N,float rough){ vec3 q=(uSM*vec4(P+N*.008,1.)).xyz; q.xy+=rough; if(q.x<=.001||q.y<=.001||q.x>=.999||q.y>=.999||q.z>1.) return 1.;
  vec2 S=vec2(textureSize(tShadow,0)); vec2 u=q.xy*S-.5,f=fract(u); ivec2 i=ivec2(floor(u)); float z=q.z-.0022,s=0.;
  for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ float a=step(z,texelFetch(tShadow,clamp(i+ivec2(x,y),ivec2(0),ivec2(S)-1),0).r);
    float wx=x==-1?1.-f.x:x==2?f.x:1., wy=y==-1?1.-f.y:y==2?f.y:1.; s+=a*wx*wy; }
  return mix(1.,s/9.,uShadowOn); }`
const COMMON = /* glsl */ `
uniform float uTime,uDay,uPass; uniform sampler2D tPaint; uniform vec3 uTint,uGlowC; uniform vec4 uGlow;
${SHADOW}
vec2 grain(vec3 p,vec3 n){ vec3 w=pow(abs(n)+1e-4,vec3(4.)); w/=w.x+w.y+w.z;
  vec2 a=texture(tPaint,p.zy*1.7).rg,b=texture(tPaint,p.xz*1.7).rg,c=texture(tPaint,p.xy*1.7).rg; return a*w.x+b*w.y+c*w.z; }
vec3 night(vec3 c){ return mix(c*vec3(.30,.31,.50),c,uDay)*uTint; }
vec3 glow(vec3 col,vec3 N,vec3 P){ vec3 f=uGlow.xyz-P; float d=length(f); return col*uGlowC*max(0.,dot(N,f/max(d,1e-3))*.65+.35)/(1.+d*d*uGlow.w); }
vec3 lightUp(vec3 col,vec3 N,vec3 P,vec2 g){
  float sh=lit(P,N,(g.y-.5)*.004);
  float key=dot(N,normalize(vec3(-.42,.85,.6)))+(g.x-.5)*1.1; key=min(key,mix(-.30+(g.x-.5)*.7,2.,sh));
  float s=smoothstep(-.42,-.05,key), hi=smoothstep(.80,1.15,key);
  vec3 l=col*mix(vec3(.64,.53,.72),vec3(1.1,1.08,1.04),s); l=mix(l,min(vec3(1.),l*1.06+.07),hi*.85);
  l*=.84+.28*g.y; l=mix(l,l*(.72+.5*g.x),.55);
  return night(l)+glow(col,N,P); }`
export const ROT = /* glsl */ `vec3 rotv(vec3 v,vec3 r){float a=length(r); if(a<1e-4) return v+cross(r,v); vec3 k=r/a; return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}`
export const WOB = /* glsl */ `vec3 wob(vec3 p){ return sin(p.yzx*vec3(23.,31.,27.))+.6*sin(p.zxy*vec3(61.,47.,53.)); }`
/** World normal that stays right when something is squashed flat. */
const NRM = /* glsl */ `vec3 toN(vec3 n){ mat3 m=mat3(modelMatrix); vec3 c=cross(m[1],m[2]); vec3 r=(c*n.x+cross(m[2],m[0])*n.y+cross(m[0],m[1])*n.z)*sign(dot(m[0],c)); return r/max(length(r),1e-12); }`
/** A character that is only a sheet of paper flutters. */
const FLAP = /* glsl */ `uniform vec2 uFlap; uniform float uTime; vec3 flap(vec3 w){ if(uFlap.x<=0.) return w; vec3 z=normalize(modelMatrix[2].xyz+vec3(0.,1e-6,0.)); return w+z*uFlap.x*(sin(w.y*16.-uTime*uFlap.y)+.5*sin(w.x*21.+uTime*uFlap.y*.7)); }`
/**
 * A spread that opens or closes. What stands on it is modelled as if the pages lay flat; here it is squeezed between them like a fan:
 * the half circle over the open book is mapped onto the wedge that is left. Nothing can cut through anything else, whatever stands there.
 * uFan.x: 0 lies open, 1 the right page is the one that moves, 2 the left one. uLeaf: the moving page as (distance from the spine, angle).
 */
export interface Fan { uFan: { value: Vector2 }; uLeaf: { value: Float32Array } }
export const LEAF_N = 26
export const newFan = (): Fan => ({ uFan: { value: new Vector2() }, uLeaf: { value: new Float32Array((LEAF_N + 1) * 2) } })
const OPEN = newFan(); let fan: Fan = OPEN
/** Everything made from now on belongs to this spread (null: to none). */
export function useFan(f: Fan | null) { fan = f ?? OPEN }
export const nowFan = () => fan
const FANV = /* glsl */ `uniform vec2 uFan; uniform vec2 uLeaf[${LEAF_N + 1}];
void fan(inout vec3 w,inout vec3 n){ if(uFan.x<.5) return; vec2 q=vec2(w.x,w.y-.06+.0016); bool R=uFan.x<1.5; float r=length(q)+1e-6, al=atan(q.y,q.x); if(al<-1.5708) al+=6.28319; al=R?max(al,0.):min(al,3.14159265);
  float f=min(r,1.)*${LEAF_N}.; int i=min(int(f),${LEAF_N - 1}); vec2 L=mix(uLeaf[i],uLeaf[i+1],f-float(i)); L.x+=max(r-1.,0.); float k=al/3.14159265, ang, rad, open;
  if(R){ ang=mix(L.y,3.14159265,k); rad=mix(L.x,r,k); open=1.-L.y/3.14159265; } else { ang=L.y*k; rad=mix(r,L.x,k); open=L.y/3.14159265; }
  float cap=rad<.84?rad:.84+.14*(1.-exp((.84-rad)/.14)); rad=mix(cap,rad,smoothstep(.68,1.,open));
  vec2 e=q/r, t=vec2(-e.y,e.x); float nr=dot(n.xy,e), nt=dot(n.xy,t)/max(open,.06); vec2 E=vec2(cos(ang),sin(ang)); w.xy=E*rad+vec2(0.,.06);
  // a hair's breadth away from the sheet that moves, or plates and pans show through its curve
  float near=R?1.-k:k; near*=near; near*=near; w.xy+=vec2(-E.y,E.x)*(R?1.:-1.)*near*near*min(.009*smoothstep(0.,.08,1.-open),1.2*open*rad); w.y-=.03*(1.-smoothstep(.012,.035,open)); n=normalize(vec3(E*nr+vec2(-E.y,E.x)*nt,n.z)+vec3(0.,1e-6,0.)); }`
const INK = 'float D=length(cameraPosition-w.xyz); w.xyz+=N*(.0007+.0016*D)*(.82+.26*wob(position).x);'
const FLATPASS = 'if(uPass>.5){ o=vec4(1.); return; }'

/** One set per character: bend of the head, tail, fat, coatings. */
export const bodyUniforms = () => ({
  uHead: { value: new Vector3() }, uNeck: { value: new Vector3() }, uUp: { value: 0 }, uTail: { value: new Vector2() }, uJig: { value: new Vector3() }, uFat: { value: new Vector2() }, uTop: { value: 1 }, uFlap: { value: new Vector2(0, 9) },
  uInk: { value: new Color() }, uFlash: { value: 0 }, uFlashC: { value: new Color(1, 1, 1) },
  /** Glaze (soy, tan): colour, strength. Coat (flour, egg, crumbs): colour, how much, how bumpy. */
  uGlazeC: { value: new Color(0.45, 0.2, 0.08) }, uGlaze: { value: 0 }, uCoatC: { value: new Color(1, 1, 1) }, uCoat: { value: new Vector2() },
})
export type BodyU = ReturnType<typeof bodyUniforms>
const COAT = /* glsl */ `uniform vec3 uGlazeC,uCoatC; uniform float uGlaze; uniform vec2 uCoat;
vec3 coat(vec3 c,vec3 r,vec2 g){ float n=texture(tPaint,r.xy*.9+r.zz*.37).g*.6+texture(tPaint,r.zy*2.3+.4).r*.4; c=mix(c,c*uGlazeC*1.9,smoothstep(-.12,.12,uGlaze*1.25-n)*.86);
  float m=smoothstep(-.05,.05,uCoat.x*1.35-.12-n); vec3 k=uCoatC; if(uCoat.y>0.){ float b=texture(tPaint,r.xy*6.3+r.z*4.1).r; k=mix(k*.84,min(k*1.16,vec3(1.)),smoothstep(.22,.55,b)); } return mix(c,k,m); }`
const CRUMB = /* glsl */ `uniform vec2 uCoat; vec3 crumb(vec3 p,vec3 n){ if(uCoat.y<=0.) return p; float b=sin(p.x*88.)*sin(p.y*93.+1.)*sin(p.z*79.+2.); return p+n*uCoat.y*uCoat.x*max(0.,b)*.022; }`

const BODY_V = /* glsl */ `in vec2 aw; in vec3 ca,cb,cc; in vec2 af; uniform vec3 uHead,uNeck,uJig; uniform float uUp,uTop; uniform vec2 uTail,uFat; out vec3 vR,vN,vP,vA,vB,vC,vRn; out vec2 vF; ${ROT}
void bend(inout vec3 p,inout vec3 n){ vec3 fd=aw.y<-.5?normalize(vec3(p.x,0.,p.z)+vec3(1e-4)):n; p+=fd*mix(uFat.x*(.35+.65*smoothstep(0.,.35,p.y)),uFat.y,aw.x);
  if(aw.y>0.){ p.x+=uTail.x*aw.y*aw.y; p.y+=uTail.y*aw.y*aw.y; }
  float m=clamp(p.y/uTop,0.,1.); p+=uJig*4.*m*(1.-m)*(1.-aw.x);
  vec3 r=uHead*aw.x; p=rotv(p-uNeck,r)+uNeck; n=rotv(n,r); p.y+=uUp*aw.x; }`
/** A sculpted part. rigid: ears, jaws, hats. gloss 1 wet or glazed, 2 metal. */
export function bodyMat(u: BodyU, o: { outline?: boolean; rigid?: boolean; gloss?: number } = {}) {
  return new ShaderMaterial({
    glslVersion: GLSL3, side: o.outline ? BackSide : FrontSide, uniforms: { ...G, ...fan, ...u, uGloss: { value: o.gloss ?? 0 } }, toneMapped: false,
    vertexShader: (o.rigid ? 'in vec2 aw; in vec3 ca,cb,cc; in vec2 af; out vec3 vR,vN,vP,vA,vB,vC,vRn; out vec2 vF; void bend(inout vec3 p,inout vec3 n){}' : BODY_V) + `
${WOB}${NRM}${FLAP}${CRUMB}${FANV}
void main(){ vec3 p=position,n=normal; vR=position; vRn=normal; vA=ca; vB=cb; vC=cc; vF=af; bend(p,n); p=crumb(p,n); vec4 w=modelMatrix*vec4(p,1.); vec3 N=toN(n); w.xyz=flap(w.xyz); fan(w.xyz,N); ${o.outline ? INK : ''} vN=N; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: o.outline
      ? `${COMMON} uniform vec3 uInk; out vec4 o; in vec3 vP; void main(){ ${FLATPASS} o=vec4(night(uInk),1.); }`
      : /* glsl */ `${COMMON}${COAT}
in vec3 vR,vN,vP,vA,vB,vC,vRn; in vec2 vF; out vec4 o; uniform float uFlash,uGloss; uniform vec3 uFlashC; uniform vec2 uFlap;
void main(){ ${FLATPASS} vec2 g=grain(vR,normalize(vRn)); float e=(g.x-.55)*.045; float w=fwidth(vF.x)+.012,w2=fwidth(vF.y)+.012;
  vec3 c=mix(vA,vB,smoothstep(-w,w,vF.x+e)); c=mix(c,vC,smoothstep(-w2,w2,vF.y+e)); c=coat(c,vR,g); vec3 N=normalize(vN); vec3 k=c; c=lightUp(c,N,vP+vec3(-.36,.87,.43)*min(uFlap.x*12.,.09),g); // a sheet of paper throws no shadow on itself
  float gl=max(uGloss,uGlaze*1.1); if(gl>0.){ vec3 V=normalize(cameraPosition-vP),R=reflect(-V,N); float h=max(dot(R,normalize(vec3(-.35,.8,.5))),0.);
    float sp=smoothstep(.93,.965,h+(g.x-.5)*.05)*.7; if(uGloss>1.5){ float b=smoothstep(-.1,.1,R.y+.15*sin(R.x*5.)+(g.x-.5)*.25); c=mix(c*vec3(.62,.60,.74),c*1.12+.04,b); sp=smoothstep(.86,.90,h+(g.x-.5)*.05); } c+=night(vec3(1.,.97,.9))*sp*min(gl,1.); }
  c=mix(c,uFlashC,uFlash); o=vec4(c,1.); }`,
  })
}
/** Eye: a flattened ball; white, pupil, lids and rim are drawn. */
export function eyeMat(flap: BodyU['uFlap']) {
  return new ShaderMaterial({
    glslVersion: GLSL3, toneMapped: false,
    uniforms: { ...G, ...fan, uFlap: flap, uLook: { value: new Vector2() }, uPupil: { value: 0.42 }, uLid: { value: new Vector4(1.4, 0, -1.4, 0) }, uSkin: { value: new Color() }, uInk: { value: new Color() }, uSwirl: { value: 0 }, uShut: { value: 0 } },
    vertexShader: `${FLAP}${FANV} out vec2 q; void main(){ q=position.xy; vec4 w=modelMatrix*vec4(position,1.); w.xyz=flap(w.xyz); vec3 N=vec3(0.,0.,1.); fan(w.xyz,N); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `${COMMON}
in vec2 q; out vec4 o; uniform vec2 uLook; uniform float uPupil,uSwirl,uShut; uniform vec4 uLid; uniform vec3 uSkin,uInk;
void main(){ ${FLATPASS} vec2 p=q+.03*vec2(sin(q.y*7.),cos(q.x*6.)); float r=length(p), w=fwidth(r)*1.2+.01; float g=texture(tPaint,q*.35).r;
  vec3 c=vec3(1.,.985,.95)*(.93+.1*g); float d=length(p-uLook*.5);
  if(uSwirl>1.5){ vec2 k=p*1.5; k.y+=.12; float h=pow(k.x*k.x+k.y*k.y-.55,3.)-k.x*k.x*k.y*k.y*k.y; c=mix(vec3(.93,.2,.28),c,smoothstep(-.03,.03,h)); }
  else if(uSwirl>.5){ float a=atan(p.y,p.x)-uTime*7.; float s=abs(fract(r*2.1-a/6.2832)-.5); c=mix(uInk,c,smoothstep(.12,.2,s)); }
  else { c=mix(vec3(.08,.06,.09),c,smoothstep(uPupil-w,uPupil+w,d)); c=mix(vec3(1.),c,smoothstep(uPupil*.24,uPupil*.34,length(p-uLook*.5-vec2(-.13,.16)*uPupil*2.2))); }
  float top=uLid.x+uLid.y*p.x-(p.x*p.x)*.25, bot=uLid.z+uLid.w*p.x+(p.x*p.x)*.25; float w2=.03; vec3 skin=uSkin*(.8+.2*g);
  c=mix(c,skin,max(smoothstep(-w2,w2,p.y-top),smoothstep(-w2,w2,bot-p.y))); c=mix(uInk,c,smoothstep(.055,.085,min(abs(p.y-top),abs(p.y-bot)))); c=mix(c,uInk,smoothstep(.84-w,.84+w,r));
  if(uShut!=0.){ float s=uShut>0.?.42-p.x*p.x*.95:p.x*p.x*.95-.20; c=mix(uInk,skin,max(smoothstep(.07,.11,abs(p.y-s)),smoothstep(.66,.70,abs(p.x)))); }
  o=vec4(night(c),1.); }`,
  })
}
/** Mouth, drawn on a patch that follows the face. x smile −1…1, y open 0…1, z width, w teeth. */
export function mouthMat(u: BodyU) {
  return new ShaderMaterial({
    glslVersion: GLSL3, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { ...G, ...fan, ...u, uMouth: { value: new Vector4(0.4, 0, 0.7, 0) }, uAsp: { value: 2 } },
    vertexShader: BODY_V + `out vec2 q; uniform float uAsp; ${FLAP}${CRUMB}${FANV} void main(){ q=(uv*2.-1.)*vec2(uAsp,1.); vec3 p=position,n=normal; bend(p,n); vec4 w=modelMatrix*vec4(p,1.); w.xyz=flap(w.xyz); fan(w.xyz,n); vP=w.xyz; vN=n; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `${COMMON}
in vec2 q; out vec4 o; uniform vec4 uMouth; uniform vec3 uInk; uniform float uAsp;
void main(){ vec2 p=q+.04*vec2(sin(q.y*6.),sin(q.x*5.)); float W=uAsp*.82*uMouth.z; float t=clamp(p.x/W,-1.,1.);
  float c=uMouth.x*(t*t-.5)*.75; float h=uMouth.y*.62*sqrt(max(0.,1.-t*t)); float yc=c-(uMouth.x>0.?h*.45*uMouth.x:0.);
  float over=max(0.,abs(p.x)-W); float inside=step(abs(p.y-yc),h)*step(abs(p.x),W); float edge=min(length(vec2(over,abs(abs(p.y-yc)-h))),1.);
  float lw=.085; float w=fwidth(p.y)*1.3; vec3 col=vec3(.36,.08,.12);
  col=mix(col,vec3(.93,.42,.45),smoothstep(-.03,.03,(yc-h*.25)-p.y-.12*cos(p.x*2.2/W)));
  if(uMouth.w>.5){ float th=yc+h-(.30*h+.03); col=mix(col,vec3(1.,.98,.92),smoothstep(-.02,.02,p.y-th)); }
  float ink=1.-smoothstep(lw-w,lw+w,edge); float a=max(ink,inside); if(a<.02) discard; col=mix(col,uInk,ink); o=vec4(night(col),a); }`,
  })
}
/** Arms and legs: four bezier noodles with a hand or a foot at the end, all in one mesh. */
export function limbMat(outline: boolean, u: Record<string, IUniform>) {
  return new ShaderMaterial({
    glslVersion: GLSL3, side: outline ? BackSide : FrontSide, toneMapped: false, uniforms: { ...G, ...fan, ...u },
    vertexShader: /* glsl */ `
in vec3 ak; uniform vec3 uP[16]; uniform vec4 uRad; uniform vec2 uFoot; out vec3 vR,vN,vP,vRn; out float vT,vK; flat out int vL; ${WOB}${NRM}${FLAP}${FANV}
void main(){ int L=int(ak.x+.5); vec3 a=uP[L*4],b=uP[L*4+1],c=uP[L*4+2],d=uP[L*4+3]; float t=ak.y,s=1.-t; bool arm=L<2; vec3 p,n;
  vec3 q=a*s*s*s+b*3.*s*s*t+c*3.*s*t*t+d*t*t*t; vec3 T=normalize((b-a)*s*s+2.*(c-b)*s*t+(d-c)*t*t+vec3(1e-5));
  if(ak.z<.5){ vec3 X=normalize(cross(T,vec3(.03,.05,1.))),Y=cross(X,T); float r=arm?mix(uRad.x,uRad.y,t):mix(uRad.z,uRad.w,t); n=X*position.x+Y*position.y+T*position.z; p=q+n*r; }
  else if(arm){ vec3 T2=normalize(d-c+vec3(1e-5)); vec3 X=normalize(cross(vec3(0.,0.,1.),T2)+vec3(1e-4)),Y=cross(X,T2); p=d+X*position.x+Y*position.z+T2*position.y; n=X*normal.x+Y*normal.z+T2*normal.y; }
  else { float an=L==2?uFoot.x:uFoot.y; float cs=cos(an),sn=sin(an); vec3 f=position; f.yz=vec2(cs*f.y-sn*f.z,sn*f.y+cs*f.z); n=normal; n.yz=vec2(cs*n.y-sn*n.z,sn*n.y+cs*n.z); p=d+f; }
  vR=ak.z<.5?vec3(position.xy*.05,t*.5+float(L)):position*1.3+float(L); vRn=normal; vT=t; vK=ak.z; vL=L;
  vec4 w=modelMatrix*vec4(p,1.); vec3 N=toN(n); w.xyz=flap(w.xyz); fan(w.xyz,N); ${outline ? INK.replace('wob(position)', 'wob(vR)') : ''} vN=N; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: outline
      ? `${COMMON} uniform vec3 uInk; out vec4 o; void main(){ ${FLATPASS} o=vec4(night(uInk),1.); }`
      : `${COMMON}${COAT} in vec3 vR,vN,vP,vRn; in float vT,vK; flat in int vL; out vec4 o; uniform vec3 uLimb,uSleeve,uLeg,uHandC,uFootC,uFlashC; uniform float uFlash;
void main(){ ${FLATPASS} vec2 g=grain(vR,vec3(0.,.2,1.)); bool arm=vL<2; vec3 c=vK>.5?(arm?uHandC:uFootC):(arm?mix(uSleeve,uLimb,smoothstep(.78,.81,vT+(g.x-.5)*.03)):uLeg); c=coat(c,vR,g); c=lightUp(c,normalize(vN),vP,g); o=vec4(mix(c,uFlashC,uFlash),1.); }`,
  })
}
/** Simple painted thing, also instanced (with a colour per instance: ic). */
export function flatMat(hex: string, o: { outline?: boolean; side?: 0 | 2; inst?: boolean; gloss?: number; flap?: BodyU['uFlap']; mist?: 1 | 2; pale?: boolean } = {}) {
  const u = { uC: { value: rgb(hex) }, uGloss: { value: o.gloss ?? 0 }, uFlap: o.flap ?? { value: new Vector2() } }
  return new ShaderMaterial({
    glslVersion: GLSL3, toneMapped: false, transparent: !!o.mist, depthWrite: !o.mist, side: o.outline ? BackSide : o.side === 2 ? DoubleSide : FrontSide, uniforms: { ...G, ...fan, ...u },
    vertexShader: `out vec3 vR,vN,vP,vRn,vC; ${WOB}${NRM}${FLAP}${FANV} ${o.inst ? 'in vec4 ip,iq; in vec4 ic;' : ''} void main(){ vec3 p=position,n=normal; vC=vec3(1.);
${o.inst ? 'vC=ic.rgb; p*=ip.w; p+=2.*cross(iq.xyz,cross(iq.xyz,p)+iq.w*p); n+=2.*cross(iq.xyz,cross(iq.xyz,n)+iq.w*n); p+=ip.xyz;' : ''}
 vR=position; vRn=normal; vec4 w=modelMatrix*vec4(p,1.); vec3 N=toN(n); w.xyz=flap(w.xyz); fan(w.xyz,N); ${o.outline ? (o.inst ? 'if(ip.w>0.) {' + INK + '}' : INK) : ''} vN=N; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON} in vec3 vR,vN,vP,vRn,vC; uniform vec3 uC; uniform float uGloss; out vec4 o; void main(){ ${FLATPASS} ${o.outline ? 'o=vec4(night(uC),1.);' : `vec2 g=grain(vR,normalize(vRn+1e-4)); vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 c=lightUp(uC*vC,N,vP,g);${o.pale ? ' c=mix(c,night(uC*(.94+.1*g.y)),.72);' : ''}
 if(uGloss>0.){ vec3 R=reflect(-normalize(cameraPosition-vP),N); c+=night(vec3(1.,.95,.8))*smoothstep(.80,.86,dot(R,normalize(vec3(-.35,.8,.5)))+(g.x-.5)*.08)*.55*uGloss; } o=vec4(c,1.);${o.mist === 1 ? 'o=vec4(night(uC*vC),.34*smoothstep(.05,.85,dot(N,normalize(cameraPosition-vP))+(g.x-.5)*.5));' : o.mist === 2 ? 'vec3 E=normalize(cameraPosition-vP); float rim=1.-abs(dot(N,E)), hi=smoothstep(.90,.94,dot(reflect(-E,N),normalize(vec3(-.35,.8,.5)))); o=vec4(mix(night(uC*vC),vec3(1.),hi*.9),max(mix(.14,.95,smoothstep(.45,.85,rim)),hi));' : ''}`} }`,
  })
}
/** Painted card: the picture on the front, bare board behind, white edges. kind: 0 front, 1 back, 2 edge (attribute k). */
export function cardMat(map: IUniform, u: Record<string, IUniform>) {
  return new ShaderMaterial({
    glslVersion: GLSL3, toneMapped: false, side: DoubleSide, uniforms: { ...G, ...fan, tMap: map, ...u },
    vertexShader: /* glsl */ `in float k; uniform vec3 uBend; uniform float uTime; out vec2 vU; out vec3 vN,vP,vR; flat out int vK; ${NRM}${FANV}
void main(){ vU=uv; vK=int(k+.5); vec3 p=position; float h=max(p.y,0.); p.z+=uBend.x*h*h; p.x+=uBend.y*h*h; vR=position; vec4 w=modelMatrix*vec4(p,1.); vec3 N=toN(normal); fan(w.xyz,N); vN=N; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `${COMMON} uniform sampler2D tMap; uniform vec4 uAdd; uniform float uLit; in vec2 vU; in vec3 vN,vP,vR; flat in int vK; out vec4 o;
void main(){ ${FLATPASS} vec3 N=normalize(vN); vec2 g=grain(vR*2.2,vec3(.1,.1,1.));
  vec3 c=vK==0?texture(tMap,vU).rgb*1.02:vK==1?vec3(.80,.70,.54)*(.86+.24*g.y):vec3(.97,.94,.86); if(vK==0) c+=uAdd.rgb*uAdd.a*c;
  if(uPass>.5){ o=vec4(1.); return; }
  float d=dot(N,normalize(vec3(-.42,.6,.75))); float sh=lit(vP,N*1.6,(g.y-.5)*.003); vec3 l=c*mix(vec3(.62,.55,.70),vec3(1.04,1.02,1.),smoothstep(-.25,.35,min(d,mix(-.12,2.,sh)))); l*=.93+.14*g.y; if(vK==0) l=mix(l,c,uLit); o=vec4(night(l)+glow(c,N,vP),1.); }`,
  })
}
/** A page: two pictures (front, back) printed on cream paper with an uneven edge. Also the stack and the boards (kind). */
export function pageMat(u: Record<string, IUniform>) {
  return new ShaderMaterial({
    glslVersion: GLSL3, toneMapped: false, side: DoubleSide, uniforms: { ...G, ...u },
    vertexShader: /* glsl */ `out vec2 vU; out vec3 vN,vP; ${NRM} void main(){ vU=uv; vN=toN(normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `${COMMON} uniform sampler2D tFront,tBack; uniform vec4 uHave; uniform float uFlood; uniform vec3 uFloodC; in vec2 vU; in vec3 vN,vP; out vec4 o;
void main(){ ${FLATPASS} bool f=gl_FrontFacing; vec2 g=texture(tPaint,vU*vec2(2.,1.8)+.2).rg, g2=texture(tPaint,vU*vec2(5.,4.6)).rg;
  // vU.x: 0 at the spine, 1 at the outer edge. The picture runs over both pages.
  float sx=f?.5+.5*vU.x:.5-.5*vU.x; vec3 pap=vec3(.985,.955,.88)*(.95+.07*g2.y); vec2 q=vec2(sx,vU.y); vec3 a=f?texture(tFront,q).rgb:texture(tBack,q).rgb; float have=f?uHave.x:uHave.y;
  float e=min(min((1.-vU.x)*1.1,vU.y),1.-vU.y)+(g.x-.5)*.018+(g2.x-.5)*.010; float m=smoothstep(.026,.030,e)*have; vec3 c=mix(pap,a*(.97+.08*g2.y),m);
  vec3 N=normalize(vN); if(!f) N=-N; float sh=lit(vP,N,(g2.x-.5)*.004); float d=dot(N,normalize(vec3(-.35,.9,.4))); float s=min(smoothstep(-.35,.75,d),mix(.30+.1*g2.x,1.,sh));
  vec3 l=c*mix(vec3(.55,.47,.62),vec3(1.05,1.03,.99),s); l*=1.-.30*exp(-vU.x*22.); o=vec4(night(l)+glow(c,N,vP),1.); }`,
  })
}
/** Cloth boards and the block of pages. kind 0 cloth, 1 page edges, 2 picture (cover). */
export function boardMat(kind: 0 | 1 | 2, map?: Texture, u: Record<string, IUniform> = {}) {
  return new ShaderMaterial({
    glslVersion: GLSL3, toneMapped: false, side: DoubleSide, uniforms: { ...G, tMap: { value: map ?? blank }, uHole: { value: new Vector4(0, 0, 0, 0) }, ...u },
    vertexShader: /* glsl */ `out vec2 vU; out vec3 vN,vP,vR; ${NRM} void main(){ vU=uv; vR=position; vN=toN(normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `${COMMON} uniform sampler2D tMap; uniform vec4 uHole; in vec2 vU; in vec3 vN,vP,vR; out vec4 o;
void main(){ vec2 g=texture(tPaint,vR.xz*3.+vR.y*5.).rg; ${kind === 2 ? 'float hr=length(vR.xz-uHole.xy)/max(abs(uHole.z),1e-4)+(g.x-.5)*.10; if(abs(uHole.z)>0.&&hr<1.) discard;' : kind === 1 ? 'if(uHole.z>0.&&length(vP.xz-uHole.xy)<uHole.z) discard;' : ''} ${FLATPASS}
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 c;
  ${kind === 0 ? 'c=vec3(.10,.19,.50)*(.8+.4*g.y);' : kind === 1 ? 'float ph=vR.y*1500.+g.x*3., e=.5+.5*sin(ph)*clamp(2.-fwidth(ph),0.,1.); c=mix(vec3(.80,.72,.58),vec3(.98,.94,.84),e*.7+.3*g.y);' : 'c=texture(tMap,vU).rgb*1.12; if(abs(uHole.z)>0.) c=mix(vec3(.93,.88,.76),c,smoothstep(1.05,1.10,hr)); if(uHole.z<0.){ float m=min(min(1.045-vR.x,vR.z+.525),.425-vR.z)+(g.x-.5)*.004; c=mix(vec3(.10,.19,.50)*(.8+.4*g.y),c,smoothstep(.021,.023,m)); }'}
  float sh=lit(vP,N,(g.x-.5)*.004), d=dot(N,normalize(vec3(-.42,.85,.6))); vec3 l=c*mix(vec3(.50,.45,.62),vec3(1.08,1.05,1.),min(smoothstep(-.4,.7,d),mix(.25,1.,sh))); o=vec4(night(l)+glow(c,N,vP),1.); }`,
  })
}
/** Oil, soy, bath water, drool: a round, drawn, moving surface. */
export function liquidMat(hex: string, deep: string, o: { alpha?: number; bubbles?: number } = {}) {
  return new ShaderMaterial({
    glslVersion: GLSL3, toneMapped: false, side: DoubleSide, transparent: (o.alpha ?? 1) < 1, uniforms: { ...G, ...fan, uC: { value: rgb(hex) }, uDeep: { value: rgb(deep) }, uAlpha: { value: o.alpha ?? 1 }, uBub: { value: o.bubbles ?? 0 }, uWave: { value: 0.004 } },
    vertexShader: /* glsl */ `uniform float uTime,uWave; out vec3 vP,vR; ${FANV} void main(){ vec3 p=position; vR=p; p.y+=uWave*(sin(p.x*19.+uTime*4.)+sin(p.z*23.-uTime*5.1)); vec4 w=modelMatrix*vec4(p,1.); vec3 N=vec3(0.,1.,0.); fan(w.xyz,N); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `${COMMON} uniform vec3 uC,uDeep; uniform float uAlpha,uBub; in vec3 vP,vR; out vec4 o;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
void main(){ ${FLATPASS} vec2 p=vR.xz; float t=uTime*.55; vec2 g=texture(tPaint,p*2.+.1*vec2(sin(t),cos(t))).rg; float w=sin(p.x*26.+sin(p.y*17.+t*2.)*1.6+t*3.)+sin(p.y*31.-t*2.6+sin(p.x*13.)); vec3 c=mix(uDeep,uC,smoothstep(-1.4,1.,w+g.x)); c=mix(c,min(uC*1.35+.12,vec3(1.)),smoothstep(1.45,1.6,w+(g.x-.5)));
  if(uBub>0.) for(int i=0;i<2;i++){ vec2 q=p*(i==0?13.:21.)+float(i)*4.7; vec2 id=floor(q); float s=h2(id), a=fract(uTime*(1.1+s)+s*7.); float r=.12+.34*a; float d=length(fract(q)-.5-.2*(vec2(h2(id+3.),h2(id+9.))-.5)); float rim=smoothstep(.07,.03,abs(d-r))*step(s,uBub)*(1.-a*a); c=mix(c,vec3(1.,.96,.78),rim); }
  float sh=lit(vP,vec3(0.,1.,0.),0.); c*=mix(.74,1.,sh); o=vec4(night(c)+uC*uGlowC*.25,uAlpha); }`,
  })
}
/** The live shadow: the same meshes with the same shaders, seen from the lamp, drawn into depth only. */
export class Lamp {
  cam = new OrthographicCamera(-1.75, 1.75, 1.35, -1.35, 0.1, 7); rt: WebGLRenderTarget; private bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
  constructor(size = 1536) {
    const d = new DepthTexture(size, Math.round(size * 0.78), UnsignedIntType); d.minFilter = d.magFilter = NearestFilter
    this.rt = new WebGLRenderTarget(size, Math.round(size * 0.78), { depthTexture: d, generateMipmaps: false }); this.cam.layers.set(1); this.at(0, 0)
  }
  at(x: number, y: number) { const c = this.cam; c.position.set(x, y, 0).addScaledVector(SUN, 4); c.up.set(0, 0, -1); c.lookAt(x, y, 0); c.updateMatrixWorld(); c.updateProjectionMatrix(); G.uSM.value.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse) }
  draw(gl: WebGLRenderer, scene: Scene) { G.uPass.value = 1; G.tShadow.value = blank; gl.setRenderTarget(this.rt); gl.clear(); gl.render(scene, this.cam); gl.setRenderTarget(null); G.uPass.value = 0; G.tShadow.value = this.rt.depthTexture! }
}
/** Marks something as throwing a shadow. */
export const casts = <T extends Object3D>(o: T): T => { o.layers.enable(1); return o }
export { COMMON, AdditiveBlending, NormalBlending, LinearFilter, LinearMipmapLinearFilter, blank, FLATPASS, NRM }
