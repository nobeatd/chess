// 3D 오목판: 나무 판, 표정 있는 바둑돌, 터치로 두기
import { T, face, hull, toon, line, lights, INK } from './models.js'
import { N } from './rules.js'
import { sfx } from './sound.js'
const D = .6, H = (N - 1) / 2, X = i => (i % N - H) * D, Z = i => (Math.floor(i / N) - H) * D, W = N * D + .24
const still = matchMedia('(prefers-reduced-motion:reduce)').matches
const out = k => 1 - (1 - k) ** 3, TINY = 34 // 줄 간격이 이보다 좁으면(휴대폰) 한 번 더 확인하고 둔다

/* 돌: 도톰한 조약돌에 얼굴을 얹는다. 부품을 합쳐 돌 하나를 세 번만 그린다 */
const profile = new T.SplineCurve([[0, 0], [.16, .005], [.245, .055], [.272, .13], [.24, .21], [.13, .265], [0, .28]].map(p => new T.Vector2(...p))).getPoints(26).map(p => new T.Vector2(Math.max(0, p.x), Math.max(0, p.y)))
const pebble = new T.LatheGeometry(profile, 36), edge = hull(pebble, .024), COLOR = { 1:'#2b2832', 2:'#fff3d6' }
const dome = r => { for (let i = profile.length - 1; i > 0; i--) if (profile[i - 1].x >= r) { const a = profile[i], b = profile[i - 1]; return a.y + (b.y - a.y) * (r - a.x) / (b.x - a.x || 1) } return .13 }
function mergeFace(dark) { // 평평한 얼굴을 돌의 둥근 윗면에 붙인다
  const f = face(0, 0, 1.4, dark); f.updateMatrixWorld(true); const pos = [], col = []
  f.traverse(m => { if (!m.isMesh) return; const g = m.geometry.clone().applyMatrix4(m.matrixWorld).toNonIndexed(), c = m.material.color; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = .03 - p.getY(i); pos.push(x, dome(Math.hypot(x, z)) + .036 + p.getZ(i) * .5, z); col.push(c.r, c.g, c.b) } })
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g
}
const FACE = { 1:mergeFace(true), 2:mergeFace(false) }, skin = new T.MeshBasicMaterial({ vertexColors:true })
export function stone(c) {
  const g = new T.Group(), b = new T.Mesh(pebble, toon(COLOR[c], false)); b.castShadow = true
  g.add(b, new T.Mesh(edge, line), new T.Mesh(FACE[c], skin)); return g
}
function ghost(c) {
  const g = new T.Group(); g.add(new T.Mesh(edge, new T.MeshBasicMaterial({ color:INK, transparent:true, opacity:.35, depthWrite:false })), new T.Mesh(pebble, new T.MeshBasicMaterial({ color:COLOR[c], transparent:true, opacity:.75 }))); g.visible = false; return g
}

export class Board {
  constructor(host, on) {
    this.on = on; this.men = new Map(); this.tw = new Set(); this.bad = new Map(); this.top = 0; this.color = 0; this.cur = -1
    host.innerHTML = '<div class="b3"><canvas tabindex="0" role="application" aria-label="오목판. 화살표 키로 자리를 옮기고 엔터 키로 둡니다."></canvas></div>'; this.el = host.firstChild; this.cv = this.el.firstChild; this.el.board = this
    const r = this.r = new T.WebGLRenderer({ canvas:this.cv, antialias:true, alpha:true }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap
    const sc = this.sc = new T.Scene(); this.cam = new T.PerspectiveCamera(28, 1, .5, 60); this.ray = new T.Raycaster()
    const d = lights(sc); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left:-6.5, right:6.5, top:6.5, bottom:-6.5, near:1, far:22 }); d.shadow.bias = -.002; d.shadow.normalBias = .02
    this.wood(); this.fx = new T.Group(); this.marks = new T.Group(); sc.add(this.fx, this.marks)
    this.ghosts = { 1:ghost(1), 2:ghost(2) }; sc.add(this.ghosts[1], this.ghosts[2])
    const ring = new T.TorusGeometry(.3, .035, 8, 36).rotateX(Math.PI / 2); this.last = new T.Mesh(ring, new T.MeshBasicMaterial({ color:'#ff4d1a' })); this.last.visible = false; sc.add(this.last)
    this.cross = [[W - .2, .07], [.07, W - .2]].map(([w, h]) => { const m = new T.Mesh(new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color:'#ff7a1a', transparent:true, opacity:.8 })); m.position.y = .012; m.visible = false; sc.add(m); return m })
    const bar = new T.BoxGeometry(.3, .03, .075); this.xg = [bar.clone().rotateY(Math.PI / 4), bar.clone().rotateY(-Math.PI / 4)]; this.xm = new T.MeshBasicMaterial({ color:'#d92d14' })
    const c = this.cv; c.addEventListener('pointerdown', e => this.down(e)); c.addEventListener('pointermove', e => this.move(e)); c.addEventListener('pointerup', e => this.up(e)); c.addEventListener('pointercancel', () => this.cancel())
    c.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !this.hold) this.aimAt(-1) }); c.addEventListener('keydown', e => this.key(e)); c.addEventListener('blur', () => { if (!this.wait) this.aimAt(-1) })
    c.addEventListener('webglcontextrestored', () => this.draw())
    new ResizeObserver(() => this.fit()).observe(this.el); this.fit()
    if (!still) setInterval(() => this.idle(), 2600)
  }
  wood() {
    const sh = (w, r) => { const s = new T.Shape(), h = w / 2; s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r); s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h); s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h); return s }
    const ex = (w, d, y, b) => new T.ExtrudeGeometry(sh(w, .35), { depth:d, bevelEnabled:true, bevelSize:b, bevelThickness:b, bevelSegments:4 }).rotateX(-Math.PI / 2).translate(0, y, 0)
    const up = ex(W + .5, .22, -.3, .06), low = ex(W + .46, .4, -.8, .05), a = new T.Mesh(up, toon('#f29222', false)); a.receiveShadow = true
    const rim = new T.Mesh(new T.ShapeGeometry(sh(W + .1, .16)).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color:INK })); rim.position.y = -.016
    const top = new T.Mesh(new T.ShapeGeometry(sh(W, .12)).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color:'#ffd487' })); top.position.y = -.006; top.receiveShadow = true
    this.sc.add(a, new T.Mesh(low, toon('#a8520f', false)), new T.Mesh(hull(up, .055), line), new T.Mesh(hull(low, .055), line), rim, top)
    const ink = new T.MeshBasicMaterial({ color:'#5a3210' }), L = (N - 1) * D, add = (g, x, z) => { const m = new T.Mesh(g, ink); m.position.set(x, 0, z); this.sc.add(m) }
    for (let i = 0; i < N; i++) { const t = i % (N - 1) ? .026 : .05; add(new T.PlaneGeometry(L + .05, t).rotateX(-Math.PI / 2), 0, (i - H) * D); add(new T.PlaneGeometry(t, L + .05).rotateX(-Math.PI / 2), (i - H) * D, 0) }
    const dot = new T.CircleGeometry(.075, 20).rotateX(-Math.PI / 2); for (const x of [3, 7, 11]) for (const y of [3, 7, 11]) if ((x === 7) === (y === 7)) add(dot, (x - H) * D, (y - H) * D)
  }
  /* 카메라 */
  fit() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.aim()
  }
  aim() { // 판이 화면에 꽉 차는 거리를 찾는다
    const c = this.cam, up = (60 + 28 * this.top) * Math.PI / 180, e = W / 2 + .36, pts = [[-e, -.8, e], [e, -.8, e], [-e, 0, e], [e, 0, e], [-e, 0, -e], [e, 0, -e]].map(p => new T.Vector3(...p)), v = new T.Vector3()
    let hi = 60, z = 0
    const see = d => { let x = 0, a = 9, b = -9; c.position.set(0, Math.sin(up) * d, z + Math.cos(up) * d); c.lookAt(0, 0, z); c.updateMatrixWorld(); c.updateProjectionMatrix(); for (const p of pts) { v.copy(p).project(c); x = Math.max(x, Math.abs(v.x)); a = Math.min(a, v.y); b = Math.max(b, v.y) } return [x, a, b] }
    for (let n = 0; n < 5; n++) {
      let lo = 8; hi = 60; for (let i = 0; i < 16; i++) { const d = (lo + hi) / 2, [x, a, b] = see(d); if (x < .985 && b - a < 1.96) hi = d; else lo = d }
      const [, a, b] = see(hi); z -= (a + b) / 2 * hi * Math.tan(c.fov * Math.PI / 360) / Math.sin(up)
    }
    see(hi); const p = new T.Vector3(0, 0, 0).project(c), q = new T.Vector3(D, 0, 0).project(c); this.gap = (q.x - p.x) / 2 * this.el.clientWidth; this.draw()
  }
  view(top) { const a = this.top, b = +top; if (a === b) return; if (still) { this.top = b; return this.aim() } this.tween(.5, k => { this.top = a + (b - a) * out(k); this.aim() }) }
  xy(i) { const v = new T.Vector3(X(i), 0, Z(i)).project(this.cam), b = this.cv.getBoundingClientRect(); return [b.left + (v.x + 1) / 2 * b.width, b.top + (1 - v.y) / 2 * b.height] }
  /* 그리기와 움직임 */
  draw() { this.raf ??= requestAnimationFrame(t => this.frame(t)) }
  frame(t) {
    this.raf = null; t /= 1000
    for (const w of [...this.tw]) { w.t ??= t + w.wait; if (t < w.t) continue; const k = Math.min(1, (t - w.t) / w.d); w.f(k); if (k === 1) { this.tw.delete(w); w.end?.() } }
    this.r.render(this.sc, this.cam); if (this.tw.size) this.draw()
  }
  tween(d, f, wait = 0, end) { this.tw.add({ d, f, wait, end }); this.draw() }
  joy(o, h, wait = 0) { if (!o.busy) this.tween(.45, k => { if (o.busy) return; const q = k < 1 ? Math.sin(k * Math.PI) : 0; o.position.y = q * h; o.scale.set(1 - q * .06, 1 + q * .12, 1 - q * .06) }, wait) }
  idle() { if (document.hidden || !this.men.size || !this.el.offsetParent) return; const l = [...this.men.values()]; this.joy(l[Math.floor(Math.random() * l.length)], .16) }
  burst(i, cols, n = 12, up = .8, life = .7, size = 1) {
    const g = this.bit ??= new T.SphereGeometry(.05, 8, 6)
    for (let j = 0; j < n; j++) { const m = new T.Mesh(g, toon(cols[j % cols.length], false)), a = j / n * 6.283 + Math.random() * .4, v = (.4 + Math.random() * .45) * size; this.fx.add(m); this.tween(life, k => { m.position.set(X(i) + Math.cos(a) * v * out(k), .1 + Math.sin(k * Math.PI) * up * (.7 + v * .4), Z(i) + Math.sin(a) * v * out(k)); m.scale.setScalar(Math.max(.01, 1 - k * k) * size) }, 0, () => this.fx.remove(m)) }
  }
  /* 판의 상태 */
  put(i, c, quiet) { // 돌이 위에서 톡 떨어져 살짝 눌렸다가 돌아온다
    const o = stone(c); o.position.set(X(i), 0, Z(i)); this.sc.add(o); this.men.set(i, o); this.mark(i); if (quiet) return this.draw()
    o.busy = true; o.position.y = .9
    this.tween(.16, k => { o.position.y = .9 * (1 - k * k) }, 0, () => { sfx('put' + c); this.burst(i, ['#fff3d6', '#e9c98a'], 7, .16, .35, .8); this.tween(.26, k => { const q = Math.sin(k * Math.PI) * (1 - k) * .6; o.scale.set(1 + q * .6, 1 - q, 1 + q * .6); if (k === 1) o.busy = false }) })
  }
  take(i, last) { // 무르기
    const o = this.men.get(i); if (!o) return; this.men.delete(i); o.busy = true; this.mark(last)
    this.tween(.22, k => { o.position.y = k * .9; o.scale.setScalar(Math.max(.01, 1 - k)) }, 0, () => this.sc.remove(o))
  }
  set(moves) { this.tw.clear(); this.fx.clear(); this.men.forEach(o => this.sc.remove(o)); this.men.clear(); moves.forEach((i, n) => this.put(i, n % 2 + 1, true)); this.mark(moves.at(-1)) }
  mark(i) { this.last.visible = i != null; if (i != null) this.last.position.set(X(i), .02, Z(i)); this.draw() }
  // color 차례로 둘 수 있게 한다. 0이면 잠근다. bad: 금지 자리
  turn(color, bad = new Map()) {
    this.color = color; this.bad = bad; this.wait = false; this.hold = null; this.aimAt(-1); this.marks.clear()
    for (const i of bad.keys()) for (const g of this.xg) { const m = new T.Mesh(g, this.xm); m.position.set(X(i), .02, Z(i)); this.marks.add(m) }
    this.draw()
  }
  win(cells) { // 이긴 줄의 돌이 차례로 뛰어오른다
    const g = new T.TorusGeometry(.31, .055, 8, 36).rotateX(Math.PI / 2), m = new T.MeshBasicMaterial({ color:'#ffe14a' }); this.last.visible = false
    cells.forEach((i, n) => {
      const r = new T.Mesh(g, m), o = this.men.get(i); r.position.set(X(i), .03, Z(i)); this.fx.add(r)
      for (let j = 0; j < 4; j++) this.joy(o, .55, .35 + n * .11 + j * .9); this.tween(.01, () => {}, .35 + n * .11, () => this.burst(i, ['#ffd22e', '#1688ff', '#ff6250', '#58d168'], 12, 1.3, .9, 1.2))
    })
  }
  /* 입력: 누르고 있는 동안 놓일 자리를 보여 주고, 떼면 둔다 */
  at(e) {
    const b = this.cv.getBoundingClientRect(); this.ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam)
    const p = this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3()); if (!p) return -1
    const x = Math.round(p.x / D + H), y = Math.round(p.z / D + H); return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1
  }
  aimAt(i, lines = true) {
    if (!this.color) i = -1; if (i !== this.cur && i >= 0 && this.hold) sfx('aim'); this.cur = i
    const free = i >= 0 && !this.men.has(i) && !this.bad.has(i)
    for (const c of [1, 2]) { const g = this.ghosts[c]; g.visible = free && c === this.color; if (i >= 0) g.position.set(X(i), .02, Z(i)) }
    this.cross.forEach((m, n) => { m.visible = lines && i >= 0; if (i >= 0) n ? m.position.x = X(i) : m.position.z = Z(i) }); this.draw()
  }
  down(e) { if (e.button || this.hold || !this.color) return; this.hold = { id:e.pointerId, touch:e.pointerType !== 'mouse' }; this.wait = false; this.on.wait(false); try { this.cv.setPointerCapture(e.pointerId) } catch {} this.aimAt(this.at(e)) }
  move(e) { if (this.hold ? e.pointerId === this.hold.id : e.pointerType === 'mouse' && !this.wait) { const i = this.at(e); if (i !== this.cur) this.aimAt(i, !!this.hold) } }
  up(e) {
    const h = this.hold; if (!h || e.pointerId !== h.id) return; this.hold = null; const i = this.at(e)
    if (i < 0) return this.aimAt(-1)
    if (h.touch && this.gap < TINY && !this.men.has(i) && !this.bad.has(i)) { this.aimAt(i); this.wait = true; return this.on.wait(true) }
    this.go(i)
  }
  cancel() { this.hold = null; this.aimAt(-1) }
  confirm() { if (this.wait && this.cur >= 0) this.go(this.cur) }
  go(i) { const bad = this.bad.get(i), full = this.men.has(i); this.wait = false; this.aimAt(-1); this.on.wait(false); if (full) return; if (bad) { sfx('no'); return this.on.bad(bad) } this.on.put(i) }
  key(e) {
    const s = { ArrowLeft:[-1, 0], ArrowRight:[1, 0], ArrowUp:[0, -1], ArrowDown:[0, 1] }[e.key]
    if (s) { e.preventDefault(); const i = this.cur < 0 ? 112 : this.cur, x = Math.min(N - 1, Math.max(0, i % N + s[0])), y = Math.min(N - 1, Math.max(0, Math.floor(i / N) + s[1])); this.aimAt(y * N + x); this.on.spot(x, y, this.men.has(y * N + x), this.bad.get(y * N + x)) }
    else if ((e.key === 'Enter' || e.key === ' ') && this.cur >= 0) { e.preventDefault(); const i = this.cur; this.go(i); if (this.color) this.aimAt(i) }
  }
}
// 카드에 쓸 돌 사진
export function portraits() {
  const S = 320, r = new T.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true }), pics = {}; r.setSize(S, S, false)
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, .1, 30); lights(sc); cam.position.set(0, 1.6, 1.05); cam.lookAt(0, .12, 0)
  for (const c of [1, 2]) { const m = stone(c); sc.add(m); r.render(sc, cam); pics[c] = r.domElement.toDataURL('image/png'); sc.remove(m) }
  r.dispose(); r.forceContextLoss(); return pics
}
