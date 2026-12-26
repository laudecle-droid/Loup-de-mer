// Le lancer se charge : on appuie, on attend, on relâche. Plus on attend, plus ça va loin (demandé par Clément). Un petit coup sec lance comme avant.
// La commande ne porte que le résultat, au moment où l'on relâche : 0 (rien) ou une force de 1 à 15. C'est elle qui voyage en ligne.
export const FULL = 15; const FROM = 150, TIME = 850;   // millisecondes avant que ça commence à monter, puis jusqu'au plus fort
const on = new Map(), level = ms => Math.max(0, Math.min(1, (ms - FROM) / TIME));
// id : le bouton ; down : tenu en ce moment ; tap : appuyé depuis le pas précédent
export function charge(id, down, tap) {
  const t = on.get(id); if (down) { if (t === undefined && tap) on.set(id, performance.now()); return 0; }
  if (t === undefined) return tap ? 1 : 0; on.delete(id); return 1 + Math.round((FULL - 1) * level(performance.now() - t));
}
export const charged = ids => ids.reduce((a, id) => on.has(id) ? Math.max(a, .001 + level(performance.now() - on.get(id))) : a, 0);   // pour l'œil : 0 (rien) à 1
export function resetCharge() { on.clear(); }
