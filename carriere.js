/* Carrière : niveau et qualités de l'entraîneur, identité du club, objectifs de saison, trophées, tirages au sort, plan d'effectif.
   Aucun affichage ici. suivre(etat) est appelé après chaque date : il peut être rappelé sans risque. */
(function (racine) {
'use strict';
const TRAITS = {
  tacticien: ['Tacticien', 'Le plan de jeu est assimilé plus vite.'],
  formateur: ['Formateur', 'Les joueurs progressent plus vite.'],
  meneur: ['Meneur d’hommes', 'Le moral remonte après chaque match.'],
  preparateur: ['Préparateur', 'Meilleure récupération entre les matchs.'],
  negociateur: ['Négociateur', 'Les joueurs demandent un salaire plus bas.'],
  gestionnaire: ['Gestionnaire', 'Davantage de revenus commerciaux.'],
};
const RANGS = [[0, 'Débutant'], [4, 'Confirmé'], [8, 'Reconnu'], [14, 'Réputé'], [22, 'Grand nom'], [32, 'Légende']];
const IDENTITES = {
  titres: ['Club de titres', 'Ici, on joue pour gagner et pour marquer.', ['buts', 'domicile', 'supporters']],
  europe: ['Ambition européenne', 'Le club veut compter en Europe et rester solide.', ['europe', 'defense', 'domicile']],
  jeunesse: ['Club formateur', 'La direction veut voir jouer et progresser les jeunes.', ['jeunes', 'promotion', 'buts']],
  gestion: ['Club bien géré', 'Les comptes passent avant les folies.', ['caisse', 'jeunes', 'defense']],
  combat: ['Club de combat', 'Le public attend de l’engagement, surtout à domicile.', ['domicile', 'defense', 'supporters']],
};
const TROPHEES = { joueur: 'Ballon d’or', gardien: 'Meilleur gardien', buteur: 'Meilleur buteur', jeune: 'Meilleur jeune', but: 'Plus beau but', entraineur: 'Entraîneur de la saison', club: 'Club de la saison' };
const RECOIT = { joueur: 'le Ballon d’or', gardien: 'le trophée du meilleur gardien', buteur: 'le trophée du meilleur buteur', jeune: 'le trophée du meilleur jeune', but: 'le trophée du plus beau but' };
const de = nom => (/^[AEIOUÀÂÉÈÊËÎÏÔÖÙÛÜŒ]/i.test(nom) ? 'd’' : 'de ') + nom;
const GESTES = {
  lointain: b => `Frappe de ${b.d} mètres en pleine lucarne`, coupfranc: b => `Coup franc direct de ${b.d} mètres`, lob: b => `Lob de ${b.d} mètres par-dessus le gardien`, solo: () => 'Quatre adversaires dribblés avant de marquer',
  volee: b => `Reprise de volée sur un centre ${de(b.p)}`, retourne: b => `Retourné acrobatique sur un centre ${de(b.p)}`, tete: b => `Tête plongeante sur un centre ${de(b.p)}`, talon: b => `Talonnade sur un centre ${de(b.p)}`, collectif: b => `Action en une touche de balle, conclue sur une passe ${de(b.p)}`,
};
const geste = b => b.p || !['volee', 'retourne', 'tete', 'talon', 'collectif'].includes(b.t) ? GESTES[b.t](b) : { volee: 'Reprise de volée', retourne: 'Retourné acrobatique', tete: 'Tête plongeante', talon: 'Talonnade', collectif: 'Action en une touche de balle' }[b.t];

racine.Carriere = function (M) {
  const G = M.gestion, C = racine.Moteur.CRENEAUX, borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const matchs = (etat, cid) => etat.champs[M.ligueDe(etat, cid)].journees.flat().filter(m => m[2] !== null && (m[0] === cid || m[1] === cid));

  /* ----- Entraîneur ----- */
  function niveau(etat, e) {
    const c = M.classement(etat, M.ligueDe(etat, e.club)).find(x => x.club === e.club), titres = etat.palmares.reduce((t, p) => t + [...Object.values(p.champions), ...Object.values(p.coupes), ...Object.values(p.nationales || {})].filter(k => e.bilan.some(b => b.saison === p.saison && b.club === k)).length, 0);
    const points = (etat.termine ? 0 : c.pts * 2) + (e.xp || 0) + e.bilan.reduce((t, b) => t + 60 + (M.tenu(b) ? 60 : 0) + Math.max(0, 40 - 2 * b.rang), 0) + titres * 80, niv = 1 + Math.floor(points / 40);
    const B = e.base?.s === etat.saison ? e.base : null;
    return { c: B ? { ...c, g: c.g + B.g, n: c.n + B.n, p: c.p + B.p } : c, titres, niv, reste: points % 40, nom: RANGS.filter(r => niv > r[0]).pop()[1] };
  }
  // Deux points au départ, puis un point par niveau. On garde toujours le plus haut niveau atteint.
  function points(etat, e) { e.nivMax = Math.max(e.nivMax || 1, niveau(etat, e).niv); return Math.max(0, 1 + e.nivMax - Object.values(e.traits || {}).reduce((a, b) => a + b, 0)); }
  function ameliorer(etat, e, k) { if (!TRAITS[k] || points(etat, e) < 1 || (e.traits?.[k] || 0) >= 5) return false; (e.traits ??= {})[k] = (e.traits[k] || 0) + 1; return true; }

  /* ----- Identité et objectifs ----- */
  // L'identité est déduite de l'effectif et des installations du jeu, pas de l'histoire réelle du club.
  function identite(etat, cid) {
    const l = M.membres(etat, M.ligueDe(etat, cid)), rang = l.slice().sort((a, b) => M.force(etat, b) - M.force(etat, a)).indexOf(cid) + 1, age = k => { const e = M.effectif(etat, k); return e.reduce((t, j) => t + j.age, 0) / e.length; };
    if (rang <= 2) return 'titres'; if (l.sort((a, b) => age(a) - age(b)).indexOf(cid) < 5) return 'jeunesse'; if (rang <= 7) return 'europe';
    return G.etatClub(etat, cid).infra.boutique >= 3 ? 'gestion' : 'combat';
  }
  const parJeu = { buts: (etat, cid) => matchs(etat, cid).reduce((t, m) => t + (m[0] === cid ? m[2] : m[3]), 0), defense: (etat, cid) => matchs(etat, cid).reduce((t, m) => t + (m[0] === cid ? m[3] : m[2]), 0), domicile: (etat, cid) => matchs(etat, cid).filter(m => m[0] === cid && m[2] > m[3]).length };
  function creerObjectifs(etat, cid) {
    const g = G.etatClub(etat, cid), id = identite(etat, cid), l = M.membres(etat, M.ligueDe(etat, cid)), n = l.length, matchsN = etat.champs[M.ligueDe(etat, cid)].journees.length, rang = l.sort((a, b) => M.force(etat, b) - M.force(etat, a)).indexOf(cid) / (n - 1), q = 1 - rang;
    const but = { buts: Math.round(matchsN * (1.05 + .8 * q)), defense: Math.round(matchsN * (1.6 - .6 * q)), domicile: Math.round(matchsN / 2 * (.33 + .34 * q)), supporters: 65, jeunes: 55, promotion: 1, europe: 1, caisse: Math.max(0, Math.round(g.solde * .8 / 1000) * 1000) };
    const dansCoupe = etat.coupes && Object.values(etat.coupes).some(c => c.clubs.includes(cid));
    g.objectifs = { s: etat.saison, id, l: IDENTITES[id][2].map(k => k === 'europe' && !dansCoupe ? 'buts' : k).map(k => ({ k, but: but[k], fait: 0 })) };
  }
  function mesure(etat, cid, o) {
    const g = G.etatClub(etat, cid);
    if (parJeu[o.k]) return parJeu[o.k](etat, cid);
    if (o.k === 'supporters') return Math.round(g.supporters);
    if (o.k === 'jeunes') return M.effectif(etat, cid).filter(j => j.age <= 21).reduce((t, j) => t + (etat.notes[j.id]?.[1] || 0), 0);
    if (o.k === 'promotion') return g.promus?.s === etat.saison ? g.promus.n : 0;
    if (o.k === 'europe') return Object.values(etat.coupes || {}).some(c => c.tours[0]?.some(d => d.m[0].includes(cid)) || c.tours[1]?.some(d => d.m[0].includes(cid))) ? 1 : 0;
    return g.solde;
  }
  const texte = o => ({ buts: `Marquer ${o.but} buts en championnat`, defense: `Encaisser ${o.but} buts au plus en championnat`, domicile: `Gagner ${o.but} matchs de championnat à domicile`, supporters: `Finir avec ${o.but} % de soutien des supporters`, jeunes: `Donner ${o.but} matchs à des joueurs de 21 ans ou moins`, promotion: 'Faire passer un jeune du centre en équipe première', europe: 'Passer la phase de ligue en Europe', caisse: `Finir avec au moins ${G.montant(o.but)} en caisse` })[o.k];
  const alaFin = k => ['defense', 'supporters', 'caisse'].includes(k);
  function objectifs(etat, cid) { const g = G.etatClub(etat, cid); if (g.objectifs?.s !== etat.saison) creerObjectifs(etat, cid); return g.objectifs.l.map(o => { const v = mesure(etat, cid, o); return { ...o, v, texte: texte(o), fin: alaFin(o.k), enBonneVoie: o.k === 'defense' ? v <= o.but * Math.max(.05, matchs(etat, cid).length / etat.champs[M.ligueDe(etat, cid)].journees.length) : v >= o.but }; }); }
  function verifier(etat, e) {
    const cid = e.club, g = G.etatClub(etat, cid); objectifs(etat, cid);
    for (const o of g.objectifs.l) {
      if (o.fait || alaFin(o.k) && !etat.termine) continue; const v = mesure(etat, cid, o), ok = o.k === 'defense' ? v <= o.but : v >= o.but;
      if (ok) { o.fait = 1; const prime = Math.round(G.budgetType(etat, cid) * .015 / 50) * 50; G.compter(etat, cid, 'Objectifs atteints', prime); G.noter(etat, cid, 'Objectif atteint', prime); g.transferts += prime; g.confiance = borne(g.confiance + 4, 0, 100); e.xp = (e.xp || 0) + 25; G.dire(etat, cid, 'club', 'Objectif atteint', `${texte(o)}. La direction ajoute ${G.montant(prime)} au budget des transferts.`, { page: 'direction' }); }
      else if (etat.termine) { o.fait = -1; g.confiance = borne(g.confiance - 2, 0, 100); }
    }
  }

  /* ----- Trophées ----- */
  const POIDS = { G: 0, D: 1.3, M: 1, A: .85 };
  function nommes(etat) {
    const rang = {}, tot = {}; for (const c of M.champs) if (!c.monte) M.classement(etat, c.id).forEach((x, i) => { rang[x.club] = i + 1; tot[x.club] = x; });
    const gloire = {}; for (const k in tot) gloire[k] = Math.max(0, 6 - rang[k]) * .7; if (etat.termine) { for (const k in tot) if (rang[k] === 1) gloire[k] += 3; } for (const [k, p] of [['ucl', 6], ['uel', 3], ['uecl', 1.5]]) { const v = etat.coupes?.[k]?.vainqueur; if (v && v in gloire) gloire[v] += p; }
    for (const c of Object.values(etat.nationales || {})) if (c.vainqueur in gloire) gloire[c.vainqueur] += 1.5;
    const l = []; for (const cid in tot) for (const j of M.effectif(etat, cid)) { const s = etat.stats[j.id] || [0, 0], n = etat.notes[j.id], p = Math.max(.2, tot[cid].j / 34); l.push({ id: j.id, nom: j.nom, club: cid, age: j.age, poste: j.poste, buts: s[0], passes: s[1], t: (j.note - 74) * 1.15 + (s[0] * POIDS[j.poste] + s[1] * .55) / p * .45 + gloire[cid] + (n && n[1] > 4 ? (n[0] / n[1] - 6.6) * 5 : 0), g: (j.note - 74) * 1.1 + gloire[cid] - (tot[cid].j ? tot[cid].bc / tot[cid].j - 1.2 : 0) * 6 }); }
    const tri = (f, k, n = 5) => l.filter(f).sort((a, b) => b[k] - a[k]).slice(0, n).map(x => ({ id: x.id, nom: x.nom, club: x.club, ...(k === 'g' ? { bc: tot[x.club].bc, zero: matchs(etat, x.club).filter(m => (m[0] === x.club ? m[3] : m[2]) === 0).length } : { buts: x.buts, passes: x.passes }), info: k === 'g' ? `${tot[x.club].bc} buts encaissés en championnat` : `${x.buts} but${x.buts > 1 ? 's' : ''}, ${x.passes} passe${x.passes > 1 ? 's' : ''}` }));
    const ecart = Object.keys(tot).map(k => ({ club: k, v: M.objectif(etat, k) - rang[k] + (rang[k] === 1 ? 3 : 0) + gloire[k] * .5 + (tot[k].j ? tot[k].pts / tot[k].j * 2 : 0) })).sort((a, b) => b.v - a.v).slice(0, 5), chef = k => etat.entraineurs.find(e => e.club === k);
    const grand = Object.keys(tot).map(k => ({ club: k, v: gloire[k] + (tot[k].j ? tot[k].pts / tot[k].j * 3 : 0) })).sort((a, b) => b.v - a.v).slice(0, 5), ligne = x => `${rang[x.club]}${rang[x.club] === 1 ? 'er' : 'e'} de ${M.champ(M.ligueDe(etat, x.club)).nom}, ${tot[x.club].pts} points`;
    // Plus beau but : les deux meilleurs, puis le meilleur du club dirigé s'il n'y est pas déjà.
    const beaux = etat.beaux?.s === etat.saison ? etat.beaux.l : [], h = beaux.find(b => M.estHumain(etat, b.club)), but = (h && beaux.indexOf(h) > 2 ? [beaux[0], beaux[1], h] : beaux.slice(0, 5)).map(b => ({ ...b, info: geste(b) }));
    return { joueur: tri(x => x.poste !== 'G', 't'), gardien: tri(x => x.poste === 'G', 'g'), buteur: tri(x => x.buts, 'buts'), jeune: tri(x => x.age <= 21 && x.poste !== 'G', 't'), but, entraineur: ecart.map(x => ({ nom: chef(x.club)?.nom || 'Entraîneur (' + M.club(x.club).nom + ')', club: x.club, info: ligne(x) })), club: grand.map(x => ({ nom: M.club(x.club).nom, club: x.club, info: ligne(x) })) };
  }
  function remettre(etat) {
    const p = etat.palmares[etat.palmares.length - 1]; if (!p || p.trophees || p.saison !== etat.saison) return;
    const n = nommes(etat); p.trophees = Object.fromEntries(Object.entries(n).map(([k, l]) => [k, l.slice(0, 3)]));
    for (const e of etat.entraineurs) { const g = G.etatClub(etat, e.club), miens = Object.entries(n).filter(([, l]) => l[0]?.club === e.club); for (const [k, [x]] of miens) { if (x.id) { G.bouger(etat, x.id, 12); G.medias.publier(etat, e.club, 'trophee', { j: x.nom, t: RECOIT[k] }, { id: x.id }); } if (k === 'entraineur') e.xp = (e.xp || 0) + 40; g.supporters = borne(g.supporters + 2, 0, 100); G.dire(etat, e.club, 'club', 'Trophée : ' + TROPHEES[k], `${x.nom} remporte le trophée. ${x.info}.`, { page: 'trophees' }); } }
  }

  /* ----- Titres du club : fêtés une seule fois, le jour où ils sont sûrs ----- */
  function titres(etat, cid) {
    const l = [], ch = M.ligueDe(etat, cid); for (const [id, c] of [...Object.entries(etat.nationales || {}), ...Object.entries(etat.coupes || {})]) if (c.vainqueur === cid) l.push({ comp: id, type: 'coupe' });
    const t = M.classement(etat, ch), reste = k => etat.champs[ch].journees.flat().filter(m => m[2] === null && (m[0] === k || m[1] === k)).length; if (t[0].club === cid && t[0].j && (!t.some(x => reste(x.club)) || t.slice(1).every(x => t[0].pts > x.pts + 3 * reste(x.club)))) l.push({ comp: ch, type: 'championnat' });
    // Une montée se fête aussi quand le club n'est pas champion : deuxième place, ou finale des barrages gagnée.
    for (const [id, b] of Object.entries(etat.barrages || {})) { const bas = id.slice(racine.Moteur.BARRAGE.length); if (bas === ch && t[1].club === cid) l.push({ comp: ch, type: 'montee' }); if (b.gagnant === cid && b.haut !== cid) l.push({ comp: id, type: 'montee' }); }
    return l.map(x => ({ ...x, club: cid, s: etat.saison, cle: [etat.saison, x.comp, cid].join('-') }));
  }
  const tousTitres = etat => etat.entraineurs.flatMap(e => titres(etat, e.club));
  const nomComp = M.nomComp;
  // etat.fetes : 2, à fêter ; 1, déjà fêté. Une ancienne partie ne fête pas ce qu'elle avait gagné avant l'arrivée des cérémonies.
  function noterTitres(etat) { const vieux = !etat.fetes; etat.fetes ??= {}; for (const t of tousTitres(etat)) if (!etat.fetes[t.cle]) { etat.fetes[t.cle] = vieux ? 1 : 2; if (!vieux && t.type !== 'montee') G.medias.publier(etat, t.club, 'titre', { t: 'la ' + nomComp(t.comp) }); } }
  const aFeter = etat => tousTitres(etat).filter(t => etat.fetes?.[t.cle] === 2);

  /* ----- Tirages ----- */
  function affiches(etat, id, tour) { // tour 0 : adversaires de la phase de ligue ; sinon les duels du tour
    const c = etat.coupes[id]; if (tour) return (c.tours[tour - 1] || []).map(d => [d.m[0][0], d.m[0][1]]);
    return etat.entraineurs.filter(e => c.clubs.includes(e.club)).flatMap(e => c.ligue.map((j, i) => { const m = j.find(m => m[0] === e.club || m[1] === e.club); return m && [m[0], m[1], i + 1]; }).filter(Boolean));
  }
  function reaction(etat, cid, l) { const e = l.reduce((t, [a, b]) => t + M.force(etat, cid) - M.force(etat, a === cid ? b : a), 0) / (l.length || 1); return e > 4 ? 'Les supporters fêtent ce tirage et se voient déjà au tour suivant.' : e > 0 ? 'Les supporters sont confiants, sans crier victoire.' : e > -4 ? 'Les supporters s’attendent à un combat serré.' : 'Les supporters font la grimace, mais rêvent d’un exploit.'; }
  function annoncer(etat) {
    if (!etat.coupes) return; const vus = etat.tirages?.s === etat.saison ? etat.tirages : etat.tirages = { s: etat.saison, v: {} };
    for (const id of Object.keys(etat.coupes)) { const n = etat.coupes[id].tours.length; if (vus.v[id] === undefined) vus.v[id] = etat.creneau ? n : -1; while (vus.v[id] < n) { const t = ++vus.v[id]; for (const e of etat.entraineurs) { const l = affiches(etat, id, t).filter(d => d[0] === e.club || d[1] === e.club); if (!l.length) continue; const adv = l.map(d => M.club(d[0] === e.club ? d[1] : d[0]).nom); G.dire(etat, e.club, 'club', `${t > 2 ? 'Prochain tour' : 'Tirage au sort'} : ${racine.Moteur.NOMS_COUPES[id]}`, (t ? racine.Moteur.TOURS[t] + ' contre ' + adv[0] : 'Tes adversaires : ' + adv.join(', ')) + '.', { tirage: [id, t] }); } } }
  }
  function suivre(etat) {
    if (!etat) return; annoncer(etat); noterTitres(etat); for (const e of etat.entraineurs) { verifier(etat, e); points(etat, e); }
    if (etat.termine) remettre(etat);
    else if (etat.creneau >= Math.floor(C.length * .75) && etat.nommes !== etat.saison) { etat.nommes = etat.saison; const n = nommes(etat); for (const e of etat.entraineurs) { const l = Object.entries(n).flatMap(([k, v]) => v.filter(x => x.club === e.club).map(x => `${x.nom} (${TROPHEES[k].toLowerCase()})`)); G.dire(etat, e.club, 'club', 'Les favoris pour les trophées', l.length ? 'Ton club est nommé : ' + l.join(', ') + '.' : `${n.joueur[0].nom} mène la course au Ballon d’or.`, { page: 'trophees' }); } }
  }

  /* ----- Plan d'effectif : indépendant de la tactique ----- */
  const POSTES = f => racine.Moteur.postes(f);
  function remplirPlan(etat, cid, f) {
    const ps = POSTES(f), l = M.effectif(etat, cid).slice().sort((a, b) => b.note - a.note), pris = new Set(), p = ps.map(() => [null, null, null]);
    const xi = M.meilleurOnze(etat, cid, f); xi.forEach((id, i) => { if (id && l.some(j => j.id === id)) { p[i][0] = id; pris.add(id); } });
    for (const n of [1, 2]) for (const i of ps.map((_, i) => i).sort((a, b) => 'GDMA'.indexOf(ps[a]) - 'GDMA'.indexOf(ps[b]))) { const libres = l.filter(j => !pris.has(j.id) && j.poste === ps[i]), j = n === 1 ? libres[0] : libres.sort((a, b) => b.pot - a.pot)[0]; if (j) { p[i][n] = j.id; pris.add(j.id); } }
    G.etatClub(etat, cid).plan = { f, p }; return p;
  }
  function plan(etat, cid) { const g = G.etatClub(etat, cid); if (!g.plan) remplirPlan(etat, cid, M.composition(etat, cid).formation); const ici = new Set(M.effectif(etat, cid).map(j => j.id)); for (const c of g.plan.p) c.forEach((id, i) => { if (id && !ici.has(id)) c[i] = null; }); return g.plan; }
  function pistes(etat, cid, poste, mini) {
    const g = G.etatClub(etat, cid), f = M.force(etat, cid), l = [];
    for (const k in M.clubs) if (k !== cid && !M.estHumain(etat, k)) for (const j of M.effectif(etat, k)) if (j.poste === poste && !etat.prets[j.id] && j.note >= mini - 1 && j.note <= f + 5 && j.age <= 30) { const prix = G.prixDemande(etat, j, cid); if (prix <= Math.min(g.transferts, g.solde) && G.masse(etat, cid) + G.salaireDemande(etat, cid, j) <= g.masseMax) l.push({ j, prix, v: j.note + Math.min(6, j.pot - j.note) * .35 - j.age * .08 }); }
    return l.sort((a, b) => b.v - a.v).slice(0, 5);
  }

  /* ----- Vacances : l'adjoint dirige le club jusqu'à la date choisie ----- */
  const CONGES = [
    ['refuserTout', 'Refuser toutes les offres pour mes joueurs', 0], ['refuserHors', 'Refuser les offres pour les joueurs qui ne sont pas à vendre', 1],
    ['equipe', 'Garder mon équipe', 0, 'Sinon, mon adjoint aligne les meilleurs joueurs disponibles.'], ['tactique', 'Garder ma tactique', 1, 'Sinon, mon adjoint l’adapte à chaque adversaire.'],
    ['repondre', 'Laisser mon adjoint répondre aux joueurs', 1], ['alerte', 'Me faire revenir plus tôt en cas de problème', 1],
  ];
  const conges = (etat, cid) => G.etatClub(etat, cid).conges ??= Object.fromEntries(CONGES.map(x => [x[0], x[2]]));
  function vacances(etat, cid, fin, clore = () => { M.finirJour(etat); suivre(etat); }) {
    const g = G.etatClub(etat, cid), o = conges(etat, cid), D = G.discussions, mienne = etat.compos[cid], B = { du: etat.jour, matchs: [], refus: 0, reponses: 0, raison: '' }, n0 = g.nmsg || 0;
    const regler = adv => {
      const co = M.composition(etat, cid), pa = !o.tactique && M.rapport ? M.rapport.planConseille(etat, cid, adv) : null, cons = o.tactique ? { ...co.consignes } : { ...pa?.consignes };
      etat.compos[cid] = { formation: co.formation, tactique: o.tactique ? co.tactique : pa?.tactique || 'equilibre', consignes: cons, roles: o.equipe && o.tactique ? co.roles.slice() : [], onze: o.equipe ? co.onze : null, auto: !o.equipe };
    };
    while (etat.jour < fin && !etat.termine) {
      if (etat.entraineurs.some(e => e.renvoi)) { B.raison = 'La direction a pris une décision.'; break; }
      const l = M.aJouer(etat), x = l.find(x => x.ligne.includes(cid)), n = g.nmsg || 0;
      if (x) { regler(x.ligne[0] === cid ? x.ligne[1] : x.ligne[0]); const m = M.jouerVite(etat, M.commencer(etat, x)); M.terminer(etat, x, m); B.matchs.push({ ligne: x.ligne.slice(), titre: x.titre }); if (mienne) etat.compos[cid] = mienne; else delete etat.compos[cid]; continue; }
      if (l.length) { B.raison = 'Un autre entraîneur doit jouer son match.'; break; }
      if (M.matchsDuJour(etat).length) clore(); else M.passerJour(etat);
      const q = g.offres.length; if (o.refuserTout || o.refuserHors) g.offres = g.offres.filter(f => !o.refuserTout && (g.vente[f.id] || g.listePret?.[f.id])); B.refus += q - g.offres.length;
      if (o.repondre && D) for (const m of g.messages) if (m.lettre && !m.rep && M.joueur(etat, m.fiche)?.club === cid) { const R = D.reponsesDe(m.lettre), c = R.find(r => r[2] === 0) || R[0]; if (!D.repondre(etat, cid, m.n, c[0]).erreur) { m.lu = 1; B.reponses++; } }
      const alerte = o.alerte && g.messages.find(m => m.n > n && m.alerte); if (alerte) { B.raison = alerte.titre + '.'; break; }
    }
    B.au = etat.jour; B.messages = g.messages.filter(m => m.n > n0 && !m.lu).length; return B;
  }
  return { titres, aFeter, geste, nomComp, CONGES, conges, vacances, TRAITS, IDENTITES, TROPHEES, niveau, points, ameliorer, objectifs, identite, nommes, affiches, reaction, suivre, plan, remplirPlan, pistes };
};
})(globalThis);
