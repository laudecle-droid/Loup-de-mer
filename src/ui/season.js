import { $, esc, mulberry32, rr } from '../core/util.js';
import { ACC, rpc } from '../account/account.js';
import { BASE_DANCE, CARTES, CHESTS, ITEMS, MAP_SKIN, OFFERS, PASS, RAR, SEASON, SLOTS, levelAt, levelGift, levelPts } from '../cosmetics/catalog.js';
import { DANCE_T, coralIcon, drawBadge, drawChest, drawCoins, drawFrame, drawItem, drawLook, drawTrail } from '../cosmetics/extras.js';
import { FR } from '../account/friends.js';
import { MODES } from '../modes/index.js';
import { SEA, act, has, loadSeason, onSeason, saveOutfit } from '../account/season.js';
import { closeModal, modalOpen, openModal } from './modal.js';
import { closeToast, toast } from './toast.js';
import { colorsFor, fitOn } from '../cosmetics/looks.js';
import { drawMini } from './minis.js';
import { fitBar, show, showHooks } from './screens.js';
import { loadRecords, recordsAfter } from '../account/records.js';
import { openAccount } from '../account/ui.js';
import { pack } from './noel.js';
import { playTrailer } from './intro.js';
import { reportHooks } from '../account/report.js';
import { sfx } from '../core/sfx.js';
// Casier, pass, boutique, coraux : quatre pages entières, plus l'écran d'ouverture des coffres et d'obtention d'un objet.
const PAGES = { scrLocker: 'lkBox', scrPass: 'psBox', scrShop: 'shpBox', scrCoral: 'coBox' };
const coral = n => `<span class="cor"><canvas class="ci" width="44" height="44"></canvas>${n}</span>`;
const chip = r => `<span class="rar r${r}">${RAR[r].name}</span>`;
const cell = (id, live) => `<canvas class="it" data-it="${id}"${live ? ' data-live' : ''}></canvas>`;
const chestName = r => 'Coffre ' + ['', 'épipélagique', 'mésopélagique', 'bathypélagique', 'abyssal', 'hadal'][r];
const itemOf = id => id === MAP_SKIN.id ? MAP_SKIN : ITEMS[id];
const fold = g => g.some(e => e.i === CARTES[0]) ? [{ i: MAP_SKIN.id }, ...g.filter(e => !CARTES.includes(e.i))] : g;   // les trois persos des cartes : un seul cadeau
const giftRar = e => e.i ? itemOf(e.i).rar : e.b ? e.b : e.c >= 30 ? 4 : 3;
const giftName = e => e.i ? itemOf(e.i).name : e.b ? chestName(e.b) : `${e.c} coraux`;
const giftId = e => e.i || (e.b ? 'x' + e.b : 'c' + e.c);
const mine = () => { const c = colorsFor([{ worn: SEA.worn }])[0]; return c; };
const until = () => { const ms = new Date(SEA.season.ends_at) - Date.now(), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5); return ms < 0 ? 'Saison finie' : d > 1 ? `Encore ${d} jours` : `Encore ${d * 24 + h} h`; };

/* ---------- vignettes ---------- */
function paint(cv, t) {
  const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'), id = cv.dataset.it; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); const k = Math.min(W, H);
  if (/^x\d$/.test(id)) { c.save(); c.translate(W / 2, H * .8); c.scale(k / 92, k / 92); drawChest(c, +id[1], 0, t); c.restore(); }
  else if (/^c\d+$/.test(id)) drawCoins(c, +id.slice(1), W / 2, H * .5, k / 27, t);
  else if (OFFERS.some(o => o.id === id)) { const o = OFFERS.find(q => q.id === id); if (o.chest) { c.save(); c.translate(W / 2, H * .8); c.scale(k / 92, k / 92); drawChest(c, o.chest, 0, t); c.restore(); } else { const n = o.pack.length; o.pack.forEach((e, i) => { const w = W / n * 1.12; c.save(); c.translate(W / n * i - w * .06, i % 2 ? H * .1 : 0); if (e.b) { c.translate(w / 2, H * .78); c.scale(w / 92, w / 92); drawChest(c, e.b, 0, t); } else drawItem(c, e.i, w, H * .92, t, mine()); c.restore(); }); } }
  else drawItem(c, id, W, H, t, mine());
}
function icons(box) { box.querySelectorAll('canvas.ci').forEach(cv => { const c = cv.getContext('2d'); c.clearRect(0, 0, 44, 44); coralIcon(c, 22, 22, 1.82); }); box.querySelectorAll('canvas.it').forEach(cv => paint(cv, 1.1)); }
let raf = 0;
function loop(now) {
  raf = 0; const page = document.querySelector('.screen.sea.on'), rev = !$('reveal').hidden, car = document.querySelector('#scrOnline.on') && !$('carou').hidden; if (!page && !rev && !car) return;
  const t = now / 1000;
  if (page && !rev) { const h = innerHeight; page.querySelectorAll('canvas.it[data-live]').forEach(cv => { const r = cv.getBoundingClientRect(); if (r.bottom > 0 && r.top < h && r.right > 0 && r.left < innerWidth) paint(cv, t); }); if (page.id === 'scrLocker') drawStand(t); }
  if (car && !rev) carousel(t);
  if (rev) drawReveal(t); raf = requestAnimationFrame(loop);
}
export function wakeSeason() { if (!raf) raf = requestAnimationFrame(loop); }

/* ---------- page réservée aux comptes ---------- */
function gate(box, what) {
  if (SEA.ready) return false;
  box.innerHTML = ACC.user ? `<section class="pn lone"><h2>${what}</h2><p>${esc(SEA.err || 'Chargement…')}</p>${SEA.err ? '<button class="big" data-retry>Réessayer</button>' : ''}</section>`
    : `<section class="pn lone"><canvas class="it" data-it="s-bonhomme" data-live></canvas><h2>${what} : avec un compte</h2><p>Crée ton compte gratuit : tu commences avec <b>100 coraux</b>, de quoi prendre le pass de la saison ${SEASON.id}, « ${SEASON.name} ».</p><div class="row"><button class="big" data-acc="signup">Créer un compte</button><button class="ghost" data-acc="login">Se connecter</button></div></section>`;
  icons(box); wakeSeason(); return true;
}
// défis de la semaine : trois cartes et le coffre de ceux qui les réussissent tous
const pl = (n, w = 'partie') => `${n} ${w}${n > 1 ? 's' : ''}`;
const QT = { wins: q => `Gagne ${pl(q.goal)}`, games: q => `Joue ${pl(q.goal)}`, allgames: q => `Joue ${pl(q.goal)}, tous modes`, modes: q => `Joue à ${q.goal} modes différents`, winmodes: q => `Gagne dans ${q.goal} modes différents`, days: q => `Joue ${q.goal} jours différents`, allwins: q => `Gagne ${q.goal} parties, tous modes`, pts: q => `Gagne ${q.goal} points de ligue` };
const QI = { allgames: '🎮', modes: '🎲', winmodes: '🎲', days: '📅', allwins: '🏆', pts: '⭐' };
const qCard = (q, attr, sub) => { const done = q.have >= q.goal; return `<article class="q${q.got ? ' got' : done ? ' due' : ''}">${q.mode ? `<canvas class="qM" data-mode="${q.mode}"></canvas>` : `<span class="qI">${QI[q.kind] || '🎯'}</span>`}<div><b>${(QT[q.kind] || (() => 'Défi'))(q)}</b><small>${q.mode ? `en mode ${MODES[q.mode].name}` : sub}</small><span class="qB"><i style="width:${Math.round(q.have / q.goal * 100)}%"></i><em>${q.have} / ${q.goal}</em></span></div>${q.got ? '<span class="qOk">✓</span>' : `<button class="${done ? 'big' : 'ghost'} sm" ${attr}="${q.n}"${done ? '' : ' disabled'}>${q.coral ? coral('+' + q.coral) : `+${q.pts || 0} pts`}</button>`}</article>`; };
const qLast = (w, attr, pic, what) => { const all = w.list.every(q => q.got); return `<article class="q chest${w.chest ? ' got' : all ? ' due' : ''}">${pic(all && !w.chest)}<div><b>Les trois réussis</b><small>${what}</small></div>${w.chest ? '<span class="qOk">✓</span>' : `<button class="${all ? 'big' : 'ghost'} sm" ${attr}="4"${all ? '' : ' disabled'}>${all ? 'Prendre' : `${w.list.filter(q => q.got).length} / 3`}</button>`}</article>`; };
function quests() {
  const w = SEA.week, d = SEA.season && !SEA.season.over && SEA.day; let h = '';
  if (d && d.list) { const m = Math.max(0, Math.ceil((new Date(d.ends_at) - Date.now()) / 6e4)); h += `<section class="qs qDay"><h3>Défis du jour <small>${m > 90 ? `encore ${Math.round(m / 60)} heures` : `encore ${m} minutes`}</small></h3><div class="qsL">${d.list.map(q => qCard(q, 'data-day', 'aujourd’hui')).join('')}${qLast(d, 'data-day', () => `<span class="qI qCo">${coral('+1')}</span>`, 'un corail de plus')}</div></section>`; }
  if (!w || !w.list) return h; const left = Math.max(0, Math.ceil((new Date(w.ends_at) - Date.now()) / 864e5));
  return h + `<section class="qs"><h3>Défis de la semaine <small>${left > 1 ? `encore ${left} jours` : 'dernier jour'}</small></h3><div class="qsL">${w.list.map(q => qCard(q, 'data-quest', 'défi difficile')).join('')}
    ${qLast(w, 'data-quest', on => cell('x2', on), 'un coffre mésopélagique')}</div></section>`;
}
// au salon, au-dessus de « Modifier la partie » : où j'en suis, et un raccourci vers les défis
function questChip() {   // une récompense prête d'abord ; sinon les défis du jour tant qu'il en reste, puis ceux de la semaine
  const b = $('qChip'), over = SEA.season && SEA.season.over, ok = SEA.live && ACC.on && !over, left = w => w && w.list && w.list.length && !(w.list.every(q => q.got) && w.chest), due = w => w.list.some(q => !q.got && q.have >= q.goal) || w.list.every(q => q.got) && !w.chest;
  const S = ok ? [['Défis du jour', SEA.day], ['Défis de la semaine', SEA.week]].filter(([, w]) => left(w)) : [], pick = S.find(([, w]) => due(w)) || S[0]; b.hidden = !pick; if (b.hidden) return;
  const [name, w] = pick, L = w.list, ready = due(w), n = L.filter(q => !q.got).sort((a, c) => c.have / c.goal - a.have / a.goal)[0];   // le plus avancé
  b.classList.toggle('due', ready);
  b.innerHTML = `<small>🎯 ${name}</small><b>${ready ? 'Récompense à récupérer !' : `${(QT[n.kind] || (() => 'Défi'))(n)}${n.mode ? ` · ${MODES[n.mode].name}` : ''}`}</b><span class="qcB">${L.map(q => `<i><u style="width:${Math.min(100, Math.round(q.have / q.goal * 100))}%"></u></i>`).join('')}</span>`;
}
const chestBar = () => SEA.chests.length ? `<button class="chestBar" data-open>${cell('x' + SEA.chests[0].rank)}<b>${SEA.chests.length > 1 ? `${SEA.chests.length} coffres à ouvrir` : 'Un coffre à ouvrir'}</b><span class="big sm">Ouvrir</span></button>` : '';

/* ---------- casier ---------- */
let D = {}, slot = 'body', dirty = false, danceT = 0, peek = false;   // peek : l'admin regarde tout le catalogue (essayer seulement, rien n'est débloqué)
function locker() {
  const box = $('lkBox'); if (gate(box, 'Ton casier')) return;
  const see = ACC.admin && peek, L = Object.values(ITEMS).filter(i => i.slot === slot && (see || has(i.id)) && !CARTES.includes(i.id)).sort((a, b) => has(b.id) - has(a.id) || b.rar - a.rar), S = SLOTS.find(s => s[0] === slot), all = Object.values(ITEMS), trying = SLOTS.some(([k]) => D[k] && !has(D[k])), multi = slot === 'body' && has(CARTES[0]), onMap = multi && (!D.body || CARTES.includes(D.body)), mine0 = L.filter(i => has(i.id)).length + (multi ? 1 : 0);
  const from = i => ({ pass: 'Pass', bonus: 'Après le pass', shop: 'Boutique', pack: 'Boutique', chest: 'Coffres', snow: 'Déneigeuse' }[i.src]);
  box.innerHTML = `${chestBar()}<div class="lk"><section class="pn lkMe"><canvas id="lkCv"></canvas><button class="ghost sm lkDance" data-try>▶ Danse</button>
    <button class="big" data-save${dirty && !trying ? '' : ' disabled'}>${trying ? 'Simple essai' : dirty ? 'Sauvegarder' : 'Tenue enregistrée'}</button>
    <h3>Tenues préenregistrées</h3><div class="lkSets">${[0, 1, 2, 3, 4, 5].map(k => SEA.sets[k] ? `<span class="lkSet"><button data-set="${k}" aria-label="Porter la tenue ${k + 1}"><canvas data-fit="${k}"></canvas><b>${k + 1}</b></button><button class="x" data-unset="${k}" aria-label="Effacer la tenue ${k + 1}">✕</button></span>` : `<span class="lkSet"><button class="no" data-keep="${k}" title="Garder la tenue affichée ici">+<b>${k + 1}</b></button></span>`).join('')}</div></section>
    <section class="pn lkAll"><div class="lkTabs">${SLOTS.map(([k, n, ic]) => `<button data-slot="${k}" class="${k === slot ? 'on' : ''}"><i>${ic}</i><span>${n}</span></button>`).join('')}</div>
    <div class="lkN"><p><b>${S[1]}</b> · ${mine0 || 'aucun'} objet${mine0 > 1 ? 's' : ''} <small>(${all.filter(i => has(i.id)).length - (has(CARTES[0]) ? 2 : 0)} en tout)</small></p>${ACC.admin ? `<button class="ghost sm" data-peek>${peek ? '✓ Tout le catalogue' : '👁 Tout voir (admin)'}</button>` : ''}</div>
    ${onMap ? `<div class="lkMod"><b>Modèle</b><div class="seg"><button data-wear="" class="${D.body ? '' : 'on'}">Auto</button>${CARTES.map(i => `<button data-wear="${i}" class="${D.body === i ? 'on' : ''}">${ITEMS[i].name}</button>`).join('')}</div><small>${D.body ? 'Le même sur toutes les cartes.' : `Poisson dans l’eau, oiseau dans l’arbre, chevalier au Drapeau${has('s-lutin') ? ', lutin dans la neige' : ''}.`}</small></div>` : ''}
    <div class="grid">${multi ? `<button class="cd r1${onMap ? ' sel' : ''}" data-wear="">${cell(MAP_SKIN.id, true)}<b>${MAP_SKIN.name}</b></button>` : `<button class="cd r0${D[slot] ? '' : ' sel'}" data-wear=""><span class="none">∅</span><b>${slot === 'dance' ? BASE_DANCE.name : slot === 'color' ? 'Celle de ta place' : 'Rien'}</b></button>`}${L.map(i => `<button class="cd r${i.rar}${D[slot] === i.id ? ' sel' : ''}" data-wear="${i.id}">${cell(i.id, slot === 'dance' || slot === 'trail' || slot === 'badge')}<b>${esc(i.name)}</b>${has(i.id) ? '' : `<small>Aperçu · ${from(i)}</small>`}</button>`).join('')}</div>
    ${L.length ? '' : `<div class="lkNo"><p>Rien ici pour l’instant. Tu en trouveras dans le pass, la boutique et les coffres.</p><div class="row"><button class="ghost" data-goto="scrPass">☃️ Le pass</button><button class="ghost" data-goto="scrShop">🎁 La boutique</button></div></div>`}</section></div>`;
  icons(box); box.querySelectorAll('canvas[data-fit]').forEach(cv => { cv.width = cv.height = 220; const c = cv.getContext('2d'), w = SEA.sets[+cv.dataset.fit], k = ITEMS[w.color] || null, m = mine(); c.translate(106, 200); drawLook(c, { fit: fitOn(w), color: k ? k.hex : m.color, dark: k ? k.dk : m.dark }, 1, 5.3, 1); });
  wakeSeason();
}
function drawStand(t) {
  const cv = $('lkCv'); if (!cv) return; const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!W) return; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c3c78'); g.addColorStop(1, '#8fb4e6'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const r = mulberry32(5); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc((r() * W + Math.sin(t * .6 + i) * 10 + W) % W, (r() * H + t * (10 + r() * 16)) % H, .8 + r() * 1.8, 0, 7); c.fill(); }
  const fy = H * .8, k = Math.min(W / 74, H / 66), col = ITEMS[D.color], m = mine(); c.fillStyle = '#eef5ff'; c.beginPath(); c.ellipse(W / 2, H, W * .75, H * .2, 0, 0, 7); c.fill();
  g = c.createLinearGradient(0, fy, 0, fy + k * 9); g.addColorStop(0, '#ff6b74'); g.addColorStop(1, '#8f1c2b'); c.fillStyle = g; c.beginPath(); c.ellipse(W / 2, fy + k * 5, k * 20, k * 5, 0, 0, 7); c.rect(W / 2 - k * 20, fy, k * 40, k * 5); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(W / 2, fy, k * 20, k * 4.6, 0, 0, 7); c.fill(); c.strokeStyle = '#ffcf4a'; c.lineWidth = 2; c.stroke();
  if (D.trail) { c.save(); c.translate(W / 2 - k * 4, fy); c.scale(k, k); drawTrail(c, D.trail, t, 22); c.restore(); }
  c.save(); c.translate(W / 2 - k, fy + 1); const dn = D.dance || BASE_DANCE.id, dt = Math.max(0, t - danceT); const fit = fitOn(D); if (!D.body && has(CARTES[0])) fit.body = CARTES[Math.floor(t / 1.5) % 3];   // auto : on montre les modèles tour à tour
  drawLook(c, { fit, pet: D.pet, color: col ? col.hex : m.color, dark: col ? col.dk : m.dark }, 1, k, t, { pet: true, sy: 1 + Math.sin(t * 2) * .012, dance: dt < DANCE_T[dn] * 2 ? dn : null, dt }); c.restore();
  const name = ACC.prof ? ACC.prof.pseudo : '', fs = Math.max(13, H * .055); c.font = `800 ${fs}px system-ui,sans-serif`; const w = c.measureText(name).width + 26, y = H * .07; if (D.badge) drawBadge(c, D.badge, W / 2 - w / 2, y, w, fs * 1.7, t); else { c.fillStyle = 'rgba(6,22,32,.75)'; rr(c, W / 2 - w / 2, y, w, fs * 1.7, fs * .85); c.fill(); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = 'rgba(4,14,24,.8)'; c.strokeText(name, W / 2, y + fs * .88); c.fillStyle = '#fff'; c.fillText(name, W / 2, y + fs * .88);
  if (D.frame) drawFrame(c, D.frame, W, H, Math.max(8, W * .035), t);
}
const same = (a, b) => SLOTS.every(([k]) => (a[k] || '') === (b[k] || ''));
async function keep(sets) { const w = {}; for (const [k] of SLOTS) if (D[k]) w[k] = D[k]; try { await saveOutfit(w, sets || SEA.sets); dirty = false; sfx.tap(); } catch (e) { toast(esc(e.message), [], 5000); } locker(); }

/* ---------- pass ---------- */
function pass() {
  const box = $('psBox'), s = SEA.season; if (gate(box, 'Le pass')) return; if (!s) { box.innerHTML = '<section class="pn lone"><h2>Entre deux saisons</h2><p>La prochaine arrive bientôt. Tes objets restent dans ton casier.</p></section>'; return; }
  const lv = levelAt(s.pts), next = levelPts(lv + 1), prev = lv ? levelPts(lv) : 0, last = Math.max(PASS.length + 3, lv + 2), gold = s.pass && lv >= 30, got = new Set(s.claims), due = s.pass ? [...Array(lv).keys()].map(k => k + 1).filter(n => !got.has(n)) : [];
  // un sentier de paliers, de « from » à « to » ; les bonus d'après le 30e ont le leur, doré, invisible tant qu'on n'y est pas
  const track = (from, to) => {
    const X = n => 7 + (n - from) * 8.6, Y = n => 50 + Math.sin(n * .9) * 19, W = X(to) + 9, au = from > 30; let p = ''; for (let q = from; q <= to; q += .25) p += `${q === from ? 'M' : 'L'}${X(q).toFixed(2)} ${(Y(q) * .19).toFixed(2)} `;
    return `<div class="psTrack${au ? ' au' : ''}"><div class="psIn" style="width:${W}rem"><canvas class="psBg"${au ? ' data-au' : ''}></canvas><svg viewBox="0 0 ${W} 19" preserveAspectRatio="none"><path d="${p}" class="p0"/><path d="${p}" class="p1"/></svg>
    ${Array.from({ length: to - from + 1 }, (_, k) => { const n = from + k, g = fold(levelGift(n)), e = g[0], st = got.has(n) ? 'got' : n <= lv ? s.pass ? 'due' : 'open' : ''; return `<button class="nd r${giftRar(e)} ${st}${n === 30 ? ' top' : ''}" style="left:${X(n)}rem;top:${Y(n)}%" data-lv="${n}">${cell(giftId(e))}${g.length > 1 ? `<em>+${g.length - 1}</em>` : e.c ? `<em>${e.c}</em>` : ''}<b class="no${au ? ' s' : ''}">${au ? levelPts(n).toLocaleString('fr') : n}</b>${st === 'got' ? '<u>✓</u>' : st === 'due' ? '<u class="go">Ouvrir</u>' : ''}</button>`; }).join('')}</div></div>`;
  };
  box.innerHTML = `${chestBar()}<section class="psHead"><div><small>Saison ${s.id} · ${until()}</small><h2>${esc(s.name)}</h2><button class="gv psFilm" data-film>🎬 Revoir le trailer</button></div>
    <div class="psBar"><b>${lv ? `Palier ${lv}` : 'Départ'}</b><span><i style="width:${Math.min(100, (s.pts - prev) / (next - prev) * 100).toFixed(1)}%"></i></span><small>${Math.floor(s.pts).toLocaleString('fr')} points · palier ${lv + 1} à ${next.toLocaleString('fr')}</small></div>
    ${s.pass ? due.length ? `<button class="big" data-claim="all">Tout récupérer (${due.length})</button>` : '<span class="psOk">✓ Pass débloqué</span>' : s.over ? '' : `<button class="big" data-buypass>Débloquer le pass ${coral(s.price)}</button>`}</section>
    ${track(1, 30)}
    ${gold ? `<section class="psGold" id="psGold"><h3><i>✦</i> Section dorée <i>✦</i></h3><p>Réservée à ceux qui ont fini les 30 paliers.</p>${track(31, last)}</section>` : ''}
    ${quests()}<p class="hint psHint">${s.pass ? 'Joue à n’importe quel mode : tes points de ligue font avancer le pass.' : 'Tes points comptent déjà : en prenant le pass, tu récupères tout de suite les paliers atteints.'} Touche une récompense pour la voir.</p>`;
  icons(box); box.querySelectorAll('.qM').forEach(cv => drawMini(cv, cv.dataset.mode, MODES[cv.dataset.mode].maps[0])); box.querySelectorAll('.psBg').forEach(snowBg); const at = box.querySelector(`[data-lv="${Math.max(1, due[0] || lv)}"]`) || box.querySelector('[data-lv="30"]'), tr = at && at.closest('.psTrack'); if (tr) tr.scrollLeft = at.offsetLeft - tr.clientWidth / 2;
  if (gold && !R && !queue.length) { const key = 'ldm-dore-' + s.id + SEA.tag; let vu = true; try { vu = !!localStorage.getItem(key); localStorage.setItem(key, '1'); } catch (e) { /* stockage bloqué */ } if (!vu) { queue.push({ kind: 'gold' }); nextReveal(); } }
  wakeSeason();
}
// le sentier : collines, sapins et guirlandes, jusqu'au bonhomme de neige
function snowBg(cv) {
  const W = cv.clientWidth, H = cv.clientHeight, k = Math.min(1, 4000 / W); cv.width = Math.round(W * k); cv.height = Math.round(H * k); const c = cv.getContext('2d'), r = mulberry32(12); c.scale(k, k);
  const g = c.createLinearGradient(0, 0, 0, H); (cv.dataset.au === undefined ? ['#1b2f73', '#6f86cf', '#e6d7f0'] : ['#4a2a06', '#c98a1c', '#ffe9a6']).forEach((v, i) => g.addColorStop([0, .6, 1][i], v)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < W / 12; i++) { c.fillStyle = `rgba(255,255,255,${.3 + r() * .6})`; c.beginPath(); c.arc(r() * W, r() * H * .5, .6 + r() * 1.3, 0, 7); c.fill(); }
  const hill = (y, a, f, ph, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 12) c.lineTo(x, y - a * Math.sin(x * f + ph) - a * .4 * Math.sin(x * f * 2.7 + ph)); c.lineTo(W, H); c.fill(); };
  const tree = (x, y, h) => { for (let q = 0; q < 3; q++) { const w = h * (.32 - q * .07), yy = y - h * q * .26; c.fillStyle = '#2b7a62'; c.beginPath(); c.moveTo(x - w, yy); c.lineTo(x, yy - h * .46); c.lineTo(x + w, yy); c.fill(); c.fillStyle = '#f7fbff'; c.beginPath(); c.moveTo(x - w * .5, yy - h * .23); c.lineTo(x, yy - h * .46); c.lineTo(x + w * .5, yy - h * .23); c.quadraticCurveTo(x, yy - h * .14, x - w * .5, yy - h * .23); c.fill(); } for (let q = 0; q < 6; q++) { c.fillStyle = ['#ff5a5a', '#ffd34d', '#5fb8ff'][q % 3]; c.beginPath(); c.arc(x + (r() - .5) * h * .36, y - r() * h * .55, h * .022, 0, 7); c.fill(); } };
  const au = cv.dataset.au !== undefined; hill(H * .62, 26, .006, 1, au ? '#e8b440' : '#a9b6ea'); hill(H * .74, 20, .009, 3, au ? '#ffd976' : '#cfd8f7'); for (let x = 40; x < W; x += 90 + r() * 190) tree(x, H * (.78 + r() * .08), H * (.2 + r() * .16)); hill(H * .9, 12, .011, 5, au ? '#fff3cf' : '#f4f8ff');
}

/* ---------- boutique ---------- */
// le pack, en grand tout en haut : ce qu'il contient, pièce par pièce, et son prix
const hero = (o, got) => `<button class="pkH${got || SEA.coral >= o.price ? '' : ' poor'}" data-see="${o.id}"><span class="pkA">${o.pack.map((e, i) => `<i class="r${giftRar(e)}${i ? '' : ' big'}">${cell(giftId(e), true)}</i>`).join('')}</span>
  <span class="pkT"><small>Pack</small><b>${esc(o.name.replace(/^Pack /, ''))}</b><ul>${o.pack.map(e => `<li class="r${giftRar(e)}">${esc(giftName(e))}</li>`).join('')}</ul>${got ? '<em>✓ Obtenu</em>' : `<u>${coral(o.price)}</u>`}</span></button>`;
function shop() {
  const box = $('shpBox'), s = SEA.season; if (gate(box, 'La boutique')) return; if (!s || s.over) { box.innerHTML = '<section class="pn lone"><h2>La boutique ferme entre deux saisons</h2><p>Tes objets restent dans ton casier.</p></section>'; return; }
  const L = [...Object.values(ITEMS).filter(i => i.src === 'shop' && i.season === s.id), ...OFFERS].sort((a, b) => b.price - a.price || (a.slot || '').localeCompare(b.slot || '')), rar = o => o.rar || o.chest;
  const owned = o => o.pack ? o.pack.some(e => e.i && has(e.i)) : has(o.id);
  const card = o => `<button class="si r${rar(o)}${!owned(o) && SEA.coral < o.price ? ' poor' : ''}" data-see="${o.id}">${cell(o.id, true)}<span><b>${esc(o.name)}</b>${owned(o) ? '<em>✓ Obtenu</em>' : coral(o.price)}</span></button>`;
  const pk = L.find(o => o.pack), une = L.filter(o => o.price >= 70 && o !== pk), rest = L.filter(o => !une.includes(o) && o !== pk), sec = (t, l, k = '') => l.length ? `<section class="shSec">${t ? `<h3>${t}</h3>` : ''}<div class="vit${k}">${l.map(card).join('')}</div></section>` : '', of = (...k) => rest.filter(o => k.includes(o.slot));
  box.innerHTML = `${chestBar()}<section class="shHd"><h2>Boutique</h2><small>${until()}</small></section>${pk ? hero(pk, owned(pk)) : ''}${sec('', une, ' une')}${sec('Tenues', of('body'))}${sec('Accessoires', of('head', 'face', 'neck', 'feet'))}${sec('Compagnons', of('pet'))}${sec('Cadres et traînées', of('frame', 'trail', 'badge', 'color', 'dance'))}${sec('Coffres', rest.filter(o => o.chest))}`;
  icons(box); goAim(box); wakeSeason();
}
// venu du raccourci du salon : on va droit à l'objet, qui s'illumine un instant
let aim = null;
function goAim(box) {
  if (!aim || Date.now() - aim.t > 3000) return; const el = [...box.querySelectorAll('[data-see]')].find(e => e.dataset.see === aim.id), art = el && el.closest('.si'); if (!art) return;
  art.classList.add('aim'); if (aim.go) { aim.go = false; requestAnimationFrame(() => art.scrollIntoView({ block: 'center' })); }
}
/* ---------- coraux ---------- */
const LOG = { welcome: 'Cadeau de bienvenue', pass: 'Pass', shop: 'Boutique', chest: 'Coffre', swap: 'Échange', quest: 'Défi de la semaine', daily: 'Défis du jour', gift: 'Cadeau offert', league: 'Podium de la ligue', neige: 'Trouvé dans la neige' };
function coralPage() {
  const box = $('coBox'); if (gate(box, 'Tes coraux')) return;
  box.innerHTML = `<div class="co"><section class="pn coBig"><canvas class="it" data-it="c1" data-live></canvas><b>${SEA.coral.toLocaleString('fr')}</b><p>Acheter des coraux : pas encore possible.</p></section>
    <section class="pn"><h2>En gagner</h2><ul class="coHow"><li><b>100</b> en finissant le pass (il en coûte ${SEASON.price})</li><li><b>5, 10 ou 20</b> parfois dans un coffre</li><li><b>5, 4 et 3</b> pour le podium de la ligue de la semaine</li><li><b>15, 12 et 9</b> pour celui du mois</li>${SEA.season && SEA.season.pass && levelAt(SEA.season.pts) >= 30 ? '<li><b>5</b> tous les 120 points dans la section dorée</li>' : ''}</ul></section>
    <section class="pn"><h2>Derniers mouvements</h2><ul class="coLog">${SEA.log.map(l => `<li><span>${LOG[l.why] || l.why}${(l.why === 'shop' || l.why === 'gift') && l.ref ? ' : ' + esc((ITEMS[l.ref] || OFFERS.find(o => o.id === l.ref) || { name: '' }).name) : l.why === 'pass' && l.d > 0 ? ` : palier ${l.ref}` : ''}</span><b class="${l.d > 0 ? 'up' : ''}">${l.d > 0 ? '+' : '−'}${Math.abs(l.d)}</b></li>`).join('')}</ul></section></div>`;
  icons(box); wakeSeason();
}

/* ---------- écran d'obtention et coffres ---------- */
let R = null;   // { kind: 'chest' | 'item', … } : ce qui est montré ; file d'attente derrière
let queue = [];
// un palier s'ouvre : son numéro pris dans la glace, une boule de neige le brise, puis ses cadeaux
async function claim(list) {
  try { for (const n of list) {   // le premier palier s'ouvre tout de suite, les suivants arrivent derrière
    const r = await rpc('claim_level', { p_n: n }); if (!r || r.error) { if (r && r.error === 'owned') continue; throw new Error('Impossible pour le moment.'); }
    const g0 = r.gift.filter(x => x.new !== false); g0.forEach(e => { if (e.i) SEA.items.add(e.i); }); const g = fold(g0); SEA.season.claims.push(n); badges(); closeToast();
    queue.push({ kind: 'level', n, rar: Math.max(1, ...g.map(giftRar)) }, ...g.map(e => ({ kind: 'item', e }))); if (!R) nextReveal(); else buttons();
  } } finally { await loadSeason(); }
}
const dueNow = () => { const s = SEA.season; return s && s.pass ? [...Array(levelAt(s.pts)).keys()].map(k => k + 1).filter(n => !s.claims.includes(n)).slice(0, 40) : []; };
export function reveal(gifts, o = {}) { queue.push(...gifts.map(e => ({ kind: 'item', e, ...o }))); if (!R) nextReveal(); }
function nextReveal() {
  const n = queue.shift(); R = n || null; $('reveal').hidden = !n; if (!n) { const f = PAGES[(document.querySelector('.screen.sea.on') || {}).id]; if (f) redraw(); return; }
  R.t0 = performance.now() / 1000;
  if (n.kind === 'level') { const me = R; sfx.play('boule-de-neige', .9, .62); setTimeout(() => sfx.rare(Math.min(3, n.rar)), 760); setTimeout(() => { if (R === me) nextReveal(); }, 1750); }
  if (n.kind === 'gift') setTimeout(() => sfx.poum(.35), 900);
  if (n.kind === 'gold') { sfx.shake(0); setTimeout(() => sfx.rare(5), 500); }
  if (n.kind === 'item') { if (n.e.b && !n.look) { R = { kind: 'chest', id: n.e.id, rank: n.e.b, t0: R.t0 }; } else if (!n.look) sfx.rare(giftRar(n.e)); }
  buttons(); wakeSeason();
}
function buttons() {
  const b = $('rvTxt'), e = R.e;
  if (R.kind === 'gold') { b.innerHTML = '<span class="rar r4">Secret</span><h2>Section dorée débloquée !</h2><p>Tu as fini les 30 paliers. Voilà ce qui se cachait derrière.</p><div class="row"><button class="big" data-rv="next">Entrer</button></div>'; return; }
  if (R.kind === 'level') { b.innerHTML = `<h2>Palier ${R.n}</h2><p>${R.n === 1 ? 'Tes premiers cadeaux de la saison !' : 'Il s’ouvre…'}</p><div class="row"><button class="ghost" data-rv="next">Passer</button></div>`; return; }
  if (R.kind === 'chest') { b.innerHTML = `${chip(R.rank)}<h2>${chestName(R.rank)}</h2><p>${CHESTS[R.rank].n} élément${CHESTS[R.rank].n > 1 ? 's' : ''} à découvrir</p><div class="row">${R.busy ? '' : '<button class="ghost" data-rv="skip">Plus tard</button><button class="big" data-rv="open">Ouvrir</button>'}</div>`; return; }
  if (R.kind === 'gift') { b.innerHTML = `<h2>${esc(R.g.from)} t’offre un cadeau !</h2><p>Il vient d’arriver pour toi.</p><div class="row">${R.busy ? '' : '<button class="big" data-rv="unwrap">Ouvrir</button>'}</div>`; return; }
  const sh = R.shop && (ITEMS[R.shop] || OFFERS.find(o => o.id === R.shop)), shHas = sh && (sh.pack ? sh.pack.some(x => x.i && has(x.i)) : has(sh.id));
  const it = e.i && itemOf(e.i), S = it && SLOTS.find(s => s[0] === it.slot), can = it && has(it === MAP_SKIN ? CARTES[0] : it.id) && !e.dup;
  b.innerHTML = `${e.c ? '' : chip(giftRar(e))}<h2>${esc(R.title || giftName(e))}</h2><p>${e.from ? `<span class="gvCard">${esc(e.note)}<small>${esc(e.from)}</small></span><br>` : ''}${sh && sh.pack ? `${esc(sh.name)} : ${sh.pack.map(giftName).join(' + ')}<br>` : sh && sh.chest ? `${CHESTS[sh.chest].n} élément${CHESTS[sh.chest].n > 1 ? 's' : ''} au hasard, jamais un objet que tu as déjà.<br>` : ''}${e.dup ? 'Tu l’as déjà : échange-le contre autre chose.' : it === MAP_SKIN ? 'Poisson, oiseau ou chevalier : il change tout seul selon la carte. Tu peux aussi garder un seul modèle, dans ton casier.' : it ? `${S[1]}${it.map ? ' · se porte tout seul sur sa carte' : ''}` : e.c ? 'Ajoutés à tes coraux' : ''}</p>
    ${sh ? `<div class="row"><button class="ghost" data-rv="next">Fermer</button>${shHas ? '' : `<button class="big${SEA.coral < sh.price ? ' poor' : ''}" data-rv="buy">${R.sure ? 'Confirmer' : 'Obtenir'} ${coral(sh.price)}</button>`}</div>${sh.chest ? `<button class="link inl" data-odds="${sh.chest}">Voir les chances</button>` : ''}${SEA.week && ITEMS[sh.id] ? '<button class="gv" data-rv="give">🎁 Offrir à un ami</button>' : ''}` : `<div class="row">${R.look && !can ? '<button class="big" data-rv="next">Fermer</button>' : e.dup ? '<button class="ghost" data-rv="next">Plus tard</button><button class="big" data-rv="swap">Échanger</button>' : `<button class="ghost" data-rv="next">${queue.length ? 'Suivant' : 'Fermer'}</button>${can ? `<button class="big" data-rv="wear">Équiper</button>` : ''}`}</div>${queue.length ? `<small>Encore ${queue.length}</small>` : ''}`}`;
  icons(b);
}
async function openChest() {
  R.busy = true; R.shake = performance.now() / 1000; buttons(); for (let i = 0; i < 3; i++) setTimeout(() => sfx.shake(i), i * 420);
  const id = R.id; let r; const wait = new Promise(f => setTimeout(f, 1500));
  try { r = await act('open_chest', { p_id: id }); } catch (e) { toast(esc(e.message), [], 5000); R = null; nextReveal(); return; }
  await wait; if (!R || R.id !== id) return; R.open = performance.now() / 1000; sfx.rare(Math.max(...r.loot.map(giftRar)));
  setTimeout(() => { if (!R || R.id !== id) return; queue.unshift(...r.loot.map((e, k) => ({ kind: 'item', e, chest: id, k }))); nextReveal(); }, 1100);
}
function drawReveal(t) {
  const cv = $('rvCv'), W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!R || !W) return; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'), a = Math.max(0, t - R.t0), rk = R.kind === 'gold' ? 4 : R.kind === 'level' ? R.rar : R.kind === 'chest' ? R.rank : R.kind === 'gift' ? giftRar(R.g) : giftRar(R.e), q = RAR[rk], tall = H > W, cx = tall ? W / 2 : W * .36, cy = tall ? H * .4 : H * .54, k = Math.min(tall ? W : W * .62, H) ; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  // l'eau, de plus en plus profonde avec la rareté
  let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, q.dark); g.addColorStop(1, ['', '#23483f', '#08333c', '#061b38', '#1c1504', '#0c0424'][rk]); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const lit = R.kind === 'item' || R.open; if (lit) { c.save(); c.translate(cx, cy); c.rotate(t * .12); for (let i = 0; i < 14; i++) { c.rotate(Math.PI / 7); c.globalAlpha = .1 + .06 * (rk - 1); g = c.createLinearGradient(0, 0, 0, -k * .95); g.addColorStop(0, q.color); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-k * .02, 0); c.lineTo(-k * .11, -k); c.lineTo(k * .11, -k); c.lineTo(k * .02, 0); c.fill(); } c.restore(); }
  g = c.createRadialGradient(cx, cy, 0, cx, cy, k * .62); g.addColorStop(0, q.color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = lit ? .6 : .25; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  const r = mulberry32(8); for (let i = 0; i < 46 + rk * 14; i++) { const s = 1 + r() * 3.4, y = H - ((r() * H + t * (18 + r() * 50)) % (H + 20)), x = r() * W + Math.sin(t + i) * 9; c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, s, 0, 7); c.stroke(); }
  if (R.kind === 'gold') drawGold(c, a, t, cx, cy, Math.min(k, (tall ? W * .8 : W * .32) / .64));
  else if (R.kind === 'gift') drawGift(c, a, t, cx, cy, k, W, H);
  else if (R.kind === 'level') drawLevel(c, R.n, q, a, t, cx, cy, k, W, H);
  else if (R.kind === 'chest') { const sh = R.shake && !R.open ? t - R.shake : 0, o = R.open ? Math.min(1, (t - R.open) / .5) : 0, up = Math.min(1, a / .8), y = cy + k * .2 + (1 - up) ** 3 * H * .7 + Math.sin(t * 2) * 5; c.save(); c.translate(cx + Math.sin(sh * 46) * sh * 7, y); c.rotate(Math.sin(sh * 39) * sh * .07); const z = k / 120 * (1 + (R.open ? Math.sin(o * Math.PI) * .12 : 0)); c.scale(z, z); drawChest(c, R.rank, o, t); c.restore(); if (R.open) { c.globalAlpha = Math.max(0, (t - R.open - .55) / .5); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } }
  else { const z = Math.min(1, a / .45), e = 1 + 2.2 * (z - 1) ** 3 + 1.2 * (z - 1) ** 2, S = Math.min(k * .86, tall ? W * .8 : W * .33) * e, id = giftId(R.e); c.save(); c.translate(cx - S / 2, cy - S * .52 + Math.sin(t * 1.6) * 5); if (/^c\d/.test(id)) { drawCoins(c, R.e.c, S / 2, S * .42, S / 33, t); c.fillStyle = '#fff'; c.font = `900 ${S * .17}px system-ui,sans-serif`; c.textAlign = 'center'; c.fillText('+' + R.e.c, S / 2, S * .98); } else if (R.e.b) { c.translate(S / 2, S * .8); c.scale(S / 92, S / 92); drawChest(c, R.e.b, 0, t); } else if (OFFERS.some(o => o.id === R.offer)) { /* pack : montré par ses objets */ } else drawItem(c, id, S, S, t, mine()); c.restore(); if (!R.look && a < .35) { c.globalAlpha = 1 - a / .35; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } }
}

// un cadeau d'ami : le paquet descend en parachute, mon perso saute de joie, puis il l'ouvre
function drawGift(c, a, t, cx, cy, k, W, H) {
  const y0 = cy + k * .26, z = k * .24, f = Math.min(1, a / 1.15), land = 1 - (1 - f) ** 2, o = R.open ? t - R.open : 0, m = mine(), px = cx + k * .13, bx = cx - k * .2;
  c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.ellipse(cx, y0 + k * .02, k * .5, k * .06, 0, 0, 7); c.fill();
  const py = y0 - (1 - land) * (y0 + z * 2), sw = Math.sin(a * 4) * (1 - land) * .22, fold = Math.max(0, (a - 1.15) / .5); c.save(); c.translate(px, py); c.rotate(sw);
  if (fold < 1) { c.save(); c.globalAlpha = 1 - fold; c.translate(fold * z, 0); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = Math.max(1, k * .004); for (const s of [-.62, -.2, .2, .62]) { c.beginPath(); c.moveTo(0, -z * .8); c.lineTo(s * z, -z * 1.75); c.stroke(); } for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#fff' : '#ff5a6b'; const x0 = (-.7 + i * .35) * z, x1 = x0 + .35 * z; c.beginPath(); c.moveTo(x0, -z * 1.72); c.bezierCurveTo(x0 * .95, -z * 2.35, x1 * .95, -z * 2.35, x1, -z * 1.72); c.quadraticCurveTo((x0 + x1) / 2, -z * 1.82, x0, -z * 1.72); c.fill(); } c.restore(); }
  const hop = !R.open && a > 1.5 ? Math.max(0, Math.sin(t * 5)) * .05 : 0; c.scale(1 + hop, 1 - hop); pack(c, 0, 0, z, z * .88, RAR[giftRar(R.g)].color, '#fff', R.open ? Math.min(1, o / .7) : 0); c.restore();
  // mon perso : il lève la tête, puis saute (de plus en plus haut quand le paquet s'ouvre)
  const J = a < 1.15 ? 0 : Math.abs(Math.sin((a - 1.15) * (R.open ? 9 : 6))) * k * (R.open ? .12 : .06), s = k / 78, fit = fitOn(SEA.worn); if (!SEA.worn.body && has(CARTES[0])) fit.body = CARTES[0];
  c.fillStyle = 'rgba(0,8,18,.35)'; c.beginPath(); c.ellipse(bx, y0 + 2, 13 * s * (1 - J / k), 3 * s, 0, 0, 7); c.fill(); c.save(); c.translate(bx, y0 - J); drawLook(c, { fit, pet: null, color: m.color, dark: m.dark }, 1, s, t, { sy: 1 + (J < 3 ? -.05 : .04) }); c.restore();
  if (R.open) { const r = mulberry32(9); for (let i = 0; i < 70; i++) { const an = -Math.PI / 2 + (r() - .5) * 2.6, v = k * (.4 + r() * 1.1), q = 3 + r() * k * .012; c.save(); c.globalAlpha = Math.max(0, 1 - o / 1.5); c.translate(px + Math.cos(an) * v * o, y0 - z * .7 + Math.sin(an) * v * o + k * .7 * o * o); c.rotate(t * 6 + i); c.fillStyle = ['#ffe27a', '#fff', '#ff7a8c', '#8fd8ff', '#9df5b4'][i % 5]; c.fillRect(-q, -q * .5, q * 2, q); c.restore(); } if (o > 1.1) { c.globalAlpha = Math.min(1, (o - 1.1) / .4); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } }
}

// 0 à 0,62 s : le bloc de glace tremble, la boule arrive ; ensuite il éclate et le numéro bondit
function drawLevel(c, n, q, a, t, cx, cy, k, W, H) {
  const hit = .62, b = a - hit, z = k * .27, num = (s, al) => { c.save(); c.globalAlpha = al; c.font = `900 ${s}px "Nunito",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = q.dark; c.lineWidth = s * .2; c.strokeText(n, 0, s * .09); c.lineWidth = s * .11; c.strokeStyle = '#fff'; c.strokeText(n, 0, 0); const g = c.createLinearGradient(0, -s * .5, 0, s * .5); g.addColorStop(0, '#fff'); g.addColorStop(.35, q.color); g.addColorStop(1, q.dark); c.fillStyle = g; c.fillText(n, 0, 0); c.restore(); };
  c.save(); c.translate(cx, cy);
  if (b < 0) { const u = Math.min(1, a / .22), sh = Math.max(0, a - .3) * 16; c.translate(Math.sin(t * 60) * sh * .5, 0); c.scale(.7 + .3 * u, .7 + .3 * u); num(z * 1.15, 1); const g = c.createLinearGradient(-z, -z, z, z); g.addColorStop(0, 'rgba(240,252,255,.85)'); g.addColorStop(.5, 'rgba(150,215,255,.42)'); g.addColorStop(1, 'rgba(90,160,235,.72)'); rr(c, -z, -z, z * 2, z * 2, z * .28); c.fillStyle = g; c.fill(); c.strokeStyle = '#f2fcff'; c.lineWidth = z * .06; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = z * .05; c.lineCap = 'round'; c.beginPath(); c.moveTo(-z * .7, -z * .1); c.lineTo(-z * .7, -z * .55); c.quadraticCurveTo(-z * .7, -z * .72, -z * .5, -z * .72); c.moveTo(z * .5, z * .75); c.lineTo(z * .75, z * .4); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-z * 1.06, -z * .8); c.quadraticCurveTo(-z, -z * 1.2, -z * .4, -z * 1.14); c.quadraticCurveTo(0, -z * 1.26, z * .4, -z * 1.14); c.quadraticCurveTo(z, -z * 1.2, z * 1.06, -z * .8); for (let i = 5; i >= 0; i--) c.quadraticCurveTo(-z * 1.06 + (i + .5) * z * .353, -z * (.5 + (i % 2) * .14), -z * 1.06 + i * z * .353, -z * .84); c.fill(); c.restore();
    const v = Math.max(0, (a - .22) / .4), X = W * 1.1 + (cx - W * 1.1) * v, Y = H * .95 + (cy - H * .95) * v - Math.sin(v * Math.PI) * H * .28; if (v > 0) { c.save(); c.translate(X, Y); c.rotate(t * 14); const s = z * .34, w = c.createRadialGradient(-s * .4, -s * .4, 0, 0, 0, s); w.addColorStop(0, '#fff'); w.addColorStop(1, '#b9cdf2'); c.fillStyle = w; c.beginPath(); c.arc(0, 0, s, 0, 7); c.fill(); c.restore(); } return; }
  const r = mulberry32(n * 7 + 3), e = 1 - (1 - Math.min(1, b / .9)) ** 3;
  for (let i = 0; i < 34; i++) { const an = r() * 6.28, d = z * (.4 + r() * 2.6) * e, s = z * (.08 + r() * .24), x = Math.cos(an) * d, y = Math.sin(an) * d + b * b * z * 1.6; c.save(); c.globalAlpha = Math.max(0, 1 - b / 1.05); c.translate(x, y); c.rotate(an + b * (r() * 9 - 4)); if (i % 3) { c.fillStyle = i % 2 ? 'rgba(214,243,255,.92)' : 'rgba(130,200,250,.85)'; c.beginPath(); c.moveTo(-s, s * .5); c.lineTo(s * .2, -s); c.lineTo(s, s * .7); c.fill(); } else { c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, s * .6, 0, 7); c.fill(); } c.restore(); }
  const p = Math.min(1, b / .4), S = 1.15 + 1.1 * (1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2); num(z * S * (n > 9 ? .84 : 1), 1); c.restore();
  if (b < .16) { c.globalAlpha = 1 - b / .16; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}

// deux portes d'or qui s'ouvrent sur la lumière
function drawGold(c, a, t, cx, cy, k) {
  const o = Math.max(0, Math.min(1, (a - .55) / 1.1)), e = 1 - (1 - o) ** 3, w = k * .27, h = k * .72, sh = a < .55 ? Math.sin(a * 60) * a * 8 : 0; c.save(); c.translate(cx + sh, cy + h * .46);
  const arch = (x0, x1) => { c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0, -h * .62); c.quadraticCurveTo(x0, -h, (x0 + x1) / 2, -h); c.quadraticCurveTo(x1, -h, x1, -h * .62); c.lineTo(x1, 0); c.closePath(); };
  arch(-w * 1.16, w * 1.16); let g = c.createLinearGradient(-w, -h, w, 0); g.addColorStop(0, '#fff0b0'); g.addColorStop(.5, '#e2a01e'); g.addColorStop(1, '#8a5406'); c.fillStyle = g; c.fill(); c.lineWidth = k * .012; c.strokeStyle = '#5c3703'; c.stroke();
  c.save(); arch(-w, w); c.clip(); g = c.createRadialGradient(0, -h * .5, 0, 0, -h * .5, h * .7); g.addColorStop(0, '#fffdf0'); g.addColorStop(.5, '#ffe27a'); g.addColorStop(1, '#f0a51e'); c.fillStyle = g; c.fillRect(-w, -h, 2 * w, h);
  const r = mulberry32(5); for (let i = 0; i < 26; i++) { const q = (t * (.2 + r() * .3) + r()) % 1; c.globalAlpha = Math.sin(q * Math.PI); c.fillStyle = '#fff'; c.beginPath(); c.arc((r() - .5) * 2 * w, -q * h, k * (.004 + r() * .007), 0, 7); c.fill(); } c.globalAlpha = 1;
  if (o > .2) { c.save(); c.globalAlpha = Math.min(1, (o - .2) * 2); const s = w * 1.5; c.translate(-s / 2, -h * .62 + Math.sin(t * 2) * 4); drawItem(c, 'a-badass', s, s, t, mine()); c.restore(); }
  for (const d of [-1, 1]) { c.save(); c.translate(d * w, 0); c.transform(Math.max(.02, 1 - e * .93), d * -e * .22, 0, 1, 0, 0); c.translate(-d * w, 0); c.beginPath(); c.rect(d < 0 ? -w : 0, -h, w, h); g = c.createLinearGradient(d < 0 ? -w : 0, 0, d < 0 ? 0 : w, 0); g.addColorStop(0, '#f7c845'); g.addColorStop(.5, '#ffe58c'); g.addColorStop(1, '#c98513'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(110,64,4,.7)'; c.lineWidth = k * .008; c.stroke(); for (const y of [-.8, -.45]) { rr(c, (d < 0 ? -w : 0) + w * .16, h * y, w * .68, h * .27, k * .02); c.stroke(); } c.fillStyle = '#7a4803'; c.beginPath(); c.arc(d * w * .12, -h * .42, k * .014, 0, 7); c.fill(); c.restore(); }
  c.restore(); c.restore();
}

/* ---------- carrousel du salon ---------- */
let carI = 0, carT = 0, carL = [];
function carousel(t) {
  if (t - carT > 4.5) { carT = t; carI++; const o = carL[carI % carL.length]; if (!o) return; const cv = $('caCv'); cv.dataset.it = o.id; $('caTxt').innerHTML = `<small>Boutique</small><b>${esc(o.name)}</b>${coral(o.price)}`; $('carou').className = 'carou r' + (o.rar || o.chest); icons($('caTxt')); }
  paint($('caCv'), t);
}

/* ---------- cadeaux entre amis ---------- */
const NOTES = ['', 'Joyeux Noël ! 🎄', 'Bien joué ! 🏆', 'Pour toi ! 💙', 'On joue ? 🐺'];
function giveTo(id) {
  const it = ITEMS[id], L = (FR.data && FR.data.friends) || []; let who = null;
  openModal(`<div class="give"><div class="gvIt r${it.rar}">${cell(id)}</div><h2>Offrir : ${esc(it.name)}</h2>${L.length ? `<p>À qui ?</p><div class="gvF" id="gvTo">${L.map(f => `<button data-f="${f.id}">${esc(f.pseudo)}</button>`).join('')}</div><p>Ton mot</p><input class="gvMsg" id="gvMsg" maxlength="60" value="${NOTES[1]}" aria-label="Ton mot, 60 caractères au plus"><div class="gvF gvN" id="gvNo">${NOTES.slice(1).map(n => `<button>${n}</button>`).join('')}</div>
    <p class="hint" id="gvM"></p><div class="row"><button class="ghost" data-close>Annuler</button><button class="big" id="gvGo" disabled>Offrir ${coral(it.price)}</button></div><p class="hint">3 cadeaux par jour au plus. Un cadeau offert ne se reprend pas.</p>` : '<p>Ajoute d’abord un ami dans l’onglet Amis.</p><div class="row"><button class="big" id="gvFr">Mes amis</button></div>'}</div>`, box => {
    icons(box); const go = box.querySelector('#gvGo'); if (!go) { box.querySelector('#gvFr').onclick = () => { closeModal(); show('scrFriends'); }; return; }
    const inp = box.querySelector('#gvMsg'), say = t => { box.querySelector('#gvM').textContent = t; }; inp.onkeydown = e => e.stopPropagation(); inp.onfocus = () => { if (NOTES.includes(inp.value)) inp.select(); };
    box.querySelector('#gvTo').onclick = e => { const b = e.target.closest('button'); if (!b) return; box.querySelectorAll('#gvTo button').forEach(x => x.classList.toggle('on', x === b)); who = b.dataset.f; go.disabled = false; say(''); sfx.tap(); };
    box.querySelector('#gvNo').onclick = e => { const b = e.target.closest('button'); if (!b) return; inp.value = b.textContent; say(''); sfx.tap(); };
    go.onclick = async () => { go.disabled = true; const w = inp.value.trim(), k = NOTES.indexOf(w); try { await act('gift_item', { p_to: who, p_id: id, p_note: Math.max(1, k), ...(k > 0 || !w ? {} : { p_msg: w }) }); const n = L.find(f => f.id === who).pseudo; closeModal(); sfx.rare(3); toast(`🎁 <b>${esc(it.name)}</b> est parti chez ${esc(n)} !`, [], 6000); } catch (e) { sfx.no(); say(e.message); go.disabled = false; } };
  });
}
// un cadeau reçu : montré au salon, une seule fois
async function showGifts() {
  const w = SEA.week; if (!w || !w.gifts || !w.gifts.length || R || !document.querySelector('#scrOnline.on') || modalOpen()) return; const g = w.gifts; w.gifts = [];
  try { await rpc('ack_gifts'); } catch (e) { return; }
  for (const x of g) { const e = { i: x.i, from: x.from || 'Un ami', note: x.msg || NOTES[x.note] || '' }; queue.push({ kind: 'gift', g: e }, { kind: 'item', e }); } if (!R) nextReveal();
}

/* ---------- mise à jour ---------- */
const DRAW = { scrLocker: locker, scrPass: pass, scrShop: shop, scrCoral: coralPage };
// pastilles du pass (paliers et défis à récupérer) et du casier (coffres) : elles s'effacent dès que c'est pris
function badges() {
  const s = SEA.season, due = s && s.pass ? dueNow().length : 0, L = SEA.week && SEA.week.list, qd = L ? L.filter(q => !q.got && q.have >= q.goal).length + (L.every(q => q.got) && !SEA.week.chest ? 1 : 0) : 0;
  $('psN').hidden = !(due + qd); $('psN').textContent = due + qd; $('lkN').hidden = !SEA.chests.length; $('lkN').textContent = SEA.chests.length;
}
function redraw() {
  const on = SEA.live && ACC.on; document.querySelectorAll('#tabs [data-sea]').forEach(b => { b.hidden = !on; }); document.body.classList.toggle('season', on); requestAnimationFrame(fitBar);
  { const c = $('coIco').getContext('2d'); c.clearRect(0, 0, 44, 44); coralIcon(c, 22, 22, 1.82); }
  $('coN').textContent = SEA.ready ? SEA.coral.toLocaleString('fr') : '0'; badges(); const s = SEA.season;
  carL = Object.values(ITEMS).filter(i => i.src === 'shop' && !has(i.id)).concat(OFFERS.filter(o => o.pack)).sort((a, b) => b.rar - a.rar); $('carou').hidden = !on || !carL.length || !!(s && s.over);
  questChip(); if (!dirty) D = { ...SEA.worn }; const cur = document.querySelector('.screen.sea.on'); if (cur) DRAW[cur.id](); offerPass(); showGifts(); wakeSeason();
}
// à la création du compte (ou à la première visite de la saison) : le pass est proposé, une seule fois
let offering = false;
function offerPass() {
  if (offering) return;
  const s = SEA.season; if (!SEA.ready || !s || s.pass || s.over || SEA.coral < s.price || !document.querySelector('#scrOnline.on')) return;
  const key = 'ldm-pass-' + s.id + SEA.tag; try { if (localStorage.getItem(key)) return; } catch (e) { return; }
  offering = true; const wait = setInterval(() => {   // on attend que la fenêtre du compte soit refermée et que le joueur soit au salon
    if (SEA.ready && SEA.season && !SEA.season.pass && (modalOpen() || !document.querySelector('#scrOnline.on'))) return;
    clearInterval(wait); offering = false; if (!SEA.ready || !SEA.season || SEA.season.pass) return; try { localStorage.setItem(key, '1'); } catch (e) { /* stockage bloqué */ }
    openModal(`<div class="offer"><div class="ofPics">${['a-bonnet', 's-lutin', 's-bonhomme', 'p-cadeau'].map(i => cell(i)).join('')}</div><h2>Saison ${s.id} : ${esc(s.name)}</h2><p>Bienvenue ! Tu as <b>${SEA.coral} coraux</b>. Le pass en coûte ${s.price} et contient 30 paliers de cadeaux de Noël. Si tu le finis, tu récupères tes ${s.price} coraux.</p>
      <div class="row"><button class="ghost" data-of="no">Plus tard</button><button class="big" data-of="yes">Prendre le pass ${coral(s.price)}</button></div><p class="hint">Tu le retrouveras dans l’onglet Pass.</p></div>`, box => {
      icons(box); box.querySelector('[data-of=no]').onclick = () => closeModal(); box.querySelector('[data-of=yes]').onclick = e => run(e.currentTarget, async () => { await act('buy_pass'); closeModal(); show('scrPass'); await claim(dueNow()); });
    });
  }, 900);
}
const odds = k => { const o = CHESTS[k]; toast(`<b>Chances pour chaque élément</b> : ${o.odds.map((v, i) => v ? `${RAR[i + 1].name} ${String(v / 10).replace('.', ',')} %` : '').filter(Boolean).join(' · ')}. Une fois sur cinq, ${o.coral} coraux à la place.`, [], 12000); };
let lastLv = null;
// après une partie : un nouveau palier du pass est-il atteint ?
export function passCheck() {
  if (!SEA.ready || !SEA.season || SEA.season.over) return; const before = lastLv === null ? levelAt(SEA.season.pts) : lastLv;
  lastLv = before; questBefore = allQuests();
}
// la partie vient d'être comptée : nouveau palier, défis de la semaine qui se remplissent sous les yeux du joueur
let questBefore = null;
const allQuests = () => { const L = [['j', SEA.season && !SEA.season.over && SEA.day], ['s', SEA.week]].flatMap(([k, w]) => w && w.list ? w.list.map(q => ({ ...q, k })) : []); return L.length ? L : null; };
async function afterGame(box) {
  recordsAfter(box); if (!SEA.ready) return; const old = questBefore; questBefore = null; await loadSeason(); if (!SEA.season) return;
  const lv = levelAt(SEA.season.pts); if (lastLv !== null && lv > lastLv) { lastLv = lv; const g = levelGift(lv)[0]; sfx.rare(2); toast(SEA.season.pass ? `🎁 <b>Palier ${lv} atteint !</b> ${esc(giftName(g))}` : `<b>Palier ${lv}</b> : ${esc(giftName(g))} t’attend avec le pass`, [['Voir', () => show('scrPass')]], 9000); }
  const now = allQuests(); if (!old || !now || !box.isConnected) return;
  const mv = now.map(q => [q, old.find(o => o.k === q.k && o.n === q.n && o.kind === q.kind && o.mode === q.mode)]).filter(([q, o]) => o && !q.got && q.have > o.have); if (!mv.length) return;
  const d = document.createElement('div'); d.className = 'qEnd'; d.innerHTML = `<small>🎯 Tes défis</small>${mv.map(([q, o]) => `<p class="${q.have >= q.goal ? 'ok' : ''}"><span>${(QT[q.kind] || (() => 'Défi'))(q)}${q.mode ? ` · ${MODES[q.mode].name}` : ''}${q.k === 'j' ? ' · aujourd’hui' : ''}</span><i><u style="width:${o.have / q.goal * 100}%"></u></i><b>${o.have} / ${q.goal}</b></p>`).join('')}`; box.append(d);
  mv.forEach(([q, o], k) => setTimeout(() => {   // la barre monte, le compteur suit, puis le défi réussi s'allume
    const p = d.querySelectorAll('p')[k]; if (!p.isConnected) return; p.classList.add('go'); p.querySelector('u').style.width = Math.min(100, q.have / q.goal * 100) + '%'; const t0 = performance.now();
    const step = n => { const e = Math.min(1, (n - t0) / 900); p.querySelector('b').textContent = `${Math.round(o.have + (q.have - o.have) * e)} / ${q.goal}`; if (e < 1) requestAnimationFrame(step); else if (q.have >= q.goal) { p.classList.add('done'); p.querySelector('b').textContent = 'Réussi !'; sfx.rare(3); } }; requestAnimationFrame(step); sfx.coin();
  }, 500 + k * 700));
}
async function run(b, f) { if (b.disabled) return; b.disabled = true; try { await f(); } catch (e) { sfx.no(); toast(esc(e.message), [], 5000); b.disabled = false; } }
export function initSeasonUI() {
  reportHooks.done = afterGame; loadRecords();
  for (const id of Object.keys(PAGES)) showHooks[id] = () => { DRAW[id](); if (SEA.live) loadSeason(); };
  onSeason(redraw); redraw();
  $('carou').onclick = () => { sfx.tap(); aim = { id: $('caCv').dataset.it, t: Date.now(), go: true }; show('scrShop'); };
  $('qChip').onclick = () => { sfx.tap(); show('scrPass'); requestAnimationFrame(() => { const q = document.querySelector('#psBox .qs'); if (q) { q.scrollIntoView({ block: 'center' }); q.classList.add('aim'); } }); };
  document.querySelectorAll('.screen.sea').forEach(p => p.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.acc) openAccount(d.acc); else if ('retry' in d) loadSeason();
    else if ('open' in d) { queue.push(...SEA.chests.map(q => ({ kind: 'chest', id: q.id, rank: q.rank }))); nextReveal(); }
    else if (d.slot) { slot = d.slot; sfx.tap(); locker(); }
    else if ('wear' in d) { const id = d.wear; if (id && !has(id) && !(ACC.admin && peek)) return; if (id) D[slot] = id; else delete D[slot]; dirty = !same(D, SEA.worn); sfx.tap(); if (slot === 'dance') danceT = performance.now() / 1000; const y = p.scrollTop; locker(); p.scrollTop = y; }
    else if (d.quest) run(b, async () => { const w = SEA.week.list.find(q => q.n === +d.quest), g = (await act('claim_quest', { p_n: +d.quest })).gift; if (g[0] && g[0].b) reveal(g); else { sfx.coin(); toast(`<b>Défi réussi !</b> +${w.coral ? `${w.coral} coraux` : `${w.pts} points de ligue`}`, [], 4000); } });
    else if (d.day) run(b, async () => { const w = SEA.day.list.find(q => q.n === +d.day); await act('claim_daily', { p_n: +d.day }); sfx.coin(); toast(w ? `<b>Défi du jour réussi !</b> +${w.pts} points de ligue` : '<b>Les trois défis du jour !</b> +1 corail', [], 4000); });
    else if ('film' in d) run(b, async () => { await playTrailer(); b.disabled = false; });
    else if ('peek' in d) { peek = !peek; if (!peek) { D = { ...SEA.worn }; dirty = false; } sfx.tap(); locker(); } else if (d.goto) { sfx.tap(); show(d.goto); }
    else if ('try' in d) danceT = performance.now() / 1000; else if ('save' in d) run(b, () => keep());
    else if (d.set) { D = { ...SEA.sets[+d.set] }; dirty = !same(D, SEA.worn); sfx.tap(); locker(); }
    else if (d.keep) { if (SLOTS.some(([k]) => D[k] && !has(D[k]))) { toast('Un objet à l’essai ne peut pas être gardé.', [], 4000); return; } const s = Array.from({ length: 6 }, (_, k) => SEA.sets[k] || null), w = {}; for (const [k] of SLOTS) if (D[k]) w[k] = D[k]; s[+d.keep] = w; run(b, async () => { await saveOutfit(null, s); locker(); }); }
    else if (d.unset) { const s = Array.from({ length: 6 }, (_, k) => SEA.sets[k] || null); s[+d.unset] = null; run(b, async () => { await saveOutfit(null, s); locker(); }); }
    else if ('buypass' in d) run(b, async () => { await act('buy_pass'); await claim(dueNow()); });
    else if (d.claim) run(b, () => claim(dueNow()));
    else if (d.lv) { const n = +d.lv, s = SEA.season; if (s.pass && n <= levelAt(s.pts) && !s.claims.includes(n)) run(b, () => claim([n])); else reveal(fold(levelGift(n)), { look: true }); }
    else if (d.see) { const o = ITEMS[d.see] ? { i: d.see } : null, f = OFFERS.find(q => q.id === d.see); reveal(o ? [o] : f.pack || [{ b: f.chest }], { look: true, ...(b.classList.contains('si') ? { shop: d.see } : {}) }); }
  }));
  $('reveal').addEventListener('click', e => {
    const od = e.target.closest('[data-odds]'); if (od) { odds(+od.dataset.odds); return; }
    const b = e.target.closest('[data-rv]'); if (!b || !R) return; const a = b.dataset.rv;
    if (a === 'open') openChest(); else if (a === 'unwrap') { const me = R; me.busy = true; me.open = performance.now() / 1000; buttons(); sfx.poum(.7); sfx.rare(giftRar(me.g)); setTimeout(() => { if (R === me) nextReveal(); }, 1500); }
    else if (a === 'give') { const id = R.shop; queue = []; nextReveal(); giveTo(id); }
    else if (a === 'buy') { const o = ITEMS[R.shop] || OFFERS.find(q => q.id === R.shop), me = R; if (SEA.coral < o.price) { sfx.no(); toast('Il te manque des coraux.', [], 4000); return; } if (!me.sure) { me.sure = true; sfx.tap(); buttons(); setTimeout(() => { if (R === me && !me.paid) { me.sure = false; buttons(); } }, 3500); return; } me.paid = true; run(b, async () => { let r; try { r = await act('buy_item', { p_id: o.id }); } catch (x) { me.paid = me.sure = false; throw x; } queue = r.gift.filter(x => x.new !== false).map(x => ({ kind: 'item', e: x })); nextReveal(); }); }
    else if (a === 'skip') { queue = queue.filter(q => q.kind !== 'chest'); nextReveal(); } else if (a === 'next') nextReveal();
    else if (a === 'wear') { const it = itemOf(R.e.i); run(b, async () => { const w = { ...SEA.worn, [it.slot]: it.id }; if (it === MAP_SKIN) delete w.body; await saveOutfit(w, null); dirty = false; D = { ...SEA.worn }; sfx.tap(); nextReveal(); }); }
    else if (a === 'swap') run(b, async () => { const r = await act('swap_loot', { p_id: R.chest, p_k: R.k }); queue.unshift({ kind: 'item', e: r.loot, chest: R.chest, k: R.k }); nextReveal(); });
  });
}
