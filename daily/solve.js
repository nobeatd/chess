// 묘수풀이 판정: 상대가 어떻게 받아도 정해진 수 안에 목표를 이루는지 끝까지 따져 본다
import { B, side, kg, load, gen, make, undo, hit, name, num } from './ai.js'
export const V = [0, 1, 3, 3, 5, 9, 0], TYPE = ' pnbrqk'
export const inCheck = () => hit(kg[side > 0 ? 0 : 1], -side)
const legal = () => gen().filter(m => { const u = make(m); if (u) undo(u); return !!u })
const val = m => V[Math.abs(B[m >> 7 & 127])] + (m >> 14 ? V[m >> 14] - 1 : 0)
function swap(d, a, b) { // 둘 차례인 쪽이 서로 잡기로 얻는 점수
  let best = 0; if (best >= b || !d) return best; if (best > a) a = best
  for (const m of gen(true).map(m => [val(m), m]).sort((x, y) => y[0] - x[0])) { if (m[0] <= a) break; const u = make(m[1]); if (!u) continue; const v = m[0] - swap(d - 1, m[0] - b, m[0] - a); undo(u); if (v > best) best = v; if (v > a) a = v; if (a >= b) break }
  return best
}
const matedNow = () => { if (!inCheck()) return false; for (const m of gen()) { const u = make(m); if (u) { undo(u); return false } } return true }
function mateThreat() { for (const m of gen()) { const u = make(m); if (!u) continue; const r = matedNow(); undo(u); if (r) return true } return false }
export let work = 0; export const reset = () => { work = 0 }
// goal: 0이면 체크메이트, 아니면 잡을 말. need: 끝났을 때 남아야 하는 이득
export function good(m, n, goal, need, g = 0, checks = false) { // 크림색이 m을 두면 목표가 이루어지는가
  const c = Math.abs(B[m >> 7 & 127]), v = val(m); if (n === 1 && goal && c !== goal) { if (!(m >> 14) && V[c] + g < 0) return false }
  const u = make(m); if (!u) return false; work++
  let r = false; const chk = inCheck()
  if (n === 1 && !chk && (!goal || c !== goal)) { undo(u); return false }
  if (goal && c === goal && g + v - swap(6, -99, 99) >= need && !mateThreat()) r = true
  else if (n > 1 && !(checks && !chk) || chk) {
    let any = false; r = true
    for (const x of gen()) { const bv = val(x), w = make(x); if (!w) continue; any = true; const ok = n > 1 && !(checks && !chk) && win(n - 1, goal, need, g + v - bv, checks); undo(w); if (!ok) { r = false; break } }
    if (!any) r = chk
  }
  undo(u); return r
}
export function win(n, goal, need, g = 0, checks = false) { for (const m of gen()) if (good(m, n, goal, need, g, checks)) return true; return false }
export const keys = (n, goal, need, g = 0, checks = false, cap = 99) => { const l = []; for (const m of gen()) if (good(m, n, goal, need, g, checks)) { l.push(m); if (l.length >= cap) break } return l }
// 상대는 크림색이 가장 찾기 어려운 수로 받는다
export function reply(n, goal, need, g) {
  let best = null
  for (const x of legal()) { const v = val(x), w = make(x), k = keys(n, goal, need, g - v).length; undo(w); const s = k * 10 - v * 4; if (!best || s < best.s) best = { m:x, s, v } }
  return best
}
// 앱에서 쓰는 이름 있는 형태. p = { fen, n, goal, need }
const G = p => p.goal ? TYPE.indexOf(p.goal) : 0
export const pick = (from, to, pr) => num(from) | num(to) << 7 | (pr ? TYPE.indexOf(pr) : 0) << 14
export function tryMove(fen, p, n, g, mv) { load(fen); const m = pick(mv.from, mv.to, mv.promotion); return { ok:good(m, n, G(p), p.need, g), got:val(m) } }
export function reached(fen, p, g, mv) { // 이 수로 바로 목표가 이루어졌는가
  load(fen); return good(pick(mv.from, mv.to, mv.promotion), 1, G(p), p.need, g)
}
export function answer(fen, p, n, g) { load(fen); for (let k = 1; k <= n; k++) { const l = keys(k, G(p), p.need, g, false, 1); if (l.length) return name(l[0]) } }
export function defend(fen, p, n, g) { load(fen); const r = reply(n, G(p), p.need, g); return r && { ...name(r.m), got:r.v } }
