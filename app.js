import { pack, unpack } from './carry.js'
import { canFull, isFull, toggleFull } from './full.js'
import { LESSONS, STAGES } from './lessons.js'
import { MATES } from './mates.js'
import * as E from './engine.js'
import { piece as flatPiece, NAME } from './pieces.js'
import { Store, read, write, merge, blank, people0, mergePeople, duel0, mergeDuel, missed, solved, logGame, mark } from './store.js'
import * as W from './pawns.js'
import { L as T, stepSay } from './lines.js'
import { say, sfx, hush, sound, toggle, warm } from './sound.js'
import { LV, puzzle, ask as askOf, P, NUM } from './puzzles.js'
import * as S from './solve.js'
import { MOBS, mobsHTML, face } from './mobs.js'
import { order, stageOf, stops, mapHTML, fit, stroll } from './map.js'

const $ = id => document.getElementById(id)
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 44032) % 28 ? a : b)
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`)
let view = 'who', who = null, land = 0, sess = null, board, timer, Board, pics = {}, turn = 0
// 네 명까지 진도를 따로 저장한다. a와 b는 두 사람이 쓰던 때의 칸이라 이름을 바꾸지 말 것
const IDS = ['a','b','c','f'], ME = 'chess-learn-me'
const redraw = () => { if (Board) view === 'who' ? chooser() : view === 'level' ? level(fresh1) : view === 'map' ? home(true) : view === 'land' ? landView(land, true) : view === 'arena' ? arena(true) : view === 'puzzles' ? puzzles(true) : view === 'plevel' && puzzleLevel(plv, true) }
const folk = new Store('chess-learn-people', 'people', mergePeople, people0, redraw)
const both = { a:new Store('chess-learn-v1', 'progress', merge, blank, redraw), b:new Store('chess-learn-v1-kid', 'progress-kid', merge, blank, redraw), c:new Store('chess-learn-v1-c', 'progress-c', merge, blank, redraw), f:new Store('chess-learn-v1-f', 'progress-f', merge, blank, redraw) }
const pair = new Store('chess-learn-duel', 'duel', mergeDuel, duel0, redraw)
let st = both.a
const SESS = (k = who) => 'chess-learn-session' + ({ b:'-kid', c:'-c', f:'-f' }[k] ?? '')
const piece = (c, t) => pics[c + t] ? `<img class="pc" src="${pics[c + t]}" alt="">` : flatPiece(c, t)
const TESTS = {
  t0:{ stage:0, name:'0단계 통과 문제', n:20, need:18, piece:['wQ'], make:() => E.randomCells(20) },
  t1:{ stage:1, name:'한 번에 체크메이트', n:10, need:8, piece:['bK'], make:() => [...MATES].map(f => [Math.random(), f]).sort((a, b) => a[0] - b[0]).slice(0, 10).map(([, fen]) => ({ t:'move', q:T.mateQ, fen, test:'mate' })) },
}
const passed = (k, s = st) => (s.s.tests[k] ?? 0) >= TESTS[k].need, done = (id, s = st) => !!s.s.lessons[id]
const stageDone = n => LESSONS.filter(l => l.stage === n).every(l => done(l.id))
const fin = (id, s = st) => TESTS[id] ? passed(id, s) : id === 'game' ? s.s.first : done(id, s)
const past = (id, s = st) => fin(id, s) || !!s.s.skip[id] // 마쳤거나 건너뛴 것
const nextOf = s => order.find(id => !past(id, s))
const allFin = s => order.every(id => fin(id, s))
const posOf = s => { const n = nextOf(s); return n ? order.indexOf(n) : order.length } // 길 위의 몇 번째 칸에 있는지
const nameOf = id => TESTS[id]?.name ?? (id === 'game' ? '컴퓨터와 첫 대국' : LESSONS.find(l => l.id === id).name)
const start = id => TESTS[id] ? test(id) : id === 'game' ? game() : lesson(id)
// 앞 순서를 남기고 뒤의 것을 고르면, 앞은 건너뛸지 이것만 해 볼지 묻는다
async function jump(id) {
  const before = order.slice(0, order.indexOf(id)).filter(k => !past(k)); if (!before.length) return start(id)
  const a = await ask(`앞의 ${before.length}개를 건너뛰고 여기부터 시작할까요?`, '여기부터 시작', '이것만 해 볼래요', true); if (a == null) return
  if (a) st.save(s => { for (const k of before) s.skip[k] = 1 }); start(id)
}
const settled = () => board.settle?.() ?? Promise.resolve()
let lastWord; const one = list => { let v; do v = list[Math.floor(Math.random() * list.length)]; while (v === lastWord && list.length > 1); return lastWord = v } // 같은 말을 잇달아 하지 않는다
const praise = () => one(T.praise)
let row = 0 // 연속으로 맞힌 수
const cheerRow = clean => { row = clean ? row + 1 : 0; return !clean ? T.back : row === 3 ? T.three : row === 5 ? T.five : '' }

/* 소리 단추 */
const ICON = { music:'<path d="M6 21V9q0-6 6-6 7 0 7 9 0 6-4 9Z" fill="none"/><path d="M9.500 20V8M12.500 20V6.500M15.500 19V8" fill="none"/>', voice:'<path d="M4 9v6h4l6 5V4L8 9Z"/><path d="M17 8q4 4 0 8M19.500 5q7 7 0 14" fill="none"/>', sfx:'<path d="M9 18V5l11-2v13" fill="none"/><circle cx="6.500" cy="18" r="3"/><circle cx="17.500" cy="16" r="3"/>' }
const soundBtns = () => ['voice','sfx','music'].map(k => `<button type="button" class="snd" data-snd="${k}" aria-pressed="${sound[k]}" aria-label="${{ voice:'목소리', sfx:'효과음', music:'배경음악' }[k]}"><svg viewBox="0 0 24 24">${ICON[k]}${sound[k] ? '' : '<path class="off" d="M3 3 21 21"/>'}</svg></button>`).join('') + gear + (canFull ? `<button type="button" class="snd" data-full aria-label="${isFull() ? '전체 화면 끝내기' : '전체 화면으로 보기'}"><svg viewBox="0 0 24 24"><path d="${isFull() ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'}" fill="none"/></svg></button>` : '')
const phone = matchMedia('(max-width:600px),(max-height:480px) and (orientation:landscape)') // 휴대폰 크기. style.css의 조건과 같게 둔다
// 휴대폰에서는 소리와 화면 단추를 톱니 하나에 모은다
const gear = '<button type="button" class="gear" data-set aria-label="소리와 화면 설정"><svg viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" fill="none"/><circle cx="16" cy="7" r="2.800"/><circle cx="8" cy="17" r="2.800"/></svg></button>'
function settings() {
  const d = $('ask'), draw = () => { d.innerHTML = `<h2>소리와 화면</h2><div class="sets">${[['voice','목소리'],['sfx','효과음'],['music','배경음악']].map(([k, t]) => `<button type="button" class="btn" data-snd="${k}" aria-pressed="${sound[k]}">${t}<b>${sound[k] ? '켜짐' : '꺼짐'}</b></button>`).join('')}${view === 'play' && board?.view ? `<button type="button" class="btn" data-see>판 보는 방향<b>${read(TOP) ? '바로 위' : '비스듬히'}</b></button>` : ''}${canFull ? `<button type="button" class="btn" data-full>전체 화면<b>${isFull() ? '켜짐' : '꺼짐'}</b></button>` : ''}</div><div class="row"><button type="button" class="btn main" data-no>닫기</button></div>` }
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
// 화면마다 어울리는 동화 그림을 뒤에 깐다
const scene = n => { document.body.dataset.scene = n }, sceneOf = n => ['village', 'forest'][n] ?? 'castle'
const page = html => { scene(view === 'land' ? sceneOf(land) : view === 'arena' ? 'castle' : view === 'puzzles' || view === 'plevel' ? 'forest' : view === 'who' || view === 'level' ? 'plain' : 'village'); clearTimeout(timer); turn++; hush(); $('play').hidden = true; $('home').hidden = false; $('home').className = view === 'map' ? 'full' : ''; $('home').style.height = ''; $('home').innerHTML = html }
const foot = () => `<p class="foot">${st.where === 'account' ? '진도가 Claude 계정에 저장돼요. 다른 기기에서도 이어서 할 수 있어요.' : '진도가 지금은 이 기기에만 저장돼요.'} 목소리는 컴퓨터로 만든 음성이에요.</p>`

/* 처음 화면: 처음 온 사람에게는 수준을 묻고, 여럿이 쓰면 누가 할지 묻는다 */
const used = s => LESSONS.some(l => done(l.id, s)) || s.s.log.length || s.s.first || Object.keys(s.s.pz).length || Object.keys(s.s.skip).length || Object.keys(s.s.tests).length
// 두 사람이 쓰던 때의 기록에는 이름이 없을 수 있다. 그때 보이던 이름을 그대로 붙인다
const oldNames = () => { for (const [k, name] of [['a','어른'],['b','어린이']]) if (!folk.s[k].at && used(both[k])) folk.save(s => { s[k] = { ...s[k], name, at:1 } }) }
const here = () => IDS.filter(k => folk.s[k].at && !folk.s[k].off)
const lessonsOf = k => LESSONS.filter(l => done(l.id, both[k])).length
const be = k => { who = k; st = both[k]; write(ME, k) }
const opened = new Promise(res => $('start').addEventListener('click', () => setTimeout(res, 60)))
function enter() {
  oldNames(); const l = here()
  if (!l.length) return level('a')
  if (l.length > 1) return chooser()
  be(l[0]); home(true); opened.then(() => { if (view === 'map') home() })
}
function chooser() {
  view = 'who'; const l = here(), add = l.length < IDS.length
  page(`<div class="who"><h1>처음 배우는 체스</h1><p>오늘은 누가 할까요?</p><div class="cards n${l.length}">${l.map((k, i) => { const p = folk.s[k], n = Math.min(stageOf(order[posOf(both[k])]), 5)
    return `<div class="card ${i % 2 ? 'cb' : 'ca'}"><button type="button" class="pickme" data-who="${k}">${piece('w', p.p)}<b>${esc(p.name)}</b><small>${n}단계 ${STAGES[n].land}</small><small>레슨 30개 중 ${lessonsOf(k)}개 완료</small></button></div>` }).join('')}</div>${foot()}<p class="carry">${add ? '<button type="button" class="btn small" data-add>사람 추가</button> ' : ''}<button type="button" class="btn small" data-carry>진도 옮기기</button></p></div>`)
}
// 체스를 얼마나 아는지 묻는다. k가 아직 없는 사람이면 고른 뒤에 만든다
let fresh1 = 'a'
function level(k) {
  view = 'level'; fresh1 = k; const again = here().includes(k), first = !here().length
  const card = (t, pc, b, small, em) => `<button type="button" data-level="${t}">${piece('w', pc)}<b>${b}</b><small>${small}</small><em>${em}</em></button>`
  page(`<div class="who"><h1>처음 배우는 체스</h1><p>체스를 얼마나 알고 있나요?</p><div class="ask3">${card('new', 'p', '처음이에요', '판과 말의 이름부터 차근차근 배워요', '0단계부터')}${card('test', 'n', '말은 움직일 줄 알아요', '짧은 문제를 풀어 보고 알맞은 곳을 찾아요', '짧은 문제 풀기')}${card('played', 'q', '대국을 해 봤어요', '실수를 줄이는 법과 전술부터 배워요', '2단계부터')}</div><p class="carry">${first ? '<button type="button" class="btn small" data-carry>전에 하던 진도 가져오기</button>' : `<button type="button" class="btn small" data-go="${again ? 'map' : 'who'}">그만두기</button>`}</p><p class="foot">${first ? '이름을 쓰지 않아도 돼요. ' : ''}시작하는 곳은 언제든 바꿀 수 있어요. 목소리는 컴퓨터로 만든 음성이에요.</p></div>`)
  if (!first) scrollTo(0, 0)
}
const settle = k => { if (!here().includes(k)) folk.save(s => { s[k] = { ...(s[k].name && !s[k].off ? s[k] : people0()[k]), at:Date.now() } }); be(k) }
// id 앞의 아직 안 한 것을 건너뛴 것으로 적는다. 마친 것은 그대로 둔다
function startAt(id) { const n = order.indexOf(id); st.save(s => { s.skip = {}; for (const k of order.slice(0, n)) if (!fin(k)) s.skip[k] = 1 }); write(SESS(), null) }
function pickLevel(t) {
  settle(fresh1); if (t === 'test') return place()
  startAt(t === 'new' ? 'board' : 'free'); home()
}
// 알맞은 곳 찾기: 레슨에서 한 주제에 두 문제씩 가져온다. 첫 문제를 맞히면 다음 주제로 가고, 둘 다 틀리면 그 주제에서 시작한다
const PLACE = [['lines', [6, 10], 'board'], ['knight', [6, 7]], ['pawn', [5, 6]], ['capture', [3, 4]], ['value', [4, 7]], ['check', [6, 7]], ['mate', [8, 9]], ['special', [3, 7], 'draw']]
function place() { sess = { id:'lv', at:0, miss:0, items:[], i:0, ok:0, was:0 }; show('알맞은 곳 찾기', 'forest'); placeNext(true) }
function placeNext(first) {
  if (!first) { const ok = sess.ok > sess.was; sess.was = sess.ok; if (ok) { sess.at++; sess.miss = 0 } else sess.miss++ }
  if (sess.miss > 1 || sess.at >= PLACE.length) return placed()
  const [id, two] = PLACE[sess.at]; warm(id); sess.items.push({ ...LESSONS.find(l => l.id === id).steps[two[sess.miss]], help:0 }); sess.i = sess.items.length - 1; step()
}
function placed() {
  turn++; board.clear(); board.legal = null; tapFn = moveFn = null; bar(1)
  const p = PLACE[sess.at], to = p ? p[2] ?? p[0] : 'game', n = order.indexOf(to), head = n ? `${josa(nameOf(to), '이', '가')} 알맞아요` : '처음부터 배우면 좋아요'
  $('panel').innerHTML = `<h2>${head}</h2><p>${n ? `${stageOf(to)}단계 ${STAGES[stageOf(to)].name}에 있어요. 앞의 ${n}개는 건너뛴 것으로 표시해요. 지도에서 언제든 돌아가서 배울 수 있어요.` : '판과 말의 움직임부터 차근차근 알려 줄게요.'}</p><div class="row"><button type="button" class="btn main" id="nx">${n ? '여기부터 시작' : '시작하기'}</button>${n ? '<button type="button" class="btn" id="zero">처음부터 배우기</button>' : ''}</div>`
  $('nx').onclick = () => { startAt(to); home() }; if (n) $('zero').onclick = () => { startAt('board'); home() }
  $('panel').scrollTop = 0; $('nx').focus({ preventScroll:true }); sfx('win')
}
function people() { // 지도에서 이름을 누르면 나온다
  const d = $('ask'), l = here()
  d.innerHTML = `<h2>누가 할까요?</h2><p>네 명까지 진도를 따로 저장해요.</p><div class="ppl">${l.map(k => `<button type="button" class="${k === who ? 'on' : ''}" data-who="${k}" ${k === who ? 'aria-current="true"' : ''}>${piece('w', folk.s[k].p)}<b>${esc(folk.s[k].name)}</b><small>레슨 ${lessonsOf(k)}개</small></button>`).join('')}${l.length < IDS.length ? '<button type="button" class="add" data-add><i>+</i><b>사람 추가</b><small>이름과 말 고르기</small></button>' : ''}</div><div class="row"><button type="button" class="btn small" data-edit="${who}">이름과 말 바꾸기</button><button type="button" class="btn small" data-relevel>시작하는 곳 바꾸기</button><button type="button" class="btn small" data-carry>진도 옮기기</button><button type="button" class="btn small" data-no>닫기</button></div>`
  d.onclose = null
  d.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const t = b.dataset; d.close()
    if (t.who && t.who !== who) { be(t.who); home() } else if ('add' in t) addOne(); else if (t.edit) edit(t.edit); else if ('relevel' in t) level(who); else if ('carry' in t) carry()
  }
  d.showModal()
}
const addOne = () => { const k = IDS.find(k => !here().includes(k)); if (k) edit(k, true) }
async function remove(k) {
  if (!await ask(`${esc(folk.s[k].name)}의 진도를 이 기기에서 지울까요? 되돌릴 수 없어요.`, '지우기', '그만두기')) return
  both[k].s = blank(); both[k].save(() => {}); folk.save(s => { s[k] = { name:'', p:'p', at:Date.now(), off:1 } }); if ([pair.s.game?.white, blackOf(pair.s.game)].includes(k)) pair.save(s => { s.game = null; s[k] = 0 }); else pair.save(s => { s[k] = 0 })
  for (const x of ['chess-learn-mobs-' + k, 'chess-learn-seen-' + k, SESS(k)]) write(x, null)
  if (rival === k) rival = null; const l = here(); if (k === who) be(l[0]); home(true)
}
// 모두의 진도를 코드로 꺼내거나 받는다. 복사는 누른 순간에 해야 하므로 코드를 미리 만들어 둔다
async function carry() {
  const d = $('ask'), code = await pack({ a:both.a.s, b:both.b.s, c:both.c.s, f:both.f.s, folk:folk.s, pair:pair.s })
  d.innerHTML = `<h2>진도 옮기기</h2><div class="carrybox"><section><h3>1. 옮길 기기에서</h3><p>이 기기에 있는 모두의 이름과 진도를 코드로 복사해요. 메모 앱에 붙여 두면 진도를 지킬 수 있어요.</p><textarea id="mycode" readonly rows="2" aria-label="내 진도 코드"></textarea><button type="button" class="btn main" data-copy>코드 복사하기</button></section><section><h3>2. 새 기기나 새 앱에서</h3><p>복사한 코드를 여기에 붙여 넣어요. 지금 있는 진도와 합쳐요.</p><textarea id="incode" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="CHESS로 시작하는 코드" aria-label="가져올 코드"></textarea><button type="button" class="btn" data-take>진도 가져오기</button></section></div><p id="carrymsg" role="status"></p><div class="row"><button type="button" class="btn" data-no>닫기</button></div>`
  $('mycode').value = code; const msg = (t, ok) => { $('carrymsg').className = ok ? 'yes' : 'no'; $('carrymsg').textContent = t; $('carrymsg').scrollIntoView({ block:'nearest' }) }
  d.onclose = null
  d.onclick = async e => {
    if (e.target.closest('[data-no]')) return d.close()
    if (e.target.closest('[data-copy]')) {
      const box = $('mycode'), done = () => { write(KEPT, Date.now()); d.onclose = () => { if (view === 'map') home(true) }; msg('복사했어요. 메모에 붙여 두거나, 새 앱의 2번 칸에 붙여 넣으세요.', true) }
      try { await navigator.clipboard.writeText(code); done() } catch { box.focus(); box.setSelectionRange(0, code.length); let ok = false; try { ok = document.execCommand('copy') } catch {} ok ? done() : msg('위의 코드를 길게 눌러 모두 고른 뒤 복사해 주세요.') }
    }
    if (e.target.closest('[data-take]')) {
      const got = await unpack($('incode').value); if (!got) return msg('코드가 맞지 않아요. 처음부터 끝까지 모두 복사했는지 확인해 주세요.')
      for (const k of IDS) if (got[k]) both[k].take(got[k]); folk.take(got.folk); pair.take(got.pair); oldNames(); d.onclose = () => enter(); sfx('right'); $('incode').value = ''
      msg(`가져왔어요! ${here().map(k => `${folk.s[k].name}: 레슨 ${lessonsOf(k)}개, 묘수풀이 ${Object.keys(both[k].s.pz).length}개`).join('. ')}.`, true)
    }
  }
  d.showModal()
}
function edit(k, add) { // add: 새 사람
  const d = $('ask'), me = add ? { name:'', p:people0()[k].p } : folk.s[k]; let p = me.p
  d.innerHTML = `<h2>이름과 말을 골라 주세요</h2><label class="nm">이름 <input id="nm" maxlength="8" value="${esc(me.name)}" ${add ? 'placeholder="이름이나 별명"' : ''} autocomplete="off"></label><div class="promo six">${['k','q','r','b','n','p'].map(t => `<button type="button" data-av="${t}" aria-pressed="${t === p}">${piece('w', t)}${NAME[t]}</button>`).join('')}</div><div class="row"><button type="button" class="btn main" data-ok>${add ? '다음' : '저장'}</button><button type="button" class="btn" data-no>그만두기</button>${!add && here().length > 1 ? '<button type="button" class="btn small" data-del>이 사람 지우기</button>' : ''}</div>`
  d.onclose = null
  d.onclick = e => {
    const a = e.target.closest('[data-av]'); if (a) { p = a.dataset.av; d.querySelectorAll('[data-av]').forEach(b => b.setAttribute('aria-pressed', b === a)) }
    if (e.target.closest('[data-no]')) d.close()
    if (e.target.closest('[data-del]')) { d.close(); setTimeout(() => remove(k), 60) }
    if (e.target.closest('[data-ok]')) { const name = $('nm').value.trim() || me.name || people0()[k].name; d.close(); if (add) { both[k].s = merge(blank(), both[k].s); folk.save(s => { s[k] = { name, p, at:Date.now() } }); level(k) } else { folk.save(s => { s[k] = { name, p, at:Date.now() } }); home(true) } }
  }
  d.showModal()
}

/* 여행 지도 */
const refit = () => { if (view !== 'map') return; fit($('home')); const n = document.querySelector('.save'); if (n) n.style.top = document.querySelector('.bar').getBoundingClientRect().bottom + 10 + 'px' }, look = new ResizeObserver(refit); addEventListener('resize', refit)
// 건너뛴 길의 몬스터는 깨어 있다. 레슨이나 시험을 마쳐야 물리친 것이다
const beaten = m => !!order[m.gate] && fin(order[m.gate]), mobKey = () => 'chess-learn-mobs-' + who
// 새로 물리친 몬스터를 차례로 넘어뜨린다
const topple = async list => { for (const i of list) { const el = document.querySelector(`[data-mob="${i}"]`); if (!el) return; el.classList.add('pow'); sfx('smash'); el.firstChild.classList.add('beat'); await new Promise(r => setTimeout(r, 420)) } }
function meet(i) {
  const m = MOBS[i], id = order[m.gate], win = beaten(m), sk = !win && past(id), d = $('ask')
  d.innerHTML = `<div class="meet">${face(i, win)}<div><h2>${m.name}</h2><p>${win ? '으악, 내가 졌다! 이제 지나가도 좋아.' : sk ? '어디 갔었어? 나랑 아직 안 겨뤘잖아!' : m.hi}</p><p class="how">${win ? '벌써 물리친 몬스터예요.' : sk ? `건너뛴 길이에요. 돌아와서 <b>${nameOf(id)}</b>${josa(nameOf(id), '을', '를').slice(nameOf(id).length)} 끝내면 물리칠 수 있어요.` : id ? `<b>${nameOf(id)}</b>${josa(nameOf(id), '을', '를').slice(nameOf(id).length)} 끝내면 물리칠 수 있어요.` : '아직 준비 중인 땅에 있어요. 나중에 만나요!'}</p></div></div><div class="row">${id ? `<button type="button" class="btn main" data-fight>${win ? '다시 하기' : '도전하기'}</button>` : ''}<button type="button" class="btn" data-no>닫기</button></div>`
  d.onclose = null; d.onclick = e => { const go = e.target.closest('[data-fight]'); if (go || e.target.closest('[data-no]')) d.close(); if (go) jump(id) }
  sfx(win ? 'tap' : 'whoosh'); d.showModal()
}
const seen = () => 'chess-learn-seen-' + who
// 진도가 생기면, 이 기기에만 있다는 것을 알린다. 복사하거나 나중에를 누르면 30일 동안 쉰다
const KEPT = 'chess-learn-kept', keepNote = () => st.where === 'account' || !LESSONS.some(l => done(l.id)) && !Object.keys(st.s.pz).length || Date.now() - (read(KEPT) ?? 0) < 30 * 864e5 ? '' : '<div class="save" role="note"><span><b>진도는 이 기기에만 저장돼요</b>브라우저 기록을 지우면 진도도 사라져요. 코드를 복사해 두면 다시 가져올 수 있어요.</span><button type="button" class="btn small main" data-carry>코드 복사하기</button><button type="button" class="btn small" data-later>나중에</button></div>'
function home(quiet) {
  view = 'map'
  const next = nextOf(st), pos = Object.fromEntries(here().map(k => [k, posOf(both[k])])), now = Math.min(stageOf(next), 5), me = folk.s[who], cnt = LESSONS.filter(l => done(l.id)).length, saved = read(SESS())
  const skn = LESSONS.filter(l => !done(l.id) && past(l.id)).length
  const beat = MOBS.map(beaten), met = read(mobKey()) ?? [], fresh = quiet ? [] : beat.flatMap((b, i) => b && !met.includes(i) ? [i] : []), ahead = MOBS.findIndex((m, i) => !beat[i] && m.gate >= pos[who]), foe = ahead < 0 ? beat.indexOf(false) : ahead, rank = STAGES[Math.min(5, STAGES.filter((_, n) => order.every(id => stageOf(id) !== n || fin(id))).length)].rank, back = next ? null : order.find(id => !fin(id))
  const full = STAGES.map((_, n) => n).map(n => order.filter(id => stageOf(id) === n).every(id => past(id)) && (order.some(id => stageOf(id) === n && !fin(id)) ? '건너뛰었어요' : '모두 끝냈어요'))
  const go = `${next ? `<button type="button" class="btn main" data-go="${next}">${saved?.id === next || next === 'game' && st.s.game ? '이어서 하기' : next === 'board' ? '출발하기' : '다음: ' + nameOf(next)}</button>` : back ? `<button type="button" class="btn main" data-go="${back}">남은 길: ${nameOf(back)}</button>` : ''}`
  page(`<div class="bar"><button type="button" class="meb" data-go="who">${piece('w', me.p)}<b>${esc(me.name)}</b><small>바꾸기</small></button>
    <div class="lv"><h1><span class="wide">지금 </span>${now}단계, ${rank}</h1><div class="segs" aria-hidden="true">${STAGES.map((s, i) => { const ids = order.filter(id => stageOf(id) === i), k = s.ready ? ids.filter(id => fin(id)).length / ids.length : 0; return `<i class="${i === now ? 'on' : ''}"><u style="width:${k * 100}%"></u></i>` }).join('')}</div><p>레슨 ${cnt}/30<span class="wide"> 완료${skn ? `, ${skn}개 건너뜀` : ''}. 남은 단계 ${5 - now}개. 물리친 몬스터</span><span class="slim">, 몬스터</span> ${beat.filter(Boolean).length}/${MOBS.length}</p></div>
    ${go}<div class="snds">${soundBtns()}</div></div>
    ${mapHTML({ pics, people:folk.s, pos, who, now, done:full, mobs:mobsHTML(beat.map((b, i) => b && !fresh.includes(i)), foe) })}<div class="modes"><div class="go2">${go}</div><button type="button" class="btn" data-go="puzzles">${piece('w', 'q')}<span><b>묘수풀이</b><small>100문제 중 ${LV.reduce((a, _, l) => a + pzCount(l), 0)}개</small></span></button><button type="button" class="btn vsb" data-go="arena">${piece('b', 'n')}<span><b>대결하기</b><small>폰 싸움, 둘이서, 컴퓨터와</small></span></button>${foot()}</div>${keepNote()}`)
  const el = document.querySelector('.me.on'), was = read(seen()) ?? 0, box = document.querySelector('.mapbox')
  const left = fit($('home')); box.scrollLeft = left + el.offsetLeft - box.clientWidth / 2; look.disconnect(); look.observe(document.querySelector('.bar')); look.observe(document.querySelector('.modes')); refit()
  if (phone.matches && !quiet) scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - innerHeight * .55))
  if (pos[who] > was && !quiet) { sfx('star'); stroll(el, was, pos[who], () => fresh.length || sfx('right')) }
  if (fresh.length) setTimeout(() => topple(fresh), pos[who] > was ? 900 : 300); if (!quiet) write(mobKey(), beat.flatMap((b, i) => b ? [i] : []))
  write(seen(), pos[who])
  if (!quiet) say(fresh.length ? T.mob : T.map)
}
function landView(n, quiet) {
  view = 'land'; land = n; const S = STAGES[n], next = nextOf(st)
  const cell = (id, p, dark, note) => {
    const f = fin(id), sk = !f && past(id)
    return `<button type="button" class="cell ${dark ? 'd' : ''} ${id === next ? 'next' : ''}" data-go="${id}" >${foeOf(id)}${f ? '<i>완료</i>' : sk ? '<i class="sk">건너뜀</i>' : ''}${piece(p[0], p[1].toLowerCase())}<span><b>${nameOf(id)}</b><br><small>${note}</small></span></button>`
  }
  function foeOf(id) { const i = MOBS.findIndex(m => order[m.gate] === id); return i < 0 ? '' : face(i, fin(id)) }
  const best = k => st.s.tests[k] == null ? `${TESTS[k].n}문제 중 ${TESTS[k].need}개 맞히면 통과` : `최고 ${st.s.tests[k]}/${TESTS[k].n} (통과 ${TESTS[k].need}개)`
  const cells = S.ready ? LESSONS.filter(l => l.stage === n).map((l, i) => { const s = st.s.lessons[l.id], total = l.steps.filter(x => x.t !== 'say').length; return cell(l.id, l.piece, (i + (i >> 2)) % 2, s ? `한 번에 맞힘 ${s.score}/${total}` : `문제 ${total}개`) }).join('') + (n > 1 ? '' : n ? cell('t1', 'bK', false, best('t1')) + cell('game', 'wK', true, st.s.games ? `${st.s.games}판 둠, ${st.s.won}판 이김` : '끝까지 한 판 두면 완료') : cell('t0', 'wQ', true, best('t0')) + `<button type="button" class="cell" data-go="pw">${piece('b', 'p')}<span><b>폰 싸움</b><br><small>폰만 가지고 겨뤄요</small></span></button>`)
    : S.list.map((x, i) => `<div class="cell off ${(i + (i >> 2)) % 2 ? 'd' : ''}">${piece('b', S.p)}<span><b>${x}</b><br><small>준비 중</small></span></div>`).join('')
  page(`<div class="bar"><button type="button" class="btn" data-go="map">지도로</button><div class="lv"><h1>${n}단계 ${S.land}: ${S.name}</h1><p>${S.about}${S.ready ? ' 아는 내용은 건너뛰고 원하는 곳부터 시작해도 돼요.' : ' 아직 준비 중이에요.'}</p></div><div class="snds">${soundBtns()}</div></div><div class="grid g${S.ready ? order.filter(id => stageOf(id) === n).length + !n : S.list.length}">${cells}</div>${foot()}`)
  if (!quiet) { scrollTo(0, 0); say(S.ready ? S.about : [S.about, T.soon]) }
}
$('home').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset
  if ('carry' in d) carry(); else if ('later' in d) { write(KEPT, Date.now()); b.parentNode.remove() } else if ('add' in d) addOne(); else if (d.level) pickLevel(d.level); else if ('rival' in d) { rival = rivals()[(rivals().indexOf(foeOf2()) + 1) % rivals().length]; arena(true) } else if (d.who) { be(d.who); home() } else if (d.mob) meet(+d.mob); else if (d.land) landView(+d.land); else if (d.duel || d.vs || d.color) arenaTap(d); else if (d.pl) puzzleLevel(+d.pl); else if (d.pz) solvePuzzle(...d.pz.split(',').map(Number)); else if (d.pw) pawnWar(d.pw === 'two' ? 0 : +d.pw); else if (d.go === 'pw') pawnWar(rec('pw', PAWNS), () => landView(0)); else if (d.go === 'puzzles') puzzles(); else if (d.go === 'arena') arena()
  else if (d.go === 'who') view === 'map' ? people() : home(); else if (d.go === 'map') home(); else if (d.go) jump(d.go)
})
$('back').addEventListener('click', () => sess?.id === 'lv' ? level(who) : sess ? landView(stageOf(sess.id)) : backTo())

function show(title, sc = 'castle') {
  scene(sc)
  view = 'play'; clearTimeout(timer); turn++; hush(); $('play').querySelector('.snds').innerHTML = soundBtns(); $('home').hidden = true; $('play').hidden = false; $('where').textContent = title; scrollTo(0, 0)
  if (!board) {
    board = new Board($('board'), { tap:s => tapFn?.(s), move:(a, b) => moveFn?.(a, b) })
    if (board.view) { board.view(read(TOP) ? 1 : phone.matches ? .36 : 0, true); $('top').hidden = false } else $('board').classList.add('flat')
    topName()
  }
}
let tilt = 0; const lean = v => { tilt = v; board.view?.(read(TOP) ? 1 : phone.matches ? Math.max(v, .36) : v) } // 칸을 고르는 문제에서는 판을 조금 세워 뒤 칸이 덜 가려지게 한다
const TOP = 'chess-learn-top', topName = () => { $('top').textContent = read(TOP) ? '비스듬히 보기' : '위에서 보기' }
$('top').addEventListener('click', () => { write(TOP, !read(TOP)); lean(tilt); topName() })
phone.addEventListener('change', () => { if (board) lean(tilt) })
// 휴대폰에서는 글 칸이 낮으니, 맞고 틀린 결과가 나오면 보이는 곳까지 올려 준다
new MutationObserver(l => { const f = $('fb'), p = $('panel'); if (!phone.matches || !f?.firstChild || !l.some(m => m.target === f)) return; const low = $('acts')?.offsetHeight ?? 0, over = f.getBoundingClientRect().bottom + low + 8 - p.getBoundingClientRect().bottom, room = f.getBoundingClientRect().top - p.getBoundingClientRect().top - 6; if (over > 0) p.scrollBy({ top:Math.min(over, room), behavior:'smooth' }) }).observe($('panel'), { childList:true, subtree:true })
let tapFn, moveFn
const bar = v => { $('bar').hidden = v == null; $('bar').firstChild.style.width = (v ?? 0) * 100 + '%' }
const keep = () => { if (sess.id !== 'lv') write(SESS(), sess) }

/* 레슨과 통과 문제 */
function lesson(id) {
  const s = read(SESS()), L = LESSONS.find(l => l.id === id)
  sess = s?.id === id && s.v === L.steps.length ? s : { id, v:L.steps.length, q:L.steps.map((_, i) => i), i:0, miss:[] }
  warm(id); show(L.name, sceneOf(L.stage)); step()
}
function test(id) {
  const s = read(SESS())
  sess = s?.id === id && s.items ? s : { id, items:TESTS[id].make(), i:0, ok:0 }
  show(TESTS[id].name, sceneOf(TESTS[id].stage)); step()
}
// 틀린 문제를 저장할 때 쓰는 번호. 무작위로 만드는 0단계 시험은 저장하지 않는다
const itemId = () => !sess.items ? `${sess.id}-${sess.q[sess.i]}` : sess.id === 't1' ? 'm' + MATES.indexOf(item().fen) : null
const item = () => sess.items ? sess.items[sess.i] : LESSONS.find(l => l.id === sess.id).steps[sess.q[sess.i]]
function step() {
  keep()
  const len = sess.items?.length ?? sess.q.length
  bar(sess.i / len)
  if (sess.i >= len) return finish()
  const x = item(), again = !sess.items && sess.q.indexOf(sess.q[sess.i]) < sess.i
  const my = ++turn, words = stepSay(again ? { ...x, help:0 } : x), live = () => my === turn
  const iid = itemId(); let tries = 0, over = false, busy = false
  const MOVES = x.t === 'move' || x.t === 'solve'
  if (board) board.goal = null
  lean(['cells','tap'].includes(x.t) ? .6 : .12); board.flip?.(false); board.clear(); board.legal = null; tapFn = moveFn = null; board.set(x.fen, true)
  if (x.mark) board.cls('mark', x.mark); if (x.soft) board.cls('soft', x.soft)
  if (x.arrows) board.arrows(x.arrows)
  if (x.dots) { board.cls('sel', [x.dots]); board.dots(E.cellsOf({ fen:x.fen, from:x.dots })) }
  const lv = sess.id === 'lv'; if (lv) bar(sess.at / PLACE.length)
  const kind = lv ? '알맞은 곳 찾기' : sess.items ? `${sess.i + 1}번째 문제 (전체 ${len})` : x.t === 'say' ? '설명' : again ? '다시 풀기' : x.help ? '함께 풀기' : '혼자 풀기'
  $('panel').innerHTML = `<div class="top2"><div class="kind">${kind}</div><button type="button" class="hear" id="hear">다시 듣기</button></div><h2>${x.title ?? x.q}</h2>${x.text ? `<p>${x.text.replace(/O-O(-O)?/g, '<span class="nb">$&</span>')}</p>` : ''}${x.help && !again ? `<p class="hint">${x.help}</p>` : ''}<div id="body"></div><div id="fb"></div><div class="row" id="acts"></div>`
  const boost = !lv && sess.i && len > 5 ? sess.i === len - 1 ? T.last : sess.i === Math.ceil(len / 2) ? T.half : '' : ''
  $('panel').scrollTop = 0; $('hear').onclick = () => say(words); say(boost, words)
  if (boost) $('panel').querySelector('.top2').insertAdjacentHTML('afterend', `<p class="boost">${boost}</p>`)
  if (!sess.i && !lv) { // 처음 장면에서 통째로 건너뛸 수 있다
    $('panel').insertAdjacentHTML('beforeend', `<button type="button" class="btn small skip" id="skip">${sess.items ? '이 시험' : '이 레슨'} 건너뛰기</button>`)
    $('skip').onclick = () => { const id = sess.id, nx = order.slice(order.indexOf(id) + 1).find(k => !past(k)); write(SESS(), null); if (!fin(id)) st.save(s => { s.skip[id] = 1 }); nx ? start(nx) : home() }
  }
  const acts = h => { $('acts').innerHTML = h }
  const fb = (ok, head, text = '') => { $('fb').innerHTML = `<div class="fb ${ok ? 'y' : 'n'}"><b>${head}</b>${text}</div>` }
  const next = () => { if (lv) return placeNext(); sess.i++; step() }
  const nextBtn = () => { acts('<button type="button" class="btn main" id="next">다음</button>'); $('next').onclick = next; $('next').focus({ preventScroll:true }); $('next').scrollIntoView({ block:'nearest' }) }
  const right = async (extra) => {
    over = true; board.legal = null; board.select(null)
    if (sess.items && !tries) sess.ok++
    if (!tries && !again && iid && st.s.miss[iid]) st.save(s => solved(s, iid))
    lock(); await settled(); if (!live()) return
    const p = praise(), more = cheerRow(!tries), why = [extra, x.why, more].filter(Boolean); fb(true, p, why.join(' ')); sfx('right'); nextBtn(); if (!tries) board.cheer?.(board.goal ?? x.from); say(p, why)
  }
  const lock = () => { sess.i++; keep(); sess.i-- } // 답한 문제는 다시 열어도 다음으로 넘어간다
  // text: 화면과 목소리가 같이 쓰는 문장, more: 화면에만 덧붙이는 말
  const wrong = async (text, reveal, { reset, arrow, more = '' } = {}) => {
    tries++; busy = true
    if (iid && !again && (sess.items || !sess.miss.includes(sess.q[sess.i]))) st.save(s => missed(s, iid))
    if (!sess.items && !again && !sess.miss.includes(sess.q[sess.i])) { sess.miss.push(sess.q[sess.i]); sess.q.push(sess.q[sess.i]); keep() }
    const end = sess.items || tries >= 2 && reveal; if (end) { over = true; board.legal = null; lock() }
    await settled(); if (!live()) return
    sfx('wrong'); if (arrow) board.arrows([arrow])
    if (end) { row = 0; const list = [one(T.miss), text, MOVES && T.arrow, x.why].filter(Boolean); fb(false, list[0], list.slice(1).concat(more).join(' ')); say(list); setTimeout(() => { if (live()) reveal?.() }, MOVES ? 1500 : 0); nextBtn() }
    else { const h = one(T.again); fb(false, h, `${text} ${more}`); say(h, text); if (reset) timer = setTimeout(() => { if (live()) { reset(); busy = false } }, 2300); else busy = false }
  }
  if (x.t === 'say') return nextBtn()

  if (x.t === 'tap') {
    tapFn = s => {
      if (over) return
      board.cls('good', []); board.cls('bad', [])
      if (x.ok.includes(s)) { board.cls('good', [s]); board.goal = s; right() }
      else { board.cls('bad', [s]); wrong(T.tapWrong, () => board.cls('miss', x.ok), { more:`누른 칸은 ${s}예요.` }) }
    }
  }
  if (x.t === 'cells') {
    const ans = E.cellsOf(x); let on = []
    board.cls('mark', [x.from])
    acts('<button type="button" class="btn main" id="chk" disabled>확인</button><button type="button" class="btn" id="none" disabled>모두 지우기</button>')
    const draw = () => { board.cls('sel', on); $('chk') && ($('chk').disabled = $('none').disabled = !on.length) }
    tapFn = s => { if (over || s === x.from) return; sfx('tap'); board.cls('bad', []); board.cls('miss', []); on = on.includes(s) ? on.filter(v => v !== s) : [...on, s]; draw() }
    $('none').onclick = () => { on = []; board.cls('bad', []); draw() }
    $('chk').onclick = () => {
      const extra = on.filter(s => !ans.includes(s)), miss = ans.filter(s => !on.includes(s))
      if (!extra.length && !miss.length) { board.cls('sel', []); board.cls('good', ans); return right() }
      board.cls('bad', extra)
const t = extra.length ? T.cellsExtra : T.cellsMiss
      wrong(t, () => { board.cls('sel', []); board.cls('good', on.filter(s => ans.includes(s))); board.cls('miss', miss) }, { more:extra.length ? `(${extra.length}칸)` : `(${miss.length}칸)` })
    }
  }
  if (x.t === 'pick') {
    $('body').className = 'opts'
    $('body').innerHTML = x.opts.map((o, i) => `<button type="button" class="btn" data-o="${i}">${o}</button>`).join('')
    $('body').onclick = e => {
      const b = e.target.closest('[data-o]'); if (!b || over) return
      const all = $('body').children
      if (+b.dataset.o === x.a) { b.classList.add('right'); right() }
      else { b.classList.add('wrong'); tries = 1; wrong(T.pickWrong, () => all[x.a].classList.add('right')) }
      for (const c of all) c.disabled = over
    }
  }
  if (x.t === 'route') {
    let g, left, n
    const reset = () => { g = E.load(x.fen); left = [...x.stars]; n = 0; board.set(x.fen); board.cls('star', left); count() }
    const count = () => { $('body').textContent = `지금 ${n}번 움직였어요. ${x.par}번 만에 할 수 있어요.` }
    board.legal = s => over || busy ? [] : g.moves({ square:s, verbose:true }).map(m => m.to)
    moveFn = (a, b) => {
      g.move({ from:a, to:b }); const f = g.fen().split(' '); f[1] = 'w'; g = E.load(f.join(' ')); n++
      const had = left.length; left = left.filter(s => s !== b); board.set(g.fen()); board.cls('star', left); count()
      board.goal = b; busy = true; const got = had !== left.length; settled().then(() => { if (live()) { busy = false; if (got) sfx('star') } })
      if (!left.length) right(n > x.par && T.long)
    }
    acts('<button type="button" class="btn" id="re">처음 자리로</button>'); $('re').onclick = reset
    reset()
  }
  if (x.t === 'move') {
    let g = E.load(x.fen)
    if (g.isCheck()) board.cls('chk', [kingSq(g)])
    board.legal = s => over || busy ? [] : [...new Set(g.moves({ square:s, verbose:true }).map(m => m.to))]
const reset = () => { g = E.load(x.fen); board.cls('last', []); board.arrows(x.arrows ?? []); board.set(x.fen); board.cls('chk', g.isCheck() ? [kingSq(g)] : []) }
    moveFn = async (a, b) => {
      const promo = await promotion(g, a, b); if (promo === null || !live()) return
      const before = E.load(g.fen()), m = g.move({ from:a, to:b, promotion:promo })
      board.set(g.fen()); board.cls('last', [a, b]); board.cls('chk', g.isCheck() ? [kingSq(g)] : []); board.arrows([])
      if (g.isCheck()) board.shake?.(kingSq(g))
      board.goal = b; if (E.judge(x, m, g)) return right()
      const s = refute(x, m, g, before)
      wrong(s.text, () => { const k = E.answerOf(x); g = E.load(x.fen); board.set(x.fen); board.cls('last', []); board.cls('chk', []); board.arrows([k.from + k.to]) }, { reset, arrow:s.arrow })
    }
  }
  // 정해진 수 안에 끝내기. 상대는 solve.js가 고른 가장 버티는 수로 받는다
  if (x.t === 'solve') {
    const p = E.prob(x); let g = E.load(p.fen), net = 0, n = p.n
    const left = () => { $('body').className = 'left'; $('body').textContent = `남은 내 차례: ${n}번` }
    const paint = m => { board.set(g.fen()); board.cls('last', m ? [m.from, m.to] : []); board.cls('chk', g.isCheck() ? [kingSq(g)] : []); if (m && g.isCheck()) board.shake?.(kingSq(g)) }
    board.legal = s => over || busy ? [] : [...new Set(g.moves({ square:s, verbose:true }).map(m => m.to))]
    moveFn = async (a, b) => {
      const pr = await promotion(g, a, b); if (pr === null || !live() || busy || over) return
      const mv = { from:a, to:b, promotion:pr }, f = g.fen(), was = net, r = S.tryMove(f, p, n, net, mv)
      const ok = n === 3 ? a === p.key.from && b === p.key.to && pr === p.key.promotion : r.ok, won = S.reached(f, p, net, mv), before = E.load(f), hit = g.move(mv)
      net += r.got; busy = true; board.arrows([]); paint(hit); board.goal = b
      if (ok && (won || g.isCheckmate())) return right()
      if (ok) {
        fb(true, '좋아요!', '상대가 생각하고 있어요.'); await settled(); if (!live()) return; sfx('star')
        timer = setTimeout(async () => {
          if (!live()) return; n--; const d = S.defend(g.fen(), p, n, net), m = g.move(d); net -= d.got; paint(m); left()
          await settled(); if (!live()) return; busy = false; fb(true, '좋아요!', '상대가 움직였어요. 이제 어떻게 할까요?'); say(P.go)
        }, 350); return
      }
      let text = P.no, arrow
      if (p.goal && hit.captured === p.goal) text = P.loss; else if (!p.goal && n === 1) { const w = refute({ test:'mate' }, hit, g, before); text = w.text; arrow = w.arrow }
      const back = () => { g = E.load(f); net = was; board.arrows([]); paint() }
      wrong(text, () => { back(); const k = n === p.n && p.key || S.answer(f, p, n, net); board.arrows([k.from + k.to]) }, { reset:back, arrow })
    }
    left()
  }
  // 컴퓨터와 이어서 두기: 체크메이트, 폰 승진, 비기기
  if (x.t === 'play') {
    let g, n, past
    const paint = m => { board.set(g.fen()); board.cls('last', m ? [m.from, m.to] : []); board.cls('chk', g.isCheck() ? [kingSq(g)] : []); if (m && g.isCheck()) board.shake?.(kingSq(g)) }
    const count = () => { $('body').className = 'left'; $('body').textContent = `내가 움직인 횟수: ${n}번 (${x.max}번 안에)` }
    const reset = () => { g = E.load(x.fen); n = 0; past = []; busy = false; $('fb').innerHTML = ''; board.arrows([]); paint(); count() }
    const men = (c, t) => g.findPiece({ color:c, type:t }).length
    const drawn = () => x.goal === 'hold' ? '' : g.isStalemate() ? T.stale : T.drew
    const lose = t => { const again = tries; wrong(t, null, { reset }); if (again) skipBtn() }
    const skipBtn = () => { if ($('jump')) return; $('acts').insertAdjacentHTML('beforeend', '<button type="button" class="btn" id="jump">다음으로 넘어가기</button>'); $('jump').onclick = () => { clearTimeout(timer); lock(); next() } }
    board.legal = s => over || busy || !g ? [] : [...new Set(g.moves({ square:s, verbose:true }).map(m => m.to))]
    acts('<button type="button" class="btn" id="re">처음 자리로</button>'); $('re').onclick = () => { if (over) return; clearTimeout(timer); thinking++; reset() }
    let thinking = 0
    moveFn = async (a, b) => {
      const pr = await promotion(g, a, b); if (pr === null || !live() || busy || over) return
      const m = g.move({ from:a, to:b, promotion:pr }), mine = ++thinking, on = () => live() && mine === thinking
      n++; busy = true; past.push(g.fen()); board.goal = b; $('fb').innerHTML = ''; paint(m); count()
      if (g.isCheckmate()) return right()
      if (g.isDraw()) { const t = drawn(); return t ? lose(t) : right() }
      if (x.goal === 'promo' && m.promotion) return !'qr'.includes(m.promotion) ? lose(T.promoSmall) : E.gainOn(g, b) ? lose(T.promoLost) : right()
      if (n >= x.max) return x.goal === 'hold' ? right() : lose(T.slow)
      await settled(); if (!on()) return
      const d = await ponder(g, 5, past); if (!on()) return
      const r = g.move(d); past.push(g.fen()); paint(r); await settled(); if (!on()) return
      if (g.isCheckmate()) return lose(T.foeMated)
      if (g.isDraw()) { const t = drawn(); return t ? lose(t) : right() }
      if (r.promotion) return lose(T.foePromo)
      if (x.goal === 'promo' && !men('w', 'p')) return lose(T.lostPawn)
      if (x.goal === 'mate' && !men('w', 'q') && !men('w', 'r')) return lose(T.lostForce)
      busy = false
    }
    reset()
  }
}
const kingSq = g => g.findPiece({ type:'k', color:g.turn() })[0]
// 틀린 수를 두면 상대가 어떻게 받는지 알려 준다
function refute(x, m, g, before) {
  if (x.test === 'mate') {
    if (g.isStalemate()) return { text:T.stale }
    if (!g.isCheck()) return { text:T.noCheck }
    const r = g.moves({ verbose:true }), c = r.find(v => v.captured && v.to === m.to) ?? r.find(v => v.piece === 'k') ?? r[0]
    return { arrow:E.uci(c), text:c.captured && c.to === m.to ? T.eat : c.piece === 'k' ? T.run : T.block }
  }
  const c = E.bestCapture(g)
  return c ? { arrow:E.uci(c.m), text:T.lose[c.m.captured] } : { text:T.other }
}
function promotion(g, a, b) {
  if (!g.moves({ square:a, verbose:true }).some(m => m.to === b && m.promotion)) return Promise.resolve(undefined)
  const d = $('ask'), c = g.turn()
  d.innerHTML = `<h2>${T.promo}</h2><div class="promo">${['q','r','b','n'].map(t => `<button type="button" data-p="${t}">${piece(c, t)}${NAME[t]}</button>`).join('')}</div>`
  d.returnValue = ''; d.showModal(); say(T.promo)
  return new Promise(res => { d.onclick = e => { const p = e.target.closest('[data-p]'); if (p) d.close(p.dataset.p) }; d.onclose = () => res(d.returnValue || null) })
}
function finish() {
  turn++;   board.clear(); board.legal = null; tapFn = moveFn = null; write(SESS(), null); bar(1)
  const id = sess.id; let head, text, good = true
  if (sess.items) {
    const T0 = TESTS[id], ok = sess.ok; good = ok >= T0.need
    st.save(s => { s.tests[id] = Math.max(s.tests[id] ?? 0, ok); mark(s, 'l') })
    head = good ? T.testPass : T.testFail
    text = `${T0.n}문제 중 ${ok}개를 맞혔어요. ${good ? '' : `${T0.need}개를 맞히면 통과예요. 문제는 할 때마다 바뀌어요.`}`
  } else {
    const L = LESSONS.find(l => l.id === id), total = L.steps.filter(x => x.t !== 'say').length, score = total - sess.miss.length
    st.save(s => { if (!s.lessons[id] || score > s.lessons[id].score) s.lessons[id] = { score, on:Date.now() }; mark(s, 'l') })
    head = T.lessonEnd; text = `${L.name}: ${total}문제 중 ${score}개를 한 번에 맞혔어요.${sess.miss.length ? ' 틀린 문제도 다시 풀었어요.' : ''}`
  }
  const war = id === 'pawn'
  const nx = good ? order.slice(order.indexOf(id) + 1).find(k => !past(k)) : id
  if (good && nextOf(st) === undefined) head = allFin(st) ? T.grand : T.left
  const mi = good ? MOBS.findIndex(m => order[m.gate] === id) : -1
  $('panel').innerHTML = `<h2>${head}</h2><p>${text}</p>${mi < 0 ? '' : `<div class="meet won">${face(mi, true)}<b>${josa(MOBS[mi].name, '을', '를')} 물리쳤어요!</b></div>`}${war ? `<p>${T.pwTry}</p>` : ''}<div class="row">${war ? '<button type="button" class="btn main" id="war">폰 싸움 하기</button>' : ''}${nx ? `<button type="button" class="btn ${war ? '' : 'main'}" id="nx">${good ? '다음: ' + nameOf(nx) : '다시 풀기'}</button>` : ''}<button type="button" class="btn" id="hm">지도로</button></div>`
  if (nx) $('nx').onclick = () => start(nx)
  if (war) $('war').onclick = () => pawnWar(rec('pw', PAWNS), () => home())
  $('hm').onclick = () => home(); sfx(good ? 'win' : 'sad'); say(head, war && T.pwTry)
}

/* 대국: 첫 대국, 컴퓨터 대전, 둘이서 대결이 함께 쓴다 */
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
// 컴퓨터 상대. 번호는 저장된 기록에 쓰이므로 바꾸지 말 것. 약한 순서는 LADDER
const LADDER = [6, 1, 7, 2, 8, 9, 3, 10, 11, 4, 12, 5], LEVELS = {
  6:{ p:'p', name:'잠꾸러기 폰', about:'졸려서 아무 데나 가요.' }, 1:{ p:'p', name:'아기 폰', about:'실수를 자주 해요.' },
  7:{ p:'n', name:'덤벙이 나이트', about:'서두르다가 자주 틀려요.' }, 2:{ p:'n', name:'장난꾸러기 나이트', about:'가끔 엉뚱하게 움직여요.' },
  8:{ p:'b', name:'수줍은 비숍', about:'눈앞의 말은 잘 잡아요.' }, 9:{ p:'b', name:'호기심 비숍', about:'한 수 앞을 봐요.' }, 3:{ p:'b', name:'생각하는 비숍', about:'공짜 말은 놓치지 않아요.' },
  10:{ p:'r', name:'꼼꼼한 룩', about:'실수가 거의 없어요.' }, 11:{ p:'r', name:'씩씩한 룩', about:'두 수 앞을 봐요.' }, 4:{ p:'r', name:'튼튼한 룩', about:'몇 수 앞까지 내다봐요.' },
  12:{ p:'k', name:'지혜로운 킹', about:'더 깊이 생각해요.' }, 5:{ p:'q', name:'퀸 대장', about:'있는 힘껏 두어요.' },
}
const PAWNS = [1, 2, 3, 4, 5], PWNAME = ['', '아주 쉬움', '쉬움', '보통', '어려움', '아주 어려움']
const tally = (o, k, win) => { const v = o[k] ?? { g:0, w:0 }; o[k] = { g:v.g + 1, w:v.w + win } }
// 권하는 상대: 이기면 한 칸 위, 같은 상대에게 두 번 이어서 지면 한 칸 아래. 고르는 것은 사람 몫이다
const lostTwice = l => { const [x, y] = l.slice(-2); return !!y && [x, y].every(g => g.lv === y.lv && g.r !== 'd' && g.r !== g.me) }
function rec(k, list) {
  const l = st.s.log.filter(g => g.k === k), z = l.at(-1), at = n => list[Math.max(0, Math.min(list.length - 1, n))]
  if (!z) return at(list.findLastIndex(id => st.s[k][id]?.w) + 1)
  return at(list.indexOf(z.lv) + (z.r === z.me ? 1 : lostTwice(l) ? -1 : 0))
}
// 대국이 끝나면 다음 상대나 조금 쉬운 상대로 가는 단추를 보여 준다
function offer(k, list, lv, won, name, go) {
  const to = rec(k, list); if (to === lv) return []
  const l = [{ label:`${won ? '다음 상대' : '쉬운 상대'}: ${name(to)}`, go:() => go(to) }]; if (!won) l.say = T.easier; return l
}
const together = (...l) => { for (const k of l) both[k]?.save(s => mark(s, 'g')) } // 둘이서 두면 두 사람 모두 한 날로 센다
let backTo = () => landView(stageOf('game'))
function ask(q, yes, no, both) { // both: 그만두기까지 세 갈래. 그만두면 null
  const d = $('ask'); let v = both ? null : false
  d.innerHTML = `<h2>${q}</h2><div class="row"><button type="button" class="btn main" data-y="1">${yes}</button><button type="button" class="btn" data-y="">${no}</button>${both ? '<button type="button" class="btn" data-no>그만두기</button>' : ''}</div>`
  d.onclick = e => { const b = e.target.closest('[data-y]'); if (b) v = !!b.dataset.y; if (b || e.target.closest('[data-no]')) d.close() }
  d.showModal(); return new Promise(res => { d.onclose = () => res(v) })
}
// o: title, played(두던 수들), save(moves), result('w'|'b'|'d', 기보), again(), after(이긴 색) 끝난 뒤 더 보여 줄 단추, 폰 싸움이면 fen, moves, end, think, me('w'|'b'|둘이서면 null), level, names, hello, tip
function match(o) {
  show(o.title); bar(null); sess = null
  const fresh = () => o.fen ? E.load(o.fen) : new E.Chess(), can = s => (o.moves ? o.moves(g) : g.moves({ verbose:true })).filter(m => !s || m.from === s)
  // 끝났으면 이긴 색(비기면 d)과 할 말
  const ending = () => o.end ? o.end(g) : !g.isGameOver() ? null : g.isCheckmate() ? { win:g.turn() === 'w' ? 'b' : 'w' } : { win:'d', head:g.isStalemate() ? T.dStale : g.isInsufficientMaterial() ? T.dFew : g.isThreefoldRepetition() ? T.dThree : T.dFifty }
  let g = fresh(), dead = false, told = false, spin = o.me === 'b'
  const past = [], solo = !!o.me, mine = match.token = {}
  for (const m of o.played ?? []) try { g.move(m) } catch { g = fresh(); break }
  const alive = () => view === 'play' && match.token === mine, myTurn = () => !solo || g.turn() === o.me
  lean(.12); board.flip?.(spin)
  const who2 = c => solo ? c === o.me ? '내가' : '컴퓨터가' : josa(esc(o.names[c]), '이', '가')
  function draw(note = '', snap) { // snap: 앞 대국의 말을 치우고 새로 놓는다
    const h = g.history({ verbose:true }), l = h.at(-1), end = ending(), over = !!end, t = g.turn(); let more = []
    board.clear(); board.set(g.fen(), snap); if (l) board.cls('last', [l.from, l.to]); if (g.isCheck()) { board.cls('chk', [kingSq(g)]); board.shake?.(kingSq(g)) }
    const got = c => h.filter(m => m.captured && m.color === c).map(m => m.captured).sort((a, b) => E.VAL[b] - E.VAL[a]).map(x => piece(c === 'w' ? 'b' : 'w', x)).join('')
    let head = solo ? myTurn() ? T.yourTurn : T.thinking : `${esc(o.names[t])} 차례예요`, text = note, speak = note, tune
    if (g.isCheck() && !over && myTurn()) { if (solo) head = T.check; text = `${note} ${solo ? '' : '체크예요!'} 체크하는 말을 잡거나, 막거나, 킹이 피하면 돼요.`; speak = [note, T.check] }
    if (over) {
      const win = end.win
      head = end.head ?? (solo ? win === o.me ? o.win ?? T.win : T.loseGame : win === 'w' ? T.duelW : T.duelB)
      speak = head; tune = win === 'd' ? 'draw' : solo && win !== o.me ? 'sad' : 'win'; text = solo ? win === o.me ? '' : o.tip ?? '무르기를 누르면 마지막 장면을 다시 볼 수 있어요.' : win === 'd' ? '' : `${josa(esc(o.names[win]), '이', '가')} 이겼어요!`
      if (!dead) { dead = true; o.result(win, g.history().join(' ')); if (tune === 'win') board.cheer?.(l.to) } o.save(null)
      more = o.after?.(win) ?? []; if (more.say) { text = more.say; speak = [head, more.say] }
    }
    const row = c => `<div class="lost"><span>${who2(c)} 잡은 말</span>${got(c)}</div>`
    $('panel').innerHTML = `${solo ? '' : `<div class="vs">${['w','b'].map(c => `<div class="${c === t && !over ? 'on' : ''}">${piece(c, o.faces[c])}<b>${esc(o.names[c])}</b></div>`).join('<i>대</i>')}</div>`}<h2>${head}</h2>${text ? `<p>${text}</p>` : h.length ? '' : `<p>${o.hello}</p>`}
      ${l ? `<p class="went">${solo ? l.color === o.me ? '내' : '컴퓨터의' : esc(o.names[l.color]) + '의'} ${josa(NAME[l.piece], '이', '가')} ${l.from}에서 ${l.to}로 움직였어요.</p>` : ''}
      <div>${row(o.me ?? 'w')}${row(o.me === 'b' ? 'w' : solo ? 'b' : 'b')}</div>
      <div class="row">${more.map((b, i) => `<button type="button" class="btn main" data-more="${i}">${b.label}</button>`).join('')}${over ? `<button type="button" class="btn ${more.length ? '' : 'main'}" id="new">한 판 더</button>` : ''}<button type="button" class="btn" id="undo" ${h.length < (o.me === 'b' ? 2 : 1) || !myTurn() && !over ? 'disabled' : ''}>무르기</button>${solo || !board.flip ? '' : '<button type="button" class="btn" id="spin">판 돌리기</button>'}${over || !h.length ? '' : '<button type="button" class="btn" id="new">처음부터 다시</button>'}</div>`
    if (phone.matches) $('panel').scrollTop = 0
    if (!told) { told = true; speak = h.length ? over ? speak : T.gameOn : o.hello }
    settled().then(() => { if (alive() && g.history().length === h.length) { if (tune) sfx(tune); if (speak?.length) say(speak) } })
    $('undo').onclick = () => { let up = false; do { up = !!g.undo().promotion || up; past.pop() } while (!myTurn() && g.history().length); o.save(g.history()); draw('', up) }
    $('panel').querySelectorAll('[data-more]').forEach(b => { b.onclick = () => more[b.dataset.more].go() })
    if ($('spin')) $('spin').onclick = () => { spin = !spin; board.flip(spin) }
    if ($('new')) $('new').onclick = async () => { if (over || await ask('지금 대국을 지우고 새로 시작할까요?', '새로 시작', '계속 두기')) { o.save(null); o.again() } }
    board.legal = s => !board.moving && myTurn() && !over ? [...new Set(can(s).map(m => m.to))] : []
    if (!over && !myTurn()) settled().then(() => { if (alive()) timer = setTimeout(async () => {
      const f = g.fen(), m = await (o.think ? o.think(g) : ponder(g, o.level, past)); if (!alive() || g.fen() !== f || !m) return
      const r = g.move(m); past.push(g.fen()); if (!ending()) o.save(g.history())
      draw(r.captured ? T.took[r.captured] : '')
    }, 450) })
  }
  moveFn = async (a, b) => { const p = o.moves ? can(a).find(m => m.to === b)?.promotion : await promotion(g, a, b); if (p === null || !alive()) return; const m = g.move({ from:a, to:b, promotion:p }); past.push(g.fen()); if (!ending()) o.save(g.history()); draw(m.captured ? T.got[m.captured] : '') }
  tapFn = null; draw('', true)
}
function game() { // 1단계 마지막의 첫 대국
  backTo = () => landView(1)
  match({ title:'컴퓨터와 첫 대국', me:'w', level:6, played:st.s.game, hello:T.gameStart, tip:'끝까지 두었으니 첫 대국은 완료예요. 무르기를 누르면 마지막 장면을 다시 볼 수 있어요.',
    save:h => st.save(s => { s.game = h; s.at = Date.now() }), result:(r, m) => st.save(s => { s.games++; if (r === 'w') s.won++; s.first = true; logGame(s, { k:'first', lv:6, me:'w', r, m }); mark(s, 'g') }), again:game })
}
function versus(level, me, moves) {
  const L = LEVELS[level], save = h => st.save(s => { s.vsGame = { moves:h, level, me, at:Date.now() } }); backTo = arena
  match({ title:`${LADDER.indexOf(level) + 1}. ${L.name}`, me, level, played:moves, save, hello:me === 'w' ? T.vsWhite : T.vsBlack, win:level !== LADDER.at(-1) ? T.vsWin : T.win,
    result:(r, m) => st.save(s => { tally(s.vs, level, r === me); logGame(s, { k:'vs', lv:level, me, r, m }); mark(s, 'g') }), after:r => offer('vs', LADDER, level, r === me, lv => LEVELS[lv].name, lv => versus(lv, me)), again:() => versus(level, me) })
}
// 함께 두는 사람. g는 이 기기에 진도가 없는 손님이다
let rival = null
const man = k => k !== 'g' && folk.s[k].at && !folk.s[k].off ? folk.s[k] : { name:k === 'g' ? '친구' : '지운 사람', p:'b' }
const rivals = () => [...here().filter(k => k !== who), 'g'], foeOf2 = () => rivals().includes(rival) ? rival : rivals()[0]
const blackOf = g => g?.black ?? (g?.white === 'a' ? 'b' : 'a') // 예전 기록에는 검은 말을 둔 사람이 없다
function duel(white, moves, black = white === who ? foeOf2() : who) {
  const p = { [white]:man(white), [black]:man(black) }, side = { w:white, b:black }; backTo = arena
  match({ title:'둘이서 대결', me:null, played:moves, names:{ w:p[white].name, b:p[black].name }, faces:{ w:p[white].p, b:p[black].p }, hello:T.duelStart,
    save:h => pair.save(s => { s.game = { moves:h, white, black, at:Date.now() } }), result:(r, m) => { pair.save(s => { const k = r === 'd' ? 'd' : side[r]; s[k] = (s[k] ?? 0) + 1; logGame(s, { k:'duel', white, black, r, m }) }); together(white, black) }, again:() => duel(black, null, white) }) // 다음 판은 색을 바꾼다
}
// 폰 싸움. level이 0이면 둘이서
function pawnWar(level, back = arena, white = foeOf2(), black = who) {
  const p = { [white]:man(white), [black]:man(black) }; backTo = back
  const end = g => { const r = W.result(g); if (!r) return null; const me = r.win === 'w'; return { win:r.win, head:r.win === 'd' ? T.pwDraw : !level ? me ? T.pwCream : T.pwBlack : r.how === 'all' ? me ? T.pwWinAll : T.pwLoseAll : me ? T.pwWin : T.pwLose } }
  match({ title:level ? `폰 싸움 ${level}. ${PWNAME[level]}` : '둘이서 폰 싸움', me:level ? 'w' : null, fen:W.START, moves:W.moves, end, think:g => W.think(g, level), hello:T.pwHello, tip:'', save:() => {},
    names:{ w:p[white].name, b:p[black].name }, faces:{ w:p[white].p, b:p[black].p },
    result:(r, m) => { if (level) return st.save(s => { tally(s.pw, level, r === 'w'); logGame(s, { k:'pw', lv:level, me:'w', r, m }); mark(s, 'g') }); pair.save(s => logGame(s, { k:'pw', white, black, r, m })); together(white, black) },
    after:r => level ? offer('pw', PAWNS, level, r === 'w', n => PWNAME[n], n => pawnWar(n, back)) : [], again:() => pawnWar(level, back, black, white) })
}
let color = 'w'
function arena(quiet) {
  view = 'arena'; const two = [who, foeOf2()], D = pair.s, v = st.s.vsGame, on = v?.moves?.length ? v : null, best = rec('vs', LADDER), pawn = rec('pw', PAWNS)
  page(`<div class="bar"><button type="button" class="btn" data-go="map">지도로</button><div class="lv"><h1>${T.arena}</h1></div><div class="snds">${soundBtns()}</div></div>
    <section class="duel"><div class="vs">${two.map(k => `<div>${piece('w', man(k).p)}<b>${esc(man(k).name)}</b><small>${D[k] ?? 0}번 이김</small></div>`).join('<i>대</i>')}</div><div><h2>둘이서 대결</h2><p>한 화면에서 번갈아 두어요. 크림색 말이 먼저 움직여요.${D.d ? ` 비긴 판은 ${D.d}번이에요.` : ''}</p><div class="row">${D.game?.moves?.length ? '<button type="button" class="btn main" data-duel="go">이어서 하기</button>' : ''}${two.map(k => `<button type="button" class="btn" data-duel="${k}">${josa(esc(man(k).name), '이', '가')} 크림색</button>`).join('')}${rivals().length > 1 ? '<button type="button" class="btn" data-rival>상대 바꾸기</button>' : ''}</div></div></section>
    <section class="duel pw"><div class="vs">${piece('w', 'p')}<i>대</i>${piece('b', 'p')}</div><div><h2>폰 싸움</h2><p>폰만 가지고 겨뤄요. 폰을 먼저 끝줄에 보내면 이겨요. 폰만 배웠어도 할 수 있어요.</p><div class="row">${PAWNS.map(n => { const r = st.s.pw[n]; return `<button type="button" class="btn ${n === pawn ? 'main' : ''}" data-pw="${n}">${n}. ${PWNAME[n]}<small>${r ? `${r.g}판 중 ${r.w}번 이김` : n === pawn ? '추천' : '아직'}</small></button>` }).join('')}<button type="button" class="btn" data-pw="two">둘이서<small>번갈아 두기</small></button></div></div></section>
    <section><div class="st"><h2>컴퓨터와 대전</h2><div class="seg" role="group" aria-label="내 말 색깔"><button type="button" data-color="w" aria-pressed="${color === 'w'}">나는 크림색 (먼저)</button><button type="button" data-color="b" aria-pressed="${color === 'b'}">나는 검은색 (나중)</button></div>${on ? `<button type="button" class="btn small main" data-vs="go">${LEVELS[on.level].name} 이어서 하기</button>` : ''}</div>
    <div class="grid lad">${LADDER.map((id, i) => { const L = LEVELS[id], r = st.s.vs[id]; return `<button type="button" class="cell ${(i + (i > 5)) % 2 ? 'd' : ''} ${id === best ? 'next' : ''}" data-vs="${id}">${id === best ? '<i>추천</i>' : ''}${piece(color === 'w' ? 'b' : 'w', L.p)}<span><b>${i + 1}. ${L.name}</b><br><small>${L.about}<br>${r ? `${r.g}판 중 ${r.w}번 이김` : '아직 안 겨뤄 봤어요'}</small></span></button>` }).join('')}</div></section>${foot()}`)
  if (quiet !== true) { scrollTo(0, 0); say(T.arena) }
}
async function arenaTap(d) {
  if (d.color) { color = d.color; return arena(true) }
  if (d.vs === 'go') { const v = st.s.vsGame; return versus(v.level, v.me, v.moves) }
  if (d.duel === 'go') return duel(pair.s.game.white, pair.s.game.moves, blackOf(pair.s.game))
  const old = d.vs ? st.s.vsGame : pair.s.game
  if (old?.moves?.length && !await ask('두던 대국이 있어요. 지우고 새로 시작할까요?', '새로 시작', '그만두기')) return
  d.vs ? versus(+d.vs, color) : duel(d.duel)
}
/* 묘수풀이: 10단계, 단계마다 10문제 */
let plv = 0
const pid = (l, i) => `${l + 1}-${i + 1}`, pzOf = (l, i) => st.s.pz[pid(l, i)] ?? 0
const pzCount = (l, s = st) => LV[l].list.filter((_, i) => s.s.pz[pid(l, i)]).length
const pzNext = () => { for (let l = 0; l < 10; l++) for (let i = 0; i < 10; i++) if (!pzOf(l, i)) return [l, i]; return null }
function puzzles(quiet) {
  view = 'puzzles'; const nx = pzNext(), all = LV.reduce((a, _, l) => a + pzCount(l), 0); warm('puzzle')
  page(`<div class="bar"><button type="button" class="btn" data-go="map">지도로</button><div class="lv"><h1>묘수풀이</h1><p>정해진 수 안에 말을 잡거나 체크메이트하는 문제예요. 100문제 중 ${all}개를 풀었어요.</p></div>${nx ? `<button type="button" class="btn main" data-pz="${nx.join()}">${all ? '이어서 풀기' : '시작하기'}</button>` : ''}<div class="snds">${soundBtns()}</div></div>
    <div class="grid g5 pzs">${LV.map((L, l) => { const n = pzCount(l); return `<button type="button" class="cell ${(l + (l > 4)) % 2 ? 'd' : ''} ${nx?.[0] === l ? 'next' : ''}" data-pl="${l}">${n === 10 ? '<i>완료</i>' : ''}${piece(l % 2 ? 'b' : 'w', L.p)}<span><b>${l + 1}. ${L.name}</b><br><small>10문제 중 ${n}개</small></span></button>` }).join('')}</div>${foot()}`)
  if (quiet !== true) { scrollTo(0, 0); say(P.hello) }
}
function puzzleLevel(l, quiet) {
  view = 'plevel'; plv = l; const L = LV[l], first = L.list.findIndex((_, i) => !pzOf(l, i))
  page(`<div class="bar"><button type="button" class="btn" data-go="puzzles">단계 고르기</button><div class="lv"><h1>${l + 1}단계. ${L.name}</h1><p>${L.tip}</p></div><div class="snds">${soundBtns()}</div></div>
    <div class="grid g5 nums">${L.list.map((_, i) => { const p = puzzle(l, i), v = pzOf(l, i); return `<button type="button" class="cell ${(i + (i > 4)) % 2 ? 'd' : ''} ${i === first ? 'next' : ''}" data-pz="${l},${i}">${v ? `<i>${v > 1 ? '한 번에!' : '풀었어요'}</i>` : ''}${piece('b', p.goal || 'k')}<span><b>${i + 1}번</b><br><small>${p.goal ? `${NUM[p.n]} 수에 ${NAME[p.goal]} 잡기` : `${NUM[p.n]} 수 체크메이트`}</small></span></button>` }).join('')}</div>${foot()}`)
  if (quiet !== true) { scrollTo(0, 0); say(L.tip) }
}
function solvePuzzle(l, i) {
  warm('puzzle'); show(`${l + 1}단계 ${LV[l].name}`, 'forest'); $('where').insertAdjacentHTML('beforeend', `<span class="slim">, ${i + 1}번</span>`); sess = null; backTo = () => puzzleLevel(l); bar(i / 10)
  const p = puzzle(l, i), q = askOf(p), my = ++turn, live = () => my === turn, L = LV[l]
  const oops = () => { if (!noted) { noted = true; st.save(s => missed(s, 'p' + pid(l, i))) } }
  let g, net, n, tries = 0, helped = false, noted = false, busy = false, over = false
  lean(.12); board.flip?.(false)
  const paint = m => { board.set(g.fen()); board.cls('last', m ? [m.from, m.to] : []); board.cls('chk', g.isCheck() ? [kingSq(g)] : []); if (g.isCheck()) board.shake?.(kingSq(g)) }
  const begin = snap => { g = E.load(p.fen); net = 0; n = p.n; busy = over = false; board.clear(); board.set(p.fen, snap); left(); lockTap() }
  const left = () => { $('left').textContent = `남은 내 차례: ${n}번` }
  const lockTap = () => { board.legal = s => over || busy || board.moving ? [] : [...new Set(g.moves({ square:s, verbose:true }).map(m => m.to))] }
  const fb = (ok, head, text = '') => { $('fb').innerHTML = `<div class="fb ${ok ? 'y' : 'n'}"><b>${head}</b>${text}</div>` }
  $('panel').innerHTML = `<div class="top2"><div class="kind">${i + 1}번 문제 (전체 10)</div><button type="button" class="hear" id="hear">다시 듣기</button></div><h2>${q}</h2><p>나는 크림색이에요. 내가 움직이는 횟수만 세요.${p.goal ? ' 잡으면서 더 크게 잃으면 안 돼요.' : ''}</p><p id="left" class="left"></p><div id="fb"></div><div class="row" id="acts"></div>`
  $('panel').scrollTop = 0; $('hear').onclick = () => say(q); say(q)
  const acts = end => {
    $('acts').innerHTML = `${end ? `<button type="button" class="btn main" id="nx">${i < 9 ? '다음 문제' : '단계로 돌아가기'}</button><button type="button" class="btn" id="re">다시 풀기</button>` : '<button type="button" class="btn" id="hint">힌트</button><button type="button" class="btn" id="ans">정답 보기</button><button type="button" class="btn" id="re">처음부터</button>'}`
    $('re').onclick = () => solvePuzzle(l, i)
    if (end) { $('nx').onclick = () => i < 9 ? solvePuzzle(l, i + 1) : puzzleLevel(l); $('nx').scrollIntoView({ block:'nearest' }); return }
    $('hint').onclick = () => { if (busy || over) return; const a = best(); helped = true; oops(); board.cls('mark', [a.from]); say(P.hint); fb(true, '힌트', P.hint) }
    $('ans').onclick = demo
  }
  const best = () => n === p.n ? p.key : S.answer(g.fen(), p, n, net)
  // 내 수를 두고, 목표를 이루었는지 알려 준다
  const play = mv => { const f = g.fen(), won = S.reached(f, p, net, mv), r = S.tryMove(f, p, 1, net, mv), m = g.move(mv); net += r.got; board.cls('mark', []); board.arrows([]); paint(m); return won || g.isCheckmate() }
  const foe = () => { n--; const d = S.defend(g.fen(), p, n, net), m = g.move(d); net -= d.got; paint(m); left() }
  async function demo() { // 정답을 처음부터 차례로 보여 준다
    if (busy && !over) return; if (!over) oops(); helped = true; turn = my; begin(true); busy = true; $('acts').innerHTML = ''; fb(true, '정답 보기', P.show); say(P.show)
    const wait = ms => new Promise(r => { timer = setTimeout(r, ms) }); await wait(1800)
    for (;;) { if (!live()) return; const a = best(); board.arrows([a.from + a.to]); await wait(1100); if (!live()) return; const won = play(a); await settled(); await wait(700); if (!live()) return; if (won) break; foe(); await settled(); await wait(600) }
    over = true; fb(true, '정답이에요', `${L.done} ${P.shown}`); say(L.done, P.shown); acts(true)
  }
  moveFn = async (a, b) => {
    const pr = await promotion(g, a, b); if (pr === null || !live() || busy || over) return
    const mv = { from:a, to:b, promotion:pr }, f = g.fen(), was = net, k = p.key
    const ok = n === 3 ? a === k.from && b === k.to && pr === k.promotion : S.tryMove(f, p, n, net, mv).ok
    busy = true; const before = E.load(f), won = play(mv), hit = g.history({ verbose:true }).at(-1)
    await settled(); if (!live()) return
    if (ok && won) {
      over = true; const clean = !tries && !helped, id = pid(l, i); st.save(s => { s.pz[id] = Math.max(s.pz[id] ?? 0, clean ? 2 : 1); if (clean) solved(s, 'p' + id); mark(s, 'p') })
      const h = praise(), more = cheerRow(clean || !tries), end = LV[l].list.every((_, j) => pzOf(l, j)); fb(true, h, `${L.done} ${more} ${end ? P.end : ''}`); sfx(end ? 'win' : 'right'); board.cheer?.(b); bar((i + 1) / 10); say(h, L.done, more, end && P.end); return acts(true)
    }
    if (ok) { fb(true, '좋아요!', '상대가 생각하고 있어요.'); sfx('star'); timer = setTimeout(async () => { if (!live()) return; foe(); await settled(); if (!live()) return; busy = false; fb(true, '좋아요!', '상대가 움직였어요. 이제 어떻게 할까요?'); say(P.go) }, 350); return }
    tries++; oops(); let text = P.no, arrow
    if (p.goal && hit.captured === p.goal) text = P.loss; else if (!p.goal && n === 1) { const r = refute({ test:'mate' }, hit, g, before); text = r.text; arrow = r.arrow }
    sfx('wrong'); if (arrow) board.arrows([arrow]); const h = one(T.again); fb(false, h, text); say(h, text)
    timer = setTimeout(() => { if (!live()) return; g = E.load(f); net = was; board.arrows([]); board.set(f); board.cls('last', []); board.cls('chk', g.isCheck() ? [kingSq(g)] : []); busy = false; if (tries > 1) $('hint')?.classList.add('main') }, 2300)
  }
  tapFn = null; begin(true); acts(false)
}
// 3D를 쓸 수 없는 기기에서는 평면 판으로 연다
try { const m = await import('./models.js'); m.portraits(); pics = m.pics; Board = (await import('./board3d.js')).Board }
catch (e) { console.warn('3D를 쓸 수 없어 평면 판으로 엽니다', e); pics = {}; Board = (await import('./board2d.js')).Board }
// 방향키로 판의 칸을 옮겨 다닌다. Tab은 판에 한 번만 멈춘다
document.addEventListener('keydown', e => {
  const s = e.target.dataset?.s, v = { ArrowUp:[0, 1], ArrowDown:[0, -1], ArrowLeft:[-1, 0], ArrowRight:[1, 0] }[e.key]; if (!s || !v) return
  const r = board.dir === -1 ? -1 : 1, x = 'abcdefgh'.indexOf(s[0]) + v[0] * r, y = +s[1] + v[1] * r, b = document.querySelector(`#board [data-s="${'abcdefgh'[x]}${y}"]`)
  e.preventDefault(); if (b) b.focus()
})
document.addEventListener('focusin', e => { if (e.target.dataset?.s) document.querySelectorAll('#board [data-s]').forEach(b => { b.tabIndex = b === e.target ? 0 : -1 }) })
enter(); warm('common')
