// 소리: 효과음은 그때그때 만들어 내고, 목소리는 미리 만든 voice/ 파일을 튼다
import { read, write } from './store.js'
import INDEX from './voice/index.js'
const SET = 'chess-daily-sound', set = { voice:true, sfx:true, music:true, ...read(SET) }
let song, band, vol, ac, out, noise, want = null, turn = 0, node = null
const cache = new Map()
export const sound = set
export const toggle = k => { set[k] = !set[k]; write(SET, set); if (k === 'voice' && !set.voice) hush(); if (k === 'music') tune(); return set[k] }
// 아이패드 사파리: 손가락을 뗄 때(touchend, click)만 소리를 열 수 있고, 무음 모드에서는 웹 오디오가 통째로 막힌다.
// 그래서 소리 종류를 '재생'으로 바꾸고, 소리 없는 파일을 <audio>로 함께 틀어 음악 앱처럼 다뤄지게 한다
let quiet, since = 0
function build() {
  const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return
  if (ac) { try { ac.close().catch(() => {}) } catch {} band = vol = node = null }
  ac = new A(); since = 0; out = ac.createDynamicsCompressor(); out.connect(ac.destination)
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const me = ac; ac.onstatechange = () => { if (me === ac && ac.state === 'running') opened() }
}
function opened() { since = 0; tune(); if (want) { const w = want; want = null; say(w) } }
function channel() {
  if (!set.voice && !set.sfx && !set.music) return quiet?.pause()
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
  // 손을 댔는데도 1.5초 넘게 열리지 않은 소리 장치는 버리고 새로 만든다
  if (!ac || ac.state === 'closed' || since && performance.now() - since > 1500) build()
  if (!ac) return
  if (ac.state === 'running') return opened()
  since ||= performance.now()
  ac.resume().then(() => { if (ac.state === 'running') opened() }, () => {})
}
for (const e of ['pointerup','touchend','click','keydown']) addEventListener(e, wake, true)
document.addEventListener('visibilitychange', () => { if (document.hidden) { hush(); quiet?.pause() } tune() })

const env = (g, t, v, d, a = .005) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d) }
function tone(f, d, { to = f, type = 'sine', v = .25, at = 0 } = {}) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, v, d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05) }
function hiss(d, { f = 1200, to = f, q = 1, v = .3, at = 0, a = .005, type = 'bandpass' } = {}) { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, v, d, a); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + d + a + .05) }
// 쇠붙이 소리: 서로 어긋나는 높은 음을 겹치고, 높은 음일수록 빨리 사라지게 한다
const metal = (f, d, v, at = 0) => [1, 1.483, 1.932, 2.546, 2.63, 3.897, 5.404].forEach((r, i) => tone(f * r, d / (1 + i * .35), { to:f * r * .994, type:i < 2 ? 'triangle' : 'sine', v:v / (1 + i * .45), at }))
const notes = (l, step, o) => l.forEach((f, i) => tone(f, .28, { type:'triangle', v:.2, at:i * step, ...o }))
const S = {
  tap:() => tone(620, .07, { to:880, v:.16 }),
  pick:() => { tone(420, .1, { to:760, type:'triangle' }); hiss(.04, { f:2600, v:.1 }) },
  put:() => { tone(190, .1, { to:110, v:.4 }); hiss(.05, { f:900, v:.3 }) },
  step:() => { tone(240, .06, { to:150, v:.22 }); hiss(.035, { f:1500, v:.16 }) },
  slide:() => hiss(.45, { f:420, to:700, q:2, v:.28, a:.06 }),
  jump:() => tone(260, .24, { to:820, type:'triangle', v:.2 }),
  whoosh:() => hiss(.32, { f:500, to:3200, q:1.4, v:.35, a:.12 }),
  magic:() => { notes([880, 1175, 1568, 2093], .06, { v:.12, type:'sine' }); hiss(.5, { f:3000, to:7000, q:3, v:.08, a:.2 }) },
  neigh:() => { for (let i = 0; i < 7; i++) tone(980 - i * 70 + (i % 2) * 130, .08, { type:'sawtooth', v:.07, at:i * .06 }) },
  spin:() => { for (let i = 0; i < 4; i++) hiss(.16, { f:900 + i * 350, to:1800 + i * 500, v:.2, at:i * .13, a:.05 }) },
  unsheathe:() => { hiss(.3, { f:3200, to:9500, q:5, v:.3, a:.1 }); metal(1500, .5, .05, .12) },
  clang:() => { metal(980, .75, .2); hiss(.05, { f:6500, v:.5, q:.7 }); tone(210, .09, { to:120, v:.3 }) },
  clang2:() => { metal(1240, .85, .2); hiss(.05, { f:7800, v:.5, q:.7 }); tone(240, .09, { to:130, v:.3 }) },
  crash:() => { metal(560, 1, .2); metal(870, .7, .11, .05); hiss(.16, { f:5200, to:2200, v:.45, q:.6 }) },
  smash:() => { tone(130, .32, { to:42, v:.7 }); hiss(.35, { f:1800, to:260, v:.7, q:.6 }); for (let i = 0; i < 6; i++) { const at = .12 + Math.random() * .5; tone(500 + Math.random() * 900, .05, { to:260, type:'triangle', v:.14, at }); hiss(.03, { f:2400, v:.14, at }) } },
  right:() => notes([659, 784, 1047, 1319], .08), wrong:() => { tone(330, .2, { to:240, type:'triangle', v:.24 }); tone(247, .3, { to:165, type:'triangle', v:.24, at:.17 }) },
  star:() => notes([1319, 1760], .07), check:() => { tone(740, .14, { type:'square', v:.09 }); tone(988, .24, { type:'square', v:.09, at:.15 }) },
  morph:() => notes([523, 659, 784, 1047, 1319, 1568], .06),
  win:() => { notes([523, 523, 523, 698, 880, 1047, 880, 1047], .14, { v:.24 }); notes([349, 440, 523], .01, { at:1.1, v:.1 }) },
  sad:() => notes([523, 494, 466, 392], .2), draw:() => notes([523, 659, 523], .18),
}
export function sfx(name) { if (set.sfx && ac?.state === 'running') try { S[name]?.() } catch {} }

const fnv = s => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s)) h = Math.imul(h ^ b, 0x01000193) >>> 0; return h.toString(16).padStart(8, '0') }
const packs = {} // 음성은 묶음 파일에서 잘라 쓴다. INDEX: 문장 번호 → [묶음, 시작, 길이]
const pack = n => packs[n] ??= fetch(`voice/${n}.mp3`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer() }).catch(() => { delete packs[n]; return null })
export const warm = n => { if (set.voice) pack(n) } // 레슨에 들어갈 때 미리 받아 둔다
const clip = s => {
  if (!cache.has(s)) cache.set(s, (async () => { const i = INDEX[fnv(s)], b = i && await pack(i[0]); return b ? ac.decodeAudioData(b.slice(i[1], i[1] + i[2])) : null })().catch(() => null).then(b => { if (!b) cache.delete(s); return b }))
  if (cache.size > 40) cache.delete(cache.keys().next().value); return cache.get(s)
}
export function hush() { turn++; want = null; try { node?.stop() } catch {} node = null; document.body.classList.remove('talk'); level() }
export async function say(...list) { // 새로 말하면 앞의 말은 멈춘다
  list = list.flat().filter(Boolean); hush(); if (!set.voice || !list.length) return
  if (ac?.state !== 'running') { want = list; return }
  const me = turn, bufs = list.map(clip); document.body.classList.add('talk'); level()
  for (const p of bufs) {
    const b = await p; if (me !== turn) return; if (!b) continue
    await new Promise(res => { const n = node = ac.createBufferSource(); n.buffer = b; n.connect(out); n.onended = res; n.start() }); if (me !== turn) return
  }
  document.body.classList.remove('talk'); level()
}

// 배경음악: 직접 만든 켈트풍 곡(music/theme.mp3)을 이음매 없이 돌린다. 앞뒤에 0.5초씩 덧댄 곳은 건너뛴다
const level = () => { if (vol) vol.gain.setTargetAtTime(document.body.classList.contains('talk') ? .1 : .26, ac.currentTime, .25) } // 말할 때는 작게
async function tune() {
  const on = set.music && !document.hidden && ac?.state === 'running'
  if (!on) { if (band) { const b = band, g = vol; band = vol = null; g.gain.setTargetAtTime(0, ac.currentTime, .12); try { b.stop(ac.currentTime + .6) } catch {} } return }
  if (band) return
  const b = await (song ??= fetch('music/theme.mp3').then(r => { if (!r.ok) throw r.status; return r.arrayBuffer() }).then(d => ac.decodeAudioData(d)).catch(() => { song = null; return null }))
  if (!b || band || !set.music || document.hidden) return
  band = ac.createBufferSource(); band.buffer = b; band.loop = true; band.loopStart = .25; band.loopEnd = 90.25; vol = ac.createGain(); vol.gain.value = 0; band.connect(vol).connect(ac.destination); band.start(0, .5); level()
}
