// 매일의 모험: 오늘 할 일, 이어진 날, 선물, 이달의 몬스터를 셈한다. 화면은 모르고 기록(s)만 다룬다
import { today } from './store.js'
export const MONTH_NEED = 15, MONTH_FROM = '2027-01', RESTS = 2, REFILL = 5
export const quest = { // 그날 기록 d로 끝냈는지 본다. n: 지금까지 한 수, of: 필요한 수
  r:d => [d.r ?? 0, 1], n:d => (d.l ?? 0) ? [1, 1] : (d.p ?? 0) ? [Math.min(3, d.p), 3] : [0, 1], n2:d => [Math.min(2, d.l ?? 0), 2], g:d => [d.g ?? 0, 1],
}
export const met = (k, d) => { const [n, of] = quest[k](d ?? {}); return n >= of }
const count = d => ['r','n','g'].filter(k => met(k, d)).length + (met('n2', d) ? 1 : 0)
export const lit = d => !!d && count(d) > 0 // 하나라도 끝낸 날에 별이 켜진다
export const next = (day, n = 1) => { const [y, m, d] = day.split('-').map(Number); return today(new Date(y, m - 1, d + n)) }
// 이어진 날. 쉼표는 두 개로 시작하고 별 다섯 개마다 하나씩 다시 찬다. 쉼표가 없어 끊겨도 바로 다음 날 두 가지를 하면 이어진다
export function chain(days, now = today()) {
  const keys = Object.keys(days).filter(k => lit(days[k]) && k <= now).sort(), rest = new Set()
  let run = 0, best = 0, left = RESTS, since = 0, wait = [], lost = 0
  if (keys.length) for (let day = keys[0]; day <= now; day = next(day)) {
    if (lit(days[day])) {
      if (lost) { if (count(days[day]) >= 2) { run = lost + 1; left = 0 } else { run = 1; left = RESTS } since = 0; lost = 0 } else run++
      wait.forEach(d => rest.add(d)); wait = []
      best = Math.max(best, run); if (++since >= REFILL) { since = 0; left = Math.min(RESTS, left + 1) }
    } else if (day < now) {
      if (lost) lost = 0 // 되살릴 수 있는 날도 지나갔다
      else if (run && left) { left--; wait.push(day) } else if (run) { lost = run; run = 0; wait = [] }
      if (!run && !lost) left = RESTS, since = 0
    }
  }
  wait.forEach(d => rest.add(d))
  return { run, best, left, rest, lost, total:keys.length, on:lit(days[now]) }
}
export const monthCount = (days, ym) => Object.keys(days).filter(k => k.startsWith(ym) && lit(days[k])).length
export const months = days => [...new Set(Object.keys(days).map(k => k.slice(0, 7)))].filter(m => m >= MONTH_FROM && monthCount(days, m) >= MONTH_NEED).sort()
// 오늘의 계획. 하루가 시작될 때 한 번 정하고 그날은 바꾸지 않는다
export function plan(s, { pawn, review }) {
  const t = today(); if (s.plan?.day === t) return s.plan
  return { day:t, q:[...(review.length ? ['r'] : []), 'n', pawn ? 'g' : 'n2'], r:review, done:[], seen:0 }
}
export const owed = s => Object.keys(s.gw).filter(d => !s.gd[d]).sort() // 아직 열지 않은 선물의 날짜. 두 기기에서 써도 하루에 하나다
// 다시 풀 문제 고르기: 전에 틀린 것, 오늘 틀린 것, 이긴 지 이레가 넘은 것, 그다음은 배운 것 중에서
export function pick(s, known, n = 2, rnd = Math.random, mate = () => false) { // 아직 못 이긴 문제에서는 체크메이트 문제를 먼저 낸다
  const start = new Date(); start.setHours(0, 0, 0, 0); const old = start.getTime(), week = Date.now() - 7 * 864e5
  const m = Object.entries(s.miss).filter(([k]) => known(k)), by = f => m.filter(([, v]) => f(v)).sort((a, b) => a[1].at - b[1].at).map(([k]) => k)
  const open = v => v.at > (v.ok ?? 0)
  const todo = [...by(v => open(v) && v.at < old), ...by(v => open(v) && v.at >= old)]
  const list = [...todo.filter(mate), ...todo.filter(k => !mate(k)), ...by(v => !open(v) && v.ok < week)]
  const more = known().map(k => [rnd(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1])
  return [...new Set([...list, ...more])].slice(0, n)
}
export const wins = s => Object.values(s.miss).filter(v => v.ok).length // 틀렸다가 다시 이긴 문제
