// 소리: 효과음은 그때그때 만들어 내고, 배경음악은 music/retro.mp3를 돌린다
const KEY = 'omok-sound', set = { sfx:true, music:true }
try { Object.assign(set, JSON.parse(localStorage.getItem(KEY))) } catch {}
export const sound = set
export const toggle = k => { set[k] = !set[k]; try { localStorage.setItem(KEY, JSON.stringify(set)) } catch {} if (k === 'music') tune(); channel() }
let ac, out, noise, song, band, vol, quiet, since = 0
// 아이패드 사파리: 손가락을 뗄 때만 소리를 열 수 있고, 무음 모드에서는 웹 오디오가 막힌다.
// 그래서 소리 종류를 '재생'으로 바꾸고, 소리 없는 파일을 함께 틀어 음악 앱처럼 다뤄지게 한다
function build() {
  const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return
  if (ac) { try { ac.close().catch(() => {}) } catch {} band = vol = null }
  ac = new A(); since = 0; out = ac.createDynamicsCompressor(); out.connect(ac.destination)
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const me = ac; ac.onstatechange = () => { if (me === ac && ac.state === 'running') opened() }
}
function opened() { since = 0; tune() }
function channel() {
  if (!set.sfx && !set.music) return quiet?.pause()
  if (!/iP(ad|hone|od)/.test(navigator.userAgent) && !(/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)) return
  if (!quiet) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch {}
    quiet = new Audio('music/hush.mp3'); quiet.loop = true; quiet.setAttribute('playsinline', ''); quiet.setAttribute('x-webkit-airplay', 'deny')
  }
  if (quiet.paused) quiet.play().catch(() => {})
}
function wake() {
  if (document.hidden) return
  channel()
  if (!ac || ac.state === 'closed' || since && performance.now() - since > 1500) build() // 1.5초 넘게 열리지 않은 소리 장치는 새로 만든다
  if (!ac) return
  if (ac.state === 'running') return opened()
  since ||= performance.now()
  ac.resume().then(() => { if (ac.state === 'running') opened() }, () => {})
}
for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, true)
document.addEventListener('visibilitychange', () => { if (document.hidden) quiet?.pause(); tune() })

const env = (g, t, v, d, a = .005) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d) }
function tone(f, d, { to = f, type = 'sine', v = .25, at = 0 } = {}) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, v, d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05) }
function hiss(d, { f = 1200, to = f, q = 1, v = .3, at = 0 } = {}) { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, v, d); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .06) }
const notes = (l, step, o) => l.forEach((f, i) => tone(f, .28, { type:'triangle', v:.2, at:i * step, ...o }))
const S = {
  tap:() => tone(620, .07, { to:880, v:.16 }),
  aim:() => tone(520, .05, { to:640, type:'triangle', v:.12 }),
  put1:() => { tone(210, .1, { to:115, v:.45 }); tone(1150, .05, { to:800, type:'triangle', v:.2 }); hiss(.05, { f:1600, v:.35 }) },
  put2:() => { tone(270, .1, { to:150, v:.42 }); tone(1500, .05, { to:1050, type:'triangle', v:.2 }); hiss(.05, { f:2100, v:.35 }) },
  no:() => { tone(330, .16, { to:240, type:'triangle', v:.24 }); tone(247, .24, { to:165, type:'triangle', v:.24, at:.14 }) },
  back:() => tone(700, .16, { to:300, type:'triangle', v:.2 }),
  star:() => notes([1319, 1760], .07),
  win:() => { notes([523, 523, 523, 698, 880, 1047, 880, 1047], .14, { v:.24 }); notes([349, 440, 523], .01, { at:1.1, v:.1 }) },
  draw:() => notes([523, 659, 523], .18),
}
export function sfx(name) { if (set.sfx && ac?.state === 'running') try { S[name]?.() } catch {} }

async function tune() {
  const on = set.music && !document.hidden && ac?.state === 'running'
  if (!on) { if (band) { const b = band, g = vol; band = vol = null; g.gain.setTargetAtTime(0, ac.currentTime, .12); try { b.stop(ac.currentTime + .6) } catch {} } return }
  if (band) return
  const b = await (song ??= fetch('music/retro.mp3?v=2').then(r => { if (!r.ok) throw r.status; return r.arrayBuffer() }).then(d => ac.decodeAudioData(d)).catch(() => { song = null; return null }))
  if (!b || band || !set.music || document.hidden) return
  // 곡 앞뒤에 0.5초씩 덧대어 두었다. 그 안쪽에서 돌려 이음매를 숨긴다
  band = ac.createBufferSource(); band.buffer = b; band.loop = true; band.loopStart = .25; band.loopEnd = .25 + 320 / 3
  vol = ac.createGain(); vol.gain.value = 0; band.connect(vol).connect(ac.destination); band.start(0, .5); vol.gain.setTargetAtTime(.12, ac.currentTime, .25)
}
