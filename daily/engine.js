// 규칙 판정(chess.js) 위에 얹은 도우미: 손익 계산, 문제 판정, 쉬운 컴퓨터 상대, 무작위 문제
import { Chess } from './vendor/chess.js'
import { cellsQ } from './lines.js'
export const VAL = { p:1, n:3, b:3, r:5, q:9, k:100 }
export const load = f => new Chess(f.includes(' ') ? f : f + ' w - - 0 1', { skipValidation:true })
export const uci = m => m.from + m.to
const same = f => f.split(' ').slice(0, 4).join(' ')

// 한 칸에서 서로 잡기를 이어 갈 때, 지금 둘 차례인 쪽이 얻는 점수
export function gainOn(g, sq) {
  const caps = g.moves({ verbose:true }).filter(m => m.to === sq && m.captured)
  if (!caps.length) return 0
  caps.sort((a, b) => VAL[a.piece] - VAL[b.piece])
  const m = caps[0]
  g.move(m); const v = VAL[m.captured] - gainOn(g, sq); g.undo()
  return Math.max(0, v)
}
export function gainOf(g, m) {
  g.move(m); const v = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0) - gainOn(g, m.to); g.undo()
  return v
}
// 둘 차례인 쪽이 잡아서 얻을 수 있는 가장 큰 이득과 그 수
export function bestCapture(g) {
  let best = null
  for (const m of g.moves({ verbose:true })) if (m.captured) {
    const v = gainOf(g, m); if (v > 0 && (!best || v > best.v)) best = { m, v }
  }
  return best
}
export function judge(ex, m, g) { // g: 수를 둔 뒤의 판
  if (ex.test === 'mate') return g.isCheckmate()
  if (ex.test === 'promo') return !!m.promotion
  if (ex.test === 'calm') return !bestCapture(g) && !g.moves().some(s => s.includes('#')) // 상대가 공짜로 잡거나 체크메이트할 수 없다
  if (ex.test === 'safe') return m.from === ex.piece && !bestCapture(g)
  return ex.ok.includes(uci(m))
}
export function answerOf(ex) {
  const g = load(ex.fen)
  return g.moves({ verbose:true }).find(m => { const h = load(ex.fen); h.move(m); return judge(ex, m, h) })
}
// 레슨의 solve 문제를 solve.js가 쓰는 모양으로 바꾼다
export const prob = x => ({ fen:load(x.fen).fen(), n:x.n, goal:x.goal ?? '', need:x.need ?? { p:1, n:2, b:2, r:3, q:3 }[x.goal] ?? 0, key:x.key && { from:x.key.slice(0, 2), to:x.key.slice(2, 4), promotion:x.key[4] } })
export const cellsOf = ex => [...new Set(load(ex.fen).moves({ square:ex.from, verbose:true }).map(m => m.to))]

// 쉬운 상대: 공짜 말은 가끔 놓치고, 자기 말도 가끔 흘린다
export function easyMove(g, rnd = Math.random) {
  let best = null
  for (const m of g.moves({ verbose:true })) {
    const blind = rnd() < .45
    let s = rnd() * 2.5
    g.move(m)
    if (g.isCheckmate()) s += rnd() < .5 ? 50 : 0
    else if (g.isDraw()) s -= 3
    else { if (!blind) s -= bestCapture(g)?.v ?? 0; if (g.isCheck()) s += .3 }
    g.undo()
    if (m.captured) s += VAL[m.captured] * .8
    if (m.promotion) s += m.promotion === 'q' ? 8 : -5
    if (m.piece === 'k' && !m.isKingsideCastle() && !m.isQueensideCastle()) s -= 1
    if ('cdef'.includes(m.to[0]) && '45'.includes(m.to[1])) s += .4
    if (!best || s > best.s) best = { m, s }
  }
  return best?.m
}

const F = 'abcdefgh', pickOne = a => a[Math.floor(Math.random() * a.length)]
export function randomCells(n = 20) {
  const kinds = ['R','B','Q','N','K','P'], out = [], seen = new Set()
  while (out.length < n) {
    const kind = kinds[out.length % 6], b = {}
    const free = (lo = 1, hi = 8) => { for (;;) { const s = pickOne([...F]) + (lo + Math.floor(Math.random() * (hi - lo + 1))); if (!b[s]) return s } }
    const from = kind === 'P' ? free(2, 6) : free(); b[from] = kind
    if (kind === 'P') { // 폰 앞쪽에 말을 놓아야 문제가 된다
      const f = F.indexOf(from[0]), r = +from[1] + 1
      for (const d of [-1, 0, 1]) if (F[f + d] && Math.random() < .5) b[F[f + d] + r] = pickOne(['n','b','r','p','N'])
      if (r === 3 && Math.random() < .4 && !b[from[0] + 4]) b[from[0] + 4] = 'n'
    } else if (kind === 'K') { b[free()] = pickOne(['r','b','r']); b[free(2, 7)] = 'P' }
    else for (let i = 0, k = kind === 'Q' ? 6 : 4; i < k; i++) b[free(2, 7)] = pickOne(['p','n','P','N','p'])
    let fen = ''
    for (let r = 8; r; r--) { let e = 0; for (const f of F) { const p = b[f + r]; if (p) { fen += (e || '') + p; e = 0 } else e++ } fen += (e || '') + (r > 1 ? '/' : '') }
    const ex = { t:'cells', fen, from }, c = cellsOf(ex).length
    if (seen.has(fen) || c < 1 || c > 11 || (kind !== 'P' && c < 2) || (kind === 'K' && load(fen).isAttacked(from, 'b'))) continue
    seen.add(fen); ex.q = cellsQ(kind)
    out.push(ex)
  }
  return out
}
export { Chess, same }
