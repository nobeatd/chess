import {N,winLine,banned,bans} from './rules.js'; import assert from 'node:assert'
const P=(s)=>{const b=Array(225).fill(0);let m;s.trim().split('\n').forEach((l,y)=>[...l.trim()].forEach((c,x)=>{const i=(y+3)*N+x+3;if(c==='X')b[i]=1;if(c==='O')b[i]=2;if(c==='*')m=i}));return[b,m]}
const t=(n,s,want,rule={ban33:true,ban43:true})=>{const[b,m]=P(s),k=b.join();assert.equal(banned(b,m,1,rule),want,n);assert.equal(b.join(),k);console.log('ok',n)}
t('33 십자',`.....\n..X..\n.X*X.\n..X..`,'33')
t('33 띈 삼',`........\n.*.XX...\n.X......\n.X......`,'33')
t('한쪽 막힌 3',`......\n.O*XX.\n..X...\n..X...`,null)
t('43',`.......\nO*XXX..\n.X.....\n.X.....`,'43')
t('43 끄면 허용',`.......\nO*XXX..\n.X.....\n.X.....`,null,{ban33:true,ban43:false})
t('33 끄면 허용',`.....\n..X..\n.X*X.\n..X..`,null,{ban33:false,ban43:true})
t('띈 사 + 삼',`.......\nO*X.XX.\n.X.....\n.X.....`,'43')
t('44는 허용',`......\nO*XXX.\n.X....\n.X....\n.X....`,null)
t('다섯 우선',`......\n.*XXXX\n.X....\n.X....\n......`,null)
t('다섯+33',`...X...\n...X...\nXXX*X..\n..X.X..\n.X...X.`,null)
{const b=Array(225).fill(0);b[0]=b[1]=1;b[N*1+2]=b[N*2+2]=1;assert.equal(banned(b,2,1,{ban33:true}),null);console.log('ok 벽에 막힌 3')}
{const b=Array(225).fill(0);for(let i=0;i<5;i++)b[i*N+i]=2;assert.equal(winLine(b,2*N+2).length,5);b[5*N+5]=2;assert.equal(winLine(b,0).length,6);const c=Array(225).fill(0);for(const i of[13,14,15,16,17])c[i]=1;assert.equal(winLine(c,14),null);console.log('ok 승리, 줄 넘김 없음')}
{const[b,m]=P(`.....\n..X..\n.X*X.\n..X..`);assert.equal(bans(b,2,{ban33:true,who:'black'}).size,0);assert(bans(b,1,{ban33:true,who:'black'}).has(m));const w=b.map(v=>v?2:0);assert(bans(w,2,{ban33:true,who:'both'}).has(m));assert.equal(bans(w,2,{ban33:true,who:'black'}).size,0);console.log('ok 적용 대상')}
