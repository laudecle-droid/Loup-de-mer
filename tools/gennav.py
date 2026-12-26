#!/usr/bin/env python3
"""Génère les graphes de navigation des bots (src/bots/nav-data.js).

Pour chaque carte, on découpe les sols en surfaces, puis on simule avec la vraie physique
tous les sauts possibles (à l'arrêt et en pleine course) : chaque saut réussi devient une arête.
À relancer après toute modification de carte ou de physique (saut, vitesse, gravité…).

Usage : python3 tools/gennav.py            (toutes les cartes, ~1 à 2 min)
        python3 tools/gennav.py zone       (une seule carte ; les autres sont conservées)
"""
import asyncio, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import ROOT, game_page

# (carte, variante) : la variante adapte la carte à un rôle (trappe ouverte, chat, oiseau…).
# Nouvelle carte jouée par des bots « marcheurs » : l'ajouter ici. (Le Dropper a son propre bot.)
GRAPHS = [('epave', ''), ('favelas', ''), ('neige', ''), ('neige', 'dry'), ('drapeau', ''), ('zone', ''), ('epervier', ''), ('epervier', 'runner'), ('epervier', 'runnerL'), ('epervier', 'runnerR'), ('nuages', ''), ('nuages', 'runner'),
          ('cour', ''), ('parcours', ''), ('parcours', 'trap'), ('parcours', 'cat'), ('parcours', 'cattrap')]
OUT = os.path.join(ROOT, 'src', 'bots', 'nav-data.js')

JS = r"""([mapId, variant])=>{
 const Lq=__ldm, PW=26, m=Lq.MAP_BUILDERS[mapId]();
 let trap=false;
 if (variant==='trap') trap=true;
 if (variant==='cat'||variant==='cattrap') { trap = variant==='cattrap'; for (const s of m.solids) if (s.kind==='oneway') s.kind='none'; }
 const restore=[];
 const runner=variant.startsWith('runner');
 const E0=Lq.MODES.epervier, g0=E0.gate, p0=E0.plank; if (runner) E0.gate=()=>false; E0.plank=side=>variant==='runner'+side; restore.push(()=>{ E0.gate=g0; E0.plank=p0; });
 const surf=[];
 const gateOpen = runner || (mapId==='parcours' && trap);
 const gone = b => b.mat==='plank' && variant!=='runner'+b.side;   // planche du nid de départ : pour les oiseaux seulement
 const isBlocker = b => !gone(b) && !b.update && (b.kind==='wall' || (b.kind==='gate' && !gateOpen) || b.kind==='plat' || b.kind==='trap' || b.kind==='bounce');
 m.solids.forEach(s=>{ if(!(['plat','bounce','launch','trap','oneway'].includes(s.kind) && !s.update && s.mat!=='basaltblock') || gone(s)) return;
   if (s.kind==='trap' && trap) return;
   // découpe la surface là où un mur (ou un bloc) se dresse dessus
   const cuts=[]; for(const b of m.solids){ if(b===s||!isBlocker(b)) continue; if(b.y < s.y-2 && b.y+b.h > s.y-PW && b.x > s.x+4 && b.x+b.w < s.x+s.w-4) cuts.push([b.x,b.x+b.w]); else if(b.y < s.y-2 && b.y+b.h > s.y-PW && b.x < s.x+s.w-4 && b.x+b.w > s.x+4) cuts.push([b.x,b.x+b.w]); }
   // découpe aussi là où le passage est bouché (rampe, polygone, plafond trop bas)
   { const end=s.x+s.w; let c1=null, last=null;
     const fr=cx=>Lq.freeAt(m, cx-PW/2, s.y-28-0.6) || Lq.freeAt(m, cx-PW/2, s.y-28-17);
     const flush=(atEnd)=>{ if(c1===null) return; let lo=c1<=s.x+0.1? -1e9 : c1+10, hi=atEnd? 1e9 : last-10; if(hi<lo){ const mid=(c1+last)/2; lo=hi=mid; } cuts.push([lo,hi]); c1=null; };
     for(let cx=s.x; cx<=end+0.1; cx+=3){ if(!fr(cx)){ if(c1===null) c1=cx; last=cx; } else flush(false); }
     flush(true); }
   cuts.sort((a,c)=>a[0]-c[0]); let x=s.x;
   for(const [a,c] of cuts){ if(a-x>8) surf.push([0,x,s.y,a,s.y]); x=Math.max(x,c); }
   if(s.x+s.w-x>8) surf.push([0,x,s.y,s.x+s.w,s.y]); });
 // pentes : seulement les parties où un joueur passe (une branche ou un plafond trop bas au-dessus coupe la pente)
 m.slopes.forEach(sl=>{ const yy=x=>sl.y1+(x-sl.x1)*(sl.y2-sl.y1)/(sl.x2-sl.x1), at=x=>Math.min(Math.max(x,sl.x1),sl.x2);
   if(!['epervier','nuages','parcours'].includes(mapId)){ surf.push([1,sl.x1,sl.y1,sl.x2,sl.y2]); return; }
   let s0=null, last=sl.x1; const end=x=>{ if(s0!==null && x-s0>8) surf.push([1,s0,yy(s0),x,yy(x)]); s0=null; };
   for(let x=sl.x1;x<=sl.x2+0.1;x+=3){ const ok=[1,9,17].some(d=>Lq.freeAt(m, x-PW/2, yy(at(x))-28-d)); if(ok){ if(s0===null) s0=x; last=x; } else end(last); }
   if(s0!==null) end(sl.x2); });
 const find=(x,y)=>{ for(let i=0;i<surf.length;i++){const [t,x1,y1,x2,y2]=surf[i];
    if(t===1){ if(x>=x1-1&&x<=x2+1){const yy=y1+(x-x1)*(y2-y1)/(x2-x1); if(Math.abs(yy-y)<2) return i;} }
    else if(Math.abs(y1-y)<1&&x>=x1-PW/2-1&&x<=x2+PW/2+1) return i; } return -1; };
 const PL=Lq.BOT_PLANS, RUNX=237.5;
 const best={};
 for(let i=0;i<surf.length;i++){ const [t,x1,y1,x2,y2]=surf[i]; const pts=[];
   if(t===1){ for(let x=x1+6;x<=x2-6;x+=18) pts.push([x,y1+(x-x1)*(y2-y1)/(x2-x1)]); }
   else { const a=x1+PW/2, b=x2-PW/2; if(b<a) pts.push([(x1+x2)/2,y1]); else { for(let x=a;x<=b;x+=18) pts.push([x,y1]); if((b-a)%18) pts.push([b,y1]); }
     // La Cour : les toits débordent de ce qu'il y a dessous ; on y monte à demi dans le vide, en sautant dehors puis en revenant
     if(mapId==='cour') pts.push([x1-6,y1],[x2+6,y1]); }
   // sous l'eau (carte Neige) on n'atteint jamais la vitesse de course : pas de saut avec élan
   const wet=(x,y)=>!!(m.water && m.water.some(w=>y>w.y1 && x>w.x1 && x<w.x2));
   // depuis le fond de l'eau, on suppose la glace du lac déjà cassée (c'est là qu'on y tombe) : on cherche les sorties sans elle
   const ice=(on)=>m.solids.forEach(b=>{ if(b.once) b.off=!on; });
   for(const [x,y] of pts) { if(wet(x,y)) ice(false); for(let k=0;k<PL.length;k++) for(const run of [0,1]){ const pl=PL[k]; if(run && !pl[0]) continue; if(run && wet(x,y)) continue;
     const r=Lq.sim(x,y,{dir:pl[0],jump:!!pl[1],sw:pl[2]>=0?[pl[2],pl[3]]:undefined,trap,dry:variant==='dry',v0:run?pl[0]*RUNX:0},m);
     if(r.timeout) continue; const j=find(r.x,r.y); if(j<0||j===i) continue;
     const key=i+'>'+j+'>'+run; const e=[i,Math.round(x),k,j,Math.round(r.x),+(r.time||0).toFixed(2)]; if(run) e.push(1); (best[key]=best[key]||[]).push(e);
     // on atterrit sur une plaque de glace du lac : le même saut, une fois la plaque cassée, mène dans l'eau.
     // Arête marquée [.., 1, x de la plaque] : valable seulement si cette plaque est cassée (sinon le lac devenait inaccessible)
     const fl=m.solids.find(b=>b.once && !b.off && Math.abs(b.y-r.y)<2 && r.x>b.x-2 && r.x<b.x+b.w+2);
     if(fl){ ice(false); const r2=Lq.sim(x,y,{dir:pl[0],jump:!!pl[1],sw:pl[2]>=0?[pl[2],pl[3]]:undefined,trap,dry:variant==='dry',v0:run?pl[0]*RUNX:0},m); ice(true);
       if(!r2.timeout){ const j2=find(r2.x,r2.y); if(j2>=0 && j2!==i){ const key2=i+'>'+j2+'>'+run+'>b'; (best[key2]=best[key2]||[]).push([i,Math.round(x),k,j2,Math.round(r2.x),+(r2.time||0).toFixed(2),run?1:0,1,Math.round(fl.x+fl.w/2)]); } } }
   } ice(true); } }
 const E=[];
 // passages à pied : le bout d'une surface touche une autre surface (marche, pente qui continue)
 const ends=s=>[[s[1],s[2],-2],[s[3],s[4],-1]];
 const yAt=(s,x)=>s[0]===1?s[2]+(x-s[1])*(s[4]-s[2])/(s[3]-s[1]):s[2];
 for(let i=0;i<surf.length;i++) for(const [ex,ey,code] of ends(surf[i])) for(let j=0;j<surf.length;j++){ if(j===i) continue; const t=surf[j];
   if(ex<t[1]-3||ex>t[3]+3) continue; const yy=yAt(t,Math.max(t[1],Math.min(t[3],ex))); if(yy<ey-16||yy>ey+3) continue;
   const atEnd = Math.abs(ex-t[1])<=3 || Math.abs(ex-t[3])<=3;
   const into = code===-1 ? Math.abs(ex-t[1])<=3 || ex<t[3]-3 : Math.abs(ex-t[3])<=3 || ex>t[1]+3;
   if(!into) continue;
   E.push([i,Math.round(ex),code,j,Math.round(ex),0.05]); }
 for(const key in best){ const arr=best[key].sort((a,b)=>a[5]-b[5]); const keep=[]; for(const e of arr){ if(keep.every(q=>Math.abs(q[1]-e[1])>70)) keep.push(e); if(keep.length>=3) break; } E.push(...keep); }
 restore.forEach(f=>f());
 return {S:surf.map(s=>s.map(v=>Math.round(v))), E};}"""

def load_existing():
    try:
        t = open(OUT).read(); return json.loads(re.search(r'export const NAV = (\{.*\});', t, re.S).group(1))
    except Exception: return {}

async def main():
    only = sys.argv[1:]
    nav = load_existing()
    async with game_page() as pg:
        for mp, var in GRAPHS:
            if only and mp not in only: continue
            g = await pg.evaluate(JS, [mp, var])
            name = mp + ('_' + var if var else '')
            nav[name] = g
            print(f'{name:18s} {len(g["S"]):3d} surfaces, {len(g["E"]):5d} sauts')
        if pg.errors: print('ERREURS :', pg.errors[:5]); sys.exit(1)
    with open(OUT, 'w') as f:
        f.write('// Graphes de navigation des bots — FICHIER GÉNÉRÉ par tools/gennav.py, ne pas modifier à la main.\n')
        f.write('// S : surfaces [type (0 plat, 1 pente), x1, y1, x2, y2] ; E : sauts [de, x départ, plan, vers, x arrivée, durée, course?]\n')
        f.write('export const NAV = ' + json.dumps(nav, separators=(',', ':')) + ';\n')
    print('écrit :', os.path.relpath(OUT, ROOT))

asyncio.run(main())
