// moteur du jeu sans navigateur, pour l'entraînement
const noop=()=>{};
const mk=()=>new Proxy(function(){}, { get(t,k){ if(k===Symbol.toPrimitive) return ()=>0; if(k===Symbol.iterator) return function*(){}; if(k in t && k!=='name'&&k!=='length') return t[k]; if(k==='length') return 0; if (k==='then') return undefined; return t[k]=mk(); }, set(t,k,v){ t[k]=v; return true; }, apply(){ return mk(); }, construct(){ return mk(); }, has(){return true} });
const g=globalThis; const def=(k,v)=>Object.defineProperty(g,k,{value:v,writable:true,configurable:true});
const store={}; def('localStorage',{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}}); def('sessionStorage',g.localStorage);
def('document',mk()); def('window',g); def('navigator',{userAgent:'node',language:'fr',getGamepads:()=>[],maxTouchPoints:0}); def('location',{search:'',href:'http://x/',hash:'',origin:'http://x',pathname:'/'}); def('matchMedia',()=>({matches:false,addEventListener:noop}));
def('addEventListener',noop); def('removeEventListener',noop); def('requestAnimationFrame',noop); def('innerWidth',1000); def('innerHeight',600); def('devicePixelRatio',1);
for (const k of ['Image','Audio','Path2D','DOMMatrix','ResizeObserver','OffscreenCanvas','AudioContext','HTMLElement','MutationObserver','IntersectionObserver']) def(k,mk());
let T=0; def('performance',{now:()=>T}); def('setInterval',()=>0); const realTO=setTimeout; def('setTimeout',(f,ms)=>0); 
