// 진도 옮기기: 이 기기의 진도를 글자 코드로 꺼내고, 다른 기기나 다른 주소의 앱에 붙여 넣는다.
// 받는 쪽의 기록과 합치므로 어느 쪽 기록도 줄지 않는다
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
const unb64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const pipe = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new S('deflate-raw'))).arrayBuffer())
// 1은 줄인 것, 0은 그대로 둔 것 (오래된 브라우저)
export async function pack(o) {
  const u = new TextEncoder().encode(JSON.stringify({ v:1, ...o }))
  try { return 'CHESS1.' + b64(await pipe(u, CompressionStream)) + '.' } catch { return 'CHESS0.' + b64(u) + '.' }
}
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), num = x => typeof x === 'number' && Number.isFinite(x) ? x : 0
const map = (x, f) => Object.fromEntries(Object.entries(obj(x) ? x : {}).filter(([k]) => /^[\w-]{1,24}$/.test(k)).map(([k, v]) => [k, f(v)]))
const nums = x => map(x, num), san = l => Array.isArray(l) ? l.filter(m => typeof m === 'string' && /^[\w+#=-]{2,8}$/.test(m)).slice(0, 600) : null
const game = g => obj(g) && san(g.moves) ? { ...pick(g, ['level','at']), ...(/^[ab]$/.test(g.white) && { white:g.white }), ...(/^[wb]$/.test(g.me) && { me:g.me }), moves:san(g.moves) } : null
const pick = (g, ks) => Object.fromEntries(ks.filter(k => typeof g[k] === 'number').map(k => [k, g[k]]))
const log = l => Array.isArray(l) ? l.filter(g => obj(g) && num(g.at) && /^(first|vs|duel|pw)$/.test(g.k) && /^[wbd]$/.test(g.r)).slice(-40).map(g => ({ ...pick(g, ['at','lv']), k:g.k, r:g.r, ...(/^[wb]$/.test(g.me) && { me:g.me }), ...(/^[ab]$/.test(g.white) && { white:g.white }), m:String(g.m ?? '').replace(/[^\w+#=\- ]/g, '').slice(0, 4000) })) : []
const ids = (l, re, n) => Array.isArray(l) ? l.filter(x => typeof x === 'string' && re.test(x)).slice(0, n) : []
const plan = p => { if (!obj(p) || !/^\d{4}-\d\d-\d\d$/.test(p.day)) return null; const q = ids(p.q, /^(r|n|n2|g)$/, 3); return { day:p.day, q, r:ids(p.r, /^[\w-]{2,24}$/, 2), done:ids(p.done, /^(r|n|n2|g)$/, 3), ...(num(p.owe) > 0 && { owe:1 }), seen:num(p.seen) } }
const use = u => obj(u) ? { toy:/^t\d\d?$/.test(u.toy) ? u.toy : '', board:/^b\d\d?$/.test(u.board) ? u.board : '', at:num(u.at) } : {}
// 붙여 넣은 글은 정해진 모양의 값만 골라 쓴다
const one = s => !obj(s) ? null : { lessons:map(s.lessons, v => ({ score:num(v?.score), on:num(v?.on) })), tests:nums(s.tests), games:num(s.games), won:num(s.won), first:s.first === true, game:san(s.game), at:num(s.at), vs:map(s.vs, nums), vsGame:game(s.vsGame), pz:nums(s.pz), skip:nums(s.skip), miss:map(s.miss, nums), log:log(s.log), days:map(s.days, nums), pw:map(s.pw, nums), plan:plan(s.plan), gifts:nums(s.gifts), mon:nums(s.mon), use:use(s.use), gw:nums(s.gw), gd:nums(s.gd) }
const man = p => obj(p) && /^[kqrbnp]$/.test(p.p) && typeof p.name === 'string' && p.name.trim() ? { name:p.name.trim().slice(0, 8), p:p.p, at:num(p.at) } : null
export async function unpack(text) {
  const m = String(text).replace(/\s+/g, '').match(/CHESS([01])\.([\w-]+)\./); if (!m) return null
  try {
    let u = unb64(m[2]); if (m[1] === '1') u = await pipe(u, DecompressionStream)
    const o = JSON.parse(new TextDecoder().decode(u)); if (o?.v !== 1 || !one(o.a) || !one(o.b)) return null
    const f = Object.fromEntries(['a','b','c','f'].map(k => [k, man(o.folk?.[k])])), d = obj(o.pair) ? o.pair : {}
    return { me:/^[ab]$/.test(o.me) ? o.me : null, a:one(o.a), b:one(o.b), c:one(o.c), f:one(o.f), folk:f, pair:{ a:num(d.a), b:num(d.b), d:num(d.d), game:game(d.game), log:log(d.log) } }
  } catch { return null }
}
