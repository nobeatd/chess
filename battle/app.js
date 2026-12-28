// 체스 대결: 둘이서, 컴퓨터와, 폰 싸움. 레슨 없이 대국만 한다
import { canFull, isFull, toggleFull } from './full.js'
import * as E from './engine.js'
import * as W from './pawns.js'
import { piece as flatPiece, NAME } from './pieces.js'
import { S, save, tally } from './store.js'
import { L as T } from './lines.js'
import { say, sfx, hush, sound, toggle, warm } from './sound.js'

const $ = id => document.getElementById(id)
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`)
// 받침에 따라 조사를 고른다. 한글이 아닌 이름은 '이(가)'처럼 둘 다 쓴다
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 ? c % 28 ? a : b : `${a}(${b})`) }
let view = 'home', board, timer, Board, pics = {}
const piece = (c, t) => pics[c + t] ? `<img class="pc" src="${pics[c + t]}" alt="">` : flatPiece(c, t)
const nameOf = p => S.names[p].trim() || `${p + 1}번 선수`
const settled = () => board.settle?.() ?? Promise.resolve()

/* 소리와 화면 단추 */
const ICON = { music:'<path d="M6 21V9q0-6 6-6 7 0 7 9 0 6-4 9Z" fill="none"/><path d="M9.500 20V8M12.500 20V6.500M15.500 19V8" fill="none"/>', voice:'<path d="M4 9v6h4l6 5V4L8 9Z"/><path d="M17 8q4 4 0 8M19.500 5q7 7 0 14" fill="none"/>', sfx:'<path d="M9 18V5l11-2v13" fill="none"/><circle cx="6.500" cy="18" r="3"/><circle cx="17.500" cy="16" r="3"/>' }
const SND = { voice:'목소리', sfx:'효과음', music:'배경음악' }
// 휴대폰에서는 소리와 화면 단추를 톱니 하나에 모은다
const gear = '<button type="button" class="gear" data-set aria-label="소리와 화면 설정"><svg viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" fill="none"/><circle cx="16" cy="7" r="2.800"/><circle cx="8" cy="17" r="2.800"/></svg></button>'
const soundBtns = () => Object.keys(SND).map(k => `<button type="button" class="snd" data-snd="${k}" aria-pressed="${sound[k]}" aria-label="${SND[k]}"><svg viewBox="0 0 24 24">${ICON[k]}${sound[k] ? '' : '<path class="off" d="M3 3 21 21"/>'}</svg></button>`).join('') + gear + (canFull ? `<button type="button" class="snd" data-full aria-label="${isFull() ? '전체 화면 끝내기' : '전체 화면으로 보기'}"><svg viewBox="0 0 24 24"><path d="${isFull() ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'}" fill="none"/></svg></button>` : '')
const phone = matchMedia('(max-width:600px),(max-height:480px) and (orientation:landscape)') // 휴대폰 크기. style.css의 조건과 같게 둔다
function settings() {
  const d = $('ask'), row = (a, t, on, y = '켜짐', n = '꺼짐') => `<button type="button" class="btn" ${a} aria-pressed="${on}">${t}<b>${on ? y : n}</b></button>`
  const draw = () => { d.innerHTML = `<h2>소리와 화면</h2><div class="sets">${Object.keys(SND).map(k => row(`data-snd="${k}"`, SND[k], sound[k])).join('')}${view === 'play' && board?.view ? row('data-see', '판 보는 방향', S.top, '바로 위', '비스듬히') : ''}${canFull ? row('data-full', '전체 화면', isFull()) : ''}</div><div class="row"><button type="button" class="btn main" data-no>닫기</button></div>` }
  d.onclose = null; draw()
  d.onclick = e => { if (e.target.closest('[data-no]')) return d.close(); if (e.target.closest('[data-see]')) $('top').click(); setTimeout(draw, e.target.closest('[data-full]') ? 350 : 0) }
  d.showModal()
}
const btnsAgain = () => document.querySelectorAll('.snds').forEach(x => { x.innerHTML = soundBtns() })
addEventListener('fullchange', btnsAgain)
document.addEventListener('click', e => {
  const b = e.target.closest('[data-snd]')
  if (b) { toggle(b.dataset.snd); btnsAgain() }
  if (e.target.closest('[data-full]')) toggleFull()
  if (e.target.closest('[data-set]')) settings()
  if (e.target.closest('button') && !e.target.closest('.b3')) sfx('tap')
})

/* 창 */
function ask(q, yes, no) {
  const d = $('ask'); let v = false
  d.innerHTML = `<h2>${q}</h2><div class="row"><button type="button" class="btn main" data-y="1">${yes}</button><button type="button" class="btn" data-y="">${no}</button></div>`
  d.onclick = e => { const b = e.target.closest('[data-y]'); if (b) { v = !!b.dataset.y; d.close() } }
  d.showModal(); return new Promise(res => { d.onclose = () => res(v) })
}
function promotion(g, a, b) {
  if (!g.moves({ square:a, verbose:true }).some(m => m.to === b && m.promotion)) return Promise.resolve(undefined)
  const d = $('ask'), c = g.turn()
  d.innerHTML = `<h2>${T.promo}</h2><div class="promo">${['q','r','b','n'].map(t => `<button type="button" data-p="${t}">${piece(c, t)}${NAME[t]}</button>`).join('')}</div>`
  d.returnValue = ''; d.showModal(); say(T.promo)
  return new Promise(res => { d.onclick = e => { const p = e.target.closest('[data-p]'); if (p) d.close(p.dataset.p) }; d.onclose = () => res(d.returnValue || null) })
}

/* 컴퓨터 상대 */
// 컴퓨터의 생각은 워커에 맡기고, 워커를 못 쓰면 같은 화면에서 계산한다
let brain, jobs = new Map(), jobId = 0
function ponder(g, level, past) {
  if (level === 1) return Promise.resolve(E.easyMove(g))
  const here = async () => (await import('./ai.js')).think(g.fen(), level, past)
  if (brain === undefined) try {
    brain = new Worker(new URL('./ai.js', import.meta.url), { type:'module' })
    brain.onmessage = e => { if (e.data.ready) brain.ok = true; else { jobs.get(e.data.id)?.(e.data.m); jobs.delete(e.data.id) } }
    const dead = () => { brain = null; for (const f of jobs.values()) f(null); jobs.clear() }
    brain.onerror = dead; setTimeout(() => { if (brain && !brain.ok) { brain.terminate(); dead() } }, 4000)
  } catch { brain = null }
  if (!brain) return here()
  return new Promise(res => { const id = ++jobId; jobs.set(id, res); brain.postMessage({ id, fen:g.fen(), level, past }) }).then(m => m ?? here())
}
// 번호는 저장된 기록에 쓰이므로 바꾸지 말 것. 약한 순서는 LADDER
const LADDER = [6, 1, 7, 2, 8, 9, 3, 10, 11, 4, 12, 5], LEVELS = {
  6:{ p:'p', name:'잠꾸러기 폰', about:'졸려서 아무 데나 가요.' }, 1:{ p:'p', name:'아기 폰', about:'실수를 자주 해요.' },
  7:{ p:'n', name:'덤벙이 나이트', about:'서두르다가 자주 틀려요.' }, 2:{ p:'n', name:'장난꾸러기 나이트', about:'가끔 엉뚱하게 움직여요.' },
  8:{ p:'b', name:'수줍은 비숍', about:'눈앞의 말은 잘 잡아요.' }, 9:{ p:'b', name:'호기심 비숍', about:'한 수 앞을 봐요.' }, 3:{ p:'b', name:'생각하는 비숍', about:'공짜 말은 놓치지 않아요.' },
  10:{ p:'r', name:'꼼꼼한 룩', about:'실수가 거의 없어요.' }, 11:{ p:'r', name:'씩씩한 룩', about:'두 수 앞을 봐요.' }, 4:{ p:'r', name:'튼튼한 룩', about:'몇 수 앞까지 내다봐요.' },
  12:{ p:'k', name:'지혜로운 킹', about:'더 깊이 생각해요.' }, 5:{ p:'q', name:'퀸 대장', about:'있는 힘껏 두어요.' },
}
const PAWNS = [1, 2, 3, 4, 5], PWNAME = ['', '아주 쉬움', '쉬움', '보통', '어려움', '아주 어려움']
// 권하는 상대: 이기면 한 칸 위, 같은 상대에게 두 번 이어서 지면 한 칸 아래. 고르는 것은 사람 몫이다
const lostTwice = l => { const [x, y] = l.slice(-2); return !!y && [x, y].every(g => g.lv === y.lv && g.r !== 'd' && g.r !== g.me) }
function rec(k, list) {
  const l = S.log.filter(g => g.k === k), z = l.at(-1), at = n => list[Math.max(0, Math.min(list.length - 1, n))]
  if (!z) return list[0]
  return at(list.indexOf(z.lv) + (z.r === z.me ? 1 : lostTwice(l) ? -1 : 0))
}
// 대국이 끝나면 다음 상대나 조금 쉬운 상대로 가는 단추를 보여 준다
function offer(k, list, lv, won, name, go) {
  const to = rec(k, list); if (to === lv) return []
  const l = [{ label:`${won ? '다음 상대' : '쉬운 상대'}: ${name(to)}`, go:() => go(to) }]; if (!won) l.say = T.easier; return l
}

/* 대결 고르기 */
const count = (r, none) => r ? `${r.g}판 중 ${r.w}번 이김` : none
function home(quiet) {
  view = 'home'; match.token = null; clearTimeout(timer); hush(); document.body.dataset.scene = 'castle'; $('play').hidden = true; $('home').hidden = false
  const best = rec('vs', LADDER), pawn = rec('pw', PAWNS), some = S.score[0] || S.score[1] || S.draws
  $('home').innerHTML = `<div class="bar"><div class="lv"><h1>체스 대결</h1></div><div class="snds">${soundBtns()}</div></div>
    <section class="duel"><div class="vs">${[S.white, 1 - S.white].map((p, i) => `<div>${piece('wb'[i], 'k')}<input data-name="${p}" maxlength="8" value="${esc(S.names[p])}" placeholder="${p + 1}번 선수" aria-label="${i ? '검은색' : '크림색'} 선수 이름" autocomplete="off" enterkeyhint="done"><small>${i ? '검은색' : '크림색'}${some ? `, ${S.score[p]}번 이김` : ''}</small></div>`).join('<i>대</i>')}</div>
      <div><h2>둘이서 대결</h2><p>한 화면에서 번갈아 두어요. 크림색 말이 먼저 움직여요.${S.draws ? ` 비긴 판은 ${S.draws}번이에요.` : ''}</p><div class="row">${S.duel ? '<button type="button" class="btn main" data-do="resume">이어서 하기</button>' : ''}<button type="button" class="btn ${S.duel ? '' : 'main'}" data-do="duel">${S.duel ? '새로 시작' : '시작하기'}</button><button type="button" class="btn" data-do="swap">말 바꾸기</button>${some ? '<button type="button" class="btn" data-do="zero">점수 지우기</button>' : ''}</div></div></section>
    <section><div class="st"><h2>컴퓨터와 대전</h2><div class="seg" role="group" aria-label="내 말 색깔">${[['w', '나는 크림색 (먼저)'], ['b', '나는 검은색 (나중)']].map(([c, t]) => `<button type="button" data-color="${c}" aria-pressed="${S.color === c}">${t}</button>`).join('')}</div>${S.vsGame ? `<button type="button" class="btn small main" data-do="vsgo">${LEVELS[S.vsGame.level].name} 이어서 하기</button>` : ''}</div>
    <div class="grid lad">${LADDER.map((id, i) => { const L = LEVELS[id]; return `<button type="button" class="cell ${(i + (i > 5)) % 2 ? 'd' : ''} ${id === best ? 'next' : ''}" data-vs="${id}">${id === best ? '<i>추천</i>' : ''}${piece(S.color === 'w' ? 'b' : 'w', L.p)}<span><b>${i + 1}. ${L.name}</b><br><small>${L.about}<br>${count(S.vs[id], '아직 안 겨뤄 봤어요')}</small></span></button>` }).join('')}</div></section>
    <section class="duel pw"><div class="vs">${piece('w', 'p')}<i>대</i>${piece('b', 'p')}</div><div><h2>폰 싸움</h2><p>폰만 가지고 빨리 끝내는 한 판이에요. 폰을 먼저 끝줄에 보내면 이겨요.</p><div class="row">${PAWNS.map(n => `<button type="button" class="btn ${n === pawn ? 'main' : ''}" data-pw="${n}">${n}. ${PWNAME[n]}<small>${count(S.pw[n], n === pawn ? '추천' : '아직')}</small></button>`).join('')}<button type="button" class="btn" data-pw="0">둘이서<small>번갈아 두기</small></button></div></div></section>
    <p class="foot">이름, 전적, 두던 판은 지금 쓰는 기기에만 저장돼요. 목소리는 컴퓨터로 만든 음성이에요. 말 움직이는 법이 궁금하면 <a href="../">처음 배우는 체스</a>로 가 보세요.</p>`
  if (quiet !== true) { scrollTo(0, 0); say(T.arena) }
}
const fresh = async old => !old || await ask('두던 대국이 있어요. 지우고 새로 시작할까요?', '새로 시작', '그만두기')
const DO = {
  resume:() => { S.white = S.duel.white; duel(S.duel.moves) }, duel:async () => { if (await fresh(S.duel)) duel() },
  swap:() => { S.white = 1 - S.white; save(); again('[data-do=swap]') }, vsgo:() => versus(S.vsGame.level, S.vsGame.me, S.vsGame.moves),
  zero:async () => { if (await ask('둘이서 대결한 점수를 지울까요?', '지우기', '그만두기')) { S.score = [0, 0]; S.draws = 0; save(); home(true) } },
}
const again = q => { home(true); document.querySelector(q)?.focus({ preventScroll:true }) } // 다시 그려도 누른 단추를 지킨다
$('home').addEventListener('click', async e => {
  const d = e.target.closest('button')?.dataset; if (!d) return
  if (d.do) DO[d.do](); else if (d.color) { S.color = d.color; save(); again(`[data-color=${d.color}]`) } else if (d.pw) pawnWar(+d.pw)
  else if (d.vs && await fresh(S.vsGame)) versus(+d.vs, S.color)
})
$('home').addEventListener('input', e => { const p = e.target.dataset.name; if (p) { S.names[p] = e.target.value; save() } })
$('home').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.name) e.target.blur() })
$('back').addEventListener('click', () => home())

/* 판 */
let moveFn
const slant = .12, lean = now => board.view?.(S.top ? 1 : phone.matches ? .36 : slant, now) // 휴대폰에서는 판을 조금 세워 뒤 칸이 덜 가려지게 한다
const topName = () => { $('top').textContent = S.top ? '비스듬히 보기' : '위에서 보기' }
$('top').addEventListener('click', () => { S.top = !S.top; save(); lean(); topName() })
phone.addEventListener('change', () => { if (board) lean() })
function show(title) {
  view = 'play'; clearTimeout(timer); hush(); document.body.dataset.scene = 'castle'; $('play').querySelector('.snds').innerHTML = soundBtns(); $('home').hidden = true; $('play').hidden = false; $('where').textContent = title; scrollTo(0, 0)
  if (board) return
  board = new Board($('board'), { move:(a, b) => moveFn?.(a, b) })
  if (board.view) { lean(true); $('top').hidden = false } else $('board').classList.add('flat')
  topName()
}
const kingSq = g => g.findPiece({ type:'k', color:g.turn() })[0]

/* 대국: 둘이서, 컴퓨터와, 폰 싸움이 함께 쓴다 */
// o: title, hello, played(두던 수들), save(두던 수들 또는 null), result('w'|'b'|'d'), again(), after(이긴 색) 끝난 뒤 더 보여 줄 단추, me('w'|'b'|둘이서면 null), level, names, face, win, 폰 싸움이면 fen, moves, end, think
function match(o) {
  show(o.title)
  const begin = () => o.fen ? E.load(o.fen) : new E.Chess(), can = s => (o.moves ? o.moves(g) : g.moves({ verbose:true })).filter(m => !s || m.from === s)
  // 끝났으면 이긴 색(비기면 d)과 할 말
  const ending = () => o.end ? o.end(g) : !g.isGameOver() ? null : g.isCheckmate() ? { win:g.turn() === 'w' ? 'b' : 'w' } : { win:'d', head:g.isStalemate() ? T.dStale : g.isInsufficientMaterial() ? T.dFew : g.isThreefoldRepetition() ? T.dThree : T.dFifty }
  let g = begin(), dead = false, told = false, spin = o.me === 'b'
  const past = [], solo = !!o.me, mine = match.token = {}
  for (const m of o.played ?? []) try { g.move(m); past.push(g.fen()) } catch { g = begin(); past.length = 0; break }
  const alive = () => match.token === mine, myTurn = () => !solo || g.turn() === o.me
  lean(true); board.flip?.(spin)
  const who = c => solo ? c === o.me ? '내가' : '컴퓨터가' : esc(josa(o.names[c], '이', '가'))
  function draw(note = '', snap) { // snap: 앞 대국의 말을 치우고 새로 놓는다
    const h = g.history({ verbose:true }), l = h.at(-1), end = ending(), over = !!end, t = g.turn(); let more = []
    board.clear(); board.set(g.fen(), snap); if (l) board.cls('last', [l.from, l.to]); if (g.isCheck()) { board.cls('chk', [kingSq(g)]); board.shake?.(kingSq(g)) }
    const got = c => h.filter(m => m.captured && m.color === c).map(m => m.captured).sort((a, b) => E.VAL[b] - E.VAL[a]).map(x => piece(c === 'w' ? 'b' : 'w', x)).join('')
    let head = solo ? myTurn() ? T.yourTurn : T.thinking : `${esc(o.names[t])} 차례예요`, text = note, speak = note, tune
    if (g.isCheck() && !over && myTurn()) { if (solo) head = T.check; text = `${note} ${solo ? '' : '체크예요!'} 체크하는 말을 잡거나, 막거나, 킹이 피하면 돼요.`; speak = [note, T.check] }
    if (over) {
      const win = end.win
      head = end.head ?? (solo ? win === o.me ? o.win ?? T.win : T.loseGame : win === 'w' ? T.duelW : T.duelB)
      speak = head; tune = win === 'd' ? 'draw' : solo && win !== o.me ? 'sad' : 'win'; text = solo ? win === o.me ? '' : '무르기를 누르면 마지막 장면을 다시 볼 수 있어요.' : win === 'd' ? '' : `${esc(josa(o.names[win], '이', '가'))} 이겼어요!`
      if (!dead) { dead = true; o.result(win); if (tune === 'win') board.cheer?.(l.to) } o.save(null)
      more = o.after?.(win) ?? []; if (more.say) { text = more.say; speak = [head, more.say] }
    }
    const row = c => `<div class="lost"><span>${who(c)} 잡은 말</span>${got(c)}</div>`
    $('panel').innerHTML = `${solo ? '' : `<div class="vs">${['w','b'].map(c => `<div class="${c === t && !over ? 'on' : ''}">${piece(c, o.face)}<b>${esc(o.names[c])}</b></div>`).join('<i>대</i>')}</div>`}<h2>${head}</h2>${text ? `<p>${text}</p>` : h.length ? '' : `<p>${o.hello}</p>`}
      ${l ? `<p class="went">${solo ? l.color === o.me ? '내' : '컴퓨터의' : esc(o.names[l.color]) + '의'} ${josa(NAME[l.piece], '이', '가')} ${l.from}에서 ${l.to}로 움직였어요.</p>` : ''}
      <div>${row(o.me ?? 'w')}${row(o.me === 'b' ? 'w' : 'b')}</div>
      <div class="row">${more.map((b, i) => `<button type="button" class="btn main" data-more="${i}">${b.label}</button>`).join('')}${over ? `<button type="button" class="btn ${more.length ? '' : 'main'}" id="new">한 판 더</button>` : ''}<button type="button" class="btn" id="undo" ${h.length < (o.me === 'b' ? 2 : 1) || !myTurn() && !over ? 'disabled' : ''}>무르기</button>${solo || !board.flip ? '' : '<button type="button" class="btn" id="spin">판 돌리기</button>'}${over || !h.length ? '' : '<button type="button" class="btn" id="new">처음부터 다시</button>'}</div>`
    if (phone.matches) $('panel').scrollTop = 0
    if (!told) { told = true; speak = h.length ? over ? speak : T.gameOn : o.hello }
    settled().then(() => { if (alive() && g.history().length === h.length) { if (tune) sfx(tune); if (speak?.length) say(speak) } })
    $('undo').onclick = () => { let up = false; do { up = !!g.undo().promotion || up; past.pop() } while (!myTurn() && g.history().length); o.save(g.history()); draw('', up) }
    $('panel').querySelectorAll('[data-more]').forEach(b => { b.onclick = () => more[b.dataset.more].go() })
    if ($('spin')) $('spin').onclick = () => { spin = !spin; board.flip(spin) }
    if ($('new')) $('new').onclick = async () => { if (over) return o.again(true); if (await ask('지금 대국을 지우고 새로 시작할까요?', '새로 시작', '계속 두기')) { o.save(null); o.again(false) } }
    board.legal = s => !board.moving && myTurn() && !over ? [...new Set(can(s).map(m => m.to))] : []
    if (!over && !myTurn()) settled().then(() => { if (alive()) timer = setTimeout(async () => {
      const f = g.fen(), m = await (o.think ? o.think(g) : ponder(g, o.level, past)); if (!alive() || g.fen() !== f || !m) return
      const r = g.move(m); past.push(g.fen()); if (!ending()) o.save(g.history())
      draw(r.captured ? T.took[r.captured] : '')
    }, 450) })
  }
  moveFn = async (a, b) => { const p = o.moves ? can(a).find(m => m.to === b)?.promotion : await promotion(g, a, b); if (p === null || !alive()) return; const m = g.move({ from:a, to:b, promotion:p }); past.push(g.fen()); if (!ending()) o.save(g.history()); draw(m.captured ? T.got[m.captured] : '') }
  draw('', true)
}
function versus(level, me, moves) {
  const keep = h => { S.vsGame = h?.length ? { moves:h, level, me } : null; save() }; if (!moves) keep(null)
  match({ title:`${LADDER.indexOf(level) + 1}. ${LEVELS[level].name}`, me, level, played:moves, save:keep, hello:me === 'w' ? T.vsWhite : T.vsBlack, win:level !== LADDER.at(-1) ? T.vsWin : T.win,
    result:r => tally('vs', level, me, r), after:r => offer('vs', LADDER, level, r === me, lv => LEVELS[lv].name, lv => versus(lv, me)), again:() => versus(level, me) })
}
const sides = () => ({ w:nameOf(S.white), b:nameOf(1 - S.white) }), turnOver = () => { S.white = 1 - S.white; save() } // 한 판을 마치면 말을 바꾼다
function duel(moves) {
  const white = S.white, keep = h => { S.duel = h?.length ? { moves:h, white } : null; save() }; if (!moves) keep(null)
  match({ title:'둘이서 대결', me:null, face:'k', played:moves, names:sides(), hello:T.duelStart, save:keep,
    result:r => { r === 'd' ? S.draws++ : S.score[r === 'w' ? white : 1 - white]++; save() }, again:done => { if (done) turnOver(); duel() } })
}
// 폰 싸움. level이 0이면 둘이서
function pawnWar(level) {
  const end = g => { const r = W.result(g); if (!r) return null; const me = r.win === 'w'; return { win:r.win, head:r.win === 'd' ? T.pwDraw : !level ? me ? T.pwCream : T.pwBlack : r.how === 'all' ? me ? T.pwWinAll : T.pwLoseAll : me ? T.pwWin : T.pwLose } }
  match({ title:level ? `폰 싸움 ${level}. ${PWNAME[level]}` : '둘이서 폰 싸움', me:level ? 'w' : null, face:'p', fen:W.START, moves:W.moves, end, think:g => W.think(g, level), hello:T.pwHello, save:() => {}, names:sides(),
    result:r => { if (level) tally('pw', level, 'w', r) }, after:r => level ? offer('pw', PAWNS, level, r === 'w', n => PWNAME[n], pawnWar) : [], again:done => { if (done && !level) turnOver(); pawnWar(level) } })
}
// 3D를 쓸 수 없는 기기에서는 평면 판으로 연다
try { const m = await import('./models.js'); m.portraits(); pics = m.pics; Board = (await import('./board3d.js')).Board }
catch (e) { console.warn('3D를 쓸 수 없어 평면 판으로 엽니다', e); pics = {}; Board = (await import('./board2d.js')).Board }
home(); warm()
