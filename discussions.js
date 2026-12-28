/* Discussions avec les joueurs : sujets, tons, avis de l'adjoint, réactions, promesses et motivation à l'entraînement.
   Aucun affichage ici : les textes sont renvoyés à l'interface. Les personnalités sont inventées pour le jeu.
   Tout est rangé dans la gestion du club (g.paroles, g.lien, g.elan, g.promesses, g.dernier, g.rouges, g.disette), en champs facultatifs :
   une ancienne partie s'ouvre sans eux et ils se remplissent en jouant. */
(function (racine) {
'use strict';
const SUJETS = { match: 'Dernier match', forme: 'Forme actuelle', entrainement: 'Entraînement', rouge: 'Carton rouge', jouer: 'Veut jouer', buts: 'Disette de buts', contrat: 'Veut un nouveau contrat', partir: 'Veut partir', relations: 'Relations' };
// [clé, texte du bouton, sens] : 1 positif, 0 neutre, -1 négatif.
const AVIS3 = [['feliciter', 'Féliciter', 1], ['satisfait', 'Satisfait', 0], ['critiquer', 'Critiquer', -1]];
const TONS = {
  match: AVIS3, forme: AVIS3, entrainement: AVIS3,
  rouge: [['comprendre', 'Le soutenir', 1], ['avertir', 'L’avertir', 0], ['sanctionner', 'Donner une amende', -1]],
  jouer: [['promettre', 'Promettre du temps de jeu', 1], ['patience', 'Demander de la patience', 0], ['refuser', 'Refuser', -1]],
  buts: [['rassurer', 'Le rassurer', 1], ['conseiller', 'Le faire travailler', 0], ['critiquer', 'Critiquer', -1]],
  contrat: [['promettre', 'Promettre un contrat', 1], ['plustard', 'En reparler plus tard', 0], ['refuser', 'Refuser', -1]],
  partir: [['retenir', 'Le convaincre de rester', 1], ['vendre', 'Accepter son départ', 0], ['refuser', 'Refuser', -1]],
  relations: [['apaiser', 'Faire la paix', 1], ['avancer', 'Tourner la page', 0], ['ferme', 'Rester ferme', -1]],
};
// e : effet des compliments, c : effet des reproches injustes, a : accepte une critique méritée, n : poids sur le groupe.
const PERSOS = {
  professionnel: ['Professionnel', { e: .9, c: .7, a: .35, n: 1 }], ambitieux: ['Ambitieux', { e: 1, c: .9, a: .3, n: 1 }], meneur: ['Meneur', { e: 1, c: 1, a: .15, n: 1.6 }],
  calme: ['Calme', { e: .7, c: .6, a: .1, n: .8 }], fier: ['Fier', { e: 1.2, c: 1.4, a: -.35, n: 1.1 }], sensible: ['Sensible', { e: 1.35, c: 1.5, a: -.25, n: .9 }], normal: ['Normal', { e: 1, c: 1, a: 0, n: 1 }],
};
const SEUILS = { match: [5.5, 6.1, 6.9, 7.6], forme: [5.8, 6.2, 6.75, 7.25], entrainement: [5.2, 5.9, 6.8, 7.6] };
const DUREE_ELAN = 6, NOTE_ELAN = 1.6; // six dates, soit environ quatre semaines ; un élan de 0,3 vaut +30 % de progression et +0,5 de note du jour
const AVIS = {
  match: ['juge son dernier match raté et pense qu’il faut le lui dire.', 'l’a trouvé en dessous de son niveau au dernier match.', 'a trouvé son dernier match correct, sans plus.', 'a aimé son dernier match et pense qu’il mérite un mot.', 'a trouvé son dernier match excellent. Il mérite des félicitations.'],
  forme: ['s’inquiète de ses derniers matchs : il est loin de son niveau.', 'le trouve en dessous de son niveau depuis quelques matchs.', 'trouve ses derniers matchs corrects, sans plus.', 'le trouve en forme depuis quelques matchs.', 'trouve ses derniers matchs excellents. Il faut le féliciter.'],
  entrainement: ['n’est pas content de ses dernières séances et pense qu’il faut réagir.', 'pense qu’il peut en faire plus à l’entraînement.', 'trouve ses dernières séances correctes, sans plus.', 'apprécie son travail à l’entraînement ces derniers temps.', 'le trouve excellent à l’entraînement. Ses efforts méritent d’être salués.'],
};
const OBJET = { match: 'son dernier match', forme: 'ses derniers matchs', entrainement: 'son travail à l’entraînement' };
const SUITE = { match: 'Il veut faire aussi bien au prochain match.', forme: 'Il se sent en confiance et veut continuer comme ça.', entrainement: 'Il est content que tu aies remarqué ses efforts.' };
/* Lettres : le joueur écrit le premier. [titre après son nom, textes possibles, réponses [clé, texte, sens]].
   bas : il s'inquiète, haut : tout va bien. Sans réponses, ce sont celles de la discussion sur le même sujet. */
const LETTRES = {
  resultats: {
    bas: ['s’inquiète des résultats', [v => `Coach, ${v.serie}. On ne parle que de ça dans le vestiaire. Tu penses qu’on va s’en sortir ?`, v => `On est ${v.rang} et l’objectif est ${v.but}. Je commence à m’inquiéter. Qu’est-ce qu’on va changer ?`, v => `Je repense beaucoup à nos derniers matchs, ${v.serie}. J’ai besoin de savoir où on va.`],
      [['promettre', 'On va gagner, je te le promets', 1], ['soutenir', 'Garde confiance, le travail va payer', 0], ['exiger', 'C’est à vous d’en faire plus', -1]]],
    haut: ['y croit', [v => `Coach, ${v.serie} ! Le groupe est lancé. C’est quoi ton message pour la suite ?`, v => `On est ${v.rang} et l’ambiance est superbe. Tu crois qu’on peut viser encore plus haut ?`],
      [['feliciter', 'Bravo à tous, continuez comme ça', 1], ['calmer', 'Rien n’est encore gagné', 0], ['exiger', 'On peut faire encore mieux', -1]]] },
  temps: {
    bas: ['veut jouer plus', [v => v.reserve ? 'Coach, je m’entraîne avec la réserve depuis un moment. Qu’est-ce que je dois faire pour revenir avec vous ?' : `Coach, j’ai joué ${v.a} match${v.a > 1 ? 's' : ''} sur ${v.n}. J’ai besoin de jouer plus. Est-ce que tu comptes sur moi ?`, v => v.reserve ? 'Je ne comprends pas pourquoi je suis en réserve. J’ai ma place en équipe première.' : 'Je travaille tous les jours et je ne joue presque pas. Quelle est ma place dans l’équipe ?']],
    haut: ['te remercie', [() => 'Merci de me faire jouer autant, coach. Je n’en espérais pas tant cette saison.', () => 'Je voulais te remercier pour ta confiance. Jouer autant, ça change tout pour moi.'],
      [['confiance', 'Tu l’as mérité', 1], ['continuer', 'Continue à travailler comme ça', 0], ['prevenir', 'Ta place n’est pas acquise', -1]]] },
  bonheur: {
    bas: ['n’est pas heureux', [() => 'Coach, ça ne va pas trop en ce moment. Je ne prends plus de plaisir sur le terrain.', () => 'Je ne me sens pas bien au club ces derniers temps. Je préfère te le dire franchement.'],
      [['ecouter', 'Passe me voir, on va en parler', 1], ['attendre', 'Ça va passer, garde le moral', 0], ['secouer', 'Concentre-toi sur le terrain', -1]]],
    haut: ['est heureux ici', [() => 'Coach, je voulais juste te dire que je suis heureux ici. Le groupe est top.', () => 'Je me sens vraiment bien au club. Merci à toi et à tout le staff.'],
      [['merci', 'Je suis content de toi aussi', 1], ['aider', 'Je vais t’aider à progresser encore', 0], ['calmer', 'Ne te relâche pas', -1]]] },
  confiance: {
    bas: ['doute de lui', [v => v.sans >= 4 ? `${v.sans} matchs sans marquer. Je n’ai plus confiance devant le but. Tu crois encore en moi ?` : `Je doute, coach. ${v.note} de moyenne sur mes derniers matchs, ce n’est pas mon niveau. Tu crois encore en moi ?`, () => 'Je rate des choses que je réussissais les yeux fermés. J’ai perdu confiance, coach.'],
      [['croire', 'Je crois en toi', 1], ['travailler', 'On va travailler ça ensemble', 0], ['secouer', 'À toi de réagir', -1]]],
    haut: ['est en pleine confiance', [v => `Je me sens fort en ce moment, coach : ${v.note} de moyenne sur mes derniers matchs. Tu attends quoi de moi maintenant ?`, () => 'Tout me réussit en ce moment. Compte sur moi pour les prochains matchs !'],
      [['compter', 'Je compte sur toi', 1], ['humble', 'Garde les pieds sur terre', 0], ['plus', 'J’en veux encore plus', -1]]] },
  contrat: { bas: ['parle de son contrat', [v => v.court ? 'Coach, mon contrat se termine en fin de saison et personne ne m’en a parlé. Est-ce que le club veut me garder ?' : 'Coach, je pense que mon salaire ne correspond plus à ce que j’apporte. Est-ce qu’on peut en discuter ?']] },
  partir: { bas: ['veut partir', [() => 'Coach, j’ai bien réfléchi. Je crois que le moment est venu pour moi de changer d’air.', () => 'Je ne me vois plus continuer ici, coach. J’aimerais que tu me laisses partir.']] },
  bienvenue: { haut: ['te souhaite la bienvenue', [() => 'Bienvenue coach ! Je parle au nom du groupe : on a hâte de travailler avec toi. Qu’est-ce que tu attends de nous ?'],
    [['gagner', 'Gagner, dès le premier match', 1], ['travail', 'Du sérieux à chaque séance', 0], ['groupe', 'Un groupe soudé', 1]]] },
};
const SUJET_DE = { temps: 'jouer', contrat: 'contrat', partir: 'partir' };
const reponsesDe = ([k, s]) => LETTRES[k][s > 0 ? 'haut' : 'bas'][2] || TONS[SUJET_DE[k]];
const borne = (x, a, b) => Math.max(a, Math.min(b, x)), un = x => Math.round(x * 10) / 10, virgule = x => String(x).replace('.', ',');
const famille = n => { const l = n.split(' '); if (l.length > 1 && /^(J[uú]nior|Jr\.?)$/.test(l[l.length - 1])) l.pop(); return l.length > 1 ? l.slice(1).join(' ') : l[0]; };

racine.Discussions = function (c, o) {
  const { club, effectif, joueur, moral, forme, blesse, suspendu, attributs, force, fixe, tirage } = c, { G, maintenant, bouger, statut, contrat, salaireBase, demandeProlongation, dire, compter, noter, montant, charge, mettreEnVente } = o;

  /* ----- Le joueur dans le groupe ----- */
  function personnalite(j) {
    const f = k => fixe(k + j.id), h = fixe('perso' + j.id);
    return f('leadership') > .82 ? 'meneur' : f('determination') > .8 ? 'ambitieux' : f('travail') > .78 ? 'professionnel' : f('sangfroid') > .78 ? 'calme' : h < .22 ? 'fier' : h < .45 ? 'sensible' : 'normal';
  }
  const ordre = (etat, cid) => effectif(etat, cid).map(j => [j.id, attributs(etat, j).leadership * 1.1 + Math.min(j.age, 34) * .35 + (({ 'Joueur clé': 3, Titulaire: 1.5 })[statut(etat, j)] || 0) + (j.cap ? 5 : 0)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  function hierarchie(etat, cid, id, l = ordre(etat, cid)) {
    const r = l.indexOf(id), K = o.clans?.();
    return (K ? K.estLeader(etat, cid, id) : r < 3) || G(etat, cid).capitaine === id ? 'Leader' : r < 9 ? 'Influent' : 'Discret';
  }
  const social = j => j.age >= 29 ? 'Anciens' : j.age <= 22 ? 'Jeunes' : 'Central';
  // Ceux que sa réaction touche : son clan, et deux fois plus de monde si c'est un leader. Sans clan, des joueurs de son âge.
  const proches = (etat, cid, j, n) => { const K = o.clans?.(); return (K?.compagnons(etat, cid, j) || effectif(etat, cid).filter(x => x.id !== j.id && social(x) === social(j)).sort((a, b) => fixe([b.id, j.id].sort().join()) - fixe([a.id, j.id].sort().join()))).slice(0, K?.estLeader(etat, cid, j.id) ? n * 2 : n); };
  const noms = l => famille(l[0].nom) + (l.length === 1 ? '' : l.length === 2 ? ' et ' + famille(l[1].nom) : ` et ${l.length - 1} autres`);
  const lien = (etat, cid, id) => G(etat, cid).lien?.[id] || 0;
  // Confiance du joueur envers son entraîneur, et envie de partir : 0 aucune, 1 il y pense, 2 il veut partir.
  const NIVEAUX = [[4, 'Totale'], [1.5, 'Bonne'], [-2.5, 'Correcte'], [-6, 'Faible'], [-99, 'Rompue']], confiance = (etat, cid, id) => NIVEAUX.find(n => lien(etat, cid, id) >= n[0])[1];
  const envie = (etat, cid, id) => moral(etat, id) < 38 || lien(etat, cid, id) <= -7 ? 2 : moral(etat, id) < 48 || lien(etat, cid, id) <= -4 ? 1 : 0;
  function lier(etat, cid, id, d) { const l = G(etat, cid).lien ??= {}, v = un(borne((l[id] || 0) + d, -10, 10)); if (v) l[id] = v; else delete l[id]; }

  /* ----- Entraînement ----- */
  const elan = (etat, cid, id) => { const e = G(etat, cid)?.elan?.[id]; return e && e[1] > maintenant(etat) ? e[0] : 0; };
  // Note des dernières séances sur 10. Elle change toutes les trois dates et suit le moral, la condition, la charge de travail et la motivation.
  function seance(etat, cid, j, brut) {
    const g = G(etat, cid), s = g.staff[j.poste === 'G' ? 'gardiens' : 'technique'].niv, x = k => fixe(k + j.id) - .5;
    return un(borne(6.3 + x('travail') * 1.4 + x('determination') + (moral(etat, j.id) - 74) * .02 + (forme(etat, j.id) - 84) * .012 + (s - 3) * .08 - Math.max(0, charge(g) - 5.5) * .25 + (fixe('seance' + j.id + Math.floor(maintenant(etat) / 3)) - .5) * 1.8 + (brut ? 0 : elan(etat, cid, j.id) * 3.2), 3.5, 9.9));
  }
  const facteur = (etat, cid, j) => borne((1 + (seance(etat, cid, j, true) - 6.3) * .13) * (1 + elan(etat, cid, j.id)), .5, 1.8);
  function motiver(etat, cid, j, v) {
    const e = G(etat, cid).elan ??= {}; v = Math.round(v * 100) / 100; if (Math.abs(v) < .03) return null; e[j.id] = [v, maintenant(etat) + DUREE_ELAN];
    const p = Math.round(Math.abs(v) * 100), n = virgule(un(Math.abs(v) * NOTE_ELAN)), s = v > 0 ? '+' : '−';
    return { s: Math.sign(v), t: `${v > 0 ? 'Il va s’entraîner plus dur' : 'Il va lever le pied à l’entraînement'} : ${j.age < 30 && j.pot > j.note ? `progression ${s}${p} % et ` : ''}note du jour ${s}${n} pendant environ quatre semaines.` };
  }

  /* ----- Sujets ----- */
  const paroles = (etat, cid, id) => G(etat, cid).paroles?.[id] || [];
  const depuis = (etat, cid, id, sujet) => { const l = paroles(etat, cid, id).filter(p => p[1] === sujet); return l.length ? maintenant(etat) - l[l.length - 1][0] : 99; };
  const compte = (etat, cid, id, sens) => paroles(etat, cid, id).filter(p => p[3] === sens && p[0] > maintenant(etat) - 8).length;
  const promesse = (etat, cid, id, k) => (G(etat, cid).promesses || []).find(p => p.id === id && (!k || p.k === k));
  function derniers(etat, id) { const r = etat.recents?.[id], n = etat.notes[id]; return r?.length >= 3 ? r.reduce((a, b) => a + b, 0) / r.length : n?.[1] >= 3 ? n[0] / n[1] : null; }
  function tempsDeJeu(etat, cid, j) {
    const n = Math.max(0, ...effectif(etat, cid).map(x => etat.notes[x.id]?.[1] || 0)), a = etat.notes[j.id]?.[1] || 0, voulu = ({ 'Joueur clé': .5, Titulaire: .35, Rotation: .12 })[statut(etat, j)] || 0;
    return { n, a, manque: voulu > 0 && (n >= 6 && a / n < voulu || !!G(etat, cid).reserve?.[j.id]) };
  }
  const veutContrat = (etat, cid, j) => { const k = contrat(etat, j), s = statut(etat, j); return (s !== 'Remplaçant' && s !== 'Espoir') && (k.fin <= etat.saison && etat.creneau >= 6 || k.salaire < salaireBase(j) * .7 && j.note >= force(etat, cid) - 2); };
  // Renvoie la liste des sujets, dans l'ordre d'affichage. ok : on peut en parler. raison : pourquoi il est grisé. demande : c'est le joueur qui le réclame.
  function sujets(etat, cid, id) {
    const g = G(etat, cid), j = joueur(etat, id), t = maintenant(etat), d = g.dernier, pret = !!etat.prets[id], vu = (s, n) => depuis(etat, cid, id, s) < n, r = {};
    r.match = !d || t - d.t > 3 ? 'Aucun match récent' : d.n[id] === undefined ? 'N’a pas joué' : paroles(etat, cid, id).some(p => p[1] === 'match' && p[4] === d.k) ? 'Déjà abordé' : '';
    r.forme = derniers(etat, id) === null ? 'Pas assez de matchs' : vu('forme', 4) ? 'Déjà abordé' : '';
    r.entrainement = blesse(etat, id) ? 'Il est blessé' : vu('entrainement', 3) ? 'Déjà abordé' : '';
    r.rouge = !(t - (g.rouges?.[id] ?? -99) <= 4) ? 'Aucun carton rouge' : paroles(etat, cid, id).some(p => p[1] === 'rouge' && p[0] >= g.rouges[id]) ? 'Déjà abordé' : '';
    r.jouer = promesse(etat, cid, id, 'jouer') ? 'Promesse en cours' : blesse(etat, id) ? 'Il est blessé' : !tempsDeJeu(etat, cid, j).manque ? 'Rien à signaler' : vu('jouer', 6) ? 'Déjà abordé' : '';
    r.buts = j.poste !== 'A' ? 'Pour les attaquants' : !(g.disette?.[id] >= 4) ? 'Rien à signaler' : vu('buts', 5) ? 'Déjà abordé' : '';
    r.contrat = pret ? 'Il est en prêt' : promesse(etat, cid, id, 'contrat') ? 'Promesse en cours' : !veutContrat(etat, cid, j) ? 'Rien à signaler' : vu('contrat', 8) ? 'Déjà abordé' : '';
    r.partir = pret ? 'Il est en prêt' : g.vente[id] ? 'Déjà sur la liste' : !(moral(etat, id) < 38 || lien(etat, cid, id) <= -7) ? 'Rien à signaler' : vu('partir', 8) ? 'Déjà abordé' : '';
    r.relations = !(lien(etat, cid, id) <= -3) ? 'Rien à signaler' : vu('relations', 5) ? 'Déjà abordé' : '';
    return Object.keys(SUJETS).map(k => ({ k, nom: SUJETS[k], ok: !r[k], raison: r[k], demande: !r[k] && ['jouer', 'contrat', 'partir', 'relations'].includes(k) }));
  }
  // De -2 (mauvais) à 2 (excellent), d'après les vrais résultats du joueur dans la partie.
  function merite(etat, cid, j, sujet) {
    const v = sujet === 'match' ? G(etat, cid).dernier.n[j.id] : sujet === 'forme' ? derniers(etat, j.id) : seance(etat, cid, j), s = SEUILS[sujet];
    return { v, m: v < s[0] ? -2 : v < s[1] ? -1 : v < s[2] ? 0 : v < s[3] ? 1 : 2 };
  }

  /* ----- Avis de l'adjoint : plus il est bon, moins il se trompe ----- */
  function avis(etat, cid, id, sujet) {
    const g = G(etat, cid), j = joueur(etat, id), a = g.staff.adjoint, p = personnalite(j), q = PERSOS[p][1], loue = compte(etat, cid, id, 1);
    let texte, conseil;
    if (SEUILS[sujet]) {
      let m = merite(etat, cid, j, sujet).m; const h = fixe('avis' + id + sujet + maintenant(etat)), rate = [.3, .2, .12, .06, .02][a.niv - 1]; if (h < rate) m = borne(m + (h < rate / 2 ? 1 : -1), -2, 2);
      texte = AVIS[sujet][m + 2]; conseil = m >= 1 ? 'feliciter' : m === 0 ? 'satisfait' : q.a < 0 ? 'satisfait' : 'critiquer';
      if (m >= 1 && loue) { texte += ' Mais tu l’as déjà félicité il y a peu : un mot simple suffira.'; conseil = 'satisfait'; } else if (m < 0 && q.a < 0) texte += ' Attention, il supporte mal les critiques.';
    } else if (sujet === 'rouge') { const de = (g.nbRouges?.[id] || 1) > 1; texte = de ? 'rappelle que ce n’est pas son premier carton rouge. Le groupe attend une sanction.' : 'pense qu’un avertissement suffit pour cette fois.'; conseil = de ? 'sanctionner' : 'avertir'; }
    else if (sujet === 'jouer') { const x = tempsDeJeu(etat, cid, j); texte = `note qu’il a joué ${x.a} match${x.a > 1 ? 's' : ''} sur ${x.n}. Ne promets que si tu comptes vraiment sur lui.`; conseil = x.a / Math.max(1, x.n) < .2 && statut(etat, j) !== 'Rotation' ? 'promettre' : 'patience'; }
    else if (sujet === 'buts') { texte = `compte ${g.disette[id]} matchs sans but. ${q.a > 0 ? 'Il réagit bien quand on le pousse.' : 'Il a surtout besoin de confiance.'}`; conseil = q.a > .2 ? 'conseiller' : 'rassurer'; }
    else if (sujet === 'contrat') { const dem = demandeProlongation(etat, cid, id); texte = `estime qu’il demandera environ ${montant(dem)} par an. Une promesse non tenue le mettrait en colère.`; conseil = j.age < 32 && j.note >= force(etat, cid) - 4 ? 'promettre' : 'plustard'; }
    else if (sujet === 'partir') { const cle = ['Joueur clé', 'Titulaire'].includes(statut(etat, j)); texte = cle ? 'pense qu’il est trop important pour partir sans avoir essayé de le retenir.' : 'pense que tu peux le laisser partir sans affaiblir l’équipe.'; conseil = cle ? 'retenir' : 'vendre'; }
    else { texte = 'sent une tension entre vous deux et conseille de crever l’abcès.'; conseil = 'apaiser'; }
    return { nom: a.nom, texte, conseil };
  }

  /* ----- La réaction ----- */
  // Applique l'effet sur le moral et la confiance, et l'explique en clair.
  function conclure(etat, cid, j, d, l, effets) {
    const id = j.id, N = famille(j.nom), avant = moral(etat, id), c0 = lien(etat, cid, id), e0 = envie(etat, cid, id); d = un(d * (.9 + .2 * tirage(etat))); if (d) bouger(etat, id, d); const reel = moral(etat, id) - avant;
    lier(etat, cid, id, l || (d >= 3 ? .8 : d <= -3 ? -1 : 0)); const c = lien(etat, cid, id) - c0, e = envie(etat, cid, id);
    effets.push(Math.abs(reel) < .8 ? { s: 0, t: `Le moral de ${N} ne bouge pas.` } : { s: Math.sign(reel), t: `Le moral de ${N} ${reel > 0 ? 'monte' : 'baisse'} ${Math.abs(reel) >= 4 ? 'nettement' : 'un peu'}.` });
    if (Math.abs(c) >= .8) effets.push({ s: Math.sign(c), t: `Sa confiance en toi ${c > 0 ? 'grandit' : 'baisse'} : ${confiance(etat, cid, id).toLowerCase()}.` });
    if (e !== e0 && !G(etat, cid).vente[id]) effets.push({ s: e < e0 ? 1 : -1, t: ['Il ne pense plus à partir.', 'Il pense à quitter le club.', 'Il veut quitter le club.'][e] });
  }
  function parler(etat, cid, id, sujet, ton) {
    const j = joueur(etat, id), s = j && j.club === cid && sujets(etat, cid, id).find(x => x.k === sujet), T = TONS[sujet]?.find(x => x[0] === ton); if (!s || !s.ok || !T) return { erreur: 'Ce sujet n’est plus d’actualité.' };
    const g = G(etat, cid), t = maintenant(etat), N = famille(j.nom), q = PERSOS[personnalite(j)][1], h = tirage(etat), ecoute = .5 + q.a + (fixe('determination' + id) - .5) * .5 + lien(etat, cid, id) * .03, accepte = h < ecoute, poids = ({ Leader: 1.4, Influent: 1, Discret: .6 })[hierarchie(etat, cid, id)] * q.n;
    const textes = [], effets = [], suite = [], avant = moral(etat, id), loue = compte(etat, cid, id, 1), gronde = compte(etat, cid, id, -1); let d = 0, l = 0;
    const groupe = (n, v, f) => { const p = proches(etat, cid, j, n); if (!p.length) return; v = v * poids; for (const x of p) bouger(etat, x.id, v); effets.push({ s: Math.sign(v), t: noms(p) + ' ' + f(p.length > 1) }); };

    if (SEUILS[sujet]) {
      const m = merite(etat, cid, j, sujet).m, O = OBJET[sujet], ent = sujet === 'entrainement'; let e = 0;
      if (ton === 'feliciter') {
        if (m >= 1) {
          d = (m === 2 ? 7 : 4.5) * q.e; e = m === 2 ? .2 : .15;
          if (loue >= 2) { d = loue > 3 ? -1.5 : 0; e = 0; textes.push(`${N} écoute poliment tes félicitations pour ${O}.`, 'À force d’entendre les mêmes compliments, il n’y fait plus vraiment attention.'); }
          else { textes.push(`${N} apprécie tes félicitations pour ${O}.`, SUITE[sujet]); if (loue) { d *= .4; e *= .4; textes.push('Il ajoute en souriant que tes compliments commencent à se répéter.'); } suite.push(() => groupe(loue ? 1 : 2, 1.3, p => p ? `trouvent que ${N} mérite cette reconnaissance.` : `trouve que ${N} mérite cette reconnaissance.`)); }
        } else if (m === 0) { d = .5; textes.push(`${N} te remercie, mais il pense avoir simplement fait son travail.`); }
        else { d = (m === -1 ? -2.5 : -5) * (q.a > .2 ? 1.4 : 1); e = -.1; textes.push(`${N} ne comprend pas tes félicitations pour ${O}.`, 'Il sait qu’il peut faire bien mieux et attend que tu sois plus exigeant avec lui.'); if (m === -2) suite.push(() => groupe(2, -.8, p => p ? 'trouvent ce compliment étrange.' : 'trouve ce compliment étrange.')); }
      } else if (ton === 'satisfait') {
        if (m === 2) { d = loue ? 2 : -1; textes.push(loue ? `${N} est content que tu suives ${O} de près.` : `${N} espérait un peu plus qu’un simple mot sur ${O}.`); }
        else if (m >= 0) { d = 2.6; e = .08; textes.push(`${N} est content que tu suives ${O} de près.`, 'Il va continuer à travailler sérieusement.'); }
        else { d = m === -1 ? .4 : -2; e = m === -1 ? 0 : -.05; textes.push(`${N} est surpris que ${O} te convienne${sujet === 'forme' ? 'nt' : ''}.`, m === -1 ? 'Il sait qu’il doit faire mieux, et il apprécie que tu ne l’accables pas.' : 'Il se demande si tu attends vraiment quelque chose de lui.'); }
      } else if (m >= 0) {
        d = (m === 0 ? -3 : m === 1 ? -6.5 : -9) * q.c - gronde * 1.5; e = m === 0 ? -.08 : -.2; l = -1;
        textes.push(m === 0 ? `${N} trouve tes critiques sur ${O} un peu sévères.` : `${N} est vexé par tes critiques sur ${O}.`, m === 0 ? 'Il pensait avoir fait ce qu’il fallait.' : 'Il estime avoir été bon et ne comprend pas ce que tu lui reproches.');
        if (m >= 1) suite.push(() => groupe(3, -1.6, p => p ? 'ne comprennent pas tes reproches.' : 'ne comprend pas tes reproches.'));
      } else if (gronde >= 2) { d = -4 * q.c; e = -.1; l = -1; textes.push(`${N} n’écoute plus vraiment tes critiques sur ${O}.`, 'Il a l’impression que tu es toujours sur son dos.'); }
      else if (accepte) { d = (m === -1 ? 2 : 3.5) * (gronde ? .4 : 1); e = (m === -1 ? .22 : .3) * (gronde ? .5 : 1) * (q.a > .2 ? 1.2 : 1); l = .5; textes.push(`${N} accepte tes critiques sur ${O}.`, 'Il reconnaît qu’il doit faire mieux et promet de réagir.'); }
      else { d = (m === -1 ? -5 : -3.5) * q.c; e = -.12; textes.push(`${N} prend mal tes critiques sur ${O}.`, 'Il sait qu’il n’est pas à son niveau, mais il aurait préféré du soutien.'); }
      if (ent && e) suite.unshift(() => { const x = motiver(etat, cid, j, e); if (x) effets.push(x); });
    } else if (sujet === 'rouge') {
      if (ton === 'comprendre') { d = 3 * q.e; textes.push(`${N} te remercie de le soutenir après son carton rouge.`); if ((g.nbRouges?.[id] || 1) > 1) { textes.push('Ses coéquipiers, eux, commencent à trouver que cela fait beaucoup.'); suite.push(() => groupe(3, -1.2, () => 'attendaient plus de fermeté.')); } }
      else if (ton === 'avertir') { d = q.a < -.3 ? -2 : -.3; l = .5; textes.push(`${N} hoche la tête. Il a compris que cela ne doit pas se reproduire.`); }
      else { const a = Math.max(1, Math.round(contrat(etat, j).salaire / 52)); compter(etat, cid, 'Amendes', a); noter(etat, cid, 'Amende de ' + j.nom, a); d = (q.a > .2 ? -2.5 : -5) * q.c; l = -1; textes.push(`${N} paie une semaine de salaire, soit ${montant(a)}.`, q.a > .2 ? 'Il n’est pas ravi, mais il trouve la sanction normale.' : 'Il trouve la sanction trop dure.'); g.cohesion = borne(g.cohesion + 1, 10, 100); suite.push(() => effets.push({ s: 1, t: 'Le groupe voit que les règles sont les mêmes pour tout le monde. La cohésion monte un peu.' })); }
    } else if (sujet === 'jouer') {
      if (ton === 'promettre') { d = 8 * q.e; l = 1; (g.promesses ??= []).push({ id, k: 'jouer', t, n: 0, m: 0 }); textes.push(`${N} est ravi et compte sur toi.`, 'Il s’attend à jouer au moins trois des six prochains matchs. S’il ne joue pas, il t’en voudra.'); suite.push(() => effets.push({ s: 0, t: 'Promesse : trois matchs joués sur les six prochains.' })); }
      else if (ton === 'patience') { const ok = h < ecoute + (j.age <= 21 ? .25 : 0) - (personnalite(j) === 'ambitieux' ? .45 : 0); d = ok ? 2 : -4; textes.push(ok ? `${N} comprend. Il va continuer à travailler en attendant sa chance.` : `${N} dit qu’il a déjà assez attendu.`); if (ok) suite.push(() => { const x = motiver(etat, cid, j, .12); if (x) effets.push(x); }); }
      else { d = -9 * q.c; l = -2; textes.push(`${N} est très déçu.`, 'Il va réfléchir à son avenir au club.'); }
    } else if (sujet === 'buts') {
      if (ton === 'rassurer') { d = (loue ? 2 : 5) * q.e; textes.push(`${N} avait besoin de l’entendre.`, 'Il sait maintenant que tu lui fais confiance, même sans marquer.'); }
      else if (ton === 'conseiller') { d = 2; textes.push(`${N} est d’accord pour rester après les séances et travailler devant le but.`); suite.push(() => { const x = motiver(etat, cid, j, .2); if (x) effets.push(x); }); }
      else if (accepte) { d = 3; textes.push(`${N} encaisse et promet de répondre sur le terrain.`); }
      else { d = -6 * q.c; l = -1; textes.push(`${N} vit mal cette période, et tes reproches n’arrangent rien.`); }
    } else if (sujet === 'contrat') {
      if (ton === 'promettre') { d = 7 * q.e; l = 1; const k = contrat(etat, j); (g.promesses ??= []).push({ id, k: 'contrat', t, fin: t + 8, c: k.fin, sal: k.salaire }); textes.push(`${N} est soulagé et attend ta proposition.`, 'Offre-lui un nouveau contrat dans les six prochaines semaines, sinon il se sentira trahi.'); suite.push(() => effets.push({ s: 0, t: 'Promesse : un nouveau contrat avant six semaines.' })); }
      else if (ton === 'plustard') { const ok = lien(etat, cid, id) >= 0 && contrat(etat, j).fin > etat.saison || accepte; d = ok ? 0 : -3; textes.push(ok ? `${N} accepte d’attendre un peu.` : `${N} a l’impression que tu gagnes du temps.`); }
      else { d = -8 * q.c; l = -2; textes.push(`${N} est vexé.`, 'Il pense que le club ne reconnaît pas ce qu’il apporte.'); }
    } else if (sujet === 'partir') {
      if (ton === 'retenir') { const ok = h < .4 + lien(etat, cid, id) * .05 + (avant - 30) * .006 + (force(etat, cid) >= j.note - 3 ? .15 : 0); d = ok ? 12 : -2; l = ok ? 3 : 0; textes.push(ok ? `${N} accepte de rester et de repartir du bon pied.` : `${N} t’a écouté, mais il veut toujours partir.`); }
      else if (ton === 'vendre') { d = 6; l = 2; const r = mettreEnVente(etat, cid, id, true); textes.push(`${N} apprécie ta franchise.`, 'Il restera professionnel jusqu’à son départ.'); suite.push(() => effets.push({ s: 0, t: 'Il est maintenant sur la liste des transferts. ' + (r || '') })); }
      else { d = -9 * q.c; l = -3; textes.push(`${N} quitte ton bureau en colère.`); suite.push(() => groupe(2, -1.2, p => p ? 'prennent son parti.' : 'prend son parti.')); }
    } else {
      if (ton === 'apaiser') { const ok = h < .7 + q.a * .4; d = ok ? 5 : 0; l = ok ? -lien(etat, cid, id) : 1; textes.push(ok ? `${N} te serre la main. L’affaire est close.` : `${N} reste méfiant, mais il a apprécié le geste.`); }
      else if (ton === 'avancer') { d = .5; l = 2; textes.push(`${N} est d’accord pour repartir sur de bonnes bases.`); }
      else { d = -3 * q.c; l = -1; textes.push(`${N} n’a rien ajouté. La tension reste la même.`); }
    }

    conclure(etat, cid, j, d, l, effets); for (const f of suite) f();
    const P = (g.paroles ??= {})[id] = paroles(etat, cid, id).filter(p => p[0] > t - 20).slice(-7); P.push([t, sujet, ton, T[2], sujet === 'match' ? g.dernier.k : 0]);
    return { textes, effets, avant, apres: moral(etat, id), ton: T[1] };
  }

  // Tout ce qu'affiche la carte du joueur pendant la discussion.
  function carte(etat, cid, id) {
    const j = joueur(etat, id), p = promesse(etat, cid, id);
    return { recents: etat.recents?.[id] || [], matchs: etat.notes[id]?.[1] || 0, statut: G(etat, cid).reserve?.[id] ? 'Réserve' : statut(etat, j), confiance: confiance(etat, cid, id), envie: envie(etat, cid, id), personnalite: PERSOS[personnalite(j)][0], hierarchie: hierarchie(etat, cid, id), groupe: social(j), place: o.clans?.()?.place(etat, cid, id) || null, seance: seance(etat, cid, j), elan: elan(etat, cid, id), promesse: p ? p.k === 'jouer' ? `Jouer 3 matchs sur 6 : ${p.n} joué${p.n > 1 ? 's' : ''}, ${Math.max(0, 6 - p.m)} à venir` : p.k === 'resultats' ? `Gagner 2 matchs sur 5 : ${p.n} gagné${p.n > 1 ? 's' : ''}, ${Math.max(0, 5 - p.m)} à venir` : 'Nouveau contrat à lui offrir' : '' };
  }

  /* ----- Suivi au fil des matchs et des dates ----- */
  function apresMatch(etat, cid, m, cp, notes) {
    const g = G(etat, cid), t = maintenant(etat), adv = cp === m.dom ? m.ext : m.dom, gagne = cp.buts > adv.buts || !!m.tab && (m.tab[0] > m.tab[1]) === (cp === m.dom), r = gagne ? 1 : cp.buts === adv.buts && !m.tab ? 0 : -1, buteurs = new Set(m.evenements.filter(e => e.type === 'but').map(e => e.joueur)), joue = new Set([...cp.onze, ...cp.sortis, ...cp.exclus].filter(Boolean)), n = {};
    for (const id of joue) { if (notes[id]) n[id] = un(notes[id]); if (joueur(etat, id)?.poste === 'A') { const q = g.disette ??= {}; if (buteurs.has(id)) delete q[id]; else q[id] = (q[id] || 0) + 1; } }
    g.serie = [...(g.serie || []), r].slice(-5); g.dernier = { k: (g.dernier?.k || 0) + 1, t, n }; for (const id of cp.exclus) { (g.rouges ??= {})[id] = t; (g.nbRouges ??= {})[id] = (g.nbRouges[id] || 0) + 1; }
    for (const p of (g.promesses || []).slice()) if (p.k === 'jouer') { if (joue.has(p.id)) p.n++; else if (blesse(etat, p.id) || suspendu(etat, p.id)) continue; p.m++; if (p.n >= 3) tenir(etat, cid, p, true); else if (p.m >= 6 || p.n + 6 - p.m < 3) tenir(etat, cid, p, false); }
      else if (p.k === 'resultats') { p.m++; if (gagne) p.n++; if (p.n >= 2) tenir(etat, cid, p, true); else if (p.n + 5 - p.m < 2) tenir(etat, cid, p, false); }
  }
  function tenir(etat, cid, p, ok) {
    const g = G(etat, cid), j = joueur(etat, p.id), res = p.k === 'resultats'; g.promesses = g.promesses.filter(x => x !== p); if (!j || j.club !== cid) return;
    bouger(etat, p.id, ok ? 5 : res ? -7 : -14); lier(etat, cid, p.id, ok ? 2 : res ? -2 : -4); if (res) for (const x of proches(etat, cid, j, 4)) bouger(etat, x.id, ok ? 1.5 : -1.5);
    dire(etat, cid, 'joueur', ok ? `Promesse tenue pour ${j.nom}` : res ? `${j.nom} est déçu` : `${j.nom} se sent trahi`, ok ? res ? 'Les victoires sont là, comme tu l’avais dit. Le vestiaire croit en toi.' : 'Il n’a pas oublié ce que tu lui avais dit, et il t’en remercie.' : res ? 'Tu lui avais promis des victoires et elles ne sont pas venues. Le vestiaire commence à douter.' : p.k === 'jouer' ? 'Tu lui avais promis du temps de jeu. Son moral chute et il ne te fait plus confiance.' : 'Tu lui avais promis un nouveau contrat. Son moral chute et il ne te fait plus confiance.', { fiche: p.id, ...(ok ? { doux: 1 } : { sujet: 'relations' }) });
  }

  /* ----- Courrier : un joueur t'écrit, d'après sa vraie situation ----- */
  const ENTRE = 3, DELAI = 5; // trois dates au moins entre deux messages, cinq dates pour répondre
  const ordinal = n => n + (n === 1 ? 'er' : 'e');
  function situation(etat, cid) {
    const g = G(etat, cid), l = g.serie || [], C = c.classement(etat, c.ligueDe(etat, cid)), i = C.findIndex(x => x.club === cid), but = c.objectif(etat, cid), v = l.filter(r => r > 0).length, p = l.filter(r => r < 0).length, w = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;
    return { l, points: v * 3 + l.length - v - p, serie: p > 2 && p === l.length ? `${p} défaites de suite` : v > 2 && v === l.length ? `${v} victoires de suite` : p > v ? `${w(p, 'défaite')} sur les ${l.length} derniers matchs` : v ? `${w(v, 'victoire')} sur les ${l.length} derniers matchs` : `aucune victoire sur les ${l.length} derniers matchs`, rang: ordinal(i + 1), place: i + 1, joues: C[i]?.j || 0, objectif: but, but: c.nomObjectif(etat, cid, but) };
  }
  function envies(etat, cid) {
    const g = G(etat, cid), t = maintenant(etat), vus = g.courrier?.v || {}, themes = g.courrier?.k || {}, S = situation(etat, cid), o = ordre(etat, cid), l = [], ajoute = (j, k, s, p) => { if (t - (themes[k + s] ?? -99) >= 6) l.push([j, k, s, p]); };
    const mal = S.l.length >= 4 && S.points <= S.l.length || S.joues >= 8 && S.place > S.objectif + 4, bien = S.l.length >= 5 && S.points >= 10;
    for (const j of effectif(etat, cid)) {
      if (t - (vus[j.id] ?? -99) < 12 || (g.promesses || []).some(p => p.id === j.id)) continue; const ok = new Set(sujets(etat, cid, j.id).filter(s => s.ok).map(s => s.k)), m = moral(etat, j.id), f = derniers(etat, j.id), r = o.indexOf(j.id), n = etat.notes[j.id]?.[1] || 0, st = statut(etat, j);
      if (ok.has('partir')) ajoute(j, 'partir', -1, 5); else if (m < 56) ajoute(j, 'bonheur', -1, 4);
      if (ok.has('jouer')) ajoute(j, 'temps', -1, 2.5); if (ok.has('contrat')) ajoute(j, 'contrat', -1, 1);
      if (mal && r < 8) ajoute(j, 'resultats', -1, 4); if (bien && r < 10) ajoute(j, 'resultats', 1, 2);
      if (n >= 3 && f !== null && f < 6 || g.disette?.[j.id] >= 5) ajoute(j, 'confiance', -1, 2.5); if (n >= 4 && f >= 6.95) ajoute(j, 'confiance', 1, 2);
      if (n >= 4 && ['Rotation', 'Espoir', 'Remplaçant'].includes(st) && etat.recents?.[j.id]?.length >= 4 && m >= 60) ajoute(j, 'temps', 1, 1); if (m >= 88) ajoute(j, 'bonheur', 1, 1);
    }
    return { l, S };
  }
  function ecrire(etat, cid, j, k, s, S) {
    const g = G(etat, cid), t = maintenant(etat), x = tempsDeJeu(etat, cid, j), n = derniers(etat, j.id), L = LETTRES[k][s > 0 ? 'haut' : 'bas'], v = { ...S, a: x.a, n: x.n, reserve: !!g.reserve?.[j.id], note: virgule((n ?? 6).toFixed(1)), sans: g.disette?.[j.id] || 0, court: contrat(etat, j).fin <= etat.saison };
    const textes = k === 'resultats' ? L[1].filter((_, i) => s > 0 ? i !== 1 || S.place <= S.objectif : i === 1 ? S.joues > 3 && S.place > S.objectif : S.points <= S.l.length) : L[1], C = g.courrier ??= { v: {}, k: {} }; C.t = t; C.v[j.id] = t; C.k[k + s] = t; for (const id in C.v) if (t - C.v[id] > 20) delete C.v[id];
    dire(etat, cid, 'joueur', `${j.nom} ${L[0]}`, textes[Math.floor(tirage(etat) * textes.length)](v), { fiche: j.id, lettre: [k, s], t, ...(s > 0 ? { doux: 1 } : {}) });
  }
  function bienvenue(etat, cid) { const g = G(etat, cid), j = g.capitaine && joueur(etat, g.capitaine); if (j) ecrire(etat, cid, j, 'bienvenue', 1, { l: [], points: 0 }); }
  // Réponse à une lettre. Temps de jeu, contrat et départ suivent exactement les règles de la discussion.
  function repondre(etat, cid, n, cle) {
    const g = G(etat, cid), m = g.messages.find(m => m.n === n), R = m?.lettre && reponsesDe(m.lettre).find(r => r[0] === cle); if (!R || m.rep) return { erreur: 'Tu as déjà répondu.' };
    const j = joueur(etat, m.fiche); if (!j || j.club !== cid) return { erreur: 'Ce joueur n’est plus au club.' };
    const [k, s] = m.lettre, id = j.id, N = famille(j.nom), nom = personnalite(j), q = PERSOS[nom][1], tenace = q.a > .2, accepte = tirage(etat) < .5 + q.a + lien(etat, cid, id) * .03, poids = ({ Leader: 1.4, Influent: 1, Discret: .6 })[hierarchie(etat, cid, id)] * q.n, effets = [], suite = []; let x;
    const groupe = (n, v, f) => suite.push(() => { const p = proches(etat, cid, j, n); if (!p.length) return; for (const y of p) bouger(etat, y.id, v * poids); effets.push({ s: Math.sign(v), t: noms(p) + ' ' + f(p.length > 1) }); }), plusdur = v => suite.push(() => { const e = motiver(etat, cid, j, v); if (e) effets.push(e); });
    if (SUJET_DE[k] && s < 0) { x = parler(etat, cid, id, SUJET_DE[k], cle); if (x.erreur) x = { textes: [`${N} te remercie de ta réponse. Le problème est déjà réglé.`], effets: [] }; }
    else {
      const [d, l, ...textes] = ({
        'resultats-': { promettre: () => { (g.promesses ??= []).push({ id, k: 'resultats', t: maintenant(etat), n: 0, m: 0 }); groupe(3, 1.2, p => p ? 'reprennent confiance.' : 'reprend confiance.'); suite.push(() => effets.push({ s: 0, t: 'Promesse : deux victoires sur les cinq prochains matchs.' })); return [5 * q.e, .5, `${N} a envie de te croire.`, 'Il passe le message dans le vestiaire. Le groupe attend maintenant des victoires.']; },
          soutenir: () => { plusdur(.08); return [3, .3, `${N} repart rassuré et se remet au travail.`]; },
          exiger: () => { if (tenace || accepte) { plusdur(.2); return [1.5, .3, `${N} aime ton exigence. Il promet d’en faire plus.`]; } groupe(2, -1, p => p ? 'prennent aussi la remarque pour eux.' : 'prend aussi la remarque pour lui.'); return [-4 * q.c, -1, `${N} trouve que tu rejettes la faute sur les joueurs.`]; } },
        'resultats+': { feliciter: () => { groupe(3, 1.2, p => p ? 'sont fiers de tes mots.' : 'est fier de tes mots.'); return [3 * q.e, .5, `${N} partage ton message avec tout le groupe.`]; }, calmer: () => { plusdur(.12); return [.5, 0, `${N} est d’accord. Il reste concentré.`]; },
          exiger: () => { if (tenace) { plusdur(.2); return [1.5, .5, `${N} adore ton ambition.`]; } return [-2 * q.c, 0, `${N} aurait aimé profiter un peu du moment.`]; } },
        'temps+': { confiance: () => { plusdur(.1); return [4 * q.e, .8, `${N} est fier de lire ça.`]; }, continuer: () => { plusdur(.12); return [1.5, .3, `${N} garde le même sérieux.`]; }, prevenir: () => { if (tenace) { plusdur(.2); return [0, 0, `${N} prend ta réponse comme un défi.`]; } return [-3 * q.c, -.5, `${N} se demande s’il va garder sa place.`]; } },
        'bonheur-': { ecouter: () => [6 * q.e, 1.5, `${N} se confie longuement dans ton bureau.`, 'Il ressort plus léger. Il se sent écouté.'], attendre: () => [1.2, 0, `${N} te remercie, sans être vraiment rassuré.`], secouer: () => { if (accepte) { plusdur(.12); return [1, 0, `${N} comprend le message et se remet au travail.`]; } return [-5 * q.c, -2, `${N} se sent incompris.`]; } },
        'bonheur+': { merci: () => [2, 1, `${N} garde le sourire toute la journée.`], aider: () => { plusdur(.15); return [1, .8, `${N} est impatient de commencer.`]; }, calmer: () => { if (tenace) { plusdur(.15); return [0, 0, `${N} hoche la tête : il n’avait pas l’intention de se relâcher.`]; } return [-2 * q.c, -.3, `${N} est un peu déçu par ta réponse.`]; } },
        'confiance-': { croire: () => [(compte(etat, cid, id, 1) > 1 ? 2.5 : 6) * q.e, 1, `${N} avait besoin de ces mots.`, 'Il sait que tu restes derrière lui.'], travailler: () => { plusdur(.22); return [2, .5, `${N} est d’accord pour rester après les séances.`]; }, secouer: () => { if (accepte) { plusdur(.25); return [2.5, 0, `${N} est piqué au vif. Il veut te répondre sur le terrain.`]; } return [-6 * q.c, -1, `${N} perd encore un peu plus confiance.`]; } },
        'confiance+': { compter: () => { plusdur(.1); return [3 * q.e, .5, `${N} est prêt à prendre ses responsabilités.`]; }, humble: () => { plusdur(.08); return nom === 'fier' ? [-2.5, -.3, `${N} n’aime pas beaucoup la leçon de modestie.`] : [.5, 0, `${N} est d’accord avec toi. Il ne s’enflamme pas.`]; }, plus: () => { if (tenace) { plusdur(.2); return [1, .3, `${N} n’attendait que ça.`]; } return [-2 * q.c, 0, `${N} pensait déjà en faire beaucoup.`]; } },
        'bienvenue+': { gagner: () => { groupe(6, 1.5, p => p ? 'veulent la même chose que toi.' : 'veut la même chose que toi.'); return [2, 1, `${N} sourit : c’est exactement ce qu’il voulait entendre.`]; }, travail: () => { plusdur(.12); groupe(6, .8, p => p ? 'se mettent au travail.' : 'se met au travail.'); return [1, 1, `${N} promet que tout le monde sera à l’heure.`]; }, groupe: () => { g.cohesion = borne(g.cohesion + 3, 10, 100); suite.push(() => effets.push({ s: 1, t: 'La cohésion du groupe monte un peu.' })); return [2, 1.5, `${N} est touché. Il organise un repas avec toute l’équipe.`]; } },
      })[k + (s > 0 ? '+' : '-')][cle]();
      conclure(etat, cid, j, d, l, effets); for (const f of suite) f(); x = { textes, effets }; const P = (g.paroles ??= {})[id] = paroles(etat, cid, id).slice(-7); P.push([maintenant(etat), 'lettre', cle, R[2], 0]);
    }
    m.rep = cle; m.lu = 1; m.retour = x.textes; m.effets = x.effets.map(e => [e.s, e.t]); return x;
  }
  function evenements(etat, cid) {
    const g = G(etat, cid), t = maintenant(etat);
    for (const id in g.elan || {}) if (g.elan[id][1] <= t) delete g.elan[id];
    for (const p of (g.promesses || []).slice()) { const j = joueur(etat, p.id); if (!j || j.club !== cid) { g.promesses = g.promesses.filter(x => x !== p); continue; } if (p.k !== 'contrat') continue; const k = contrat(etat, j); if (p.fait || k.fin > p.c || k.salaire > p.sal) tenir(etat, cid, p, true); else if (t >= p.fin) tenir(etat, cid, p, false); }
    // Une lettre laissée sans réponse finit par vexer celui qui s'inquiétait.
    for (const m of g.messages) if (m.lettre && !m.rep && t - m.t > DELAI) { m.rep = '-'; const j = joueur(etat, m.fiche); if (m.lettre[1] < 0 && j?.club === cid) { bouger(etat, j.id, -3); lier(etat, cid, j.id, -1); m.retour = [`${famille(j.nom)} n’a pas eu de réponse. Il se sent ignoré.`]; m.effets = [[-1, 'Son moral et sa confiance en toi baissent un peu.']]; } }
    if (t - (g.courrier?.t ?? -9) < ENTRE) return; const { l, S } = envies(etat, cid), bas = l.filter(x => x[2] < 0), choix = bas.length && tirage(etat) < .75 ? bas : l.filter(x => x[2] > 0); if (!choix.length || choix !== bas && tirage(etat) < .55) return;
    // D'abord le thème, puis le joueur : dix remplaçants déçus ne cachent pas les autres sujets.
    const themes = [...new Map(choix.map(x => [x[1], x[3]]))]; let h = tirage(etat) * themes.reduce((a, x) => a + x[1], 0); const k = (themes.find(x => (h -= x[1]) <= 0) || themes[0])[0], qui = choix.filter(x => x[1] === k); ecrire(etat, cid, qui[Math.floor(tirage(etat) * qui.length)][0], k, qui[0][2], S);
  }
  function nouvelleSaison(etat, cid) { const g = G(etat, cid); for (const k of ['dernier', 'rouges', 'nbRouges', 'disette', 'promesses', 'elan', 'serie', 'courrier']) delete g[k]; const la = new Set(effectif(etat, cid).map(j => j.id)); for (const k of ['paroles', 'lien']) for (const id in g[k] || {}) if (!la.has(id)) delete g[k][id]; }
  function oublier(g, id) { for (const k of ['paroles', 'lien', 'elan', 'rouges', 'nbRouges', 'disette']) if (g[k]) delete g[k][id]; if (g.promesses) g.promesses = g.promesses.filter(p => p.id !== id); for (const m of g.messages) if (m.lettre && m.fiche === id && !m.rep) m.rep = '-'; }
  return { SUJETS, TONS, lier, sujets, avis, parler, carte, seance, elan, facteur, merite, envie, confiance, hierarchie, ordre, social, personnalite, reponsesDe, repondre, envies, ecrire, bienvenue, situation, apresMatch, evenements, nouvelleSaison, oublier };
};
Object.assign(racine.Discussions, { SUJETS, TONS, LETTRES, NOTE_ELAN });
})(typeof globalThis !== 'undefined' ? globalThis : window);
