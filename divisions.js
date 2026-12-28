/* Montées et descentes : ce qu'elles changent pour un club dirigé par un entraîneur.
   Le calendrier, les barrages et le changement de division sont dans moteur.js, qui appelle ce module aux bons moments.
   Aucun affichage ici, et aucun tirage du hasard de la partie. Sans deuxième division dans les données, rien ne change. */
(function (racine) {
'use strict';
/* Argent, en part du budget type du club. Une deuxième division rapporte moins de droits télé, coûte moins cher à faire tourner et paie des salaires plus bas.
   Un club qui descend garde donc des salaires trop lourds : une aide couvre la première saison. Un club qui monte reçoit une prime. */
const PARTS = { 1: { tele: .4, frais: .3, place: 1 }, 2: { tele: .26, frais: .22, place: .5 } }, SALAIRES = .75, PRIME_MONTEE = .15, AIDE_DESCENTE = .12;

racine.Divisions = function (c, o) {
  const { club, champ, membres, ligueDe, division, effectif, objectif, borne, etages } = c, { G, bouger, dire, compter, noter, budgetType, med, ves } = o;
  const rang = n => n + (n === 1 ? 'er' : 'e'), nomme = k => med()?.nomme(k) || club(k).nom, jours = () => racine.Moteur.JOURS_BARRAGES;
  const le = (etat, j) => 'le ' + c.dateJour(etat, j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), liste = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : l.join('');
  const sur = id => champ(champ(id)?.monte) || null, sous = id => etages.find(b => b.monte === id) || null;
  // Les clubs dirigés par un entraîneur, parmi une liste.
  const diriges = (etat, ids) => etat.entraineurs.map(e => e.club).filter(k => ids.includes(k) && G(etat, k));
  const ouvert = etat => etat.sansMontee !== etat.saison;

  /* ----- Ce que montre un classement ----- */
  // Places à part : montée, barrages, descente. Rien pour une saison où personne ne change de division.
  function zones(etat, id) {
    const n = membres(etat, id).length; if (!ouvert(etat)) return [];
    return sur(id) ? [{ de: 1, a: 2, k: 'monte', nom: 'Montée' }, { de: 3, a: 5, k: 'barrage', nom: 'Barrages' }] : sous(id) ? [{ de: n - 2, a: n - 2, k: 'barrage', nom: 'Barrage' }, { de: n - 1, a: n, k: 'bas', nom: 'Descente' }] : [];
  }
  function regle(etat, id) {
    const haut = sur(id), bas = sous(id); if (!haut && !bas) return ''; if (!ouvert(etat)) return 'Les montées et les descentes commencent la saison prochaine.';
    return haut ? `Les 2 premiers montent en ${haut.nom}. Les 3e, 4e et 5e jouent les barrages. Personne ne descend : la division du dessous n’est pas dans le jeu.` : `Les 2 derniers descendent en ${bas.nom}. Le ${membres(etat, id).length - 2}e joue sa place en barrage.`;
  }
  // L'objectif dit avec ce qu'il représente, ou rien quand il n'y a pas d'enjeu de division.
  function but(etat, cid, n) {
    const id = ligueDe(etat, cid), haut = sur(id); if (haut) return n === 2 ? `finir dans les 2 premiers pour monter en ${haut.nom}` : n === 5 ? 'finir dans les 5 premiers pour jouer les barrages' : '';
    return sous(id) && n === membres(etat, id).length - champ(id).relegables ? `éviter la descente, donc finir dans les ${n} premiers` : '';
  }

  /* ----- Moments forts ----- */
  function ambiance(etat, cid, moral, soutien) { const g = G(etat, cid); for (const j of effectif(etat, cid)) bouger(etat, j.id, moral); g.supporters = borne(g.supporters + soutien, 0, 100); }
  function monter(etat, cid, bas, comment) {
    const haut = champ(bas.monte).nom; ambiance(etat, cid, 8, 14);
    dire(etat, cid, 'club', `Ton club monte en ${haut} !`, `${comment} La saison prochaine, tu joueras en ${haut}, avec plus de droits télé et une prime de montée.`, { page: 'comp', comp: bas.id, alerte: 1 });
    med()?.publier(etat, cid, 'monte', { ligue: haut }); ves()?.poster(etat, cid, 'monte');
  }
  function descendre(etat, cid, bas, comment) {
    ambiance(etat, cid, -8, -14);
    dire(etat, cid, 'club', `Ton club descend en ${bas.nom}`, `${comment} Les droits télé vont baisser, mais le club reçoit une aide. Il faudra remonter tout de suite.`, { page: 'comp', comp: bas.monte, alerte: 1 });
    med()?.publier(etat, cid, 'descend', { ligue: bas.nom }); ves()?.poster(etat, cid, 'descend');
  }
  function rater(etat, cid, bas, id, contre) {
    ambiance(etat, cid, -4, -4); dire(etat, cid, 'club', 'La montée s’arrête là', `${nomme(contre)} gagne ce barrage. Ton club reste en ${bas.nom} la saison prochaine.`, { page: 'comp', comp: id, alerte: 1 }); med()?.publier(etat, cid, 'rate', { adv: nomme(contre), ligue: champ(bas.monte).nom });
  }
  // La deuxième division est finie : t est son classement.
  function finDuBas(etat, bas, t) {
    const haut = champ(bas.monte).nom, id = racine.Moteur.BARRAGE + bas.id, J = jours(), barrer = (cid, texte) => { dire(etat, cid, 'club', 'Tu joues les barrages', `Tu finis ${rang(t.indexOf(cid) + 1)}. ${texte} Match unique, avec tirs au but en cas d’égalité. Au bout, il y a une finale contre le ${membres(etat, bas.monte).length - 2}e de ${haut}.`, { page: 'comp', comp: id, alerte: 1 }); med()?.publier(etat, cid, 'barre', { ligue: haut }); };
    for (const cid of diriges(etat, t.slice(0, 2))) monter(etat, cid, bas, t[0] === cid ? `Premier de ${bas.nom} !` : `Deuxième de ${bas.nom} !`);
    for (const cid of diriges(etat, t.slice(2, 5))) barrer(cid, cid === t[2] ? `Tu reçois le vainqueur de ${nomme(t[3])} contre ${nomme(t[4])}, ${le(etat, J[1])}.` : cid === t[3] ? `Tu reçois ${nomme(t[4])} ${le(etat, J[0])}.` : `Tu joues chez ${nomme(t[3])} ${le(etat, J[0])}.`);
  }
  // La première division est finie à son tour. b : les barrages, avec le club du bas qualifié pour la finale.
  function finDuHaut(etat, bas, t, b) {
    const n = t.length, id = racine.Moteur.BARRAGE + bas.id, [, , aller, retour] = jours(), haut = champ(bas.monte).nom;
    for (const cid of diriges(etat, t.slice(n - 2))) descendre(etat, cid, bas, `Tu finis ${rang(t.indexOf(cid) + 1)} de ${haut}.`);
    if (!b.bas) return;
    for (const cid of diriges(etat, [b.haut])) { dire(etat, cid, 'club', `Un barrage pour rester en ${haut}`, `Tu finis ${n - 2}e. Tu joues ta place contre ${nomme(b.bas)} : aller chez l’adversaire ${le(etat, aller)}, retour chez toi ${le(etat, retour)}.`, { page: 'comp', comp: id, alerte: 1 }); med()?.publier(etat, cid, 'barre', { ligue: haut }); }
    for (const cid of diriges(etat, [b.bas])) dire(etat, cid, 'club', 'Ton adversaire en finale des barrages', `Tu joues la montée contre ${nomme(b.haut)}, ${n - 2}e de ${haut} : aller chez toi ${le(etat, aller)}, retour chez l’adversaire ${le(etat, retour)}.`, { page: 'comp', comp: id, alerte: 1 });
  }
  // Un barrage vient de se terminer. n : son rang, de 0 (4e contre 5e) à 3 (finale retour).
  function barrage(etat, id, n, m) {
    if (n === 2) return; const b = etat.barrages[id], bas = etages.find(x => racine.Moteur.BARRAGE + x.id === id), haut = champ(bas.monte).nom, J = jours(), g = [b.l[1]?.[1], b.bas, , b.gagnant][n], p = m[0] === g ? m[1] : m[0];
    if (n === 3) {
      for (const cid of diriges(etat, [b.bas])) g === cid ? monter(etat, cid, bas, `Tu gagnes la finale des barrages contre ${nomme(p)} !`) : rater(etat, cid, bas, id, g);
      for (const cid of diriges(etat, [b.haut])) if (g === cid) { ambiance(etat, cid, 5, 7); dire(etat, cid, 'club', `Ton club reste en ${haut} !`, `Tu gagnes le barrage contre ${nomme(p)}. Il faudra faire mieux la saison prochaine.`, { page: 'comp', comp: id, alerte: 1 }); med()?.publier(etat, cid, 'sauve', { ligue: haut, adv: nomme(p) }); ves()?.poster(etat, cid, 'sauve'); } else descendre(etat, cid, bas, `${nomme(g)} gagne le barrage.`);
      return raconter(etat, bas);
    }
    for (const cid of diriges(etat, [g])) dire(etat, cid, 'club', n ? 'Tu es en finale des barrages !' : 'Premier tour des barrages gagné', n ? `Encore deux matchs pour monter, contre le ${membres(etat, bas.monte).length - 2}e de ${haut} : aller chez toi ${le(etat, J[2])}, retour chez l’adversaire ${le(etat, J[3])}.` : `Tu joues maintenant chez ${nomme(b.trois)}, ${le(etat, J[1])}.`, { page: 'comp', comp: id });
    for (const cid of diriges(etat, [p])) rater(etat, cid, bas, id, g);
  }
  // Une nouvelle dans les Médias pour les entraîneurs des deux divisions.
  function raconter(etat, bas) {
    const d = c.bougent(etat).find(x => x.bas === bas.id); if (!d) return; const haut = champ(bas.monte);
    for (const cid of diriges(etat, [...membres(etat, bas.id), ...membres(etat, haut.id)])) { med()?.nouvelle(etat, cid, `${liste(d.montent.map(nomme))} montent en ${haut.nom}.`, { comp: bas.id }); med()?.nouvelle(etat, cid, `${liste(d.descendent.map(nomme))} descendent en ${bas.nom}.`, { comp: haut.id }); }
  }
  // Partie commencée avant l'arrivée de la deuxième division : la règle est annoncée aux entraîneurs concernés.
  function presenter(etat) {
    for (const bas of etages) for (const cid of diriges(etat, membres(etat, bas.monte))) dire(etat, cid, 'club', `Nouveau : la ${bas.nom} arrive`, ouvert(etat) ? regle(etat, bas.monte) : `À partir de la saison prochaine, les 2 derniers de ${champ(bas.monte).nom} descendent, et le ${membres(etat, bas.monte).length - 2}e joue un barrage.`, { page: 'comp', comp: bas.id, doux: 1 });
  }

  /* ----- Argent ----- */
  const salaire = id => champ(club(id.split('/')[0]).championnat)?.monte ? SALAIRES : 1;
  const part = (etat, cid, k) => PARTS[division(etat, cid) > 1 ? 2 : 1][k];
  function finSaison(etat, cid, mouv) { if (!mouv) return; const p = Math.round(budgetType(etat, cid) * (mouv > 0 ? PRIME_MONTEE : AIDE_DESCENTE) / 100) * 100, nom = mouv > 0 ? 'Prime de montée' : 'Aide à la descente'; compter(etat, cid, nom, p); noter(etat, cid, nom, p); }

  return { sur, sous, ouvert, zones, regle, but, finDuBas, finDuHaut, barrage, presenter, part, salaire, finSaison };
};
})(globalThis);
