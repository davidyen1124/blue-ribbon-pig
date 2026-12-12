import { pages, cues } from './book.js'
import { preload, build, fold, unfold } from './theatre.js'
import { linesAt } from './scenes.js'
import { prepareTurn, clearTurn } from './page-turn.js'

const byId = id => document.getElementById(id)
const reader = byId('reader')
const voice = byId('voice')
const music = byId('music')
const soundtrack = byId('soundtrack')
const stage = byId('stage')
const progress = document.createElement('input')
progress.type = 'range'
progress.id = 'progress'
progress.min = 0
progress.max = 1000
progress.value = 0
progress.setAttribute('aria-label','本頁旁白進度')
const narration = byId('narrate')
const restart = byId('restart')
const next = byId('next')
const dots = byId('dots')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const ending = pages.length + 1
let page = 0
let listenAgain = false
let musicEnabled = true
let progressFrame, noticeTimeout, drag, motion

function notify(message) {
  const notice = byId('notice')
  notice.textContent = message
  notice.hidden = false
  clearTimeout(noticeTimeout)
  noticeTimeout = setTimeout(() => { notice.hidden = true }, 3200)
}

function setControl(button, symbol, label) {
  button.querySelector('use').setAttribute('href', '#' + symbol)
  button.title = label
  button.setAttribute('aria-label', label)
}

function print(n) {
  byId('front').hidden = !!n
  byId('ending').hidden = n!==ending
  byId('leaf').hidden = !n || n===ending
  if (!n || n===ending) return
  const {title,lines} = pages[n-1]
  byId('number').textContent = String(n).padStart(2,'0')
  byId('heading').textContent = title
  byId('lines').replaceChildren(...lines.map((line,i) => {
    const button = document.createElement('button')
    button.type = 'button'
    if (line.startsWith('「')) button.className = 'quote'
    button.textContent = line
    button.addEventListener('click', () => {
      if (page===n) replay(linesAt[n][i])
    })
    return button
  }))
  // Fit the longest line to the usable portion of the leaf.
  const widest = Math.max(...lines.map(s => s.length))
  byId('lines').style.setProperty('--fit',Math.min(1,14/widest))
}

// The turn also prints offscreen copies. Focus replay only on the settled page.
function showPage(n) {
  print(n)
  if (n===ending) restart.focus({preventScroll:true})
}

// In listen mode the audio is the clock, including while paused or seeking.
// Self-reading uses its own one-shot clock, independent of the instrumental.
let mounted, silentFrame, useAudio = false
function paint(time) {
  if (mounted!==page) return
  stage.firstElementChild.draw?.(time)
  if (!page || page===ending) return
  const line = linesAt[page].findLastIndex(start=>start<=time)
  const current = byId('lines').children[line]
  const previous = byId('lines').querySelector('.speaking')
  if (current!==previous) {
    previous?.classList.remove('speaking')
    current?.classList.add('speaking')
  }
}
function runSilent(offset) {
  cancelAnimationFrame(silentFrame)
  if (reduced.matches) return
  const duration = page===ending ? 5.6 : page ? cues[page]-cues[page-1] : 4.7
  const silentStart = performance.now()-offset*1000
  function frame(now) {
    if (mounted!==page || useAudio) return
    const seconds = (now-silentStart)/1000
    if (page || seconds>=0) paint(Math.min(seconds,duration))
    if (seconds<duration) silentFrame = requestAnimationFrame(frame)
  }
  frame(performance.now())
}
function replay(offset) {
  if (!page || page===ending) {
    runSilent(0)
  } else if (!voice.paused || reduced.matches) {
    voice.currentTime = cues[page-1]+offset
    useAudio = true
    updateProgress()
  } else {
    useAudio = false
    runSilent(offset)
  }
}

function mount(n,animate) {
  cancelAnimationFrame(silentFrame)
  mounted = n
  const scene = build(n)
  stage.replaceChildren(scene)
  stage.setAttribute('role','img')
  stage.setAttribute('aria-label',n===ending ? '阿排和媽媽用兩片吐司乾杯，一起吃早餐。' : n ? pages[n-1].alt :
    '阿排戴著廚師帽，繫著藍帶，鼻頭沾了麵粉，面前放著一盤藍帶豬排。')
  const ready = preload(n)
  function begin() {
    if (useAudio && page) paint(voice.currentTime-cues[page-1])
    else if (n) runSilent(.57)
    else runSilent(-3.5)
  }
  if (!animate || reduced.matches) {
    unfold(scene,true)
    begin()
  } else {
    // On a cold load the cutouts can arrive after their entrance would end.
    // Wait for these pieces, never for the rest of the book.
    scene.hidden = true
    Promise.allSettled([ready, byId('table').decode()]).then(() => {
      if (!scene.isConnected || !scene.hidden) return
      scene.hidden = false
      unfold(scene,reduced.matches)
      begin()
    })
  }
  preload(n+1)
  preload(n-1)
}

// A drag and an automatic page turn drive the same hinge and paper geometry.
// The narration, selected dot and page number change only on commitment.
function createTurn(from,to) {
  preload(to)
  const forward = to > from
  const single = matchMedia('(max-aspect-ratio:1/1)').matches
  const draw = prepareTurn(forward,from,to,print)
  const folds = fold(stage.firstElementChild)
  let frame, opened = false, committed = false, position = 0
  function open() {
    if (opened) return
    mount(to,true)
    opened = true
  }
  function show(p) {
    position = p
    const elapsed = p*840
    if (!opened) {
      for (const fold of folds) fold.currentTime = Math.min(elapsed,300)
    }
    const travel = (elapsed-210)/630
    draw(travel)
    // A single-page spread uncovers the new stage as the page exits left.
    if (committed && forward && travel > (single ? .52 : .57)) open()
  }
  function finish() {
    cancelAnimationFrame(frame)
    clearTurn()
    if (committed) {
      showPage(to)
      open()
    } else {
      print(from)
      for (const fold of folds) fold.cancel()
    }
    motion = null
  }
  function release(commit) {
    committed = commit
    const begin = performance.now()
    const start = position
    const delta = Number(commit)-start
    const duration = Math.max(130,Math.abs(delta)*840)
    function update(now) {
      const fraction = Math.max(0,(now-begin)/duration)
      if (fraction >= 1) return finish()
      show(start+fraction*delta)
      frame = requestAnimationFrame(update)
    }
    frame = requestAnimationFrame(update)
  }
  return {from,to,show,finish,release}
}

function turn(from,to) {
  if (motion && drag?.turn === motion && motion.from === from && motion.to === to) {
    motion.release(true)
    drag = null
    return
  }
  motion?.finish()
  drag = null
  if (reduced.matches || from===to || !byId('table').naturalWidth) {
    showPage(to)
    mount(to,false)
    return
  }
  motion = createTurn(from,to)
  motion.release(true)
}
function settle() {
  motion?.finish()
  drag = null
}
window.addEventListener('resize',settle)
reduced.addEventListener('change', () => {
  settle()
  mount(page,false)
})

function render(n,initial=false) {
  const last = page
  page = n
  reader.dataset.page = n
  byId('prev').hidden = next.hidden = !n
  narration.hidden = !n || n===ending
  if (n===ending) {
    restart.querySelector('span').textContent = listenAgain ? '再聽一次' : '再讀一次'
    setControl(next, 'home', '回到封面')
  } else setControl(next, 'chevron', '下一頁')
  Array.from(dots.children).forEach((marker,i) => {
    marker.classList.toggle('current',i===n)
    marker.classList.toggle('past',i<n)
    const button = marker.firstElementChild
    if (i===n) button.setAttribute('aria-current','page')
    else button.removeAttribute('aria-current')
  })
  if (n && n!==ending) dots.children[n].append(progress)
  else progress.remove()
  if (initial) {
    print(0)
    mount(0,true)
  } else turn(last,n)
  syncControl()
}

// Keep the audio timeline authoritative even after seeking or tab suspension.
// Each recorded chapter has a 900ms lead-in to let its page open.
function updateProgress() {
  if (!page || (page===ending && !useAudio)) return
  const time = voice.currentTime
  if (!voice.paused && !voice.seeking) {
    // The last cue opens the closing illustration while the trio plays out.
    const active = cues.findLastIndex(start => start <= time + .001) + 1
    if (active && active !== page) render(active)
  }
  const start = cues[page-1]
  if (useAudio) paint(time-start)
  if (page===ending) return
  const end = cues[page]
  const fraction = Math.max(0, Math.min(1, (time-start)/(end-start)))
  progress.value = Math.round(fraction * 1000)
  progress.style.setProperty('--done', fraction * 100 + '%')
  progress.setAttribute('aria-valuetext', Math.round(fraction * 100) + '%')
}

function tick() {
  updateProgress()
  if (!voice.paused) progressFrame = requestAnimationFrame(tick)
}
function syncControl() {
  soundtrack.hidden = !page || listenAgain
  soundtrack.setAttribute('aria-pressed', String(!music.paused))
  soundtrack.title = music.paused ? '播放背景音樂' : '暫停背景音樂'
  if (voice.ended) setControl(narration, 'again', '從頭再聽')
  else if (voice.paused) setControl(narration, 'play', '播放旁白')
  else setControl(narration, 'pause', '暫停旁白')
}
// Use native media on iOS, including browsers without the Audio Session API.
// Release the session while idle and request playback on the next user gesture.
function audioCategory(type) {
  try {
    if (navigator.audioSession) navigator.audioSession.type = type
  } catch { /* Native media can still play when session changes are unavailable. */ }
}
function idle() {
  if (music.paused && voice.paused) audioCategory('ambient')
  syncControl()
}
function play(track = voice) {
  if (track===voice) music.pause()
  if (track.error) {
    track.load()
    if (track===voice) track.currentTime = cues[page - 1]
  }
  audioCategory('playback')
  track.play().catch(error => {
    if (error.name !== 'AbortError') notify('無法播放，請再按一次播放鍵。')
    idle()
  })
}
function go(n, listen = !voice.paused) {
  if (n < 0 || n > ending) return
  const startReading = n && !listen && !listenAgain && (!page || page===ending)
  if (!n) {
    listenAgain = false
    music.pause()
    music.currentTime = 0
  }
  useAudio = Boolean(n && listen)
  if (useAudio) listenAgain = true
  if (!useAudio) voice.pause()
  render(n)
  if (startReading && musicEnabled && music.paused) play(music)
  if (n===ending && !useAudio) return
  voice.currentTime = cues[Math.max(0, n - 1)]
  if (useAudio && voice.paused) play()
  updateProgress()
  syncControl()
}
function step(direction) {
  if (direction === 1 && page === ending) go(0)
  else go(page + direction)
}
function toggleVoice() {
  if (page===ending) go(1, listenAgain)
  else if (!page || voice.ended) go(1, true)
  else if (voice.paused) play()
  else voice.pause()
}

for (const [i, title] of ['封面', ...pages.map(p => p.title), '故事結束'].entries()) {
  const marker = document.createElement('div')
  marker.className = 'dot'
  const dot = document.createElement('button')
  dot.type = 'button'
  dot.title = i && i!==ending ? String(i).padStart(2,'0') + '　' + title : title
  dot.setAttribute('aria-label', dot.title)
  dot.onclick = () => { if (i!==page) go(i) }
  marker.append(dot)
  dots.append(marker)
}
byId('listen').onclick = () => go(1, true)
byId('read').onclick = () => go(1, false)
restart.onclick = () => go(1, listenAgain)
byId('prev').onclick = () => step(-1)
next.onclick = () => step(1)
narration.onclick = toggleVoice
soundtrack.onclick = () => {
  musicEnabled = music.paused
  if (musicEnabled) play(music)
  else music.pause()
}
music.onplay = syncControl
music.onpause = idle
voice.onplay = () => {
  if (voice.paused || !page || page===ending) return
  listenAgain = true
  useAudio = true
  cancelAnimationFrame(silentFrame)
  syncControl()
  cancelAnimationFrame(progressFrame)
  tick()
}
voice.onpause = () => {
  cancelAnimationFrame(progressFrame)
  updateProgress()
  idle()
}
voice.onended = () => {
  if (page===pages.length && voice.ended) go(ending, false)
  if (page===ending) useAudio = false
}
voice.onseeked = voice.ontimeupdate = updateProgress

progress.oninput = () => {
  useAudio = true
  cancelAnimationFrame(silentFrame)
  const start = cues[page-1]
  const end = cues[page]
  voice.currentTime = start + (end-start-.025) * (+progress.value / 1000)
  updateProgress()
}

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const key = event.key
  if (key === 'Escape') { go(0); return }
  if (event.target === progress) return
  if (key === 'ArrowRight' || key === 'PageDown') step(1)
  else if (key === 'ArrowLeft' || key === 'PageUp') step(-1)
  else if (key === 'Home') go(0)
  else if (key === 'End') go(ending)
  else if (key === ' ' && !event.target.closest('button')) toggleVoice()
  else return
  event.preventDefault()
})
reader.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return
  const onLine = Boolean(event.target.closest('#lines button'))
  if (!onLine && event.target.closest('input,button,nav')) return
  drag = {id:event.pointerId, x:event.clientX, y:event.clientY, onLine}
  if (!onLine) reader.setPointerCapture(event.pointerId)
}
reader.onpointermove = event => {
  if (drag?.id !== event.pointerId) return
  const dx = event.clientX-drag.x, dy = event.clientY-drag.y
  if (!drag.turn) {
    if (Math.abs(dx)<Math.max(12,Math.abs(dy)*1.3)) return
    if (drag.onLine) reader.setPointerCapture(event.pointerId)
    if (reduced.matches || !byId('table').naturalWidth) return
    const direction = dx<0 ? 1 : -1
    const target = page+direction
    if (target < 0 || target > ending) return
    motion?.finish()
    drag.direction = direction
    motion = drag.turn = createTurn(page,target)
  }
  const amount = Math.max(0,-dx*drag.direction/reader.clientWidth)
  motion.show(Math.min(.98,amount < .09 ? amount*3 : .27+(amount-.09)*1.02))
}
reader.onpointerup = event => {
  if (drag?.id !== event.pointerId) return
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y
  const direction = dx<0 ? 1 : -1
  if (Math.abs(dx) > Math.max(42,Math.abs(dy)*1.5) && page+direction>=0) {
    step(direction)
  } else if (drag.turn) {
    drag.turn.release(false)
  } else if (!drag.onLine && !motion && !reduced.matches && Math.hypot(dx,dy)<8) {
    const {top,bottom,left,right} = stage.getBoundingClientRect()
    if (drag.x>left && drag.x<right && drag.y>top && drag.y<bottom) {
      replay(page ? .58 : 0)
    }
  }
  drag = null
}
reader.onpointercancel = () => {
  drag?.turn?.release(false)
  drag = null
}

idle()
render(0,true)
