// The clock is local to one page, in seconds. All the motion can run backwards.
// A flight follows a parabola. Ease only the gestures, never a falling object.
export const phase = (t,a,b) => Math.max(0,Math.min(1,(t-a)/(b-a)))
export function ease(t,a,b) {
  const p = phase(t,a,b)
  return p*p*(3-2*p)
}
export const pulse = (t,a,b) => Math.sin(phase(t,a,b)*Math.PI)
export function hop(t,a,b,h) {
  const p = phase(t,a,b)
  return 4*p*(1-p)*h
}
export function chatter(t,a,b,count=3) {
  return Math.sin(phase(t,a,b)*Math.PI*count)**2
}

// Hand-painted accent marks, flour and crumbs live on a separate transparent leaf.
export function rays(ctx,t,start,x,y,angle=0,length=10) {
  const v = phase(t,start,start+.75)
  if (!v || v===1) return
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle*Math.PI/180)
  ctx.globalAlpha = 1-v**3
  for (const side of [-1,0,1]) {
    ctx.save()
    ctx.rotate(side*.52)
    const r = length*(1-Math.abs(side)*.27)
    ctx.beginPath()
    ctx.moveTo(0,-v*r*.8-1)
    ctx.lineTo(-1.4,-r*(.45+1.2*v))
    ctx.lineTo(1.4,-r*(.45+1.2*v))
    ctx.closePath()
    ctx.strokeStyle='#fff0c7'
    ctx.lineWidth=1
    ctx.stroke()
    ctx.fillStyle='#f19a06'
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}
export function stars(ctx,t,start,x,y,spread=25) {
  for (let i=0;i<9;i++) {
    const p = pulse(t,start+i*.126,start+i*.126+.82)
    if (p<.001) continue
    const a = i*2.38
    ctx.save()
    ctx.translate(x+spread*Math.cos(a), y+spread*.67*Math.sin(a)-p*3)
    ctx.rotate(p*1.4)
    ctx.scale(p,p)
    ctx.beginPath()
    ctx.moveTo(0,-5)
    for (let side=0;side<4;side++) {
      ctx.quadraticCurveTo(0,0,5,0)
      ctx.rotate(Math.PI/2)
    }
    ctx.fillStyle = '#fffade'
    ctx.lineWidth=.65
    ctx.strokeStyle='#ed9f0c'
    ctx.stroke()
    ctx.fill()
    ctx.restore()
  }
}
export function hearts(ctx,t,start,x,y) {
  for (let i=0;i<3;i++) {
    const v = phase(t,start+i*.31,start+i*.31+1.65)
    if (v<=0 || v>=1) continue
    ctx.save()
    ctx.translate(x+(i-1)*7+Math.sin(8*v)*2,y-v*24+i*2)
    const size = Math.sin(v*Math.PI)**.45*(i===1?1:.7)
    ctx.rotate((i-1)*.25)
    ctx.scale(size,size)
    ctx.beginPath()
    ctx.moveTo(0,4)
    ctx.bezierCurveTo(-10,-3,-3,-8,0,-4)
    ctx.bezierCurveTo(3,-8,10,-3,0,4)
    ctx.fillStyle='#e94c39'
    ctx.strokeStyle='#ffecd1'
    ctx.lineWidth=1.4
    ctx.stroke()
    ctx.fill()
    ctx.restore()
  }
}
export function crumbs(ctx,t,start,x,y,strength=1,flour=false) {
  const s = t-start
  if (s<0 || s>1.8) return
  ctx.save()
  for (let i=0;i<62;i++) {
    const elapsed = s-(i%9)*.017
    if (elapsed<0) continue
    const dx = 66*Math.sin(i*17.7)*strength
    const dy = (-65-(i*37%75))*strength
    const px = x+elapsed*dx
    const py = y+elapsed*dy+105*elapsed**2
    if (py>y+3) continue
    ctx.save()
    ctx.translate(px,py)
    ctx.rotate(i+s*8)
    ctx.fillStyle = flour?'#fffaee':['#91470c','#ec9b31','#ffe797','#d4820e'][i%4]
    const r = .4+(i%8)*.135
    ctx.globalAlpha = 1-phase(elapsed,.65,1.15)
    ctx.fillRect(-r,-r*.48,r*2,r)
    ctx.restore()
  }
  ctx.restore()
}
export function swirl(ctx,t,x,y,r) {
  ctx.save()
  ctx.translate(x,y)
  ctx.lineWidth=.7
  for (let i=0;i<3;i++) {
    const angle=t*6+i*2.094
    ctx.beginPath()
    ctx.ellipse(0,i*2,r,6,-.12,angle,angle+1.17)
    ctx.strokeStyle=i===1?'#ffb620':'#fff2ce'
    ctx.stroke()
  }
  ctx.restore()
}
