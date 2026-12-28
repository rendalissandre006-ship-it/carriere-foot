/* L'emploi de l'entraîneur : réputation, ultimatum de la direction, renvoi, offres d'autres clubs, changement de club.
   Aucun affichage ici. Rien n'utilise le hasard de la partie : tout dépend d'une empreinte de la date et du club.
   État : e.cote (réputation), e.renvoi (club à choisir), e.offres (été), e.limoge (renvoi de fin de saison), e.postes (parcours), e.depuis (arrivée) ;
   g.ult (ultimatum), g.courtise (offre en cours de saison), g.but (objectif fixé à l'arrivée) ; etat.renvois = 0 : la direction ne renvoie plus. */
(function (racine) {
'use strict';
const RENOMS = ['Locale', 'Régionale', 'Nationale', 'Européenne', 'Mondiale'];
const SEUIL = 28, FIN = 18, JOURS_OFFRE = 14;
const TITRES = { ucl: 10, uel: 6, uecl: 4 };

racine.Emploi = function (c, o) {
  const { clubs, club, champ, ligueDe, effectif, force, classement, objectif, tenu, estHumain, fixe, borne, somme, vider, CRENEAUX } = c, { G, bouger, dire, montant, budgetType, med, ves, preparer, confianceFin } = o;
  const coach = (etat, cid) => etat.entraineurs.find(e => e.club === cid), possible = etat => etat.renvois !== 0, maj = t => t[0].toUpperCase() + t.slice(1), rang = n => n + (n === 1 ? 'er' : 'e'), nom = cid => med().nomme(cid), mots = k => ({ club: nom(k), maj: maj(nom(k)), au: med().au(k), du: med().du(k) });

  /* ----- Réputation, de 5 à 100 ----- */
  const attente = (etat, cid) => borne(20 + (force(etat, cid) - 66) * 2.6, 12, 92); // réputation demandée par un club
  const cote = (etat, e) => e.cote ??= Math.round(borne(attente(etat, e.club) + somme(e.bilan, b => tenu(b) ? 3 : -2), 8, 95) * 10) / 10;
  const changerCote = (etat, e, d) => { e.cote = Math.round(borne(cote(etat, e) + d, 5, 100) * 10) / 10; };
  const renom = (etat, e) => { const n = borne(Math.ceil(cote(etat, e) / 20), 1, 5); return { n, nom: RENOMS[n - 1] }; };

  /* ----- Ce qu'un club propose : les mêmes chiffres servent à l'écran et à l'arrivée ----- */
  function situation(etat, cid, T = {}) {
    const ch = ligueDe(etat, cid), t = T[ch] ??= classement(etat, ch), i = t.findIndex(x => x.club === cid);
    return { ch, place: i + 1, n: t.length, joues: t[i].j, reste: etat.champs[ch].journees.length - t[i].j, pts: t[i].pts };
  }
  const enRoute = (etat, s) => !etat.termine && s.joues >= 5;
  // Objectif du club, assoupli si sa saison est déjà mal partie.
  function objectifArrivee(etat, cid, s = situation(etat, cid)) { const n = objectif(etat, cid); return enRoute(etat, s) ? borne(s.place - Math.round(7 * s.reste / (s.joues + s.reste)), n, s.n - champ(s.ch).relegables) : n; }
  const budgetArrivee = (etat, cid, s = situation(etat, cid)) => Math.round(budgetType(etat, cid) * .25 * (enRoute(etat, s) ? .6 : 1) / 100) * 100;
  const europe = (etat, cid) => ['ucl', 'uel', 'uecl'].find(k => etat.termine ? etat.qualifies?.[k]?.includes(cid) : etat.coupes?.[k]?.clubs.includes(cid) && ves()?.enCourse(etat, cid, k) === 1) || null;
  function fiche(etat, cid) { const s = situation(etat, cid), g = estHumain(etat, cid) && G(etat, cid); return { club: cid, ...s, force: Math.round(force(etat, cid)), but: g ? objectif(etat, cid) : objectifArrivee(etat, cid, s), budget: g ? g.transferts : budgetArrivee(etat, cid, s), europe: europe(etat, cid) }; }
  function pourquoi(etat, cid) {
    const s = situation(etat, cid), N = maj(nom(cid)), mal = s.place - objectif(etat, cid);
    if (!etat.termine) return mal >= 3 ? `${N} est ${rang(s.place)}, loin de son objectif. Son banc est libre.` : `${N} est ${rang(s.place)} et cherche quelqu’un pour son banc.`;
    return mal >= 3 ? `${N} finit ${rang(s.place)}, loin de son objectif, et veut repartir avec toi.` : europe(etat, cid) ? `${N} jouera une coupe d’Europe et veut un nouveau projet.` : `${N} aime ton travail et veut viser plus haut.`;
  }
  // Clubs dirigés par l'ordinateur dont la réputation demandée est proche de celle de l'entraîneur.
  function interesses(etat, e, bas, haut, crise = -99) {
    const k0 = cote(etat, e), T = {}, graine = 'emploi' + e.club + etat.saison + '-' + etat.creneau;
    return Object.keys(clubs).filter(k => k !== e.club && !estHumain(etat, k)).map(k => { const a = attente(etat, k) - k0, s = situation(etat, k, T); return { k, ch: s.ch, a, joues: s.joues, mal: s.place - objectif(etat, k), h: fixe(graine + k) }; }).filter(x => x.a >= bas && x.a <= haut && x.mal >= crise);
  }
  // Propose n clubs, si possible de pays différents, les plus attirants d'abord.
  function proposer(etat, e, bas, haut, n) {
    let l = interesses(etat, e, bas, haut); for (let i = 1; l.length < n && i < 9; i++) l = interesses(etat, e, bas - 8 * i, haut + 3 * i);
    l.sort((a, b) => b.a / 14 + b.h + (b.mal >= 3 ? .5 : 0) - a.a / 14 - a.h - (a.mal >= 3 ? .5 : 0)); const pris = [], parPays = {}, max = Math.ceil(n / 2);
    for (const x of l) if (pris.length < n && (parPays[x.ch] || 0) < max) { pris.push(x); parPays[x.ch] = (parPays[x.ch] || 0) + 1; } for (const x of l) if (pris.length < n && !pris.includes(x)) pris.push(x);
    return pris.sort((a, b) => b.a - a.a).map(x => x.k);
  }

  /* ----- Solidité du poste, montrée dans Direction ----- */
  // n : 0 solide, 1 à surveiller, 2 menacé, 3 ultimatum.
  function poste(etat, e) {
    const g = G(etat, e.club), s = situation(etat, e.club), but = objectif(etat, e.club), fin = s.joues >= 8 ? confianceFin(g, { rang: s.place, objectif: but }) : 60, n = g.ult ? 3 : !possible(etat) ? 0 : g.confiance < SEUIL + 4 || fin < FIN ? 2 : g.confiance < 45 || fin < 34 ? 1 : 0;
    return { n, nom: ['Solide', 'À surveiller', 'Menacé', 'Ultimatum'][n], joues: s.joues, place: s.place, but, fin };
  }

  /* ----- Ultimatum et renvoi ----- */
  const ancien = (etat, e) => !(e.depuis?.s === etat.saison && etat.creneau - e.depuis.c < 14);
  function ultimatum(etat, cid) {
    const g = G(etat, cid), l = etat.champs[ligueDe(etat, cid)].journees.flat().filter(m => m[2] === null && (m[0] === cid || m[1] === cid)).slice(0, 4); if (l.length < 4) return false;
    const pts = somme(l, m => .35 + 2.3 / (1 + Math.exp(-(force(etat, cid) + (m[0] === cid ? 1.5 : -1.5) - force(etat, m[0] === cid ? m[1] : m[0])) / 5)));
    g.ult = { s: etat.saison, j: etat.jour, n: 4, but: borne(Math.round(pts * .8), 3, 8), pts: 0 };
    dire(etat, cid, 'club', 'Ultimatum de la direction', `Il te faut ${g.ult.but} points sur les 4 prochains matchs de championnat. Sinon, la direction mettra fin à ton contrat.`, { page: 'direction', alerte: 1 }); med().publier(etat, cid, 'ultim', { n: g.ult.but }); return true;
  }
  function renvoyer(etat, e) { const g = G(etat, e.club), u = g.ult; changerCote(etat, e, -7); delete g.ult; delete g.courtise; e.renvoi = { club: e.club, s: etat.saison, j: etat.jour, pts: u?.pts, but: u?.but, offres: proposer(etat, e, -32, 2, 3) }; }
  // La personne préfère garder son club : la direction ne renvoie plus dans cette partie.
  function gracier(etat, e) { etat.renvois = 0; delete e.renvoi; delete e.limoge; const g = G(etat, e.club); g.confiance = Math.max(g.confiance, 40); }
  function autoriser(etat, oui) { if (oui) delete etat.renvois; else { etat.renvois = 0; for (const e of etat.entraineurs) { const g = G(etat, e.club); if (g) delete g.ult; } } }
  const resume = u => `${u.pts} point${u.pts > 1 ? 's' : ''} sur ${u.but}, ${u.n} match${u.n > 1 ? 's' : ''} à jouer`;

  // Rivalité entre le club actuel de l'entraîneur et le club k, ou null.
  const rival = (e, k) => o.rivalite?.(e.club, k) || null;

  /* ----- Offre d'un autre club en cours de saison ----- */
  function chercher(etat, e) {
    const cid = e.club, g = G(etat, cid), k0 = cote(etat, e), t = etat.creneau; if (t < 9 || t > 44 || e.vu?.s === etat.saison && (e.vu.n >= 2 || t - e.vu.c < 12)) return;
    if (fixe('offre' + cid + etat.saison + '-' + t) > .03 + (g.confiance > 70 ? .02 : 0) + (k0 - attente(etat, cid) > 6 ? .03 : 0)) return;
    const ici = attente(etat, cid) - (g.confiance < 40 ? 14 : 5), l = interesses(etat, e, -16, 9, 3).filter(x => x.joues >= 8 && x.a + k0 >= ici && e.refus?.[x.k] !== etat.saison).sort((a, b) => b.a / 14 + b.h - a.a / 14 - a.h), x = l[0]; if (!x) return;
    g.courtise = { club: x.k, s: etat.saison, j: etat.jour, fin: etat.jour + JOURS_OFFRE }; e.vu = { s: etat.saison, c: t, n: (e.vu?.s === etat.saison ? e.vu.n : 0) + 1 };
    dire(etat, cid, 'club', `${maj(nom(x.k))} te veut`, `${pourquoi(etat, x.k)}${rival(e, x.k) ? ' C’est un rival de ton club !' : ''} Tu as ${JOURS_OFFRE} jours pour répondre.`, { emploi: 1, alerte: 1 }); med().publier(etat, cid, 'convoite', mots(x.k));
  }
  function refuser(etat, e) { const cid = e.club, g = G(etat, cid), k = g.courtise?.club; if (!k) return 'Cette offre n’est plus valable.'; delete g.courtise; (e.refus ??= {})[k] = etat.saison; g.supporters = borne(g.supporters + 3, 0, 100); g.confiance = borne(g.confiance + 2, 0, 100); med().publier(etat, cid, 'restera', mots(k)); return 'Tu restes. Les supporters et la direction apprécient.'; }
  // Se servir de l'offre pour obtenir plus de moyens. Une fois par saison.
  function negocier(etat, e) {
    const cid = e.club, g = G(etat, cid), k = g.courtise?.club; if (!k) return { texte: 'Cette offre n’est plus valable.' }; if (e.geste === etat.saison) return { texte: 'Ta direction a déjà répondu cette saison.' }; e.geste = etat.saison;
    const plus = Math.round(Math.max(0, Math.min(g.solde * .35, budgetType(etat, cid) * .07)) / 100) * 100;
    if (plus > 0 && g.confiance >= 45 + 20 * fixe('geste' + cid + etat.saison)) { g.transferts += plus; delete g.courtise; (e.refus ??= {})[k] = etat.saison; g.supporters = borne(g.supporters + 2, 0, 100); return { ok: true, texte: `Ta direction ajoute ${montant(plus)} pour les transferts. Tu restes.` }; }
    g.confiance = borne(g.confiance - 3, 0, 100); return { texte: 'Ta direction refuse. L’offre tient toujours.' };
  }

  /* ----- Changer de club tout de suite. L'ancien club repasse à l'ordinateur. ----- */
  function changer(etat, e, vers) {
    if (!clubs[vers] || estHumain(etat, vers)) return 'Ce club a déjà un entraîneur dans cette partie.';
    const de = e.club, g0 = G(etat, de), s = situation(etat, vers), bilan = k => classement(etat, ligueDe(etat, k)).find(x => x.club === k), A = bilan(de), N = bilan(vers), B = e.base?.s === etat.saison ? e.base : { g: 0, n: 0, p: 0 }, abonnes = g0?.medias?.ab, budget = budgetArrivee(etat, vers, s), but = objectifArrivee(etat, vers, s);
    (e.postes ??= []).push({ de, vers, s: etat.saison, j: etat.jour, ...(e.renvoi ? { r: 1 } : {}) });
    for (const j of effectif(etat, de)) { if (!etat.prets[j.id]) delete etat.contrats[j.id]; delete etat.moral[j.id]; } delete e.renvoi; delete etat.gestion[de]; delete etat.compos[de];
    e.xp = (e.xp || 0) + (A.pts - N.pts) * 2; e.base = { s: etat.saison, g: B.g + A.g - N.g, n: B.n + A.n - N.n, p: B.p + A.p - N.p }; // tes matchs de la saison, tous clubs confondus
    e.club = vers; e.depuis = { s: etat.saison, c: etat.creneau, but: enRoute(etat, s) ? but : null, budget }; vider(); preparer(etat);
    const g = G(etat, vers); if (abonnes && g.medias) g.medias.ab = Math.round((abonnes + g.medias.ab) / 2);
    for (const l of [etat.nationales, etat.coupes]) for (const id in l || {}) if (l[id].vainqueur === vers) (etat.fetes ??= {})[[etat.saison, id, vers].join('-')] = 1; // gagné avant l'arrivée
    return '';
  }
  // Le club vient d'accueillir un nouvel entraîneur cette saison : budget et objectif annoncés dans l'offre.
  const arrivee = (etat, cid) => { const d = coach(etat, cid)?.depuis; return d && d.s === etat.saison && !d.ete ? d : null; };

  /* ----- Vie de la saison ----- */
  function apresMatch(etat, cid, m, cp) {
    const e = coach(etat, cid), g = G(etat, cid), dom = cp === m.dom, adv = dom ? m.ext : m.dom, r = m.tab ? Math.sign(m.tab[0] - m.tab[1]) * (dom ? 1 : -1) : Math.sign(cp.buts - adv.buts), ecart = force(etat, cid) + (dom ? 1 : -1) - force(etat, adv.club);
    changerCote(etat, e, (r * 3 - borne(ecart * .28, -2.4, 2.4)) * .2); if (g.ult && cp.comp === ligueDe(etat, cid)) { g.ult.n--; g.ult.pts += r > 0 ? 3 : r ? 0 : 1; }
  }
  function evenements(etat, cid) {
    const e = coach(etat, cid), g = G(etat, cid); if (!e || e.renvoi || etat.termine) return; const u = g.ult, q = g.courtise;
    if (q && (q.s !== etat.saison || etat.jour > q.fin)) { delete g.courtise; (e.refus ??= {})[q.club] = etat.saison; if (q.s === etat.saison) dire(etat, cid, 'club', 'Offre expirée', `${maj(nom(q.club))} a choisi quelqu’un d’autre.`, { doux: 1 }); }
    if (u && u.s !== etat.saison) delete g.ult;
    else if (u) {
      if (u.pts >= u.but) { delete g.ult; g.ultFin = etat.creneau; g.confiance = Math.max(g.confiance, 45); for (const j of effectif(etat, cid)) bouger(etat, j.id, 2.5); dire(etat, cid, 'club', 'Tu gardes ton poste', `Avec ${u.pts} points, l’objectif est atteint. La direction te renouvelle sa confiance.`, { page: 'direction' }); }
      else if (u.pts + 3 * u.n < u.but || u.n <= 0) renvoyer(etat, e);
      return;
    }
    const s = situation(etat, cid);
    if (possible(etat) && g.confiance < SEUIL && s.joues >= 8 && s.reste >= 5 && ancien(etat, e) && !(g.ultFin > etat.creneau - 10) && ultimatum(etat, cid)) return;
    // Dernière ligne droite : prévenir avant un renvoi possible en été.
    if (possible(etat) && s.reste >= 4 && s.reste <= 11 && g.prevenu !== etat.saison && ancien(etat, e)) { const but = objectif(etat, cid); if (confianceFin(g, { rang: s.place, objectif: but }) < FIN) { g.prevenu = etat.saison; dire(etat, cid, 'club', 'Ton poste est menacé', `Tu es ${rang(s.place)}, loin de l’objectif. Si la saison finit ainsi, la direction te remplacera cet été.`, { page: 'direction', alerte: 1 }); return; } }
    chercher(etat, e);
  }
  // Fin de saison : réputation, renvoi éventuel et clubs intéressés pour l'été.
  function finSaison(etat) {
    const p = etat.palmares[etat.palmares.length - 1]; for (const e of etat.entraineurs) {
      const cid = e.club, g = G(etat, cid), b = e.bilan[e.bilan.length - 1]; if (!g || !b) continue; delete g.ult; delete g.ultFin; delete g.courtise; delete e.renvoi;
      changerCote(etat, e, (p.champions[ligueDe(etat, cid)] === cid ? champ(ligueDe(etat, cid)).monte ? 2 : 6 : 0) + (b.mouv || 0) * 4 + Object.values(p.nationales || {}).filter(k => k === cid).length * 3 + somme(Object.keys(TITRES), k => p.coupes[k] === cid ? TITRES[k] : 0) + (tenu(b) ? 4 + Math.min(4, Math.max(0, b.objectif - b.rang)) : -Math.min(6, Math.max(0, b.rang - b.objectif))));
      e.limoge = possible(etat) && ancien(etat, e) && confianceFin(g, b) < FIN ? cid : null; if (e.limoge) changerCote(etat, e, -6);
      e.offres = e.limoge ? proposer(etat, e, -32, 3, 4) : proposer(etat, e, -12, 9, 3);
    }
  }
  // Une partie enregistrée en fin de saison avant l'arrivée des offres les reçoit à l'ouverture.
  const offresEte = (etat, e) => (e.offres ??= proposer(etat, e, -12, 9, 3)).filter(k => !estHumain(etat, k));
  // Changement de club choisi à la fin de la saison.
  function partir(etat, e, vers) { if (vers !== e.club) { (e.postes ??= []).push({ de: e.club, vers, s: etat.saison, j: etat.jour, ete: 1, ...(e.limoge ? { r: 1 } : {}) }); e.depuis = { s: etat.saison + 1, c: 0, ete: 1 }; } delete e.offres; delete e.refus; delete e.vu; }

  return { rival, RENOMS, SEUIL, FIN, poste, renom, cote, attente, fiche, pourquoi, proposer, interesses, ultimatum, resume, renvoyer, gracier, autoriser, possible, refuser, negocier, changer, arrivee, apresMatch, evenements, finSaison, offresEte, partir };
};
})(globalThis);
