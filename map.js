// 여행 지도: 6단계 길과 두 사람의 위치
import { STAGES, LESSONS } from './lessons.js'
export const order = ['board','lines','knight','pawn','t0','capture','value','check','mate','draw','special','t1','game', ...LESSONS.filter(l => l.stage > 1).map(l => l.id)]
export const stageOf = id => !id ? 5 : id === 't0' ? 0 : id === 't1' || id === 'game' ? 1 : LESSONS.find(l => l.id === id)?.stage ?? 2
// 길이 지나는 점. 줄 하나가 한 단계다
const WAY = [
  [[136,667],[89,626],[136,585],[236,546],[260,484]], [[217,432],[105,391],[61,335],[118,273],[236,239],[294,180]], [[301,118],[366,60],[449,40],[533,60],[598,112],[595,180]],
  [[539,242],[471,310],[449,397],[490,465]], [[570,515],[639,583],[732,608],[843,595],[918,521],[918,446]], [[868,360],[756,316],[682,267],[682,198],[742,175],[812,198],[872,200]],
]
const STOPS = STAGES.map((_, i) => order.filter(id => stageOf(id) === i).length)
const P = WAY.flat(), mid = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
const line = []; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 24; k++) line.push([0, 1].map(j => mid((P[i - 1] ?? P[i])[j], P[i][j], P[i + 1][j], (P[i + 2] ?? P[i + 1])[j], k / 24)))
line.push(P.at(-1))
export const stops = [] // 길 위의 칸 33개 (레슨 30개, 통과 문제 2개, 첫 대국)
{ let a = 0; STOPS.forEach((n, i) => { const len = WAY[i].length, b = Math.min(line.length - 1, (a + len - (i === 5 ? 1 : 0)) * 24); for (let k = 0; k < n; k++) stops.push(Math.round(a * 24 + (b - a * 24) * (k + (i === 5 ? 0 : .15)) / (i === 5 ? n - 1 : n))); a += len }) }
export const at = i => line[Math.max(0, Math.min(line.length - 1, Math.round(i)))]
export { line }
// 이 길은 붓 그림(art/map.jpg)의 모랫길을 따라 잡은 것이다. 그림을 바꾸면 길, 이름표, 몬스터 자리도 다시 잡는다
// 땅 이름표 자리 (%)
const SPOT = [[9.5, 64.6], [10, 6], [45, 10.3], [60.5, 37.4], [73, 91.7], [70.5, 12.6]]
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`)
export function mapHTML({ pics, people, pos, who, now, done, mobs }) {
  const cur = pos[who], dots = stops.map((s, i) => { const [x, y] = at(s); return `<circle cx="${x}" cy="${y}" r="${i === cur ? 11 : 7}" fill="${i < cur ? '#2fc25b' : i === cur ? '#ff7a1a' : '#fff'}" stroke-width="3.500"/>` }).join('')
  const lands = STAGES.map((s, i) => `<button type="button" class="land ${i === now ? 'now' : ''} ${s.ready ? '' : 'soon'}" data-land="${i}" style="left:${SPOT[i][0]}%;top:${SPOT[i][1]}%"><b>${i}단계 ${s.land}</b><small>${done[i] ? done[i] : i === now ? '지금 여기예요' : s.ready ? '다음에 갈 곳' : '준비 중'}</small></button>`).join('')
  const men = Object.keys(pos).map(k => { const [x, y] = at(stops[pos[k]] ?? line.length); return `<div class="me ${k === who ? 'on' : ''} m${k}" data-me="${k}" style="left:${x / 10}%;top:${y / 7}%"><img src="${pics['w' + people[k].p] ?? ''}" alt=""><span>${esc(people[k].name)}</span></div>` }).join('')
  return `<div class="mapbox"><div class="world"><div class="map"><img class="land-art" src="art/map.jpg" alt="" draggable="false"><svg viewBox="0 0 1000 700" aria-hidden="true"><g stroke="#17130f" stroke-width="4.500" stroke-linejoin="round" stroke-linecap="round">${dots}</g></svg>${mobs}${lands}${men}</div></div></div>`
}
// 지난번 자리에서 새 자리까지 길을 따라 걸어간다
export function stroll(el, from, to, end) {
  const a = stops[from], b = stops[to] ?? line.length - 1, T = Math.min(2.600, .5 + (b - a) / 60) * 1000; let t0
  const f = t => { if (!el.isConnected) return; t0 ??= t; const k = Math.min(1, (t - t0) / T), [x, y] = at(a + (b - a) * k); el.style.left = x / 10 + '%'; el.style.top = y / 7 - Math.abs(Math.sin(k * T / 130)) * 2 * (k < 1) + '%'; k < 1 ? requestAnimationFrame(f) : end?.() }
  requestAnimationFrame(f)
}
// 지도(가로 1000, 세로 700)를 화면에 맞춘다. 그림은 왼쪽 558, 오른쪽 426, 위 698, 아래 167만큼 더 그려져 있어 남는 곳을 하늘과 땅이 채운다
export function fit(home) {
  const box = home.querySelector('.mapbox'); if (!box) return
  const small = matchMedia('(max-width:600px),(max-height:480px) and (orientation:landscape)').matches // 휴대폰
  const W = home.clientWidth, H = innerHeight, up = home.querySelector('.bar').offsetHeight + 22, low = home.querySelector('.modes').offsetHeight + (small ? 44 : 22)
  const s = Math.max(small ? W > H ? .56 : .47 : .68, W / 1852, H / 1565, Math.min(small ? .64 : W / 1000, (H - up - low + 14) / 752)), w = 1000 * s, h = 700 * s, sky = 52 * s
  const all = Math.max(H, up + sky + h + low - 14), top = Math.min(698 * s, Math.max(all - 867 * s - (small && W < H ? low - 22 : 0), up - 14 + sky + (all - up - low + 14 - h - sky) * .57)), left = Math.max(0, (W - w) / 2), m = box.querySelector('.map').style
  home.style.height = all + 'px'; box.firstChild.style.width = Math.max(W, w) + 'px'
  m.width = w + 'px'; m.height = h + 'px'; m.left = left + 'px'; m.top = top + 'px'
  return left
}
