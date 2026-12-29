// 3D를 쓸 수 없는 기기에서 대신 쓰는 평면 체스판. board3d.js와 쓰는 법이 같다
import { piece, NAME } from './pieces.js'
const F = 'abcdefgh'
export class Board {
  skin(lt, dk) { this.el.style.setProperty('--lt', lt); this.el.style.setProperty('--dk', dk) }
  constructor(host, on = {}) {
    this.on = on; this.men = []; this.pos = {}
    host.innerHTML = '<div class="board"><div class="sqs"></div><div class="men"></div><svg class="arr" viewBox="0 0 8 8" aria-hidden="true"></svg></div>'
    this.el = host.firstChild; this.sqs = {}; this.menEl = this.el.children[1]; this.arr = this.el.children[2]
    for (let r = 8; r; r--) for (let f = 0; f < 8; f++) {
      const b = document.createElement('button'), s = F[f] + r
      b.type = 'button'; b.className = 'sq ' + ((f + r) % 2 ? 'dk' : 'lt'); b.dataset.s = s
      if (f === 0) b.dataset.r = r; if (r === 1) b.dataset.f = F[f]
      this.sqs[s] = b; this.el.firstChild.append(b)
    }
    this.el.addEventListener('pointerdown', e => this.down(e))
    this.el.addEventListener('pointermove', e => this.drag(e))
    this.el.addEventListener('pointerup', e => this.up(e))
    this.el.addEventListener('pointercancel', () => this.drop())
    this.el.addEventListener('click', e => { if (e.detail === 0) { const s = e.target.closest('.sq')?.dataset.s; if (s) this.tap(s) } })
  }
  at(e) {
    const b = this.el.getBoundingClientRect(), x = Math.floor((e.clientX - b.left) / b.width * 8), y = Math.floor((e.clientY - b.top) / b.height * 8)
    return x < 0 || x > 7 || y < 0 || y > 7 ? null : F[x] + (8 - y)
  }
  down(e) {
    if (e.button || this.hold) return
    const s = this.at(e); if (!s) return
    this.hold = { s, x:e.clientX, y:e.clientY, id:e.pointerId, was:this.sel }
    try { this.el.setPointerCapture(e.pointerId) } catch {}
    if (this.legal?.(s).length && this.sel !== s) { this.select(s); this.hold.fresh = 1 }
  }
  drag(e) {
    const h = this.hold; if (!h || e.pointerId !== h.id || !this.legal || this.sel !== h.s) return
    if (!h.go && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 8) return
    const m = this.men.find(m => m.s === h.s); if (!m) return
    h.go = m; const b = this.el.getBoundingClientRect(), u = b.width / 8
    m.el.classList.add('drag')
    m.el.style.transform = `translate(${(e.clientX - b.left - u / 2) / u * 100}%,${(e.clientY - b.top - u / 2) / u * 100}%)`
    const o = this.at(e); if (o !== h.over) { this.sqs[h.over]?.classList.remove('over'); this.sqs[o]?.classList.add('over'); h.over = o }
  }
  up(e) {
    const h = this.hold; if (!h || e.pointerId !== h.id) return
    const s = this.at(e), go = h.go; this.drop()
    if (go) { if (s && s !== h.s) this.go(h.s, s, true) }
    else if (s === h.s && !h.fresh) this.tap(s)
  }
  drop() {
    const h = this.hold; this.hold = null; if (!h) return
    this.sqs[h.over]?.classList.remove('over')
    if (h.go) { h.go.el.classList.remove('drag'); this.place(h.go) }
  }
  tap(s) {
    if (!this.legal) return this.on.tap?.(s)
    if (this.sel && this.sel !== s && this.legal(this.sel).includes(s)) return this.go(this.sel, s)
    if (this.legal(s).length && this.sel !== s) return this.select(s)
    this.select(null)
  }
  go(a, b) { const ok = this.legal(a).includes(b); this.select(null); if (ok) this.on.move?.(a, b) }
  select(s) {
    this.sel = s; this.cls('sel', s ? [s] : []); this.dots(s ? this.legal(s) : [])
  }
  dots(list) { for (const s in this.sqs) { const on = list.includes(s); this.sqs[s].classList.toggle('dot', on && !this.pos[s]); this.sqs[s].classList.toggle('ring', on && !!this.pos[s]) } }
  cls(c, list = []) { for (const s in this.sqs) this.sqs[s].classList.toggle(c, list.includes(s)) }
  clear() { for (const c of ['sel','mark','soft','good','bad','miss','last','star','chk']) this.cls(c); this.sel = null; this.dots([]); this.arrows([]) }
  place(m) { const f = F.indexOf(m.s[0]), r = 8 - m.s[1]; m.el.style.transform = `translate(${f * 100}%,${r * 100}%)` }
  set(fen, snap) { // 같은 말은 옮겨서 움직임이 보이게 한다. snap이면 새 문제라서 바로 놓는다
    if (snap) { this.men.forEach(m => m.el.remove()); this.men = [] }
    const pos = {}; let r = 8, f = 0
    for (const c of fen.split(' ')[0]) { if (c === '/') { r--; f = 0 } else if (+c) f += +c; else pos[F[f++] + r] = c }
    const left = [], need = { ...pos }
    for (const m of this.men) if (need[m.s] === m.c) delete need[m.s]; else left.push(m)
    this.men = this.men.filter(m => !left.includes(m))
    for (const s in need) {
      const c = need[s], i = left.findIndex(m => m.c === c); let m
      if (i >= 0) { m = left.splice(i, 1)[0]; m.s = s }
      else {
        m = { c, s, el:document.createElement('div') }; m.el.className = 'man'
        m.el.innerHTML = piece(c < 'a' ? 'w' : 'b', c.toLowerCase()); this.menEl.append(m.el)
      }
      this.place(m); this.men.push(m)
    }
    left.forEach(m => m.el.remove()); this.pos = pos
    for (const s in this.sqs) { const c = pos[s]; this.sqs[s].setAttribute('aria-label', s + (c ? ` ${c < 'a' ? '백' : '흑'} ${NAME[c.toLowerCase()]}` : '')) }
  }
  arrows(list = []) {
    const xy = s => [F.indexOf(s[0]) + .5, 8.5 - s[1]]
    this.arr.innerHTML = list.map(a => {
      const [x, y] = xy(a.slice(0, 2)), [u, v] = xy(a.slice(2)), d = Math.hypot(u - x, v - y), i = (u - x) / d, j = (v - y) / d
      const ex = u - i * .2, ey = v - j * .2, bx = ex - i * .38, by = ey - j * .38
      return `<path d="M${x + i * .3} ${y + j * .3}L${bx} ${by}" class="ln"/><path d="M${ex} ${ey}L${bx - j * .24} ${by + i * .24}L${bx + j * .24} ${by - i * .24}z"/>`
    }).join('')
  }
}
