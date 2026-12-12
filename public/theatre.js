// Cutouts use percentages of the paper stage, measured from its lower left.
// Each is a rigid leaf with its own hinge and natural resting angle.
const sets = [
  ['kitchen', ['chef',10,14,80,86,'sway'], ['whisk',-3,4,46,22], ['plate',46,2,55,34]],
  ['barn', ['pig1',9,6,93,91,'rock'], ['flowers',64,0,34,29,'sway']],
  ['kitchen', ['pig2',10,6,80,89,'sway'], ['toast',69,2,29,23,'rock'], ['whisk',-1,6,34,17]],
  ['taipei', ['pig3',14,12,79,85,'rock'], ['toaster',1,2,32,32,'sway']],
  ['campus', ['pig4',11,11,84,85,'sway'], ['phone',-2,2,37,34,'rock']],
  ['school', ['pig5',8,11,89,87,'rock'], ['whisk',54,3,44,19]],
  ['school', ['pig6',10,9,83,78,'rock'], ['egg',58,66,24,19,'egg'], ['whisk',-2,3,43,18]],
  ['school', ['pig7',3,10,94,86,'rock'], ['whisk',50,3,44,19]],
  ['kitchen', ['pig8',10,13,76,80,'slip'], ['ham',1,60,24,24,'float'], ['cheese',75,55,26,27,'float'], ['whisk',-1,4,43,17]],
  ['kitchen', ['pig9',3,2,95,89,'rock']],
  ['kitchen', ['pig10',8,9,85,89,'rock'], ['breakfast',60,-2,40,36,'sway']]
]
const tiles = {
  egg:['props','0 0'], toast:['props','100% 0'], ham:['props','0 100%'], cheese:['props','100% 100%'],
  phone:['things','0 0'], breakfast:['things','100% 0'], toaster:['things','0 100%'], flowers:['things','100% 100%']
}

const files = new Map()
function image(name) {
  if (!files.has(name)) {
    const img = new Image()
    img.alt = ''
    img.src = 'paper/' + name + '.webp'
    files.set(name,img)
  }
  return files.get(name)
}
export function preload(n) {
  if (!sets[n]) return
  const [scenery,...actors] = sets[n]
  return Promise.allSettled([scenery,...actors.map(([name]) => tiles[name]?.[0] || name)]
    .map(name => image(name).decode()))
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
  scene.append(cutout([back,0,0,100,86,'scenery']),...actors.map(cutout))
  return scene
}

export function unfold(scene, reduced) {
  scene.classList.add('alive')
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

// A tap rocks the character on its hinge, followed by the smaller props.
export function bounce(scene) {
  const actors = Array.from(scene.children).slice(1)
  if (actors[0].getAnimations().length) return
  actors.forEach((piece,i) => {
    const tilt = i%2 ? -5 : 4
    piece.animate([
      {transform:'rotateX(0deg) rotate(0deg)'},
      {transform:'rotateX(23deg) rotate('+tilt+'deg)', offset:.26},
      {transform:'rotateX(-10deg) rotate('+(-tilt*.8)+'deg)', offset:.53},
      {transform:'rotateX(6deg) rotate('+tilt*.34+'deg)', offset:.75},
      {transform:'rotateX(0deg) rotate(0deg)'}
    ],{duration:640,delay:i*80,easing:'ease-in-out'})
  })
}
