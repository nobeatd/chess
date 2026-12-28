// 규칙 판정(chess.js) 위에 얹은 도우미: 손익 계산과 쉬운 컴퓨터 상대
import { Chess } from './vendor/chess.js'
export const VAL = { p:1, n:3, b:3, r:5, q:9, k:100 }
export const load = f => new Chess(f, { skipValidation:true })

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
export { Chess }
