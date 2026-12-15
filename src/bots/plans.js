/* =========================================================
   BOTS — un adversaire piloté par l'ordinateur
   Il se déplace sur un graphe de navigation précalculé pour chaque
   carte (surfaces et sauts testés avec la vraie physique), choisit
   un but selon le mode et son niveau (débutant, intermédiaire, avancé).
   ========================================================= */
// plans de saut : [direction, saut, instant du changement de direction (-1 = aucun), nouvelle direction]
export const BOT_PLANS = [];

// plans de saut : [dir, saut, instant du changement, nouvelle direction]
for (const d of [-1, 1]) { BOT_PLANS.push([d, 0, -1, 0], [d, 1, -1, 0], [d, 1, 0.15, 0], [d, 1, 0.3, 0], [d, 1, 0.45, 0], [d, 1, 0.2, -d], [d, 1, 0.35, -d]); }
BOT_PLANS.push([0, 1, -1, 0], [0, 1, 0.1, 1], [0, 1, 0.1, -1], [0, 1, 0.25, 1], [0, 1, 0.25, -1]);
