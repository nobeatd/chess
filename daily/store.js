// 진도 저장: 이 기기(localStorage)에 바로 쓰고, 로그인한 계정의 서버 칸에도 쓴다.
// 두 곳의 기록은 합쳐도 줄지 않게 만들어서, 기기마다 달라도 더 나아간 쪽이 남는다.
import { signedIn, doc as cloudDoc } from './cloud.js'
export const blank = () => ({ lessons:{}, tests:{}, games:0, won:0, first:false, game:null, at:0, vs:{}, vsGame:null, pz:{}, skip:{}, miss:{}, log:[], days:{}, pw:{}, plan:null, gifts:{}, mon:{}, use:{}, gw:{}, gd:{} }) // gw: 모두 해낸 날, gd: 그날 선물을 연 때
const LOG = 40 // 끝난 대국은 최근 것만 남긴다
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
// 틀린 문제. n: 틀린 횟수, at: 마지막으로 틀린 때, ok: 그 뒤 도움 없이 한 번에 맞힌 때. id는 '레슨-문제 번호', 묘수풀이는 'p단계-번호', 한 번에 체크메이트는 'm번호'
export const missed = (s, id) => { const m = s.miss[id] ??= { n:0, at:0, ok:0 }; m.n++; m.at = Date.now() }
export const solved = (s, id) => { if (s.miss[id]) s.miss[id].ok = Date.now() }
// 끝난 대국. k: first 첫 대국, vs 컴퓨터, duel 둘이서, pw 폰 싸움. r: 이긴 색(w, b)이나 d(비김). m: 기보
export const logGame = (s, o) => { s.log = [...s.log, { at:Date.now(), ...o }].slice(-LOG) }
export const mark = (s, k) => { const d = s.days[today()] ??= {}; d[k] = (d[k] ?? 0) + 1 } // 한 날짜와 그날 마친 것(l 레슨, p 묘수풀이, g 대국, r 다시 풀기)의 수
const joinLog = (a = [], b = []) => [...new Map([...a, ...b].map(g => [g.at + g.k, g])).values()].sort((x, y) => x.at - y.at).slice(-LOG)
const maxAll = (a, b) => { const o = { ...a }; for (const k in b ?? {}) { o[k] = { ...o[k] }; for (const j in b[k]) o[k][j] = Math.max(o[k][j] ?? 0, b[k][j]) } return o }
export function merge(a, b) {
  const o = { ...blank(), ...b, ...a }; if (!b) return o // b에만 있는 새 항목도 잃지 않는다
  o.lessons = { ...a.lessons }
  for (const k in b.lessons ?? {}) { const x = o.lessons[k], y = b.lessons[k]; if (!x || y.score > x.score) o.lessons[k] = { ...y } }
  o.tests = { ...a.tests }; for (const k in b.tests ?? {}) o.tests[k] = Math.max(o.tests[k] ?? 0, b.tests[k])
  o.games = Math.max(a.games ?? 0, b.games ?? 0); o.won = Math.max(a.won ?? 0, b.won ?? 0); o.first = !!(a.first || b.first)
  o.skip = { ...a.skip, ...b.skip }
  o.pz = { ...a.pz }; for (const k in b.pz ?? {}) o.pz[k] = Math.max(o.pz[k] ?? 0, b.pz[k]) // 1: 풀었음, 2: 도움 없이 한 번에
  for (const k of ['vs','pw','miss','days']) o[k] = maxAll(a[k], b[k])
  o.log = joinLog(a.log, b.log)
  o.gifts = { ...b.gifts, ...a.gifts }; o.mon = { ...b.mon, ...a.mon }; o.gw = { ...b.gw, ...a.gw }; o.gd = { ...b.gd, ...a.gd }; o.use = (b.use?.at ?? 0) > (a.use?.at ?? 0) ? b.use : a.use ?? {}
  { const p = a.plan, q = b.plan; o.plan = !p || !q ? p ?? q ?? null : p.day === q.day ? { ...p, done:[...new Set([...p.done, ...q.done])], seen:Math.max(p.seen, q.seen) } : p.day > q.day ? p : q }
  if ((b.vsGame?.at ?? 0) > (a.vsGame?.at ?? 0)) o.vsGame = b.vsGame
  if ((b.at ?? 0) > (a.at ?? 0)) { o.game = b.game ?? null; o.at = b.at }
  return o
}
// 두 사람의 이름과 말. 나중에 바꾼 쪽이 남는다
export const people0 = () => ({ a:{ name:'어른', p:'k', at:0 }, b:{ name:'어린이', p:'n', at:0 } })
export const mergePeople = (a, b) => { const o = { ...people0(), ...a }; for (const k of ['a','b']) if ((b?.[k]?.at ?? 0) > (o[k].at ?? 0)) o[k] = { ...b[k] }; return o }
// 둘이서 대결한 기록과 두던 판
export const duel0 = () => ({ a:0, b:0, d:0, game:null, log:[] })
export const mergeDuel = (x, y) => { const o = { ...duel0(), ...y, ...x }; if (!y) return o; o.log = joinLog(x.log, y.log); for (const k of ['a','b','d']) o[k] = Math.max(o[k], y[k] ?? 0); if ((y.game?.at ?? 0) > (o.game?.at ?? 0)) o.game = y.game; return o }
export const read = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
export const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
export class Store {
  constructor(key, name, join, empty, onChange) { Object.assign(this, { key, name, join, empty, onChange, where:'device' }); this.linked = new Promise(r => { this.tell = r }) // 서버의 기록을 받으면 true, 못 받으면 false
    this.s = join(empty(), read(key)); this.link() }
  async link() {
    try {
      const doc = cloudDoc(await signedIn, this.name)
      doc.onSnapshot(snap => {
        if (!snap.exists && snap.metadata?.fromCache) return
        const got = snap.exists ? JSON.parse(JSON.stringify(snap.data())) : null, before = JSON.stringify(this.s), was = this.where
        this.s = this.join(this.s, got); this.doc = doc; this.where = 'account'; write(this.key, this.s)
        if (JSON.stringify(this.s) !== before || was !== 'account') this.onChange()
        if (JSON.stringify(this.join(this.empty(), got)) !== JSON.stringify(this.s)) this.push(); else if (!snap.metadata?.hasPendingWrites && !snap.metadata?.fromCache) this.sent = JSON.stringify(this.s)
        if (!snap.metadata?.fromCache) this.tell(true)
      }, () => { this.where = 'device'; this.tell(false); this.onChange() })
    } catch { this.where = 'device'; this.tell(false) }
  }
  get safe() { return this.where === 'account' && !this.busy && JSON.stringify(this.s) === this.sent } // 서버에 모두 보냈는지
  take(got) { this.s = this.join(this.s, got); write(this.key, this.s); this.push() } // 다른 곳에서 가져온 진도를 합친다
  save(fn) { fn(this.s); write(this.key, this.s); this.push() }
  async push() { // 한 번에 하나씩만 보낸다
    if (!this.doc) return
    if (this.busy) { this.again = true; return }
    this.busy = true
    const sent = JSON.stringify(this.s)
    if (sent !== this.sent) { try { await this.doc.set(JSON.parse(sent)); this.sent = sent } catch { this.again = false; clearTimeout(this.late); this.late = setTimeout(() => this.push(), 15000) } } // 끊겼으면 조금 뒤 다시 보낸다
    this.busy = false
    if (this.again) { this.again = false; this.push() }
  }
}
