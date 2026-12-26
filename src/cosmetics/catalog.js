// Catalogue des objets de personnalisation. C'est la seule liste : tools/gen_items.mjs en tire la partie « données » de
// supabase/3-saisons.sql (prix, raretés, paliers). Après tout changement ici : relancer l'outil, puis le script dans Supabase.
//
// Raretés, comme les profondeurs de l'océan (choix de Clément) : 1 épipélagique … 5 hadale.
export const RAR = [null,
  { id: 1, name: 'Épipélagique', color: '#d8b98a', dark: '#6b5230' },
  { id: 2, name: 'Mésopélagique', color: '#3fc9c0', dark: '#0f5a5c' },
  { id: 3, name: 'Bathypélagique', color: '#2f8fe0', dark: '#0f3d73' },
  { id: 4, name: 'Abyssale', color: '#ffd84a', dark: '#6e5200' },
  { id: 5, name: 'Hadale', color: '#ff3f56', dark: '#5c0618' },
];
// emplacements de la tenue, dans l'ordre du casier. « body » : un habit ou un personnage entier.
export const SLOTS = [
  ['color', 'Couleur', '🎨'], ['body', 'Habit', '👕'], ['head', 'Tête', '🎩'], ['face', 'Visage', '🥸'], ['neck', 'Cou', '🧣'], ['feet', 'Pieds', '🥿'],
  ['dance', 'Danse', '💃'], ['badge', 'Blason', '🏷️'], ['frame', 'Cadre', '🖼️'], ['trail', 'Traînée', '✨'], ['pet', 'Animal', '🐾'], ['pelle', 'Pelle', '⛏️'],
];
export const ITEMS = {};
// src : pass | bonus | shop | chest | pack (dans un pack seulement) | snow (Déneigeuse) ; map : cartes où l'objet se porte tout seul une fois obtenu
const add = (slot, src, list, season = 1) => { for (const [id, name, rar, x = {}] of list) ITEMS[id] = { id, name, slot, src, rar, season, ...x }; };

add('color', 'pass', [['k-rouge', 'Rouge', 1, { hex: '#ff453a', dk: '#9e1a12' }], ['k-jaune', 'Jaune', 1, { hex: '#ffd60a', dk: '#93760a' }], ['k-violet', 'Violet', 1, { hex: '#a46bff', dk: '#552aa8' }], ['k-blanc', 'Blanc', 1, { hex: '#f4f4f4', dk: '#6f6f6f' }], ['k-vert', 'Vert', 1, { hex: '#34c759', dk: '#17702c' }], ['k-rose', 'Rose', 1, { hex: '#ff5fae', dk: '#a1286a' }]]);
add('color', 'chest', [['k-glacier', 'Bleu glacier', 1, { hex: '#62cdf5', dk: '#1f6c91' }], ['k-orange', 'Mandarine', 1, { hex: '#ff9330', dk: '#94480a' }], ['k-menthe', 'Menthe givrée', 2, { hex: '#8af0c8', dk: '#2a8767' }], ['k-nuit', 'Nuit polaire', 2, { hex: '#4b63e0', dk: '#1d2a7d' }], ['k-pain', 'Pain d’épices', 2, { hex: '#b5713c', dk: '#5b3013' }]]);

add('body', 'pass', [['s-poisson', 'Poisson', 1, { skin: 'fish', map: ['epave', 'dropper'] }], ['s-oiseau', 'Oiseau', 1, { skin: 'bird', map: ['epervier', 'nuages'] }], ['s-chevalier', 'Chevalier', 1, { skin: 'knight', map: ['drapeau'] }],
  ['h-noel', 'Pull de Noël', 4], ['s-lutin', 'Lutin', 4, { skin: 'elf', map: ['neige'] }], ['h-charbon', 'T-shirt Charbon grognon', 3], ['s-bonhomme', 'Bonhomme de neige', 5, { full: true }]]);
add('body', 'bonus', [['s-buisson', 'Buisson de Noël', 4, { full: true }]]);
add('body', 'shop', [['s-epices', 'Pain d’épices', 4, { full: true, price: 50 }], ['s-boule', 'Boule à neige', 4, { full: true, price: 50 }], ['h-smoking', 'Smoking de réveillon', 4, { price: 50 }], ['h-fete', 'Robe de fête', 4, { price: 50 }], ['s-givre', 'Loup de givre doré', 5, { full: true, price: 100 }]]);
add('body', 'pack', [['s-casse', 'Casse-noisette', 4, { full: true }]]);
add('body', 'chest', [['h-mariniere', 'Marinière des neiges', 2], ['h-laine', 'Pull en laine', 2], ['h-skate', 'T-shirt de skateur des neiges', 3], ['h-sapin', 'Robe sapin', 4]]);

add('head', 'pass', [['a-bonnet', 'Bonnet de Noël', 2], ['a-renne', 'Bonnet cornes de renne', 2], ['a-casquette', 'Casquette favelas', 2, { map: ['favelas'] }]]);
add('head', 'bonus', [['a-badass', 'Bonnet badass en or', 5]]);
add('head', 'shop', [['a-guirlande', 'Bonnet qui clignote', 2, { price: 20 }], ['a-persapin', 'Perruque sapin', 3, { price: 30 }], ['a-couronne', 'Couronne de Noël en diamant', 5, { price: 100 }]]);
add('head', 'chest', [['a-oreilles', 'Cache-oreilles', 1], ['a-pompon', 'Bonnet à pompon géant', 2], ['a-pergui', 'Perruque guirlande', 2], ['a-cheminee', 'Chapeau cheminée', 3], ['a-dinde', 'Dinde sur la tête', 3], ['a-mere', 'Perruque de Mère Noël', 3], ['a-traineau', 'Chapeau traîneau', 4], ['a-aureole', 'Auréole de guirlande', 4], ['a-berger', 'Étoile du berger', 5]]);
add('face', 'pass', [['a-barbe', 'Barbe du Père Noël', 2]]);
add('face', 'shop', [['a-sucre', 'Moustache en sucre d’orge', 2, { price: 20 }], ['a-ski', 'Masque de ski', 3, { price: 30 }]]);
add('face', 'chest', [['a-nez', 'Nez rouge', 1], ['a-frisee', 'Moustache frisée', 1], ['a-etoiles', 'Lunettes étoiles', 2], ['a-glacons', 'Barbe de glaçons', 3]]);
add('neck', 'chest', [['a-echarpe', 'Écharpe rayée', 1], ['a-noeud', 'Nœud papillon cadeau', 2], ['a-grelots', 'Collier de grelots', 3]]);
add('feet', 'pass', [['a-pantoufles', 'Pantoufles', 2]]);

add('dance', 'pass', [['d-salto', 'Salto', 4]]);
add('dance', 'chest', [['d-coucou', 'Coucou', 1], ['d-toupie', 'Toupie', 2], ['d-chapeau', 'Lancer de chapeau', 2], ['d-ange', 'Ange de neige', 3], ['d-glisse', 'Glissade', 3], ['d-boule', 'Boule de neige humaine', 4], ['d-feu', 'Feu d’artifice', 4], ['d-fonte', 'Fonte et regel', 5]]);
add('badge', 'pass', [['b-neige', 'Neige', 2]]);
add('badge', 'chest', [['b-sucre', 'Sucre d’orge', 1], ['b-etoiles', 'Nuit étoilée', 1], ['b-aurore', 'Aurore boréale', 3]]);
add('frame', 'pass', [['c-bois', 'Cadre en bois', 1], ['c-rouge', 'Cadre rouge', 2]]);
add('frame', 'shop', [['c-givre', 'Cadre givré', 1, { price: 10 }], ['c-kraft', 'Papier kraft et ficelle', 1, { price: 10 }]]);
add('trail', 'pass', [['t-flocon', 'Flocons', 2], ['t-bulle', 'Bulles', 1]]);
add('trail', 'shop', [['t-miettes', 'Miettes de pain d’épices', 1, { price: 10 }], ['t-confettis', 'Confettis de papier cadeau', 1, { price: 10 }]]);
add('trail', 'pack', [['t-rubans', 'Rubans', 2]]);
add('trail', 'chest', [['t-pas', 'Pas dans la neige', 1]]);
add('pet', 'pass', [['p-cadeau', 'Cadeau de compagnie', 2]]);
add('pet', 'shop', [['p-buche', 'Bûche à roulettes', 2, { price: 20 }], ['p-pingouin', 'Pingouin patineur', 3, { price: 30 }], ['p-renne', 'Renne d’or', 5, { price: 100 }]]);
add('pet', 'chest', [['p-souris', 'Souris au bonnet', 3], ['p-mini', 'Mini bonhomme de neige', 4]]);

// Déneigeuse : ils ne se gagnent qu'en balade, chacun à sa condition (vérifiée par snow_dig, supabase/4-defis.sql). need : [quoi, combien]
add('trail', 'snow', [['t-givre', 'Traînée de givre', 3, { need: ['kg', 10000] }]]);
add('neck', 'snow', [['a-vent', 'Écharpe au vent', 3, { need: ['mis', 10] }]]);
add('pet', 'snow', [['p-lanterne', 'Lanterne de la cour', 4, { need: ['cut', 2] }]]);
add('head', 'snow', [['a-yeti', 'Bonnet du yéti', 4, { need: ['obj', 10] }], ['a-rois', 'Couronne des rois', 5, { need: ['feve', 1] }]]);
add('pelle', 'snow', [['l-or', 'Pelle dorée', 5, { need: ['obj', 15] }]]);

// les trois persos du palier 1 sont un seul et même habit : il change selon la carte, ou reste sur le modèle choisi.
// (Dans la base, ce sont toujours trois objets ; « s-cartes » n'existe qu'à l'écran.)
export const CARTES = ['s-poisson', 's-oiseau', 's-chevalier'];
export const MAP_SKIN = { id: 's-cartes', name: 'Perso des cartes', slot: 'body', rar: 1, src: 'pass' };
export const BASE_DANCE = { id: 'd-saut', name: 'Saut', slot: 'dance', rar: 1, src: 'base' };
export const SEASON = { id: 1, name: 'Banquise Party', from: '2026-12-23', to: '2027-01-31', price: 100, step: 120 };
// coffres : nombre d'éléments, chances de chaque rareté (en ‰), coraux quand le tirage en donne (1 fois sur 5)
export const CHESTS = { 2: { n: 1, odds: [450, 400, 120, 27, 3], coral: 5 }, 3: { n: 2, odds: [200, 450, 250, 90, 10], coral: 10 }, 4: { n: 3, odds: [0, 350, 400, 210, 40], coral: 20 } };
// boutique : coffres (rachetables) et pack
export const OFFERS = [{ id: 'x-coffre2', name: 'Coffre mésopélagique', chest: 2, price: 20 }, { id: 'x-coffre3', name: 'Coffre bathypélagique', chest: 3, price: 30 }, { id: 'x-pack1', name: 'Pack Réveillon', price: 70, pack: [{ i: 's-casse' }, { i: 't-rubans' }, { b: 2 }], rar: 4 }];
// les 30 paliers de Clément : i objet, c coraux, b coffre (rareté)
const c10 = { c: 10 };
export const PASS = [[...['s-poisson', 's-oiseau', 's-chevalier', 'k-rouge', 'k-jaune', 'k-violet', 'k-blanc', 'k-vert', 'k-rose'].map(i => ({ i }))], { i: 'a-bonnet' }, c10, { b: 2 }, { i: 'b-neige' }, c10, { b: 3 }, { i: 't-flocon' }, { i: 'a-pantoufles' }, { i: 'h-noel' },
  c10, { i: 'c-bois' }, { b: 4 }, { i: 'a-renne' }, c10, { b: 2 }, { i: 's-lutin' }, { i: 'p-cadeau' }, c10, { i: 'h-charbon' },
  { i: 'd-salto' }, { i: 'c-rouge' }, c10, { i: 't-bulle' }, { i: 'a-barbe' }, c10, { b: 4 }, { i: 'a-casquette' }, { c: 30 }, { i: 's-bonhomme' },
  { i: 's-buisson' }, { i: 'a-badass' }].map(x => Array.isArray(x) ? x : [x]);
// points demandés par le palier n (1 à 30, puis 31 = 3800, 32 = 4000, ensuite 5 coraux tous les 120 points)
export const levelPts = n => n >= 33 ? 4000 + (n - 32) * SEASON.step : n === 32 ? 4000 : n === 31 ? 3800 : n === 30 ? 3600 : (n - 1) * SEASON.step;
export const levelGift = n => PASS[n - 1] || [{ c: 5 }];
export function levelAt(pts) { let n = 0; while (levelPts(n + 1) <= pts) n++; return n; }
