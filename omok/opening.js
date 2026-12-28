// 오프닝 화면: 3D 파일을 다 받기 전에도 START가 눌리도록 따로 둔다
import './sound.js'
import { autoFull } from './full.js'
const open = document.getElementById('open'), home = document.getElementById('home')
home.inert = true
document.getElementById('start').addEventListener('click', () => {
  autoFull(); home.inert = false; open.classList.add('bye'); home.tabIndex = -1; home.focus({ preventScroll:true })
  setTimeout(() => open.remove(), 450)
})
