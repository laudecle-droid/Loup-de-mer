import './env.mjs';
// joue une vraie partie de bots, sans navigateur ni dessin : la même physique, les mêmes modes, le même hasard (seed)
const I = p => import('../../src/' + p);
const ST=await I('core/state.js'), GA=await I('game/game.js'), MO=await I('modes/index.js'), MA=await I('maps/index.js'), BO=await I('bots/bots.js'), PT=await I('account/points.js'); 
MO.registerModes(); MA.registerMaps(); 
let sd=1; const rnd=()=>{sd|=0;sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}; Math.random=rnd;
export const {BOT_LVL}=BO, score=PT.score, S=ST.settings; export const G=()=>ST.G;
export function play({mode,map,lv,seed,dur=60,ep=30,cap=240,tick,asg}){ sd=seed*7919+13; Object.assign(S,{mode,map,players:lv.length,bots:lv.length,botLevel:'avance',demo:true,seed,format:'single',duration:dur,epRound:ep});
  GA.startGame(); const g=ST.G; g.players.forEach((p,i)=>{p.bot.lvl=typeof lv[i]==='string'?BOT_LVL[lv[i]]:lv[i]});
  if(asg)for(const [p,l] of asg(g))p.bot.lvl=l;
  let n=0; while(g.state!=='over'&&n<cap*120){GA.stepGame(1/120);n++;if(tick)tick(g,n)} g.t=n/120; return g; }
