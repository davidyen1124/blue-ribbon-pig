import { players, playbill } from './players.js'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

// Cutouts use percentages of the paper stage, measured from its lower left.
// Each is a rigid leaf with its own hinge and natural resting angle.
const sets = [
  ['kitchen', ['chef',10,14,80,86], ['whisk',-3,4,46,22], ['plate',46,2,55,34]],
  ['barn', ['pig1',9,6,93,91], ['flowers',64,0,34,29]],
  ['kitchen', ['pig2',10,6,80,89], ['toast',69,2,29,23], ['whisk',-1,6,34,17]],
  ['taipei', ['pig3',14,12,79,85], ['toaster',1,2,32,32]],
  ['campus', ['pig4',11,11,84,85], ['phone',-2,2,37,34]],
  ['school', ['pig5',8,11,89,87], ['whisk',54,3,44,19]],
  ['school', ['pig6',10,9,83,78], ['egg',58,66,24,19], ['whisk',-2,3,43,18]],
  ['school', ['pig7',3,10,94,86], ['whisk',50,3,44,19]],
  ['kitchen', ['pig8',10,13,76,80], ['ham',1,60,24,24], ['cheese',75,55,26,27], ['whisk',-1,4,43,17]],
  ['kitchen', ['pig9',3,2,95,89]],
  ['kitchen', ['pig10',8,9,85,89], ['breakfast',60,-2,40,36]]
]
const tiles = {
  egg:['props','0 0'], toast:['props','100% 0'], ham:['props','0 100%'], cheese:['props','100% 100%'],
  phone:['things','0 0'], breakfast:['things','100% 0'], toaster:['things','0 100%'], flowers:['things','100% 100%']
}

// The original illustration is also the still edition for reduced motion.
const files = new Map()
function file(src) {
  if (!files.has(src)) {
    const img = new Image()
    img.alt = ''
    img.src = src
    files.set(src,img)
  }
  return files.get(src)
}
function image(name) {
  return file('paper/'+name+'.webp')
}
export function preload(n) {
  if (!sets[n]) return
  const [scenery,...actors] = sets[n]
  const assets = reducedMotion.matches
    ? actors.map(([name]) => image(tiles[name]?.[0] || name))
    : playbill(n).map(file)
  return Promise.allSettled([image(scenery),...assets].map(img=>img.decode()))
}

function cutout([name,x,y,w,h,action='']) {
  const piece = document.createElement('div')
  piece.className = 'piece ' + action
  piece.dataset.part = name
  for (const [key,num] of Object.entries({x,y,w,h})) piece.style.setProperty('--'+key,num+'%')
  const motion = document.createElement('div')
  motion.className = 'motion'
  if (tiles[name]) {
    const [sheet,position] = tiles[name]
    const tile = document.createElement('span')
    tile.className = 'tile'
    tile.style.backgroundImage = 'url(' + image(sheet).src + ')'
    tile.style.setProperty('--pos',position)
    motion.append(tile)
  } else {
    motion.append(image(name).cloneNode())
  }
  piece.append(motion)
  return piece
}

export function build(n) {
  const [back,...actors] = sets[n]
  const scene = document.createElement('div')
  scene.className = 'theatre'
  scene.append(cutout([back,0,0,100,86,'scenery']))
  if (reducedMotion.matches || !n) scene.append(...actors.map(cutout))
  if (!reducedMotion.matches) {
    if (n) {
      scene.draw = players(n,scene)
      scene.draw(0)
    } else {
      // Keep the cover in its printed pose until the reader taps the chef.
      scene.classList.add('cover')
      let action
      scene.draw = time => {
        const active = time>=0 && time<=4.65
        scene.classList.toggle('cooking',active)
        if (!active) return
        action ??= players(0,scene)
        action(time)
      }
    }
  }
  return scene
}

export function unfold(scene, reduced) {
  if (reduced) return
  Array.from(scene.children).forEach((piece,i) => {
    piece.animate([
      {transform:'rotateX(89.9deg)', opacity:0},
      {transform:'rotateX(78deg)',opacity:1,offset:.12},
      {transform:'rotateX(-6deg)', offset:.68},
      {transform:'rotateX(2.5deg)',offset:.86},
      {transform:'rotateX(0deg)'}
    ],{duration:550 + i*23, delay:i*52, easing:'cubic-bezier(.22,.55,.42,1)',fill:'backwards'})
  })
}

export function fold(scene) {
  scene.hidden = false
  return Array.from(scene.children).map((piece,i) => {
    for (const anim of piece.getAnimations()) anim.cancel()
    const anim = piece.animate([
      {transform:'rotateX(0deg)'},
      {transform:'rotateX(12deg)',offset:.27},
      {transform:'rotateX(84deg)',opacity:1,offset:.93},
      {transform:'rotateX(90deg)',opacity:0}
    ],{duration:205,delay:(scene.children.length-1-i)*14,easing:'ease-in-out',fill:'both'})
    anim.pause()
    return anim
  })
}
