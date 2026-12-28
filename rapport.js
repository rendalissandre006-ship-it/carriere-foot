/* Analyses : qualités et faiblesses d'une équipe, profondeur, statistiques, santé de l'effectif, préparation d'un match.
   Tout est calculé à partir de la partie, et rien n'y est changé. Aucun affichage ici. */
(function (racine) {
'use strict';
// clé : [nom, qualités du joueur utilisées, lignes concernées, phrase si c'est un point fort, phrase si c'est un point faible]
const THEMES = {
  vitesse: ['Vitesse', ['vitesse'], 'DMA', 'Une équipe rapide', 'Une équipe lente'],
  puissance: ['Puissance', ['force', 'detente'], 'DMA', 'Solide dans les duels', 'Bousculée dans les duels'],
  endurance: ['Endurance', ['endurance', 'travail'], 'DMA', 'Tient le rythme jusqu’au bout', 'Souffre en fin de match'],
  aerien: ['Jeu aérien', ['tete', 'detente'], 'DA', 'Forte dans les airs', 'Fragile dans les airs'],
  technique: ['Technique', ['technique', 'dribble'], 'MA', 'À l’aise avec le ballon', 'Perd des ballons'],
  creation: ['Créativité', ['vision', 'passe'], 'MA', 'Crée beaucoup d’occasions', 'Manque d’idées dans le jeu'],
  centres: ['Centres', ['centre'], 'DA', 'De bons centreurs', 'Des centres peu précis'],
  finition: ['Finition', ['finition', 'sangfroid'], 'A', 'Des attaquants adroits', 'Manque d’adresse devant le but'],
  defense: ['Défense', ['tacle', 'marquage', 'placement'], 'D', 'Une défense sûre', 'Une défense friable'],
  gardien: ['Gardien', ['reflexes', 'mains'], 'G', 'Un gardien décisif', 'Un gardien peu rassurant'],
  mental: ['Mental', ['determination', 'leadership'], 'GDMA', 'Un groupe de caractère', 'Un groupe qui doute vite'],
};
// Consigne qui profite d'une faiblesse adverse : l'équipe d'un entraîneur gagne un petit bonus si elle l'applique.
const CONTRES = {
  vitesse: ['transition', 2, 'Lance des contres rapides : leur équipe est lente.'], puissance: ['duel', 2, 'Engage-toi dans les duels : ils se font bousculer.'],
  endurance: ['pressing', 2, 'Presse haut : ils fatiguent vite.'], aerien: ['largeur', 2, 'Joue large et centre : ils souffrent dans les airs.'],
  technique: ['perte', 2, 'Presse dès la perte du ballon : ils perdent des ballons.'], creation: ['ligne', 2, 'Monte ta ligne : ils créent peu.'],
  defense: ['tempo', 2, 'Accélère le tempo : leur défense est friable.'], gardien: ['passes', 2, 'Joue direct vers le but : leur gardien rassure peu.'],
};
// Chaque style a ses proies et ses pièges. Face à un style absent de la ligne, rien ne change.
const DUELS = {
  offensif: { defensif: [1.6, 'Attaquer sans relâche use leur défense regroupée.'], contre: [-1.6, 'Ils attendent justement que tu te découvres pour contrer.'], pressing: [-.8, 'Leur pressing gêne une équipe qui attaque en nombre.'] },
  pressing: { offensif: [1.4, 'Ton pressing coupe leurs attaques à la source.'], equilibre: [.6, 'Ton pressing les empêche de construire.'], contre: [-1.4, 'Ils jouent dans le dos de ton pressing.'], defensif: [-.6, 'Presser une équipe qui rend le ballon fatigue pour rien.'] },
  contre: { offensif: [1.4, 'Ils laissent des espaces : tes contres font mal.'], pressing: [1.4, 'Tes contres passent dans le dos de leur pressing.'], defensif: [-1.6, 'Ils ne se découvrent pas : il n’y a pas d’espace à contrer.'], equilibre: [-.3, 'Ils se découvrent peu : tes contres seront rares.'] },
  defensif: { contre: [1.4, 'Sans espace, leurs contres ne servent à rien.'], pressing: [.6, 'Ton bloc bas rend leur pressing inutile.'], offensif: [-1.2, 'Ils vont t’assiéger pendant tout le match.'], equilibre: [-.6, 'Tu leur laisses le ballon sans y être obligé.'] },
};
// Ce qu'une consigne risque face à un point fort adverse : [point fort, consigne, choix, explication].
const PIEGES = [
  ['vitesse', 'ligne', 2, 'Ta ligne haute s’expose à leur vitesse.'], ['technique', 'pressing', 2, 'Leur technique leur permet de sortir de ton pressing haut.'], ['puissance', 'duel', 2, 'Dans les duels, ils sont plus forts que toi.'],
  ['aerien', 'largeur', 2, 'Leurs défenseurs prennent tous les ballons aériens.'], ['defense', 'tempo', 2, 'Leur défense sûre lit bien un jeu précipité.'], ['creation', 'pressing', 0, 'Tu laisses du temps à leurs créateurs.'], ['finition', 'ligne', 0, 'Ta ligne basse laisse leurs attaquants près de ton but.'],
  ['endurance', 'perte', 2, 'Ils tiennent le rythme : presser sans arrêt ne les use pas.'],
];
// Ce que ton équipe sait faire ou non : [qualité, consigne, choix, si point fort, si point faible].
const TALENTS = [
  ['technique', 'passes', 0, 'Tes joueurs sont à l’aise en passes courtes.', 'Tes joueurs perdent trop de ballons en passes courtes.'], ['vitesse', 'transition', 2, 'Tes joueurs rapides sont faits pour les contres.', 'Tes joueurs sont trop lents pour les contres rapides.'],
  ['endurance', 'pressing', 2, 'Ton équipe a le souffle pour presser haut.', 'Ton équipe n’a pas le souffle pour presser haut.'], ['centres', 'largeur', 2, 'Tes bons centreurs profitent du jeu large.', 'Tes centres sont trop peu précis pour jouer large.'],
  ['puissance', 'duel', 2, 'Ton équipe est solide dans les duels.', 'Ton équipe se fait bousculer dans les duels.'], ['creation', 'tempo', 0, 'Tes créateurs profitent d’un jeu patient.', 'Ton équipe manque d’idées pour un jeu patient.'], ['vitesse', 'ligne', 2, 'Tes joueurs rapides couvrent bien une ligne haute.', 'Tes joueurs sont trop lents pour une ligne haute.'],
];
// La même idée que dans CONTRES, dite quand la consigne est déjà en place.
const VISES = { vitesse: 'Tes contres rapides visent leur lenteur.', puissance: 'Ton engagement les bouscule dans les duels.', endurance: 'Ton pressing haut les épuise.', aerien: 'Ton jeu large vise leur faiblesse dans les airs.', technique: 'Ton pressing à la perte leur vole des ballons.', creation: 'Ta ligne haute ne risque rien : ils créent peu.', defense: 'Ton tempo rapide bouscule leur défense.', gardien: 'Ton jeu direct teste leur gardien.' };
const BLESSURES = [
  ['Contusion à la cuisse', 'Crampes', 'Coup à la cheville', 'Fatigue musculaire'],
  ['Élongation', 'Entorse légère de la cheville', 'Contracture au mollet', 'Douleurs à l’aine'],
  ['Déchirure à la cuisse', 'Entorse du genou', 'Lésion au mollet', 'Entorse de la cheville'],
  ['Déchirure aux ischio-jambiers', 'Entorse grave du genou', 'Fracture du pied', 'Fracture de fatigue'],
];

racine.Rapport = function (c, o) {
  const { club, membres, ligueDe, effectif, forme, blesse, suspendu, attributs, classement, fixe, borne, somme, CRENEAUX } = c, { planIA, composition, estHumain, risqueJoueur, valeur, garder } = o, postes = f => racine.Moteur.postes(f);
  const moyenne = (l, f) => l.length ? somme(l, f) / l.length : 0;
  const compoDe = (etat, cid) => estHumain(etat, cid) ? composition(etat, cid) : planIA(etat, cid);

  /* ----- Profil d'une équipe, comparé à son championnat ----- */
  const brut = (etat, cid) => {
    const par = new Map(effectif(etat, cid).map(j => [j.id, j])), l = compoDe(etat, cid).onze.map(id => par.get(id)).filter(Boolean).map(j => [j.poste, attributs(etat, j)]), r = {};
    for (const k in THEMES) { const x = l.filter(j => THEMES[k][2].includes(j[0])); r[k] = moyenne(x, j => moyenne(THEMES[k][1], a => j[1][a])); }
    return r;
  };
  // z : écart avec la moyenne du championnat. s : même chose, en tenant compte du niveau général du club, pour que chacun ait un vrai profil.
  function profil(etat, cid) {
    const ch = ligueDe(etat, cid); if (!ch) return null; const ids = membres(etat, ch), b = garder(etat, 'profil:' + ch, () => Object.fromEntries(ids.map(k => [k, brut(etat, k)])));
    if (estHumain(etat, cid)) b[cid] = brut(etat, cid); const p = {};
    for (const t in THEMES) { const l = ids.map(k => b[k][t]), m = moyenne(l, x => x), e = Math.sqrt(moyenne(l, x => (x - m) ** 2)) || 1; p[t] = { v: b[cid][t], z: (b[cid][t] - m) / e, rang: l.filter(x => x > b[cid][t]).length + 1, n: ids.length }; }
    const g = moyenne(Object.values(p), x => x.z); for (const t in THEMES) p[t].s = p[t].z * .45 + (p[t].z - g) * .75; return p;
  }
  function points(etat, cid, n = 3) {
    const p = profil(etat, cid); if (!p) return null; const l = Object.keys(THEMES).sort((a, b) => p[b].s - p[a].s);
    return { plus: l.filter(k => p[k].s >= .55).slice(0, n), moins: l.filter(k => p[k].s <= -.55).slice(-n).reverse() };
  }
  // Ce que vaut le plan d'un entraîneur contre cet adversaire : total entre -4 et 4, et les raisons, les plus importantes d'abord.
  function plan(etat, cid, camp, adv, style) {
    const l = [], met = k => camp.consignes?.[k] ?? 1, eux = !club(adv).exterieur && points(etat, adv), moi = points(etat, cid), d = eux && DUELS[camp.tactique]?.[style ?? compoDe(etat, adv).tactique];
    if (d) l.push({ v: d[0], t: d[1] });
    if (eux) { for (const k of eux.moins) if (CONTRES[k] && met(CONTRES[k][0]) === CONTRES[k][1]) l.push({ v: 1, t: VISES[k] }); for (const [k, c, v, t] of PIEGES) if (eux.plus.includes(k) && met(c) === v) l.push({ v: -1, t }); }
    if (moi) for (const [k, c, v, oui, non] of TALENTS) if (met(c) === v) { if (moi.plus.includes(k)) l.push({ v: .6, t: oui }); else if (moi.moins.includes(k)) l.push({ v: -.9, t: non }); }
    return { total: Math.round(borne(somme(l, x => x.v), -4, 4) * 10) / 10, l: l.sort((a, b) => Math.abs(b.v) - Math.abs(a.v)) };
  }
  // Le plan de l'adjoint : le meilleur style, puis au plus trois consignes utiles.
  function planConseille(etat, cid, adv, base = {}) {
    const val = (tactique, consignes) => plan(etat, cid, { tactique, consignes }, adv).total, styles = ['equilibre', ...Object.keys(DUELS)], tactique = styles.reduce((a, s) => val(s, {}) > val(a, {}) + .5 ? s : a, 'equilibre'), consignes = {};
    for (let i = 0; i < 3; i++) { let m = null; for (const [c, v] of [...Object.values(CONTRES), ...TALENTS.map(x => [x[1], x[2]])]) if (consignes[c] === undefined) { const g = val(tactique, { ...consignes, [c]: v }) - val(tactique, consignes); if (g > .5 && (!m || g > m.g)) m = { c, v, g }; } if (!m) break; consignes[m.c] = m.v; }
    return { tactique, consignes, total: val(tactique, consignes) };
  }
  const avantage = (etat, camp, adv) => estHumain(etat, camp.club) ? plan(etat, camp.club, camp, adv.club, adv.tactique).total * .75 : 0;
  const conseils = (etat, cid, adv) => { const p = club(adv).exterieur ? null : points(etat, adv), co = composition(etat, cid); return (p?.moins || []).filter(k => CONTRES[k]).slice(0, 2).map(k => ({ k, consigne: CONTRES[k][0], v: CONTRES[k][1], t: CONTRES[k][2], fait: (co.consignes?.[CONTRES[k][0]] ?? 1) === CONTRES[k][1] })); };
  const niveauEtoiles = f => borne((f - 62) / 24 * 4.5 + .5, .5, 5);

  /* ----- Santé ----- */
  function blessure(etat, id) {
    const fin = etat.blessures[id]; if (!(fin >= etat.creneau)) return null;
    const d = etat.debutBlessure?.[id], duree = d ? d[1] : fin - etat.creneau + 1, g = borne(Math.ceil(duree / 2), 1, 4), l = BLESSURES[g - 1];
    return { nom: l[Math.floor(fixe('mal' + id + fin) * l.length)], jour: d ? d[0] : null, gravite: g, retour: Math.min(CRENEAUX.length - 1, fin + 1), reste: fin - etat.creneau + 1 };
  }
  // Risque de se blesser au prochain match : 0 faible, 1 à surveiller, 2 élevé.
  function risque(etat, cid, j) { const p = risqueJoueur(etat, j.id) * c.gestion().risqueBlessure(etat, cid); return p >= .017 ? 2 : p >= .0115 ? 1 : 0; }
  function sante(etat, cid) {
    const l = effectif(etat, cid), joues = matchsJoues(etat, cid), sain = l.filter(j => !blesse(etat, j.id));
    return { taille: l.length, condition: moyenne(l, j => forme(etat, j.id)), charge: c.gestion().charge(c.gestion().etatClub(etat, cid)),
      blesses: l.filter(j => etat.blessures[j.id] >= etat.creneau).map(j => ({ j, ...blessure(etat, j.id) })).sort((a, b) => b.reste - a.reste), suspendus: l.filter(j => suspendu(etat, j.id)),
      evaluation: sain.map(j => ({ j, risque: risque(etat, cid, j), fatigue: 100 - forme(etat, j.id), joue: joues ? Math.min(100, Math.round((etat.notes[j.id]?.[1] || 0) / joues * 100)) : 0, fragile: fixe('fragile' + j.id) > .78 })).sort((a, b) => b.risque - a.risque || b.fatigue - a.fatigue) };
  }
  // Matchs déjà joués par le club cette saison, toutes compétitions comprises.
  function matchsJoues(etat, cid) { return Math.max(0, ...effectif(etat, cid).map(j => etat.notes[j.id]?.[1] || 0)); }

  /* ----- Bilan de l'équipe ----- */
  function lignesChamp(etat, cid) { return etat.champs[ligueDe(etat, cid)].journees.flat().filter(m => m[2] !== null && (m[0] === cid || m[1] === cid)); }
  function stats(etat, cid) {
    const T = classement(etat, ligueDe(etat, cid)), l = lignesChamp(etat, cid), moi = T.find(x => x.club === cid), rang = (f, inv) => T.map(f).sort((a, b) => inv ? a - b : b - a).indexOf(f(moi)) + 1, but = (m, k) => m[0] === k ? [m[2], m[3]] : [m[3], m[2]];
    const zero = k => lignesChamp(etat, k).filter(m => but(m, k)[1] === 0).length, dom = l.filter(m => m[0] === cid), ext = l.filter(m => m[1] === cid), bilan = x => ['g', 'n', 'p'].map((_, i) => x.filter(m => Math.sign(but(m, cid)[0] - but(m, cid)[1]) === 1 - i).length);
    let serie = 0, max = 0; for (const m of l) { const [a, b] = but(m, cid); serie = a >= b ? serie + 1 : 0; max = Math.max(max, serie); }
    const ecart = l.slice().sort((a, b) => but(b, cid)[0] - but(b, cid)[1] - but(a, cid)[0] + but(a, cid)[1])[0];
    return { j: moi.j, rang: T.indexOf(moi) + 1, n: T.length, pts: moi.pts, bp: moi.bp, bc: moi.bc, rangBp: rang(x => x.bp), rangBc: rang(x => x.bc, true), zero: zero(cid), rangZero: T.map(x => zero(x.club)).sort((a, b) => b - a).indexOf(zero(cid)) + 1, dom: bilan(dom), ext: bilan(ext), invaincu: max, large: ecart && but(ecart, cid)[0] > but(ecart, cid)[1] ? { adv: ecart[0] === cid ? ecart[1] : ecart[0], s: but(ecart, cid) } : null };
  }
  // Pour chaque place de la formation : le titulaire et les deux meilleures solutions derrière lui.
  function profondeur(etat, cid) {
    const co = compoDe(etat, cid), ps = postes(co.formation), D = racine.Moteur.DISPOSITIONS[co.formation], l = effectif(etat, cid), xi = new Set(co.onze), par = new Map(l.map(j => [j.id, j])), libre = l.filter(j => !xi.has(j.id));
    return ps.map((p, i) => { const t = par.get(co.onze[i]), s = libre.filter(j => (j.poste === 'G') === (p === 'G')).sort((a, b) => valeur(etat, b, p) - valeur(etat, a, p)).slice(0, 2), e = t && s[0] ? t.note - (s[0].note - (s[0].poste === p ? 0 : 7)) : 30; return { place: D[i][2], poste: p, titulaire: t, suivants: s, ecart: e, avis: !t ? 'Place vide' : e >= 12 ? 'Trop juste' : e >= 7 ? 'À renforcer' : 'Bien couvert', ton: !t || e >= 12 ? -1 : e >= 7 ? 0 : 1 }; });
  }
  const NOMS_LIGNES = { G: 'gardien', D: 'défense', M: 'milieu', A: 'attaque' };
  function resume(etat, cid) {
    const G = c.gestion(), g = G.etatClub(etat, cid), l = effectif(etat, cid), s = stats(etat, cid), p = points(etat, cid, 2), plus = [], moins = [], dit = (ok, t, d, page) => (ok ? plus : moins).push({ t, d, page });
    const moral = moyenne(l, j => c.moral(etat, j.id)), age = moyenne(l, j => j.age), chefs = l.filter(j => attributs(etat, j).leadership >= 16).length, fam = G.familiarite(etat, cid, composition(etat, cid)), frais = moyenne(composition(etat, cid).onze.filter(Boolean), id => forme(etat, id));
    if (s.j >= 5) { if (s.rangBp <= 4) dit(1, 'Une des meilleures attaques', `${s.bp} buts en ${s.j} matchs, ${s.rangBp}${s.rangBp > 1 ? 'e' : 're'} attaque du championnat.`); else if (s.rangBp > s.n - 4) dit(0, 'Attaque en panne', `${s.bp} buts en ${s.j} matchs, ${s.rangBp}e attaque du championnat.`, 'tactique'); if (s.rangBc <= 4) dit(1, 'Défense solide', `${s.bc} buts encaissés, ${s.rangBc}${s.rangBc > 1 ? 'e' : 're'} défense du championnat.`); else if (s.rangBc > s.n - 4) dit(0, 'Défense trop ouverte', `${s.bc} buts encaissés, ${s.rangBc}e défense du championnat.`, 'tactique'); }
    if (moral >= 74) dit(1, 'Bon moral', 'Les joueurs vivent bien la saison.'); else if (moral < 58) dit(0, 'Moral bas', 'Parle aux joueurs et cherche une victoire.', 'dynamique');
    if (g.cohesion >= 68) dit(1, 'Un groupe soudé', `Cohésion : ${Math.round(g.cohesion)} sur 100.`); else if (g.cohesion < 48) dit(0, 'Peu de cohésion', 'Une réunion ou des séances de cohésion aideraient.', 'dynamique');
    if (fam >= 82) dit(1, 'Formation maîtrisée', `Le groupe la connaît à ${Math.round(fam)} %.`); else if (fam < 58) dit(0, 'Formation mal connue', `Maîtrise : ${Math.round(fam)} %. Ajoute des séances de tactique.`, 'entrainement');
    if (frais < 74) dit(0, 'Titulaires fatigués', `Condition moyenne : ${Math.round(frais)} %.`, 'medical'); else if (frais > 93 && s.j) dit(1, 'Équipe fraîche', `Condition moyenne : ${Math.round(frais)} %.`);
    if (age <= 25) dit(1, 'Effectif jeune', `${age.toFixed(1).replace('.', ',')} ans de moyenne, avec de la marge.`); else if (age >= 28.500) dit(0, 'Effectif vieillissant', `${age.toFixed(1).replace('.', ',')} ans de moyenne.`, 'plan');
    if (chefs >= 3) dit(1, 'Des leaders', `${chefs} joueurs ont une vraie voix dans le vestiaire.`); else if (!chefs) dit(0, 'Pas de vrai leader', 'Personne ne se détache dans le vestiaire.', 'dynamique');
    const clans = G.clans ? G.clans.clans(etat, cid) : [], loin = clans.filter(x => x.ton < 0); if (loin.length) dit(0, loin.length > 1 ? 'Des clans s’éloignent' : 'Un clan s’éloigne', `${loin.map(x => x.nom).join(', ')}. Parle à ${loin.length > 1 ? 'leurs leaders' : 'son leader'}.`, 'dynamique'); else if (clans.filter(x => x.soutien >= 62).length > 1) dit(1, 'Un vestiaire qui te suit', 'La plupart des clans sont derrière toi.');
    const trous = profondeur(etat, cid).filter(x => x.ton < 0), lignes = [...new Set(trous.map(x => NOMS_LIGNES[x.poste]))]; if (!trous.length) dit(1, 'Un banc solide', 'Chaque titulaire a un remplaçant de bon niveau.'); else if (trous.length >= 2) dit(0, 'Banc trop court', `Les remplaçants sont loin derrière : ${lignes.join(', ')}.`, 'plan');
    if (g.solde < 0) dit(0, 'Caisses vides', 'Le club est dans le rouge.', 'finances'); else if (g.solde > G.budgetType(etat, cid) * .45) dit(1, 'De l’argent en caisse', `${G.montant(g.solde)} disponibles.`);
    if (p) { for (const k of p.plus) dit(1, THEMES[k][3], `${THEMES[k][0]} : ${profil(etat, cid)[k].rang}${profil(etat, cid)[k].rang > 1 ? 'e' : 'er'} du championnat.`); for (const k of p.moins) dit(0, THEMES[k][4], `${THEMES[k][0]} : ${profil(etat, cid)[k].rang}e du championnat.`, 'entrainement'); }
    return { plus: plus.slice(0, 7), moins: moins.slice(0, 7) };
  }

  /* ----- Avant un match ----- */
  function preparation(etat, cid, comp) {
    const G = c.gestion(), g = G.etatClub(etat, cid), co = composition(etat, cid), onze = co.onze.filter(Boolean), l = [], dit = (ton, t) => l.push({ ton, t }), fam = G.familiarite(etat, cid, co), frais = moyenne(onze, id => forme(etat, id)), moral = moyenne(onze, id => c.moral(etat, id)), n = k => G.compte(g, k);
    dit(fam >= 75 ? 1 : fam >= 55 ? 0 : -1, fam >= 75 ? `Le groupe maîtrise bien le ${co.formation}.` : fam >= 55 ? `Le groupe connaît assez bien le ${co.formation}.` : `Le groupe connaît mal le ${co.formation}.`);
    dit(frais >= 86 ? 1 : frais >= 72 ? 0 : -1, frais >= 86 ? 'Les titulaires sont frais.' : frais >= 72 ? 'Les titulaires sont un peu entamés.' : 'Les titulaires sont fatigués.');
    dit(moral >= 70 ? 1 : moral >= 55 ? 0 : -1, moral >= 70 ? 'Les joueurs sont en confiance.' : moral >= 55 ? 'Le moral est moyen.' : 'Le moral est bas.');
    const s = [['attaque', 'd’attaque'], ['defense', 'de défense'], ['milieu', 'de conservation']].filter(([k]) => n(k) >= 2)[0]; if (s) dit(1, `${n(s[0])} séances ${s[1]} cette semaine.`); else if (!n('attaque') && !n('defense')) dit(-1, 'Ni attaque ni défense au programme de la semaine.');
    const abs = effectif(etat, cid).slice().sort((a, b) => b.note - a.note).slice(0, 11).filter(j => blesse(etat, j.id)); if (abs.length) dit(-1, abs.length > 1 ? `${abs.length} cadres absents : ${abs.map(j => j.nom.split(' ').slice(-1)[0]).join(', ')}.` : `${abs[0].nom} est absent.`);
    if (g.capitaine && !co.onze.includes(g.capitaine)) { const b = G.clans?.porteur(etat, cid, co.onze); dit(0, 'Ton capitaine ne commence pas.' + (b ? ` ${c.joueur(etat, b).nom} portera le brassard.` : '')); }
    const p = G.vestiaire?.bonus(etat, cid, comp) || 0; if (p) dit(p > 0 ? 1 : 0, p > 0 ? 'C’est la priorité du groupe : tout le monde est motivé.' : 'Le groupe garde un peu de forces pour sa priorité.');
    const pm = G.primes?.promise(etat, cid); if (pm) dit(1, `Une prime de ${G.montant(pm.k)} est promise en cas de victoire.`);
    return l;
  }
  function avisAdjoint(etat, cid, adv, chez) {
    const e = c.force(etat, cid) - c.force(etat, adv) + (chez ? 1 : -1); return e > 6 ? 'On est largement favoris. Le danger, c’est de les prendre à la légère.' : e > 2 ? 'On a les moyens de gagner si on reste sérieux.' : e > -2 ? 'Match équilibré : ça se jouera sur des détails.' : e > -6 ? 'Ils partent favoris. Soyons solides et patients.' : 'Ils sont bien plus forts. Un match nul serait déjà une réussite.';
  }
  return { profil, points, avantage, plan, planConseille, conseils, niveauEtoiles, blessure, risque, sante, stats, profondeur, resume, preparation, avisAdjoint, compoDe };
};
Object.assign(racine.Rapport, { THEMES, CONTRES });
})(globalThis);
