// Tables de fuite des bots (src/bots/tables/*.json). Usage : node tools/bots/tables.mjs   (gcc nécessaire, une minute)
// À relancer après une carte ou une physique modifiée, juste après tools/gennav.py.
// graphe discret d'une carte : cases de sol + sauts (simulés avec la vraie physique), pour l'apprentissage par récompense (vi.c)
import fs from 'fs';
import {play} from './play.mjs';
const R=new URL('../../src',import.meta.url).pathname;
const N=await import(R+'/bots/nav.js'),L=await import(R+'/bots/local.js'),P=await import(R+'/bots/plans.js'),ST=await import(R+'/core/state.js');
export const CELL=40,DT=.16,PWX=26,PHX=28;
export function cells(g){const C=[],at=[];g.S.forEach((s,i)=>{const len=s[3]-s[1],n=Math.max(1,Math.round(len/CELL));at[i]=[C.length,n];for(let k=0;k<n;k++){const x=s[1]+(k+.5)*len/n;C.push([i,x,N.surfY(s,x)])}});return {C,at}}
export const cellOf=(g,at,i,x)=>{const s=g.S[i],[a,n]=at[i];return a+Math.min(n-1,Math.max(0,Math.floor((x-s[1])/(s[3]-s[1])*n)))};
export function build(name,mode,map,out,prep){
 const G=play({mode,map,lv:['avance','avance'],seed:1,cap:4});G.state='play';const who=prep&&prep(G);const g=N.navGraph(name),{C,at}=cells(g);const E=[];let bad=0;const p=who||G.players[0];
 const adj=C.map(()=>[]);// pas à pied entre surfaces voisines
 const best=new Map();
 g.E.forEach((e,ei)=>{const a0=cellOf(g,at,e[0],e[1]),b=cellOf(g,at,e[3],e[4]);if(e[2]<0){adj[a0].push([b,ei]);return}
  const pl=P.BOT_PLANS[e[2]],d=pl[0],run=!!e[6];Object.assign(p,{x:e[1]-13,y:N.surfY(g.S[e[0]],e[1])-28,vx:run?d*250:0,vy:0,mvx:run?d*250:0,kbVx:0,onGround:true,coyote:.1,launchT:0,launchVx:0,frozenT:0,travel:null,ground:null,hawk:name==='epervier'||name==='nuages',gone:true});
  const tr=[];const r=L.dynSim(p,{xs:e[1],dA:0,pl},2.6,(q,t)=>{tr.push([q.x+13,q.y+28,t]);return null});
  if(!r.ground||N.surfAt(g,r.x,r.y,false)!==e[3]){bad++;return}
  let a=a0,pre;if(run){const s=g.S[e[0]],xs=Math.min(s[3],Math.max(s[1],e[1]-d*60));a=cellOf(g,at,e[0],xs);pre=[];for(let t=DT;t<Math.abs(e[1]-xs)/220+.05;t+=DT)pre.push([xs+(e[1]-xs)*Math.min(1,t*220/60),C[a0][2]]);}else pre=[[e[1],C[a0][2]],[e[1],C[a0][2]]].slice(0,1);
  const pos=pre.slice();const T=r.t;const n=Math.max(1,Math.round((T+(run?0:.14))/DT));for(let k=1;k<n;k++){const t=k*DT-(run?0:.14);const q=tr[Math.min(tr.length-1,Math.max(0,Math.round(t*120)))];pos.push([q[0],q[1]])}
  const b2=cellOf(g,at,e[3],r.x),key=a+'>'+b2,o=[a,b2,pos,ei];const w=best.get(key);if(!w||w[2].length>pos.length)best.set(key,o);});
 for(const o of best.values())E.push(o);
 // passages à pied : déjà voisins en position
 let s=`${C.length} ${E.length}\n`;C.forEach((c,i)=>{const [a,n]=at[c[0]],l=[i];if(i>a)l.push(i-1);if(i<a+n-1)l.push(i+1);for(const [b] of adj[i])if(!l.includes(b))l.push(b);s+=`${c[1].toFixed(1)} ${c[2].toFixed(1)} ${l.length} ${l.join(' ')}\n`});
 for(const [a,b,pos] of E)s+=`${a} ${b} ${pos.length} ${pos.map(q=>q[0].toFixed(0)+' '+q[1].toFixed(0)).join(' ')}\n`;
 fs.writeFileSync(out,s);const meta={name,at,steps:adj.map(l=>l.map(q=>q[1])),E:E.map(q=>[q[0],q[3]])};fs.writeFileSync(out+'.json',JSON.stringify(meta));
 console.log(name,'cases',C.length,'sauts',E.length,'/',g.E.length,'refusés',bad,'nœuds',C.length+E.reduce((a,q)=>a+q[2].length,0));return meta}

import {execFileSync} from 'child_process';
const D='/tmp/ldm-bots',H=new URL('.',import.meta.url).pathname;fs.mkdirSync(D,{recursive:true});execFileSync('gcc',['-O3','-march=native','-ffast-math','-o',D+'/fuite',H+'fuite.c','-lm'],{stdio:'ignore'});
for(const n of ['epave','favelas']){const m=build(n,'loup',n,`${D}/${n}.txt`);execFileSync(D+'/fuite',[`${D}/${n}.txt`,`${D}/${n}.bin`,'.4','6','300','.02'],{stdio:'ignore'});const steps=[];m.steps.forEach((l,c)=>l.forEach(e=>steps.push([c,e])));
 fs.mkdirSync(R+'/bots/tables',{recursive:true});fs.writeFileSync(`${R}/bots/tables/${n}.json`,JSON.stringify({at:m.at,steps,E:m.E,W:fs.readFileSync(`${D}/${n}.bin`).toString('base64')}))}
