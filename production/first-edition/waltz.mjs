// 阿排的早餐圓舞曲. Render the seamless 32-bar score with node production/waltz.mjs
import { execFileSync } from 'node:child_process'
const rate = 44100
const beat = 60 / 122
const length = Math.round(32 * 3 * beat * rate)
const room = [new Float32Array(length), new Float32Array(length)]
const chords = {
  C: [36, 55, 60, 64], C6:[40, 55, 60, 69], C7: [36, 58, 64, 67],
  F: [41, 57, 60, 65], Fm: [41, 56, 60, 65], D: [38, 57, 60, 65],
  G: [43, 55, 59, 65], G9:[43, 57, 59, 65], B: [35, 55, 62, 67],
  E: [40, 56, 62, 64], Em: [40, 55, 59, 64], A:[33, 57, 60, 64],
  A7:[33, 55, 61, 64], D7:[38, 54, 60, 64], Cs:[43, 55, 60, 64]
}
// Half-beat cells. A zero lets the previous note ring out.
const bars = [
  ['C',76,0,79,81,79,0], ['B',74,0,0,0,71,74], ['A',72,76,0,79,76,0], ['Em',71,0,0,0,0,0],
  ['F',69,0,72,76,77,0], ['C6',76,0,72,0,67,0], ['D',69,71,72,76,74,0], ['G',71,0,0,0,72,74],
  ['C',76,0,79,81,79,0], ['B',74,0,0,0,71,74], ['A',72,76,0,79,81,0], ['C7',82,0,0,0,79,0],
  ['F',81,0,77,0,76,0], ['Fm',80,0,77,0,74,0], ['Cs',76,0,0,72,74,0], ['G9',0,0,0,0,76,77],
  ['E',80,0,83,0,80,0], ['A',81,0,0,0,76,0], ['D7',78,0,81,0,78,0], ['G',79,0,0,0,74,0],
  ['Em',71,74,79,0,83,0], ['A7',81,0,76,0,73,0], ['D',74,0,77,76,74,0], ['G9',71,0,0,0,72,74],
  ['C',76,0,79,81,79,0], ['B',74,0,0,0,71,74], ['A',72,76,0,79,81,0], ['C7',82,0,0,0,79,0],
  ['F',81,0,77,0,72,0], ['Fm',68,0,72,0,77,0], ['Cs',76,79,0,76,72,0], ['G',0,0,0,0,67,71]
]
const timbres = {
  bass: [[1,1,0.22],[2,.45,.115],[3,.22,.08],[4,.12,.063]],
  pluck: [[1,1,.12],[2,.32,.07],[3,.16,.09],[4,.08,.073]],
  celesta: [[1,1,.48],[1.003,.12,.32],[2,.16,.13],[3.01,.085,.09],[5.43,.12,.054]],
  chime: [[1,1,.59],[2.004,.22,.31],[3.02,.1,.15],[5,.08,.095]]
}
function note(time, midi, volume, pan, kind) {
  const start = Math.round(time * beat * rate)
  const omega = 2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)
  const partials = timbres[kind]
  const end = Math.floor(rate * partials[0][2] * 6)
  for (let i = 0; i < end; i++) {
    const t = i / rate
    let signal = 0
    for (const [h, g, decay] of partials)
      signal += g * Math.exp(-t / decay) * Math.sin(omega * h * t)
    signal *= Math.min(1,t*130,(end-i)/850) * volume
    const pos = (start + i) % length
    room[0][pos] += signal * (1 - pan)
    room[1][pos] += signal * (1 + pan)
  }
}
bars.forEach(([symbol,...melody], bar) => {
  const [root,...upper] = chords[symbol]
  const t = bar * 3
  note(t,root,.32,-.04,'bass')
  if(bar%4===3) note(t+2.51,root+7,.16,-.08,'bass')
  for (let b=1;b<=2;b++) upper.forEach((pitch,i) =>
    note(t+b+.024+.014*i, pitch, b===1?.071:.057, -.21, 'pluck'))
  melody.forEach((pitch,i) => {
    if (!pitch) return
    const onset = t + i * .5 + (i%2)*.054
    note(onset, pitch, (i===0?.155:.117), .135, 'celesta')
    if ((bar>=16 && bar<24) || (bar%4===0 && i===0))
      note(onset+.008, pitch+12, .03, -.2, 'chime')
  })
})
const samples=Buffer.alloc(length*4)
room.forEach((channel,c) => {
  const source = channel.slice()
  for (const [delay,gain] of [[.043,.12],[.075,.08],[.134,.062],[.226,.044],[.351,.032],[.472,.019]]) {
    const d = Math.round((delay + c*.013) * rate)
    for(let i=0;i<length;i++) channel[i]+=source[(i+length-d)%length]*gain
  }
  for(let i=0;i<length;i++) samples.writeInt16LE(Math.round(Math.tanh(channel[i])*9500),i*4+c*2)
})
execFileSync('ffmpeg',['-v','error','-y','-f','s16le','-ar',String(rate),'-ac','2','-i','pipe:0','-codec:a','libmp3lame','-b:a','128k','-metadata','title=阿排的早餐圓舞曲','production/first-edition/audio/waltz.mp3'],{input:samples})
