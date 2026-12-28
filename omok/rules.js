// 오목 규칙. 판은 길이 225짜리 배열이고 0은 빈 점, 1은 흑, 2는 백이다
export const N = 15
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]]
const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N
const at = (b, x, y) => on(x, y) ? b[y * N + x] : -1

// i를 지나는 한 방향에서 같은 색이 몇 개 이어졌는지, 양 끝 다음 점이 어디인지 센다
function run(b, i, [dx, dy]) {
  const c = b[i], x = i % N, y = Math.floor(i / N), cells = [i]; let p = 1, q = 1
  while (at(b, x + dx * p, y + dy * p) === c) cells.push((y + dy * p) * N + x + dx * p++)
  while (at(b, x - dx * q, y - dy * q) === c) cells.unshift((y - dy * q) * N + x - dx * q++)
  return { cells, open:(at(b, x + dx * p, y + dy * p) === 0) + (at(b, x - dx * q, y - dy * q) === 0) }
}

// 방금 둔 i로 다섯 개 이상 이어졌으면 그 돌들의 자리를 돌려준다
export function winLine(b, i) {
  const all = DIRS.map(d => run(b, i, d).cells).filter(l => l.length >= 5).flat()
  return all.length ? [...new Set(all)] : null
}

// i에 둔 돌이 한 방향에서 만드는 모양. 4: 한 수면 다섯이 된다. 3: 한 수면 양쪽이 열린 넷이 된다
function shape(b, i, d) {
  const x = i % N, y = Math.floor(i / N), c = b[i]; let three = false
  for (let k = -4; k <= 4; k++) {
    const u = x + d[0] * k, v = y + d[1] * k; if (at(b, u, v) !== 0) continue
    const e = v * N + u; b[e] = c; const r = run(b, i, d), joined = r.cells.includes(e); b[e] = 0
    if (!joined) continue
    if (r.cells.length >= 5) return 4
    if (r.cells.length === 4 && r.open === 2) three = true
  }
  return three ? 3 : 0
}

// 빈 점 i에 color를 두면 금지 수인지 본다. 33, 43, 또는 null. 다섯이 되는 수는 금지하지 않는다
export function banned(b, i, color, { ban33, ban43 }) {
  if (b[i] || !ban33 && !ban43) return null
  b[i] = color
  let r = null
  if (!winLine(b, i)) {
    const s = DIRS.map(d => shape(b, i, d)), t = s.filter(v => v === 3).length, f = s.filter(v => v === 4).length
    if (ban33 && t >= 2) r = '33'; else if (ban43 && t && f) r = '43'
  }
  b[i] = 0
  return r
}

export const applies = (rule, color) => (rule.ban33 || rule.ban43) && (rule.who === 'both' || color === 1)
export function bans(b, color, rule) {
  const m = new Map(); if (!applies(rule, color)) return m
  for (let i = 0; i < b.length; i++) { const r = banned(b, i, color, rule); if (r) m.set(i, r) }
  return m
}
