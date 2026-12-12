// A thin, flexible leaf. Integrate successive tangents from the bound edge
// to the free edge. The bend runs down the sheet as the reader turns it.
// Each strip keeps its arc length in 3D, with a different normal for lighting.
const byId = id => document.getElementById(id)
const canvas = byId('turn')
const ctx = canvas.getContext('2d')
const book = byId('reader')
const portrait = matchMedia('(max-aspect-ratio: 1/1)')
const {abs, sin, cos, PI} = Math
const badge = new Image()
badge.src = 'art/logo.webp'
let stamp

// The pig stamp is a luminance mask on the typeset page.
function drawStamp(g, box) {
  if (!badge.naturalWidth) return
  if (!stamp) {
    stamp = surface(240,160)
    const ink = stamp.getContext('2d')
    ink.drawImage(badge,0,0,240,160)
    const pixels = ink.getImageData(0,0,240,160)
    const {data} = pixels
    for (let i=0;i<data.length;i+=4) {
      data[i+3] = data[i]
      data[i] = 8
      data[i+1] = 38
      data[i+2] = 129
    }
    ink.putImageData(pixels,0,0)
  }
  g.drawImage(stamp,...box)
}

function surface(w,h) {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w)
  c.height = Math.ceil(h)
  return c
}

// Static type stays selectable. Only a page in motion needs a raster copy.
function copyInk(g, bounds, x0, y0) {
  const rect = el => {
    const box = el.getBoundingClientRect()
    return [box.left-bounds.left-x0,box.top-bounds.top-y0,box.width,box.height]
  }
  const drawImage = el => {
    const [x,y,w,h] = rect(el)
    if (w && el.naturalWidth) g.drawImage(el,x,y,w,h)
  }
  const drawType = (el,center=false) => {
    const [x,y,w,h] = rect(el)
    if (!w || !h) return
    const style = getComputedStyle(el)
    g.font = style.fontWeight+' '+style.fontSize+' '+style.fontFamily
    g.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
    g.fillStyle = style.color
    g.textAlign = center?'center':'left'
    g.textBaseline = 'middle'
    g.fillText(el.textContent,x+(center?w/2:parseFloat(style.textIndent)||0),y+h*.53)
  }
  g.save()
  g.globalCompositeOperation = 'multiply'
  drawImage(byId('sketch'))
  drawStamp(g,rect(byId('brand').firstElementChild))
  drawType(byId('brand').lastElementChild)
  if (!byId('leaf').hidden) {
    const title = byId('heading')
    drawType(title)
    const [x,y,w,h] = rect(title)
    g.beginPath()
    g.moveTo(x,y+h)
    g.quadraticCurveTo(x+w*.4,y+h*.83,x+w*.97,y+h*.95)
    g.quadraticCurveTo(x+w*.52,y+h*.93,x,y+h*1.035)
    g.fillStyle='#f3af18'
    g.fill()
    for (const line of byId('lines').children) drawType(line)
    const number = byId('number')
    drawType(number,true)
    const [nx,ny,nw,nh] = rect(number)
    g.fillStyle = '#75432490'
    g.fillRect(nx,ny+nh/2,nh*2.15,1)
    g.fillRect(nx+nw-nh*2.15,ny+nh/2,nh*2.15,1)
  } else {
    drawImage(byId('title'))
    drawType(byId('front').querySelector('p'),true)
    g.globalCompositeOperation='source-over'
    for (const el of document.querySelectorAll('.modes button')) {
      const [x,y,w,h] = rect(el)
      g.fillStyle = el.id==='listen'?'#052ca7':'#fff1d3'
      g.beginPath()
      g.roundRect(x,y,w,h,h/2)
      g.fill()
      const svg = el.firstElementChild
      const [ix,iy,iw,ih] = rect(svg)
      const listen = el.id==='listen'
      const symbol = byId(listen?'play':'book')
      const icon = new Path2D(symbol.firstElementChild.getAttribute('d'))
      g.save()
      g.translate(ix,iy)
      g.scale(iw/(listen?24:26),ih/24)
      g.lineWidth = 2
      g.fillStyle = g.strokeStyle = getComputedStyle(el).color
      if (listen) g.fill(icon)
      else g.stroke(icon)
      g.restore()
      g.save()
      g.translate((iw+h*.14)/2,0)
      drawType(el,true)
      g.restore()
    }
  }
  g.restore()
}

function texture(bounds, left, top, width, height, print) {
  const table = byId('table')
  const scale = Math.min(1.65, devicePixelRatio || 1)
  const sheet = surface(width*scale,height*scale)
  const g = sheet.getContext('2d')
  g.scale(scale,scale)
  g.fillStyle = '#ffebce'
  g.fillRect(0,0,width,height)
  if (table.naturalWidth) g.drawImage(table,-left-width*.02,-top-height*.021,bounds.width+width*.04,bounds.height+height*.042)
  if (print) copyInk(g,bounds,left,top)
  return sheet
}

function vertices(t, width, height, spine, center, single, count) {
  const rows = []
  const phase = t*PI
  const bend = sin(phase)
  const start = phase + bend * (.87 - .48*t)
  const curve = bend * (1.65 - .47*t)
  let x=0, z=0
  for (let i=0;i<=count;i++) {
    const s=i/count
    const angle = start - curve*(s-.5/count) + .18*bend*sin(PI*s)
    if (i) {
      x += cos(angle)/count
      z += sin(angle)/count
    }
    const scale = 1/(1-z*(single?.115:.205))
    const lean = -.086*bend*s
    // The top edge dips into the spine, the rest of the page bows outward.
    const rise = single ? 0 : height*(.026-.052*Math.sin(Math.PI*(s**.49)))
    const reach = (height*.5-rise)*scale
    const middle = center - width*(.045*z+.025*s*s*bend)
    const screen = spine+x*scale*width
    rows.push({x:screen,y:middle-reach,h:reach*2,skew:lean,angle,z})
  }
  return rows
}

function shadow(rows, width, height, amount) {
  const tip=rows.at(-1), root=rows[0]
  const x=root.x
  const spread=width*amount*.21
  const left=Math.min(x,tip.x) - spread*.6
  const right=Math.max(x,tip.x) + spread*1.38
  const grad=ctx.createLinearGradient(left,0,right,0)
  grad.addColorStop(0,'rgba(49,19,3,0)')
  grad.addColorStop(.32,'rgba(53,24,6,.28)')
  grad.addColorStop(.55,'rgba(50,20,4,.40)')
  grad.addColorStop(1,'rgba(67,31,7,0)')
  ctx.save()
  ctx.globalAlpha=Math.sqrt(amount)
  ctx.fillStyle=grad
  ctx.filter='blur('+width*.018+'px)'
  ctx.fillRect(left,root.y+height*.012,right-left,root.h)
  ctx.restore()
}

// Project a narrow vertical strip, including the twist at the turning corner.
// A fractional overlap keeps the paper continuous on high-DPI screens.
function drawSheet(rows, face, reverse, amount) {
  const count=rows.length-1
  for (let i=0;i<count;i++) {
    const a=rows[i], b=rows[i+1]
    const front=b.x>a.x
    const tex=front?face:reverse
    const edge=Math.min(a.x,b.x)
    const w=abs(a.x-b.x)+.94
    const h=(a.h+b.h)/2
    const start=front?i:count-i-1
    const slice=tex.width/count
    ctx.save()
    ctx.translate(edge-.46,(a.y+b.y)/2)
    const tilt=(a.skew+b.skew)*.5
    ctx.transform(1,0,tilt,1,-tilt*h*.5,0)
    ctx.drawImage(tex,start*slice,0,slice,tex.height,0,0,w,h)
    const dark=amount*(.09+.37*(1-abs(cos(a.angle)))+.09*sin(2*a.angle))
    ctx.fillStyle='rgba(67,31,10,'+dark+')'
    ctx.fillRect(0,0,w,h)
    const glint=amount*Math.pow(Math.max(0,cos(a.angle-.62)),12)
    if (glint>.01) {
      ctx.fillStyle='rgba(255,253,231,'+(glint*.33)+')'
      ctx.fillRect(0,0,w,h)
    }
    ctx.restore()
  }
}

export function prepareTurn(forward, oldPage, newPage, print) {
  const bounds=book.getBoundingClientRect()
  const single=portrait.matches
  const {width:w,height:h}=bounds
  const spine=w*(single?.067:.491)
  const width=w*(single?.843:.396)
  const height=h*(single?.793:.746)
  const center=h*(single?.482:.483)
  const top=center-height/2
  const printOnFront=single
  const printOutgoing=single===forward
  const ratio=Math.min(devicePixelRatio||1,1.65)
  canvas.width=Math.round(w*ratio)
  canvas.height=Math.round(h*ratio)
  ctx.setTransform(ratio,0,0,ratio,0,0)
  // The opposite face carries the words that will land on the left page.
  if (!printOutgoing) print(newPage)
  const printed=texture(bounds,single?spine:spine-width,top,width,height,true)
  const paper=texture(bounds,spine,top,width,height,false)
  if (!printOutgoing) print(oldPage)
  const front=printOnFront?printed:paper
  const back=printOnFront?paper:printed
  const count=Math.max(90,Math.min(260,Math.round(width*.42)))
  let started=false
  return progress => {
    if (progress <= 0) {
      if (started && printOutgoing) print(oldPage)
      started=false
      canvas.hidden=true
      return
    }
    if (!started) {
      if (printOutgoing) print(newPage)
      canvas.hidden=false
      started=true
    }
    const t=forward?progress:1-progress
    const eased=t*t*(3-2*t)
    const rows=vertices(eased,width,height,spine,center,single,count)
    ctx.clearRect(0,0,w,h)
    shadow(rows,width,height,sin(eased*PI))
    drawSheet(rows,front,back,sin(eased*PI))
  }
}

export function clearTurn() {
  canvas.hidden=true
  canvas.width=canvas.height=1
}
