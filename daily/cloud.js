// 로그인과 서버 저장(Firebase). 로그인은 기기마다 한 번만 하고, 기록은 users/{uid}/data 아래에 둔다
import * as F from './vendor/firebase.js'
import { firebaseConfig } from './firebase-config.js'
const app = F.initializeApp(firebaseConfig), auth = F.initializeAuth(app, { persistence:[F.indexedDBLocalPersistence, F.browserLocalPersistence] }), db = F.initializeFirestore(app, {})
const UID = 'chess-daily-uid', wipe = () => { for (const k of Object.keys(localStorage)) if (k.startsWith('chess-daily-') && k !== 'chess-daily-sound') localStorage.removeItem(k) }
let tellFirst, tellIn
export const first = new Promise(r => { tellFirst = r }) // 앱을 열었을 때 로그인되어 있었는지
export const signedIn = new Promise(r => { tellIn = r }) // 로그인하면 계정 번호
F.onAuthStateChanged(auth, u => {
  if (u) {
    const was = localStorage.getItem(UID)
    if (was && was !== u.uid) { wipe(); localStorage.setItem(UID, u.uid); return location.reload() } // 다른 계정의 기록과 섞이지 않게 한다
    localStorage.setItem(UID, u.uid); tellIn(u.uid)
  }
  tellFirst(!!u)
})
export const signIn = (email, pw) => F.signInWithEmailAndPassword(auth, email, pw)
export async function signOut() { await F.signOut(auth); wipe(); location.reload() }
export const doc = (uid, name) => { const d = F.doc(db, 'users', uid, 'data', name); return {
  onSnapshot:(f, e) => F.onSnapshot(d, { includeMetadataChanges:true }, s => f({ exists:s.exists(), metadata:s.metadata, data:() => s.data() }), e),
  set:v => F.setDoc(d, v),
} }
