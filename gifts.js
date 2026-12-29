// 오늘의 선물: 장난감 무기(t)와 체스판 색(b). 번호는 저장된 기록에 쓰이므로 바꾸지 말고 뒤에만 덧붙인다
export const TOYS = ['나무 칼','권투 장갑','별 지팡이','뿅망치','막대 사탕','왕관 나무 칼','나무 숟가락','노란 우산','왕 연필','해바라기','물감 붓','핫도그','비눗방울 채','당근','장난감 나팔','깃털 먼지떨이','딸기 아이스크림','별 낚싯대'] // 앞의 여섯은 toys.webp, 뒤는 toys2.webp
export const BOARDS = [
  { name:'딸기 우유', lt:'#fff4ee', dk:'#f0a3ae' }, { name:'맑은 바다', lt:'#f2fbff', dk:'#7fc0dc' }, { name:'풀밭', lt:'#f8f8dc', dk:'#9cc47e' }, { name:'레몬 과자', lt:'#fffbe6', dk:'#ecc75a' },
  { name:'초콜릿', lt:'#f7e6cf', dk:'#b98a63' }, { name:'민트 사탕', lt:'#f3fff9', dk:'#86ceb8' }, { name:'노을', lt:'#fff0dc', dk:'#f0a070' }, { name:'포도밭', lt:'#f8f0ff', dk:'#b08fd0' },
]
export const PLAIN = { lt:'#fff6de', dk:'#a39cc4' }
export const ALL = [...TOYS.map((_, i) => 't' + i), ...BOARDS.map((_, i) => 'b' + i)]
export const nameOf = id => id[0] === 't' ? TOYS[+id.slice(1)] : BOARDS[+id.slice(1)].name + ' 체스판'
export const left = s => ALL.filter(id => !s.gifts[id])
export const draw = (s, rnd = Math.random) => { const l = left(s), t = l.filter(id => id[0] === 't'), from = Object.keys(s.gifts).length ? l : t; return from[Math.floor(rnd() * from.length)] ?? null } // 첫 선물은 늘 무기
export const MONTHLY = ['뿔 난 눈사람','복주머니 몬스터','새싹 몬스터','벚꽃 털북숭이','딸기 몬스터','빗방울 몬스터','수박 몬스터','해바라기 사자','단풍잎 여우','호박 마법사','도토리 고슴도치','트리 몬스터']
const pct = (i, n) => `${i * 100 / (n - 1)}%`
export const pic = id => { const i = +id.slice(1); return id[0] === 't' ? `<i class="toypic ${i > 5 ? 't2' : ''}" style="background-position-x:${i > 5 ? pct(i - 6, 12) : pct(i, 6)}"></i>` : `<i class="bdpic" style="--l:${BOARDS[i].lt};--d:${BOARDS[i].dk}"></i>` }
export const monthPic = m => `<i class="monpic" style="background-position-x:${pct(m - 1, 12)}"></i>`
