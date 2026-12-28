/* Agents des joueurs : leurs demandes, la négociation d'un contrat en quelques échanges, les primes, les clauses de départ et les joueurs qu'ils proposent.
   Règles seulement, aucun affichage. Rien ici n'utilise le hasard du jeu : sans contrat négocié, une partie se déroule comme avant.
   Montants en milliers d'euros. Le salaire est annuel, l'écran le montre par mois. */
(function (racine) {
'use strict';
/* t : exigence. marge : ce qu'il demande en plus au départ. tours : sa patience. com : sa commission, en part d'une année de salaire.
   w : ce que vaut pour lui chaque avantage, comparé à un euro de salaire. */
const STYLES = {
  dur: { nom: 'Dur en affaires', aide: 'Aime les primes à la signature.', conseil: 'Mets plus à la signature : tu pourras baisser le salaire.', t: 1.03, marge: .05, tours: 3, com: .1, w: { sig: 1.5, per: .8, cla: 1, tps: 1 } },
  proche: { nom: 'Proche de ses joueurs', aide: 'Veut voir ses joueurs sur le terrain.', conseil: 'Promets du temps de jeu : tu pourras baisser le salaire.', t: 1, marge: .04, tours: 3, com: .06, w: { sig: 1, per: .8, cla: 1, tps: 2.4 } },
  ambitieux: { nom: 'Ambitieux', aide: 'Veut une clause de départ.', conseil: 'Accepte une clause : tu pourras baisser le salaire.', t: 1, marge: .045, tours: 3, com: .08, w: { sig: 1, per: 1, cla: 2.4, tps: 1 } },
  arrangeant: { nom: 'Arrangeant', aide: 'Cherche un accord rapide.', conseil: 'Fais une offre juste et ce sera vite signé.', t: .98, marge: .02, tours: 4, com: .04, w: { sig: 1.1, per: .8, cla: 1, tps: 1.2 } },
};
const AVIS = ['L’agent va se vexer', 'Peu de chances', 'Une chance sur deux', 'Bonnes chances', 'L’agent dira oui'];
const LIENS = [[75, 'Excellente'], [60, 'Bonne'], [42, 'Correcte'], [25, 'Tendue'], [0, 'Mauvaise']];
const DELAI = 4, ENTRE = 6, PAUSE = 4, ACCORD = 6, SUITE = 6; // en dates de match : réponse, écart entre deux messages, agent fâché, accord entre clubs, négociation laissée en plan
const TITULAIRES = { G: 1, D: 4, M: 3, A: 3 }, ATTENDUS = { G: 10, D: 10, M: 4, A: 10 }; // matchs sans but encaissé ou buts attendus sur une saison
/* Ce que dit l'agent. */
const MOTS = {
  prolonge: { dur: ['Mon joueur vaut cher, et vous le savez. Voilà ce qu’il nous faut.', 'D’autres clubs paient mieux. Il va falloir faire un effort.'], proche: ['Il se sent bien ici. Ce qui compte pour lui, c’est de jouer.', 'Parlons de sa place dans l’équipe, puis de son contrat.'], ambitieux: ['Il aime ce club, mais il veut pouvoir partir si un géant l’appelle.', 'Il voit loin. Son contrat doit lui laisser une porte ouverte.'], arrangeant: ['On devrait vite se mettre d’accord. Voilà notre idée.', 'Il veut rester. Trouvons quelque chose de juste.'] },
  achat: { dur: ['Plusieurs clubs le veulent. Il faudra faire un effort dès la signature.', 'Le prix du club est réglé. Le nôtre, pas encore.'], proche: ['Votre projet l’intéresse. Il veut surtout savoir s’il va jouer.', 'Il a besoin de matchs. Dites-moi ce que vous lui réservez.'], ambitieux: ['Votre club est une belle étape. Il veut pouvoir viser encore plus haut un jour.', 'Il vient pour gagner. Et il veut une clause, au cas où.'], arrangeant: ['Il a envie de venir. Faites une offre juste et on signe.', 'On ne va pas y passer la nuit. Voilà notre idée.'] },
  retenir: ['{club} a payé sa clause. Pour qu’il reste, il faut un vrai geste.', 'Sa valise est presque prête. Montrez-lui que vous tenez à lui.'],
  manque: { sal: ['Le salaire est trop bas.', 'On est encore loin sur le salaire.'], sig: ['Il manque une vraie prime à la signature.'], per: ['Il veut une prime plus forte pour ses performances.'], cla: ['Sans une bonne clause de départ, il ne signera pas.'], tps: ['Il veut être sûr de jouer.'], dur: ['Un contrat aussi court ne le rassure pas.'] },
  geste: ['Je baisse un peu ma demande.', 'Je fais un pas vers vous.'], fin: 'C’est ma dernière proposition.', vexe: 'Ce n’est pas sérieux.',
  oui: ['Marché conclu !', 'C’est d’accord, on signe !', 'Voilà une bonne affaire pour tout le monde.'], rompu: ['On s’arrête là. Rappelez-moi dans quelques semaines.', 'Je perds mon temps. On en reparlera plus tard.'],
};
racine.Agents = function (c, o) {
  const { club, effectif, joueur, moral, force, fixe, clubs, estHumain } = c, { G, maintenant, bouger, contrat, masse, montant, compter, noter, dire, valeur, salaireBase, demandeProlongation, salaireDemande, prixDemande, mercato, rangInterne, trait } = o;
  const AG = racine.AGENTS, borne = (x, a, b) => Math.max(a, Math.min(b, x)), sort = (etat, cid, quoi) => fixe(quoi + cid + maintenant(etat) + etat.saison + etat.graine), parmi = (l, h) => l[Math.min(l.length - 1, Math.floor(h * l.length))];
  // Deux chiffres qui comptent, le reste à zéro : 1 337 devient 1 300.
  const joli = x => { if (x < 1) return x > 0 ? 1 : 0; const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(x)) - 1)), q = p * (x / p >= 50 ? 5 : x / p >= 20 ? 2 : 1); return Math.round(x / q) * q; };
  const palier = x => { const p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1)))), m = x / p; return Math.max(1, (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p); };

  /* ----- Les agents, et ce qu'ils pensent de toi ----- */
  const agentDe = j => { const i = Math.floor(fixe('agent' + j.id) * AG.length), a = AG[i]; return { i, nom: a[0], style: a[1], f: !!a[2] }; };
  const chef = (etat, cid) => etat.entraineurs.find(e => e.club === cid);
  // La relation suit l'entraîneur, même s'il change de club : 0 à 100, 50 au départ.
  const relation = (etat, cid, i) => chef(etat, cid)?.agents?.[i] ?? 50;
  const motRelation = v => LIENS.find(x => v >= x[0])[1];
  function lier(etat, cid, i, d) { const e = chef(etat, cid); if (e && d) (e.agents ??= {})[i] = Math.round(borne(relation(etat, cid, i) + d, 0, 100)); }

  /* ----- Clauses de départ ----- */
  // Dans les autres clubs : tous les joueurs du championnat d'Espagne en ont une, comme c'est l'usage là-bas, et un joueur sur cinq ailleurs. Montants inventés.
  function clause(etat, j) {
    if (!j || etat.prets[j.id]) return 0; if (estHumain(etat, j.club)) return etat.contrats[j.id]?.[2]?.cla || 0; if (j.espoir || !j.club) return 0;
    const liga = club(j.club).championnat === 'liga'; if (!liga && fixe('clause' + j.id) > .2) return 0;
    return joli(valeur(j) * (liga ? 1.7 + 1.5 * fixe('montant' + j.id) + (rangInterne(etat, j) < 4 ? .9 : 0) : 1.2 + .7 * fixe('montant' + j.id)));
  }
  const CLAUSES = [1.15, 1.3, 1.5, 1.75, 2, 2.5, 3], plusEnPlus = r => .06 * Math.exp(-1.15 * (r - 1)); // plus la clause est basse, plus elle vaut pour l'agent

  /* ----- La table de négociation -----
     n : k prolonge, achat ou retenir ; T ce qui suffit à l'agent, en salaire annuel équivalent ; V ce qu'il demande ; n essais restants sur N ;
     i durée voulue ; a et b durées possibles ; u le temps de jeu compte ; e buts ou matchs sans encaisser attendus ; v valeur du joueur ; p prime de performance demandée. */
  const dureeMax = a => a >= 35 ? 1 : a >= 33 ? 2 : 5, dureeVoulue = a => a >= 35 ? 1 : a >= 33 ? 2 : a >= 30 ? 3 : 4;
  const dureeMin = (etat, j) => Math.max(1, contrat(etat, j).fin - etat.saison);
  // Une promesse de temps de jeu n'a de valeur que s'il n'est pas déjà parmi les meilleurs à son poste.
  const doute = (etat, cid, j) => !(G(etat, cid).promesses || []).some(p => p.id === j.id && p.k === 'jouer') && effectif(etat, cid).filter(x => x.id !== j.id && x.poste === j.poste && x.note >= j.note).length >= TITULAIRES[j.poste];
  // Ce qui empêche de s'asseoir à la table, en une phrase, ou rien.
  function empeche(etat, cid, id, k) {
    const g = G(etat, cid), j = joueur(etat, id), t = maintenant(etat); if (!j) return 'Ce joueur n’est plus là.';
    if (k === 'achat') { const a = accord(etat, cid, id); if (!a) return 'Trouve d’abord un accord avec son club.'; const non = o.empecheAchat(etat, cid, j); if (non) return non; }
    else {
      if (j.club !== cid) return 'Ce joueur n’est plus au club.'; if (etat.prets[id]) return 'Ce joueur est en prêt.';
      if (k !== 'retenir' && etat.contrats[id]?.[2]?.d === etat.saison) return 'Il a signé cette saison. Reparle à son agent la saison prochaine.';
      if (dureeMin(etat, j) > dureeMax(j.age)) return 'Son contrat va déjà assez loin.';
      if (k === 'retenir' && moral(etat, id) < 45) return 'Il a déjà fait son choix et ne veut plus discuter.';
    }
    if ((g.brouille?.[id] ?? -1) > t) return 'Son agent ne veut pas te parler avant environ deux semaines.';
    return '';
  }
  const sorte = (etat, cid, id) => { const j = joueur(etat, id); return j?.club !== cid ? 'achat' : G(etat, cid).paye?.id === id ? 'retenir' : 'prolonge'; };
  function accord(etat, cid, id) { const g = G(etat, cid), a = g.accords?.[id], j = a && joueur(etat, id); return a && mercato(etat) && maintenant(etat) <= a.fin && j?.club === a.de ? a : null; }
  function accorder(etat, cid, id, prix) { const j = joueur(etat, id); return (G(etat, cid).accords ??= {})[id] = { prix, de: j.club, fin: maintenant(etat) + ACCORD }; }
  function ouvrir(etat, cid, id) {
    const k = sorte(etat, cid, id), g = G(etat, cid), non = empeche(etat, cid, id, k); if (non) return { erreur: non };
    const deja = g.nego?.[id]; if (deja && deja.k === k && (k !== 'achat' || deja.prix === accord(etat, cid, id).prix)) return { n: deja };
    const j = joueur(etat, id), a = agentDe(j), S = STYLES[a.style], r = relation(etat, cid, a.i), h = sort(etat, cid, 'table' + id), nego = trait(etat, cid, 'negociateur');
    // un joueur encore jeune ne prolonge pas pour gagner moins
    const T = Math.round(Math.max((k === 'achat' ? salaireDemande(etat, cid, j) : demandeProlongation(etat, cid, id) * (k === 'retenir' ? 1.15 : 1)) * S.t * (1 - (r - 50) * .0012), k !== 'achat' && j.age < 31 ? contrat(etat, j).salaire * 1.02 : 0)), b = dureeMax(j.age), min = k === 'achat' ? 1 : dureeMin(etat, j), N = Math.max(2, S.tours + (r >= 70) - (r < 25) - (k === 'retenir') + (nego >= 3));
    const n = { k, T, V: Math.round(T * (1 + S.marge * (.8 + .8 * h))), n: N, N, i: borne(dureeVoulue(j.age), min, b), a: min, b, u: doute(etat, cid, j) ? 1 : 0, e: ATTENDUS[j.poste], v: valeur(j), p: a.style !== 'arrangeant' && fixe('prime' + id + etat.saison) < .5 ? joli(T * .03 / ATTENDUS[j.poste]) : 0, t: maintenant(etat) };
    if (k === 'achat') n.prix = accord(etat, cid, id).prix; (g.nego ??= {})[id] = n; return { n, neuf: true };
  }
  const table = (etat, cid, id) => G(etat, cid).nego?.[id];

  /* ----- Ce que vaut une offre pour l'agent -----
     x : sal, dur, sig (prime à la signature), per (par but ou par match sans encaisser), cla (0 = aucune), tps (temps de jeu promis). */
  function parts(n, s, x) {
    const w = STYLES[s].w, an = x.sig / x.dur, plafond = n.T * .25;
    return { sal: x.sal, sig: w.sig * Math.min(an, plafond) + .5 * Math.max(0, an - plafond), per: w.per * .8 * Math.min(x.per * n.e, n.T * .3), cla: x.cla ? w.cla * n.T * plusEnPlus(x.cla / n.v) : 0, tps: x.tps && n.u ? w.tps * n.T * .03 : 0, dur: n.T * .02 * Math.min(0, x.dur - n.i) };
  }
  const vaut = (n, s, x) => Object.values(parts(n, s, x)).reduce((a, b) => a + b, 0);
  const rond = s => s >= 240 ? Math.ceil(s / 12) * 12 : Math.ceil(s);
  // Ce qu'il demande, réparti selon son caractère. prudent : sans clause ni promesse.
  function demande(n, s, V = n.V, prudent) {
    const x = { sal: 0, dur: n.i, sig: 0, per: n.p, cla: 0, tps: 0 };
    if (s === 'dur') x.sig = joli(n.T * .07 * x.dur); if (s === 'proche') { if (n.u && !prudent) x.tps = 1; else if (!n.u) x.sig = joli(n.T * .04 * x.dur); } if (s === 'ambitieux' && !prudent) x.cla = joli(n.v * 1.5);
    x.sal = Math.max(12, rond(V - vaut(n, s, x))); return x;
  }
  // Première offre suggérée : sa demande, avec un salaire un peu plus bas.
  const premiere = (n, s) => { const d = demande(n, s); return pas(n, pas(n, d, 'sal', -1), 'sal', -1); };
  // Valeurs possibles quand on touche + ou −.
  function pas(n, x, k, d) {
    const y = { ...x }, mois = palier(n.T / 12 * .03) * 12;
    if (k === 'sal') y.sal = Math.max(12, x.sal + d * mois); else if (k === 'dur') y.dur = borne(x.dur + d, n.a, n.b);
    else if (k === 'sig') y.sig = borne(x.sig + d * palier(n.T * .08), 0, Math.round(n.T * 1.5)); else if (k === 'per') y.per = borne(x.per + d * palier(n.T * .01 * 10 / n.e), 0, Math.round(n.T * .3 / n.e * 2));
    else if (k === 'cla') { const l = [...new Set([...CLAUSES.map(r => joli(n.v * r)), x.cla])].filter(Boolean).sort((a, b) => a - b), i = x.cla ? l.indexOf(x.cla) : l.length; y.cla = l[borne(i + d, 0, l.length)] || 0; }
    else if (k === 'tps') y.tps = x.tps ? 0 : 1; return y;
  }
  function propre(n, x) { const e = v => Math.max(0, Math.round(+v || 0)); return { sal: Math.max(12, e(x.sal)), dur: borne(e(x.dur), n.a, n.b), sig: e(x.sig), per: e(x.per), cla: e(x.cla), tps: x.tps && n.u ? 1 : 0 }; }
  // Ce que ça coûte tout de suite et par an, et si le club peut payer.
  function cout(etat, cid, id, x) {
    const g = G(etat, cid), n = table(etat, cid, id), j = joueur(etat, id), com = joli(x.sal * STYLES[agentDe(j).style].com), libre = g.masseMax - masse(etat, cid) + (n.k === 'achat' ? 0 : contrat(etat, j).salaire), prix = n.prix || 0, tout = x.sig + com;
    const erreur = x.sal > libre ? libre > 12 ? `Ton budget laisse ${montant(libre / 12)} par mois au plus.` : 'Ta masse salariale est déjà pleine.' : prix > g.transferts ? `Il te reste ${montant(g.transferts)} pour les transferts.` : prix + tout > g.solde ? `La caisse du club ne peut pas payer ${montant(prix + tout)} maintenant.` : '';
    return { com, tout, prix, libre, erreur, fin: etat.saison + x.dur - (n.k === 'achat' ? 1 : 0) };
  }
  // L'avis de l'adjoint, de 0 à 4. Plus son niveau est haut, moins il se trompe.
  function avis(etat, cid, id, x) {
    const n = table(etat, cid, id), s = agentDe({ id }).style, v = vaut(n, s, x), flou = (fixe('avis' + id + n.n + n.T + n.V) - .5) * 2 * Math.max(.004, .045 - .009 * G(etat, cid).staff.adjoint.niv), r = v / n.T + flou;
    return v >= n.V ? 4 : r >= 1 ? 3 : r >= .965 ? 2 : r >= .82 ? 1 : 0;
  }
  const entree = (etat, cid, id) => { const n = table(etat, cid, id), s = agentDe({ id }).style, h = fixe('mots' + id + n.t); return (n.k === 'retenir' ? parmi(MOTS.retenir, h) : parmi(MOTS[n.k][s], h)).replace('{club}', n.k === 'retenir' ? o.nomme(G(etat, cid).paye.club) : '').replace(/^./, x => x.toUpperCase()); };
  const conseil = (n, s) => s === 'proche' && !n.u ? 'Un salaire juste et un contrat assez long suffiront.' : STYLES[s].conseil;

  // Tu proposes. Rend { signe }, { rompu } ou { texte }, sa réponse.
  function proposer(etat, cid, id, offre) {
    const n = table(etat, cid, id); if (!n) return { erreur: 'La négociation est terminée.' }; const non = empeche(etat, cid, id, n.k); if (non) return { erreur: non };
    const s = agentDe({ id }).style, x = propre(n, offre), cf = cout(etat, cid, id, x); if (cf.erreur) return { erreur: cf.erreur };
    const v = vaut(n, s, x), h = fixe('dit' + id + n.n + n.t); if (v >= n.T - 1) return signer(etat, cid, id, x);
    const vexe = v < n.T * .8; n.o = x; n.n -= vexe ? 2 : 1; if (vexe) lier(etat, cid, agentDe({ id }).i, -2); if (n.n <= 0) return rompre(etat, cid, id);
    const A = parts(n, s, demande(n, s)), B = parts(n, s, x), pire = Object.keys(A).reduce((a, k) => A[k] - B[k] > A[a] - B[a] + 1e-6 ? k : a, 'sal'), avant = n.V; n.V = Math.round(Math.max(n.T, n.V - .4 * (n.V - Math.max(v, n.T))));
    return n.dit = { texte: [vexe ? MOTS.vexe : '', parmi(MOTS.manque[pire], h), n.V < avant * .995 && !vexe ? parmi(MOTS.geste, h) : '', n.n === 1 ? MOTS.fin : ''].filter(Boolean).join(' '), manque: pire };
  }
  const accepter = (etat, cid, id) => { const n = table(etat, cid, id); return n ? proposer(etat, cid, id, demande(n, agentDe({ id }).style)) : { erreur: 'La négociation est terminée.' }; };
  // L'adjoint négocie à ta place : ni clause ni promesse, et un prix qui dépend de son niveau.
  function deleguer(etat, cid, id) {
    const n = table(etat, cid, id), s = agentDe({ id }).style, q = .3 + .13 * G(etat, cid).staff.adjoint.niv, x = demande(n, s, n.T + (n.V - n.T) * (1 - q), true), cf = cout(etat, cid, id, x); return { x, erreur: cf.erreur };
  }
  function signer(etat, cid, id, x) {
    const g = G(etat, cid), n = table(etat, cid, id), j = joueur(etat, id), a = agentDe(j), cf = cout(etat, cid, id, x), t = maintenant(etat), v = vaut(n, a.style, x), de = j.club, plus = { d: etat.saison }; for (const k of ['sig', 'per', 'cla']) if (x[k]) plus[k] = x[k];
    if (n.k === 'achat') o.acheter(etat, cid, j, n.prix, x.sal, x.dur);
    else { etat.contrats[id] = [x.sal, cf.fin]; bouger(etat, id, n.k === 'retenir' ? 5 : 8); if (g.paye?.id === id) delete g.paye; dire(etat, cid, 'transfert', n.k === 'retenir' ? j.nom + ' reste au club' : j.nom + ' prolonge', `Nouveau contrat jusqu’en ${2026 + cf.fin}.`, { fiche: id }); }
    etat.contrats[id][2] = plus; if (x.sig) compter(etat, cid, 'Primes à la signature', -x.sig); compter(etat, cid, 'Commissions des agents', -cf.com); noter(etat, cid, 'Signature de ' + j.nom, -cf.tout);
    if (x.tps) (g.promesses ??= []).push({ id, k: 'jouer', t, n: 0, m: 0 });
    delete g.nego[id]; if (g.accords) delete g.accords[id]; const avant = relation(etat, cid, a.i); lier(etat, cid, a.i, Math.round(borne(3 + (v / n.T - 1) * 60, 2, 8))); o.med()?.contrat?.(etat, cid, joueur(etat, id), n.k, plus, cf.fin);
    return { signe: true, k: n.k, x, com: cf.com, tout: cf.tout, prix: cf.prix, fin: cf.fin, de, texte: parmi(MOTS.oui, fixe('oui' + id + t)), lien: relation(etat, cid, a.i) - avant };
  }
  function rompre(etat, cid, id) {
    const g = G(etat, cid), n = table(etat, cid, id), j = joueur(etat, id), a = agentDe(j), chez = j.club === cid; delete g.nego[id]; (g.brouille ??= {})[id] = maintenant(etat) + PAUSE; lier(etat, cid, a.i, -6); if (chez) bouger(etat, id, -3);
    return { rompu: true, k: n.k, texte: parmi(MOTS.rompu, fixe('non' + id + n.t)), chez };
  }

  /* ----- Pendant la saison ----- */
  // Primes de performance prévues au contrat : par but, ou par match sans encaisser pour les défenseurs et les gardiens.
  function apresMatch(etat, cid, m, cp) {
    const adv = cp === m.dom ? m.ext : m.dom; let tout = 0;
    for (const id of new Set([...cp.onze, ...cp.sortis, ...cp.exclus].filter(Boolean))) { const k = etat.contrats[id]?.[2]; if (!k?.per) continue; const j = joueur(etat, id), n = 'GD'.includes(j.poste) ? +(adv.buts === 0) : m.evenements.filter(e => e.type === 'but' && e.joueur === id).length; if (!n) continue; tout += k.per * n; k.vu = (k.vu || 0) + k.per * n; bouger(etat, id, .8); }
    if (tout) compter(etat, cid, 'Primes des contrats', -tout);
  }
  // Un club peut payer la clause d'un de tes joueurs pendant le marché.
  function marche(etat, cid) {
    const g = G(etat, cid), t = maintenant(etat);
    if (g.paye) { const j = joueur(etat, g.paye.id); if (!j || j.club !== cid) delete g.paye; else if (t >= g.paye.fin || !mercato(etat)) laisser(etat, cid); return; }
    if (!mercato(etat) || etat.termine) return; const L = effectif(etat, cid);
    for (const j of L) {
      const cla = !etat.prets[j.id] && etat.contrats[j.id]?.[2]?.cla, r = cla && valeur(j) / cla; if (!cla || r < .55 || sort(etat, cid, 'paye' + j.id) > (r - .55) * .12 || !o.peutPerdre(etat, cid, j)) continue;
      const k = parmi(Object.keys(clubs).filter(k => !estHumain(etat, k) && k !== cid && effectif(etat, k).length < 40 && force(etat, k) >= Math.max(j.note - 5, force(etat, cid) - 3)).sort((a, b) => Math.abs(force(etat, a) - j.note - 1) - Math.abs(force(etat, b) - j.note - 1)).slice(0, 6), sort(etat, cid, 'qui' + j.id)); if (!k) continue;
      g.paye = { id: j.id, club: k, prix: cla, t, fin: t + 3 };
      dire(etat, cid, 'transfert', `Clause payée pour ${j.nom}`, `${o.nomme(k).replace(/^./, x => x.toUpperCase())} paie sa clause de ${montant(cla)}. Tu ne peux pas refuser. Il partira dans quelques jours, sauf si tu le convaincs de rester.`, { fiche: j.id, clause: 1, alerte: 1 }); return;
    }
  }
  function laisser(etat, cid) { const g = G(etat, cid), p = g.paye; if (!p) return ''; delete g.paye; if (g.nego) delete g.nego[p.id]; o.vendre(etat, cid, joueur(etat, p.id), p.club, p.prix, true); return ''; }

  /* ----- Messages des agents : un joueur à vendre moins cher, ou un salaire à revoir ----- */
  const libreDe = (etat, cid) => G(etat, cid).masseMax - masse(etat, cid);
  const faible = (etat, cid) => { const L = effectif(etat, cid), f = force(etat, cid); return Object.keys(TITULAIRES).map(p => { const l = L.filter(j => j.poste === p).map(j => j.note).sort((a, b) => b - a).slice(0, TITULAIRES[p]); return { p, m: l.reduce((a, b) => a + b, 0) / (l.length || 1), f }; }).sort((a, b) => a.m - b.m)[0]; };
  const REMISE = .88, prixAmi = (etat, cid, j) => Math.round(prixDemande(etat, j, cid) * REMISE / 50) * 50;
  function trouvaille(etat, cid) {
    const g = G(etat, cid), F = faible(etat, cid), L = []; for (const k in clubs) if (k !== cid && !estHumain(etat, k)) for (const j of effectif(etat, k)) if (j.poste === F.p && j.note >= F.m + 1 && j.note <= F.f + 5 && j.age <= 30 && !etat.prets[j.id] && rangInterne(etat, j) >= 4) L.push(j);
    L.sort((a, b) => fixe('offre' + a.id + maintenant(etat)) - fixe('offre' + b.id + maintenant(etat)));
    for (const j of L.slice(0, 40)) { const p = prixAmi(etat, cid, j); if (p <= Math.min(g.transferts, g.solde) * .9 && salaireDemande(etat, cid, j) * 1.1 <= libreDe(etat, cid) && !o.empecheAchat(etat, cid, j)) return { j, p }; } return null;
  }
  function gourmand(etat, cid) {
    const s = G(etat, cid).agts; return effectif(etat, cid).filter(j => { const n = etat.notes[j.id], a = agentDe(j); return !etat.prets[j.id] && n?.[1] >= 6 && n[0] / n[1] >= 7.1 && rangInterne(etat, j) < 12 && (a.style === 'dur' || a.style === 'ambitieux' || relation(etat, cid, a.i) < 40) && etat.contrats[j.id]?.[2]?.d !== etat.saison && contrat(etat, j).salaire < salaireBase(j) * 1.2 && s.q?.[j.id] !== etat.saison && dureeMin(etat, j) <= dureeMax(j.age); }).sort((a, b) => etat.notes[b.id][0] / etat.notes[b.id][1] - etat.notes[a.id][0] / etat.notes[a.id][1])[0];
  }
  const POSTE = { G: 'un gardien', D: 'un défenseur', M: 'un milieu', A: 'un attaquant' };
  function evenements(etat, cid) {
    const g = G(etat, cid), t = maintenant(etat), s = g.agts ??= {}, mer = mercato(etat);
    for (const k in g.nego) if (t - g.nego[k].t > SUITE || g.nego[k].k !== sorte(etat, cid, k)) delete g.nego[k]; for (const k in g.accords) if (!accord(etat, cid, k)) delete g.accords[k]; for (const k in g.brouille) if (g.brouille[k] <= t) delete g.brouille[k];
    for (const m of g.messages) if (m.agent && !m.rep && t - m.t >= DELAI) repondre(etat, cid, m.n, m.agent.k === 'propose' ? 'non' : 'attendre', true);
    if (etat.termine || t - (s.t ?? -99) < ENTRE || g.paye || g.messages.some(m => m.agent && !m.rep)) return;
    const cle = etat.saison + (mer || ''), fait = s.p?.[0] === cle ? s.p[1] : 0;
    if (mer && fait < (mer === 'été' ? 2 : 1) && sort(etat, cid, 'propose') < .5) {
      const x = trouvaille(etat, cid); if (x) { const a = agentDe(x.j); s.t = t; s.p = [cle, fait + 1]; ecrire(etat, cid, x.j, `${a.nom} te propose ${x.j.nom}`, `Coach, j’ai ${POSTE[x.j.poste]} pour vous : ${x.j.nom}, ${x.j.age} ans, niveau ${x.j.note}. ${o.nomme(x.j.club).replace(/^./, y => y.toUpperCase())} le laisserait partir pour ${montant(x.p)}, moins que d’habitude. Ça vous intéresse ?`, { k: 'propose', de: x.j.club, prix: x.p }); return; }
    }
    const nb = s.a?.[0] === etat.saison ? s.a[1] : 0;
    if (etat.creneau >= 14 && nb < 2 && sort(etat, cid, 'revoir') < .3) { const j = gourmand(etat, cid); if (j) { s.t = t; s.a = [etat.saison, nb + 1]; (s.q ??= {})[j.id] = etat.saison; ecrire(etat, cid, j, `L’agent de ${j.nom} veut te voir`, `Coach, ${j.nom} fait une très belle saison et son salaire ne suit plus. Il est temps de revoir son contrat.`, { k: 'revoir' }); } }
  }
  function ecrire(etat, cid, j, titre, texte, agent) { const a = agentDe(j); dire(etat, cid, 'transfert', titre, texte, { fiche: j.id, agent, par: `${a.nom}, agent`, t: maintenant(etat) }); }
  const REPONSES = { propose: [['oui', 'Oui, parlons de son contrat', 1], ['non', 'Pas cette fois', 0]], revoir: [['oui', 'D’accord, parlons-en', 1], ['attendre', 'On en reparle cet été', 0], ['refuser', 'Son contrat est déjà bon', -1]] };
  const reponsesDe = m => REPONSES[m.agent.k];
  function valable(etat, cid, m) { const j = joueur(etat, m.fiche); return !!m.agent && !m.rep && !!j && maintenant(etat) - m.t < DELAI && (m.agent.k === 'propose' ? j.club === m.agent.de && !!mercato(etat) : j.club === cid); }
  // Rend { ouvre } quand il faut passer à la table.
  function repondre(etat, cid, num, cle, oubli) {
    const g = G(etat, cid), m = g.messages.find(m => m.n === num); if (!m?.agent || m.rep || !oubli && !valable(etat, cid, m)) return { erreur: 'Cette proposition n’est plus valable.' };
    const j = joueur(etat, m.fiche), a = j && agentDe(j), ef = []; m.rep = cle; m.lu = 1; if (oubli) m.oubli = 1; if (!j) return {};
    if (m.agent.k === 'propose') {
      if (cle === 'oui') { accorder(etat, cid, j.id, m.agent.prix); lier(etat, cid, a.i, 1); m.retour = [`Le prix est fixé avec son club : ${montant(m.agent.prix)}.`, 'Il reste à trouver un accord avec l’agent.']; return { ouvre: j.id }; }
      m.retour = [oubli ? 'Tu n’as pas répondu à temps. Le joueur ira voir ailleurs.' : `${a.nom} te rappellera avec un autre joueur.`]; return {};
    }
    if (j.club !== cid) return {};
    if (cle === 'oui') { m.retour = [`${a.nom} t’attend pour en parler.`]; return { ouvre: j.id }; }
    const d = cle === 'refuser' ? -5 : a.style === 'dur' ? -2 : -1; bouger(etat, j.id, d); lier(etat, cid, a.i, cle === 'refuser' ? -4 : -1);
    ef.push([-1, d < -3 ? `Le moral ${o.de(j.nom)} baisse.` : `${j.nom} est un peu déçu.`]); if (cle === 'refuser') ef.push([-1, `Ta relation avec ${a.nom} se dégrade.`]);
    m.retour = [oubli ? 'Tu n’as pas répondu. L’agent reviendra te voir.' : cle === 'refuser' ? `${a.nom} n’apprécie pas, et le fait savoir à son joueur.` : `${a.nom} accepte d’attendre, sans enthousiasme.`]; m.effets = ef; return {};
  }

  /* ----- Pour l'écran ----- */
  // Les agents que tu connais : ceux de tes joueurs d'abord.
  function carnet(etat, cid) { const L = AG.map((a, i) => ({ i, nom: a[0], style: a[1], f: !!a[2], rel: relation(etat, cid, i), l: [] })); for (const j of effectif(etat, cid)) if (!etat.prets[j.id]) L[agentDe(j).i].l.push(j); for (const a of L) a.l.sort((x, y) => y.note - x.note); return L.sort((a, b) => b.l.length - a.l.length || b.rel - a.rel || a.i - b.i); }
  return { STYLES, AVIS, agentDe, relation, motRelation, lier, clause, empeche, sorte, accord, accorder, ouvrir, table, parts, vaut, demande, premiere, pas, palier, cout, avis, entree, conseil, proposer, accepter, deleguer, apresMatch, marche, laisser, trouvaille, gourmand, evenements, reponsesDe, valable, repondre, carnet, prixAmi };
};
Object.assign(racine.Agents, { STYLES, AVIS, MOTS });
})(typeof globalThis !== 'undefined' ? globalThis : window);
