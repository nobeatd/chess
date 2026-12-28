// 오목: 한 태블릿으로 둘이 번갈아 두는 대국
import { N, winLine, bans } from './rules.js'
import { Board, portraits } from './board.js'
import { sfx, sound, toggle } from './sound.js'
import { canFull, isFull, toggleFull } from './full.js'

const $ = id => document.getElementById(id), esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const read = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) } } catch { return { ...d } } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
// 선수 0과 1. black은 흑돌을 잡은 선수, game은 두던 판(그 판에서 흑돌을 잡은 선수도 함께 적는다)
const S = read('omok', { names:['', ''], score:[0, 0], draws:0, black:0, ban33:false, ban43:false, who:'both', top:false, game:null })
const save = () => write('omok', S)
const name = p => S.names[p].trim() || `${p + 1}번 선수`, owner = c => c === 1 ? S.black : 1 - S.black
const STONE = { 1:'흑돌', 2:'백돌' }, BAN = { 33:'삼삼', 43:'사삼' }
// 받침에 따라 조사를 고른다. 한글이 아닌 이름은 '이(가)'처럼 둘 다 쓴다
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 ? c % 28 ? a : b : `${a}(${b})`) }
const ruleText = r => { const l = [r.ban33 && '삼삼', r.ban43 && '사삼'].filter(Boolean); return l.length ? `${l.join('·')} 금지${r.who === 'black' ? '(흑돌만)' : ''}` : '금지 없음' }

const pics = portraits(), pic = c => `<img class="pc" src="${pics[c]}" alt="">`
let board, G = null // 지금 판: { moves, rule, cells, over }

/* 시작 화면 */
function home() {
  G = null; board?.turn(0); $('play').hidden = true; const h = $('home'); h.hidden = false; document.body.dataset.scene = 'plain'
  const some = S.score[0] || S.score[1] || S.draws
  h.innerHTML = `<div class="bar"><h1>오목</h1>${gear}</div>
    ${S.game?.moves.length ? `<button type="button" class="btn main wide" data-do="resume">두던 판 이어서 하기</button>` : ''}
    <div class="cards">${[1, 2].map(c => { const p = owner(c); return `<section class="card c${c}">${pic(c)}<h2>${STONE[c]}</h2><p>${c === 1 ? '먼저 두어요' : '나중에 두어요'}</p><input data-name="${p}" maxlength="10" value="${esc(S.names[p])}" placeholder="${p + 1}번 선수" aria-label="${STONE[c]} 선수 이름" autocomplete="off" enterkeyhint="done">${some ? `<small>${S.score[p]}번 이김</small>` : ''}</section>` }).join('')}
      <button type="button" class="btn swap" data-do="swap">돌 바꾸기</button></div>
    <section class="opts"><h2>규칙 고르기</h2>
      ${[['ban33', '삼삼(33) 금지', '열린 3을 한 번에 두 개 만드는 자리에는 둘 수 없어요.'], ['ban43', '사삼(43) 금지', '4와 열린 3을 한 번에 만드는 자리에는 둘 수 없어요.']].map(([k, t, d]) => `<button type="button" class="opt" role="switch" aria-checked="${S[k]}" data-rule="${k}"><span><b>${t}</b><small>${d}</small></span><i>${S[k] ? '켜짐' : '꺼짐'}</i></button>`).join('')}
      <div class="who" ${S.ban33 || S.ban43 ? '' : 'hidden'}><b>누구에게 적용할까요?</b><div class="seg">${[['both', '둘 다'], ['black', '흑돌만']].map(([k, t]) => `<button type="button" data-who="${k}" aria-pressed="${S.who === k}">${t}</button>`).join('')}</div></div></section>
    <button type="button" class="btn main wide go" data-do="start">${S.game?.moves.length ? '새 판 시작' : '시작하기'}</button>
    <p class="foot">가로, 세로, 대각선으로 돌 다섯 개를 먼저 이으면 이겨요. 여섯 개 이상 이어도 이겨요.${some ? ' <button type="button" class="link" data-do="zero">점수 지우기</button>' : ''}</p>`
  h.scrollTop = 0; scrollTo(0, 0)
}
const gear = '<button type="button" class="gear" data-do="set" aria-label="소리와 화면 설정"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9c1.5 1.800 1.500 4.200 0 6M19 6.500c3 3.200 3 7.800 0 11" fill="none"/></svg></button>'

/* 대국 */
function open(game) {
  S.black = game.black; G = { ...game, over:null }; $('home').hidden = true; $('play').hidden = false; document.body.dataset.scene = 'village'; scrollTo(0, 0)
  board ??= new Board($('board'), { put, bad:k => note(`${BAN[k]}(${k}) 금지 자리예요. 다른 곳에 두세요.`, true), wait:on => { $('sure').hidden = !on },
    spot:(x, y, full, bad) => { $('live').textContent = `가로 ${x + 1}, 세로 ${y + 1}. ${full ? '돌이 있어요' : bad ? '금지 자리' : '빈 자리'}` } })
  board.top = +S.top; board.fit(); board.set(G.moves); $('where').textContent = ruleText(G.rule); next()
}
function start() { const { ban33, ban43, who } = S; S.game = { moves:[], black:S.black, rule:{ ban33, ban43, who } }; save(); open(S.game) }
const color = () => G.moves.length % 2 + 1
function next() { // 차례를 알리고, 이 차례에 둘 수 없는 자리를 표시한다
  G.cells = Array(N * N).fill(0); G.moves.forEach((i, n) => { G.cells[i] = n % 2 + 1 })
  const c = color(), bad = bans(G.cells, c, G.rule); board.turn(c, bad); panel()
  note(bad.size ? '빨간 X 자리에는 둘 수 없어요.' : '')
}
function put(i) {
  if (!G || G.over || G.cells[i]) return; const c = color(); G.moves.push(i); G.cells[i] = c; board.put(i, c)
  const row = winLine(G.cells, i), full = G.moves.length === N * N
  if (!row && !full) { save(); return next() }
  const w = row ? owner(c) : -1; G.over = { c, w }; if (row) S.score[w]++; else S.draws++
  S.game = null; board.turn(0); if (row) board.win(row); save(); panel(); note('')
  const mine = G; setTimeout(() => { if (G !== mine) return; sfx(row ? 'win' : 'draw') }, 350); setTimeout(() => { if (G === mine) result() }, row ? 2300 : 900)
}
function undo() { if (!G || G.over || !G.moves.length) return; const i = G.moves.pop(); sfx('back'); board.take(i, G.moves.at(-1)); save(); next() }
function rematch() { S.black = 1 - S.black; start() } // 다음 판은 돌을 바꾼다
function panel() {
  const c = G.over ? G.over.c : color()
  $('vs').innerHTML = [1, 2].map(k => { const p = owner(k), on = G.over ? G.over.w === p : k === c; return `<div class="${on ? 'on' : ''}">${pic(k)}<b>${esc(name(p))}</b><small>${STONE[k]} · ${S.score[p]}번 이김</small></div>` }).join('<i>대</i>')
  $('turn').innerHTML = G.over ? G.over.w < 0 ? '비겼어요' : `${esc(josa(name(G.over.w), '이', '가'))} 이겼어요!` : `${esc(name(owner(c)))} 차례`
  $('count').textContent = G.over ? `${G.moves.length}수 만에 끝났어요.` : G.moves.length ? `${G.moves.length}수까지 두었어요.` : '흑돌이 먼저 두어요.'
  $('undo').hidden = !!G.over; $('undo').disabled = !G.moves.length; $('again').textContent = G.over ? '한 판 더' : '새로 두기'; $('again').classList.toggle('main', !!G.over)
}
let timer; function note(t, hot) { const n = $('note'); clearTimeout(timer); n.textContent = t; n.classList.toggle('hot', !!hot); if (hot) timer = setTimeout(() => { if (G && !G.over) note(board.bad.size ? '빨간 X 자리에는 둘 수 없어요.' : '') }, 2600) }

/* 창 */
const dlg = $('ask'), show = html => { dlg.innerHTML = html; if (!dlg.open) dlg.showModal() }
function result() {
  const { c, w } = G.over
  show(`<div class="meet">${w < 0 ? pic(1) + pic(2) : pic(c)}<h2>${$('turn').innerHTML}</h2><p>${esc(name(0))} ${S.score[0]} 대 ${S.score[1]} ${esc(name(1))}</p><p class="dim">다음 판은 돌을 바꾸어 두어요.</p></div><div class="row"><button type="button" class="btn main" data-do="rematch">한 판 더</button><button type="button" class="btn" data-do="close">판 보기</button><button type="button" class="btn" data-do="home">처음으로</button></div>`)
}
function settings() {
  const b = (d, t, on, a = '켜짐', z = '꺼짐') => `<button type="button" class="btn" data-set="${d}">${t}<b>${on ? a : z}</b></button>`
  show(`<h2>소리와 화면</h2><div class="sets">${b('sfx', '효과음', sound.sfx)}${b('music', '배경음악', sound.music)}${G ? b('top', '판 보는 방향', S.top, '바로 위', '비스듬히') : ''}${canFull ? b('full', '전체 화면', isFull()) : ''}</div><div class="row"><button type="button" class="btn main" data-do="close">닫기</button></div>`)
}
const DO = {
  start:() => S.game?.moves.length ? show('<h2>두던 판을 지우고 새로 시작할까요?</h2><div class="row"><button type="button" class="btn main" data-do="fresh">새로 시작</button><button type="button" class="btn" data-do="close">그만두기</button></div>') : start(),
  fresh:() => { dlg.close(); start() }, resume:() => open(S.game), swap:() => { S.black = 1 - S.black; save(); home() },
  zero:() => { S.score = [0, 0]; S.draws = 0; save(); home() }, set:settings, close:() => dlg.close(), home:() => { dlg.close(); home() }, undo, sure:() => board.confirm(),
  again:() => G.over ? rematch() : G.moves.length ? DO.start() : null, rematch:() => { dlg.close(); rematch() },
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset
  if (d.do !== 'undo' && d.do !== 'sure') sfx('tap')
  if (d.do) DO[d.do]?.()
  else if (d.rule) { S[d.rule] = !S[d.rule]; save(); keep(`[data-rule=${d.rule}]`) }
  else if (d.who) { S.who = d.who; save(); keep(`[data-who=${d.who}]`) }
  else if (d.set) { if (d.set === 'top') { S.top = !S.top; save(); board.view(S.top) } else if (d.set === 'full') toggleFull(); else toggle(d.set); settings(); dlg.querySelector(`[data-set=${d.set}]`)?.focus() }
})
const keep = q => { const y = scrollY; home(); scrollTo(0, y); document.querySelector(q)?.focus({ preventScroll:true }) } // 다시 그려도 보던 자리를 지킨다
document.addEventListener('input', e => { const p = e.target.dataset?.name; if (p != null) { S.names[p] = e.target.value; save() } })
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset?.name) e.target.blur() })
addEventListener('fullchange', () => { if (dlg.open && dlg.querySelector('[data-set=full]')) settings() })
home()
