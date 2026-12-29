// 만화풍 3D 말: 굵은 검은 외곽선, 세 단계 명암, 흰 반짝임, 얼굴
import * as T from './vendor/three.module.min.js'
const V2 = (x, y) => new T.Vector2(x, y)
const ramp = new T.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, T.RedFormat); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true
const mats = {}
export function toon(color, shine = true) {
  return mats[color + shine] ??= (() => {
    const m = new T.MeshToonMaterial({ color, gradientMap:ramp })
    if (shine) m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float gl = dot(normalize(normal), normalize(vec3(-.42,.5,.76)));
      outgoingLight = mix(outgoingLight, vec3(1.), .9 * smoothstep(.968,.974,gl));
      #include <opaque_fragment>`) }
    return m
  })()
}
export const INK = '#17130f'
export const line = new T.MeshBasicMaterial({ color:INK, side:T.BackSide })
// 외곽선을 화면 안쪽으로 살짝 밀어서, 오목한 곳에서 끊긴 선이 삐져나오지 않게 한다
line.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vec4 far = projectionMatrix * (mvPosition - vec4(0., 0., .09, 0.)); gl_Position.z = far.z / far.w * gl_Position.w;`) }
// 이웃한 면의 방향을 부드럽게 이어 얼룩진 명암을 없앤다
function smooth(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, at = new Map(), key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 500)).join(), src = n.array.slice()
  for (let i = 0; i < p.count; i++) { const k = key(i); at.has(k) ? at.get(k).push(i) : at.set(k, [i]) }
  for (const l of at.values()) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) { const d = src[i * 3] * src[j * 3] + src[i * 3 + 1] * src[j * 3 + 1] + src[i * 3 + 2] * src[j * 3 + 2]; if (d > .55) { x += src[j * 3]; y += src[j * 3 + 1]; z += src[j * 3 + 2] } } const q = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / q, y / q, z / q) }
  return g
}
const flat = c => mats['f' + c] ??= new T.MeshBasicMaterial({ color:c })
// 같은 자리의 꼭짓점끼리 방향을 평균 내서 부풀리면 모서리가 벌어지지 않는 외곽선이 된다
export function hull(geo, t = .03) {
  const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 500)).join()
  for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) ?? new T.Vector3(); v.add(new T.Vector3(n.getX(i), n.getY(i), n.getZ(i))); sum.set(k, v) }
  const keys = Array.from({ length:p.count }, (_, i) => key(i))
  keys.forEach((k, i) => { const v = sum.get(k).clone().normalize(); p.setXYZ(i, p.getX(i) + v.x * t, p.getY(i) + v.y * t, p.getZ(i) + v.z * t) })
  return g
}
const lathe = pts => new T.LatheGeometry(pts.map(([x, y]) => V2(x, y)), 36)
const curve = pts => new T.SplineCurve(pts.map(([x, y]) => V2(x, y))).getPoints(18).map(v => [Math.max(0, v.x), v.y])
const at = (g, x, y, z) => g.translate(x, y, z)
const TEAM = {
  w:{ body:'#fff3d6', trim:'#ffb703', base:'#9a4a14', mane:'#8a3f12', gem:'#ff6250' },
  b:{ body:'#33303b', trim:'#5b5768', base:'#1d1b22', mane:'#5b5768', gem:'#ffffff' },
}
const base = [[0, 0], [.33, 0], [.35, .05], [.335, .12], [0, .12]]
const foot = [[0, .12], [.3, .12], [.315, .17], [.285, .225], [.22, .26]]
// 발에서 목까지 잘록하게 올라가는 몸통. 외곽선은 받침과 한 덩어리로 그려 잔선이 생기지 않게 한다
const stem = (r, h) => curve([[.22, .26], [r + .025, .36], [r, h]])
const trunk = (r, h) => [lathe([...foot, ...stem(r, h), [0, h]]), 'body']
const skin = (r, h) => lathe([...base.slice(0, 4), [.3, .13], ...foot.slice(2), ...(h ? stem(r, h) : []), [0, h || .27]])
const ring = (r, y, h = .045) => at(new T.TorusGeometry(r, h, 12, 32).rotateX(Math.PI / 2), 0, y, 0)
const px = (x, y) => V2((x - 250) * .0052, (322 - y) * .0052 + .24)
function horse() {
  const s = new T.Shape(); s.moveTo(...px(208, 322))
  s.splineThru([px(230, 288), px(236, 264)]); s.splineThru([px(216, 264), px(202, 272), px(186, 262), px(183, 241), px(196, 219), px(211, 200), px(222, 180), px(238, 170)])
  s.lineTo(...px(247, 152)); s.lineTo(...px(260, 173)); s.splineThru([px(279, 196), px(292, 228), px(294, 268), px(290, 298), px(298, 322)]); s.closePath()
  const m = new T.Shape(); m.moveTo(...px(252, 163))
  m.splineThru([px(276, 160), px(294, 176)]); m.splineThru([px(310, 184), px(311, 206)]); m.splineThru([px(323, 220), px(318, 243)]); m.splineThru([px(326, 262), px(315, 281)]); m.splineThru([px(316, 304), px(298, 312)])
  m.splineThru([px(286, 296), px(288, 262), px(284, 228), px(270, 196), px(252, 163)])
  const ex = (sh, d, b) => at(new T.ExtrudeGeometry(sh, { depth:d, bevelEnabled:true, bevelThickness:b, bevelSize:b * .55, bevelSegments:6, curveSegments:14 }), 0, 0, -d / 2)
  return [smooth(ex(s, .13, .09)), smooth(ex(m, .1, .05))]
}
function cross() {
  const a = .045, b = .15, s = new T.Shape([[-a, 0], [a, 0], [a, .1], [b, .07], [b, .21], [a, .18], [a * 1.7, .29], [-a * 1.7, .29], [-a, .18], [-b, .21], [-b, .07], [-a, .1]].map(([x, y]) => V2(x, y)))
  return at(new T.ExtrudeGeometry(s, { depth:.06, bevelEnabled:true, bevelThickness:.025, bevelSize:.02, bevelSegments:3 }), 0, 0, -.03)
}
// 부품 목록: [모양, 색 이름]. face = 얼굴 높이, 앞면까지의 거리, 크기. neck = 목 굵기와 높이
const tooth = i => new T.ExtrudeGeometry((() => { const q = new T.Shape(), w = .33; q.absarc(0, 0, .275, -w, w); q.absarc(0, 0, .17, w, -w, true); return q })(), { depth:.13, bevelEnabled:false, curveSegments:8 }).rotateX(-Math.PI / 2).translate(0, .93, 0).rotateY(i * Math.PI * .4 + Math.PI / 2 + Math.PI * .2)
const PART = {
  p:() => ({ h:.95, neck:[.13, .42], face:[.735, .243, 1.05], parts:[[ring(.155, .43), 'trim'], [at(new T.SphereGeometry(.255, 28, 20), 0, .68, 0), 'body']] }),
  r:() => ({ h:1.08, neck:[.18, .5], face:[.78, .275, 1.1], parts:[[ring(.21, .51), 'trim'], [lathe([[0, .55], [.22, .55], [.265, .6], [.275, .74], [.275, .94], [0, .94]]), 'body'], ...[0, 1, 2, 3, 4].map(i => [tooth(i), 'body', .02])] }),
  b:() => ({ h:1.2, neck:[.13, .46], face:[.76, .243, 1.05], parts:[[ring(.165, .47), 'trim'], [lathe(curve([[0, .49], [.19, .52], [.262, .68], [.2, .89], [.07, 1.06], [0, 1.08]])), 'body'], [at(new T.SphereGeometry(.07, 16, 12), 0, 1.12, 0), 'trim'], [at(new T.BoxGeometry(.03, .17, .1), 0, 0, 0).rotateZ(-.55).translate(.1, .93, .11), 'ink']] }),
  n:() => { const [a, b] = horse(); return { h:1.12, horse:1, neck:[0, 0], parts:[[lathe([...foot, [0, .27]]), 'body'], [ring(.24, .27, .035), 'trim'], [a, 'body'], [b, 'mane']] } },
  q:() => ({ h:1.3, neck:[.14, .54], face:[.83, .262, 1.12], parts:[[ring(.18, .55), 'trim'], [lathe(curve([[0, .57], [.2, .6], [.265, .74], [.255, .9], [.235, .97], [0, .98]])), 'body'], [lathe([[0, .95], [.25, .95], [.265, 1], [.25, 1.05], [0, 1.05]]), 'trim'],
    ...[...Array(5)].flatMap((_, i) => { const r = i * Math.PI * .4, x = Math.sin(r) * .2, z = Math.cos(r) * .2; return [[at(new T.ConeGeometry(.09, .2, 12), x, 1.12, z), 'trim'], [at(new T.SphereGeometry(.05, 12, 8), x * 1.12, 1.23, z * 1.12), 'gem', .02]] })] }),
  k:() => ({ h:1.5, neck:[.15, .56], face:[.875, .272, 1.15], parts:[[ring(.195, .57), 'trim'], [lathe(curve([[0, .59], [.2, .62], [.275, .77], [.268, .94], [.25, 1.02], [0, 1.03]])), 'body'], [lathe([[0, 1], [.27, 1], [.285, 1.05], [.24, 1.1], [.09, 1.15], [0, 1.15]]), 'trim'], [cross().scale(1.25, 1.25, 1.25).rotateX(-.4).translate(0, 1.11, .04), 'trim']] }),
}
function merge(list) { // 부품을 한 덩어리로 합쳐 그리는 횟수를 줄인다
  const pos = [], nor = []
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return g
}
const made = {}
function shape(t) {
  return made[t] ??= (() => {
    const d = PART[t](), by = {}, [r, h] = d.neck, low = [hull(skin(r, h))]
    if (h) d.parts.unshift(trunk(r, h)); const top = d.parts.filter((p, i) => p[1] !== 'ink' && i > 0); d.parts.unshift([lathe(base), 'base'])
    for (const [g, c] of d.parts) (by[c] ??= []).push(g)
    return { ...d, by:Object.fromEntries(Object.entries(by).map(([c, l]) => [c, merge(l)])), out:merge([...low, ...top.map(p => hull(p[0], p[2]))]) }
  })()
}
const ball = new T.SphereGeometry(1, 16, 12), smile = new T.TorusGeometry(.045, .012, 6, 12, Math.PI)
function face(y, z, k, dark) { // 검은 말은 흰색으로 얼굴을 그린다
  const ink = dark ? '#ffffff' : INK
  const f = new T.Group(), dot = (c, x, yy, zz, sx, sy, sz) => { const m = new T.Mesh(ball, flat(c)); m.position.set(x, yy, zz); m.scale.set(sx, sy, sz); return m }
  const eyes = new T.Group(); f.add(eyes); f.eyes = eyes
  for (const s of [-1, 1]) { eyes.add(dot(ink, s * .085, .03, -.012, .036, .05, .022), dot(dark ? INK : '#ffffff', s * .085 - (dark ? 0 : .01), dark ? .026 : .047, .008, dark ? .016 : .012, dark ? .024 : .014, .008)); if (!dark) f.add(dot('#ff8f7a', s * .135, -.04, -.045, .03, .02, .02)) }
  const m = new T.Mesh(smile, flat(ink)); m.rotation.z = Math.PI; m.position.set(0, -.03, .002); f.add(m)
  f.position.set(0, y, z); f.scale.setScalar(k); return f
}
export function man(c, t) {
  const s = shape(t), C = TEAM[c], g = new T.Group(), body = new T.Group(); g.add(body); body.position.y = .035; g.body = body; g.h = s.h
  for (const k in s.by) { const m = new T.Mesh(s.by[k], k === 'ink' ? flat(c === 'b' ? '#ffffff' : INK) : toon(C[k], k !== 'mane' && !(s.horse && k === 'body'))); m.castShadow = true; m.receiveShadow = k !== 'trim'; body.add(m) }
  body.add(new T.Mesh(s.out, line))
  if (s.horse) {
    g.eyes = new T.Group(); body.add(g.eyes)
    for (const z of [-1, 1]) for (const [col, x, y, zz, r, ry] of [[c === 'b' ? '#ffffff' : INK, 236, 213, .155, .038, .048], [c === 'b' ? INK : '#ffffff', c === 'b' ? 236 : 233, c === 'b' ? 214 : 209, .185, c === 'b' ? .018 : .013, c === 'b' ? .026 : .015], [c === 'b' ? '#ffffff' : INK, 197, 244, .15, .016, .02]]) {
      const m = new T.Mesh(ball, flat(col)), p = px(x, y); m.position.set(p.x, p.y, z * zz); m.scale.set(r, ry, .02); g.eyes.add(m)
    }
    for (const z of [-1, 1]) { // 입과 턱: 끊기지 않는 한 줄
      const m = new T.Mesh(made['lip' + z] ??= new T.TubeGeometry(new T.CatmullRomCurve3([[191, 268, .09], [203, 274, .125], [216, 268, .152], [229, 259, .158], [237, 249, .158]].map(([x, y, d]) => { const q = px(x, y); return new T.Vector3(q.x, q.y, z * d) })), 16, .0125, 8), flat(c === 'b' ? '#ffffff' : INK)); body.add(m)
    }
    body.rotation.y = c === 'w' ? Math.PI - .5 : .5
  } else { const f = face(...s.face, c === 'b'); f.rotation.x = s.h < 1 || t === 'b' ? -.3 : -.12; g.eyes = f.eyes; body.add(f) }
  body.userData.yaw = body.rotation.y
  const hit = new T.Mesh(made['hit' + t] ??= new T.CylinderGeometry(.24, .36, s.h, 10).translate(0, s.h / 2, 0), made.none ??= new T.MeshBasicMaterial({ visible:false })); g.add(hit); g.hit = hit
  return g
}
export function lights(scene) {
  scene.add(new T.HemisphereLight('#ffffff', '#ffe3b0', 1.5))
  const d = new T.DirectionalLight('#ffffff', 2.1); d.position.set(-5, 9, 4); scene.add(d); return d
}
// 첫 화면과 버튼에 쓸 말 사진
export const pics = {}
export function portraits() {
  const S = 320, r = new T.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true }); r.setSize(S, S, false)
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 30); lights(sc)
  for (const c of 'wb') for (const t of 'prnbqk') {
    const m = man(c, t); m.rotation.y = c === 'w' ? .25 : -.25; if (t === 'n') m.rotation.y = 0; sc.add(m)
    const h = Math.max(m.h, 1), y = m.h / 2; cam.position.set(0, y + h * 1.1, h * 3.1); cam.lookAt(0, y, 0); r.render(sc, cam); pics[c + t] = r.domElement.toDataURL('image/png'); sc.remove(m)
  }
  r.dispose(); r.forceContextLoss()
}
// 장난감 무기: 그림을 카드로 세우고, 휘두르는 방향은 그대로 둔 채 넓은 면이 늘 카메라를 보게 돌린다
// own: 선물로 받은 무기의 번호. 없으면 말마다 정해진 무기를 든다
export function weapon(t, own) {
  const two = own > 5, f = two ? 1 : 0
  if (!toys[f]) { const x = toys[f] = new T.TextureLoader().load(new URL(two ? './art/toys2.webp' : './art/toys.webp', import.meta.url).href); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4 }
  const i = two ? own - 6 : own ?? 'pnbrqk'.indexOf(t), H = TOY[t], w = H * .6, geo = new T.PlaneGeometry(w, H).translate(0, H * .5 - H * .14, 0), uv = geo.attributes.uv
  for (let k = 0; k < 4; k++) uv.setX(k, (i + uv.getX(k)) / (two ? 12 : 6))
  const g = new T.Group(), c = new T.Mesh(geo, new T.MeshBasicMaterial({ map:toys[f], transparent:true, alphaTest:.35, side:T.DoubleSide })); c.castShadow = true; g.add(c)
  const q = new T.Quaternion(), y = new T.Vector3(), z = new T.Vector3(), x = new T.Vector3(), M = new T.Matrix4()
  g.face = cam => { g.updateWorldMatrix(true, false); g.getWorldQuaternion(q); y.set(0, 1, 0).applyQuaternion(q); g.getWorldPosition(x); z.copy(cam.position).sub(x); z.addScaledVector(y, -z.dot(y)).normalize(); x.crossVectors(y, z); c.quaternion.setFromRotationMatrix(M.makeBasis(x, y, z)).premultiply(q.invert()) }
  return g
}
const toys = [], TOY = { p:1.150, n:1.450, b:1.300, r:1.300, q:1.350, k:1.500 }
export { T }
