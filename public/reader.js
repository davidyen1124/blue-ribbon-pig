import { pages, cues } from './book.js'

const byId = id => document.getElementById(id)
const reader = byId('reader')
const voice = byId('voice')
const music = byId('music')
const score = byId('score')
const progress = byId('progress')
const narration = byId('narrate')
const fullscreen = byId('fullscreen')
const next = byId('next')
const dots = byId('dots')
const images = new Map()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let page = 0
let progressFrame, noticeTimeout, drag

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

function loadImage(n) {
  if (n < 1 || n > pages.length) return
  if (images.has(n)) return images.get(n)
  const img = new Image()
  img.alt = pages[n - 1].alt
  img.decoding = 'async'
  img.src = 'art/' + String(n).padStart(2, '0') + '.webp'
  img.onerror = () => {
    images.delete(n)
    if (page === n) notify('圖片載入失敗，請重新翻頁。')
  }
  images.set(n, img)
  return img
}

function render(n) {
  const isCover = n === 0
  const dotsChildren = dots.children
  dotsChildren[page]?.removeAttribute('aria-current')
  dotsChildren[n].setAttribute('aria-current', 'page')
  page = n
  reader.classList.toggle('cover', isCover)
  reader.dataset.page = n
  byId('front').hidden = !isCover
  byId('leaf').hidden = isCover
  byId('prev').hidden = next.hidden = isCover
  byId('brand').disabled = isCover
  if (isCover) return

  const current = pages[n - 1]
  const image = loadImage(n)
  const art = byId('art')
  image.decode().catch(() => {}).then(() => {
    if (page !== n || art.lastElementChild === image) return
    // Leave the previous illustration underneath until its successor is opaque.
    while (art.children.length > 1) art.firstChild.remove()
    image.classList.remove('shown')
    if (art.firstElementChild) art.firstElementChild.alt = ''
    image.alt = current.alt
    art.append(image)
    requestAnimationFrame(() => image.classList.add('shown'))
  })
  loadImage(n + 1)
  loadImage(n - 1)
  byId('number').textContent = String(n).padStart(2, '0')
  byId('heading').textContent = current.title
  byId('lines').replaceChildren(...current.lines.map(line => {
    const span = document.createElement('span')
    span.textContent = line
    if (line.startsWith('「')) span.className = 'quote'
    return span
  }))
  if (!reduced.matches) byId('text').animate(
    [{opacity:0, transform:'translateY(8px)'},{opacity:1, transform:'none'}],
    {duration:365, easing:'ease-out'}
  )
  if (n === pages.length) setControl(next, 'home', '回到封面')
  else setControl(next, 'chevron', '下一頁')
  syncControl()
}

// A continuous recording allows gapless page turns on mobile. The timeline
// also drives the text after a seek or a trip to the background.
function updateProgress() {
  if (!page) return
  const time = voice.currentTime
  if (!voice.paused && !voice.seeking) {
    const active = Math.min(pages.length, cues.findLastIndex(start => start <= time) + 1)
    if (active && page !== active) render(active)
  }
  const start = cues[page - 1]
  const fraction = Math.max(0, Math.min(1, (time - start) / (cues[page] - start)))
  progress.value = Math.round(fraction * 1000)
  progress.style.setProperty('--done', fraction * 100 + '%')
  progress.setAttribute('aria-valuetext', Math.round(fraction * 100) + '%')
}

function tick() {
  updateProgress()
  if (!voice.paused) progressFrame = requestAnimationFrame(tick)
}
function syncControl() {
  if (voice.ended) setControl(narration, 'again', '從頭再聽')
  else if (voice.paused) setControl(narration, 'play', '播放旁白')
  else setControl(narration, 'pause', '暫停旁白')
}
function play() {
  if (voice.error) {
    voice.load()
    voice.currentTime = cues[page - 1]
  }
  voice.play().catch(error => {
    if (error.name !== 'AbortError') notify('無法播放，請再按一次播放鍵。')
    syncControl()
  })
}
function go(n, listen = !voice.paused) {
  if (n < 0 || n > pages.length) return
  if (!listen || !n) voice.pause()
  render(n)
  voice.currentTime = cues[Math.max(0, n - 1)]
  if (n && listen && voice.paused) play()
  updateProgress()
  syncControl()
}
function step(direction) {
  if (direction === 1 && page === pages.length) go(0)
  else go(page + direction)
}
function toggleVoice() {
  if (!page || voice.ended) go(1, true)
  else if (voice.paused) play()
  else voice.pause()
}

for (const [i, title] of ['封面', ...pages.map(p => p.title)].entries()) {
  const dot = document.createElement('button')
  dot.type = 'button'
  dot.className = 'dot'
  dot.title = i ? String(i).padStart(2,'0') + '　' + title : title
  dot.setAttribute('aria-label', dot.title)
  dot.onclick = () => go(i)
  dots.append(dot)
}
byId('brand').onclick = () => go(0)
byId('listen').onclick = () => go(1, true)
byId('read').onclick = () => go(1, false)
byId('prev').onclick = () => step(-1)
next.onclick = () => step(1)
narration.onclick = toggleVoice
voice.onplay = () => {
  syncControl()
  cancelAnimationFrame(progressFrame)
  tick()
}
voice.onpause = () => {
  cancelAnimationFrame(progressFrame)
  updateProgress()
  syncControl()
}
voice.onended = syncControl
voice.onseeked = voice.ontimeupdate = updateProgress
progress.oninput = () => {
  const start = cues[page - 1]
  voice.currentTime = start + (cues[page] - start - .025) * (+progress.value / 1000)
  updateProgress()
}

music.onclick = async () => {
  if (!score.paused) score.pause()
  else {
    try { await score.play() }
    catch { notify('音樂載入失敗，請再試一次。') }
  }
}
score.onpause = score.onplay = () => {
  music.setAttribute('aria-pressed', String(!score.paused))
  music.title = score.paused ? '開啟背景音樂' : '關閉背景音樂'
}
const doc = document.documentElement
const full = () => document.fullscreenElement || document.webkitFullscreenElement
const enter = doc.requestFullscreen || doc.webkitRequestFullscreen
const exit = document.exitFullscreen || document.webkitExitFullscreen
fullscreen.hidden = !(enter && exit && (document.fullscreenEnabled || document.webkitFullscreenEnabled))
fullscreen.onclick = async () => {
  try {
    if (full()) await exit.call(document)
    else await enter.call(doc)
  } catch { notify('目前無法切換全螢幕。') }
}
function syncFull() {
  if (full()) setControl(fullscreen, 'shrink', '結束全螢幕')
  else setControl(fullscreen, 'expand', '全螢幕')
}
document.addEventListener('fullscreenchange', syncFull)
document.addEventListener('webkitfullscreenchange', syncFull)
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const key = event.key
  if (key === 'Escape' && !full()) { go(0); return }
  if (event.target === progress) return
  if (key === 'ArrowRight' || key === 'PageDown') step(1)
  else if (key === 'ArrowLeft' || key === 'PageUp') step(-1)
  else if (key === 'Home') go(0)
  else if (key === 'End') go(pages.length)
  else if (key === ' ' && !event.target.closest('button')) toggleVoice()
  else return
  event.preventDefault()
})
reader.onpointerdown = event => {
  if (!event.isPrimary || event.target.closest('input,button')) return
  drag = {id:event.pointerId, x:event.clientX, y:event.clientY}
}
reader.onpointerup = event => {
  if (!drag || drag.id !== event.pointerId) return
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y
  drag = undefined
  if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.5)) step(dx < 0 ? 1 : -1)
}
reader.onpointercancel = () => { drag = undefined }
render(0)
loadImage(1)
