/* Gestion du club : staff, finances, infrastructures, transferts, entraînement, jeunes, moral, direction.
   Aucun affichage ici. Tous les montants sont en milliers d'euros. */
(function (racine) {
'use strict';
const POSTES_STAFF = {
  adjoint: ['Entraîneur adjoint', 'Le groupe assimile plus vite la tactique.'],
  technique: ['Entraîneur technique', 'Les joueurs progressent plus vite.'],
  gardiens: ['Entraîneur des gardiens', 'Les gardiens progressent plus vite.'],
  physique: ['Préparateur physique', 'Meilleure récupération entre les matchs.'],
  medecin: ['Médecin', 'Moins de blessures, et plus courtes.'],
  recruteur: ['Responsable du recrutement', 'Potentiel des joueurs estimé plus précisément.'],
  formateur: ['Directeur du centre de formation', 'Des jeunes plus prometteurs.'],
};
const INFRAS = {
  entrainement: ['Centre d’entraînement', 'Progression de tous les joueurs.', 1], jeunes: ['Centre de formation', 'Niveau de la promotion de jeunes de chaque année.', .8],
  medical: ['Pôle médical', 'Récupération et durée des blessures.', .6], recrutement: ['Cellule de recrutement', 'Observations plus rapides et plus précises.', .5], boutique: ['Boutique et espaces partenaires', 'Revenus commerciaux.', .9],
};
const COUTS = [0, 4000, 9000, 18000, 34000], DUREES = [0, 8, 12, 18, 26];
const SEANCES = {
  repos: { nom: 'Repos', charge: 0, aide: 'Récupération et moral' }, physique: { nom: 'Physique', charge: 1.1, aide: 'Endurance, moins de blessures' }, technique: { nom: 'Technique', charge: .8, aide: 'Progression individuelle' },
  tactique: { nom: 'Tactique', charge: .6, aide: 'Assimilation du plan de jeu' }, attaque: { nom: 'Attaque', charge: .8, aide: 'Bonus offensif au prochain match' }, defense: { nom: 'Défense', charge: .8, aide: 'Bonus défensif au prochain match' },
  milieu: { nom: 'Conservation', charge: .7, aide: 'Bonus au milieu au prochain match' }, cohesion: { nom: 'Cohésion', charge: .4, aide: 'Moral et ambiance du groupe' },
};
const PROGRAMMES = {
  equilibre: ['Équilibré', ['repos', 'technique', 'tactique', 'physique', 'attaque', 'defense', 'cohesion']], progression: ['Progression', ['repos', 'technique', 'technique', 'physique', 'technique', 'tactique', 'cohesion']],
  match: ['Préparation du match', ['repos', 'tactique', 'attaque', 'defense', 'milieu', 'tactique', 'cohesion']], leger: ['Récupération', ['repos', 'repos', 'technique', 'tactique', 'repos', 'cohesion', 'tactique']], intense: ['Préparation physique', ['repos', 'physique', 'technique', 'physique', 'tactique', 'physique', 'technique']],
};
const AXES = {
  '': ['Général', []], finition: ['Finition', ['finition', 'sangfroid']], creation: ['Création', ['passe', 'vision', 'technique']], dribble: ['Dribble et centres', ['dribble', 'centre']], defense: ['Défense', ['tacle', 'marquage', 'placement']],
  vitesse: ['Vitesse', ['vitesse', 'detente']], endurance: ['Endurance', ['endurance', 'travail', 'force']], gardien: ['Gardien', ['reflexes', 'mains', 'sorties', 'relance']],
};
const FORMULES_SPONSOR = { fixe: ['Montant garanti', 1, 0], prime: ['Prime de résultat', .72, .7], mixte: ['Partagé', .87, .32] };

racine.Gestion = function (c) {
  const { clubs, club, champs, effectif, clubDe, force, moral, forme, blesse, estHumain, tirage, entier, fixe, borne, somme, CRENEAUX } = c, D = racine.DONNEES_CLUB;
  const trait = (etat, cid, k) => etat.entraineurs.find(e => e.club === cid)?.traits?.[k] || 0;
  const G = (etat, cid) => etat.gestion[cid], maintenant = etat => (etat.saison - 1) * CRENEAUX.length + etat.creneau;
  const mots = s => s.split(' '), choisir = (etat, l) => l[entier(etat, l.length)];
  function identite(etat, pays) { const p = D.prenoms[pays] ? pays : 'FRA'; return { nom: choisir(etat, mots(D.prenoms[p])) + ' ' + choisir(etat, mots(D.noms[p])), nat: p }; }
  function dire(etat, cid, type, titre, texte, plus = {}) { const g = G(etat, cid); if (!g) return; g.messages.unshift({ n: g.nmsg = (g.nmsg || 0) + 1, s: etat.saison, c: Math.min(etat.creneau, CRENEAUX.length - 1), j: etat.jour, type, titre, texte, ...plus }); g.messages.length = Math.min(g.messages.length, 50); }

  /* ----- Argent ----- */
  const taille = f => 22000 * Math.exp((f - 66) * .14); // revenus annuels visés selon le niveau du club
  const valeur = j => { const a = j.age, k = a <= 20 ? 1.45 : a <= 23 ? 1.3 : a <= 27 ? 1.1 : a <= 29 ? .9 : a <= 31 ? .6 : a <= 33 ? .35 : .15; const v = 30000 * Math.exp((j.note + Math.min(9, j.pot - j.note) * .45 - 80) * .17) * k; return Math.round((v > 90000 ? 90000 + (v - 90000) * .35 : v) / 50) * 50; };
  const salaireBase = j => Math.max(40, Math.round(5000 * Math.exp((j.note - 80) * .15) / 10) * 10);
  function contrat(etat, j) { const k = etat.contrats[j.id]; if (k) return { salaire: k[0], fin: k[1] }; const ini = Math.max(40, Math.round(salaireBase(j) * (Div ? Div.salaire(j.id) : 1) * (.8 + .4 * fixe('sal' + j.id)) / 10) * 10); return { salaire: ini, fin: (j.espoir ? 3 : 1) + Math.floor(fixe('fin' + j.id) * 4) + (j.espoir ? 0 : Math.floor((etat.saison - 1) / 4) * 4) }; }
  function fixer(etat, cid) { for (const j of effectif(etat, cid)) if (!etat.contrats[j.id]) { const k = contrat(etat, j); etat.contrats[j.id] = [k.salaire, Math.max(k.fin, etat.saison)]; } }
  const masse = (etat, cid) => somme(effectif(etat, cid), j => contrat(etat, j).salaire);
  const coutStaff = g => somme(Object.values(g.staff), s => s.sal), coutEntretien = g => somme(Object.values(g.infra), n => n * n * 110);
  function compter(etat, cid, cat, montant) { const g = G(etat, cid); if (!g || !montant) return; montant = Math.round(montant); g.solde += montant; g.comptes[cat] = (g.comptes[cat] || 0) + montant; }
  function noter(etat, cid, texte, m) { const g = G(etat, cid); (g.journal ??= []).unshift({ s: etat.saison, c: Math.min(etat.creneau, CRENEAUX.length - 1), texte, m: Math.round(m) }); g.journal.length = Math.min(g.journal.length, 40); }
  function personne(etat, poste, niv, pays) { const i = identite(etat, pays); return { nom: i.nom, niv, sal: Math.round(60 * Math.pow(1.95, niv) / 10) * 10 }; }
  function candidats(etat, cid) { const g = G(etat, cid), f = force(etat, cid), o = {}; for (const p in POSTES_STAFF) o[p] = [0, 1, 2].map(() => personne(etat, p, borne(Math.round((f - 62) / 7 + tirage(etat) * 2.6), 1, 5), club(cid).pays)); g.candidats = o; }
  function offresSponsor(etat, cid) { const g = G(etat, cid), base = taille(force(etat, cid)) * .25 * (1 + .06 * (g.infra.boutique - 3)); g.sponsor = null; g.offresSponsor = Object.keys(FORMULES_SPONSOR).map(k => ({ k, montant: Math.round(base * (.94 + .12 * tirage(etat)) / 100) * 100 })); }

  const but = (etat, cid) => { const n = c.objectif(etat, cid); return Div?.but(etat, cid, n) || (n === 1 ? 'être champion' : `finir dans les ${n} premiers`); };
  function creerClub(etat, cid) {
    const f = force(etat, cid), n = borne(Math.round((f - 60) / 6.5), 1, 5), pays = club(cid).pays, inf = {}, staff = {};
    for (const k in INFRAS) inf[k] = borne(n + Math.floor(fixe(cid + k) * 3) - 1, 1, 5);
    for (const p in POSTES_STAFF) staff[p] = personne(etat, p, borne(n + Math.floor(fixe(cid + p) * 3) - 1, 1, 5), pays);
    const arr = Emp?.arrivee(etat, cid), g = etat.gestion[cid] = { solde: Math.round(taille(f) * .3), transferts: arr?.budget ?? Math.round(taille(f) * .25 / 100) * 100, capacite: D.stades[cid] || 20000, billet: Math.round(borne(16 + (f - 64) * 1.7, 15, 65)), comptes: {}, histoSolde: [], staff, candidats: null, infra: inf, travaux: [],
      semaine: PROGRAMMES.equilibre[1].slice(), indiv: {}, fam: {}, cohesion: 60, confiance: 60, supporters: 60, sponsor: null, offresSponsor: [], messages: [], jeunes: [], jeunesBilan: { j: 0, g: 0, n: 0, p: 0, bp: 0, bc: 0, l: [] }, observes: {}, missions: [], suivis: [], vente: {}, delegue: { contrats: true }, offres: [], capitaine: null, tireur: null, presse: null };
    if (arr?.but) g.but = { s: etat.saison, n: arr.but }; if (Der) Der.arrivee(etat, cid);
    g.masseMax = Math.round(Math.max(masse(etat, cid) * 1.12, taille(f) * .5) / 100) * 100;
    fixer(etat, cid); candidats(etat, cid); offresSponsor(etat, cid); promotion(etat, cid, 14, true);
    g.sponsor = { ...g.offresSponsor.find(o => o.k === 'mixte') }; g.offresSponsor = [];
    const l = effectif(etat, cid).slice().sort((a, b) => c.attributs(etat, b).leadership + b.age / 6 - c.attributs(etat, a).leadership - a.age / 6); g.capitaine = (l.find(j => j.cap) || l[0])?.id || null;
    g.tireur = effectif(etat, cid).filter(j => 'MA'.includes(j.poste)).sort((a, b) => c.attributs(etat, b).finition + c.attributs(etat, b).sangfroid - c.attributs(etat, a).finition - c.attributs(etat, a).sangfroid)[0]?.id || null;
    dire(etat, cid, 'club', 'Bienvenue à ' + club(cid).nom, `La direction te confie ${montant(g.transferts)} pour les transferts et une masse salariale de ${montant(g.masseMax)} par an. Objectif : ${but(etat, cid)}.`);
    dire(etat, cid, 'club', 'Ton staff est en place', 'Regarde l’entraînement de la semaine, puis prépare ta tactique. Tu peux remplacer chaque membre du staff dans la rubrique Club.');
    if (Dis) Dis.bienvenue(etat, cid); if (Cla) Cla.accueil(etat, cid);
  }
  const montant = k => !Math.round(k) ? '0 €' : Math.abs(k) >= 1000 ? (k / 1000).toLocaleString('fr-FR', { maximumFractionDigits: Math.abs(k) < 10000 ? 1 : 0 }) + ' M€' : Math.round(k) + ' k€';
  function preparer(etat) { for (const e of etat.entraineurs) if (!etat.gestion[e.club]) creerClub(etat, e.club); if (Med) Med.preparer(etat); if (Ves) for (const e of etat.entraineurs) Ves.preparer(etat, e.club); if (Mus) for (const e of etat.entraineurs) Mus.preparer(etat, e.club); if (Sel) Sel.preparer(etat); }

  /* ----- Entraînement ----- */
  const compte = (g, k) => g.semaine.filter(x => x === k).length, charge = g => somme(g.semaine, k => SEANCES[k].charge);
  const recuperation = (etat, cid) => { const g = G(etat, cid); return g ? (Sta ? Sta.recuperation(etat, cid) : 1) * (1 + .03 * trait(etat, cid, 'preparateur')) * borne(1 + (4.5 - charge(g)) * .11, .65, 1.4) * (1 + .035 * (g.staff.physique.niv - 3) + .025 * (g.infra.medical - 3)) : 1; };
  const risqueBlessure = (etat, cid) => { const g = G(etat, cid); return g ? (Sta ? Sta.risque(etat, cid) : 1) * borne(1 + (charge(g) - 4.5) * .13 - .05 * compte(g, 'physique'), .5, 1.9) * (1 - .07 * (g.staff.medecin.niv - 3)) : 1; };
  const dureeBlessure = (etat, cid) => { const g = G(etat, cid); return g ? 1 - .08 * (g.staff.medecin.niv - 3) - .06 * (g.infra.medical - 3) : 1; };
  const complexite = compo => Object.values(compo.consignes || {}).filter(v => v !== 1).length + (compo.tactique && compo.tactique !== 'equilibre' ? 1 : 0) + (compo.roles || []).filter(Boolean).length * .25;
  const familiarite = (etat, cid, compo) => { const g = G(etat, cid); return g ? borne((g.fam[compo.formation] ?? (compo.formation === '4-3-3' ? 62 : 38)) - Math.max(0, complexite(compo) - 3) * 2.5, 5, 100) : 60; };
  function bonusEquipe(etat, cid, compo) {
    const g = G(etat, cid); if (!g) return {};
    const b = (familiarite(etat, cid, compo) - 62) * .035 + (g.cohesion - 60) * .012 + (Cla ? Cla.bonus(etat, cid, compo) : g.capitaine && compo.onze.includes(g.capitaine) ? .25 : 0) + (Ves ? Ves.bonus(etat, cid, compo.comp) : 0) + (Prm ? Prm.bonus(etat, cid, compo.comp) : 0);
    return { att: b + (compte(g, 'attaque') - 1) * .4, def: b + (compte(g, 'defense') - 1) * .4, mil: b + compte(g, 'milieu') * .4 };
  }
  const qualite = (g, j) => 1 + .09 * ((j.poste === 'G' ? g.staff.gardiens : g.staff.technique).niv - 3) + .08 * (g.infra.entrainement - 3) + .16 * (compte(g, 'technique') - 1);
  function progres(etat, cid, jours) {
    const g = G(etat, cid);
    for (const j of effectif(etat, cid)) {
      const a = j.age, age = a <= 20 ? 1.35 : a <= 23 ? 1 : a <= 26 ? .6 : a <= 29 ? .25 : 0, marge = borne((j.pot - j.note) / 8, 0, 1), joue = etat.notes[j.id]?.[1] > etat.creneau * .3 ? 1.35 : g.reserve?.[j.id] && j.age <= 21 ? 1.1 : .8;
      const d = .0085 * jours * age * marge * joue * Math.max(.4, qualite(g, j)) * (Dis ? Dis.facteur(etat, cid, j) : 1) * (Cla ? Cla.facteur(etat, cid, j) : 1) * (1 + .06 * trait(etat, cid, 'formateur')) * (.7 + .6 * tirage(etat)); if (d > .001) etat.evolution[j.id] = Math.round(((etat.evolution[j.id] || 0) + d) * 1000) / 1000;
      const axe = AXES[g.indiv[j.id] || '']; if (axe[1].length) { const t = etat.travail[j.id] ??= {}; for (const k of axe[1]) t[k] = Math.round(Math.min(2.5, (t[k] || 0) + .0035 * jours * (a < 28 ? 1.3 : .8)) * 1000) / 1000; }
    }
  }

  /* ----- Jeunes ----- */
  function promotion(etat, cid, n, debut) {
    const g = G(etat, cid), f = force(etat, cid), q = (g.infra.jeunes - 3) * 1.6 + (g.staff.formateur.niv - 3) * 1.1;
    for (let i = 0; i < n; i++) { const p = 'GDDDDMMMMAAAA'[debut ? i % 13 : entier(etat, 13)], h = tirage(etat), r = Math.round(borne(f - 27 + 10 * tirage(etat) + q * .6, 40, 72)); etat.compteur = (etat.compteur || 0) + 1; g.jeunes.push({ n: etat.compteur, ...identite(etat, club(cid).pays), p, a: 16 + entier(etat, debut ? 3 : 2), s: etat.saison, r, pot: Math.round(borne(r + 6 + 20 * h * h + q, r + 2, 94)), b: 0 }); }
  }
  const ageJeune = (etat, e) => e.a + etat.saison - e.s;
  function matchJeunes(etat, cid, adv) {
    const g = G(etat, cid); if (!g.jeunes.length) return;
    const n = g.jeunes.slice().sort((a, b) => b.r - a.r).slice(0, 11), moy = somme(n, e => e.r) / n.length + (11 - n.length) * -2, l = 1.45 * Math.exp((moy - (club(adv).exterieur ? 58 : force(etat, adv) - 20)) / 22);
    const buts = x => { let k = 0; for (let i = 0; i < 9; i++) if (tirage(etat) < x / 9) k++; return k; }, a = buts(borne(l, .3, 4)), b = buts(borne(2 / l, .3, 4)), B = g.jeunesBilan;
    B.j++; B.bp += a; B.bc += b; a > b ? B.g++ : a < b ? B.p++ : B.n++; const m = [];
    for (let i = 0; i < a; i++) { const e = c.auPoids(etat, n, e => ({ G: .01, D: 1, M: 3, A: 7 })[e.p] * Math.pow(1.05, e.r - 55)); e.b++; m.push(e.nom); }
    B.l.unshift({ adv, a, b, m }); B.l.length = Math.min(B.l.length, 8);
  }
  function promouvoir(etat, cid, n) { const g = G(etat, cid), i = g.jeunes.findIndex(e => e.n === n); if (i < 0 || effectif(etat, cid).length >= 45) return 'Effectif complet : 45 joueurs au maximum.'; const [e] = g.jeunes.splice(i, 1); (etat.espoirs[cid] ??= []).push({ n: e.n, nom: e.nom, nat: e.nat, p: e.p, a: e.a, s: e.s, r: Math.round(e.r), pot: e.pot }); etat.contrats[cid + '/espoir-' + e.n] = [salaireBase({ note: e.r }), etat.saison + 3]; etat.moral[cid + '/espoir-' + e.n] = 88; g.promus = { s: etat.saison, n: (g.promus?.s === etat.saison ? g.promus.n : 0) + 1 }; c.vider(); dire(etat, cid, 'jeunes', e.nom + ' passe professionnel', 'Le jeune rejoint l’équipe première avec un contrat de quatre saisons.'); const pro = c.joueur(etat, cid + '/espoir-' + e.n); if (Med && pro) Med.promu(etat, cid, pro); if (Ves && pro) Ves.promu(etat, cid, pro); return ''; }

  /* ----- Transferts ----- */
  function mercato(etat) { if (etat.termine) return null; const j = CRENEAUX[etat.creneau].jour; if (j <= 11) return 'été'; return c.dateCreneau(etat, etat.creneau).getMonth() === 0 ? 'hiver' : null; }
  function rangInterne(etat, j) { return effectif(etat, j.club).slice().sort((a, b) => b.note - a.note).findIndex(x => x.id === j.id); }
  // cid : club acheteur, s'il est connu. Un rival demande plus cher.
  const prixDemande = (etat, j, cid) => { const r = rangInterne(etat, j), k = contrat(etat, j); return Math.round(valeur(j) * (Der ? Der.surcout(cid, j.club) : 1) * (1.05 + (r < 3 ? .6 : r < 8 ? .32 : r < 14 ? .14 : 0) + .25 * fixe('px' + j.id + etat.saison)) * (k.fin <= etat.saison ? .6 : 1) / 50) * 50; };
  const salaireDemande = (etat, cid, j) => Math.round(Math.max(contrat(etat, j).salaire * 1.05, salaireBase(j)) * (1.08 + .2 * fixe('dem' + j.id + etat.saison) + Math.max(0, force(etat, j.club) - force(etat, cid)) * .03) * (1 - .025 * trait(etat, cid, 'negociateur')) / 10) * 10;
  function deplacer(etat, j, vers, prix, sal, duree) {
    const de = j.club, brassard = G(etat, de)?.capitaine === j.id; etat.transferts[j.id] = vers; if (j.id.split('/')[0] === vers) delete etat.transferts[j.id];
    if (estHumain(etat, vers)) etat.contrats[j.id] = [sal, etat.saison + duree - 1]; else delete etat.contrats[j.id];
    delete etat.moral[j.id]; etat.mouvements.unshift({ s: etat.saison, j: etat.jour, id: j.id, nom: j.nom, de, vers, prix }); etat.mouvements.length = Math.min(etat.mouvements.length, 80);
    for (const k of [de, vers]) { const g = G(etat, k); if (g) { for (const k of ['vente', 'reserve', 'bloque', 'listePret']) if (g[k]) delete g[k][j.id]; if (Dis) Dis.oublier(g, j.id); if (g.paye?.id === j.id) delete g.paye; g.offres = g.offres.filter(o => o.id !== j.id); g.suivis = g.suivis.filter(x => x !== j.id); if (k === de) { if (g.capitaine === j.id) g.capitaine = null; if (g.tireur === j.id) g.tireur = null; } } }
    if (etat.numeros) delete etat.numeros[j.id];
    c.vider(); if (Cla) Cla.depart(etat, de, brassard); if (Med) Med.transfert(etat, j, de, vers, prix); if (Mus) Mus.transfert(etat, j, de, vers, prix);
  }
  // Ce qui empêche d'acheter ce joueur avant même de parler d'argent, ou rien.
  function empecheAchat(etat, cid, j) {
    if (!j || j.club === cid) return 'Ce joueur n’est pas disponible.';
    if (!mercato(etat)) return 'Le marché des transferts est fermé. Il ouvre en été et en janvier.';
    if (etat.prets[j.id]) return 'Ce joueur est en prêt.';
    if (estHumain(etat, j.club)) return 'Ce joueur appartient à un autre entraîneur de la partie : à lui de le mettre en vente.';
    if (effectif(etat, cid).length >= 45) return 'Ton effectif est complet : 45 joueurs au maximum.';
    if (effectif(etat, j.club).filter(x => x.poste === j.poste).length <= ({ G: 1, D: 5, M: 4, A: 3 })[j.poste]) return club(j.club).nom + ' n’a pas assez de joueurs à ce poste pour vendre.';
    return '';
  }
  const vise = (etat, cid, j) => j.note - force(etat, cid) > 5 && force(etat, j.club) - force(etat, cid) > 1 ? j.nom + ' veut un club plus ambitieux.' : '';
  // Le transfert se fait : argent, arrivée, réactions.
  function acheter(etat, cid, j, prix, sal, duree) {
    const g = G(etat, cid), id = j.id;
    compter(etat, cid, 'Achats de joueurs', -prix); noter(etat, cid, 'Achat de ' + j.nom, -prix); g.transferts -= prix; const de = j.club; deplacer(etat, j, cid, prix, sal, duree); etat.moral[id] = 85; if (Ves) Ves.arrivee(etat, cid, id); if (Der) Der.achete(etat, cid, de);
    dire(etat, cid, 'transfert', j.nom + ' signe !', `Il arrive de ${club(de).nom} pour ${montant(prix)}, avec un contrat de ${duree} saison${duree > 1 ? 's' : ''}.`);
  }
  // L'accord du club vendeur, avant la négociation avec l'agent. clause : tu paies sa clause de départ, le club ne peut pas refuser.
  function accordClub(etat, cid, id, prix, clause) {
    const j = c.joueur(etat, id), g = G(etat, cid), non = empecheAchat(etat, cid, j) || vise(etat, cid, j); if (non) return { texte: non };
    if (clause) prix = Age.clause(etat, j); if (!prix) return { texte: 'Propose un prix.' };
    if (prix > g.transferts) return { texte: `Il te reste ${montant(g.transferts)} pour les transferts.` };
    if (prix > g.solde) return { texte: 'Les caisses du club ne couvrent pas cette offre.' };
    const dem = clause ? prix : prixDemande(etat, j, cid); if (prix < dem * .75) return { texte: club(j.club).nom + ' refuse et juge l’offre trop basse.' }; if (prix < dem) return { texte: `${club(j.club).nom} refuse, mais accepterait ${montant(dem)}.`, contre: dem };
    Age.accorder(etat, cid, id, prix); return { ok: true, texte: `${club(j.club).nom} accepte ${montant(prix)}.` };
  }
  // Tout d'un coup, prix et salaire. Renvoie { ok, texte, contre }
  function offrir(etat, cid, id, prix, sal, duree) {
    const j = c.joueur(etat, id), g = G(etat, cid), non = empecheAchat(etat, cid, j); if (non) return { texte: non };
    if (prix > g.transferts) return { texte: `Il te reste ${montant(g.transferts)} pour les transferts.` };
    if (prix > g.solde) return { texte: 'Les caisses du club ne couvrent pas cette offre.' };
    if (masse(etat, cid) + sal > g.masseMax) return { texte: `Ce salaire dépasse ta masse salariale (${montant(g.masseMax)} par an).` };
    const dem = prixDemande(etat, j, cid); if (prix < dem * .75) return { texte: club(j.club).nom + ' refuse et juge l’offre trop basse.' }; if (prix < dem) return { texte: `${club(j.club).nom} refuse, mais accepterait ${montant(dem)}.`, contre: dem };
    const petit = vise(etat, cid, j); if (petit) return { texte: petit };
    const sd = salaireDemande(etat, cid, j); if (sal < sd) return { texte: `Le club est d’accord. ${j.nom} demande au moins ${montant(sd)} par an.`, contreSalaire: sd };
    acheter(etat, cid, j, prix, sal, duree); return { ok: true, texte: j.nom + ' signe !' };
  }
  function acheteur(etat, j) { const l = Object.keys(clubs).filter(k => k !== j.club && !estHumain(etat, k) && Math.abs(force(etat, k) - j.note - .5) < 5 && effectif(etat, k).length < 40); return l.length ? l[entier(etat, l.length)] : null; }
  function offresRecues(etat, cid, seul) {
    const g = G(etat, cid); if (!mercato(etat)) { g.offres = []; return; }
    g.offres = g.offres.filter(o => o.t > maintenant(etat) - 2);
    for (const j of effectif(etat, cid)) {
      if (etat.prets[j.id] || g.bloque?.[j.id] || seul && j.id !== seul) continue; if (g.listePret?.[j.id]) offresPret(etat, cid, j); const v = g.vente[j.id]; if (g.listePret?.[j.id] && !v) continue;
      for (let i = 0; i < (v ? 3 : 1); i++) {
        if (tirage(etat) > (v ? .6 : Dis?.envie(etat, cid, j.id) === 2 ? .12 : j.note >= force(etat, cid) - 3 ? .035 : .015)) continue; const k = acheteur(etat, j); if (!k || g.offres.some(o => o.id === j.id && (o.club === k || !v))) continue;
        const prix = Math.round(valeur(j) * (v ? .75 + .4 * tirage(etat) : 1 + .5 * tirage(etat)) / 50) * 50; g.offres.push({ id: j.id, club: k, prix, t: maintenant(etat) }); dire(etat, cid, 'transfert', `Offre pour ${j.nom}`, `${club(k).nom} propose ${montant(prix)}. Réponds vite, sinon l’offre expire.`, { page: 'offres', fiche: j.id, offre: k });
      }
    }
  }
  // Demandes de prêt pour un joueur de la liste : des clubs où il aurait du temps de jeu. prix : somme versée pour le prêt.
  function clubsPret(etat, j) { return Object.keys(clubs).filter(k => k !== j.club && !estHumain(etat, k) && force(etat, k) < j.note + 9 && effectif(etat, k).length < 41).sort((a, b) => Math.abs(force(etat, a) - j.note - 3) - Math.abs(force(etat, b) - j.note - 3)).slice(0, 8); }
  function offresPret(etat, cid, j) {
    const g = G(etat, cid), l = clubsPret(etat, j).filter(k => !g.offres.some(o => o.id === j.id && o.club === k));
    for (let i = 0; i < 2 && l.length; i++) { if (tirage(etat) > .65) continue; const [k] = l.splice(entier(etat, l.length), 1), prix = Math.round(valeur(j) * (.03 + .04 * tirage(etat)) / 10) * 10; g.offres.push({ id: j.id, club: k, prix, t: maintenant(etat), pret: 1 }); dire(etat, cid, 'transfert', `Demande de prêt pour ${j.nom}`, `${club(k).nom} le veut jusqu’à la fin de la saison, paie son salaire et verse ${montant(prix)}.`, { page: 'offres', fiche: j.id, offre: k }); }
  }
  // Interrupteurs du menu Actions. Bloquer les offres et mettre sur une liste s'excluent.
  function basculer(etat, cid, id, k) {
    const g = G(etat, cid), j = c.joueur(etat, id), l = g[k] ??= {}; if (!j || j.club !== cid) return 'Ce joueur n’est plus au club.';
    if (l[id]) { delete l[id]; if (k === 'listePret') g.offres = g.offres.filter(o => o.id !== id || !o.pret); return ({ reserve: `${j.nom} revient en équipe première.`, bloque: 'Les clubs peuvent de nouveau faire une offre.', listePret: `${j.nom} n’est plus sur la liste des prêts.` })[k]; }
    if (k === 'reserve') {
      const reste = effectif(etat, cid).filter(x => !l[x.id] && x.id !== id); if (reste.length < 16) return 'Garde au moins 16 joueurs en équipe première.'; if (reste.filter(x => x.poste === j.poste).length < ({ G: 1, D: 4, M: 3, A: 2 })[j.poste]) return 'Il ne te resterait pas assez de joueurs à ce poste.';
      const s = statut(etat, j), d = ({ 'Joueur clé': -14, Titulaire: -9, Rotation: -4 })[s] || 0; l[id] = 1; bouger(etat, id, d); return `${j.nom} part en équipe réserve${d < -5 ? ', et il le prend mal' : ''}.`;
    }
    if (etat.prets[id]) return 'Ce joueur est en prêt.'; l[id] = 1;
    if (k === 'bloque') { delete g.vente[id]; if (g.listePret) delete g.listePret[id]; g.offres = g.offres.filter(o => o.id !== id); return `Plus aucune offre pour ${j.nom}.`; }
    if (g.bloque) delete g.bloque[id]; if (!mercato(etat)) return 'Il sera proposé en prêt dès l’ouverture du marché.'; const n = g.offres.length; offresPret(etat, cid, j); return g.offres.length > n ? 'Des clubs le veulent déjà en prêt.' : 'Il est sur la liste des prêts. Aucune demande pour le moment.';
  }
  // Rupture du contrat : la moitié des salaires restants, trois saisons au plus.
  const indemnite = (etat, j) => { const k = contrat(etat, j); return Math.round(k.salaire * .5 * borne(k.fin - etat.saison + 1, 1, 3) / 10) * 10; };
  function liberer(etat, cid, id) {
    const g = G(etat, cid), j = c.joueur(etat, id); if (!j || j.club !== cid) return 'Ce joueur n’est plus au club.'; if (etat.prets[id]) return 'Ce joueur est en prêt : tu ne peux pas le libérer.';
    const l = effectif(etat, cid), cout = indemnite(etat, j); if (l.length <= 16) return 'Il te faut au moins 16 joueurs.'; if (l.filter(x => x.poste === j.poste).length <= ({ G: 1, D: 4, M: 3, A: 2 })[j.poste]) return 'Il ne te resterait pas assez de joueurs à ce poste.'; if (cout > g.solde) return `Son départ coûte ${montant(cout)}, la caisse ne suffit pas.`;
    compter(etat, cid, 'Indemnités de départ', -cout); noter(etat, cid, 'Départ de ' + j.nom, -cout); const k = acheteur(etat, j), orig = id.split('/')[0];
    if (k) deplacer(etat, j, k, 0); else { deplacer(etat, j, null, 0); if (j.espoir) etat.espoirs[orig] = etat.espoirs[orig].filter(e => orig + '/espoir-' + e.n !== id); else etat.partis[id] = 1; for (const o of [etat.evolution, etat.transferts, etat.travail]) delete o[id]; c.vider(); }
    dire(etat, cid, 'transfert', j.nom + ' est libéré', `Indemnité versée : ${montant(cout)}.${k ? ' Il signe à ' + club(k).nom + '.' : ' Il n’a pas retrouvé de club.'}`); return '';
  }
  function numeroter(etat, cid, id, n) { if (!Number.isInteger(n) || n < 1 || n > 99) return 'Choisis un numéro entre 1 et 99.'; const p = effectif(etat, cid).find(x => x.num === n && x.id !== id); if (p) return `Le ${n} est porté par ${p.nom}.`; (etat.numeros ??= {})[id] = n; c.vider(); return ''; }
  // Ce joueur peut-il partir sans laisser l'équipe trop courte ?
  const peutPerdre = (etat, cid, j) => { const l = effectif(etat, cid); return l.length <= 16 ? 'Il te faut au moins 16 joueurs.' : l.filter(x => x.poste === j.poste).length <= ({ G: 1, D: 4, M: 3, A: 2 })[j.poste] ? 'Il ne te resterait pas assez de joueurs à ce poste.' : ''; };
  // La vente se fait. clause : le club a payé sa clause, tu n'y es pour rien et les supporters ne t'en veulent pas.
  function vendre(etat, cid, j, vers, prix, clause) {
    const g = G(etat, cid); compter(etat, cid, 'Ventes de joueurs', prix); noter(etat, cid, (clause ? 'Clause de ' : 'Vente de ') + j.nom, prix); g.transferts += Math.round(prix * .8); const rang = statut(etat, j); deplacer(etat, j, vers, prix); if (Der && !clause) Der.vendu(etat, cid, vers, rang); if (Ves) Ves.depart(etat, cid, j); dire(etat, cid, 'transfert', j.nom + ' quitte le club', `Il rejoint ${club(vers).nom} pour ${montant(prix)}.`);
  }
  function accepterOffre(etat, cid, id, vers, pret) { const g = G(etat, cid), o = g.offres.find(o => o.id === id && (!vers || o.club === vers) && (pret === undefined || !!o.pret === !!pret)), j = c.joueur(etat, id); if (!o || !j) return 'Offre expirée.'; if (o.pret) { const e = preter(etat, cid, id, o.club); if (!e) { compter(etat, cid, 'Prêts de joueurs', o.prix); noter(etat, cid, 'Prêt de ' + j.nom, o.prix); g.transferts += Math.round(o.prix * .8); } return e; } const non = peutPerdre(etat, cid, j); if (non) return non; vendre(etat, cid, j, o.club, o.prix); return ''; }
  function negocier(etat, cid, i) { const g = G(etat, cid), o = g.offres[i], j = o && c.joueur(etat, o.id); if (!j) return 'Offre expirée.'; const h = tirage(etat); if (o.n || h < .35) { g.offres.splice(i, 1); return club(o.club).nom + ' se retire des discussions.'; } o.n = 1; o.prix = Math.round(o.prix * (1.06 + .16 * h) / 50) * 50; return `${club(o.club).nom} monte à ${montant(o.prix)}. C’est sa dernière offre.`; }
  function preter(etat, cid, id, vers) { const j = c.joueur(etat, id); if (!mercato(etat)) return 'Les prêts se font pendant le marché des transferts.'; if (!j || j.club !== cid || etat.prets[id]) return 'Ce joueur ne peut pas être prêté.'; if (!vers && j.age > 23) return 'Seuls les joueurs de 23 ans ou moins peuvent être prêtés.'; if (effectif(etat, cid).length <= 16 || effectif(etat, cid).filter(x => x.poste === j.poste).length <= ({ G: 1, D: 4, M: 3, A: 2 })[j.poste]) return 'Il ne te resterait pas assez de joueurs.'; const k = vers || choisir(etat, clubsPret(etat, j)); if (!k) return 'Aucun club intéressé.'; const contratAvant = etat.contrats[id]; deplacer(etat, j, k, 0); etat.contrats[id] = contratAvant; etat.prets[id] = cid; dire(etat, cid, 'transfert', j.nom + ' est prêté', `Il jouera à ${club(k).nom} jusqu’à la fin de la saison.`); return ''; }
  function prolonger(etat, cid, id, sal, duree) { const j = c.joueur(etat, id), k = contrat(etat, j), g = G(etat, cid); if (j.age >= 35 && duree > 1) return 'À son âge, il ne signe que pour une saison.'; const dem = demandeProlongation(etat, cid, id); if (sal < dem) return `${j.nom} demande au moins ${montant(dem)} par an.`; if (masse(etat, cid) - k.salaire + sal > g.masseMax) return 'Ce salaire dépasse ta masse salariale.'; etat.contrats[id] = [sal, etat.saison + duree]; for (const p of g.promesses || []) if (p.id === id && p.k === 'contrat') p.fait = 1; bouger(etat, id, 8); dire(etat, cid, 'transfert', j.nom + ' prolonge', `Nouveau contrat jusqu’en ${2026 + etat.saison + duree}.`); return ''; }
  const demandeProlongation = (etat, cid, id) => { const j = c.joueur(etat, id); return Math.round(Math.max(contrat(etat, j).salaire * .95, salaireBase(j)) * (1.04 + Math.max(0, 70 - moral(etat, id)) * .006) * (1 - .025 * trait(etat, cid, 'negociateur')) / 10) * 10; };
  // Joueur emprunté à un club dirigé par l'ordinateur, jusqu'à la fin de la saison. part : part du salaire payée par ton club.
  const fraisPret = j => Math.round(valeur(j) * .07 / 10) * 10;
  function empruntable(etat, cid, j) {
    if (!mercato(etat)) return 'Les prêts se font pendant le marché des transferts.';
    if (!j || j.club === cid || etat.prets[j.id] || estHumain(etat, j.club)) return 'Ce joueur ne peut pas être emprunté.';
    if (j.age > 23 && rangInterne(etat, j) < 15) return club(j.club).nom + ' compte sur lui et refuse un prêt.';
    if (rangInterne(etat, j) < 9) return club(j.club).nom + ' veut le garder.';
    if (effectif(etat, j.club).filter(x => x.poste === j.poste).length <= ({ G: 1, D: 5, M: 4, A: 3 })[j.poste]) return club(j.club).nom + ' manque de joueurs à ce poste.';
    if (effectif(etat, cid).length >= 45) return 'Ton effectif est complet : 45 joueurs au maximum.';
    if (effectif(etat, cid).filter(x => etat.prets[x.id]).length >= 5) return 'Cinq joueurs empruntés au maximum.';
    return '';
  }
  function emprunter(etat, cid, id, part) {
    const j = c.joueur(etat, id), non = empruntable(etat, cid, j), g = G(etat, cid); if (non) return non;
    const frais = fraisPret(j), sal = Math.round(contrat(etat, j).salaire * part / 1000) * 10; if (part < 50 + Math.min(40, Math.max(0, force(etat, j.club) - force(etat, cid)) * -4 + 20)) return club(j.club).nom + ' veut que tu paies une plus grande part du salaire.';
    if (frais > g.transferts || frais > g.solde) return `Le prêt coûte ${montant(frais)}, c’est trop pour ton budget.`; if (masse(etat, cid) + sal > g.masseMax) return 'Son salaire dépasse ta masse salariale.';
    const de = j.club; compter(etat, cid, 'Prêts de joueurs', -frais); noter(etat, cid, 'Prêt de ' + j.nom, -frais); g.transferts -= frais; deplacer(etat, j, cid, frais, sal, 1); etat.prets[id] = de; etat.moral[id] = 80; if (Ves) Ves.arrivee(etat, cid, id);
    dire(etat, cid, 'transfert', j.nom + ' arrive en prêt', `${club(de).nom} le prête jusqu’à la fin de la saison. Option d’achat : ${montant(prixOption(j))}.`); return '';
  }
  const prixOption = j => Math.round(valeur(j) * 1.2 / 50) * 50;
  function leverOption(etat, cid, id) { const j = c.joueur(etat, id), g = G(etat, cid); if (!j || j.club !== cid || !etat.prets[id] || etat.prets[id] === cid) return 'Pas d’option sur ce joueur.'; const p = prixOption(j), sal = salaireBase(j); if (p > g.transferts || p > g.solde) return `L’option coûte ${montant(p)}, c’est trop pour ton budget.`; if (masse(etat, cid) - contrat(etat, j).salaire + sal > g.masseMax) return 'Son salaire complet dépasse ta masse salariale.'; compter(etat, cid, 'Achats de joueurs', -p); noter(etat, cid, 'Option d’achat de ' + j.nom, -p); g.transferts -= p; delete etat.prets[id]; if (id.split('/')[0] === cid) delete etat.transferts[id]; etat.contrats[id] = [sal, etat.saison + 3]; dire(etat, cid, 'transfert', j.nom + ' reste au club', `Option d’achat levée pour ${montant(p)}.`); return ''; }
  // Mise en vente : quelques clubs répondent tout de suite si le marché est ouvert.
  function mettreEnVente(etat, cid, id, oui) { const g = G(etat, cid); if (!oui) { delete g.vente[id]; return ''; } if (etat.prets[id]) return 'Ce joueur est en prêt.'; g.vente[id] = 1; if (g.bloque) delete g.bloque[id]; const n = g.offres.length; offresRecues(etat, cid, id); return g.offres.length > n ? 'Des clubs se manifestent déjà.' : mercato(etat) ? 'Il est sur le marché. Aucune offre pour le moment.' : 'Il sera proposé dès l’ouverture du marché.'; }
  // Quelques transferts entre clubs dirigés par l'ordinateur, à chaque créneau de marché.
  function marcheMonde(etat, n) { const ids = Object.keys(clubs).filter(k => !estHumain(etat, k)); for (let i = 0; i < n; i++) { const de = choisir(etat, ids), l = effectif(etat, de).filter(j => !etat.prets[j.id]); if (l.length < 23) continue; const j = l[entier(etat, l.length)]; if (l.filter(x => x.poste === j.poste).length < 6 && j.poste !== 'G' || j.poste === 'G') continue; const vers = acheteur(etat, j); if (vers) deplacer(etat, j, vers, Math.round(prixDemande(etat, j) / 50) * 50); } }

  /* ----- Observation ----- */
  const precision = (etat, cid, id) => { const g = G(etat, cid), j = c.joueur(etat, id); if (!j) return 9; if (j.club === cid) return Math.max(0, 2 - Math.floor(g.staff.technique.niv / 2)); return g.observes[id] ? Math.max(0, 3 - Math.ceil((g.staff.recruteur.niv + g.infra.recrutement) / 4)) : 8 - g.infra.recrutement; };
  function fourchette(etat, cid, j) { const p = precision(etat, cid, j.id), dec = Math.round((fixe('est' + j.id + cid) - .5) * p); return [Math.max(j.note, j.pot + dec - Math.ceil(p / 2)), Math.min(95, Math.max(j.note, j.pot + dec + Math.ceil(p / 2)))]; }
  function observer(etat, cid, id) { const g = G(etat, cid), max = 2 + g.infra.recrutement; if (g.missions.some(m => m.id === id) || g.observes[id]) return 'Ce joueur est déjà suivi.'; if (g.missions.length >= max) return `Tes recruteurs suivent déjà ${max} joueurs.`; g.missions.push({ id, t: maintenant(etat) + Math.max(1, 4 - Math.ceil(g.infra.recrutement / 2)) }); return ''; }

  /* ----- Moral, vestiaire, presse ----- */
  function bouger(etat, id, d) { const v = borne(moral(etat, id) + d, 5, 100); if (Math.round(v) === 70) delete etat.moral[id]; else etat.moral[id] = Math.round(v * 10) / 10; }
  function statut(etat, j) { const r = rangInterne(etat, j); return r < 4 ? 'Joueur clé' : r < 12 ? 'Titulaire' : r < 20 ? 'Rotation' : j.age <= 21 ? 'Espoir' : 'Remplaçant'; }
  function reunion(etat, cid) { const g = G(etat, cid), t = maintenant(etat); if ((g.reunion ?? -20) > t - 8) return 'Le groupe sort déjà d’une réunion. Attends quelques matchs.'; g.reunion = t; const cap = g.capitaine && c.joueur(etat, g.capitaine), l = cap ? c.attributs(etat, cap).leadership : 8, d = (l - 9) * .7 + 5 * tirage(etat) - 1; for (const j of effectif(etat, cid)) bouger(etat, j.id, d); g.cohesion = borne(g.cohesion + d, 10, 100); return d > 3 ? 'Réunion réussie : le groupe est soudé.' : d > 0 ? 'Réunion utile, sans plus.' : 'La réunion a tourné à la dispute.'; }
  const QUESTIONS = [['Comment abordez-vous ce match ?', [['Avec ambition, nous voulons gagner.', 2, 1], ['Avec humilité, l’adversaire est solide.', .5, 0], ['Je préfère ne pas en parler.', -1, -1]]], ['Vos joueurs sont-ils à la hauteur ?', [['Je suis fier de ce groupe.', 3, 0], ['Certains doivent faire plus.', -2.5, 1], ['Ils travaillent bien, le reste suivra.', 1, 0]]], ['L’objectif de la direction est-il réaliste ?', [['Oui, et nous ferons mieux.', 1.5, 2], ['Oui, si tout le monde reste concentré.', .5, 1], ['Il me faut davantage de moyens.', 0, -3]]], ['Que dites-vous aux supporters ?', [['Leur soutien fait la différence.', 1, 2], ['Qu’ils soient patients.', 0, -1], ['Nous jouons pour eux ce soir.', 2, 1]]]];
  const question = (etat, cid) => { const g = G(etat, cid), t = maintenant(etat); return g.presse === t ? null : QUESTIONS[Math.floor(fixe('q' + cid + t) * QUESTIONS.length)]; };
  function repondre(etat, cid, i) { const q = question(etat, cid), g = G(etat, cid); if (!q) return ''; const r = q[1][i]; g.presse = maintenant(etat); for (const j of effectif(etat, cid)) bouger(etat, j.id, r[1]); g.confiance = borne(g.confiance + r[2], 0, 100); g.supporters = borne(g.supporters + r[2], 0, 100); return r[1] > 1 ? 'Le vestiaire apprécie ta réponse.' : r[1] < 0 ? 'Le vestiaire n’a pas aimé ta réponse.' : 'Réponse sans vague.'; }

  /* ----- Vie du club ----- */
  function apresMatch(etat, m, notes) {
    for (const [cp, adv, dom] of [[m.dom, m.ext, true], [m.ext, m.dom, false]]) {
      const cid = cp.club, g = G(etat, cid); if (!g) continue;
      const r = m.tab ? (Math.sign(m.tab[0] - m.tab[1]) * (dom ? 1 : -1)) : Math.sign(cp.buts - adv.buts), ecart = force(etat, cid) + (dom ? 1 : -1) - force(etat, adv.club), surprise = r * 3 - borne(ecart * .28, -2.4, 2.4), joue = new Set([...cp.onze, ...cp.sortis]);
      for (const j of effectif(etat, cid)) { const n = notes[j.id]; bouger(etat, j.id, surprise * .55 + (joue.has(j.id) ? 1.1 + (n >= 7.5 ? 1.6 : n < 5.7 ? -1.4 : 0) : blesse(etat, j.id) ? 0 : ({ 'Joueur clé': -2.4, Titulaire: -1.2, Rotation: -.35, Espoir: .1, Remplaçant: .1 })[statut(etat, j)]) - (moral(etat, j.id) - 70) * .05 + .18 * trait(etat, cid, 'meneur')); }
      g.confiance = borne(g.confiance + surprise * .8, 0, 100); g.supporters = borne(g.supporters + surprise * .9 + (cp.buts > 2 ? .5 : 0), 0, 100); g.cohesion = borne(g.cohesion + r * .9 + (compte(g, 'cohesion') - 1) * .35 - (g.cohesion - 60) * .025, 10, 100);
      g.fam[cp.formation] = borne((g.fam[cp.formation] ?? (cp.formation === '4-3-3' ? 62 : 38)) + .55, 0, 100);
      if (dom && !m.neutre) { const taux = remplissage(etat, cid, adv.club), n = Math.round(g.capacite * taux); compter(etat, cid, 'Billetterie', n * g.billet / 1000 * 1.15); g.affluence = n; }
      if (g.sponsor && r > 0) compter(etat, cid, 'Primes des partenaires', g.sponsor.montant * FORMULES_SPONSOR[g.sponsor.k][2] / 32);
      if (g.prime && r > 0) { const p = Math.round(masse(etat, cid) * .0016 * g.prime); compter(etat, cid, 'Primes de match', -p); for (const id of joue) if (id) bouger(etat, id, g.prime * .7); }
      if (Prm) Prm.apresMatch(etat, cid, m, cp); if (Mus) Mus.apresMatch(etat, cid, m, cp, notes); if (Amd) Amd.apresMatch(etat, cid, m, cp);
      if (Der) Der.apresMatch(etat, cid, m, cp); if (Emp) Emp.apresMatch(etat, cid, m, cp); matchJeunes(etat, cid, adv.club); if (Dis) Dis.apresMatch(etat, cid, m, cp, notes); if (Cla) Cla.apresMatch(etat, cid, m, cp); if (Age) Age.apresMatch(etat, cid, m, cp); if (Med) Med.apresMatch(etat, cid, m, cp, notes); if (Ves) Ves.apresMatch(etat, cid, m, cp, notes); if (Pre) Pre.apresMatch(etat, cid, m, cp);
    }
  }
  const prixJuste = f => borne(16 + (f - 64) * 1.7, 15, 65);
  const remplissage = (etat, cid, adv) => { const g = G(etat, cid), p = prixJuste(force(etat, cid)); return borne(.86 - (g.billet - p) / p * .55 + (g.supporters - 60) * .004 + ((adv ? force(etat, adv) : 72) - 74) * .004 + (Der ? Der.foule(cid, adv) : 0), .2, 1); };
  const recettes = (etat, cid) => { const g = G(etat, cid), t = taille(force(etat, cid)); return { 'Droits télé': t * (Div ? Div.part(etat, cid, 'tele') : .4), 'Partenaires': g.sponsor ? g.sponsor.montant * FORMULES_SPONSOR[g.sponsor.k][1] : 0, 'Boutique et événements': t * .15 * (.7 + .1 * g.infra.boutique) * (.7 + g.supporters / 200) * (1 + .05 * trait(etat, cid, 'gestionnaire')) * (Mai ? Mai.boutique(etat, cid) : 1), ...(Mai?.recette(etat, cid) ? { 'Partenaire de manche': Mai.recette(etat, cid) } : {}) }; };
  const charges = (etat, cid) => { const g = G(etat, cid); return { 'Salaires des joueurs': -masse(etat, cid), 'Salaires du staff': -coutStaff(g), 'Entretien des installations': -coutEntretien(g), 'Fonctionnement': -taille(force(etat, cid)) * (Div ? Div.part(etat, cid, 'frais') : .3) }; };
  // Avance d'un coup, ou jour par jour : quotidien chaque jour, evenements le lendemain des matchs, marche entre deux dates.
  function avancer(etat, jours) { quotidien(etat, jours); evenements(etat); marche(etat); }
  function quotidien(etat, jours) {
    if (Sel) Sel.avancer(etat);
    for (const e of etat.entraineurs) {
      const cid = e.club, g = G(etat, cid); if (!g) continue;
      const part = jours / 266; for (const o of [recettes(etat, cid), charges(etat, cid)]) for (const k in o) compter(etat, cid, k, o[k] * part);
      const mois = c.dateCreneau(etat, Math.min(etat.creneau, CRENEAUX.length - 1)).getMonth(); if (g.mois !== undefined && g.mois !== mois) noter(etat, cid, 'Paie du mois : joueurs et staff', -(masse(etat, cid) + coutStaff(g)) / 12); g.mois = mois;
      progres(etat, cid, jours);
      const co = etat.compos[cid] || { formation: '4-3-3' }, f = co.formation, av = g.fam[f] ?? (f === '4-3-3' ? 62 : 38); g.fam[f] = Math.round(borne(av + (100 - av) * .0024 * jours * (.4 + .6 * compte(g, 'tactique')) * (1 + .1 * (g.staff.adjoint.niv - 3)) * (1 + .12 * trait(etat, cid, 'tacticien')), 0, 100) * 10) / 10; for (const k in g.fam) if (k !== f) g.fam[k] = Math.max(30, g.fam[k] - .06 * jours);
      if (compte(g, 'repos') > 2 || compte(g, 'cohesion') > 1) for (const j of effectif(etat, cid)) if (moral(etat, j.id) < 75) bouger(etat, j.id, .12 * jours);
      if (charge(g) > 6) for (const j of effectif(etat, cid)) bouger(etat, j.id, -.1 * jours);
      for (const y of g.jeunes) if (tirage(etat) < .5) y.r = Math.round(Math.min(y.pot, y.r + .012 * jours * (1 + .12 * (g.infra.jeunes - 3)) * (y.pot - y.r > 8 ? 1.5 : .8)) * 1000) / 1000;
      if (Der) Der.jour(etat, cid); if (Prm) Prm.jour(etat, cid); if (Sta) Sta.jour(etat, cid); if (Amd) Amd.jour(etat, cid);
    }
  }
  function evenements(etat) {
    const t = maintenant(etat);
    for (const e of etat.entraineurs) {
      const cid = e.club, g = G(etat, cid); if (!g) continue;
      for (const x of g.travaux.filter(x => x.t <= t)) { if (x.k === 'stade') g.capacite += x.n; else g.infra[x.k]++; dire(etat, cid, 'club', 'Travaux terminés', x.k === 'stade' ? `Le stade compte maintenant ${g.capacite.toLocaleString('fr-FR')} places.` : `${INFRAS[x.k][0]} passe au niveau ${g.infra[x.k]}.`, { page: 'infra' }); } g.travaux = g.travaux.filter(x => x.t > t);
      for (const x of g.missions.filter(x => x.t <= t)) { const j = c.joueur(etat, x.id); if (!j) continue; g.observes[x.id] = 1; const [a, b] = fourchette(etat, cid, j); dire(etat, cid, 'recrutement', 'Rapport sur ' + j.nom, `Niveau ${j.note}, potentiel estimé ${a === b ? a : a + ' à ' + b}. Prix demandé autour de ${montant(prixDemande(etat, j, cid))}.`, { fiche: j.id }); } g.missions = g.missions.filter(x => x.t > t);
      for (const j of effectif(etat, cid)) if (etat.blessures[j.id] >= etat.creneau && !(g.vus ??= {})[j.id]) { g.vus[j.id] = 1; dire(etat, cid, 'medical', j.nom + ' est blessé', `Retour prévu vers le ${c.dateCreneau(etat, Math.min(CRENEAUX.length - 1, etat.blessures[j.id] + 1)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.`, { fiche: j.id }); } if (g.vus) for (const id in g.vus) if (!(etat.blessures[id] >= etat.creneau)) delete g.vus[id];
      if (Dis) Dis.evenements(etat, cid); if (Cla) Cla.evenements(etat, cid); if (Med) Med.evenements(etat, cid); if (Ves) Ves.evenements(etat, cid); if (Emp) Emp.evenements(etat, cid); if (Age) Age.evenements(etat, cid); if (Prm) Prm.evenements(etat, cid);
      if (etat.creneau === 30) { promotion(etat, cid, 5); dire(etat, cid, 'jeunes', 'Nouvelle promotion au centre de formation', 'Cinq jeunes rejoignent l’équipe de jeunes.', { page: 'jeunes' }); }
      if (etat.creneau === 26) { const l = effectif(etat, cid).filter(j => contrat(etat, j).fin <= etat.saison); if (l.length) dire(etat, cid, 'transfert', `${l.length} contrat${l.length > 1 ? 's' : ''} en fin de saison`, l.slice(0, 6).map(j => j.nom).join(', ') + '. Sans prolongation, ils partiront libres.', { page: 'effectif' }); }
      if (g.solde < 0 && etat.creneau % 6 === 0) { g.confiance = borne(g.confiance - 3, 0, 100); dire(etat, cid, 'club', 'Le club est dans le rouge', 'La direction demande de vendre ou de réduire les salaires.', { page: 'finances', alerte: 1 }); }
      if (g.confiance < 25 && etat.creneau % 5 === 0 && !g.ult && !e.renvoi) dire(etat, cid, 'club', 'La direction s’impatiente', Emp && !Emp.possible(etat) ? 'Elle attend de meilleurs résultats.' : 'Sans meilleurs résultats, tu risques ton poste.', { page: 'direction', alerte: 1 });
      g.histoSolde.push(Math.round(g.solde / 100) / 10); if (g.histoSolde.length > 60) g.histoSolde.shift();
    }
  }
  function marche(etat) {
    for (const e of etat.entraineurs) if (G(etat, e.club)) { offresRecues(etat, e.club); if (Age) Age.marche(etat, e.club); }
    const faits = Med ? Med.avancer(etat) : 0; if (mercato(etat)) marcheMonde(etat, 3 - faits);
  }
  // Prime de qualification en coupe nationale, puis message avec le prochain adversaire.
  function primeCoupe(etat, id, tour, gagnants) {
    const nom = c.defCoupe(id).nom;
    for (const e of etat.entraineurs) { const cid = e.club, tours = etat.nationales[id].tours; if (!G(etat, cid) || !tours[tours.length - 1].some(m => m[0] === cid || m[1] === cid)) continue; const ok = gagnants.includes(cid), p = [150, 300, 500, 900, 1500, 3000][tour];
      if (ok) { compter(etat, cid, 'Coupe nationale', p); noter(etat, cid, nom + ' : tour passé', p); } dire(etat, cid, 'club', ok ? tour === 5 ? nom + ' : c’est gagné !' : nom + ' : qualifié' : nom + ' : éliminé', ok ? `Prime de ${montant(p)}.${tour < 5 ? ' Prochain tour : ' + racine.Moteur.TOURS_COUPE[tour + 1].toLowerCase() + '.' : ' Le trophée est à toi.'}` : 'Le parcours s’arrête là cette saison.', { page: 'comp', comp: id }); if (Ves) Ves.tour(etat, cid, id, ok, tour === 5); }
  }
  const confianceFin = (g, b) => borne(g.confiance + (b.rang <= b.objectif ? 12 + (b.objectif - b.rang) * 2 : (b.objectif - b.rang) * 4) + (b.mouv || 0) * 12, 0, 100); // monter ou descendre compte en plus du rang
  const PRIMES = { ucl: [18000, 6000, 11000, 13000, 16000, 22000], uel: [5000, 1500, 2500, 4000, 6500, 9000], uecl: [2500, 700, 1300, 2300, 3300, 5000] };
  function finSaison(etat) {
    for (const e of etat.entraineurs) {
      const cid = e.club, g = G(etat, cid); if (!g) continue; const b = e.bilan[e.bilan.length - 1], n = c.membres(etat, c.ligueDe(etat, cid)).length;
      compter(etat, cid, 'Prime de classement', taille(force(etat, cid)) * .12 * (1 - (b.rang - 1) / n) * 1.6 * (Div ? Div.part(etat, cid, 'place') : 1)); if (Div) Div.finSaison(etat, cid, b.mouv);
      for (const k in etat.coupes || {}) { const cp = etat.coupes[k]; if (!cp.clubs.includes(cid)) continue; compter(etat, cid, 'Primes européennes', PRIMES[k][0] + cp.tours.reduce((s, t, i) => s + (t.some(d => d.m[0].includes(cid)) ? PRIMES[k][i + 1] : 0), 0) + (cp.vainqueur === cid ? PRIMES[k][5] : 0)); }
      g.confiance = confianceFin(g, b);
      const actif = j => !etat.partis[j.id] && !!c.joueur(etat, j.id); // un joueur qui vient d'arrêter sa carrière ne signe plus rien
      const gardes = []; if (g.delegue?.contrats) for (const j of effectif(etat, cid).filter(j => actif(j) && contrat(etat, j).fin <= etat.saison).sort((a, b) => b.note - a.note)) {
        const dem = demandeProlongation(etat, cid, j.id); if (j.age >= 36 || j.note < force(etat, cid) - 13 && j.pot < force(etat, cid) - 5 || masse(etat, cid) - contrat(etat, j).salaire + dem > g.masseMax * 1.15 || moral(etat, j.id) < 30) continue;
        etat.contrats[j.id] = [dem, etat.saison + (j.age >= 33 ? 1 : 2 + entier(etat, 3))]; gardes.push(j.nom);
      }
      if (gardes.length) dire(etat, cid, 'transfert', 'Ton adjoint a prolongé ' + gardes.length + ' contrat' + (gardes.length > 1 ? 's' : ''), gardes.join(', ') + '. Tu peux reprendre la main dans Direction.');
      for (const j of effectif(etat, cid)) if (actif(j) && !etat.prets[j.id] && contrat(etat, j).fin <= etat.saison) { if (effectif(etat, cid).length <= 16) { etat.contrats[j.id] = [contrat(etat, j).salaire, etat.saison + 1]; continue; } const k = acheteur(etat, j); if (k) { deplacer(etat, j, k, 0); dire(etat, cid, 'transfert', j.nom + ' part libre', 'Son contrat n’a pas été prolongé. Il signe à ' + club(k).nom + '.'); } else etat.contrats[j.id] = [contrat(etat, j).salaire, etat.saison + 1]; }
    }
    for (const id of Object.keys(etat.prets)) { const cid = etat.prets[id], j = c.joueur(etat, id); delete etat.prets[id]; if (!j) continue; if (id.split('/')[0] === cid) delete etat.transferts[id]; else etat.transferts[id] = cid; etat.evolution[id] = (etat.evolution[id] || 0) + Math.min(1.5, Math.max(0, j.pot - j.note) * .3); c.vider(); if (G(etat, cid)) dire(etat, cid, 'transfert', j.nom + ' revient de prêt', 'Il a gagné du temps de jeu et progressé.'); }
  }
  function debutSaison(etat) {
    if (Sel) Sel.nouvelleSaison(etat);
    for (const k of Object.keys(etat.gestion)) if (!estHumain(etat, k)) delete etat.gestion[k];
    for (const id of Object.keys(etat.contrats)) if (!estHumain(etat, clubDe(etat, id)) && !etat.prets[id]) delete etat.contrats[id];
    preparer(etat);
    for (const e of etat.entraineurs) {
      const cid = e.club, g = G(etat, cid), la = new Set(effectif(etat, cid).map(j => j.id)); delete e.limoge; for (const k of ['vente', 'reserve', 'bloque', 'listePret']) for (const id in g[k] || {}) if (!la.has(id)) delete g[k][id]; if (Dis) Dis.nouvelleSaison(etat, cid); if (Cla) Cla.nouvelleSaison(etat, cid); if (Med) Med.saisonNeuve(etat, cid); if (Ves) Ves.nouvelleSaison(etat, cid); if (Pre) Pre.nouvelleSaison(etat, cid); if (Prm) Prm.nouvelleSaison(etat, cid); if (Mus) Mus.nouvelleSaison(etat, cid); if (Amd) Amd.nouvelleSaison(etat, cid); if (!g.histoSolde.length) continue;
      g.jeunes = g.jeunes.filter(y => ageJeune(etat, y) <= 19); g.jeunesBilan = { j: 0, g: 0, n: 0, p: 0, bp: 0, bc: 0, l: [] }; for (const y of g.jeunes) y.b = 0; if (g.jeunes.length < 13) promotion(etat, cid, 13 - g.jeunes.length);
      fixer(etat, cid); g.derniersComptes = g.comptes; g.comptes = {}; g.transferts = Math.max(0, Math.round(Math.min(Math.max(g.solde, 0) * .6, taille(force(etat, cid)) * .3 * (.5 + g.confiance / 100)) / 100) * 100); g.masseMax = Math.round(Math.max(masse(etat, cid) * 1.08, taille(force(etat, cid)) * .5) / 100) * 100; g.confiance = borne(g.confiance * .6 + 26, 0, 100); g.budgetDemande = 0; candidats(etat, cid); offresSponsor(etat, cid); g.offres = [];
      dire(etat, cid, 'club', 'Nouvelle saison' + (c.etages.length ? ' en ' + c.nomComp(c.ligueDe(etat, cid)) : ''), `Budget des transferts : ${montant(g.transferts)}. Objectif : ${but(etat, cid)}. Choisis ton partenaire principal dans Finances.`, { page: 'finances' });
      if (Sta) Sta.nouvelleSaison(etat, cid);
    }
  }
  function engager(etat, cid, poste, i) { const g = G(etat, cid), n = g.candidats[poste][i]; if (!n) return ''; const indem = Math.round(g.staff[poste].sal * .5); if (g.solde < indem + n.sal * .1) return 'Les caisses du club ne le permettent pas.'; compter(etat, cid, 'Changements de staff', -indem); noter(etat, cid, 'Indemnité de ' + g.staff[poste].nom, -indem); const ancien = g.staff[poste]; g.staff[poste] = n; g.candidats[poste].splice(i, 1); dire(etat, cid, 'club', n.nom + ' rejoint le staff', `${POSTES_STAFF[poste][0]}, à la place de ${ancien.nom}. Indemnité de départ : ${montant(indem)}.`); return ''; }
  const coutTravaux = (g, k, n = 0) => k === 'stade' ? Math.round(n * 5.2) : Math.round((COUTS[g.infra[k]] || 0) * INFRAS[k][2]);
  function construire(etat, cid, k, n) { const g = G(etat, cid); if (g.travaux.some(x => x.k === k)) return 'Ces travaux sont déjà en cours.'; if (g.travaux.length >= 2) return 'Deux chantiers à la fois au maximum.'; if (k === 'stade' ? g.capacite + n > 105000 : g.infra[k] >= 5) return 'Niveau maximal atteint.'; const prix = coutTravaux(g, k, n); if (prix > g.solde) return `Il faut ${montant(prix)} dans les caisses du club.`; compter(etat, cid, 'Travaux', -prix); noter(etat, cid, k === 'stade' ? 'Agrandissement du stade' : INFRAS[k][0], -prix); g.travaux.push({ k, n, t: maintenant(etat) + (k === 'stade' ? 14 + Math.round(n / 1000) * 2 : DUREES[g.infra[k]]) }); return ''; }
  function demanderBudget(etat, cid) { const g = G(etat, cid); if (g.budgetDemande === etat.saison) return 'La direction a déjà répondu cette saison.'; g.budgetDemande = etat.saison; const plus = Math.round(Math.max(0, Math.min(g.solde * .3, taille(force(etat, cid)) * .1)) / 100) * 100; if (tirage(etat) * 100 < g.confiance - 10 && plus > 0) { g.transferts += plus; return `Accordé : ${montant(plus)} de plus pour les transferts.`; } g.confiance = borne(g.confiance - 4, 0, 100); return 'Refusé. La direction attend d’abord des résultats.'; }
  function repartir(etat, cid, d) { const g = G(etat, cid); if (d > 0) { if (g.transferts < d) return 'Budget des transferts insuffisant.'; g.transferts -= d; g.masseMax += Math.round(d * .5); } else { if (g.masseMax + d * .5 < masse(etat, cid)) return 'La masse salariale est déjà utilisée.'; g.masseMax += Math.round(d * .5); g.transferts -= d; } return ''; }

  const Der = racine.Derbys ? racine.Derbys(c, { G, bouger, dire, prochain: c.prochainMatch, med: () => Med, ves: () => Ves }) : null, rivalite = (a, b) => Der?.entre(a, b) || null;
  const Med = racine.Medias ? racine.Medias(c, { G, rangInterne, rivalite, derbys: () => Der, maintenant, bouger, statut, dire, montant, valeur, prixDemande, prixJuste, remplissage, mercato, acheteur, deplacer, contrat, envie: (...a) => Dis?.envie(...a), prochain: c.prochainMatch, nomChamp: id => c.champ(id).nom }) : null;
  const Dis = racine.Discussions ? racine.Discussions(c, { G, maintenant, bouger, statut, contrat, salaireBase, demandeProlongation, dire, compter, noter, montant, charge, mettreEnVente, clans: () => Cla }) : null;
  const Cla = racine.Clans && Dis ? racine.Clans(c, { G, maintenant, bouger, statut, dire, compter, noter, montant, dis: () => Dis, med: () => Med, ves: () => Ves }) : null;
  const Ves = racine.Vestiaire ? racine.Vestiaire(c, { G, rivalite, maintenant, bouger, statut, compter, noter, montant, dire, dis: () => Dis, med: () => Med, prochain: c.prochainMatch, budgetType: (etat, cid) => taille(force(etat, cid)), nomComp: c.nomComp }) : null;
  const Age = racine.Agents && racine.AGENTS ? racine.Agents(c, { G, maintenant, bouger, contrat, masse, montant, compter, noter, dire, valeur, salaireBase, demandeProlongation, salaireDemande, prixDemande, mercato, rangInterne, trait, empecheAchat, acheter, vendre, peutPerdre: (etat, cid, j) => !peutPerdre(etat, cid, j), nomme: k => Med ? Med.nomme(k) : club(k).nom, de: nom => Cla ? Cla.de(nom) : 'de ' + nom, med: () => Med }) : null;
  const Pre = racine.Presse && Med && Dis ? racine.Presse(c, { G, rivalite, bouger, statut, divisions: () => Div, clans: () => Cla, dis: () => Dis, med: () => Med, nomComp: c.nomComp }) : null;
  const Div = racine.Divisions && c.etages.length ? racine.Divisions(c, { G, bouger, dire, compter, noter, budgetType: (etat, cid) => taille(force(etat, cid)), med: () => Med, ves: () => Ves }) : null;
  const Prm = racine.Primes && Pre ? racine.Primes(c, { G, bouger, dire, compter, noter, montant, masse, prochain: c.prochainMatch, med: () => Med, ves: () => Ves, pre: () => Pre, div: () => Div }) : null;
  const Mus = racine.Musee ? racine.Musee(c, { G, bouger, dire, montant, med: () => Med, der: () => Der }) : null;
  const Sel = racine.Selections && racine.SELECTIONS ? racine.Selections(c, { G, bouger, dire }) : null;
  const Sta = racine.Stages ? racine.Stages(c, { G, bouger, dire, compter, noter, montant, risque: risqueBlessure, budgetType: (etat, cid) => taille(force(etat, cid)), med: () => Med, der: () => Der }) : null;
  const Amd = racine.Amendes && Dis ? racine.Amendes(c, { G, bouger, dire, contrat, masse, dis: () => Dis, med: () => Med }) : null;
  const Mai = racine.Maillots ? racine.Maillots(c, { G, dire, noter, budgetType: (etat, cid) => taille(force(etat, cid)), med: () => Med }) : null;
  const Emp = racine.Emploi && Med ? racine.Emploi(c, { G, rivalite, bouger, dire, montant, budgetType: (etat, cid) => taille(force(etat, cid)), med: () => Med, ves: () => Ves, preparer, confianceFin }) : null;
  return { basculer, liberer, indemnite, numeroter, quotidien, evenements, marche, primeCoupe, dire, compter, noter, budgetType: (etat, cid) => taille(force(etat, cid)), but, negocier, fraisPret, empruntable, emprunter, prixOption, leverOption, mettreEnVente, etatClub: G, preparer, avancer, apresMatch, bonusEquipe, risqueBlessure, dureeBlessure, recuperation, finSaison, debutSaison, identite, maintenant, montant, valeur, contrat, masse, coutStaff, recettes, charges, remplissage, familiarite, complexite, charge, compte, prixDemande, salaireDemande, mercato, offrir, accordClub, accepterOffre, preter, prolonger, demandeProlongation, fourchette, observer, statut, discussions: Dis, medias: Med, vestiaire: Ves, presse: Pre, emploi: Emp, divisions: Div, derbys: Der, clans: Cla, agents: Age, primes: Prm, musee: Mus, selections: Sel, stages: Sta, amendes: Amd, maillots: Mai, reunion, question, repondre, promouvoir, ageJeune, engager, construire, coutTravaux, demanderBudget, repartir, salaireBase, bouger };
};
Object.assign(racine.Gestion, { POSTES_STAFF, INFRAS, SEANCES, PROGRAMMES, AXES, FORMULES_SPONSOR, DUREES });
})(globalThis);
