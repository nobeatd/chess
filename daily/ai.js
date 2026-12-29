// 컴퓨터 상대의 머리: 0x88 판, 알파베타 탐색, 잡기 연장. 화면이 멈추지 않게 워커에서 돈다
const B = new Int8Array(128); let side = 1, ep = -1, cas = 0, kg = [0, 0]
const PT = ' pnbrqk', VAL = [0, 100, 320, 330, 500, 900, 0]
const N = [31, 33, 14, 18, -31, -33, -14, -18], D = [15, 17, -15, -17], O = [1, -1, 16, -16], Q = [...D, ...O]
const alg = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1), num = a => 'abcdefgh'.indexOf(a[0]) + (a[1] - 1) * 16
export function load(fen) {
  B.fill(0); const [p, t, c, e] = fen.split(' '); let r = 7, f = 0
  for (const x of p) { if (x === '/') { r--; f = 0 } else if (+x) f += +x; else { const v = PT.indexOf(x.toLowerCase()), w = x < 'a', s = r * 16 + f++; B[s] = w ? v : -v; if (v === 6) kg[w ? 0 : 1] = s } }
  side = t === 'b' ? -1 : 1; cas = (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0); ep = e && e !== '-' ? num(e) : -1
}
function hit(s, by) { // by 쪽이 s를 공격하는가
  let t = s - 16 * by; if (!((t - 1) & 0x88) && B[t - 1] === by || !((t + 1) & 0x88) && B[t + 1] === by) return true
  for (const d of N) if (!((s + d) & 0x88) && B[s + d] === 2 * by) return true
  for (let i = 0; i < 8; i++) { const d = Q[i]; let u = s + d, n = 1; while (!(u & 0x88)) { const p = B[u] * by; if (p) { if (p === 5 || p === (i < 4 ? 3 : 4) || n === 1 && p === 6) return true; break } if (B[u]) break; u += d; n++ } }
  return false
}
const mv = (a, b, p = 0) => a | b << 7 | p << 14
function gen(caps) {
  const l = [], up = 16 * side
  for (let s = 0; s < 120; s++) {
    if (s & 0x88) { s += 7; continue } const p = B[s] * side; if (p <= 0) continue
    if (p === 1) {
      const last = side > 0 ? 7 : 0, put = t => { if (t >> 4 === last) for (const q of [5, 2, 4, 3]) l.push(mv(s, t, q)); else l.push(mv(s, t)) }
      for (const d of [up - 1, up + 1]) { const t = s + d; if (!(t & 0x88) && (B[t] * side < 0 || t === ep)) put(t) }
      const t = s + up; if (!B[t] && (!caps || t >> 4 === last)) { put(t); if (!caps && s >> 4 === (side > 0 ? 1 : 6) && !B[t + up]) l.push(mv(s, t + up)) }
    } else {
      const ds = p === 2 ? N : p === 3 ? D : p === 4 ? O : Q
      for (const d of ds) { let t = s + d; while (!(t & 0x88)) { const q = B[t] * side; if (q > 0) break; if (q < 0 || !caps) l.push(mv(s, t)); if (q || p === 2 || p === 6) break; t += d } }
      if (p === 6 && !caps) { const w = side > 0, r = w ? 0 : 112, k = w ? 1 : 4
        if (s === r + 4 && cas & (k * 3) && !hit(s, -side)) { if (cas & k && !B[r + 5] && !B[r + 6] && !hit(r + 5, -side)) l.push(mv(s, r + 6)); if (cas & k * 2 && !B[r + 3] && !B[r + 2] && !B[r + 1] && !hit(r + 3, -side)) l.push(mv(s, r + 2)) } }
    }
  }
  return l
}
const CR = {}; for (const [s, m] of [[0, 2], [7, 1], [4, 3], [112, 8], [119, 4], [116, 12]]) CR[s] = m
function make(m) { // 불법이면 null
  const a = m & 127, b = m >> 7 & 127, q = m >> 14, p = B[a], u = [m, B[b], ep, cas, kg[0], kg[1], p, -1], abs = p * side
  B[b] = q ? q * side : p; B[a] = 0
  if (abs === 1 && b === ep) { u[7] = b - 16 * side; B[u[7]] = 0 }
  ep = abs === 1 && Math.abs(b - a) === 32 ? (a + b) / 2 : -1
  if (abs === 6) { kg[side > 0 ? 0 : 1] = b; if (b - a === 2) { B[b - 1] = B[b + 1]; B[b + 1] = 0 } else if (a - b === 2) { B[b + 1] = B[b - 2]; B[b - 2] = 0 } }
  cas &= ~((CR[a] ?? 0) | (CR[b] ?? 0)); side = -side
  if (hit(kg[side > 0 ? 1 : 0], side)) { undo(u); return null }
  return u
}
function undo(u) {
  side = -side; const m = u[0], a = m & 127, b = m >> 7 & 127
  B[a] = u[6]; B[b] = u[1]; ep = u[2]; cas = u[3]; kg[0] = u[4]; kg[1] = u[5]; if (u[7] >= 0) B[u[7]] = -side
  if (u[6] * side === 6) { if (b - a === 2) { B[b + 1] = B[b - 1]; B[b - 1] = 0 } else if (a - b === 2) { B[b - 2] = B[b + 1]; B[b + 1] = 0 } }
}
export function perft(d) { if (!d) return 1; let n = 0; for (const m of gen()) { const u = make(m); if (u) { n += perft(d - 1); undo(u) } } return n }
const mid = Array.from({ length:128 }, (_, s) => { const f = s & 7, r = s >> 4; return 3 - Math.max(Math.abs(f - 3.5), Math.abs(r - 3.5)) })
function score() { // 둘 차례인 쪽에서 본 점수
  let v = 0, men = 0; const pw = [0, 0, 0, 0, 0, 0, 0, 0], pb = [0, 0, 0, 0, 0, 0, 0, 0]; let bw = 0, bb = 0
  for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue } const p = B[s]; if (!p) continue; const c = p > 0 ? 1 : -1, t = p * c, r = c > 0 ? s >> 4 : 7 - (s >> 4), f = s & 7
    if (t !== 1 && t !== 6) men += VAL[t]
    let x = VAL[t]; if (t === 1) { x += [0, 0, 4, 12, 28, 55, 95, 0][r] + (f > 1 && f < 6 ? r * 3 : 0); (c > 0 ? pw : pb)[f]++ } else if (t === 2) x += mid[s] * 14 - (r === 0 ? 14 : 0); else if (t === 3) { x += mid[s] * 7 - (r === 0 ? 12 : 0); c > 0 ? bw++ : bb++ } else if (t === 4) x += r === 6 ? 22 : 0; else if (t === 5) x += mid[s] * 3
    v += c * x }
  const end = men < 2800
  for (const c of [1, -1]) { const s = kg[c > 0 ? 0 : 1], r = c > 0 ? s >> 4 : 7 - (s >> 4), f = s & 7, own = c > 0 ? pw : pb; let x = end ? mid[s] * 12 : (r ? -30 * r : 0) + (f === 6 || f === 2 || f === 1 || f === 7 ? 32 : 0)
    if (!end && r === 0) for (const g of [f - 1, f, f + 1]) if (g >= 0 && g < 8 && Math.abs(B[s + 16 * c + g - f]) === 1) x += 9
    for (let i = 0; i < 8; i++) { if (own[i] > 1) x -= 14 * (own[i] - 1); if (own[i] && !own[i - 1] && !own[i + 1]) x -= 12 } if ((c > 0 ? bw : bb) > 1) x += 28
    v += c * x }
  if (end && Math.abs(v) > 300) { const w = v > 0, a = kg[w ? 0 : 1], b = kg[w ? 1 : 0]; const d = Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 4) - (b >> 4))); v += (w ? 1 : -1) * ((3 - mid[b]) * 14 - d * 7) } // 킹을 구석으로 몬다
  return v * side + 8
}
let nodes = 0, stop = 0, best1 = new Map()
const key = () => { let s = side + '|' + ep + '|' + cas + '|'; for (let i = 0; i < 120; i++) { if (i & 0x88) { i += 7; continue } s += String.fromCharCode(B[i] + 70) } return s }
const sortv = (m, h, k) => m === h ? 1e6 : (B[m >> 7 & 127] ? 1e4 + VAL[Math.abs(B[m >> 7 & 127])] * 8 - VAL[Math.abs(B[m & 127])] : 0) + (m >> 14) * 1500 + (k && k.includes(m) ? 5e3 : 0)
const order = (l, h, k) => l.map(m => [sortv(m, h, k), m]).sort((a, b) => b[0] - a[0])
function quiet(a, b, d) {
  if ((++nodes & 1023) === 0 && performance.now() > stop) throw 'time'
  const s = score(); if (s >= b) return s; if (s > a) a = s; if (!d) return a
  for (const [, m] of order(gen(true))) { if (s + VAL[Math.abs(B[m >> 7 & 127])] + (m >> 14 ? 900 : 0) + 150 < a) continue; const u = make(m); if (!u) continue; const v = -quiet(-b, -a, d - 1); undo(u); if (v >= b) return v; if (v > a) a = v }
  return a
}
const kill = []
function search(d, a, b, ply) {
  if ((++nodes & 1023) === 0 && performance.now() > stop) throw 'time'
  const chk = hit(kg[side > 0 ? 0 : 1], -side); if (chk && ply < 12) d++
  if (d <= 0) return quiet(a, b, 6)
  const k = d > 1 ? key() : null, h = k && best1.get(k); if (h && h[1] >= d && ply) { if (h[3] === 0 || h[3] > 0 && h[2] >= b || h[3] < 0 && h[2] <= a) return h[2] }
  let n = 0, top = -1e6, bm = 0; const a0 = a
  for (const [, m] of order(gen(), h?.[0], kill[ply])) { const cap = B[m >> 7 & 127], u = make(m); if (!u) continue; n++
    let v; if (n > 4 && d > 2 && !cap && !chk) { v = -search(d - 2, -a - 1, -a, ply + 1); if (v > a) v = -search(d - 1, -b, -a, ply + 1) } else v = -search(d - 1, -b, -a, ply + 1); undo(u)
    if (v > top) { top = v; bm = m } if (v > a) a = v; if (a >= b) { if (!cap) kill[ply] = [m, kill[ply]?.[0]]; break } }
  if (!n) return chk ? -30000 + ply : 0
  if (k) { if (best1.size > 2e5) best1.clear(); best1.set(k, [bm, d, top, top >= b ? 1 : top <= a0 ? -1 : 0]) }
  return top
}
// 수준마다 얼마나 깊이 보고, 얼마나 흔들리고, 얼마나 자주 엉뚱하게 두는지
// 번호는 저장된 기록에 쓰이므로 바꾸지 말 것. 약한 순서는 app.js의 LADDER에 있고, 이웃끼리 겨뤄 약한 쪽이 다섯 판에 한 판쯤 이기게 맞췄다 (tools/ladder2.mjs)
export const LEVEL = {
  6:{ d:1, noise:90, slip:.8 }, 7:{ d:1, noise:90, slip:.42 }, 2:{ d:1, noise:90, slip:.22 }, 8:{ d:1, noise:70, slip:.1 }, 9:{ d:2, noise:45, slip:.12 }, 3:{ d:2, noise:45, slip:.06 },
  10:{ d:2, noise:20, slip:.015 }, 11:{ d:3, noise:25, slip:.02 }, 4:{ d:3, noise:12, slip:0 }, 12:{ d:4, noise:15, slip:.005 }, 5:{ d:20, noise:0, slip:0, ms:1300 },
}
export function think(fen, level, past = [], rnd = Math.random) {
  const o = LEVEL[level], seen = new Set(past.map(f => { load(f); return key() })); load(fen); best1.clear(); kill.length = 0; nodes = 0; stop = performance.now() + (o.ms ?? 4000)
  const keep = [B.slice(), side, ep, cas, [...kg]], back = () => { B.set(keep[0]); side = keep[1]; ep = keep[2]; cas = keep[3]; kg = [...keep[4]] }
  let root = order(gen()).map(([, m]) => { const u = make(m); if (!u) return null; const again = seen.has(key()); undo(u); return { m, v:0, again } }).filter(Boolean)
  if (rnd() < o.slip) { const r = root[Math.floor(rnd() * root.length)]; return name(r.m) }
  if (root.length > 1) try {
    for (let d = 1; d <= o.d; d++) {
      let a = -1e6; const got = []
      for (const r of root) { const u = make(r.m); let v = r.again ? 0 : -search(d - 1, -1e6, o.noise ? 1e6 : -a + 1, 1); undo(u); got.push({ ...r, v }); if (v > a) a = v }
      root = got.sort((x, y) => y.v - x.v); if (a > 29000) break
    }
  } catch (e) { if (e !== 'time') throw e; back() }
  if (o.noise) root = root.map(r => ({ ...r, v:r.v + (Math.abs(r.v) > 29000 ? 0 : (rnd() - .5) * 2 * o.noise) })).sort((x, y) => y.v - x.v)
  return name(root[0].m)
}
const name = m => ({ from:alg(m & 127), to:alg(m >> 7 & 127), promotion:PT[m >> 14]?.trim() || undefined })
export { B, side, kg, gen, make, undo, hit, name, num, alg }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { self.onmessage = e => { const { id, fen, level, past } = e.data; self.postMessage({ id, m:think(fen, level, past) }) }; self.postMessage({ ready:1 }) }
