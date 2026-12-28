// 이름, 전적, 두던 판을 쓰는 기기(localStorage)에만 저장한다
const KEY = 'chess-battle', LOG = 40
export const read = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
export const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
// 선수 0과 1. white: 크림색을 잡은 선수, duel과 vsGame: 두던 판, vs와 pw: 상대 번호마다 { g:판 수, w:이긴 수 }, log: 추천 상대를 고르는 데 쓰는 최근 결과
export const S = { names:['', ''], score:[0, 0], draws:0, white:0, duel:null, color:'w', vs:{}, vsGame:null, pw:{}, log:[], top:false, ...read(KEY) }
export const save = () => write(KEY, S)
export const tally = (k, lv, me, r) => { const v = S[k][lv] ?? { g:0, w:0 }; S[k][lv] = { g:v.g + 1, w:v.w + (r === me) }; S.log = [...S.log, { k, lv, me, r }].slice(-LOG); save() }
