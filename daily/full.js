// 전체 화면: 앱만 화면에 꽉 차게 한다. 손가락으로 쓰는 기기에서는 START를 누를 때 저절로 켜진다
const el = document.documentElement, ask = el.requestFullscreen ?? el.webkitRequestFullscreen, quit = document.exitFullscreen ?? document.webkitExitFullscreen
// 홈 화면에 추가해 앱처럼 열면 이미 화면을 다 쓰므로 단추가 필요 없다
const alone = navigator.standalone === true || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches && !(document.fullscreenElement ?? document.webkitFullscreenElement)
export const canFull = !!ask && !alone && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? false)
export const isFull = () => !!(document.fullscreenElement ?? document.webkitFullscreenElement)
const ipad = /iPad/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1
const enter = () => { try { Promise.resolve(ask.call(el)).catch(() => {}) } catch {} }
export const toggleFull = () => { if (!canFull) return; if (isFull()) { try { Promise.resolve(quit.call(document)).catch(() => {}) } catch {} } else enter() }
export const autoFull = () => { if (canFull && !isFull() && matchMedia('(pointer:coarse)').matches) enter() }

// 아이패드는 판 위에서 말을 아래로 끌어도 '전체 화면 끝내기'로 알아듣는다. 말을 끌다가 풀렸을 때만 다음에 누를 때 되돌린다
let from = null, moved = 0, back = false
addEventListener('pointerdown', e => { from = e.pointerType === 'touch' && e.target.closest?.('#board') ? e.clientY : null; moved = 0 }, true)
addEventListener('pointermove', e => { if (from !== null && e.clientY - from > 24) moved = performance.now() }, true)
addEventListener('click', () => { if (back) { back = false; if (canFull && !isFull()) enter() } }, true)
const change = () => {
  const on = isFull(); document.body.classList.toggle('fs', on); document.body.classList.toggle('fsx', on && ipad)
  back = !on && moved > 0 && performance.now() - moved < 1200
  dispatchEvent(new Event('fullchange')); dispatchEvent(new Event('resize'))
}
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, change)
