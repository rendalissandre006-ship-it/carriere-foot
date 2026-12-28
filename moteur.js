/* Moteur du jeu : calendrier, matchs, classements, coupes, saisons.
   Aucun affichage ici, et aucune donnée de club : tout vient du dossier "donnees". */
(function (racine) {
'use strict';
const VERSION = 2;

/* ---------- Outils ---------- */
const slug = s => s.replace(/[ıøØłŁßđĐæðþ]/g, c => ({ı:'i','ø':'o','Ø':'O','ł':'l','Ł':'L','ß':'ss','đ':'d','Đ':'D','æ':'ae','ð':'d','þ':'th'}[c]))
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const somme = (l, f) => l.reduce((t, x) => t + f(x), 0);

// Hasard reproductible : l'état du générateur est gardé dans la partie.
function tirage(etat) {
  etat.graine = (etat.graine + 0x6D2B79F5) | 0;
  let t = etat.graine;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// Valeur fixe entre 0 et 1 tirée d'un texte : elle ne change jamais pour un même joueur.
function fixe(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
const entier = (etat, n) => Math.floor(tirage(etat) * n);
function melange(etat, l) {
  l = l.slice();
  for (let i = l.length - 1; i > 0; i--) { const j = entier(etat, i + 1); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
function auPoids(etat, l, poids) {
  let r = tirage(etat) * somme(l, poids);
  for (const x of l) { r -= poids(x); if (r <= 0) return x; }
  return l[l.length - 1];
}

/* ---------- Calendrier de la saison ----------
   38 week-ends de championnat (34 pour les championnats à 18 clubs) et
   17 soirées européennes placées entre les journées.
   Ces créneaux ne doivent pas changer : les sauvegardes retiennent leur numéro. */
const PAUSES_34 = [17, 18, 19, 31];
// Une deuxième division finit deux week-ends plus tôt : les barrages se jouent avant la fin de la saison.
const PAUSES_BAS = [17, 18, 36, 37];
const EUROPE_APRES = [4, 6, 9, 11, 13, 15, 20, 21, 24, 25, 28, 29, 32, 33, 35, 36, 37];
const TOURS = ['Phase de ligue', 'Barrages', 'Huitièmes', 'Quarts', 'Demi-finales', 'Finale'];
const CRENEAUX = [];
for (let w = 0, e = 0; w < 38; w++) {
  CRENEAUX.push({ type: 'C', w, jour: 7 * w });
  while (EUROPE_APRES[e] === w) { CRENEAUX.push({ type: 'E', e, jour: 7 * w + (e === 16 ? 7 : 4) }); e++; }
}
const tourEurope = e => e < 8 ? { tour: 0, manche: e } : e < 16 ? { tour: 1 + ((e - 8) >> 1), manche: (e - 8) % 2 } : { tour: 5, manche: 0 };
const dateCreneau = (etat, i) => dateJour(etat, CRENEAUX[i].jour);
function dateJour(etat, jour = etat.jour) {
  const an = 2026 + etat.saison - 1, d = new Date(an, 7, 22);
  d.setDate(d.getDate() + (6 - d.getDay() + 7) % 7 + jour);
  return d;
}
function journeeDuWeekend(nbJournees, w, pauses = PAUSES_34) {
  if (nbJournees >= 38) return w < nbJournees ? w : -1;
  if (pauses.includes(w)) return -1;
  return w - pauses.filter(p => p < w).length;
}
function rencontres(etat, clubs) {
  const l = melange(etat, clubs), n = l.length, aller = [];
  for (let j = 0; j < n - 1; j++) {
    const jour = [];
    for (let i = 0; i < n / 2; i++) {
      const a = i === 0 ? n - 1 : (j + i) % (n - 1), b = (j - i + n - 1) % (n - 1);
      const dom = i === 0 ? j % 2 === 0 : i % 2 === 1;
      jour.push(dom ? [l[a], l[b], null, null] : [l[b], l[a], null, null]);
    }
    aller.push(jour);
  }
  return aller.concat(aller.map(jour => jour.map(m => [m[1], m[0], null, null])));
}

/* ---------- Effectifs et compositions ---------- */
// Lignes [défenseurs, milieux, attaquants] : elles décident du poste de chaque place.
const FORMATIONS = { '4-3-3': [4, 3, 3], '4-4-2': [4, 4, 2], '3-4-3': [3, 4, 3], '3-5-2': [3, 5, 2], '4-5-1': [4, 5, 1], '5-3-2': [5, 3, 2],
  '4-2-3-1': [4, 3, 3], '4-3-1-2': [4, 4, 2], '4-1-4-1': [4, 3, 3], '3-4-2-1': [3, 4, 3], '5-4-1': [5, 4, 1], '4-2-4': [4, 2, 4] };
// Place sur le terrain [largeur 0-100, profondeur 0-100, sigle], dans l'ordre gardien, défense, milieu, attaque.
const G_ = [50, 4, 'G'], D4 = [[13, 27, 'DG'], [37, 21, 'DC'], [63, 21, 'DC'], [87, 27, 'DD']], D3 = [[26, 22, 'DC'], [50, 19, 'DC'], [74, 22, 'DC']], D5 = [[9, 33, 'PG'], [29, 22, 'DC'], [50, 19, 'DC'], [71, 22, 'DC'], [91, 33, 'PD']];
const DISPOSITIONS = {
  '4-3-3': [G_, ...D4, [27, 50, 'MC'], [50, 42, 'MDC'], [73, 50, 'MC'], [16, 73, 'AG'], [50, 81, 'BU'], [84, 73, 'AD']],
  '4-4-2': [G_, ...D4, [13, 53, 'MG'], [37, 46, 'MC'], [63, 46, 'MC'], [87, 53, 'MD'], [37, 78, 'BU'], [63, 78, 'BU']],
  '3-4-3': [G_, ...D3, [11, 49, 'PG'], [38, 44, 'MC'], [62, 44, 'MC'], [89, 49, 'PD'], [20, 73, 'AG'], [50, 80, 'BU'], [80, 73, 'AD']],
  '3-5-2': [G_, ...D3, [9, 49, 'PG'], [30, 51, 'MC'], [50, 41, 'MDC'], [70, 51, 'MC'], [91, 49, 'PD'], [37, 78, 'BU'], [63, 78, 'BU']],
  '4-5-1': [G_, ...D4, [12, 57, 'MG'], [31, 48, 'MC'], [50, 41, 'MDC'], [69, 48, 'MC'], [88, 57, 'MD'], [50, 80, 'BU']],
  '5-3-2': [G_, ...D5, [28, 48, 'MC'], [50, 42, 'MDC'], [72, 48, 'MC'], [37, 77, 'BU'], [63, 77, 'BU']],
  '4-2-3-1': [G_, ...D4, [36, 42, 'MDC'], [50, 63, 'MOC'], [64, 42, 'MDC'], [15, 68, 'AG'], [50, 83, 'BU'], [85, 68, 'AD']],
  '4-3-1-2': [G_, ...D4, [27, 47, 'MC'], [50, 40, 'MDC'], [50, 63, 'MOC'], [73, 47, 'MC'], [36, 80, 'BU'], [64, 80, 'BU']],
  '4-1-4-1': [G_, ...D4, [35, 55, 'MC'], [50, 37, 'MDC'], [65, 55, 'MC'], [13, 60, 'AG'], [50, 81, 'BU'], [87, 60, 'AD']],
  '3-4-2-1': [G_, ...D3, [10, 50, 'PG'], [38, 43, 'MC'], [62, 43, 'MC'], [90, 50, 'PD'], [33, 68, 'MO'], [50, 83, 'BU'], [67, 68, 'MO']],
  '5-4-1': [G_, ...D5, [14, 52, 'MG'], [38, 44, 'MC'], [62, 44, 'MC'], [86, 52, 'MD'], [50, 78, 'BU']],
  '4-2-4': [G_, ...D4, [37, 45, 'MC'], [63, 45, 'MC'], [13, 74, 'AG'], [38, 81, 'BU'], [62, 81, 'BU'], [87, 74, 'AD']],
};
const TACTIQUES = {
  equilibre: { nom: 'Équilibré', att: 0, mil: 0, def: 0, fatigue: 1 },
  offensif: { nom: 'Offensif', att: 4, mil: 0, def: -4, fatigue: 1.1 },
  defensif: { nom: 'Défensif', att: -4, mil: -1, def: 4, fatigue: .9 },
  pressing: { nom: 'Pressing haut', att: 1.5, mil: 4, def: -1.5, fatigue: 1.45 },
  contre: { nom: 'Contre-attaque', att: 2, mil: -4, def: 1.5, fatigue: 1 },
};
const postes = f => { const [d, m, a] = FORMATIONS[f] || FORMATIONS['4-3-3']; return ['G', ...'D'.repeat(d), ...'M'.repeat(m), ...'A'.repeat(a)]; };

/* Consignes d'équipe. Le choix du milieu est neutre. */
const CONSIGNES = {
  pressing: { nom: 'Pressing', phase: 'Sans ballon', choix: [['Attendre', { mil: -1.5, def: 1, f: .92 }], ['Normal', {}], ['Haut', { mil: 1.8, def: -1, f: 1.14 }]] },
  ligne: { nom: 'Ligne défensive', phase: 'Sans ballon', choix: [['Basse', { def: 1.5, mil: -1, att: -.5 }], ['Normale', {}], ['Haute', { mil: 1.3, att: .6, def: -1.5 }]] },
  duel: { nom: 'Engagement', phase: 'Sans ballon', choix: [['Prudent', { def: -1, c: .55 }], ['Normal', {}], ['Agressif', { def: 1.2, c: 1.7, f: 1.04 }]] },
  tempo: { nom: 'Tempo', phase: 'Avec ballon', choix: [['Lent', { att: -.9, mil: 1, f: .94 }], ['Normal', {}], ['Rapide', { att: 1.2, mil: -1, f: 1.07 }]] },
  passes: { nom: 'Passes', phase: 'Avec ballon', choix: [['Courtes', { mil: 1.2, att: -.8 }], ['Mixtes', {}], ['Directes', { att: 1.2, mil: -1.5 }]] },
  largeur: { nom: 'Largeur', phase: 'Avec ballon', choix: [['Étroite', { mil: 1, att: -.7 }], ['Normale', {}], ['Large', { att: .9, mil: -.9 }]] },
  transition: { nom: 'À la récupération', phase: 'Transition', choix: [['Garder le ballon', { mil: 1, att: -.8 }], ['Équilibré', {}], ['Contre rapide', { att: 1.1, mil: -1 }]] },
  perte: { nom: 'À la perte', phase: 'Transition', choix: [['Se replier', { def: 1, att: -.8 }], ['Équilibré', {}], ['Presser aussitôt', { mil: 1.3, def: -.9, f: 1.08 }]] },
};
/* Rôles par ligne : petit effet collectif, plus un bonus ou un malus selon les qualités du joueur. */
const ROLES = {
  G: { ligne: { nom: 'Gardien de ligne', def: .3, cle: ['reflexes', 'mains'] }, libero: { nom: 'Gardien libéro', mil: .6, def: -.3, cle: ['relance', 'sorties'] } },
  D: { strict: { nom: 'Défenseur strict', def: .5, att: -.3, cle: ['tacle', 'marquage', 'force'] }, relanceur: { nom: 'Relanceur', mil: .5, def: -.2, cle: ['passe', 'sangfroid', 'placement'] }, lateral: { nom: 'Latéral offensif', att: .5, def: -.4, cle: ['vitesse', 'centre', 'endurance'] } },
  M: { sentinelle: { nom: 'Sentinelle', def: .6, att: -.4, cle: ['tacle', 'placement', 'marquage'] }, relayeur: { nom: 'Relayeur', mil: .4, cle: ['endurance', 'passe', 'travail'] }, meneur: { nom: 'Meneur de jeu', att: .5, def: -.4, cle: ['vision', 'passe', 'technique'] }, infiltreur: { nom: 'Milieu offensif', att: .6, def: -.5, cle: ['finition', 'vitesse', 'dribble'] } },
  A: { buteur: { nom: 'Buteur de surface', att: .5, mil: -.4, cle: ['finition', 'placement', 'sangfroid'] }, pivot: { nom: 'Pivot', att: .3, cle: ['force', 'tete', 'technique'] }, ailier: { nom: 'Ailier de débordement', att: .4, def: -.2, cle: ['vitesse', 'centre', 'dribble'] }, interieur: { nom: 'Attaquant intérieur', att: .5, mil: -.3, cle: ['dribble', 'finition', 'technique'] }, faux9: { nom: 'Faux neuf', mil: .6, att: -.2, cle: ['vision', 'passe', 'technique'] } },
};
const ATTRIBUTS = {
  Technique: { finition: 'Finition', dribble: 'Dribble', passe: 'Passe', technique: 'Technique', centre: 'Centre', tete: 'Jeu de tête', tacle: 'Tacle', marquage: 'Marquage' },
  Mental: { vision: 'Vision du jeu', placement: 'Placement', sangfroid: 'Sang-froid', travail: 'Volume de jeu', determination: 'Détermination', leadership: 'Leadership' },
  Physique: { vitesse: 'Vitesse', endurance: 'Endurance', force: 'Puissance', detente: 'Détente' },
  Gardien: { reflexes: 'Réflexes', mains: 'Prise de balle', sorties: 'Sorties', relance: 'Relance' },
};
const PROFIL = {
  G: { finition: -11, dribble: -9, passe: -3, technique: -5, centre: -11, tete: -9, tacle: -10, marquage: -10, vision: -4, vitesse: -5, endurance: -3, travail: -2, detente: 1, reflexes: 1.5, mains: 1.5, sorties: .5, relance: 0 },
  D: { finition: -5, dribble: -2.500, passe: -.5, technique: -1, centre: -1.5, tete: .5, tacle: 1.8, marquage: 1.8, vision: -2, placement: 1, force: 1, reflexes: -14, mains: -14, sorties: -14, relance: -14 },
  M: { finition: -1.5, dribble: .3, passe: 1.5, technique: 1.2, centre: 0, tete: -2, tacle: 0, marquage: -.5, vision: 1.3, travail: 1, endurance: 1, force: -.5, reflexes: -14, mains: -14, sorties: -14, relance: -14 },
  A: { finition: 1.8, dribble: 1.4, passe: -.3, technique: 1, centre: 0, tete: -.3, tacle: -5, marquage: -6, vision: 0, vitesse: 1.3, travail: -.5, reflexes: -14, mains: -14, sorties: -14, relance: -14 },
};
const TONS = { motiver: 'Motiver', calmer: 'Rassurer', exiger: 'Exiger plus', feliciter: 'Féliciter' };

/* Coupes nationales : jours comptés depuis le premier match, placés entre les dates de championnat et d'Europe. */
const JOURS_COUPE = [123, 137, 165, 193, 221, 263], TOURS_COUPE = ['32es de finale', '16es de finale', '8es de finale', 'Quarts de finale', 'Demi-finales', 'Finale'], JOUR_DEBUT = -10;
/* Barrages entre deux divisions, au format réel de la France : le 4e reçoit le 5e, le 3e reçoit le vainqueur (match unique, tirs au but aussitôt),
   puis aller-retour contre le 16e de la première division, qui reçoit au retour. */
const BARRAGE = 'bar-', JOURS_BARRAGES = [248, 251, 261, 265], TOURS_BARRAGES = ['premier tour', 'deuxième tour', 'finale aller', 'finale retour'];

function creer(championnats, europe, nationales = racine.COUPES || []) {
  const champs = championnats, clubs = {}, exterieurs = {}, invites = {};
  for (const c of nationales) for (const k of c.clubs) invites[k.id] = { ...k, exterieur: true, joueurs: [] };
  for (const c of champs) for (const k of c.clubs) {
    if (clubs[k.id]) throw new Error('Deux clubs ont le même id : ' + k.id);
    const vus = {};
    clubs[k.id] = { ...k, championnat: c.id, pays: c.code, joueurs: k.joueurs.map(j => {
      let id = k.id + '/' + slug(j.nom); if (vus[id]) id += '-' + (++vus[id]); else vus[id] = 1;
      return { ...j, id, club: k.id, ...(racine.CAPITAINES?.[k.id] === j.nom ? { cap: 1 } : {}) };
    }) };
  }
  for (const k of (europe ? europe.clubs : [])) if (!clubs[k.id]) exterieurs[k.id] = { ...k, exterieur: true, joueurs: [] };
  // Sélections nationales : « s-FRA » est un club à part, dont l'effectif est la liste des joueurs appelés. Sans liste, elle n'a qu'une force.
  const pays = {}; if (racine.Selections && racine.Gestion) for (const [k, [nom, , , a, b, force]] of Object.entries(racine.SELECTIONS?.nations || {})) pays['s-' + k] = { id: 's-' + k, nom, court: nom, couleurs: [a, b], pays: k, force, joueurs: [], selection: k, ...(racine.SELECTIONS.listes[k] ? {} : { exterieur: true }) };
  const club = id => clubs[id] || exterieurs[id] || invites[id] || pays[id] || { id, nom: id, court: id, couleurs: ['#777', '#ccc'], pays: '?', force: 70, joueurs: [], exterieur: true };
  const champ = id => champs.find(c => c.id === id);
  /* Divisions : un club change de championnat quand il monte ou descend. etat.ligues n'existe qu'après la première saison
     avec montées et descentes. Avant, chaque club joue dans le championnat de son fichier. */
  const etages = champs.filter(c => c.monte && champ(c.monte)), pauses = c => c.monte ? PAUSES_BAS : PAUSES_34;
  const membres = (etat, id) => (etat.ligues?.[id] || champ(id).clubs.map(k => k.id)).slice();
  const ligueDe = (etat, cid) => { for (const id in etat.ligues) if (etat.ligues[id].includes(cid)) return id; return club(cid).championnat; };
  const division = (etat, cid) => champ(ligueDe(etat, cid))?.monte ? 2 : club(cid).division || 1;
  let cache = new Map(), cacheClef = null;

  const parIdFixe = new Map(); for (const k of Object.values(clubs)) for (const j of k.joueurs) parIdFixe.set(j.id, j);
  const vider = () => { cacheClef = null; gestion?.selections?.oublier(); };
  const clubDe = (etat, id) => etat.transferts[id] || id.split('/')[0];
  // Potentiel : fixe pour chaque joueur, calculé à partir de son âge et de sa note de départ.
  function potentiel(j, note, age) {
    const h = fixe('pot' + j.id), a = j.age, plus = a <= 18 ? 9 + 11 * h : a <= 20 ? 5 + 11 * h : a <= 22 ? 3 + 8 * h : a <= 24 ? 1 + 6 * h : a <= 26 ? 3 * h : 0;
    return Math.max(note, Math.round(Math.min(95, j.note + plus)));
  }
  function effectif(etat, cid) {
    if (pays[cid]) return gestion.selections.equipe(etat, cid);
    const clef = etat.cle + ':' + etat.saison;
    if (clef !== cacheClef) { cache = new Map(); cacheClef = clef; }
    if (cache.has(cid)) return cache.get(cid);
    const lire = j => { const note = Math.round(borne(j.note + (etat.evolution[j.id] || 0), 40, 95)); return { ...j, club: cid, age: j.age + etat.saison - 1, note, pot: potentiel(j, note), num: etat.numeros?.[j.id] ?? j.num }; };
    const lireEspoir = (e, orig) => { const id = orig + '/espoir-' + e.n, note = Math.round(borne(e.r + (etat.evolution[id] || 0), 40, 95)); return { id, club: cid, nom: e.nom || 'Espoir ' + e.n, espoir: true, poste: e.p, age: e.a + etat.saison - e.s, note, pot: Math.max(note, e.pot || note + (fixe(id) * 14 | 0)), nat: e.nat || '', num: etat.numeros?.[id] ?? null, photo: null }; };
    const l = club(cid).joueurs.filter(j => !etat.partis[j.id] && !etat.transferts[j.id]).map(lire);
    for (const e of etat.espoirs[cid] || []) if (!etat.transferts[cid + '/espoir-' + e.n]) l.push(lireEspoir(e, cid));
    for (const id in etat.transferts) if (etat.transferts[id] === cid && !etat.partis[id]) {
      const j = parIdFixe.get(id); if (j) { l.push(lire(j)); continue; }
      const [orig, n] = id.split('/espoir-'), e = (etat.espoirs[orig] || []).find(x => x.n === +n); if (e) l.push(lireEspoir(e, orig));
    }
    cache.set(cid, l);
    return l;
  }
  const origine = id => parIdFixe.get(id) || null; // la fiche d'un vrai joueur telle qu'écrite dans les données, même s'il a quitté le jeu
  const estHumain = (etat, cid) => etat.entraineurs.some(e => e.club === cid);
  const dirige = (etat, cid) => estHumain(etat, cid) || !!pays[cid] && gestion.selections.dirige(etat, cid); // un club ou une sélection dirigés par quelqu'un
  const forme = (etat, id) => Math.round(etat.forme[id] ?? 100);
  const blesse = (etat, id) => (etat.blessures[id] ?? -1) >= etat.creneau || (etat.suspendus[id] ?? -1) >= etat.creneau;
  const suspendu = (etat, id) => (etat.suspendus[id] ?? -1) >= etat.creneau;
  const moral = (etat, id) => etat.moral[id] ?? 70;
  function attributs(etat, j) {
    const base = 3 + (j.note - 40) * .3, p = PROFIL[j.poste], t = etat.travail[j.id] || {}, o = {};
    for (const g of Object.values(ATTRIBUTS)) for (const k in g) o[k] = Math.round(borne(base + (p[k] || 0) + (fixe(k + j.id) - .5) * 5 + (t[k] || 0) - (k === 'vitesse' && j.age > 31 ? (j.age - 31) * .7 : 0), 1, 20));
    if (j.cap) o.leadership = Math.max(o.leadership, 16); // capitaine de son club dans la réalité : donnees/capitaines.js
    return o;
  }
  // Écart entre les qualités demandées par un rôle et le niveau moyen du joueur.
  function aisance(etat, j, poste, role) {
    const r = ROLES[poste]?.[role]; if (!r || !j) return 0;
    const a = attributs(etat, j), base = 3 + (j.note - 40) * .3; return borne((somme(r.cle, k => a[k]) / r.cle.length - base) * .55, -2.5, 2.5);
  }
  // Motivation à l'entraînement, après une discussion : elle ajoute ou retire un demi-point au plus.
  const motivation = (etat, j) => etat.gestion?.[j.club]?.elan?.[j.id] && gestion?.discussions ? gestion.discussions.elan(etat, j.club, j.id) * racine.Discussions.NOTE_ELAN : 0;
  const valeur = (etat, j, poste) => (j.note - (j.poste === poste ? 0 : poste === 'G' || j.poste === 'G' ? 40 : 7)) * (.82 + .18 * forme(etat, j.id) / 100) * (1 + (moral(etat, j.id) - 70) * .0006) + motivation(etat, j);

  // Le côté ne sert qu'à choisir la place dans le onze automatique, il ne change pas le niveau.
  const cotes = {}; for (const c of 'GD') for (const id of (racine.COTES?.[c] || '').split(/\s+/)) cotes[id] = c;
  function malusCote(j, place) {
    if (j.poste !== 'D' && j.poste !== 'A') return 0; const c = cotes[j.id] || 'C', veut = /^(DG|PG|AG|MG)$/.test(place) ? 'G' : /^(DD|PD|AD|MD)$/.test(place) ? 'D' : 'C';
    return c === veut ? (j.poste === 'A' && c === 'C' ? -j.note * .004 : 0) : j.poste === 'A' ? (veut === 'C' ? 2 : c === 'C' ? 2.5 : 3) : veut === 'C' ? 6 : c === 'C' ? 4 : 3;
  }
  // Joueurs utilisables : la réserve est laissée de côté, sauf s'il manque du monde (moins de 14 joueurs, ou plus de gardien).
  const reserve = (etat, j) => !!etat.gestion?.[j.club]?.reserve?.[j.id];
  function groupe(etat, cid) {
    const l = effectif(etat, cid); if (!estHumain(etat, cid)) return l;
    const a = l.filter(j => !reserve(etat, j)), ok = a.filter(j => !blesse(etat, j.id));
    return ok.length >= 14 && ok.some(j => j.poste === 'G') ? a : l;
  }
  // Ce que vaut un joueur à une place quand il faut choisir : on ne le sort de sa ligne que s'il est vraiment meilleur que les autres.
  const HORS_LIGNE = 5, choix = (etat, j, p, place) => valeur(etat, j, p) - malusCote(j, place) - (j.poste === p ? 0 : HORS_LIGNE);
  // Le onze automatique : le meilleur total, et non le meilleur à chaque place l'une après l'autre (un grand attaquant finirait en défense).
  function meilleurOnze(etat, cid, formation) {
    const dispo = groupe(etat, cid).filter(j => !blesse(etat, j.id)), ps = postes(formation), P = {}, pris = new Set(); for (const p of ps) P[p] ??= dispo.map(j => choix(etat, j, p, ''));
    const V = ps.map((p, i) => { const place = DISPOSITIONS[formation]?.[i][2] || ''; return dispo.map((j, k) => P[p][k] + malusCote(j, '') - malusCote(j, place)); });
    const xi = V.map(l => { let b = -1; l.forEach((x, k) => { if (!pris.has(k) && (b < 0 || x > l[b])) b = k; }); pris.add(b); return b; }), v = (i, k) => k < 0 ? -99 : V[i][k];
    for (let tour = 0, mieux = true; mieux && tour < 12; tour++) {
      mieux = false;
      for (let i = 0; i < xi.length; i++) {
        for (let k = 0; k < dispo.length; k++) if (!pris.has(k) && v(i, k) > v(i, xi[i]) + 1e-9) { pris.delete(xi[i]); pris.add(k); xi[i] = k; mieux = true; }
        for (let n = i + 1; n < xi.length; n++) {
          const a = xi[i], b = xi[n], s = v(i, a) + v(n, b); if (v(i, b) + v(n, a) > s + 1e-9) { xi[i] = b; xi[n] = a; mieux = true; continue; }
          // Un remplaçant prend l'une des deux places et le titulaire glisse vers l'autre.
          for (let k = 0; k < dispo.length; k++) if (!pris.has(k)) { const x = v(i, k) + v(n, a), y = v(n, k) + v(i, b); if (Math.max(x, y) <= s + 1e-9) continue; if (x >= y) { pris.delete(b); xi[i] = k; xi[n] = a; } else { pris.delete(a); xi[n] = k; xi[i] = b; } pris.add(k); mieux = true; break; }
        }
      }
    }
    return xi.map(k => k < 0 ? null : dispo[k].id);
  }
  // Composition d'un entraîneur, réparée si un joueur manque (blessure, départ, fichier corrigé).
  function composition(etat, cid) {
    const c = etat.compos[cid] || { formation: '4-3-3', tactique: 'equilibre', onze: null }, plus = { consignes: c.consignes || {}, roles: c.roles || [] };
    const f = FORMATIONS[c.formation] ? c.formation : '4-3-3', t = TACTIQUES[c.tactique] ? c.tactique : 'equilibre';
    if (!c.onze || c.auto) return { formation: f, tactique: t, onze: meilleurOnze(etat, cid, f), auto: true, remplaces: [], ...plus };
    const dispo = new Map(groupe(etat, cid).filter(j => !blesse(etat, j.id)).map(j => [j.id, j])), pris = new Set(), ps = postes(f), remplaces = [];
    const onze = ps.map((_, i) => { const id = c.onze[i]; if (id && dispo.has(id) && !pris.has(id)) { pris.add(id); return id; } return null; });
    onze.forEach((id, i) => {
      if (id) return;
      let b = null, v = -1;
      for (const j of dispo.values()) if (!pris.has(j.id)) { const x = choix(etat, j, ps[i], DISPOSITIONS[f]?.[i][2] || ''); if (x > v) { v = x; b = j; } }
      if (b) { pris.add(b.id); onze[i] = b.id; remplaces.push(b.id); }
    });
    return { formation: f, tactique: t, onze, auto: false, remplaces, ...plus };
  }
  function lignes(etat, cid, compo) {
    if (club(cid).exterieur) { const f = club(cid).force; return { att: f, mil: f, def: f }; }
    const parId = new Map(effectif(etat, cid).map(j => [j.id, j])), ps = postes(compo.formation), t = TACTIQUES[compo.tactique];
    let s = { G: [], D: [], M: [], A: [] };
    compo.onze.forEach((id, i) => s[ps[i]].push(id && parId.has(id) ? valeur(etat, parId.get(id), ps[i]) : 35));
    const S = p => somme(s[p], x => x), n = p => s[p].length;
    const b = { att: 0, mil: 0, def: 0 }, ajoute = (o, k = 1) => { for (const x in b) b[x] += (o[x] || 0) * k; };
    let role = 0;
    if (compo.consignes) for (const k in CONSIGNES) ajoute(CONSIGNES[k].choix[compo.consignes[k] ?? 1][1]);
    if (compo.roles) compo.onze.forEach((id, i) => { const rl = ROLES[ps[i]]?.[compo.roles[i]]; if (rl && parId.has(id)) { ajoute(rl); role += aisance(etat, parId.get(id), ps[i], compo.roles[i]) / 11; } });
    if (gestion && estHumain(etat, cid)) ajoute(gestion.bonusEquipe(etat, cid, compo));
    ajoute({ att: role, mil: role, def: role }); if (compo.bonus) ajoute({ att: compo.bonus, mil: compo.bonus, def: compo.bonus });
    return {
      att: b.att + (S('A') + .5 * S('M')) / (n('A') + .5 * n('M')) + (n('A') - 3) * 1.4 + (n('M') - 3) * .5 + t.att,
      mil: b.mil + S('M') / n('M') + (n('M') - 3) * 1.6 + t.mil,
      def: b.def + (S('D') + .4 * S('M') + 1.6 * S('G')) / (n('D') + .4 * n('M') + 1.6) + (n('D') - 4) * 1.6 + (n('M') - 3) * .5 + t.def,
    };
  }
  function force(etat, cid) {
    if (club(cid).exterieur) return club(cid).force; if (pays[cid]) return gestion.selections.force(etat, cid);
    const cle = 'force:' + cid; effectif(etat, cid);
    if (!cache.has(cle)) {
      const parId = new Map(effectif(etat, cid).map(j => [j.id, j]));
      const l = effectif(etat, cid).slice().sort((a, b) => b.note - a.note), pris = [];
      for (const p of postes('4-3-3')) { const j = l.find(x => x.poste === p && !pris.includes(x)); if (j) pris.push(j); }
      cache.set(cle, somme(pris, j => j.note) / (pris.length || 1));
    }
    return cache.get(cle);
  }

  /* ---------- Match, minute par minute ---------- */
  function creerMatch(etat, dom, ext, options = {}, comp = '') {
    const camp = cid => {
      const compo = dirige(etat, cid) ? composition(etat, cid) : planIA(etat, cid);
      return { club: cid, comp, formation: compo.formation, tactique: compo.tactique, onze: compo.onze.slice(), consignes: { ...compo.consignes }, roles: (compo.roles || []).slice(), entres: [], sortis: [], jaunes: [], exclus: [], buts: 0, tirs: 0, cadres: 0, xg: 0, fautes: 0, corners: 0, bonus: compo.bonus || 0 };
    };
    const m = { dom: camp(dom), ext: camp(ext), minute: 0, fin: false, suivi: dirige(etat, dom) || dirige(etat, ext), evenements: [], neutre: !!options.neutre, aller: options.aller || null, eliminatoire: !!options.eliminatoire, tabDirect: !!options.tabDirect, limite: 90, tab: null, graine: etat.graine };
    if (m.suivi && gestion?.derbys) gestion.derbys.installer(etat, m);
    recalculer(etat, m);
    return m;
  }
  const garder = (etat, clef, f) => { effectif(etat, champs[0].clubs[0].id); if (!cache.has(clef)) cache.set(clef, f()); return cache.get(clef); };
  /* Formation et style d'un club géré par l'ordinateur : fixes pour la saison, et jamais plus forts que le 4-3-3 équilibré.
     Un plan inhabituel n'est gardé que si l'effectif s'y prête. */
  const PLANS = [[.36, '4-3-3'], [.66, '4-2-3-1'], [.78, '4-1-4-1'], [.87, '4-4-2'], [.94, '3-4-3'], [1, '3-5-2']], STYLES = [[.46, 'equilibre'], [.62, 'pressing'], [.76, 'contre'], [.88, 'offensif'], [1, 'defensif']], COUT = { pressing: -1.3 };
  const planIA = (etat, cid) => (pays[cid] ? (e, k, f) => f() : garder)(etat, 'plan:' + cid, () => {
    const k = club(cid), tire = (l, x) => l.find(y => x < y[0])[1], fort = force(etat, cid), style = tire(STYLES, fixe('style' + cid + etat.saison)), tactique = fort >= 80 ? { defensif: 'offensif', contre: 'pressing' }[style] || style : fort < 73 ? { offensif: 'contre', pressing: 'defensif' }[style] || style : style, formation = tire(PLANS, fixe('plan' + cid + etat.saison)), bonus = COUT[tactique] || 0;
    if (k.exterieur) return { formation, tactique: 'equilibre', onze: [], bonus: 0 };
    const essai = f => { const onze = meilleurOnze(etat, cid, f), l = lignes(etat, cid, { formation: f, tactique: 'equilibre', onze }); return { onze, s: l.att + l.def + l.mil * .6 }; }, a = essai(formation); if (formation.startsWith('4-') && formation !== '4-4-2') return { formation, tactique, onze: a.onze, bonus };
    const b = essai('4-3-3'); return a.s < b.s - 2 ? { formation: '4-3-3', tactique, onze: b.onze, bonus } : { formation, tactique, onze: a.onze, bonus: bonus - Math.max(0, a.s - b.s) / 2.600 };
  });
  // Scores réalistes : un gros écart de niveau pèse de moins en moins, et une équipe qui mène largement lève le pied.
  const adoucir = x => x > .35 ? .35 + (x - .35) * .55 : x, RELACHE = [1, 1, .92, .74, .5, .32, .18, .08, .03];
  const relache = (a, b) => RELACHE[borne(a - b, 0, 8)];
  function recalculer(etat, m) {
    const d = lignes(etat, m.dom.club, m.dom), e = lignes(etat, m.ext.club, m.ext); for (const [l, a, b] of [[d, m.dom, m.ext], [e, m.ext, m.dom]]) { const v = (rapport ? rapport.avantage(etat, a, b) : 0) + (gestion?.presse ? gestion.presse.avantage(etat, a.club, b.club) : 0) + (m.derby ? m.derby.plus[a === m.dom ? 0 : 1] : 0); l.att += v; l.mil += v; }
    const av = m.neutre ? 1.25 : 1.42, av2 = m.neutre ? 1.25 : 1.12;
    const l = (base, a, b) => borne(base * Math.exp(adoucir((a.att - b.def) / 19 + (a.mil - b.mil) / 50)), .15, 3.8);
    m.lambda = [l(av, d, e), l(av2, e, d)];
    const p = d.mil - e.mil + (m.neutre ? 0 : 1.5);
    m.possession = Math.round(borne(50 + p * 1.3, 25, 75));
  }
  const POIDS_BUT = { G: .02, D: 1, M: 3, A: 7.5 }, POIDS_PASSE = { G: .1, D: 2, M: 5, A: 4.5 };
  function buteur(etat, camp, poidsPoste, sauf) {
    const parId = new Map(effectif(etat, camp.club).map(j => [j.id, j])), l = camp.onze.map(id => parId.get(id)).filter(j => j && j.id !== sauf);
    return l.length ? auPoids(etat, l, j => poidsPoste[j.poste] * Math.pow(1.09, j.note - 75)).id : null;
  }
  const fautesDe = c => TACTIQUES[c.tactique].cartons || CONSIGNES.duel.choix[c.consignes?.duel ?? 1][1].c || 1;
  function minute(etat, m) {
    if (m.fin) return [];
    m.minute++;
    const nouveaux = [];
    for (const [camp, l, cote] of [[m.dom, m.lambda[0], 'dom'], [m.ext, m.lambda[1], 'ext']]) {
      const r = tirage(etat), but = l / 90 * relache(camp.buts, (cote === 'dom' ? m.ext : m.dom).buts);
      if (r < but) {
        const gs = gestion && estHumain(etat, camp.club) ? gestion.etatClub(etat, camp.club) : null, pen = r < but * .09, tireur = pen && gs && camp.onze.includes(gs.tireur) ? gs.tireur : null;
        const j = tireur || buteur(etat, camp, POIDS_BUT), passe = !pen && tirage(etat) < .72 ? buteur(etat, camp, POIDS_PASSE, j) : null;
        camp.buts++; camp.tirs++; camp.cadres++; camp.xg += pen ? .76 : .24 + (r / but) * .3;
        nouveaux.push({ min: m.minute, type: 'but', cote, joueur: j, passe, ...(pen ? { pen: 1 } : {}) });
      } else if (r < but + .055 + l * .025) {
        camp.tirs++; camp.xg += .085;
        if (r < but + .035) { const v = entier(etat, 4); if (v === 1) { camp.cadres++; camp.corners++; } nouveaux.push({ min: m.minute, type: 'occasion', cote, joueur: buteur(etat, camp, POIDS_BUT), v }); }
        else if (r > but + .05) camp.cadres++;
      }
      if (m.suivi) {
        const f = tirage(etat), k = fautesDe(camp) * (m.derby ? m.derby.tension[cote === 'dom' ? 0 : 1] : 1);
        if (f < .12 * k) camp.fautes++;
        if (f > .93 && f < .955) camp.corners++;
        if (f < .021 * k) {
          const id = buteur(etat, camp, { G: .15, D: 4, M: 3.500, A: 1.6 });
          if (id && !camp.exclus.includes(id)) {
            const rouge = f < .0007 * k || camp.jaunes.includes(id);
            if (rouge && tirage(etat) < .4 || !rouge) {
              nouveaux.push({ min: m.minute, type: rouge ? 'rouge' : 'jaune', cote, joueur: id });
              if (rouge) { camp.exclus.push(id); camp.onze[camp.onze.indexOf(id)] = null; recalculer(etat, m); } else camp.jaunes.push(id);
            }
          }
        }
        if ((m.adjoint || !dirige(etat, camp.club)) && !club(camp.club).exterieur && [58, 67, 75, 82].includes(m.minute) && tirage(etat) < .8) remplacementIA(etat, m, cote);
      }
    }
    m.evenements.push(...nouveaux);
    if (m.minute >= m.limite) {
      if (m.eliminatoire && egalite(m)) {
        if (m.limite === 90 && !m.tabDirect) { m.limite = 120; nouveaux.push({ min: 90, type: 'prolongation' }); m.evenements.push(nouveaux[nouveaux.length - 1]); }
        else { m.tab = tirsAuBut(etat, m); m.fin = true; }
      } else m.fin = true;
    }
    return nouveaux;
  }
  function remplacementIA(etat, m, cote) {
    const c = m[cote], par = new Map(groupe(etat, c.club).map(j => [j.id, j])), ps = postes(c.formation);
    let i = 1 + entier(etat, 10); if (estHumain(etat, c.club)) for (let k = 1; k < 11; k++) if (c.onze[k] && !c.entres.includes(c.onze[k]) && (!c.onze[i] || c.entres.includes(c.onze[i]) || forme(etat, c.onze[k]) < forme(etat, c.onze[i]))) i = k;
    const sort = c.onze[i]; if (!sort || c.entres.includes(sort) || ps[i] === 'D' && tirage(etat) < .6) return;
    const b = [...par.values()].filter(j => j.poste === ps[i] && !c.onze.includes(j.id) && !c.sortis.includes(j.id) && !blesse(etat, j.id)).sort((a, z) => z.note - a.note)[0];
    if (b) remplacer(etat, m, cote, sort, b.id);
  }
  // Discours : l'effet dépend du moment du match et du rapport de force.
  function causerie(etat, m, cote, ton) {
    const c = m[cote], a = m[cote === 'dom' ? 'ext' : 'dom'], ecart = c.buts - a.buts, favori = force(etat, c.club) - force(etat, a.club);
    const juste = m.minute === 0 ? (favori > 3 ? 'exiger' : favori < -3 ? 'calmer' : 'motiver') : ecart > 0 ? 'feliciter' : ecart < 0 ? (favori > 0 ? 'exiger' : 'motiver') : (favori > 3 ? 'exiger' : 'motiver');
    const oppose = { exiger: 'feliciter', feliciter: 'exiger', calmer: 'exiger', motiver: 'feliciter' }[juste], h = tirage(etat);
    c.bonus = ton === juste ? .8 + .8 * h : ton === oppose ? -1 + .7 * h : -.2 + .7 * h;
    recalculer(etat, m);
    return c.bonus > .7 ? 'Le groupe réagit très bien.' : c.bonus > .1 ? 'Le discours passe bien.' : c.bonus > -.3 ? 'Peu de réaction dans le vestiaire.' : 'Le discours tombe mal, certains joueurs sont agacés.';
  }
  // Effet d'une causerie sur les trois lignes de l'équipe.
  function regler(etat, m, cote, bonus) { m[cote].bonus = bonus; recalculer(etat, m); }
  function changerConsigne(etat, m, cote, k, v) { if (CONSIGNES[k]) { m[cote].consignes[k] = v; recalculer(etat, m); } }
  // Note du match de chaque joueur, sur 10.
  function notesMatch(etat, m) {
    const o = {};
    for (const [c, a] of [[m.dom, m.ext], [m.ext, m.dom]]) {
      const par = new Map(effectif(etat, c.club).map(j => [j.id, j]));
      for (const id of new Set([...c.onze, ...c.sortis, ...c.exclus])) {
        const j = par.get(id); if (!j) continue;
        let n = 6.4 + Math.sign(c.buts - a.buts) * .35 + (fixe(id + m.graine) - .5) * 1.3 + (j.note - force(etat, c.club)) * .015;
        if ('GD'.includes(j.poste)) n += a.buts === 0 ? .55 : -.16 * a.buts;
        for (const e of m.evenements) if (e.type === 'but') { if (e.joueur === id) n += 1.05; if (e.passe === id) n += .6; } else if (e.type === 'rouge' && e.joueur === id) n -= 1.6; else if (e.type === 'jaune' && e.joueur === id) n -= .2;
        o[id] = Math.round(borne(n, 3.5, 10) * 10) / 10;
      }
    }
    return o;
  }
  const egalite = m => m.aller ? m.dom.buts + m.aller[1] === m.ext.buts + m.aller[0] : m.dom.buts === m.ext.buts;
  function tirsAuBut(etat) {
    let a = 0, b = 0;
    for (let i = 0; i < 5; i++) { if (a > b + 5 - i || b > a + 5 - i) break; if (tirage(etat) < .75) a++; if (a > b + 5 - i || b > a + 4 - i) break; if (tirage(etat) < .75) b++; }
    while (a === b) { a += tirage(etat) < .75; b += tirage(etat) < .75; }
    return [a, b];
  }
  // Résultat immédiat : l'adjoint fait les remplacements, comme pour les autres clubs.
  function jouerVite(etat, m) { m.adjoint = true; while (!m.fin) minute(etat, m); return m; }
  function remplacer(etat, m, cote, sort, entre) {
    const c = m[cote], i = c.onze.indexOf(sort);
    if (i < 0 || !sort || c.entres.length >= 5 || c.onze.includes(entre) || c.sortis.includes(entre) || blesse(etat, entre)) return false;
    const eff = effectif(etat, c.club), e = eff.find(j => j.id === entre), s = eff.find(j => j.id === sort);
    if (!e || (e.poste === 'G') !== (postes(c.formation)[i] === 'G') && eff.some(j => j.poste === 'G' && postes(c.formation)[i] === 'G' && !c.onze.includes(j.id) && !c.sortis.includes(j.id) && !blesse(etat, j.id)) || e.poste === 'G' && s?.poste !== 'G') return false;
    c.onze[i] = entre; c.entres.push(entre); c.sortis.push(sort);
    m.evenements.push({ min: m.minute, type: 'changement', cote, joueur: entre, sort });
    recalculer(etat, m);
    return true;
  }
  // Pendant le match : deux joueurs échangent leur place, ou l'équipe change de formation (chacun prend la place qui lui va le mieux).
  function echanger(etat, m, cote, a, b) { const o = m[cote].onze, i = o.indexOf(a), k = o.indexOf(b); if (i < 0 || k < 0 || i === k || !i || !k) return false; [o[i], o[k]] = [o[k], o[i]]; recalculer(etat, m); return true; }
  function changerFormation(etat, m, cote, f) {
    const c = m[cote]; if (!FORMATIONS[f] || f === c.formation) return false;
    const par = new Map(effectif(etat, c.club).map(j => [j.id, j])), ps = postes(f), reste = new Set(c.onze.slice(1).filter(Boolean)), paires = [], onze = Array(11).fill(null); onze[0] = c.onze[0];
    for (const id of reste) for (let i = 1; i < 11; i++) paires.push([valeur(etat, par.get(id), ps[i]) - malusCote(par.get(id), DISPOSITIONS[f][i][2]), id, i]);
    for (const [, id, i] of paires.sort((x, y) => y[0] - x[0])) if (reste.has(id) && !onze[i]) { onze[i] = id; reste.delete(id); }
    c.formation = f; c.onze = onze; c.roles = []; recalculer(etat, m); return true;
  }
  function changerTactique(etat, m, cote, t) { if (TACTIQUES[t]) { m[cote].tactique = t; recalculer(etat, m); } }

  /* ---------- Partie ---------- */
  const champsV2 = () => ({ transferts: {}, prets: {}, contrats: {}, moral: {}, travail: {}, suspendus: {}, cartons: {}, notes: {}, gestion: {}, mouvements: [] });
  function nouvellePartie(entraineurs, graine) {
    vider(); const etat = { version: VERSION, cle: 'p' + graine, graine: graine | 0, saison: 1, creneau: 0, entraineurs: entraineurs.map(e => ({ nom: e.nom, club: e.club, bilan: [] })),
      champs: {}, coupes: null, compos: {}, forme: {}, blessures: {}, stats: {}, evolution: {}, partis: {}, espoirs: {}, ...champsV2(), qualifies: null, palmares: [], soins: 1, termine: false, jour: JOUR_DEBUT, nationales: {}, butsC: {}, fiches: {} };
    completer(etat);
    return etat;
  }
  /* Met une partie au niveau des données actuelles, sans toucher à ce qui a été joué :
     un championnat ajouté depuis est créé puis simulé jusqu'à la date de la partie. */
  function completer(etat) {
    const ajouts = [];
    for (const c of champs) if (!etat.champs[c.id]) {
      const j = rencontres(etat, membres(etat, c.id));
      etat.champs[c.id] = { journees: j };
      for (let i = 0; i < etat.creneau; i++) if (CRENEAUX[i].type === 'C') {
        const n = journeeDuWeekend(j.length, CRENEAUX[i].w, pauses(c));
        if (n >= 0) for (const m of j[n]) { const r = jouerLigne(etat, m), B = etat.butsC && (etat.butsC[c.id] ??= {}); if (B) for (const e of r.evenements) if (e.type === 'but' && e.joueur) B[e.joueur] = (B[e.joueur] || 0) + 1; }
      }
      if (c.monte && fini(etat, c.monte)) etat.sansMontee = etat.saison; // deuxième division ajoutée trop tard : personne ne change de division cette saison
      ajouts.push(c.id);
    }
    const avantEurope = etat.creneau <= CRENEAUX.findIndex(c => c.type === 'E');
    if (europe && !etat.coupes && avantEurope) { creerCoupes(etat); ajouts.push('europe'); }
    else if (europe && etat.coupes && !etat.coupes.uecl && avantEurope) { creerCoupe(etat, 'uecl', listeSecours(etat)); ajouts.push('uecl'); }
    etat.jour ??= CRENEAUX[Math.min(etat.creneau, CRENEAUX.length - 1)].jour; etat.nationales ??= {}; if (etat.butsC === undefined) etat.butsC = null;
    if (!etat.termine) for (const c of nationales) if (!etat.nationales[c.id] && champ(c.championnat) && etat.jour <= JOURS_COUPE[c.debut]) { creerNationale(etat, c); ajouts.push(c.id); }
    if (gestion) gestion.preparer(etat);
    if (!etat.termine) { preparerBarrages(etat); rattraper(etat); }
    return ajouts;
  }
  function charger(json) {
    const etat = typeof json === 'string' ? JSON.parse(json) : json;
    if (!etat || !etat.version || !etat.champs || !Array.isArray(etat.entraineurs)) throw new Error('Ce fichier ne contient pas une partie valide.');
    if (etat.version > VERSION) throw new Error('Cette partie vient d’une version plus récente du jeu.');
    // Version 1 vers 2 : ajout de la gestion. Rien de ce qui a été joué ne change.
    const ancienne = etat.version === 1;
    if (ancienne) { for (const [k, v] of Object.entries(champsV2())) etat[k] ??= v; etat.version = 2; }
    vider();
    const ajouts = completer(etat); soulager(etat);
    if (ancienne) ajouts.push('gestion');
    if (etages.some(b => ajouts.includes(b.id)) && gestion?.divisions) gestion.divisions.presenter(etat);
    return { etat, ajouts };
  }

  // Condition perdue dans un match joué en entier ou en partie, et reprise par jour de repos. Adouci après jeu-v34 (21, 11 et 3,6), à la demande de la personne.
  const FATIGUE = { match: 19.5, court: 10, repos: 3.7 };
  // Risque de blessure d'un joueur dans un match : certains sont plus fragiles, et la fatigue compte beaucoup.
  const risqueJoueur = (etat, id) => .006 + .008 * fixe('fragile' + id) + .014 * borne((62 - forme(etat, id)) / 14, 0, 1);
  // Plus il y a de blessés au club, moins il y en a de nouveaux : jamais plus de quatre à la fois.
  const repit = (etat, cid) => [1, 1, .7, .35][effectif(etat, cid).filter(j => etat.blessures[j.id] >= etat.creneau).length] || 0;
  const DUREES_BLESSURE = [1, 1, 2, 2, 3, 4, 6]; // en dates du calendrier : surtout de petites blessures, une longue de temps en temps
  // Une partie enregistrée quand les blessures étaient trop fréquentes : les meilleurs joueurs reviennent, deux restent à l'infirmerie, pour peu de temps. Une seule fois par partie.
  function soulager(etat) {
    if (etat.soins) return; etat.soins = 1; if (etat.termine) return; for (const e of etat.entraineurs) {
      const l = effectif(etat, e.club).filter(j => etat.blessures[j.id] >= etat.creneau).sort((a, b) => a.note - b.note); if (l.length < 3) continue;
      for (const j of l.slice(2)) { delete etat.blessures[j.id]; if (etat.debutBlessure) delete etat.debutBlessure[j.id]; } for (const j of l.slice(0, 2)) etat.blessures[j.id] = Math.min(etat.blessures[j.id], etat.creneau + 2);
      gestion?.dire(etat, e.club, 'medical', l.length > 3 ? `${l.length - 2} joueurs quittent l’infirmerie` : 'Un joueur quitte l’infirmerie', `${l.slice(2).reverse().map(j => j.nom).join(', ')}. Il y avait trop de blessés dans le jeu : c’est corrigé.`, { page: 'medical' });
    }
  }
  // Les plus beaux buts de la saison, pour le trophée et ses images. Tout vient d'un calcul fixe : le hasard de la partie n'est pas touché.
  // Les buts des clubs dirigés sont favorisés, sinon ils n'auraient presque aucune chance parmi les cinq mille buts d'une saison.
  const GESTES = [['lointain', 5, 0, 24, 14], ['solo', 4], ['lob', 3, 0, 33, 13], ['coupfranc', 6, -1, 19, 10], ['volee', 4, 1], ['collectif', 4, 1], ['retourne', 3, 1], ['tete', 2, 1], ['talon', 2, 1]];
  // Comment une action s'est passée (penalty, coup franc, distance), pour la montrer et la raconter. Ne tire aucun hasard et n'écrit rien : même réponse à chaque appel et sur tous les appareils.
  function actionDe(etat, m, e) {
    if (e.pen) return { g: 'pen' }; const mien = m[e.cote], cle = [etat.saison, etat.jour, mien.club, e.min, e.joueur].join('|');
    if (e.type === 'but') {
      if (e.joueur && fixe('beau|' + cle) >= .9 && joueur(etat, e.joueur)?.poste !== 'G') { const ok = GESTES.filter(g => !g[2] || (g[2] > 0) === !!e.passe); let r = fixe('geste|' + cle) * ok.reduce((t, g) => t + g[1], 0); const g = ok.find(g => (r -= g[1]) < 0) || ok[0]; return { g: g[0] === 'coupfranc' ? 'cf' : '', ...(g[3] ? { d: g[3] + Math.floor(fixe('metres|' + cle) * g[4]) } : {}) }; }
      return { g: !e.passe && fixe('cf|' + cle) < .17 ? 'cf' : '' };
    }
    if (e.type !== 'occasion') return { g: '' }; const x = fixe('arrete|' + cle + e.v), gs = gestion && estHumain(etat, mien.club) ? gestion.etatClub(etat, mien.club) : null;
    return { g: x < .009 && (!gs?.tireur || !mien.onze.includes(gs.tireur) || gs.tireur === e.joueur) ? 'pen' : x >= .03 && x < .17 ? 'cf' : '' };
  }
  // Le détail d'une séance de tirs au but déjà jouée : une suite de tirs qui donne exactement ce score.
  function seanceDe(etat, m) {
    if (!m.tab) return []; const [A, B] = m.tab, cle = [etat.saison, etat.jour, m.dom.club, m.ext.club].join('|'); let n = Math.floor(fixe(cle) * 2 ** 31); const de = () => { n = Math.imul(n ^ n >>> 15, 2246822519) + 0x6D2B79F5 | 0; return ((n ^ n >>> 13) >>> 0) / 4294967296 < .75; };
    for (let k = 0; k < 60000; k++) {
      let a = 0, b = 0; const l = [], tir = c => { const o = de(); l.push([c, o]); return +o; };
      for (let i = 0; i < 5; i++) { if (a > b + 5 - i || b > a + 5 - i) break; a += tir('dom'); if (a > b + 5 - i || b > a + 4 - i) break; b += tir('ext'); }
      while (a === b && a <= A) { a += tir('dom'); b += tir('ext'); } if (a !== A || b !== B) continue;
      const T = {}; for (const c of ['dom', 'ext']) { const par = new Map(effectif(etat, m[c].club).map(j => [j.id, j])); T[c] = m[c].onze.map(id => par.get(id)).filter(Boolean).sort((x, y) => 'AMDG'.indexOf(x.poste) - 'AMDG'.indexOf(y.poste) || y.note - x.note).map(j => j.id); } const i = { dom: 0, ext: 0 };
      return l.map(([c, o], n) => ({ min: m.minute, n, seance: 1, pen: 1, cote: c, joueur: T[c].length ? T[c][i[c]++ % T[c].length] : null, ...(o ? { type: 'but' } : { type: 'occasion', v: [1, 1, 0, 3, 2][Math.floor(fixe(cle + n) * 5)] }) }));
    } return [];
  }
  function beauBut(etat, m, e, comp) {
    const mien = m[e.cote], autre = m[e.cote === 'dom' ? 'ext' : 'dom'], cle = [etat.saison, etat.jour, mien.club, e.min, e.joueur].join('|'), x = fixe('beau|' + cle); if (x < .9) return;
    const b = estHumain(etat, mien.club) ? 1 - (1 - x) * .05 : x, l = (etat.beaux?.s === etat.saison ? etat.beaux : etat.beaux = { s: etat.saison, l: [] }).l, j = l.length < 12 || b > l[l.length - 1].b ? joueur(etat, e.joueur) : null; if (!j || j.poste === 'G') return;
    const ok = GESTES.filter(g => !g[2] || (g[2] > 0) === !!e.passe); let r = fixe('geste|' + cle) * ok.reduce((t, g) => t + g[1], 0); const g = ok.find(g => (r -= g[1]) < 0) || ok[0];
    l.push({ b: Math.round(b * 1e6) / 1e6, t: g[0], ...(g[3] ? { d: g[3] + Math.floor(fixe('metres|' + cle) * g[4]) } : {}), id: j.id, nom: j.nom, num: j.num || 9, club: mien.club, adv: autre.club, min: e.min, comp, jour: etat.jour, ...(e.passe ? { p: joueur(etat, e.passe)?.nom } : {}) });
    l.sort((a, b) => b.b - a.b); if (l.length > 12) l.length = 12;
  }
  // butsC : buts par compétition. fiches : détail [matchs, buts, passes, total des notes] par compétition, pour les clubs dirigés seulement.
  function noterStats(etat, m, comp) {
    const buts = etat.butsC && comp ? etat.butsC[comp] ??= {} : null;
    for (const e of m.evenements) if (e.type === 'but') {
      if (e.joueur && buts) buts[e.joueur] = (buts[e.joueur] || 0) + 1;
      if (e.joueur) (etat.stats[e.joueur] ??= [0, 0])[0]++;
      if (e.joueur && !e.pen && comp) beauBut(etat, m, e, comp);
      if (e.passe) (etat.stats[e.passe] ??= [0, 0])[1]++;
    }
    const notes = m.suivi ? notesMatch(etat, m) : null;
    for (const c of [m.dom, m.ext]) if (estHumain(etat, c.club)) {
      const joue = new Set([...c.onze, ...c.sortis, ...c.exclus]), f = TACTIQUES[c.tactique].fatigue * Object.keys(CONSIGNES).reduce((t, k) => t * (CONSIGNES[k].choix[c.consignes[k] ?? 1][1].f || 1), 1), risque = gestion ? gestion.risqueBlessure(etat, c.club) : 1;
      for (const id of c.jaunes) { etat.cartons[id] = (etat.cartons[id] || 0) + 1; if (etat.cartons[id] % 5 === 0) etat.suspendus[id] = etat.creneau + 1; }
      for (const id of c.exclus) etat.suspendus[id] = etat.creneau + 2;
      for (const id of joue) {
        if (!id) continue;
        if (comp) { const s = ((etat.fiches ??= {})[id] ??= {})[comp] ??= [0, 0, 0, 0], b = m.evenements.filter(e => e.type === 'but'); s[0]++; s[1] += b.filter(e => e.joueur === id).length; s[2] += b.filter(e => e.passe === id).length; s[3] = Math.round((s[3] + (notes?.[id] || 6)) * 10) / 10; }
        const court = c.entres.includes(id) || c.sortis.includes(id);
        etat.forme[id] = Math.round(borne(forme(etat, id) - (court ? FATIGUE.court : FATIGUE.match) * f, 25, 100));
        if (notes && notes[id]) { const l = (etat.recents ??= {})[id] ??= []; l.push(notes[id]); if (l.length > 5) l.shift(); }
        if (notes && notes[id]) { const n = etat.notes[id] ??= [0, 0]; n[0] = Math.round((n[0] + notes[id]) * 10) / 10; n[1]++; }
        if (tirage(etat) < risqueJoueur(etat, id) * risque * repit(etat, c.club)) { const n = Math.max(1, Math.round(DUREES_BLESSURE[entier(etat, 7)] * (gestion ? gestion.dureeBlessure(etat, c.club) : 1))); etat.blessures[id] = etat.creneau + n; (etat.debutBlessure ??= {})[id] = [etat.jour, n]; }
      }
    }
    if (gestion && m.suivi) gestion.apresMatch(etat, m, notes);
  }
  function ecrire(ligne, m) { ligne[2] = m.dom.buts; ligne[3] = m.ext.buts; if (m.tab) ligne[4] = m.tab; else if (m.limite === 120) ligne[4] = 0; }
  function jouerLigne(etat, ligne, options, comp) { const m = jouerVite(etat, creerMatch(etat, ligne[0], ligne[1], options, comp)); noterStats(etat, m, comp); ecrire(ligne, m); return m; }
  // Autres matchs de la même date et de la même compétition, joués en même temps que le tien : sert aux scores en direct.
  function jouerAutres(etat, x) { return matchsDuJour(etat).filter(y => y.competition === x.competition && y.ligne[2] === null && !estHumain(etat, y.ligne[0]) && !estHumain(etat, y.ligne[1])).map(y => { const m = jouerLigne(etat, y.ligne, y.options, y.competition); return { clubs: [y.ligne[0], y.ligne[1]], buts: m.evenements.filter(e => e.type === 'but').map(e => [e.min, e.cote === 'dom' ? 0 : 1]) }; }); }

  // Tous les matchs du créneau : [{ ligne, competition, titre, options }]
  function matchsDuCreneau(etat, i = etat.creneau) {
    const c = CRENEAUX[i], l = [];
    if (!c) return l;
    if (c.type === 'C') {
      for (const ch of champs) {
        const s = etat.champs[ch.id]; if (!s) continue;
        const n = journeeDuWeekend(s.journees.length, c.w, pauses(ch));
        if (n >= 0) for (const ligne of s.journees[n]) l.push({ ligne, competition: ch.id, titre: ch.nom + ', journée ' + (n + 1) });
      }
    } else if (etat.coupes) {
      const { tour, manche } = tourEurope(c.e);
      for (const id of Object.keys(etat.coupes)) {
        const cp = etat.coupes[id], nom = NOMS_COUPES[id];
        if (tour === 0) for (const ligne of cp.ligue[manche] || []) l.push({ ligne, competition: id, titre: nom + ', phase de ligue, journée ' + (manche + 1) });
        else for (const d of cp.tours[tour - 1] || []) {
          const ligne = d.m[manche], retour = manche === 1;
          l.push({ ligne, competition: id, titre: nom + ', ' + TOURS[tour].toLowerCase() + (tour === 5 ? '' : retour ? ' retour' : ' aller'),
            options: { neutre: tour === 5, eliminatoire: tour === 5 || retour, aller: retour ? [d.m[0][2], d.m[0][3]] : null } });
        }
      }
    }
    return l;
  }

  /* ---------- Coupes nationales ---------- */
  const defCoupe = id => nationales.find(c => c.id === id), nomComp = id => champ(id)?.nom || defCoupe(id)?.nom || NOMS_COUPES[id] || (String(id).startsWith(BARRAGE) ? 'Barrages' : id);
  // Premier club tiré : il reçoit. Coupe de France : un club au moins deux divisions plus bas reçoit toujours.
  function tirerTour(etat, c, ids) {
    const d = defCoupe(c.id), l = melange(etat, ids), t = [], div = k => division(etat, k);
    for (let i = 0; i < l.length; i += 2) { let [a, b] = [l[i], l[i + 1]]; if (l.length > 2 && (div(b) - div(a) >= 2 || d.debut && div(b) > div(a))) [a, b] = [b, a]; t.push([a, b, null, null]); }
    c.tours.push(t);
  }
  // Clubs engagés. Avec une deuxième division dans le jeu, la première saison garde les vrais qualifiés, puis toute la division joue la coupe
  // et des petits clubs, différents chaque saison, complètent le tableau.
  function engages(etat, d) {
    const haut = membres(etat, d.championnat), bas = etages.find(c => c.monte === d.championnat); if (!bas) return [...haut, ...d.clubs.map(k => k.id)];
    const vrais = d.clubs.map(k => k.vrai).filter(Boolean), deux = membres(etat, bas.id).filter(k => etat.saison > 1 || !vrais.length || vrais.includes(k) || estHumain(etat, k));
    const ordre = k => fixe(['petit', d.id, etat.saison, k].join('-')), petits = d.clubs.filter(k => k.division !== 2).map(k => k.id).sort((a, b) => ordre(a) - ordre(b));
    return [...haut, ...deux, ...petits.slice(0, d.clubs.length - deux.length)];
  }
  function creerNationale(etat, d) { const c = etat.nationales[d.id] = { id: d.id, tours: [], vainqueur: null }; tirerTour(etat, c, engages(etat, d)); }
  const tourNational = c => defCoupe(c.id).debut + c.tours.length - 1;
  function matchsCoupe(etat, jour = etat.jour) {
    const l = [];
    for (const c of Object.values(etat.nationales || {})) { const t = tourNational(c); if (c.vainqueur || JOURS_COUPE[t] > jour) continue; for (const ligne of c.tours[c.tours.length - 1]) l.push({ ligne, competition: c.id, titre: defCoupe(c.id).nom + ', ' + TOURS_COUPE[t].toLowerCase(), jour: JOURS_COUPE[t], options: { eliminatoire: true, neutre: t === 5, tabDirect: !defCoupe(c.id).debut && t < 5 } }); }
    for (const [id, b] of Object.entries(etat.barrages || {})) { const ligne = b.l[b.n]; if (ligne && JOURS_BARRAGES[b.n] <= jour) l.push({ ligne, competition: id, titre: 'Barrages, ' + TOURS_BARRAGES[b.n], jour: JOURS_BARRAGES[b.n], options: b.n < 2 ? { eliminatoire: true, tabDirect: true } : b.n === 2 ? {} : { eliminatoire: true, aller: [b.l[2][2], b.l[2][3]] } }); }
    return l;
  }
  const vainqueurSec = ([a, b, x, y, t]) => x > y || x === y && t[0] > t[1] ? a : b;
  function finirCoupe(etat, l) {
    for (const x of l) if (x.ligne[2] === null) jouerLigne(etat, x.ligne, x.options, x.competition);
    for (const id of new Set(l.map(x => x.competition))) { if (id.startsWith(BARRAGE)) { avancerBarrage(etat, id); continue; } const c = etat.nationales[id], g = c.tours[c.tours.length - 1].map(vainqueurSec); if (gestion) gestion.primeCoupe(etat, id, tourNational(c), g); if (g.length === 1) c.vainqueur = g[0]; else tirerTour(etat, c, g); }
  }
  /* ---------- Barrages, montées et descentes ----------
     etat.barrages['bar-ligue-2'] = { l: les matchs l'un après l'autre, n: match en cours, trois: le 3e, qui attend son adversaire, gagnant }. */
  const fini = (etat, id) => !!etat.champs[id]?.journees.every(j => j.every(m => m[2] !== null));
  // Crée ce qui peut l'être : le premier tour quand la deuxième division est finie, la finale quand la première l'est aussi. Peut être rappelé sans risque.
  function preparerBarrages(etat) {
    for (const bas of etages) {
      if (etat.sansMontee === etat.saison || !fini(etat, bas.id)) continue; const id = BARRAGE + bas.id;
      if (!etat.barrages?.[id]) { const t = classement(etat, bas.id).map(x => x.club); (etat.barrages ??= {})[id] = { l: [[t[3], t[4], null, null]], n: 0, trois: t[2], gagnant: null }; if (gestion?.divisions) gestion.divisions.finDuBas(etat, bas, t); }
      const b = etat.barrages[id]; if (b.haut || !fini(etat, bas.monte)) continue;
      const t = classement(etat, bas.monte).map(x => x.club); b.haut = t[t.length - 3]; finaleBarrage(b); if (gestion?.divisions) gestion.divisions.finDuHaut(etat, bas, t, b);
    }
  }
  function finaleBarrage(b) { if (b.haut && b.bas && b.l.length === 2) b.l.push([b.bas, b.haut, null, null], [b.haut, b.bas, null, null]); }
  function avancerBarrage(etat, id) {
    const b = etat.barrages[id], m = b.l[b.n], n = b.n++;
    if (n === 0) b.l.push([b.trois, vainqueurSec(m), null, null]); else if (n === 1) { b.bas = vainqueurSec(m); finaleBarrage(b); } else if (n === 3) b.gagnant = vainqueurDuel({ m: b.l.slice(2) });
    if (gestion?.divisions) gestion.divisions.barrage(etat, id, n, m);
  }
  // Partie ancienne ouverte en fin de saison : les barrages dont la date est passée sont joués tout de suite.
  function rattraper(etat) { for (let l; (l = matchsCoupe(etat, etat.jour - 1).filter(x => x.competition.startsWith(BARRAGE) && !x.ligne.slice(0, 2).some(k => estHumain(etat, k)))).length;) finirCoupe(etat, l); }
  // Qui change de division à la fin de la saison. Sans barrages cette saison-là, personne.
  function bougent(etat) {
    return etages.filter(bas => etat.barrages?.[BARRAGE + bas.id]).map(bas => {
      const b = etat.barrages[BARRAGE + bas.id], H = classement(etat, bas.monte).map(x => x.club), B = classement(etat, bas.id).map(x => x.club), n = H.length, change = b.gagnant && b.gagnant !== b.haut;
      return { haut: bas.monte, bas: bas.id, montent: [B[0], B[1], ...(change ? [b.gagnant] : [])], descendent: [...(change ? [b.haut] : []), H[n - 2], H[n - 1]] };
    });
  }
  const jourCreneau = etat => CRENEAUX[etat.creneau]?.jour ?? Infinity;
  // Une date sans aucun match (partie sans coupes d'Europe) est passée, sauf s'il reste une finale ou un barrage à jouer avant elle.
  const dateVide = etat => !etat.termine && !matchsDuCreneau(etat).length && !matchsCoupe(etat, jourCreneau(etat)).length;
  // Ce qui se joue à la date du jour : coupe nationale d'abord, sinon championnat ou Europe, sinon rien.
  function matchsDuJour(etat) { if (etat.termine) return []; const l = matchsCoupe(etat); return l.length ? l : etat.jour >= jourCreneau(etat) ? matchsDuCreneau(etat) : []; }
  // Termine les matchs du jour. Le temps n'avance pas : passerJour s'en charge.
  function finirJour(etat) {
    const l = matchsCoupe(etat); if (l.length) { finirCoupe(etat, l); while (dateVide(etat)) cloreCreneau(etat); return; }
    if (etat.jour < jourCreneau(etat)) return;
    do { cloreCreneau(etat); } while (dateVide(etat));
    etat.suite = { fait: 0, milieu: Math.ceil((etat.jour + jourCreneau(etat)) / 2) };
  }
  function passerJour(etat) {
    if (etat.termine || matchsDuJour(etat).length) return false;
    etat.jour++; recuperer(etat, 1);
    if (gestion) { gestion.quotidien(etat, 1); const s = etat.suite; if (s && !s.fait) { s.fait = 1; gestion.evenements(etat); } if (s && s.fait === 1 && etat.jour >= s.milieu) { s.fait = 2; gestion.marche(etat); } }
    return true;
  }
  const aJouer = etat => matchsDuJour(etat).filter(x => x.ligne[2] === null && (estHumain(etat, x.ligne[0]) || estHumain(etat, x.ligne[1])));
  function prochainMatch(etat, cid) {
    const n = prochainNational(etat, cid), x = prochainCreneau(etat, cid); return n && (!x || n.jour < x.jour) ? n : x;
  }
  function prochainNational(etat, cid) { return matchsCoupe(etat, 999).find(x => x.ligne[2] === null && (x.ligne[0] === cid || x.ligne[1] === cid)) || null; }
  function prochainCreneau(etat, cid) {
    for (let i = etat.creneau; i < CRENEAUX.length; i++) { const x = matchsDuCreneau(etat, i).find(x => x.ligne[2] === null && (x.ligne[0] === cid || x.ligne[1] === cid)); if (x) return { ...x, creneau: i, jour: CRENEAUX[i].jour }; }
    return null;
  }
  function commencer(etat, x) { return creerMatch(etat, x.ligne[0], x.ligne[1], x.options, x.competition); }
  function terminer(etat, x, m) { if (x.amical) return gestion.stages.terminer(etat, x, m); if (x.selection) return gestion.selections.terminer(etat, x, m); noterStats(etat, m, x.competition); ecrire(x.ligne, m); }

  function recuperer(etat, jours) {
    const humains = new Set(etat.entraineurs.flatMap(e => effectif(etat, e.club).map(j => j.id))), taux = {};
    for (const id of Object.keys(etat.forme)) { const k = clubDe(etat, id), f = etat.forme[id] + jours * FATIGUE.repos * (gestion && humains.has(id) ? taux[k] ??= gestion.recuperation(etat, k) : 1); if (f >= 100) delete etat.forme[id]; else etat.forme[id] = Math.round(f * 10) / 10; }
  }
  function cloreCreneau(etat) {
    for (const x of matchsDuCreneau(etat)) if (x.ligne[2] === null) jouerLigne(etat, x.ligne, x.options, x.competition);
    const c = CRENEAUX[etat.creneau];
    if (c.type === 'E' && etat.coupes) for (const id of Object.keys(etat.coupes)) avancerCoupe(etat, etat.coupes[id], c.e);
    if (c.type === 'C') preparerBarrages(etat);
    etat.creneau++;
    if (etat.creneau >= CRENEAUX.length) { etat.termine = true; if (gestion) gestion.avancer(etat, 7); bilanSaison(etat); return; }
    for (const o of [etat.blessures, etat.suspendus]) for (const id of Object.keys(o)) if (o[id] < etat.creneau) delete o[id];
  }
  // Avance rapide : joue tout ce qui reste jusqu'à la date suivante du calendrier, coupes nationales comprises.
  function finirCreneau(etat) {
    if (etat.termine) return;
    for (let l; (l = matchsCoupe(etat, jourCreneau(etat))).length;) finirCoupe(etat, l);
    etat.jour = jourCreneau(etat); finirJour(etat); if (etat.termine) return;
    const jours = jourCreneau(etat) - etat.jour; etat.jour += jours; etat.suite = null; recuperer(etat, jours); if (gestion) gestion.avancer(etat, jours);
  }

  /* ---------- Classements ---------- */
  function table(ids, matchs) {
    const t = {}; for (const id of ids) t[id] = { club: id, j: 0, g: 0, n: 0, p: 0, bp: 0, bc: 0, pts: 0, diff: 0, ext: 0 };
    for (const [a, b, x, y] of matchs) {
      if (x === null || !t[a] || !t[b]) continue;
      const A = t[a], B = t[b]; A.j++; B.j++; A.bp += x; A.bc += y; B.bp += y; B.bc += x; B.ext += y;
      if (x > y) { A.g++; B.p++; A.pts += 3; } else if (x < y) { B.g++; A.p++; B.pts += 3; } else { A.n++; B.n++; A.pts++; B.pts++; }
    }
    for (const id of ids) t[id].diff = t[id].bp - t[id].bc;
    return t;
  }
  const parDiff = (a, b) => b.pts - a.pts || b.diff - a.diff || b.bp - a.bp || b.g - a.g || b.ext - a.ext || (a.club < b.club ? -1 : 1);
  function classement(etat, id) {
    const matchs = etat.champs[id].journees.flat(), ids = [...new Set(etat.champs[id].journees[0].flatMap(m => [m[0], m[1]]))];
    const l = Object.values(table(ids, matchs)).sort(parDiff), c = champ(id);
    if (!c || c.departage !== 'confrontations') return l;
    const sortie = [];
    for (let i = 0; i < l.length;) {
      let k = i; while (k < l.length && l[k].pts === l[i].pts) k++;
      const g = l.slice(i, k), gi = new Set(g.map(x => x.club));
      if (g.length > 1) {
        const entre = matchs.filter(m => m[2] !== null && gi.has(m[0]) && gi.has(m[1]));
        if (entre.length === g.length * (g.length - 1)) { const mini = table([...gi], entre); g.sort((a, b) => mini[b.club].pts - mini[a.club].pts || mini[b.club].diff - mini[a.club].diff || parDiff(a, b)); }
      }
      sortie.push(...g); i = k;
    }
    return sortie;
  }
  const classementCoupe = c => Object.values(table(c.clubs, c.ligue.flat())).sort(parDiff);
  function buteurs(etat, filtre, n = 15) {
    return Object.entries(etat.stats).map(([id, [b, p]]) => ({ id, club: clubDe(etat, id), buts: b, passes: p })).filter(x => !filtre || filtre(x))
      .sort((a, b) => b.buts - a.buts || b.passes - a.passes).slice(0, n);
  }
  const joueur = (etat, id) => effectif(etat, clubDe(etat, id)).find(j => j.id === id);

  /* ---------- Coupes d'Europe ---------- */
  const aPlaces = c => europe.places[c.id]; // une deuxième division n'a pas de place en Europe
  function creerCoupes(etat) {
    const q = etat.qualifies || europe.premiereSaison; etat.coupes = {};
    for (const id of Object.keys(NOMS_COUPES)) creerCoupe(etat, id, q[id] || listeSecours(etat));
  }
  function creerCoupe(etat, id, liste) {
    const ids = liste.filter(k => clubs[k] || exterieurs[k]);
    if (new Set(ids).size !== 36) throw new Error('Il faut 36 clubs différents en ' + NOMS_COUPES[id] + ' (' + ids.length + ' trouvés).');
    const places = tirageLigue(etat, ids, GRILLES[id]);
    etat.coupes[id] = { clubs: ids, ligue: GRILLES[id].map(j => j.map(([a, b]) => [places[a], places[b], null, null])), tours: [], vainqueur: null };
  }
  // Partie commencée avant l'arrivée de la Ligue Conférence : on complète sans toucher aux deux autres coupes.
  function listeSecours(etat) {
    const pris = new Set(Object.values(etat.coupes || {}).flatMap(c => c.clubs)), l = [];
    if (!etat.qualifies && europe.premiereSaison.uecl.every(k => !pris.has(k))) return europe.premiereSaison.uecl;
    for (const c of champs.filter(aPlaces)) membres(etat, c.id).filter(k => !pris.has(k)).sort((a, b) => force(etat, b) - force(etat, a)).slice(0, europe.places[c.id].uecl).forEach(k => l.push(k));
    return l.concat(Object.values(exterieurs).filter(k => !pris.has(k.id)).sort((a, b) => b.force - a.force).slice(0, 36 - l.length).map(k => k.id));
  }
  // 4 chapeaux de 9. La grille garantit 2 adversaires par chapeau, 4 matchs à domicile et 4 à l'extérieur.
  // On permute ensuite les clubs dans leur chapeau pour éviter les duels entre clubs du même pays.
  // Ligue Conférence : 6 chapeaux de 6, un adversaire par chapeau, 6 matchs.
  function tirageLigue(etat, ids, grille) {
    const T = grille.length === 6 ? 6 : 9;
    const t = ids.slice().sort((a, b) => force(etat, b) - force(etat, a)), adv = Array.from({ length: 36 }, () => []);
    for (const j of grille) for (const [a, b] of j) { adv[a].push(b); adv[b].push(a); }
    const pays = i => club(t[i]).pays;
    const cout = i => { const n = {}; let c = 0; for (const k of adv[i]) { const p = pays(k); if (p === pays(i)) c += 20; n[p] = (n[p] || 0) + 1; if (n[p] > 2) c += 1; } return c; };
    const total = () => { let c = 0; for (let i = 0; i < 36; i++) c += cout(i); return c; };
    for (let ch = 0; ch < 36 / T; ch++) { const m = melange(etat, t.slice(ch * T, ch * T + T)); m.forEach((x, i) => t[ch * T + i] = x); }
    let c = total();
    for (let k = 0; k < 4000 && c; k++) {
      const ch = entier(etat, 36 / T) * T, a = ch + entier(etat, T), b = ch + entier(etat, T);
      if (a === b) continue;
      [t[a], t[b]] = [t[b], t[a]]; const n = total();
      if (n <= c || tirage(etat) < Math.exp((c - n) / 2)) c = n; else [t[a], t[b]] = [t[b], t[a]];
    }
    return t;
  }
  function vainqueurDuel(d) {
    if (d.m.length === 1) { const [a, b, x, y, t] = d.m[0]; return x > y || (x === y && t[0] > t[1]) ? a : b; }
    const [x1, y1] = [d.m[0][2], d.m[0][3]], [r, , x2, y2, t] = d.m[1], aller = d.m[0][0]; // r reçoit au retour
    const R = x2 + y1, A = y2 + x1; return R > A || (R === A && t[0] > t[1]) ? r : aller;
  }
  function avancerCoupe(etat, c, e) {
    const { tour, manche } = tourEurope(e);
    if (tour === 0 && manche < 7) return;
    if (tour > 0 && tour < 5 && manche === 0) return;
    const rang = Object.fromEntries(classementCoupe(c).map((x, i) => [x.club, i])), duel = (a, b) => { const [h, l] = rang[a] < rang[b] ? [a, b] : [b, a]; return { m: [[l, h, null, null], [h, l, null, null]] }; };
    const gagnants = tour ? c.tours[tour - 1].map(vainqueurDuel) : null;
    if (tour === 0) {
      const l = classementCoupe(c).map(x => x.club), d = [];
      // Barrages : 9e-10e contre 23e-24e, 11e-12e contre 21e-22e, 13e-14e contre 19e-20e, 15e-16e contre 17e-18e.
      for (let i = 0; i < 4; i++) { const h = melange(etat, [l[8 + 2 * i], l[9 + 2 * i]]), b = melange(etat, [l[22 - 2 * i], l[23 - 2 * i]]); d.push(duel(h[0], b[0]), duel(h[1], b[1])); }
      c.tours.push(d);
    } else if (tour === 1) {
      const l = classementCoupe(c).map(x => x.club), tete = [0, 1, 2, 3].map(i => melange(etat, [l[2 * i], l[2 * i + 1]])), h = [];
      // 1er-2e contre le barrage des 15e-18e, 3e-4e contre 13e-20e, etc. Les deux moitiés de tableau se rejoignent en finale.
      for (const cote of [0, 1]) for (const i of [0, 3, 1, 2]) h.push(duel(tete[i][cote], gagnants[(3 - i) * 2 + cote]));
      c.tours.push(h);
    } else if (tour < 4) { const d = []; for (let i = 0; i < gagnants.length; i += 2) d.push(duel(gagnants[i], gagnants[i + 1])); c.tours.push(d); }
    else if (tour === 4) c.tours.push([{ m: [[gagnants[0], gagnants[1], null, null]] }]);
    else c.vainqueur = gagnants[0];
  }

  /* ---------- Fin de saison ---------- */
  function bilanSaison(etat) {
    const p = { saison: etat.saison, champions: {}, coupes: {}, nationales: {}, buteur: null };
    for (const c of Object.values(etat.nationales || {})) if (c.vainqueur) p.nationales[c.id] = c.vainqueur;
    for (const id of Object.keys(etat.champs)) p.champions[id] = classement(etat, id)[0].club;
    if (etat.coupes) for (const id of Object.keys(etat.coupes)) p.coupes[id] = etat.coupes[id].vainqueur;
    const b = buteurs(etat, x => division(etat, x.club) === 1, 1)[0]; if (b) { const j = joueur(etat, b.id); p.buteur = { nom: j ? j.nom : b.id, club: b.club, buts: b.buts }; }
    if (etages.length) p.divisions = bougent(etat);
    etat.palmares.push(p);
    for (const e of etat.entraineurs) {
      const ch = ligueDe(etat, e.club), mouv = (p.divisions || []).some(d => d.montent.includes(e.club)) ? 1 : (p.divisions || []).some(d => d.descendent.includes(e.club)) ? -1 : 0;
      const but = objectif(etat, e.club), garde = !mouv && but === membres(etat, ch).length - champ(ch).relegables && Object.values(etat.barrages || {}).some(b => b.haut === e.club);
      e.bilan.push({ saison: etat.saison, club: e.club, rang: classement(etat, ch).findIndex(x => x.club === e.club) + 1, objectif: but, ...(etages.length ? { ligue: ch } : {}), ...(mouv ? { mouv } : {}), ...(garde ? { garde: 1 } : {}) });
    }
    if (europe) etat.qualifies = qualifier(etat);
    if (gestion?.primes) gestion.primes.finSaison(etat);
    if (gestion?.musee) gestion.musee.finSaison(etat);
    if (gestion?.emploi) gestion.emploi.finSaison(etat);
  }
  // Objectif d'une saison finie tenu : le rang demandé, une montée, ou un maintien gagné en barrage.
  const tenu = b => b.mouv ? b.mouv > 0 : b.rang <= b.objectif || !!b.garde;
  function objectif(etat, cid) {
    const fixe = etat.gestion?.[cid]?.but; if (fixe && fixe.s === etat.saison) return fixe.n; // fixé à l'arrivée d'un nouvel entraîneur en cours de saison
    const ch = champ(ligueDe(etat, cid)), l = membres(etat, ch.id), r = l.sort((a, b) => force(etat, b) - force(etat, a)).indexOf(cid) + 1;
    if (ch.monte) return r <= 2 ? 2 : r <= 5 ? 5 : Math.min(l.length - ch.relegables, r + 2); // monter, jouer les barrages, ou tenir son rang
    return Math.min(l.length - ch.relegables, r === 1 ? 1 : r <= 4 ? r + 1 : r + 2);
  }
  // L'objectif en deux mots, après « l’objectif est » : le titre, la montée, les barrages, le maintien ou le top n.
  function nomObjectif(etat, cid, n = objectif(etat, cid)) {
    const id = ligueDe(etat, cid), bas = champ(id)?.monte; if (n === 1) return 'le titre'; if (bas && (n === 2 || n === 5)) return n === 2 ? 'la montée' : 'les barrages';
    return etages.some(b => b.monte === id) && n === membres(etat, id).length - champ(id).relegables ? 'le maintien' : `le top ${n}`;
  }
  function qualifier(etat) {
    const ucl = [], uel = [], uecl = [], pris = id => ucl.includes(id) || uel.includes(id) || uecl.includes(id), met = (l, id) => { if (id && !pris(id)) l.push(id); };
    met(ucl, etat.coupes && etat.coupes.ucl.vainqueur); met(ucl, etat.coupes && etat.coupes.uel.vainqueur);
    const rangs = {}, hauts = champs.filter(aPlaces); for (const c of hauts) rangs[c.id] = classement(etat, c.id).map(x => x.club);
    for (const c of hauts) rangs[c.id].slice(0, europe.places[c.id].ucl).forEach(id => met(ucl, id));
    // Le vainqueur de la coupe nationale prend une place de Ligue Europa. S'il est déjà qualifié, elle revient au championnat.
    for (const c of hauts) { let n = 0; const v = etat.nationales?.[nationales.find(d => d.championnat === c.id)?.id]?.vainqueur; if (v && clubs[v] && !pris(v)) { met(uel, v); n++; } for (const id of rangs[c.id]) { if (n >= europe.places[c.id].uel) break; if (!ucl.includes(id)) { met(uel, id); n++; } } }
    const vc = etat.coupes?.uecl?.vainqueur; if (vc && !ucl.includes(vc)) met(uel, vc);
    for (const c of hauts) { let n = 0; for (const id of rangs[c.id]) { if (n >= europe.places[c.id].uecl) break; if (!pris(id)) { met(uecl, id); n++; } } }
    const reste = Object.values(exterieurs).filter(k => !pris(k.id)).map(k => ({ id: k.id, v: k.force + 7 * tirage(etat) })).sort((a, b) => b.v - a.v).map(x => x.id);
    while (ucl.length < 36 && reste.length) ucl.push(reste.shift());
    while (uel.length < 36 && reste.length) uel.push(reste.shift());
    while (uecl.length < 36 && reste.length) uecl.push(reste.shift());
    return { ucl, uel, uecl };
  }
  function saisonSuivante(etat, nouveauxClubs = {}) {
    if (!etat.termine) throw new Error('La saison n’est pas terminée.');
    if (gestion?.selections) gestion.selections.finSaison(etat); // les compétitions de l'été qui restent à jouer
    for (const id of Object.keys(etat.champs)) for (const { club: cid } of classement(etat, id)) {
      for (const j of effectif(etat, cid)) {
        const a = j.age, r = tirage(etat);
        const d = a < 20 ? 1 + 3 * r : a < 23 ? 3 * r : a < 26 ? -.3 + 2 * r : a < 30 ? -.8 + 1.6 * r : a < 33 ? -2 + 2 * r : -3.5 + 2.5 * r;
        etat.evolution[j.id] = Math.round(((etat.evolution[j.id] || 0) + d * (d > 0 ? (j.note >= j.pot ? .1 : j.note > 86 ? .35 : estHumain(etat, cid) ? .5 : 1) : 1)) * 10) / 10;
        if (a >= 35 && tirage(etat) < (a - 33) * .22) {
          const orig = j.id.split('/')[0];
          if (j.espoir) etat.espoirs[orig] = etat.espoirs[orig].filter(e => orig + '/espoir-' + e.n !== j.id); else etat.partis[j.id] = 1;
          for (const o of [etat.evolution, etat.transferts, etat.prets, etat.contrats, etat.moral, etat.travail]) delete o[j.id];
          etat.compteur = (etat.compteur || 0) + 1;
          (etat.espoirs[cid] ??= []).push({ n: etat.compteur, ...(gestion ? gestion.identite(etat, club(cid).pays) : {}), p: j.poste, a: 17 + entier(etat, 3), s: etat.saison + 1, r: Math.round(force(etat, cid) - 11 + 6 * tirage(etat)) });
        }
      }
    }
    if (gestion) gestion.finSaison(etat);
    etat.entraineurs.forEach((e, i) => { const n = nouveauxClubs[i]; if (n && clubs[n]) { if (gestion?.emploi) gestion.emploi.partir(etat, e, n); e.club = n; } });
    for (const d of etat.palmares[etat.palmares.length - 1]?.divisions || []) {
      const H = membres(etat, d.haut), B = membres(etat, d.bas); etat.ligues ??= {};
      etat.ligues[d.haut] = [...H.filter(k => !d.descendent.includes(k)), ...d.montent]; etat.ligues[d.bas] = [...B.filter(k => !d.montent.includes(k)), ...d.descendent];
    }
    if (etat.barrages) etat.barrages = {};
    Object.assign(etat, { saison: etat.saison + 1, creneau: 0, champs: {}, coupes: null, forme: {}, blessures: {}, debutBlessure: {}, stats: {}, suspendus: {}, cartons: {}, notes: {}, termine: false, jour: JOUR_DEBUT, nationales: {}, suite: null, butsC: {}, fiches: {}, recents: {} });
    vider();
    for (const k of Object.keys(etat.compos)) if (!dirige(etat, k)) delete etat.compos[k];
    completer(etat);
    if (gestion) gestion.debutSaison(etat);
  }

  const gestion = racine.Gestion ? racine.Gestion({ repit, creerMatch, jouerVite, defCoupe, tenu, membres, ligueDe, division, etages, nomComp, nomObjectif, bougent, dateJour, classementCoupe, regler, nomsCoupes: NOMS_COUPES, champs, clubs, club, champ, nationales, effectif, joueur, origine, malusCote, clubDe, force, forme, moral, blesse, suspendu, estHumain, attributs, objectif, classement, vider, matchsDuCreneau, prochainMatch, dateCreneau, composition, tirage, entier, fixe, borne, auPoids, somme, CRENEAUX, CONSIGNES }) : null;
  const rapport = racine.Rapport ? racine.Rapport({ gestion: () => gestion, club, champ, membres, ligueDe, effectif, joueur, force, forme, moral, blesse, suspendu, attributs, classement, fixe, borne, somme, CRENEAUX }, { planIA, composition, estHumain, risqueJoueur, valeur, garder }) : null;
  return { actionDe, seanceDe, origine, tenu, nomObjectif, membres, ligueDe, division, etages, nomComp, bougent, rapport, planIA, motivation, reserve, groupe, echanger, changerFormation, gestion, moral, attributs, aisance, suspendu, clubDe, causerie, changerConsigne, notesMatch,  champs, clubs, club, champ, effectif, joueur, composition, meilleurOnze, forme, blesse, valeur, force, lignes, estHumain, nouvellePartie, charger, completer, matchsDuCreneau, aJouer, prochainMatch,
    nationales, defCoupe, matchsCoupe, matchsDuJour, finirJour, passerJour, prochainNational, dateJour, jouerAutres, commencer, terminer, minute, jouerVite, remplacer, changerTactique, finirCreneau, classement, classementCoupe, buteurs, objectif, saisonSuivante, vainqueurDuel, dateCreneau };
}
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const NOMS_COUPES = { ucl: 'Ligue des champions', uel: 'Ligue Europa', uecl: 'Ligue Conférence' };
const GRILLE = [[[6,30],[28,13],[5,12],[29,0],[14,26],[25,34],[1,17],[35,11],[7,24],[33,23],[8,15],[31,16],[32,3],[20,4],[10,22],[18,27],[9,21],[2,19]],[[2,9],[0,1],[25,26],[35,6],[28,18],[10,27],[34,5],[24,13],[16,8],[33,4],[19,17],[11,3],[12,29],[20,21],[30,31],[14,15],[23,7],[32,22]],[[25,0],[24,8],[33,9],[35,27],[26,1],[34,10],[16,17],[18,2],[31,32],[15,7],[3,4],[28,29],[19,20],[21,30],[13,14],[5,22],[6,23],[11,12]],[[27,26],[19,28],[3,10],[22,11],[4,21],[23,24],[12,13],[5,29],[14,6],[8,25],[7,31],[1,2],[9,35],[30,20],[15,18],[17,34],[32,33],[0,16]],[[23,12],[22,31],[21,10],[4,11],[13,5],[6,7],[29,14],[30,15],[27,28],[2,3],[24,25],[8,32],[20,9],[17,0],[33,34],[26,35],[1,18],[16,19]],[[25,14],[31,21],[2,35],[7,8],[4,5],[11,28],[9,10],[22,6],[23,32],[13,30],[17,20],[1,34],[29,19],[3,27],[12,24],[26,15],[18,16],[0,33]],[[5,6],[21,22],[13,25],[11,23],[10,2],[34,35],[24,33],[14,31],[15,16],[32,17],[27,7],[9,1],[12,4],[29,30],[3,20],[28,8],[18,19],[0,26]],[[34,24],[19,3],[8,0],[20,29],[31,2],[27,12],[22,23],[26,18],[35,25],[10,11],[15,32],[21,5],[7,14],[17,9],[4,28],[16,33],[6,13],[30,1]]];

const GRILLE_6 = [[[18,15],[3,31],[20,17],[5,33],[25,10],[35,1],[26,11],[13,22],[4,32],[2,30],[29,8],[21,12],[27,6],[9,24],[34,0],[28,7],[23,14],[19,16]],[[19,27],[15,3],[21,29],[6,34],[1,13],[22,24],[11,33],[17,5],[30,8],[20,28],[14,2],[35,7],[25,23],[31,9],[0,12],[10,32],[26,18],[16,4]],[[7,19],[31,15],[18,6],[29,5],[12,34],[13,35],[2,26],[33,17],[8,20],[28,4],[30,14],[1,25],[9,21],[24,0],[3,27],[22,10],[32,16],[11,23]],[[27,15],[9,3],[33,18],[31,22],[17,29],[34,19],[25,13],[6,0],[5,11],[21,30],[8,2],[20,35],[7,1],[23,32],[12,24],[10,4],[16,28],[14,26]],[[0,18],[15,7],[17,9],[3,21],[29,33],[35,25],[8,16],[19,1],[11,13],[14,6],[5,23],[30,26],[2,20],[32,28],[27,31],[12,10],[24,34],[4,22]],[[15,17],[34,31],[22,20],[33,35],[10,8],[16,12],[1,2],[24,25],[13,14],[0,5],[23,21],[32,30],[26,29],[28,27],[4,3],[6,9],[7,11],[18,19]]];
const GRILLES = { ucl: GRILLE, uel: GRILLE, uecl: GRILLE_6 };

racine.Moteur = { creer, BARRAGE, JOURS_BARRAGES, TOURS_BARRAGES, JOURS_COUPE, TOURS_COUPE, JOUR_DEBUT, DISPOSITIONS, CONSIGNES, ROLES, ATTRIBUTS, TONS, fixe, VERSION, CRENEAUX, FORMATIONS, TACTIQUES, TOURS, NOMS_COUPES, GRILLE, postes, slug, tourEurope };
})(globalThis);
