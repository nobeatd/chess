// 길목의 몬스터. gate는 이 몬스터를 물리치는 칸(order의 번호)이고, 자리는 지도 좌표다
export const MOBS = [
  { name:'말랑 슬라임', gate:0, x:188, y:648, w:84, hi:'내 말랑한 몸을 뚫고 갈 수 있을까?' },
  { name:'심술 고블린', gate:4, x:325, y:490, w:86, hi:'이 길은 내 거야! 통과 문제를 풀어 봐!' },
  { name:'숲속 유령', gate:5, x:185, y:378, w:76, hi:'우우우, 숲에 들어오면 놀라게 할 거야!' },
  { name:'버럭 버섯', gate:7, x:38, y:440, w:80, hi:'내 버섯 숲에서 나가! 안 그러면 버럭 할 거야!' },
  { name:'외눈 박쥐', gate:9, x:45, y:235, w:86, hi:'내 큰 눈은 모든 수를 다 보고 있지!' },
  { name:'고목 괴물', gate:11, x:235, y:108, w:96, hi:'나는 숲의 문지기다. 실력을 보여 다오!' },
  { name:'다리 밑 문어', gate:13, x:457, y:235, w:96, hi:'여덟 개의 다리로 다리를 지키지!' },
  { name:'다리 트롤', gate:16, x:537, y:213, w:84, hi:'이 다리를 건너려면 나를 이겨야 해!' },
  { name:'해골 기사', gate:18, x:612, y:250, w:80, hi:'달그락달그락, 결투를 신청한다!' },
  { name:'돌 골렘', gate:22, x:598, y:492, w:96, hi:'나는 성벽만큼 단단하다. 쿵!' },
  { name:'설인', gate:24, x:520, y:642, w:92, hi:'산이 추우니까 돌아가는 게 좋을걸!' },
  { name:'불꽃 드래곤', gate:26, x:790, y:565, w:104, hi:'내 불꽃을 견딜 수 있겠느냐!' },
  { name:'별빛 마법사', gate:29, x:800, y:297, w:88, hi:'어떤 수를 둘지 내 지팡이는 다 안다!' },
  { name:'그림자 대왕', gate:32, x:935, y:243, w:112, hi:'퀸의 성은 내 것이다! 여기까지 오다니 제법이군!' },
]
export const face = (i, beat) => `<i class="mobpic ${beat ? 'beat' : ''}" style="--i:${i}"></i>`
export const mobsHTML = (beat, next) => MOBS.map((m, i) => `<button type="button" class="mob ${i === next ? 'next' : ''}" data-mob="${i}" aria-label="${m.name}${beat[i] ? ', 물리쳤어요' : ''}" style="left:${m.x / 10}%;top:${m.y / 7}%;width:${m.w / 10}%">${face(i, beat[i])}${i === next ? `<b>${m.name}</b>` : ''}</button>`).join('')
