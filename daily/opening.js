// 오프닝 화면: START를 누르면 사용자를 고르는 화면으로 넘어간다. 3D 파일을 다 받기 전에도 눌리도록 따로 둔다
import './sound.js' // START를 누를 때 소리도 함께 열리게 먼저 불러온다
import { autoFull } from './full.js'
const open = document.getElementById('open'), home = document.getElementById('home')
home.inert = true
document.getElementById('start').addEventListener('click', () => {
  autoFull(); home.inert = false; open.classList.add('bye'); home.tabIndex = -1; home.focus({ preventScroll:true })
  setTimeout(() => open.remove(), 450)
})
