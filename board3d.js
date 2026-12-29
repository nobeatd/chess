// 3D 체스판: 나무 판, 뛰어다니는 말, 터치와 끌기
import { T, man, weapon, hull, toon, line, lights, INK } from './models.js'
import { NAME } from './pieces.js'
import { sfx } from './sound.js'
const F = 'abcdefgh', X = s => F.indexOf(s[0]) - 3.5, Z = s => 4.5 - s[1]
// 기기에서 애니메이션을 꺼 두어도 말이 움직이는 과정은 늘 보여 준다. 배우는 데 꼭 필요한 정보라서다. 흔들림과 쉬는 동작만 끈다
const still = matchMedia('(prefers-reduced-motion:reduce)').matches
const TINT = [['good','#58d168'],['bad','#ff6250'],['chk','#ff6250'],['sel','#ffd22e'],['last','#ffdf7a'],['soft','#a8dcff']], TRIM = [['over','#ff2e93'],['miss','#17a34a'],['mark','#ff7a1a']]
const out = k => 1 - (1 - k) ** 3
export class Board {
  constructor(host, on = {}) {
    this.on = on; this.men = []; this.pos = {}; this.c = {}; this.tw = new Set(); this.dying = new Set(); this.held = new Set(); this.top = 0
    this.dir = 1; host.innerHTML = '<div class="b3"><canvas></canvas><div class="sqs"></div></div>'
    this.el = host.firstChild; this.el.board = this; this.cv = this.el.firstChild
    const r = this.r = new T.WebGLRenderer({ canvas:this.cv, antialias:true, alpha:true }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap
    const sc = this.sc = new T.Scene(); this.cam = new T.PerspectiveCamera(28, 1, .5, 60); this.ray = new T.Raycaster()
    const d = lights(sc); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left:-6.500, right:6.500, top:6.500, bottom:-6.500, near:1, far:22 }); d.shadow.bias = -.002; d.shadow.normalBias = .02
    this.wood(); this.sq = {}
    const tile = new T.BoxGeometry(1, .12, 1), a = .5, b = .4, fr = new T.Shape([[-a, -a], [a, -a], [a, a], [-a, a]].map(p => new T.Vector2(...p))); fr.holes.push(new T.Path([[-b, -b], [-b, b], [b, b], [b, -b]].map(p => new T.Vector2(...p))))
    const frame = new T.ShapeGeometry(fr).rotateX(-Math.PI / 2), dot = new T.CylinderGeometry(.15, .15, .06, 24), ringG = new T.TorusGeometry(.43, .045, 8, 32).rotateX(Math.PI / 2)
    const list = this.el.children[1]
    for (let y = 8; y; y--) for (const f of F) {
      const s = f + y, dk = (F.indexOf(f) + y) % 2, base = dk ? '#a39cc4' : '#fff6de'
      const m = new T.Mesh(tile, new T.MeshLambertMaterial({ color:base })); m.position.set(X(s), -.06, Z(s)); m.receiveShadow = true
      const t = new T.Mesh(frame, new T.MeshBasicMaterial()); t.position.set(X(s), .012, Z(s)); t.visible = false
      const o = new T.Group(); o.add(new T.Mesh(dot, toon('#2fc25b')), new T.Mesh(hull(dot, .025), line)); o.position.set(X(s), .05, Z(s)); o.visible = false
      const g = new T.Mesh(ringG, toon('#2fc25b')); g.position.set(X(s), .05, Z(s)); g.visible = false
      for (const q of [t, g, ...o.children]) { q.material = q.material.clone(); if (q.material.onBeforeCompile && q === o.children[1]) q.material.onBeforeCompile = line.onBeforeCompile; q.material.depthTest = false; q.renderOrder = q === o.children[0] ? 7 : 6; q.material.transparent = true }
      t.material.depthTest = true; sc.add(m, t, o, g); this.sq[s] = { m, t, o, g, base }
      const btn = document.createElement('button'); btn.type = 'button'; btn.dataset.s = s; list.append(btn); this.sq[s].btn = btn
      btn.onclick = e => { if (e.detail === 0) this.tap(s) }; btn.onfocus = () => { if (btn.matches(':focus-visible')) this.cls('over', [s]) }; btn.onblur = () => this.cls('over', [])
    }
    this.star = this.makeStar(); this.stars = new T.Group(); this.arr = new T.Group(); this.fx = new T.Group(); this.trail = new T.Group(); sc.add(this.stars, this.arr, this.fx, this.trail)
    const c = this.cv; c.addEventListener('pointerdown', e => this.down(e)); c.addEventListener('pointermove', e => this.drag(e)); c.addEventListener('pointerup', e => this.up(e)); c.addEventListener('pointercancel', () => this.drop())
    c.addEventListener('webglcontextrestored', () => this.draw())
    const ro = new ResizeObserver(() => this.fit()); ro.observe(this.el); this.fit()
    document.fonts?.load('40px Jua').then(() => { this.labels(); this.draw() }).catch(() => {})
    if (!still) setInterval(() => this.idle(), 2300)
  }
  wood() {
    const sh = (w, r) => { const s = new T.Shape(), h = w / 2; s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r); s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h); s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h); return s }
    const ex = (w, d, y, b) => new T.ExtrudeGeometry(sh(w, .35), { depth:d, bevelEnabled:true, bevelSize:b, bevelThickness:b, bevelSegments:4 }).rotateX(-Math.PI / 2).translate(0, y, 0)
    const up = ex(9.2, .22, -.32, .06), low = ex(9.16, .4, -.8, .05), rim = new T.Mesh(new T.BoxGeometry(8.14, .1, 8.14), new T.MeshBasicMaterial({ color:INK })); rim.position.y = -.075
    const a = new T.Mesh(up, toon('#f29222', false)); a.receiveShadow = true
    this.sc.add(a, new T.Mesh(low, toon('#a8520f', false)), new T.Mesh(hull(up, .055), line), new T.Mesh(hull(low, .055), line), rim); this.names = new T.Group(); this.sc.add(this.names); this.labels()
  }
  labels() {
    this.names.clear(); const g = new T.PlaneGeometry(.5, .5).rotateX(-Math.PI / 2)
    const put = (t, x, z) => { const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d'); k.font = '104px Jua, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = '#3b1a05'; k.fillText(t, 64, 70); const x2 = new T.CanvasTexture(c); x2.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(g, new T.MeshBasicMaterial({ map:x2, transparent:true })); if (this.dir < 0) m.rotation.y = Math.PI; m.position.set(x, .003 - .02, z); m.position.y = -.03; this.names.add(m) }
    for (let i = 0; i < 8; i++) { put(F[i], i - 3.5, 4.33 * this.dir); put(String(i + 1), -4.33 * this.dir, 3.5 - i) }
  }
  makeStar() {
    const s = new T.Shape(Array.from({ length:10 }, (_, i) => { const r = i % 2 ? .17 : .36, a = i * Math.PI / 5; return new T.Vector2(Math.sin(a) * r, Math.cos(a) * r) }))
    const g = new T.ExtrudeGeometry(s, { depth:.08, bevelEnabled:true, bevelSize:.03, bevelThickness:.04, bevelSegments:3 }).translate(0, 0, -.04); return [g, hull(g, .035)]
  }
  /* 카메라 */
  fit() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.aim()
  }
  aim() { // 판이 화면에 꽉 차는 거리를 찾는다
    const c = this.cam, up = (51 + 35 * this.top) * Math.PI / 180, pts = [[-4.75, -.8, 4.75], [4.75, -.8, 4.75], [-4.7, 0, 4.7], [4.7, 0, 4.7], [-4.7, 0, -4.7], [4.7, 0, -4.7], [-3.8, 1.45, -3.5], [3.8, 1.45, -3.5]].map(p => new T.Vector3(p[0], p[1], p[2] * this.dir)), v = new T.Vector3()
    let lo = 8, hi = 50, z = 0; c.up.set(0, 1, 0)
    const see = d => { let x = 0, a = 9, b = -9; c.position.set(0, Math.sin(up) * d, (z + Math.cos(up) * d) * this.dir); c.lookAt(0, 0, z * this.dir); c.updateMatrixWorld(); c.updateProjectionMatrix(); for (const p of pts) { v.copy(p).project(c); x = Math.max(x, Math.abs(v.x)); a = Math.min(a, v.y); b = Math.max(b, v.y) } return [x, a, b] }
    for (let n = 0; n < 5; n++) {
      lo = 8; hi = 50; for (let i = 0; i < 16; i++) { const d = (lo + hi) / 2, [x, a, b] = see(d); if (x < .985 && b - a < 1.97) hi = d; else lo = d }
      const [, a, b] = see(hi); z -= (a + b) / 2 * hi * Math.tan(c.fov * Math.PI / 360) / Math.sin(up)
    }
    see(hi); this.draw()
  }
  flip(on) { const d = on ? -1 : 1; if (d === this.dir) return; this.dir = d; this.men.forEach(m => { m.o.body.rotation.y = m.o.body.userData.yaw + (on ? Math.PI : 0) }); this.labels(); this.aim() } // 판을 반대편에서 본다
  view(top, now) { const a = this.top, b = +top || 0; if (a === b) return; if (now || still) { this.top = b; return this.aim() } this.tween(.5, k => { this.top = a + (b - a) * out(k); this.aim() }) }
  xy(s, y = 0) { const v = new T.Vector3(X(s), y, Z(s)).project(this.cam), b = this.cv.getBoundingClientRect(); return [b.left + (v.x + 1) / 2 * b.width, b.top + (1 - v.y) / 2 * b.height] }
  /* 그리기와 움직임 */
  draw() { this.raf ??= requestAnimationFrame(t => this.frame(t)) }
  frame(t) {
    this.raf = null; t /= 1000
    for (const w of [...this.tw]) { w.t ??= t + w.wait; if (t < w.t) continue; const k = Math.min(1, (t - w.t) / w.d); w.f(k); if (k === 1) { this.tw.delete(w); w.end?.() } }
    if (this.stars.children.length && !still) this.stars.children.forEach((s, i) => { s.rotation.y = t * 1.6 + i; s.position.y = .42 + Math.sin(t * 3 + i) * .06 })
    const m = this.sel && this.men.find(m => m.s === this.sel); if (m && !still && !this.hold?.go) { const q = Math.sin(t * 9) * .05; m.o.body.scale.set(1 - q, 1 + q, 1 - q) }
    const q = this.quake = (this.quake ?? 0) * .9, cp = this.cam.position, was = cp.clone(); if (q > .004) { cp.x += (Math.random() - .5) * q; cp.y += (Math.random() - .5) * q; this.draw() }
    for (const w of this.held) w.face(this.cam)
    this.r.render(this.sc, this.cam); cp.copy(was)
    if (!still && (this.stars.children.length || m) || this.tw.size) this.draw()
  }
  tween(d, f, wait = 0, end) { this.tw.add({ d, f, wait, end }); this.draw() }
  idle() { // 가끔 눈을 깜빡이거나 살짝 뛴다
    if (document.hidden || !this.men.length || !this.el.offsetParent) return
    for (let i = 0; i < 3; i++) { const m = this.men[Math.floor(Math.random() * this.men.length)]; this.tween(.22, k => { m.o.eyes.scale.y = Math.max(.1, Math.abs(k * 2 - 1)) }, i * .25) }
    if (Math.random() < .5) this.joy(this.men[Math.floor(Math.random() * this.men.length)], .12)
  }
  joy(m, h = .5, wait = 0) { if (m && !m.busy && m.s !== this.sel) this.tween(.45, k => { if (m.busy) return; const q = k < 1 ? Math.sin(k * Math.PI) : 0; m.o.position.y = q * h; m.o.body.scale.set(1 - q * .06, 1 + q * .1, 1 - q * .06) }, wait) }
  run(d, f) { return new Promise(res => this.tween(d, f, 0, res)) }
  hop(m, s, high, own = high != null) { // 폴짝 뛰어서 간다. own: 손으로 끌어다 놓은 말은 빨리 내려놓는다
    const o = m.o, x = o.position.x, z = o.position.z, y0 = o.position.y, dx = X(s) - x, dz = Z(s) - z, d = Math.hypot(dx, dz), up = high ?? (m.c.toLowerCase() === 'n' ? 1.5 : .3); m.busy = true
    if (up > 1) sfx('jump')
    return this.run(own ? Math.min(.24 + d * .05, .55) : Math.min(.6 + d * .09, 1.1), k => {
      o.position.set(x + dx * k, y0 * (1 - k) + Math.sin(k * Math.PI) * up, z + dz * k); o.rotation.z = -Math.sin(k * Math.PI * 2) * .14 * Math.sign(dx); const q = Math.sin(k * Math.PI) * .14; o.body.scale.set(1 - q / 2, 1 + q, 1 - q / 2)
    }).then(() => this.land(m, s))
  }
  async cue(m) { // 상대 말은 움직이기 전에 제자리에서 두 번 뛰어, 어느 말인지 먼저 보여 준다
    m.busy = true; sfx('pick'); await this.run(.7, k => { const q = Math.abs(Math.sin(k * Math.PI * 2)); m.o.position.y = q * .4; m.o.body.scale.set(1 - q * .06, 1 + q * .12, 1 - q * .06) })
  }
  trace(m, a, b) { // 지나온 길에 발자국을 남긴다. 다음 수를 둘 때까지 보인다
    const x = X(a), z = Z(a), dx = X(b) - x, dz = Z(b) - z, d = Math.hypot(dx, dz), n = Math.max(1, Math.round((d - .7) / .4)), g = this.step ??= new T.CylinderGeometry(.085, .085, .03, 18), h = this.stepLine ??= hull(g, .025), list = []
    for (let i = 0; i < n; i++) { const l = n > 1 ? .35 + (d - .7) * i / (n - 1) : d / 2, o = new T.Group(); o.add(new T.Mesh(g, toon('#ff7a1a', false)), new T.Mesh(h, line)); o.position.set(x + dx / d * l, .02, z + dz / d * l); o.visible = false; this.trail.add(o); list.push([o, l]) }
    const see = all => { const p = m.o.position, q = Math.hypot(p.x - x, p.z - z); for (const [o, l] of list) if (all || q > l + .3) o.visible = true }
    this.tween(4, () => see(false)); return () => { see(true); this.draw() }
  }
  land(m, s) { const o = m.o; o.rotation.set(0, 0, 0); o.position.set(X(s), 0, Z(s)); m.busy = false; sfx('put'); this.puff(s); this.tween(.26, k => { const q = Math.sin(k * Math.PI) * (1 - k) * .5; o.body.scale.set(1 + q * .6, 1 - q, 1 + q * .6) }) }
  walk(m, tx, tz, quick = 1) { // 뒤뚱뒤뚱 걸어간다
    const o = m.o, x = o.position.x, z = o.position.z, y0 = o.position.y, dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz), n = Math.max(1, Math.round(d * 1.5)); let was = -1; m.busy = true
    return this.run(Math.min(.5 + d * .2, 1.6) * quick, k => {
      o.position.set(x + dx * k, y0 * (1 - Math.min(1, k * 4)) + Math.abs(Math.sin(k * Math.PI * n)) * .13, z + dz * k); o.rotation.z = Math.sin(k * Math.PI * n) * .15; o.rotation.y = Math.sin(k * Math.PI) * Math.atan2(dx, dz || .001) * .3
      const i = Math.floor(k * n); if (i !== was && i < n) { was = i; sfx('step') }
    })
  }
  lean(o, dx, dz, a) { const l = Math.hypot(dx, dz) || 1; o.quaternion.setFromAxisAngle(new T.Vector3(dz / l, 0, -dx / l), a) }
  smash(v, dx, dz) { // 돌조각으로 부서진다
    const w = v.c < 'a', o = v.o, x = o.position.x, y = o.position.y, z = o.position.z, cols = w ? ['#fff3d6','#ffb703','#9a4a14'] : ['#33303b','#5b5768','#1d1b22']; this.sc.remove(o); this.dying.delete(o); sfx('smash'); if (!still) this.quake = .3
    const g = this.rock ??= new T.DodecahedronGeometry(.11, 0), h = this.rockLine ??= hull(g, .028)
    for (let i = 0; i < 15; i++) {
      const c = new T.Group(); c.add(new T.Mesh(g, toon(cols[i % 5 > 2 ? i % 2 + 1 : 0], false)), new T.Mesh(h, line)); this.fx.add(c)
      const a = Math.random() * 6.283, sp = .5 + Math.random() * 1.3, vx = Math.cos(a) * sp + dx * 1.3, vz = Math.sin(a) * sp + dz * 1.3, vy = 2 + Math.random() * 3, y0 = y + .15 + Math.random() * .7, rx = Math.random() * 14 - 7, sz = .6 + Math.random() * .9
      this.tween(1.15, k => { const t = k * 1.15; let yy = y0 + vy * t - 6.500 * t * t; if (yy < .1) yy = .1 + Math.abs(Math.sin(t * 9)) * .16 * (1 - k); c.position.set(x + vx * t * .8, yy, z + vz * t * .8); c.rotation.set(rx * t, rx * t * .7, 0); c.scale.setScalar(sz * (k > .75 ? Math.max(.01, (1 - k) * 4) : 1)) }, 0, () => this.fx.remove(c))
    }
    this.burst(v.s, ['#fff3d6','#e9d6ac','#ffffff'], 10, .5, .6)
  }
  spark(x, y, z, big = 1) { // 쇠붙이가 부딪칠 때 튀는 불꽃
    const g = this.zap ??= new T.OctahedronGeometry(.075, 0), h = this.zapLine ??= hull(g, .02), f = new T.Mesh(this.star[0], toon('#fff3b0', false)); f.position.set(x, y, z); f.quaternion.copy(this.cam.quaternion); this.fx.add(f)
    this.tween(.2, k => f.scale.setScalar(.01 + Math.sin(k * Math.PI) * .85 * big), 0, () => this.fx.remove(f))
    for (let i = 0; i < 9; i++) { const o = new T.Group(); o.add(new T.Mesh(g, toon(i % 3 ? '#ffd22e' : '#ff7a1a', false)), new T.Mesh(h, line)); this.fx.add(o); const a = Math.random() * 6.283, v = (.7 + Math.random()) * big, u = 1 + Math.random() * 1.8; this.tween(.45, k => { o.position.set(x + Math.cos(a) * v * k, y + u * k * .7 - 1.900 * k * k, z + Math.sin(a) * v * k); o.scale.setScalar(Math.max(.01, 1.1 - k)) }, 0, () => this.fx.remove(o)) }
  }
  // 공격: 장난감 무기를 들고 달려가 말마다 자기 방식으로 한 방에 상대를 없앤다. 모두 2초 남짓
  async attack(m, v, s) {
    const o = m.o, e = v.o, tx = e.position.x, tz = e.position.z, t = m.c.toLowerCase(), D0 = Math.hypot(tx - o.position.x, tz - o.position.z) || 1, dx = (tx - o.position.x) / D0, dz = (tz - o.position.z) / D0, X0 = tx - dx * .86, Z0 = tz - dz * .86
    const sx = o.position.x, sy = o.position.y, sz = o.position.z, A = weapon(t, this.mine && (m.c < 'a') === (this.mine === 'w') ? this.arm : null), yaw = Math.atan2(dx, dz), wind = -.75, big = k => A.scale.setScalar(Math.max(.01, Math.min(1, k)))
    m.busy = true; this.dying.add(e); this.held.add(A); o.add(A); A.rotation.set(-.2, yaw, 0, 'YXZ'); const side = Math.cos(yaw) * this.dir < 0 ? -1 : 1; const grip = k => { const w = (.36 - .28 * k) * side, f = .3 * k; A.position.set(Math.cos(yaw) * w + dx * f, o.h * (.4 + .3 * k), -Math.sin(yaw) * w + dz * f) }; grip(0); big(0); sfx('unsheathe'); this.tween(.2, k => big(out(k)))
    // 다가가기
    if (t === 'n') { sfx('neigh'); sfx('jump'); await this.run(.5, k => { o.position.set(sx + (X0 - sx) * k, sy * (1 - k) + Math.sin(k * Math.PI) * 1.200, sz + (Z0 - sz) * k); this.lean(o, dx, dz, Math.sin(k * Math.PI * 2) * -.25) }) }
    else if (t === 'r') { sfx('slide'); await this.run(Math.min(.35 + D0 * .07, .8), k => { const q = k * k * (3 - 2 * k); o.position.set(sx + (X0 - sx) * q, sy * (1 - q), sz + (Z0 - sz) * q); this.lean(o, dx, dz, Math.sin(k * Math.PI) * .16) }) }
    else await this.walk(m, X0, Z0, .55)
    o.position.set(X0, 0, Z0); o.rotation.set(0, 0, 0)
    // 무기를 뒤로 젖혔다가 한 방
    const up = { p:.12, n:1.300, b:.3, r:0, q:.25, k:.7 }[t], back = t === 'r' ? .25 : 0; if (up > .6) sfx('jump'); if (t === 'b') sfx('magic'); if (t === 'q') sfx('spin')
    this.tween(.4, k => { if (!v.up) e.rotation.set(0, 0, Math.sin(k * 40) * .05) }) // 상대가 덜덜 떤다
    await this.run(up > .6 ? .32 : .26, k => { const q = out(k); this.lean(o, dx, dz, -.3 * q); if (t === 'q') o.rotateY(-k * 6.283); A.rotation.x = -.2 + (wind - .2) * q; o.position.set(X0 - dx * back * q, up * q, Z0 - dz * back * q) }); sfx('whoosh')
    if (t === 'b') { // 별 지팡이에서 별이 날아간다
      const b = new T.Group(); b.add(new T.Mesh(this.star[0], toon('#ffd22e')), new T.Mesh(this.star[1], line)); b.quaternion.copy(this.cam.quaternion); b.position.set(X0, 1.7, Z0); this.fx.add(b)
      await this.run(.2, k => { A.rotation.x = -.95 + 2 * k; grip(k * .5); b.position.set(X0 + (tx - X0) * k, 1.700 - 1.050 * k * k, Z0 + (tz - Z0) * k); b.rotateZ(.4); o.position.y = up * (1 - k); this.lean(o, dx, dz, -.3 + .6 * k) }); this.fx.remove(b)
    } else await this.run(.13, k => { const q = k * k; A.rotation.x = -.95 + 2.250 * k; grip(k); this.lean(o, dx, dz, -.3 + .65 * k); o.position.set(X0 + dx * (-back + (back + .2) * q), up * (1 - q), Z0 + dz * (-back + (back + .2) * q)) })
    v.up = 1; sfx('clang2'); sfx('crash'); this.spark(tx, .8, tz, 1.300); e.rotation.set(0, 0, 0); await this.run(.07, k => e.scale.set(1 + k * .35, 1 - k * .6, 1 + k * .35)); this.smash(v, dx, dz)
    // 빈 칸으로 들어가고 무기를 거둔다
    const q0 = o.quaternion.clone(), id = new T.Quaternion(), x = o.position.x, z = o.position.z, a0 = A.rotation.x
    await this.run(.3, k => { o.quaternion.slerpQuaternions(q0, id, k); o.position.set(x + (X(s) - x) * k, Math.sin(k * Math.PI) * .25, z + (Z(s) - z) * k); A.rotation.x = a0 * (1 - k); grip((1 - k) * (t === 'b' ? .5 : 1)) }); this.land(m, s)
    this.tween(.35, k => big(k < .5 ? 1 : (1 - k) * 2), 0, () => { o.remove(A); this.held.delete(A) }); this.joy(m, .25)
  }
  settle() { return this.done ?? Promise.resolve() }
  puff(s) { this.burst(s, ['#fff3d6','#e9d6ac'], 6, .16, .3) }
  burst(s, cols, n = 14, up = 1.1, life = .7) {
    const g = this.bit ??= new T.SphereGeometry(.07, 8, 6)
    for (let i = 0; i < n; i++) { const m = new T.Mesh(g, toon(cols[i % cols.length], false)), a = i / n * 6.283 + Math.random() * .4, v = .6 + Math.random() * .5; this.fx.add(m); this.tween(life, k => { m.position.set(X(s) + Math.cos(a) * v * out(k), .1 + Math.sin(k * Math.PI) * up * (.7 + v * .4), Z(s) + Math.sin(a) * v * out(k)); m.scale.setScalar(Math.max(.01, 1 - k * k)) }, 0, () => this.fx.remove(m)) }
  }
  cheer(s) { this.settle().then(() => this.party(s)) }
  party(s) { const m = this.men.find(m => m.s === s); if (m) { this.joy(m, .7); this.joy(m, .4, .5) } this.tween(.01, () => {}, 0, () => this.burst(s ?? 'd4', ['#ffd22e','#1688ff','#ff6250','#58d168'], 20, 1.7, .9)) }
  shake(s) { this.settle().then(() => { sfx('check'); const m = this.men.find(m => m.s === s); if (m && !m.busy) this.tween(.5, k => { m.o.rotation.z = Math.sin(k * 25) * .16 * (1 - k) }) }) }
  /* 입력 */
  pick(e) {
    const b = this.cv.getBoundingClientRect(); this.ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam)
    const h = this.ray.intersectObjects(this.men.map(m => m.o.hit))[0], p = this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3()), f = p && Math.floor(p.x + 4), r = p && 8 - Math.floor(p.z + 4)
    return { man:h && this.men.find(m => m.o.hit === h.object).s, sq:p && f >= 0 && f < 8 && r > 0 && r < 9 ? F[f] + r : null, p }
  }
  near(e, s) { const m = this.men.find(m => m.s === s), [x, y] = this.xy(s, m ? m.o.h * .5 : 0); return Math.hypot(e.clientX - x, e.clientY - y) }
  // 어느 칸을 가리키는가. 칸을 고르는 문제에서는 말의 몸이 가려도 손끝 아래의 칸을 고른다.
  // 말을 움직일 때는 갈 수 있는 칸이 먼저이고, 둘 다 되면 손끝에 더 가까운 쪽을 고른다
  aimed(e) {
    const { man, sq } = this.pick(e); if (!this.legal) return sq ?? man
    const best = ok => { const l = [...new Set([man, sq])].filter(s => s && ok(s)); return l.length > 1 ? l.sort((a, b) => this.near(e, a) - this.near(e, b))[0] : l[0] }
    const go = this.sel ? this.legal(this.sel) : []
    return best(s => go.includes(s)) ?? best(s => this.legal(s).length) ?? man ?? sq
  }
  down(e) {
    if (e.button || this.hold) return; const s = this.aimed(e); if (!s) return
    this.cls('over', [s]); this.hold = { s, x:e.clientX, y:e.clientY, id:e.pointerId }; try { this.cv.setPointerCapture(e.pointerId) } catch {}
    if (this.legal && this.sel !== s && !(this.sel && this.legal(this.sel).includes(s)) && this.legal(s).length) { this.select(s); this.hold.fresh = 1 }
  }
  drag(e) {
    const h = this.hold; if (!h || e.pointerId !== h.id) return
    if (!this.legal || this.sel !== h.s) { const s = this.aimed(e); if (s && s !== h.s) { h.s = s; h.fresh = 0; h.slid = 1; this.cls('over', [s]) } return } // 떼기 전에 손을 밀어 칸을 고칠 수 있다
    if (!h.go && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 8) return
    const m = this.men.find(m => m.s === h.s); if (!m) return
    h.go = m; m.busy = true; const { sq, p } = this.pick(e); if (p) m.o.position.set(Math.max(-4.6, Math.min(4.6, p.x)), .45, Math.max(-4.6, Math.min(4.6, p.z)))
    if (sq !== h.over) { h.over = sq; this.cls('over', sq ? [sq] : []) } this.draw()
  }
  up(e) {
    const h = this.hold; if (!h || e.pointerId !== h.id) return
    if (h.go) { const { sq } = this.pick(e), ok = sq && sq !== h.s && this.legal(h.s).includes(sq); this.drop(ok); if (ok) this.go(h.s, sq); else { this.select(null); sfx('put') } }
    else { const s = this.aimed(e); this.drop(); if (s === h.s && !h.fresh) this.tap(s) }
  }
  drop(stay) { const h = this.hold; this.hold = null; if (!h) return; this.cls('over', []); if (h.go) { h.go.busy = false; if (!stay) this.hop(h.go, h.go.s, .3) } }
  tap(s) {
    if (!this.legal) return this.on.tap?.(s)
    if (this.sel && this.sel !== s && this.legal(this.sel).includes(s)) return this.go(this.sel, s)
    this.select(this.legal(s).length && this.sel !== s ? s : null)
  }
  go(a, b) { const ok = this.legal(a).includes(b); this.select(null); if (ok) { this.hand = b; this.on.move?.(a, b); const m = this.men.find(m => m.s === a); if (m && !m.busy && (m.o.position.x !== X(a) || m.o.position.z !== Z(a))) this.hop(m, a, .3) } }
  /* 표시 */
  select(s) { const p = this.men.find(m => m.s === this.sel); if (p) p.o.body.scale.set(1, 1, 1); if (s) sfx('pick'); this.sel = s; this.cls('sel', s ? [s] : []); this.dots(s ? this.legal(s) : []) }
  dots(list) { for (const s in this.sq) { const on = list.includes(s); this.sq[s].o.visible = on && !this.pos[s]; this.sq[s].g.visible = on && !!this.pos[s] } this.draw() }
  cls(c, list = []) {
    if (c === 'star') { this.stars.clear(); for (const s of list) { const g = new T.Group(); g.add(new T.Mesh(this.star[0], toon('#ffc61a')), new T.Mesh(this.star[1], line)); g.position.set(X(s), .42, Z(s)); this.stars.add(g) } return this.draw() }
    this.c[c] = list
    for (const s in this.sq) {
      const q = this.sq[s], t = TINT.find(([k]) => this.c[k]?.includes(s)), f = TRIM.find(([k]) => this.c[k]?.includes(s))
      q.m.material.color.set(t ? t[1] : q.base); q.t.visible = !!f; if (f) { q.t.material.color.set(f[1]); q.t.material.depthTest = f[0] !== 'over'; q.t.renderOrder = f[0] === 'over' ? 8 : 0 }
    }
    this.draw()
  }
  skin(lt, dk) { for (const s in this.sq) { const q = this.sq[s]; q.base = (F.indexOf(s[0]) + +s[1]) % 2 ? dk : lt; q.m.material.color.set(q.base) } this.draw() } // 체스판 색
  clear() { this.c = {}; this.cls('star'); this.cls('sel'); if (this.sel) this.select(null); this.dots([]); this.arrows([]) }
  arrows(list = []) {
    this.arr.clear()
    for (const a of list) {
      const p = new T.Vector2(X(a.slice(0, 2)), -Z(a.slice(0, 2))), q = new T.Vector2(X(a.slice(2)), -Z(a.slice(2))), d = q.distanceTo(p), L = d - .5
      const g = new T.ExtrudeGeometry(new T.Shape([[.3, -.07], [L - .3, -.07], [L - .3, -.22], [L + .1, 0], [L - .3, .22], [L - .3, .07], [.3, .07]].map(v => new T.Vector2(...v))), { depth:.05, bevelEnabled:false }).rotateX(-Math.PI / 2)
      const o = new T.Group(); o.add(new T.Mesh(g, toon('#ff4d3a', false)), new T.Mesh(hull(g, .035), line)); o.position.set(p.x, .06, -p.y); o.rotation.y = Math.atan2(q.y - p.y, q.x - p.x); this.arr.add(o)
    }
    this.draw()
  }
  set(fen, snap) {
    if (snap || this.dying.size) { this.rel?.(); this.dying.forEach(o => this.sc.remove(o)); this.dying.clear() }
    if (snap) { this.gen = null; this.men.concat(this.old ?? []).forEach(m => this.sc.remove(m.o)); this.tw.clear(); this.fx.clear(); this.men.forEach(m => this.sc.remove(m.o)); this.men = [] }
    const pos = {}; let r = 8, f = 0
    for (const c of fen.split(' ')[0]) { if (c === '/') { r--; f = 0 } else if (+c) f += +c; else pos[F[f++] + r] = c }
    const left = [], need = { ...pos }; for (const m of this.men) if (need[m.s] === m.c) delete need[m.s]; else left.push(m)
    this.men = this.men.filter(m => !left.includes(m)); const moved = []
    Object.keys(need).forEach((s, n) => {
      const c = need[s], i = left.findIndex(m => m.c === c)
      if (i >= 0) { const m = left.splice(i, 1)[0]; m.from = m.s; m.s = s; this.men.push(m); moved.push(m) }
      else {
        const m = { c, s, o:man(c < 'a' ? 'w' : 'b', c.toLowerCase()) }; m.o.position.set(X(s), 0, Z(s)); if (this.dir < 0) m.o.body.rotation.y += Math.PI; this.sc.add(m.o); this.men.push(m)
        const pw = !snap && left.findIndex(v => v.c === (c < 'a' ? 'P' : 'p') && v.s[1] === (c < 'a' ? '7' : '2') && Math.abs(X(v.s) - X(s)) <= 1)
        if (!snap && pw >= 0 && 'QRBNqrbn'.includes(c) && s[1] === (c < 'a' ? '8' : '1')) { // 폰이 끝줄에 닿으면 변신한다
          const old = left.splice(pw, 1)[0], n = m.o; n.visible = false; old.from = old.s; old.s = s; moved.push(old)
          const ok = this.gen = {}; queueMicrotask(() => this.done?.then(() => { if (this.gen !== ok) return this.sc.remove(old.o); this.sc.remove(old.o); n.visible = true; sfx('morph'); this.burst(s, ['#ffd22e','#ff6250','#1688ff','#ffffff'], 18, 1.5, .8); this.tween(.4, k => { n.rotation.y = (1 - out(k)) * 9; n.scale.setScalar(.3 + .7 * out(k)) }) }))
        } else if (snap) { m.o.visible = false; this.tween(.3, k => { m.o.visible = true; if (!m.busy) m.o.position.y = (1 - out(k)) * 1.1 }, n * .018) } else this.burst(s, ['#ffd22e','#ffffff'], 10)
      }
    })
    const own = this.hand && moved.some(m => m.s === this.hand); this.hand = null; if (snap || moved.length || left.length) this.trail.clear()
    if (moved.length || left.length) {
      const m = moved[0], acts = []; this.moving = true; const d = this.done = new Promise(r => { this.rel = r }); d.then(() => { if (this.done === d) this.moving = false })
      for (const k of moved) { const v = k === m && left[0]; const held = k.o.position.y > .3, few = moved.length < 3, end = few && this.trace(k, k.from, k.s)
        const act = () => v ? this.attack(k, v, k.s) : held ? this.hop(k, k.s, .3) : k.c.toLowerCase() === 'n' ? this.hop(k, k.s) : this.walk(k, X(k.s), Z(k.s)).then(() => this.land(k, k.s))
        acts.push((own || !few ? act() : this.cue(k).then(act)).then(() => end && this.done === d && end())) }
      if (!moved.length) left.forEach(v => this.sc.remove(v.o))
      Promise.all(acts).then(this.rel)
    }
    this.pos = pos; for (const s in this.sq) { const c = pos[s]; this.sq[s].btn.setAttribute('aria-label', s + (c ? ` ${c < 'a' ? '백' : '흑'} ${NAME[c.toLowerCase()]}` : '')) } this.draw()
  }
}
