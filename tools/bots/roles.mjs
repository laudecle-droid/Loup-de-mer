// Équilibre entre les rôles d'un mode (épervier / oiseau, chat / souris, loup au départ / évadé, zones du Drapeau) : points moyens de chacun.
// usage : node tools/bots/roles.mjs N [modes] [niveaux]
import { play, score } from './play.mjs';
const N=+process.argv[2]||20, only=(process.argv[3]||'loup,epervier,drapeau,parcours').split(','), LV=(process.argv[4]||'intermediaire,avance,impossible').split(',');
const T=[['loup','favelas',4],['loup','epave',4],['loup','neige',6],['epervier','epervier',3],['epervier','epervier',4],['epervier','epervier',6],['epervier','nuages',4],['epervier','nuages',6],['drapeau','neige',4],['drapeau','drapeau',4],['parcours','parcours',2]];
const f=v=>v.toFixed(1).padStart(5);
for(const [mode,map,n] of T){if(!only.includes(mode))continue;for(const lv of LV){const A={};let secs=0,rounds=0;
 for(let i=0;i<N;i++){let w0=null;const g=play({mode,map,lv:Array(n).fill(lv),seed:500+i,dur:120,cap:420,tick:(g,t)=>{if(mode==='loup'&&!w0&&g.wolf)w0=g.wolf}});const r=g.mode.results(),at=[];r.rows.forEach((o,k)=>{at[k]=r.winners.includes(o.p)?1:k&&o.k!==undefined&&o.k===r.rows[k-1].k?at[k-1]:k+1});
  const rk=r.rows.map((o,k)=>[g.players.indexOf(o.p),at[k],r.winners.includes(o.p)?1:0,...g.mode.stats(o.p)]),sec=Math.floor(g.elapsed);secs+=sec;if(g.ep)rounds+=g.ep.round;
  for(const q of rk){const p=g.players[q[0]],L=score(mode,rk,q,sec),s=L.reduce((a,x)=>a+x[2],0);
   const role=mode==='loup'?(p===w0?'loup au départ':'évadé au départ'):mode==='epervier'?(p.origin?'épervier':q[2]?'oiseau gagnant':'oiseau attrapé'):mode==='parcours'?p.role:'zone '+p.zone;
   const a=A[role]=A[role]||{n:0,s:0,w:0,m:0,d:{}};a.n++;a.s+=s;a.w+=q[2];a.m=Math.max(a.m,s);for(const x of L)a.d[x[0]]=(a.d[x[0]]||0)+x[2];}}
 if(A['oiseau gagnant']||A['oiseau attrapé']){const x=['oiseau gagnant','oiseau attrapé'].map(k=>A[k]).filter(Boolean);A['(oiseaux ensemble)']={n:x.reduce((a,q)=>a+q.n,0),s:x.reduce((a,q)=>a+q.s,0),w:x.reduce((a,q)=>a+q.w,0),m:Math.max(...x.map(q=>q.m)),d:{}}}
 console.log(`${mode} ${map} ${n}j ${lv} · ${(secs/N).toFixed(0)} s${rounds?' · manches '+(rounds/N).toFixed(1):''}`);for(const k of Object.keys(A).sort()){const a=A[k];console.log('   ',k.padEnd(20),'n',String(a.n).padStart(4),'moy',f(a.s/a.n),'max',f(a.m),'gagne',(a.w/a.n*100).toFixed(0)+'%',Object.entries(a.d).map(([k,v])=>k+' '+(v/a.n).toFixed(1)).join(' · '))}}}
