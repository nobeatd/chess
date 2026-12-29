import { pack, unpack } from './carry.js'
import { canFull, isFull, toggleFull } from './full.js'
import { LESSONS, STAGES } from './lessons.js'
import { MATES } from './mates.js'
import * as E from './engine.js'
import { piece as flatPiece, NAME } from './pieces.js'
import { Store, read, write, merge, blank, people0, mergePeople, duel0, mergeDuel, missed, solved, logGame, today, mark as mark0 } from './store.js'
import * as W from './pawns.js'
import { L as T, stepSay } from './lines.js'
import { say, sfx, hush, sound, toggle, warm } from './sound.js'
import { LV, puzzle, ask as askOf, P, NUM } from './puzzles.js'
import * as D from './daily.js'
import * as G from './gifts.js'
import * as S from './solve.js'
import { first as wasIn, signIn, signOut } from './cloud.js'
import { MOBS, mobsHTML, face } from './mobs.js'
import { order, stageOf, stops, mapHTML, fit, stroll } from './map.js'

const $ = id => document.getElementById(id)
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 44032) % 28 ? a : b)
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`)
let view = 'who', who = null, land = 0, sess = null, board, timer, Board, pics = {}, turn = 0
// 한 사람이 쓰는 앱이다. 예전에 두 사람이 쓰던 자리(a, b) 가운데 내 자리를 골라 쓰고, 다른 자리의 기록은 지우지 않고 둔다
const redraw = () => { if (Board) view === 'who' ? 0 : view === 'book' ? book(true) : view === 'map' ? home(true) : view === 'land' ? landView(land, true) : view === 'arena' ? arena(true) : view === 'puzzles' ? puzzles(true) : view === 'plevel' && puzzleLevel(plv, true) }
const folk = new Store('chess-daily-people', 'people', mergePeople, people0, redraw)
const both = { a:new Store('chess-daily-v1', 'progress', merge, blank, redraw), b:new Store('chess-daily-v1-kid', 'progress-kid', merge, blank, redraw) }
const pair = new Store('chess-daily-duel', 'duel', mergeDuel, duel0, redraw)
let st = both.b
const ME = 'chess-daily-me', other = () => who === 'a' ? 'b' : 'a'
const fam = k => k === who || folk.s[k].at ? folk.s[k].name : '가족' // 함께 두는 가족의 이름
// 연습한 것을 적고, 오늘의 모험이 끝났는지 살핀다
const mark = (s, k) => { mark0(s, k); queueMicrotask(check) }
const SESS = () => 'chess-daily-session' + (who === 'b' ? '-kid' : '') + (sess?.id === 'rv' ? '-rv' : '')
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
// 새 레슨은 하루 두 개까지 권한다. 더 하고 싶으면 막지 않는다
const LIMIT = 2, isLesson = id => LESSONS.some(l => l.id === id), newToday = () => Object.values(st.s.lessons).filter(v => v.on && today(new Date(v.on)) === today()).length
async function onward(id) {
  if (!isLesson(id) || done(id) || newToday() < LIMIT || !pzNext()) return start(id)
  const a = await ask('오늘 레슨을 두 개 했어요. 이제 배운 것을 써 볼까요?', '묘수풀이 하기', '레슨 더 하기', true); if (a != null) a ? solvePuzzle(...pzNext()) : start(id)
}
// 앞 순서를 남기고 뒤의 것을 고르면, 앞은 건너뛸지 이것만 해 볼지 묻는다
async function jump(id) {
  const before = order.slice(0, order.indexOf(id)).filter(k => !past(k)); if (!before.length) return onward(id)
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
const page = html => { scene(view === 'land' ? sceneOf(land) : view === 'arena' ? 'castle' : view === 'puzzles' || view === 'plevel' ? 'forest' : view === 'who' || view === 'book' ? 'plain' : 'village'); clearTimeout(timer); turn++; hush(); $('play').hidden = true; $('home').hidden = false; $('home').className = view === 'map' ? 'full' : ''; $('home').style.height = ''; $('home').innerHTML = html }
const foot = () => `<p class="foot">${st.where === 'account' ? '진도가 서버에 저장돼요. 다른 기기에서도 이어서 할 수 있어요.' : '진도가 지금은 이 기기에만 저장돼요.'} 목소리는 컴퓨터로 만든 음성이에요.</p>`

/* 들어오기: 내 자리를 찾고, 처음이면 이름을 묻는다. 이름은 이 기기에만 저장한다 */
const used = s => LESSONS.some(l => done(l.id, s)) || s.s.log.length || Object.keys(s.s.pz).length || Object.keys(s.s.skip).length || s.s.first
const opened = new Promise(res => { const o = $('open'), b = $('start'); !o || o.classList.contains('bye') ? res() : b.addEventListener('click', () => setTimeout(res, 60)) }) // START를 누른 뒤
const CLOUD = document.body.dataset.cloud === '1' // 서버에 저장하는 주소. 쓰는 사람은 늘 b 자리 하나다
async function enter() {
  if (CLOUD) return fromServer()
  const me = read(ME)
  if (me) { who = me; st = both[me]; home(true); await opened; return home() }
  const old = both.a.s && used(both.a)
  if (!old) return named('b')
  view = 'who'
  page(`<div class="who"><h1>처음 배우는 체스</h1><p>어느 기록으로 이어서 할까요?</p><div class="cards">${['a','b'].map(k => { const p = folk.s[k], s = both[k], u = used(s)
    return `<div class="card c${k}"><button type="button" class="pickme" data-me="${k}">${piece('w', p.p)}<b>${u ? esc(p.name) : '새로 시작'}</b><small>${u ? `레슨 30개 중 ${LESSONS.filter(l => done(l.id, s)).length}개 완료` : '처음부터 배워요'}</small></button></div>` }).join('')}</div><p class="foot">이제 한 사람이 쓰는 앱이에요. 고르지 않은 기록도 지우지 않아요.</p></div>`)
  $('home').querySelectorAll('[data-me]').forEach(b => { b.onclick = () => named(b.dataset.me) })
}
// 로그인은 기기마다 어른이 한 번만 한다. 비밀번호는 앱에 적어 두지 않는다
const WHY = { 'auth/invalid-credential':'이메일이나 비밀번호가 맞지 않아요.', 'auth/invalid-email':'이메일 주소를 다시 확인해 주세요.', 'auth/user-disabled':'이 계정은 지금 쓸 수 없어요.', 'auth/too-many-requests':'여러 번 틀려서 잠시 막혔어요. 조금 뒤에 다시 해 주세요.', 'auth/network-request-failed':'인터넷에 이어지지 않아요. 연결을 확인해 주세요.' }
function login() {
  return new Promise(res => {
    page(`<form class="who hi login"><h1>매일 체스 모험</h1><p>어른이 한 번만 로그인해 주세요</p><section><label class="nm">이메일 <input id="em" type="email" autocomplete="username" autocapitalize="off" spellcheck="false" required></label><label class="nm">비밀번호 <input id="pw" type="password" autocomplete="current-password" required></label><p id="lgmsg" role="alert"></p><button class="btn main">로그인</button></section><p class="foot">이 기기에서는 다음부터 바로 열려요.</p>${folk.s.b.at ? '<p class="carry"><button type="button" class="btn small" data-later>로그인하지 않고 하기</button></p>' : ''}</form>`)
    const f = $('home').firstChild, b = f.querySelector('.main'); let busy = false
    f.onclick = e => { if (e.target.closest('[data-later]')) res(false) }
    f.onsubmit = async e => { e.preventDefault(); if (busy) return; busy = b.disabled = true; $('lgmsg').textContent = '로그인하고 있어요.'
      try { await signIn($('em').value.trim(), $('pw').value); document.activeElement?.blur(); res(true) } catch (x) { $('lgmsg').textContent = WHY[x?.code] ?? '로그인하지 못했어요. 조금 뒤에 다시 해 주세요.'; busy = b.disabled = false } }
  })
}
// 아직 보내지 못한 기록이 있으면 로그아웃하지 않는다. 로그아웃하면 이 기기의 기록은 지우고 서버의 것만 남긴다
async function leave() {
  if (!await ask('이 기기에서 로그아웃할까요?', '로그아웃', '그만두기')) return
  const all = [folk, both.a, both.b, pair]; for (let i = 0; i < 20 && !all.every(s => s.safe); i++) { all.forEach(s => s.push()); await new Promise(r => setTimeout(r, 300)) }
  if (!all.every(s => s.safe)) return void await ask('아직 서버에 보내지 못한 기록이 있어요. 인터넷을 확인하고 다시 해 주세요.', '알겠어요', '닫기')
  await signOut()
}
// 서버의 기록을 먼저 받은 뒤에 시작한다. 받기 전에 시작하면 새 기기에서 빈 기록이 보인다
let logged = false
async function fromServer() {
  who = 'b'; st = both.b; view = 'who'
  page('<div class="who"><h1>매일 체스 모험</h1><p>기록을 불러오고 있어요.</p></div>')
  const known = !!folk.s.b.at, wait = ms => new Promise(r => setTimeout(r, ms, false))
  if (!await Promise.race([wasIn, wait(12000)]) && !logged) { await opened; if (!await login()) { home(); return }; logged = true; page('<div class="who"><h1>매일 체스 모험</h1><p>기록을 불러오고 있어요.</p></div>') }
  const ok = await Promise.race([Promise.all([st.linked, folk.linked]).then(r => r.every(Boolean)), wait(known ? 8000 : 25000)]) // 쓰던 기기면 인터넷이 없어도 곧 시작한다
  if (!folk.s.b.at) {
    if (ok) return named('b')
    page('<div class="who"><h1>매일 체스 모험</h1><p>기록을 불러오지 못했어요.</p><section class="card0"><p>인터넷이 되는지 확인해 주세요.</p><button type="button" class="btn main" data-again>다시 불러오기</button></section></div>')
    $('home').querySelector('[data-again]').onclick = () => location.reload(); return
  }
  home(true); await opened; home()
}
async function named(k) {
  who = k; st = both[k]; const go = () => { write(ME, k); home() }
  if (folk.s[k].at) return go()
  view = 'who'; let p = folk.s[k].p
  page(`<form class="who hi"><h1>매일 체스 모험</h1><p>이름을 쓰고, 내 말을 골라 주세요</p><section><label class="nm">이름 <input id="nm" maxlength="8" autocomplete="off" required></label><div class="promo six">${['k','q','r','b','n','p'].map(t => `<button type="button" data-av="${t}" aria-pressed="${t === p}">${piece('w', t)}${NAME[t]}</button>`).join('')}</div><button class="btn main">시작하기</button></section><p class="carry"><button type="button" class="btn small" data-carry>전에 하던 진도 가져오기</button></p></form>`)
  const f = $('home').firstChild
  f.onclick = e => { const a = e.target.closest('[data-av]'); if (a) { p = a.dataset.av; f.querySelectorAll('[data-av]').forEach(b => b.setAttribute('aria-pressed', b === a)) } }
  f.onsubmit = e => { e.preventDefault(); const name = $('nm').value.trim(); if (!name) return $('nm').focus(); document.activeElement?.blur(); folk.save(s => { s[k] = { name, p, at:Date.now() } }); go() }
  await opened; if (view === 'who' && who === k) say(T.day.name)
}
// 진도를 코드로 꺼내거나 받는다. 복사는 누른 순간에 해야 하므로 코드를 미리 만들어 둔다
async function carry() {
  const d = $('ask'), code = await pack({ me:who, a:both.a.s, b:both.b.s, folk:folk.s, pair:pair.s })
  d.innerHTML = `<h2>진도 옮기기</h2><div class="carrybox"><section><h3>1. 옮길 기기에서</h3><p>이름과 진도를 코드로 복사해요. 메모 앱 같은 곳에 붙여 두면 기록을 지킬 수 있어요.</p><textarea id="mycode" readonly rows="2" aria-label="내 진도 코드"></textarea><button type="button" class="btn main" data-copy>코드 복사하기</button></section><section><h3>2. 새 기기나 새 앱에서</h3><p>복사한 코드를 여기에 붙여 넣어요. 지금 있는 진도와 합쳐요.</p><textarea id="incode" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="CHESS로 시작하는 코드" aria-label="가져올 코드"></textarea><button type="button" class="btn" data-take>진도 가져오기</button></section></div><p id="carrymsg" role="status"></p><div class="row"><button type="button" class="btn" data-no>닫기</button></div>`
  $('mycode').value = code; const msg = (t, ok) => { $('carrymsg').className = ok ? 'yes' : 'no'; $('carrymsg').textContent = t; $('carrymsg').scrollIntoView({ block:'nearest' }) }
  const bring = (got, k) => { // 어느 자리에서 왔든 내 자리(b)에 합친다
    $('carrymsg').onclick = null; both.b.take(got[k]); if (got.folk[k]?.at) folk.take({ b:got.folk[k] }); if (k === 'b') pair.take(got.pair)
    d.onclose = () => enter(); sfx('right'); $('incode').value = ''
    msg(`가져왔어요! 지금은 레슨 ${LESSONS.filter(l => done(l.id, both.b)).length}개, 묘수풀이 ${Object.keys(both.b.s.pz).length}개예요.`, true)
  }
  d.onclose = null
  d.onclick = async e => {
    if (e.target.closest('[data-no]')) return d.close()
    if (e.target.closest('[data-copy]')) {
      const box = $('mycode'), done = () => { write(KEPT, today()); d.onclose = () => { if (view === 'book') book(true) }; msg('복사했어요. 메모에 붙여 두거나, 새 앱의 2번 칸에 붙여 넣으세요.', true) }
      try { await navigator.clipboard.writeText(code); done() } catch { box.focus(); box.setSelectionRange(0, code.length); let ok = false; try { ok = document.execCommand('copy') } catch {} ok ? done() : msg('위의 코드를 길게 눌러 모두 고른 뒤 복사해 주세요.') }
    }
    if (e.target.closest('[data-take]')) {
      const got = await unpack($('incode').value); if (!got) return msg('코드가 맞지 않아요. 처음부터 끝까지 모두 복사했는지 확인해 주세요.')
      const has = ['a','b','c','f'].filter(k => got[k] && Object.keys({ ...got[k].lessons, ...got[k].pz, ...got[k].skip, ...got[k].days }).length + got[k].log.length)
      if (!has.length) return msg('이 코드에는 진도가 들어 있지 않아요.')
      if (!got.me && has.length > 1) { // 여럿이 쓰던 기록이면 누구 것인지 고른다. 다른 사람의 기록은 가져오지 않는다
        msg('누구의 진도를 가져올까요?', true); $('carrymsg').insertAdjacentHTML('beforeend', `<span class="row">${has.map(k => `<button type="button" class="btn small" data-from="${k}">${esc(got.folk[k]?.name ?? k)}</button>`).join('')}</span>`)
        $('carrymsg').onclick = x => { const b = x.target.closest('[data-from]'); if (b) bring(got, b.dataset.from) }; return
      }
      bring(got, got.me && has.includes(got.me) ? got.me : has[0])
    }
  }
  d.showModal()
}
function edit(k, after) {
  const d = $('ask'), me = { ...folk.s[k], name:fam(k) }; let p = me.p
  d.innerHTML = `<h2>이름과 말을 골라 주세요</h2><label class="nm">이름 <input id="nm" maxlength="8" value="${esc(me.name)}" autocomplete="off"></label><div class="promo six">${['k','q','r','b','n','p'].map(t => `<button type="button" data-av="${t}" aria-pressed="${t === p}">${piece('w', t)}${NAME[t]}</button>`).join('')}</div><div class="row"><button type="button" class="btn main" data-ok>저장</button><button type="button" class="btn" data-no>그만두기</button></div>`
  d.onclose = null
  d.onclick = e => {
    const a = e.target.closest('[data-av]'); if (a) { p = a.dataset.av; d.querySelectorAll('[data-av]').forEach(b => b.setAttribute('aria-pressed', b === a)) }
    if (e.target.closest('[data-no]')) d.close()
    if (e.target.closest('[data-ok]')) { const name = $('nm').value.trim() || me.name; folk.save(s => { s[k] = { name, p, at:Date.now() } }); d.close(); after() }
  }
  d.showModal()
}

/* 여행 지도 */
const refit = () => { if (view === 'map') fit($('home')) }, look = new ResizeObserver(refit); addEventListener('resize', refit)
// 건너뛴 길의 몬스터는 깨어 있다. 레슨이나 시험을 마쳐야 물리친 것이다
const beaten = m => !!order[m.gate] && fin(order[m.gate]), mobKey = () => 'chess-daily-mobs-' + who
// 새로 물리친 몬스터를 차례로 넘어뜨린다
const topple = async list => { for (const i of list) { const el = document.querySelector(`[data-mob="${i}"]`); if (!el) return; el.classList.add('pow'); sfx('smash'); el.firstChild.classList.add('beat'); await new Promise(r => setTimeout(r, 420)) } }
function meet(i) {
  const m = MOBS[i], id = order[m.gate], win = beaten(m), sk = !win && past(id), d = $('ask')
  d.innerHTML = `<div class="meet">${face(i, win)}<div><h2>${m.name}</h2><p>${win ? '으악, 내가 졌다! 이제 지나가도 좋아.' : sk ? '어디 갔었어? 나랑 아직 안 겨뤘잖아!' : m.hi}</p><p class="how">${win ? '벌써 물리친 몬스터예요.' : sk ? `건너뛴 길이에요. 돌아와서 <b>${nameOf(id)}</b>${josa(nameOf(id), '을', '를').slice(nameOf(id).length)} 끝내면 물리칠 수 있어요.` : id ? `<b>${nameOf(id)}</b>${josa(nameOf(id), '을', '를').slice(nameOf(id).length)} 끝내면 물리칠 수 있어요.` : '아직 준비 중인 땅에 있어요. 나중에 만나요!'}</p></div></div><div class="row">${id ? `<button type="button" class="btn main" data-fight>${win ? '다시 하기' : '도전하기'}</button>` : ''}<button type="button" class="btn" data-no>닫기</button></div>`
  d.onclose = null; d.onclick = e => { const go = e.target.closest('[data-fight]'); if (go || e.target.closest('[data-no]')) d.close(); if (go) jump(id) }
  sfx(win ? 'tap' : 'whoosh'); d.showModal()
}
const seen = () => 'chess-daily-seen-' + who
function home(quiet) {
  view = 'map'; sess = null
  const pl = planNow(), next = nextOf(st), pos = { [who]:posOf(st) }, now = Math.min(stageOf(next), 5), me = folk.s[who], cnt = LESSONS.filter(l => done(l.id)).length, saved = read(SESS())
  const skn = LESSONS.filter(l => !done(l.id) && past(l.id)).length
  const beat = MOBS.map(beaten), met = read(mobKey()) ?? [], fresh = quiet ? [] : beat.flatMap((b, i) => b && !met.includes(i) ? [i] : []), ahead = MOBS.findIndex((m, i) => !beat[i] && m.gate >= pos[who]), foe = ahead < 0 ? beat.indexOf(false) : ahead, rank = STAGES[Math.min(5, STAGES.filter((_, n) => order.every(id => stageOf(id) !== n || fin(id))).length)].rank, back = next ? null : order.find(id => !fin(id))
  const full = STAGES.map((_, n) => n).map(n => order.filter(id => stageOf(id) === n).every(id => past(id)) && (order.some(id => stageOf(id) === n && !fin(id)) ? '건너뛰었어요' : '모두 끝냈어요'))
  const go = `${next ? `<button type="button" class="btn main" data-go="${next}">${saved?.id === next || next === 'game' && st.s.game ? '이어서 하기' : next === 'board' ? '출발하기' : '다음: ' + nameOf(next)}</button>` : back ? `<button type="button" class="btn main" data-go="${back}">남은 길: ${nameOf(back)}</button>` : ''}`
  page(`<div class="bar"><button type="button" class="meb" data-go="book">${piece('w', me.p)}<b>${esc(me.name)}</b><small>기록장</small></button>
    <div class="lv"><h1><span class="wide">지금 </span>${now}단계, ${rank}</h1><div class="segs" aria-hidden="true">${STAGES.map((s, i) => { const ids = order.filter(id => stageOf(id) === i), k = s.ready ? ids.filter(id => fin(id)).length / ids.length : 0; return `<i class="${i === now ? 'on' : ''}"><u style="width:${k * 100}%"></u></i>` }).join('')}</div><p>레슨 ${cnt}/30<span class="wide"> 완료${skn ? `, ${skn}개 건너뜀` : ''}. 남은 단계 ${5 - now}개. 물리친 몬스터</span><span class="slim">, 몬스터</span> ${beat.filter(Boolean).length}/${MOBS.length}</p></div>
    ${go}<div class="snds">${soundBtns()}</div></div>
    ${mapHTML({ pics, people:folk.s, pos, who, now, done:full, mobs:mobsHTML(beat.map((b, i) => b && !fresh.includes(i)), foe) })}<div class="modes"><div class="go2">${go}</div>${dayBtn()}<button type="button" class="btn" data-go="puzzles">${piece('w', 'q')}<span><b>묘수풀이</b><small>100문제 중 ${LV.reduce((a, _, l) => a + pzCount(l), 0)}개</small></span></button><button type="button" class="btn vsb" data-go="arena">${piece('b', 'n')}<span><b>대결하기</b><small>폰 싸움, 가족, 컴퓨터</small></span></button></div>`)
  const el = document.querySelector('.me.on'), was = read(seen()) ?? 0, box = document.querySelector('.mapbox')
  const left = fit($('home')); box.scrollLeft = left + el.offsetLeft - box.clientWidth / 2; look.disconnect(); look.observe(document.querySelector('.bar')); look.observe(document.querySelector('.modes'))
  if (phone.matches && !quiet) scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - innerHeight * .55))
  if (pos[who] > was && !quiet) { sfx('star'); stroll(el, was, pos[who], () => fresh.length || sfx('right')) }
  if (fresh.length) setTimeout(() => topple(fresh), pos[who] > was ? 900 : 300); if (!quiet) write(mobKey(), beat.flatMap((b, i) => b ? [i] : []))
  write(seen(), pos[who])
  if (!quiet) { if (fresh.length || pl.seen && !D.owed(st.s).length) say(fresh.length ? T.mob : T.map); greet(fresh.length ? 1900 + fresh.length * 420 : pos[who] > was ? 1900 : 600) }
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
  if ('carry' in d) carry(); else if ('leave' in d) leave(); else if ('day' in d) dayView(); else if (d.mob) meet(+d.mob); else if (d.edit) edit(d.edit, () => view === 'book' ? book(true) : arena(true)); else if (d.use) equip(d.use); else if (d.mon) { bookMonth = d.mon; book(true) } else if (d.land) landView(+d.land); else if (d.duel || d.vs || d.color) arenaTap(d); else if (d.pl) puzzleLevel(+d.pl); else if (d.pz) solvePuzzle(...d.pz.split(',').map(Number)); else if (d.pw) pawnWar(d.pw === 'two' ? 0 : +d.pw); else if (d.go === 'pw') pawnWar(rec('pw', PAWNS), () => landView(0)); else if (d.go === 'puzzles') puzzles(); else if (d.go === 'arena') arena()
  else if (d.go === 'book') book(); else if (d.go === 'map') home(); else if (d.go) jump(d.go)
})
$('back').addEventListener('click', () => sess?.id === 'rv' ? home() : sess ? landView(stageOf(sess.id)) : backTo())

function show(title, sc = 'castle') {
  scene(sc)
  view = 'play'; clearTimeout(timer); turn++; hush(); $('play').querySelector('.snds').innerHTML = soundBtns(); $('home').hidden = true; $('play').hidden = false; $('where').textContent = title; scrollTo(0, 0)
  if (!board) {
    board = new Board($('board'), { tap:s => tapFn?.(s), move:(a, b) => moveFn?.(a, b) })
    if (board.view) { board.view(read(TOP) ? 1 : phone.matches ? .36 : 0, true); $('top').hidden = false } else $('board').classList.add('flat')
    topName()
  }
  const u = st.s.use, c = u.board ? G.BOARDS[+u.board.slice(1)] : G.PLAIN; board.mine = 'w'; board.arm = u.toy ? +u.toy.slice(1) : null; board.skin(c.lt, c.dk) // 선물로 꾸미기
}
let tilt = 0; const lean = v => { tilt = v; board.view?.(read(TOP) ? 1 : phone.matches ? Math.max(v, .36) : v) } // 칸을 고르는 문제에서는 판을 조금 세워 뒤 칸이 덜 가려지게 한다
const TOP = 'chess-daily-top', topName = () => { $('top').textContent = read(TOP) ? '비스듬히 보기' : '위에서 보기' }
$('top').addEventListener('click', () => { write(TOP, !read(TOP)); lean(tilt); topName() })
phone.addEventListener('change', () => { if (board) lean(tilt) })
// 휴대폰에서는 글 칸이 낮으니, 맞고 틀린 결과가 나오면 보이는 곳까지 올려 준다
new MutationObserver(l => { const f = $('fb'), p = $('panel'); if (!phone.matches || !f?.firstChild || !l.some(m => m.target === f)) return; const low = $('acts')?.offsetHeight ?? 0, over = f.getBoundingClientRect().bottom + low + 8 - p.getBoundingClientRect().bottom, room = f.getBoundingClientRect().top - p.getBoundingClientRect().top - 6; if (over > 0) p.scrollBy({ top:Math.min(over, room), behavior:'smooth' }) }).observe($('panel'), { childList:true, subtree:true })
let tapFn, moveFn
const bar = v => { $('bar').hidden = v == null; $('bar').firstChild.style.width = (v ?? 0) * 100 + '%' }
const keep = () => write(SESS(), sess)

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
const itemId = () => sess.ids ? sess.ids[sess.q[sess.i]] : !sess.items ? `${sess.id}-${sess.q[sess.i]}` : sess.id === 't1' ? 'm' + MATES.indexOf(item().fen) : null
const item = () => sess.ids ? { ...itemOf(sess.ids[sess.q[sess.i]]), help:0 } : sess.items ? sess.items[sess.i] : LESSONS.find(l => l.id === sess.id).steps[sess.q[sess.i]]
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
  const kind = sess.items ? `${sess.i + 1}번째 문제 (전체 ${len})` : x.t === 'say' ? '설명' : sess.ids && !again ? '다시 만난 문제' : again ? '다시 풀기' : x.help ? '함께 풀기' : '혼자 풀기'
  $('panel').innerHTML = `<div class="top2"><div class="kind">${kind}</div><button type="button" class="hear" id="hear">다시 듣기</button></div><h2>${x.title ?? x.q}</h2>${x.text ? `<p>${x.text.replace(/O-O(-O)?/g, '<span class="nb">$&</span>')}</p>` : ''}${x.help && !again ? `<p class="hint">${x.help}</p>` : ''}<div id="body"></div><div id="fb"></div><div class="row" id="acts"></div>`
  const boost = sess.i && len > 5 ? sess.i === len - 1 ? T.last : sess.i === Math.ceil(len / 2) ? T.half : '' : ''
  $('panel').scrollTop = 0; $('hear').onclick = () => say(words); say(boost, words)
  if (boost) $('panel').querySelector('.top2').insertAdjacentHTML('afterend', `<p class="boost">${boost}</p>`)
  if (sess.ids) $('panel').querySelector('.kind').insertAdjacentHTML('afterend', `<span class="rvm">${face(foeAt(iid))}</span>`)
  if (!sess.i && !sess.ids) { // 처음 장면에서 통째로 건너뛸 수 있다
    $('panel').insertAdjacentHTML('beforeend', `<button type="button" class="btn small skip" id="skip">${sess.items ? '이 시험' : '이 레슨'} 건너뛰기</button>`)
    $('skip').onclick = () => { const id = sess.id, nx = order.slice(order.indexOf(id) + 1).find(k => !past(k)); write(SESS(), null); if (!fin(id)) st.save(s => { s.skip[id] = 1 }); nx ? start(nx) : home() }
  }
  const acts = h => { $('acts').innerHTML = h }
  const fb = (ok, head, text = '') => { $('fb').innerHTML = `<div class="fb ${ok ? 'y' : 'n'}"><b>${head}</b>${text}</div>` }
  const next = () => { sess.i++; step() }
  const nextBtn = () => { acts('<button type="button" class="btn main" id="next">다음</button>'); $('next').onclick = next; $('next').focus({ preventScroll:true }); $('next').scrollIntoView({ block:'nearest' }) }
  const right = async (extra) => {
    over = true; board.legal = null; board.select(null)
    if (sess.items && !tries) sess.ok++
    if (!tries && !again && iid && st.s.miss[iid]) st.save(s => solved(s, iid))
    lock(); await settled(); if (!live()) return
    const p = praise(), more = cheerRow(!tries), why = [extra, x.why, more].filter(Boolean); fb(true, p, why.join(' ')); sfx('right'); nextBtn(); $('panel').querySelector('.rvm i')?.classList.add('beat'); if (!tries) board.cheer?.(board.goal ?? x.from); say(p, why)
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
  if (sess.ids) return reviewEnd()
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
  const war = id === 'pawn', rest = good && isLesson(id) && newToday() >= LIMIT
  const nx = good ? order.slice(order.indexOf(id) + 1).find(k => !past(k)) : id
  if (good && nextOf(st) === undefined) head = allFin(st) ? T.grand : T.left
  const mi = good ? MOBS.findIndex(m => order[m.gate] === id) : -1
  $('panel').innerHTML = `<h2>${head}</h2><p>${text}</p>${mi < 0 ? '' : `<div class="meet won">${face(mi, true)}<b>${josa(MOBS[mi].name, '을', '를')} 물리쳤어요!</b></div>`}${war ? `<p>${T.pwTry}</p>` : ''}${rest ? '<p>오늘 레슨을 두 개 했어요. 나머지는 내일 이어서 해도 좋아요.</p>' : ''}<div class="row">${war ? '<button type="button" class="btn main" id="war">폰 싸움 하기</button>' : ''}${nx ? `<button type="button" class="btn ${war || rest ? '' : 'main'}" id="nx">${good ? '다음: ' + nameOf(nx) : '다시 풀기'}</button>` : ''}<button type="button" class="btn ${rest && !war ? 'main' : ''}" id="hm">지도로</button></div>`
  if (nx) $('nx').onclick = () => start(nx)
  if (war) $('war').onclick = () => pawnWar(rec('pw', PAWNS), () => home())
  $('hm').onclick = () => home(); sfx(good ? 'win' : 'sad'); say(head, war && T.pwTry)
}

/* 오늘의 모험 */
// 저장 번호로 문제를 찾는다. 레슨은 '레슨-번호', 묘수풀이는 'p단계-번호', 한 번에 체크메이트는 'm번호'
function itemOf(id) {
  let m = /^m(\d+)$/.exec(id); if (m) return MATES[m[1]] && { t:'move', q:T.mateQ, fen:MATES[m[1]], test:'mate' }
  m = /^p(\d+)-(\d+)$/.exec(id); if (m) { const l = m[1] - 1, i = m[2] - 1; if (!LV[l]?.list[i]) return; const p = puzzle(l, i); return { t:'solve', q:askOf(p), fen:p.fen, n:p.n, goal:p.goal, need:p.need, key:p.key.from + p.key.to + (p.key.promotion ?? ''), why:LV[l].done } }
  m = /^(\w+)-(\d+)$/.exec(id); return m && LESSONS.find(l => l.id === m[1])?.steps[m[2]]
}
const canAsk = id => { const x = itemOf(id); return !!x && x.t !== 'say' && x.t !== 'play' }
const known = id => id ? canAsk(id) : [...LESSONS.filter(l => done(l.id)).flatMap(l => l.steps.map((_, i) => `${l.id}-${i}`)), ...Object.keys(st.s.pz).map(k => 'p' + k)].filter(canAsk)
const isMate = id => { const x = itemOf(id); return !!x && x.t !== 'say' && (x.test === 'mate' || /체크메이트/.test(x.q ?? '')) }
const firstUp = () => done('mate') && !st.s.first // 체크메이트를 배웠는데 온전한 대국을 끝낸 적이 없다
// 그 문제를 배운 길목의 몬스터
const foeAt = id => { const l = /^[mp]\d/.test(id) ? null : id?.split('-')[0], n = l ? order.indexOf(l) : -1; return n < 0 ? (id?.length ?? 0) + new Date().getDate() & 7 : Math.max(0, MOBS.findIndex(m => m.gate >= n)) }
function planNow() {
  if (st.s.plan?.day !== today()) { const p = D.plan(st.s, { pawn:done('pawn'), review:D.pick(st.s, known, 2, Math.random, isMate) }); st.save(s => { s.plan = p }) }
  const q = st.s.plan; if (q.owe || q.done.length >= q.q.length && !st.s.gw[q.day]) st.save(s => { s.gw[q.day] = 1; delete s.plan.owe }) // 두 기기에서 나누어 해냈어도 선물이 온다
  return st.s.plan
}
const dayOf = () => st.s.days[today()] ?? {}
function check() { // 방금 끝낸 것이 오늘의 모험에 들어 있으면 알려 준다
  const p = planNow(), d = dayOf(), got = p.q.filter(k => D.met(k, d) && !p.done.includes(k)); if (!got.length) return
  const first = !p.done.length, all = p.done.length + got.length >= p.q.length
  st.save(s => { s.plan.done.push(...got); if (all) s.gw[p.day] = 1 })
  const c = D.chain(st.s.days)
  toast(all ? '오늘의 모험을 모두 해냈어요!' : first ? '오늘의 별이 켜졌어요!' : `오늘의 모험 ${p.done.length}/${p.q.length}`, all ? '지도에 선물이 와 있어요.' : first ? c.run > 1 ? `${c.run}일째 이어지고 있어요.` : '오늘도 체스를 연습했어요.' : '하나 더 해냈어요.')
}
function toast(head, text) {
  document.querySelector('.toast')?.remove(); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status')
  t.innerHTML = `<i class="star1"></i><span><b>${head}</b>${text}</span>`; setTimeout(() => { document.body.append(t); sfx('morph') }, 1500); setTimeout(() => t.remove(), 6500)
}
const dayBtn = () => { const p = planNow(), n = p.done.length, all = n >= p.q.length; return `<button type="button" class="btn dayb ${n ? '' : 'new'}" data-day><i class="star1 ${n ? '' : 'off'}"></i><span><b>오늘의 모험</b><small>${all ? '모두 해냈어요' : `${p.q.length}개 중 ${n}개 했어요`}</small></span></button>` }
const WD = ['월','화','수','목','금','토','일']
const spot = (day, c) => D.lit(st.s.days[day]) ? '<i class="star1"></i>' : c.rest.has(day) ? '<i class="rest1">쉼표</i>' : ''
const chainText = c => c.lost ? `오늘 두 가지를 하면 ${c.lost + 1}일째로 다시 이어져요.` : c.run ? `${c.run}일째 이어지고 있어요. 남은 쉼표 ${c.left}개` : '하나만 해도 오늘의 별이 켜져요.'
function dayView() {
  const d = $('ask'), p = planNow(), day = dayOf(), c = D.chain(st.s.days), nx = nextOf(st), pz = pzNext(), now = new Date(), mon = D.next(today(), -((now.getDay() + 6) % 7)), foe = foeAt(p.r[0]), n = p.done.length
  const old = p.r.some(id => st.s.miss[id]), ahead = MOBS.findIndex(m => !beaten(m)), Q = {
    r:[face(foe, p.done.includes('r')), `다시 나타난 ${MOBS[foe].name}`, old ? `전에 틀린 문제를 다시 만나요. ${p.r.length}문제` : `배운 문제를 떠올려 봐요. ${p.r.length}문제`],
    n:[face(ahead < 0 ? 13 : ahead), '새 길 한 칸', day.p && !day.l && day.p < 3 ? `묘수풀이 3문제 가운데 ${day.p}문제 풀었어요.` : nx || !pz ? '레슨 하나 하기 또는 묘수풀이 3문제 풀기' : '묘수풀이 3문제 풀기'],
    n2:[piece('w', 'n'), '한 칸 더', '레슨을 하나 더 하면 돼요.'], g:firstUp() && !p.done.includes('g') ? [piece('w', 'k'), '컴퓨터와 첫 대국', '가장 쉬운 상대예요. 끝까지 한 판 두어요.'] : [piece('b', 'n'), '한 판 두기', '폰 싸움, 컴퓨터, 가족 중에서 골라요.'],
  }
  d.className = 'day'
  d.innerHTML = `<div class="hd"><div><h2>오늘의 모험</h2><p>${chainText(c)}</p></div><div class="wk">${WD.map((w, i) => { const k = D.next(mon, i); return `<div class="${k === today() ? 'now' : ''}">${spot(k, c) || '<i class="star1 off"></i>'}${w}</div>` }).join('')}</div></div>
    ${p.q.map(k => { const ok = p.done.includes(k), [pic, h, t] = Q[k]; return `<button type="button" class="q ${ok ? 'ok' : ''}" data-q="${k}">${pic}<span><b>${h}</b>${t}</span><em>${ok ? '해냈어요' : '하기'}</em></button>` }).join('')}
    <div class="gift"><div><b>${n >= p.q.length ? '오늘의 선물을 받았어요' : '모두 하면 선물이 와요'}</b><div class="gb"><i style="width:${n / p.q.length * 100}%"></i></div></div><b>${n}/${p.q.length}</b></div><div class="row"><button type="button" class="btn" data-no>지도 보기</button></div>`
  d.onclose = () => { d.className = '' }
  d.onclick = async e => {
    if (e.target.closest('[data-no]')) return d.close()
    const k = e.target.closest('[data-q]')?.dataset.q; if (!k) return; d.close(); await new Promise(r => setTimeout(r))
    if (k === 'r') return review()
    if (k === 'g' && firstUp()) { const a = await ask('오늘은 어떤 판을 둘까요?', '컴퓨터와 첫 대국', '폰 싸움', true); return a == null ? dayView() : a ? game() : pawnWar(rec('pw', PAWNS), () => home()) }
    if (k === 'g') { const a = await ask('누구와 둘까요?', '폰 싸움', '컴퓨터나 가족', true); return a == null ? dayView() : a ? pawnWar(rec('pw', PAWNS), () => home()) : arena() }
    const go = nx ?? order.find(id => !fin(id)) ?? LESSONS.at(-1).id, solve = () => pz ? solvePuzzle(...pz) : puzzles()
    if (k === 'n2') return start(go)
    if (!nx) return solve()
    if (day.p && !day.l && day.p < 3) return solve()
    const a = await ask('무엇을 해 볼까요?', nameOf(go), '묘수풀이', true); a == null ? dayView() : a ? start(go) : solve()
  }
  if (!st.s.plan.seen) st.save(s => { s.plan.seen = 1 })
  say(c.lost ? T.day.back : T.day.today); d.showModal(); d.scrollTop = 0
}
function review() {
  const p = planNow(), key = { id:'rv', ids:p.r }; sess = { id:'rv' }; const s = read(SESS())
  sess = s?.day === p.day && s.i < s.q.length ? s : { ...key, day:p.day, q:p.r.map((_, i) => i), i:0, miss:[] }
  sess.was = sess.was ?? p.r.filter(id => st.s.miss[id]?.at > (st.s.miss[id].ok ?? 0)) // 아직 못 이긴 문제
  for (const id of p.r) if (!/^[mp]\d/.test(id)) warm(id.split('-')[0]); else warm('puzzle')
  show('다시 나타난 몬스터', 'forest'); step()
}
function reviewEnd() {
  const won = sess.was.filter(id => !sess.miss.includes(sess.ids.indexOf(id))).length, m = foeAt(sess.ids[0]), n = sess.ids.length
  st.save(s => mark(s, 'r')); const head = won ? T.day.again : sess.miss.length ? T.day.tried : T.day.keep
  $('panel').innerHTML = `<h2>${head}</h2><p>${n}문제 중 ${n - sess.miss.length}개를 한 번에 맞혔어요.</p><div class="meet won">${face(m, true)}<b>${josa(MOBS[m].name, '이', '가')} 물러갔어요!</b></div><div class="row"><button type="button" class="btn main" id="hm">지도로</button></div>`
  $('hm').onclick = () => home(); sfx('win'); say(head)
}
// 지도에 들어왔을 때: 선물, 이달의 몬스터, 오늘의 모험 차례로 보여 준다
let greeting = 0
async function greet(wait) {
  const my = ++greeting, on = () => my === greeting && view === 'map' && !$('ask').open
  await new Promise(r => setTimeout(r, wait)); if (!on()) return
  while (D.owed(st.s).length) { if (!await giftView() || !on()) return }
  for (const ym of D.months(st.s.days)) if (!st.s.mon[ym]) { await monthView(ym); if (!on()) return }
  if (!st.s.plan.seen) dayView()
}
function giftView() {
  const d = $('ask'), id = G.draw(st.s); let open = false
  const pay = () => st.save(s => { s.gd[D.owed(s)[0]] = Date.now(); if (id) s.gifts[id] = Date.now() })
  if (!id) { pay(); return Promise.resolve(true) } // 모두 모았으면 조용히 지나간다
  d.className = 'gv'; d.innerHTML = `<h2>선물이 왔어요!</h2><button type="button" class="box shut" data-open aria-label="선물 열기">${G.pic(id)}<b>?</b></button><p>눌러서 열어 보세요.</p>`
  d.onclick = e => {
    if (e.target.closest('[data-open]') && !open) {
      open = true; pay(); sfx('win'); const toy = id[0] === 't', t = toy ? T.day.toy : T.day.board; say(t)
      d.innerHTML = `<h2>${G.nameOf(id)}</h2><div class="box pop">${G.pic(id)}</div><p>${t}</p><div class="row"><button type="button" class="btn main" data-use>바로 쓰기</button><button type="button" class="btn" data-no>넣어 두기</button></div>`
    } else if (e.target.closest('[data-use]')) { put(id); d.close() } else if (e.target.closest('[data-no]')) d.close()
  }
  say(T.day.gift); sfx('star'); d.showModal(); return new Promise(res => { d.onclose = () => { d.className = ''; res(open) } })
}
function monthView(ym) {
  const d = $('ask'), m = +ym.slice(5); st.save(s => { s.mon[ym] = Date.now() })
  d.className = 'gv'; d.innerHTML = `<h2>${m}월의 몬스터, ${G.MONTHLY[m - 1]}!</h2><div class="box pop">${G.monthPic(m)}</div><p>한 달에 ${D.MONTH_NEED}일이나 연습해서 만났어요. 기록장에서 언제든 볼 수 있어요.</p><div class="row"><button type="button" class="btn main" data-no>좋아요!</button></div>`
  d.onclick = e => { if (e.target.closest('[data-no]')) d.close() }
  say(T.day.month); sfx('win'); d.showModal(); return new Promise(res => { d.onclose = () => { d.className = ''; res() } })
}
const put = id => st.save(s => { const k = id[0] === 't' ? 'toy' : 'board'; s.use = { toy:'', board:'', ...s.use, [k]:id.length > 1 ? id : '', at:Date.now() } }) // 't'나 'b'만 오면 처음 모습으로
const equip = id => { put(id); sfx('pick'); book(true) }

/* 모험 기록장 */
let bookMonth = null; const KEPT = 'chess-daily-kept'
function book(quiet) {
  const y = scrollY; view = 'book'; sess = null; planNow(); const t = today(), now = t.slice(0, 7); if (!quiet || !bookMonth) bookMonth = now
  const S = st.s, c = D.chain(S.days), ym = bookMonth, [Y, M] = ym.split('-').map(Number), size = new Date(Y, M, 0).getDate(), lead = (new Date(Y, M - 1, 1).getDay() + 6) % 7, first = Object.keys(S.days).sort()[0]?.slice(0, 7) ?? now
  const move = n => { const v = today(new Date(Y, M - 1 + n, 1)).slice(0, 7); return v >= first && v <= now ? `<button type="button" class="btn small" data-mon="${v}">${n < 0 ? '지난달' : '다음 달'}</button>` : '' }
  const cnt = D.monthCount(S.days, now), have = D.months(S.days), nm = +now.slice(5), soon = now < D.MONTH_FROM, top = LADDER.findLastIndex(id => S.vs[id]?.w) + 1, me = folk.s[who], kept = read(KEPT), late = st.where !== 'account' && c.total >= 5 && (!kept || D.next(kept, 30) < t)
  const pickRow = (k, base) => { const on = S.use[k === 't' ? 'toy' : 'board'] || k, l = G.ALL.filter(id => id[0] === k); return `<button type="button" class="it" data-use="${k}" aria-pressed="${on === k}">${base}<small>처음 모습</small></button>${l.map(id => S.gifts[id] ? `<button type="button" class="it" data-use="${id}" aria-pressed="${on === id}">${G.pic(id)}<small>${G.nameOf(id).replace(' 체스판', '')}</small></button>` : `<div class="it no">${G.pic(id)}<small>?</small></div>`).join('')}` }
  page(`<div class="bar"><button type="button" class="btn" data-go="map">지도로</button><div class="lv"><h1>${esc(me.name)}의 모험 기록장</h1></div><button type="button" class="btn small" data-edit="${who}"><span class="wide">이름과 말 바꾸기</span><span class="slim">이름</span></button><div class="snds">${soundBtns()}</div></div>
    <div class="book"><section><div class="hd"><h2>${Y}년 ${M}월</h2><div class="row">${move(-1)}${move(1)}</div></div><div class="cal">${WD.map(w => `<b>${w}</b>`).join('')}${'<u></u>'.repeat(lead)}${Array.from({ length:size }, (_, i) => { const k = `${ym}-${String(i + 1).padStart(2, '0')}`; return `<div class="${k === t ? 'now' : ''}" aria-label="${i + 1}일">${spot(k, c) || i + 1}</div>` }).join('')}</div><p class="how">쉼표는 못 한 날을 지켜 줘요. 두 개까지 모이고, 별 다섯 개마다 하나씩 다시 차요.</p></section>
    <section><div class="nums4"><div>이어진 모험<b>${c.run}일</b>${c.lost ? '오늘 두 가지를 하면 이어져요' : `남은 쉼표 ${c.left}개`}</div><div>지금까지 모험한 날<b>${c.total}일</b>가장 길게 ${c.best}일 이어졌어요</div><div>다시 이긴 문제<b>${D.wins(S)}개</b>전에는 틀렸던 문제예요</div><div>컴퓨터 상대<b>${top} / ${LADDER.length}</b>${top < LADDER.length ? `다음은 ${LEVELS[LADDER[top]].name}` : '모두 이겼어요!'}</div></div>
      <div class="mnow">${soon ? '<div class="sil">' + G.monthPic(1) + '</div>' : `<div class="${have.includes(now) ? '' : 'sil'}">${G.monthPic(nm)}</div>`}<div><h2>이달의 몬스터</h2>${soon ? '<p>1월 1일부터 달마다 새 몬스터가 찾아와요.</p>' : have.includes(now) ? `<p>${josa(G.MONTHLY[nm - 1], '을', '를')} 만났어요!</p>` : `<p>한 달에 ${D.MONTH_NEED}일 모험하면 만나요. 지금 ${cnt}일 했어요.</p><div class="gb"><i style="width:${cnt / D.MONTH_NEED * 100}%"></i></div>`}</div></div></section>
    ${have.length ? `<section class="w2"><h2>만난 이달의 몬스터</h2><div class="shelf">${have.map(k => `<div class="it">${G.monthPic(+k.slice(5))}<small>${k.slice(0, 4)}년 ${+k.slice(5)}월</small></div>`).join('')}</div></section>` : ''}
    <section class="w2"><h2>물리친 몬스터 ${MOBS.filter(beaten).length}/${MOBS.length}</h2><div class="shelf">${MOBS.map((m, i) => `<div class="it ${beaten(m) ? '' : 'no'}">${face(i)}<small>${beaten(m) ? m.name : '?'}</small></div>`).join('')}</div></section>
    <section class="w2"><h2>모은 장난감 무기</h2><p>고른 무기를 내 말이 모두 들어요.</p><div class="shelf">${pickRow('t', piece('w', 'n'))}</div></section>
    <section class="w2"><h2>모은 체스판 색</h2><div class="shelf">${pickRow('b', `<i class="bdpic" style="--l:${G.PLAIN.lt};--d:${G.PLAIN.dk}"></i>`)}</div></section>
    <section class="w2 keepbox ${late ? 'late' : ''}"><div><h2>어른께</h2><p>${st.where === 'account' ? '기록은 서버에 저장돼요. 같은 계정으로 로그인하면 어느 기기에서나 이어져요.' : CLOUD ? '지금은 서버에 닿지 않아 이 기기에만 저장하고 있어요. 다시 이어지면 서버로 보내요.' : '모든 기록은 이 기기에만 있어요. 사이트 데이터를 지우면 함께 사라지니, 한 달에 한 번 코드를 복사해 보관해 주세요.'}${kept ? ` 마지막 보관: ${+kept.slice(5, 7)}월 ${+kept.slice(8)}일` : ''}</p></div><button type="button" class="btn ${late ? 'main' : ''}" data-carry>기록 보관하기, 옮기기</button><button type="button" class="btn small" data-leave>로그아웃</button></section></div><p class="foot">목소리는 컴퓨터로 만든 음성이에요.</p>`)
  if (quiet !== true) { scrollTo(0, 0); say(T.day.book) } else scrollTo(0, y)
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
const together = () => st.save(s => mark(s, 'g'))
let backTo = () => landView(stageOf('game'))
function ask(q, yes, no, both) { // both: 그만두기까지 세 갈래. 그만두면 null
  const d = $('ask'); let v = both ? null : false
  d.innerHTML = `<h2>${q}</h2><div class="row"><button type="button" class="btn main" data-y="1">${yes}</button><button type="button" class="btn" data-y="">${no}</button>${both ? '<button type="button" class="btn" data-no>그만두기</button>' : ''}</div>`
  d.onclick = e => { const b = e.target.closest('[data-y]'); if (b) v = !!b.dataset.y; if (b || e.target.closest('[data-no]')) d.close() }
  d.showModal(); return new Promise(res => { d.onclose = () => res(v) })
}
// o: title, played(두던 수들), save(moves), result('w'|'b'|'d', 기보), again(), after(이긴 색) 끝난 뒤 더 보여 줄 단추, 폰 싸움이면 fen, moves, end, think, me('w'|'b'|둘이서면 null), level, names, hello, tip
function match(o) {
  sess = null; show(o.title); bar(null); board.mine = o.me ?? o.mine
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
function duel(white, moves) {
  const black = white === 'a' ? 'b' : 'a', p = folk.s, side = { w:white, b:black }; backTo = arena
  match({ title:'가족과 두기', me:null, played:moves, mine:white === who ? 'w' : 'b', names:{ w:fam(white), b:fam(black) }, faces:{ w:p[white].p, b:p[black].p }, hello:T.duelStart,
    save:h => pair.save(s => { s.game = { moves:h, white, at:Date.now() } }), result:(r, m) => { pair.save(s => { s[r === 'd' ? 'd' : side[r]]++; logGame(s, { k:'duel', white, r, m }) }); together() }, again:() => duel(black) }) // 다음 판은 색을 바꾼다
}
// 폰 싸움. level이 0이면 둘이서
function pawnWar(level, back = arena, white = who) {
  const p = folk.s, black = white === 'a' ? 'b' : 'a'; backTo = back
  const end = g => { const r = W.result(g); if (!r) return null; const me = r.win === 'w'; return { win:r.win, head:r.win === 'd' ? T.pwDraw : !level ? me ? T.pwCream : T.pwBlack : r.how === 'all' ? me ? T.pwWinAll : T.pwLoseAll : me ? T.pwWin : T.pwLose } }
  match({ title:level ? `폰 싸움 ${level}. ${PWNAME[level]}` : '둘이서 폰 싸움', me:level ? 'w' : null, fen:W.START, moves:W.moves, end, think:g => W.think(g, level), hello:T.pwHello, tip:'', save:() => {},
    mine:white === who ? 'w' : 'b', names:{ w:fam(white), b:fam(black) }, faces:{ w:p[white].p, b:p[black].p },
    result:(r, m) => { if (level) return st.save(s => { tally(s.pw, level, r === 'w'); logGame(s, { k:'pw', lv:level, me:'w', r, m }); mark(s, 'g') }); pair.save(s => logGame(s, { k:'pw', white, r, m })); together() },
    after:r => level ? offer('pw', PAWNS, level, r === 'w', n => PWNAME[n], n => pawnWar(n, back)) : [], again:() => pawnWar(level, back, black) })
}
let color = 'w'
function arena(quiet) {
  view = 'arena'; const p = folk.s, D2 = pair.s, v = st.s.vsGame, on = v?.moves?.length ? v : null, best = rec('vs', LADDER), pawn = rec('pw', PAWNS)
  page(`<div class="bar"><button type="button" class="btn" data-go="map">지도로</button><div class="lv"><h1>${T.arena}</h1></div><div class="snds">${soundBtns()}</div></div>
    <section class="duel"><div class="vs">${[who, other()].map(k => `<div>${piece('w', p[k].p)}<b>${esc(fam(k))}</b><small>${D2[k]}번 이김</small></div>`).join('<i>대</i>')}</div><div><h2>가족과 두기</h2><p>한 화면에서 번갈아 두어요. 크림색 말이 먼저 움직여요.${D2.d ? ` 비긴 판은 ${D2.d}번이에요.` : ''}</p><div class="row">${D2.game?.moves?.length ? '<button type="button" class="btn main" data-duel="go">이어서 하기</button>' : ''}${[who, other()].map(k => `<button type="button" class="btn" data-duel="${k}">${josa(esc(fam(k)), '이', '가')} 크림색</button>`).join('')}<button type="button" class="btn" data-edit="${other()}">가족 이름 바꾸기</button></div></div></section>
    <section class="duel pw"><div class="vs">${piece('w', 'p')}<i>대</i>${piece('b', 'p')}</div><div><h2>폰 싸움</h2><p>폰만 가지고 겨뤄요. 폰을 먼저 끝줄에 보내면 이겨요. 폰만 배웠어도 할 수 있어요.</p><div class="row">${PAWNS.map(n => { const r = st.s.pw[n]; return `<button type="button" class="btn ${n === pawn ? 'main' : ''}" data-pw="${n}">${n}. ${PWNAME[n]}<small>${r ? `${r.g}판 중 ${r.w}번 이김` : n === pawn ? '추천' : '아직'}</small></button>` }).join('')}<button type="button" class="btn" data-pw="two">둘이서<small>번갈아 두기</small></button></div></div></section>
    <section><div class="st"><h2>컴퓨터와 대전</h2><div class="seg" role="group" aria-label="내 말 색깔"><button type="button" data-color="w" aria-pressed="${color === 'w'}">나는 크림색 (먼저)</button><button type="button" data-color="b" aria-pressed="${color === 'b'}">나는 검은색 (나중)</button></div>${on ? `<button type="button" class="btn small main" data-vs="go">${LEVELS[on.level].name} 이어서 하기</button>` : ''}</div>
    <div class="grid lad">${LADDER.map((id, i) => { const L = LEVELS[id], r = st.s.vs[id]; return `<button type="button" class="cell ${(i + (i > 5)) % 2 ? 'd' : ''} ${id === best ? 'next' : ''}" data-vs="${id}">${id === best ? '<i>추천</i>' : ''}${piece(color === 'w' ? 'b' : 'w', L.p)}<span><b>${i + 1}. ${L.name}</b><br><small>${L.about}<br>${r ? `${r.g}판 중 ${r.w}번 이김` : '아직 안 겨뤄 봤어요'}</small></span></button>` }).join('')}</div></section>${foot()}`)
  if (quiet !== true) { scrollTo(0, 0); say(T.arena) }
}
async function arenaTap(d) {
  if (d.color) { color = d.color; return arena(true) }
  if (d.vs === 'go') { const v = st.s.vsGame; return versus(v.level, v.me, v.moves) }
  if (d.duel === 'go') return duel(pair.s.game.white, pair.s.game.moves)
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
enter(); warm('common'); warm('day')
