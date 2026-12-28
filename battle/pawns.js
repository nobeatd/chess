// 폰 싸움: 폰만 여덟 개씩 놓고 겨룬다. 먼저 끝줄에 닿거나 상대 폰을 모두 잡으면 이기고, 움직일 폰이 없으면 비긴다
export const START = '8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1'
// 아직 배우지 않은 앙파상은 빼고, 변신은 퀸으로만 한다
export const moves = g => g.moves({ verbose:true }).filter(m => !m.flags.includes('e') && (!m.promotion || m.promotion === 'q'))
const men = (g, c) => g.findPiece({ color:c, type:'p' }).length
// 끝났으면 { win:'w'|'b'|'d', how:'end'|'all'|'stuck' }
export function result(g) {
  for (const c of ['w','b']) if (g.findPiece({ color:c, type:'q' }).length) return { win:c, how:'end' }
  for (const c of ['w','b']) if (!men(g, c)) return { win:c === 'w' ? 'b' : 'w', how:'all' }
  return moves(g).length ? null : { win:'d', how:'stuck' }
}
// 상대의 머리. 판은 64칸 배열이고 1은 크림색, -1은 검은색 폰이다
const read = g => g.board().flat().map(x => x ? x.color === 'w' ? 1 : -1 : 0) // 0번이 a8
const gen = (b, s) => {
  const l = [], up = -8 * s, home = s > 0 ? 6 : 1
  for (let i = 0; i < 64; i++) if (b[i] === s) {
    const f = i & 7, t = i + up
    if (f && b[t - 1] === -s) l.push([i, t - 1]); if (f < 7 && b[t + 1] === -s) l.push([i, t + 1])
    if (!b[t]) { l.push([i, t]); if (i >> 3 === home && !b[t + up]) l.push([i, t + up]) }
  }
  return l
}
const far = (i, s) => s > 0 ? 7 - (i >> 3) : i >> 3 // 끝줄은 7
function score(b, s) {
  let v = 0
  for (let i = 0; i < 64; i++) if (b[i]) {
    const c = b[i], r = far(i, c), f = i & 7; let free = true // 앞을 막거나 잡을 상대 폰이 없으면 끝까지 갈 수 있다
    for (let j = i - 8 * c; j >= 0 && j < 64 && free; j -= 8 * c) for (const d of [-1, 0, 1]) if (f + d >= 0 && f + d < 8 && b[j + d] === -c) free = false
    v += c * (100 + r * r * 2 + (free ? 40 + r * r * 14 : 0))
  }
  return v * s
}
function search(b, s, d, lo, hi) {
  const l = gen(b, s); if (!l.length) return b.includes(s) ? 0 : -9000 - d
  if (d <= 0) return score(b, s)
  for (const [i, t] of l) {
    if (far(t, s) === 7) return 9000 + d
    const was = b[t]; b[t] = s; b[i] = 0; const v = -search(b, -s, d - 1, -hi, -lo); b[i] = s; b[t] = was
    if (v > lo) lo = v; if (lo >= hi) break
  }
  return lo
}
// 깊이, 흔들림, 엉뚱하게 두는 비율
export const FOES = [null, { d:1, noise:60, slip:.6 }, { d:1, noise:60, slip:.32 }, { d:2, noise:60, slip:.16 }, { d:3, noise:45, slip:.07 }, { d:4, noise:30, slip:.02 }]
export function think(g, level, rnd = Math.random) {
  const o = FOES[level], b = read(g), s = g.turn() === 'w' ? 1 : -1, l = gen(b, s), sq = i => 'abcdefgh'[i & 7] + (8 - (i >> 3))
  let best
  if (rnd() < o.slip) best = l[Math.floor(rnd() * l.length)]
  else { let top = -1e9; for (const [i, t] of l) {
    let v; if (far(t, s) === 7) v = 1e5; else { const was = b[t]; b[t] = s; b[i] = 0; v = -search(b, -s, o.d - 1, -1e6, 1e6); b[i] = s; b[t] = was }
    v += (rnd() - .5) * 2 * o.noise; if (v > top) { top = v; best = [i, t] }
  } }
  return { from:sq(best[0]), to:sq(best[1]), promotion:far(best[1], s) === 7 ? 'q' : undefined }
}
