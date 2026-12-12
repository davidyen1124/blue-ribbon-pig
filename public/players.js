// A paper stage uses a 100 x 100 world, independent of the book's aspect ratio.
// Each actor has a hinge for page turns and a separate moving part. Nested transforms
// keep a held object on the same trajectory as its actor, even during a drag.
import { perform, cast, sources } from './scenes.js'

// Both editions must request the revised prints even with cached artwork.
const revised = new Set([9,10,'pig9','pig10'])
export function asset(name) {
  const folder = typeof name === 'number' ? 'players/' : 'paper/'
  return folder+name+'.webp'+(revised.has(name)?'?v=2':'')
}

export function playbill(page) {
  return sources[page].map(asset)
}

function layer(name) {
  const hinge = document.createElement('div')
  hinge.className = 'piece ensemble'
  hinge.dataset.part = name
  const stage = document.createElement('div')
  stage.className = 'playfield'
  hinge.append(stage)
  return [hinge,stage]
}

// The printed poses don't all split at the centre of their 1254px sheet.
// Cut along transparent gutters, measured separately for the two rows.
// The first row on page 9 is shorter than the full reveal below it.
const gutters = {
  3:  {columns:[622,593]},
  4:  {row:623},
  8:  {row:618},
  9:  {row:600,columns:[626,627]},
  10: {row:619},
  12: {columns:[627,602]},
  13: {columns:[627,619]}
}

function selectPrint(el,source,cell) {
  el.style.backgroundImage = 'url('+asset(source)+')'
  if (cell<0) {
    el.style.inset = '0'
    el.style.backgroundSize = 'contain'
    el.style.backgroundPosition = 'center bottom'
    return
  }
  const lower = cell>1, right = cell%2===1
  const split = gutters[source]
  const midX = (split?.columns?.[Number(lower)] ?? 627)/1254
  const midY = (split?.row ?? 627)/1254
  const w = right ? 1-midX : midX
  const h = lower ? 1-midY : midY
  // Fit the whole rectangular frame on the square stage without stretching it.
  const scale = Math.max(w,h)
  const margin = (1-w/scale)*50
  el.style.inset = ((1-h/scale)*100)+'% '+margin+'% 0'
  el.style.backgroundSize = 100/w+'% '+100/h+'%'
  el.style.backgroundPosition = (right?'100%':'0')+' '+(lower?'100%':'0')
}

function puppet(art,name) {
  const el = document.createElement('div')
  el.className = 'actor'
  el.dataset.actor = name
  const cutout = document.createElement('div')
  cutout.className = 'print'
  el.append(cutout)
  art.append(el)
  let last, lastCell, unit
  // The anchor is the bottom centre of the square print. Artwork in sheets
  // is selected with a discrete cut, like replacing a stop-motion puppet.
  return function pose(source,cell,x,y,size,angle=0,opacity=1,mirror=false,scaleY=1) {
    // WebKit rasterizes a filtered layer at its layout size. Give an actor
    // entering from zero a larger backing as it grows, even after a seek.
    if (!unit || size>unit) {
      unit = Math.max(36,Math.ceil(size/24)*24)
      el.style.width = unit+'%'
      el.style.height = unit+'%'
      el.style.left = -unit/2+'%'
      el.style.top = -unit+'%'
    }
    if (last!==source || lastCell!==cell) {
      selectPrint(cutout,source,cell)
      el.dataset.art = source
      el.dataset.pose = cell
      last = source
      lastCell = cell
    }
    el.style.transform = 'translate3d('+x*100/unit+'%,'+y*100/unit+'%,0) rotate('+angle+'deg) scale('+(mirror?-1:1)*size/unit+','+scaleY*size/unit+')'
    el.style.opacity = opacity
  }
}

export function players(page,scene) {
  const actors = {}
  const paper = document.createElement('canvas')
  paper.width = paper.height = 800
  // A group shares a hinge, so the hand and its prop also fold as one.
  for (const part of cast[page]) {
    const names = Array.isArray(part) ? part : [part]
    const [hinge,art] = layer(names[0])
    scene.append(hinge)
    for (const name of names) {
      if (name==='effects') art.append(paper)
      else actors[name] = puppet(art,name)
    }
  }
  if (!paper.parentNode) {
    const [hinge,art] = layer('effects')
    art.append(paper)
    scene.append(hinge)
  }
  const ctx = paper.getContext('2d')
  ctx.scale(8,8)
  ctx.lineCap = ctx.lineJoin = 'round'
  let lastTime
  return time => {
    if (lastTime===time) return
    lastTime = time
    ctx.clearRect(0,0,100,100)
    perform[page](time,actors,ctx)
  }
}
