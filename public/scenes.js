import { phase, ease, pulse, hop, chatter, rays, stars, hearts, crumbs, swirl } from './accents.js'
import { cues } from './book.js'

// Entry times of the four printed lines, measured against the Mandarin takes.
// These are local to each chapter, including the page-turn lead-in.
export const linesAt = [
  [],
  [.90,2.58,4.94,8.86],
  [.90,3.90,6.67,8.38],
  [.96,4.23,7.55,9.75],
  [.92,3.32,6.78,10.08],
  [.96,4.26,5.82,7.67],
  [.90,3.35,6.85,8.37],
  [.90,5.17,8.10,9.88],
  [.90,3.14,5.61,8.76],
  [.90,3.97,6.68,8.71],
  [.95,4.36,7.57,11.00]
]

// The poses below use their own timeline. Match each line and the end pose to
// the recording, so a tap or a backwards seek lands on the same gesture.
const actionBeats = [
  [],
  [0,.90,3.09,6.03,10.49,13.05],
  [0,.90,4.16,7.60,9.67,13.13],
  [0,1.10,4.42,8.15,11.43,13.61],
  [0,.90,3.98,8.67,12.18,14.73],
  [0,1,5.03,6.87,8.97,11.05],
  [0,.99,3.79,7.61,9.60,12.01],
  [0,1.03,5.53,9.39,12.45,14.89],
  [0,1.06,4.47,7.57,11.92,14.81],
  [0,.94,4.87,8.51,10.83,15.37],
  [0,1.11,4.46,8.37,12.79,16.09]
]

function syncToVoice(draw, page) {
  if (!actionBeats[page]?.length) return draw
  const times = [0, ...linesAt[page], cues[page]-cues[page-1]]
  const beats = actionBeats[page]
  return (seconds, actors, ink) => {
    let i = 0
    while (i < times.length-2 && seconds >= times[i+1]) i++
    const p = phase(seconds, times[i], times[i+1])
    draw(beats[i] + p*(beats[i+1]-beats[i]), actors, ink)
  }
}

// All sheets and individual prints, then the order from back to front.
export const sources = [
  [0,'chef','plate'], [1,'things'], [2,'props','pig2',13,15], [3,12],
  [4,'pig4','things'], [5,11], [6,'props','pig6',13,15], [7,'pig7'],
  [8,11,14,'props','pig8'], [9,'pig9'], [10,13,'pig10','things'], ['cheers']
]
export const cast = [
  ['chef','plate'], [['pig1','effects'],'flowers'], ['pig2','mum','egg'],
  ['pig3','bread','toaster','bills'], ['pig4','dad','phone'],
  [['principal','ribbon','fingers'],'pig5'], ['principal',['toast','pig6'],'egg'],
  ['pig7'], ['butter','pig8','ham','cheese','crumbs'],
  ['pig9'], ['mum','pig10','breakfast'], [['cheers','effects']]
]

// pose(sheet, quadrant, horizontal centre, baseline, size, degrees, opacity, mirrored, scaleY)
// A negative quadrant selects a single full-resolution cutout.
function kitchen(t,{chef,plate},ink) {
  const mix = chatter(t,.15,1.7,4)
  const tilt = pulse(t,1.6,2.18)
  const pose = t<1.69 ? 0 : t<2.32 ? 1 : t<3.18 ? 2 : 3
  chef(0,pose,49,87-2*tilt,83,mix*4-tilt*5)
  const serve = ease(t,2.97,3.56)
  plate('plate',-1,76,98-hop(t,3.07,3.74,5),49+5*serve,3*(1-serve))
  crumbs(ink,t,1.67,29,66,.86,true)
  stars(ink,t,2.08,29,38,18)
  rays(ink,t,3.45,80,69,31,9)
}

function newborn(t,{pig1,flowers},ink) {
  const breath = ease(t,7.52,9.44)-ease(t,10.33,10.68)
  const asks = chatter(t,10.49,11.34,2)+chatter(t,11.54,12.98,4)
  const wake = hop(t,3.22,4.3,3)
  const size = 83+8*breath+4*ease(t,10.37,10.76)
  const pose = t<3.35 ? 0 : t<6.36 ? 1 : t<10.46 ? 2 : 3
  const x = 52, y = 94-wake-asks*1.7-hop(t,10.38,10.92,5)
  const angle = 3*Math.sin(t*2)*pulse(t,.3,5.1)-2*asks-3*breath
  pig1(1,pose,x,y,size,angle)
  flowers('things',3,81,99,29,5*asks)
  hearts(ink,t,.92,38,44)
  // Work in the 627px print's coordinates, with the same pivot as the cutout.
  ink.save()
  ink.translate(x,y)
  ink.rotate(angle*Math.PI/180)
  ink.scale(size/627,size/627)
  ink.translate(-313.5,-627)
  if (pose===1 && t>4 && t<6) {
    ink.globalAlpha = 1-ease(t,5.75,6)
    ink.fillStyle='#fff4cc'
    ink.strokeStyle='#633311'
    ink.lineWidth=4
    for (let i=0;i<3;i++) {
      ink.beginPath()
      ink.arc(161+i*33,193,10*ease(t,4+i*.32,4.24+i*.32),0,Math.PI*2)
      ink.fill()
      ink.stroke()
    }
  }
  if (pose===2) {
    // Keep the tips in the open mouth as each wisp draws back into it.
    ink.translate(237,289)
    ink.strokeStyle='#fff7dd'
    for (let i=0;i<3;i++) {
      const p = phase(t,8.08+i*.18,9.64+i*.18)
      if (!p || p===1) continue
      const reach = ease(p,0,.35)-ease(p,.55,1)
      ink.globalAlpha = Math.sin(p*Math.PI)**.6
      ink.lineWidth = 4.5
      ink.beginPath()
      ink.moveTo(0,6*i-6)
      ink.quadraticCurveTo((15+i*11)*reach,-(25-i*11)*reach,
        (34+i*13)*reach,(-32+24*i)*reach)
      ink.stroke()
    }
  }
  ink.restore()
  rays(ink,t,10.43,75,20,21)
  rays(ink,t,11.59,28,46,-62,8)
}

function firstEgg(t,{mum,pig2,egg},ink) {
  const wind = pulse(t,3.93,4.76)
  const toss = pulse(t,4.42,5.21)
  const hit = pulse(t,7.17,7.64)
  const look = pulse(t,7.73,8.7)
  const pose = t<4.58 ? 0 : t<5.02 ? 1 : t<7.21 ? 2 : 3
  // After the impact the original high-resolution egg-on-head pose takes over.
  const landed = t>7.54
  const wobble = chatter(t,9.8,11.24,2)
  const join = ease(t,7.57,8.57)
  const search = t>5.01 && t<5.94
  const served = t>12.51
  const size = 82-5*wind-6*hit+5*ease(t,7.54,7.8)-25*join
  mum(13,t<11.96||served?2:3,84-11*join,91-hop(t,11.89,12.5,3),58*join,-4*join-3*wobble,join)
  if (served || search) pig2(15,served?1:0,49-20*join,94,size,-4*look)
  else pig2(landed?'pig2':2,landed?-1:pose,49-3*toss-20*join,94-hop(t,4.5,5.12,6),
    size,-4*wind+8*toss-7*look-3*wobble)
  if (t<4.58) {
    egg('props',0,54-2*wind,91-hop(t,2.44,2.72,2)-hop(t,3.02,3.3,2),28,-3+7*wind)
  } else if (t<5.44) {
    const a=phase(t,4.58,5.44)
    const size = 26*(1-ease(t,4.78,5.33))
    egg('props',0,76-17*a,34-30*a+size*.5-hop(t,4.58,5.44,5),size,-23+327*a)
  } else {
    const fall = phase(t,6.62,7.21)
    const size = 34*fall
    egg('props',0,63-9*fall,4+7*fall*fall+size*.5+5*hit,size,24*(1-fall)+9,landed?0:1)
  }
  rays(ink,t,4.62,73,44,45,11)
  rays(ink,t,7.14,32,23,-53,12)
  stars(ink,t,7.25,54,24,30)
  rays(ink,t,12.39,51,49,-15,7)
}

function rent(t,{pig3,bread,toaster,bills},ink) {
  const shock = hop(t,5.52,6.14,7)
  const sip = pulse(t,1.5,3.9)
  const panic = chatter(t,5.72,7.47,5)
  const idea = hop(t,11.31,11.97,6)
  const pose = t<5.58?0:t<8.1?1:t<11.42?2:3
  pig3(3,pose,55,92-shock-idea,78+4*sip+4*ease(t,11.37,11.63),
    5*sip+3*panic-5*pulse(t,8.88,10.61)-chatter(t,12.38,13.49,3)*3)
  const drop=ease(t,4.26,5.08)
  // Replace the unopened mail with the bills already in his hand.
  const opened=ease(t,5.26,5.58)-ease(t,8.1,8.44)
  bills(12,2,80-2*drop,51+44*drop-hop(t,5.04,5.32,4),31,36-46*drop,drop*(1-opened)*(1-ease(t,10.84,11.38)))
  const popped=hop(t,6.17,7.24,32)+hop(t,7.24,7.64,7)+hop(t,11.34,12.45,19)
  bread(12,1,17,89-popped-6*ease(t,6.11,6.38),21,-5+popped*.52)
  toaster(12,0,18,99-hop(t,6.12,6.39,2),32)
  rays(ink,t,5.6,77,21,27)
  rays(ink,t,6.53,16,38,-16,7)
  stars(ink,t,11.41,31,34,16)
}

function phoneCall(t,{pig4,dad,phone},ink) {
  // The speaker advances while the other end of the line listens.
  const enter = ease(t,3.28,4.29)
  const reply = ease(t,8.17,8.77)-ease(t,11.63,12.19)
  const secret = ease(t,5.41,6.19)-ease(t,7.32,7.98)
  const talk = chatter(t,.97,3.39,5)+chatter(t,9.30,11.69,5)
  const whisper = chatter(t,6.50,7.94,3)+chatter(t,12.24,14.16,4)
  const spy = t>5.62 && t<8.5
  pig4(spy?'pig4':4,spy?-1:t<8.5?0:2,52-27*enter+2*reply,91-2*talk,
    82-35*enter+6*reply+2*secret,-3*talk+4*secret-2*reply)
  dad(4,t<11.94?1:3,95-20*enter+2*reply,91-2*whisper-hop(t,4,4.71,7),
    51*enter-7*reply+2*secret,-5*secret-3*whisper,enter)
  phone('things',0,27+23*enter,99-hop(t,1.1,1.55,5)-hop(t,3.5,3.97,4),28-5*enter,3*talk-3*whisper)
  rays(ink,t,1.54,21,38,-38)
  rays(ink,t,4.13,83,33,37)
  stars(ink,t,5.67,23,53,18)
  rays(ink,t,9.63,45,46,6)
  rays(ink,t,12.11,85,42,61)
}

function award(t,{principal,ribbon,fingers,pig5},ink) {
  const lift = ease(t,2.16,2.87)
  const show = ease(t,2.66,3.6)
  const announce = chatter(t,5,8.47,5)+chatter(t,8.94,10.97,4)
  const pride = pulse(t,8.93,10.88)
  const surprised = hop(t,3.44,4.08,10)+hop(t,4.08,4.45,3)+hop(t,9.98,10.56,5)
  const height = 65+9*lift+3*pride
  const x = 39, y = 92-announce*1.6
  principal(5,t<2.62?0:1,x,y,height)
  const length = 43*show+6*pride
  // Hang the fold inside the fist. The fingers cover it on the same hinge.
  const gripX = x+(158-313.5)*height/627
  const gripY = y+(55-627)*height/627
  const angle = (1-show)*-28+Math.sin(5*(t-3))*7*Math.exp(-Math.max(t-3,0)*.37)+pride*7
  const radians = angle*Math.PI/180
  ribbon(11,0,gripX-length*Math.sin(radians),gripY+length*Math.cos(radians),length,angle)
  fingers(5,1,x,y,height,0,t<2.62?0:1)
  pig5(5,t<3.53?2:3,71,95-surprised,55+5*show+5*pride,4*pride)
  stars(ink,t,3.04,20,51,16)
  rays(ink,t,3.61,85,39,46)
  stars(ink,t,9.02,22,51,18)
}

function secondEgg(t,{principal,pig6,toast,egg},ink) {
  const flip = pulse(t,3.25,3.97)
  const reach = ease(t,9.71,10.91)
  const duck = pulse(t,11.39,11.93)
  const pose = t<3.37?0:t<4.72?1:2
  const landing = t>=10.91
  const watch = ease(t,3.48,4.87)
  principal(t<3.78?13:6,t<3.78?1:3,72+2*watch,93-hop(t,3.66,4.27,5),53+3*watch,0,landing?0:1)
  const x=33-3*watch+7*reach, y=92-4*flip-4*reach, size=63+17*reach
  if (landing) {
    pig6('pig6',-1,51,94,84-3*duck)
  } else if (t>=4.72 && t<9.71) {
    const idea = t>=6.39
    pig6(15,idea?3:2,34,93-hop(t,6.28,6.89,6),62+5*pulse(t,7.59,9.54),-3*pulse(t,4.75,5.92))
  } else {
    pig6(6,pose,x,y,size,5*flip,1,pose===0)
  }
  // The raised hoof in pose 2 is at (569,263) in its 627px print.
  // Carry the toast on that hoof until the two-character print takes over.
  const hoofX=x+size*(569-313.5)/627
  const hoofY=y+size*(263-627)/627
  toast('props',1,hoofX+5,hoofY+3,20,-14+18*reach,landing||t<9.71?0:1)
  if (t<3.37) {
    egg('props',0,29,90-hop(t,1.6,1.96,2.6)-hop(t,2,2.33,2),17)
  } else if (t<4.59) {
    const up = phase(t,3.37,4.59)
    egg('props',0,55+13*up,47-27*up-hop(t,3.37,4.59,7),21,20+340*up)
  } else {
    // Hold the egg high in slow motion during the explanation.
    const hang = ease(t,4.59,6.24)
    const fall = phase(t,10.42,11.57)
    const jiggle = hop(t,11.57,11.82,1.35)+hop(t,11.82,11.94,1)
    const tilt = (1-fall)*hang
    // Turn the egg flat as it comes to rest on the toast beside his hoof.
    const flat = ease(t,11.16,11.57)
    egg('props',0,68+5.7*hang+Math.sin(t*2)*3*tilt,20+17.4*fall**2-jiggle+2*duck,
      21,-13*Math.sin(t*3)*tilt-5*fall,1,false,1-.6*flat)
  }
  rays(ink,t,3.62,53,41,39)
  rays(ink,t,4.33,86,43,61,8)
  stars(ink,t,6.36,49,53,16)
  rays(ink,t,11.47,82,20,44,10)
}

function graduation(t,{pig7},ink) {
  const serious = chatter(t,5.54,6.9,3)+chatter(t,7.42,9.23,4)
  const laugh = chatter(t,9.33,11.62,5)
  const bow = pulse(t,12.38,14.33)
  const pose = t<5.52?0:t<9.38?1:t<12.53?2:3
  const tied = t>=14.06
  pig7(tied?'pig7':7,tied?-1:pose,50,94-2*serious-3*laugh-hop(t,14.03,14.58,4),
    85+6*ease(t,1.8,4.79)-6*ease(t,5.31,6.12)-6*bow,-2*serious+3*laugh-3*bow)
  // Hold the deadpan look until the principal breaks the silence.
  if (t>2.74 && t<5.49) {
    for (let i=0;i<3;i++) {
      ink.beginPath()
      ink.arc(28+i*7,13,2*ease(t,2.74+.68*i,3.02+.68*i),0,Math.PI*2)
      ink.fillStyle='#fff7da'
      ink.strokeStyle='#533116'
      ink.lineWidth=.5
      ink.fill()
      ink.stroke()
    }
  }
  rays(ink,t,5.45,76,26,66,9)
  hearts(ink,t,9.3,43,36)
  stars(ink,t,13.68,37,62,16)
}

function tumble(t,{pig8,butter,ham,cheese,crumbs:tray},ink) {
  // An eighth-turn changes the photographed view. Three full rotations,
  // then the last half-turn on the butter, with a slower wind-down.
  const turns = 3*phase(t,1.33,3.9)+.5*ease(t,4.51,6.4)
  const view = Math.round(turns*8)%8
  const step = Math.abs(Math.sin(turns*Math.PI*2))
  const skid = phase(t,6.37,7.96)
  const slip = ease(t,6.38,7.05)
  const arc = phase(t,7.76,12.92)
  const roll = ease(t,10.2,12.91)
  const impact = ease(t,12.56,13.09)
  const pat = ease(t,4.8,5.73)
  const kick = phase(t,6.5,7.86)
  const spin = -kick*360
  const radius = 11.5
  butter(11,1,87-26*pat-42*kick-radius*Math.sin(spin*Math.PI/180),
    86.5-hop(t,6.5,7.86,21)+radius*Math.cos(spin*Math.PI/180),
    23,spin,pat*(1-ease(t,7.4,8.02)))
  const x = 49+9*Math.sin(turns*Math.PI)+12*slip+14*Math.sin(arc*2*Math.PI)-10*arc
  const y = 92-6*step*(1-slip)-hop(t,6.34,7.76,10)-hop(t,7.76,12.94,32)+9*impact
  if (t<6.69) pig8(view%2?14:8,[0,0,1,1,2,2,1,3][view],x,y,69,-4*step,1,view===6)
  else {
    const airborne=t>=7.64
    const angle = -13*skid-181*roll
    // Keep the torso at the centre of the spin as he rolls headfirst.
    const size = 56-32*impact
    const r = angle*Math.PI/180
    pig8(airborne?'pig8':8,airborne?-1:3,x-size*.5*Math.sin(r),
      y+size*.5*(Math.cos(r)-1),size,angle,1-impact)
  }
  if (turns>0 && turns<3.48) swirl(ink,t,50,76,36)
  const slice=ease(t,8.14,9.43)
  ham('props',2,23+47*slice,88-26*slice-hop(t,8.17,9.77,11),37,18+335*slice,
    ease(t,7.83,8.51)*(1-ease(t,9.71,10.25)))
  const wrap=ease(t,9.86,11.31)
  cheese('props',3,83-52*wrap,85-30*wrap-hop(t,9.91,11.49,13),43,-28-282*wrap,
    ease(t,9.47,10.03)*(1-ease(t,11.54,12.04)))
  const slide=ease(t,11.49,12.64)
  tray(11,2,65-14*slide,108-hop(t,12.97,13.48,5),55+18*slide,0,slide)
  rays(ink,t,6.52,69,84,66)
  crumbs(ink,t,12.87,52,77,1.16)
  crumbs(ink,t,13.2,51,77,.73)
  stars(ink,t,13.75,50,60,24)
}

function crispy(t,{pig9},ink) {
  const peek = hop(t,3.19,3.73,5)
  const emerge = hop(t,4.9,5.61,6)
  const glance = ease(t,8.31,8.95)-ease(t,10.39,11.04)
  const blush = chatter(t,11.96,14.27,5)
  const pose = t<3.25?0:t<5?1:t<8.53?-1:t<10.85?2:3
  const size = 80+5*ease(t,4.78,5.2)+5*glance
  pig9(pose<0?'pig9':9,pose,50,97-peek-emerge-2*blush,
    size+3*pulse(t,2.51,3.52),chatter(t,.98,2.65,5)*4-5*glance+3*blush)
  crumbs(ink,t,1.02,50,61,.58)
  rays(ink,t,3.29,51,29,0,10)
  crumbs(ink,t,4.93,50,56,.78)
  stars(ink,t,5.06,50,46,37)
  rays(ink,t,10.89,77,38,54)
}

function home(t,{mum,pig10,breakfast},ink) {
  const step = chatter(t,.84,3.91,5)
  const walk = ease(t,.88,3.75)
  const hug = ease(t,4.55,6.38)
  const hold = t>=6.14
  const share = ease(t,3.43,4.29)
  mum(10,1,72-3*walk-5*hug,93-2*share-4*hug,61+4*share+5*hug,-5*hug,hold?0:1)
  if (hold) {
    const talk=chatter(t,8.37,10.52,4)+chatter(t,11.37,12.22,2)
    const squeeze = ease(t,12.74,13.89)
    const protest = chatter(t,13.04,15.64,6)
    // Only the squeeze print has melting cheese, just below the small hoof.
    const pose=t<8.33?-1:t<13.19?2:3
    pig10(pose<0?'pig10':10,pose,50,94-2*talk-2*protest-hop(t,6.17,6.84,4),
      84+6*pulse(t,6.18,7.97)+5*squeeze,3*talk-3*protest)
  } else {
    pig10(share>0?13:10,0,22+3*walk+8*hug,94-step*4,43+6*walk+7*hug,3*step+4*share+2*hug)
  }
  breakfast('things',1,33+47*share,83+16*share-hop(t,3.43,4.29,9),27+5*share,10*(1-share),share>0?1:0)
  rays(ink,t,3.84,77,52,60)
  hearts(ink,t,6.13,32,34)
  hearts(ink,t,9.08,69,32)
  rays(ink,t,13.14,19,52,-62,9)
  rays(ink,t,15.06,60,75,61,8)
}

function breakfastTogether(t,{cheers},ink) {
  cheers('cheers',-1,50,95,87)
  // The toast tips meet just below their noses.
  ink.save()
  ink.translate(49,47)
  ink.scale(.45,.45)
  stars(ink,t,1.12,0,0,11)
  hearts(ink,t,1.90,0,0)
  ink.restore()
  // A last curl of steam from each cup, then the picture comes to rest.
  ink.save()
  const steam=ink.createLinearGradient(0,55,0,72)
  steam.addColorStop(0,'#fff8e900')
  steam.addColorStop(1,'#fff8e9')
  ink.lineWidth=.54
  ink.strokeStyle=steam
  for (const x of [22,75]) {
    for (let i=0;i<3;i++) {
      const p=phase(t,1+i,3.55+i)
      const y=72-p*7
      const drift=Math.sin(p*6+i)*1.8
      ink.globalAlpha=.6*Math.sin(p*Math.PI)
      ink.beginPath()
      ink.moveTo(x+drift,y)
      ink.bezierCurveTo(x+5,y-4,x-4,y-6,x+drift,y-12)
      ink.stroke()
    }
  }
  ink.restore()
}

export const perform = [
  kitchen, newborn, firstEgg, rent, phoneCall, award,
  secondEgg, graduation, tumble, crispy, home, breakfastTogether
].map(syncToVoice)
