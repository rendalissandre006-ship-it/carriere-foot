/* Primes promises aux joueurs : avant un grand match, ou pour un objectif de la saison.
   Une prime n'est payée que si elle est gagnée. Aucun affichage ici, et aucun tirage du hasard de la partie :
   tant que rien n'est promis, les matchs donnent exactement les mêmes résultats qu'avant.
   État, en champs facultatifs : g.pmatch (promesse pour le prochain match), g.pbut (promesse pour un objectif), g.pcompte (primes de la saison),
   g.modePrimes (qui promet avant les grands matchs : toi, 'adjoint' ou 'non'). */
(function (racine) {
'use strict';
/* part : coût total, en part des salaires d'une année. force : force en plus dans le match. moral : effet sur le moral du groupe. */
const NIVEAUX = [null,
  { nom: 'Petite prime', part: .004, force: .22, moral: .4 },
  { nom: 'Bonne prime', part: .008, force: .45, moral: .8 },
  { nom: 'Grosse prime', part: .014, force: .8, moral: 1.3 }];
/* Prime d'objectif : les mêmes trois niveaux, avec un effet plus petit mais dans tous les matchs de la compétition. */
const OBJECTIF = { part: [0, .01, .018, .03], force: [0, .1, .18, .28], moral: [0, .8, 1.4, 2] }, POIDS = { titre: 1.4, europe: 1, montee: 1, maintien: .8, ucl: 1.6, uel: .9, uecl: .6 }, POIDS_COUPE = .5;
const DELAI = 6, SEUIL = 3, JOUEURS = 18, ENVELOPPE = .045; // jours avant le match, importance d'un grand match, joueurs payés, part des salaires réservée aux primes de match
const USURE = [1, .7, .45, .25], MEMOIRE = 40; // promettre souvent fait de moins en moins d'effet
const SANS = ['premier', 'serie', 'courtise']; // raisons de presse qui ne justifient pas une prime

racine.Primes = function (c, o) {
  const { club, champ, ligueDe, membres, effectif, force, classement, moral, joueur, fixe, borne, etages } = c, { G, bouger, dire, compter, noter, montant, masse, med, ves, pre, div } = o;
  const maj = t => t[0].toUpperCase() + t.slice(1), nomme = k => med()?.nomme(k) || club(k).nom, coach = (etat, cid) => etat.entraineurs.find(e => e.club === cid);
  const mode = (etat, cid) => G(etat, cid).modePrimes || 'moi', dans = q => q <= 0 ? 'aujourd’hui' : q === 1 ? 'demain' : `dans ${q} jours`, estBarrage = k => String(k || '').startsWith(racine.Moteur.BARRAGE);
  const arrondir = k => { const p = k >= 10000 ? 1000 : k >= 1000 ? 100 : k >= 100 ? 10 : 5; return Math.max(5, Math.round(k / p) * p); }; // des sommes rondes, écrites partout pareil
  const tous = (etat, cid, d) => { for (const j of effectif(etat, cid)) bouger(etat, j.id, d); };

  /* ----- Argent ----- */
  // Lire ne crée rien : le compte de la saison n'existe qu'après une première promesse. v : payé, d : jours des promesses, b : primes d'objectif promises.
  const compte = (etat, cid) => { const p = G(etat, cid).pcompte; return p?.s === etat.saison ? p : { s: etat.saison, v: 0, d: [], b: 0 }; };
  const cout = (etat, cid, n) => arrondir(masse(etat, cid) * NIVEAUX[n].part), coutBut = (etat, cid, k, n) => arrondir(masse(etat, cid) * OBJECTIF.part[n] * (POIDS[k] ?? POIDS_COUPE));
  function enveloppe(etat, cid) { const total = arrondir(masse(etat, cid) * ENVELOPPE); return { total, reste: Math.max(0, total - compte(etat, cid).v) }; }
  const usure = (etat, cid) => USURE[Math.min(USURE.length - 1, compte(etat, cid).d.filter(j => etat.jour - j < MEMOIRE).length)];
  const refus = (etat, cid, k) => k > enveloppe(etat, cid).reste ? 'La direction refuse : le budget des primes est presque vide.' : k > G(etat, cid).solde ? 'La caisse du club est trop basse.' : '';

  /* ----- Un grand match approche ----- */
  const cleMatch = (etat, x) => [etat.saison, x.competition, x.ligne[0], x.ligne[1]].join('-');
  // Le prochain match, s'il est assez important. p : importance, raison : pourquoi, q : jours qui restent.
  function grand(etat, cid, delai = DELAI) {
    const x = !etat.termine && pre() ? o.prochain(etat, cid) : null, q = x ? x.jour - etat.jour : 99; if (q > delai) return null;
    const chez = x.ligne[0] === cid, adv = x.ligne[chez ? 1 : 0], C = pre().rencontre(etat, cid, x.competition, adv, x.options?.neutre ? 0 : chez ? 1 : -1, x.options), [p, r] = pre().enjeu(etat, C, SANS);
    return p >= SEUIL ? { x, adv, chez, q: Math.max(0, q), p, r, raison: pre().motif(r, C), fav: C.fav, cle: cleMatch(etat, x) } : null;
  }
  // Ce qui est déjà promis pour le prochain match, ou rien.
  function promise(etat, cid) { const p = G(etat, cid)?.pmatch, x = p && !etat.termine && o.prochain(etat, cid); return x && cleMatch(etat, x) === p.cle ? p : null; }
  const possible = (etat, cid) => promise(etat, cid) ? null : grand(etat, cid);
  function choix(etat, cid) { const u = usure(etat, cid); return [1, 2, 3].map(n => { const k = cout(etat, cid, n); return { n, nom: NIVEAUX[n].nom, k, parJoueur: k / JOUEURS, refus: refus(etat, cid, k), force: NIVEAUX[n].force * u }; }); }
  const direForce = f => f >= .6 ? 'beaucoup plus motivée' : f >= .3 ? 'plus motivée' : 'un peu plus motivée';
  // n : niveau conseillé par l'adjoint, 0 s'il déconseille.
  function conseil(etat, cid, P) {
    const a = G(etat, cid).staff.adjoint.nom, l = choix(etat, cid), u = usure(etat, cid), avis = (n, t) => ({ nom: a, n, t }), veut = P.p >= 8 ? 3 : P.p >= 5 && P.fav < 6 ? 2 : 1; let n = veut; while (n && l[n - 1].refus) n--;
    if (!n) return avis(0, 'pense qu’il faut garder l’argent du club pour le moment.'); if (u < .5 && P.p < 8) return avis(0, 'trouve que tu promets souvent des primes. Les joueurs s’habituent, et l’effet baisse.');
    if (n < veut) return avis(n, 'ferait plus, mais le budget des primes ne le permet pas.');
    return n === 3 ? avis(3, 'pense que c’est le match de l’année : il faut tout mettre de ton côté.') : n === 2 ? avis(2, 'pense que ce match vaut bien un effort.') : P.fav >= 6 ? avis(1, 'pense que l’équipe peut gagner sans grosse prime.') : avis(1, 'pense qu’un petit coup de pouce suffit.');
  }
  function promettre(etat, cid, n, par) {
    const P = possible(etat, cid), N = NIVEAUX[n]; if (!P || !N) return { erreur: 'Il est trop tard pour ce match.' }; const k = cout(etat, cid, n), non = refus(etat, cid, k); if (non) return { erreur: non };
    const g = G(etat, cid), u = usure(etat, cid), ef = [[1, `Pour ce match, l’équipe sera ${direForce(N.force * u)}.`]]; g.pcompte = compte(etat, cid); g.pcompte.d.push(etat.jour); g.pmatch = { cle: P.cle, comp: P.x.competition, n, k, u };
    tous(etat, cid, N.moral * u); if (N.moral * u >= .6) ef.push([1, 'Le moral du groupe monte un peu.']); if (u < 1) ef.push([0, 'Tu as déjà promis une prime il y a peu : celle-ci fait moins d’effet.']);
    ef.push([0, `En cas de victoire, le club paie ${montant(k)}. Sinon, il ne paie rien.`]); if (n > 1) ef.push([-1, n > 2 ? 'En cas de défaite, les joueurs seront plus déçus.' : 'En cas de défaite, les joueurs seront un peu plus déçus.']);
    if (n > 1) ves()?.poster(etat, cid, 'primeav');
    // Une grosse prime finit toujours par se savoir : les supporters donnent leur avis.
    if (n > 2 && med()) med().publier(etat, cid, g.supporters >= 50 ? 'primebon' : 'primemal', { adv: nomme(P.adv), prix: montant(k) });
    if (par) dire(etat, cid, 'vestiaire', 'Ton adjoint a promis une prime', `${N.nom} de ${montant(k)} si l’équipe gagne contre ${nomme(P.adv)}, ${dans(P.q)}. Rien à payer sinon.`, { doux: 1, page: 'direction' });
    return { n, k, nom: N.nom, ef, P };
  }

  /* ----- Une prime pour un objectif de la saison ----- */
  const nomBut = (etat, cid, k) => { const id = ligueDe(etat, cid), D = div(); return k === 'titre' ? 'Gagner le championnat' : k === 'europe' ? 'Se qualifier pour l’Europe' : k === 'montee' ? 'Monter en ' + D.sur(id).nom : k === 'maintien' ? D?.sous(id) ? 'Rester en ' + champ(id).nom : `Éviter les ${champ(id).relegables} dernières places` : 'Gagner la ' + c.nomComp(k); };
  // Les objectifs réalistes du moment, avec où en est le club.
  function buts(etat, cid) {
    if (etat.termine) return []; const id = ligueDe(etat, cid), t = classement(etat, id), n = t.length, i = t.findIndex(x => x.club === cid), reste = etat.champs[id].journees.length - t[i].j, rang = membres(etat, id).sort((a, b) => force(etat, b) - force(etat, a)).indexOf(cid) + 1, lance = t[i].j > 5, mieux = lance ? Math.min(rang, i + 1) : rang, pire = lance ? Math.max(rang, i + 1) : rang, place = lance ? `${i + 1}${i ? 'e' : 'er'} pour le moment` : `${rang}${rang > 1 ? 'e' : 're'} équipe sur le papier`, L = [];
    if (reste >= 8) { if (div()?.sur(id)) { if (mieux <= 8) L.push(['montee', place]); } else { if (mieux <= 4) L.push(['titre', place]); if (mieux <= 10 && pire > 1) L.push(['europe', place]); if (pire > n - 8) L.push(['maintien', place]); } }
    for (const k of [...Object.keys(etat.nationales || {}), ...Object.keys(etat.coupes || {})]) { if (ves()?.enCourse(etat, cid, k) !== 1) continue; const x = etat.nationales?.[k] || etat.coupes[k], tour = x.tours[x.tours.length - 1]; if (tour?.length === 1) continue; L.push([k, etat.coupes?.[k] ? x.tours.length ? 'Phase finale' : 'Phase de ligue' : tour.length > 2 ? 'Encore en course' : 'Demi-finale']); }
    return L.map(([k, ou]) => ({ k, nom: nomBut(etat, cid, k), ou, niveaux: [1, 2, 3].map(n => ({ n, k: coutBut(etat, cid, k, n) })) }));
  }
  const enCours = (etat, cid) => { const q = G(etat, cid)?.pbut; return q && q.s === etat.saison && !q.fin ? q : null; };
  // Pourquoi la direction ne laisse pas promettre, ou rien.
  function empeche(etat, cid) { const g = G(etat, cid); return enCours(etat, cid) ? 'Une prime d’objectif est déjà promise.' : compte(etat, cid).b >= 2 ? 'Deux primes d’objectif par saison au maximum.' : g.solde < 0 ? 'Le club est dans le rouge : la direction refuse.' : etat.termine ? 'La saison est terminée.' : ''; }
  function conseilBut(etat, cid, l = buts(etat, cid)) {
    const g = G(etat, cid), id = ligueDe(etat, cid), n = c.objectif(etat, cid), a = g.staff.adjoint.nom, veut = [g.cap && (champ(g.cap.k) ? '' : g.cap.k), div()?.sur(id) ? 'montee' : n === 1 ? 'titre' : n >= membres(etat, id).length - champ(id).relegables ? 'maintien' : 'europe'].find(k => k && l.some(x => x.k === k)) || l[0]?.k;
    return { nom: a, k: veut, t: veut === g.cap?.k ? 'pense à la compétition que tu as mise en priorité.' : 'pense que c’est l’objectif le plus important pour le club.' };
  }
  function promettreBut(etat, cid, k, n) {
    const non = empeche(etat, cid), x = buts(etat, cid).find(b => b.k === k); if (non || !x || !OBJECTIF.part[n]) return { erreur: non || 'Cet objectif n’est plus possible.' };
    const g = G(etat, cid), m = x.niveaux[n - 1].k; g.pcompte = compte(etat, cid); g.pcompte.b++; g.pbut = { s: etat.saison, k, n, m }; tous(etat, cid, OBJECTIF.moral[n]); ves()?.poster(etat, cid, 'primebut');
    return { nom: x.nom, k: m, n, ef: [[1, `${POIDS[k] && !etat.coupes?.[k] ? 'En championnat' : 'Dans cette coupe'}, l’équipe sera ${n > 2 ? 'plus motivée' : 'un peu plus motivée'} à chaque match.`], [1, n > 1 ? 'Le moral du groupe monte.' : 'Le moral du groupe monte un peu.'], [0, `Si l’objectif est atteint, le club paie ${montant(m)}. Sinon, il ne paie rien.`]] };
  }
  // Une promesse retirée déçoit le groupe. quoi : 'match' ou 'but'.
  function retirer(etat, cid, quoi) {
    const g = G(etat, cid), p = quoi === 'but' ? enCours(etat, cid) : promise(etat, cid); if (!p) return 'Rien à retirer.'; tous(etat, cid, -1.5 - p.n); g.cohesion = borne(g.cohesion - 1.5 * p.n, 10, 100);
    if (quoi === 'but') p.fin = -1; else delete g.pmatch; return 'Prime retirée. Les joueurs n’aiment pas qu’on revienne sur une promesse.';
  }
  function payer(etat, cid, k, raison) { compter(etat, cid, 'Primes promises', -k); noter(etat, cid, raison, -k); }
  function finBut(etat, cid, ok) {
    const g = G(etat, cid), q = g.pbut; q.fin = ok ? 1 : -1; const nom = q.nom || nomBut(etat, cid, q.k); q.nom = nom;
    if (!ok) { tous(etat, cid, -.5 * q.n); return dire(etat, cid, 'vestiaire', 'Prime d’objectif : rien à payer', `L’objectif « ${nom} » n’est plus possible. La prime de ${montant(q.m)} reste dans la caisse du club.`, { doux: 1, page: 'direction' }); }
    payer(etat, cid, q.m, 'Prime d’objectif : ' + nom); tous(etat, cid, 2 + q.n); dire(etat, cid, 'vestiaire', 'Prime d’objectif gagnée', `« ${nom} » : c’est fait ! Le club verse ${montant(q.m)} aux joueurs, comme promis. Le groupe te remercie.`, { doux: 1, page: 'finances' });
  }

  /* ----- Pendant et après les matchs ----- */
  const touche = (etat, cid, q, comp) => comp === q.k || (!etat.coupes?.[q.k] && !etat.nationales?.[q.k]) && (comp === ligueDe(etat, cid) || estBarrage(comp));
  // Force ajoutée à l'équipe. Le prochain match est le seul que la promesse concerne : elle est réglée dès qu'il est fini.
  function bonus(etat, cid, comp) { if (!comp) return 0; const g = G(etat, cid), p = g.pmatch, q = g.pbut && enCours(etat, cid); return (p && p.comp === comp ? NIVEAUX[p.n].force * p.u : 0) + (q && touche(etat, cid, q, comp) ? OBJECTIF.force[q.n] : 0); }
  function apresMatch(etat, cid, m, cp) {
    const g = G(etat, cid), p = g.pmatch; if (!p || p.comp !== cp.comp) return; delete g.pmatch;
    const dom = cp === m.dom, adv = dom ? m.ext : m.dom, r = Math.sign(cp.buts - adv.buts) || (m.tab ? Math.sign(m.tab[0] - m.tab[1]) * (dom ? 1 : -1) : 0), joue = new Set([...cp.onze, ...cp.sortis].filter(Boolean)), N = NIVEAUX[p.n];
    if (r > 0) { payer(etat, cid, p.k, 'Prime : victoire contre ' + club(adv.club).nom); g.pcompte = compte(etat, cid); g.pcompte.v += p.k; for (const id of joue) bouger(etat, id, N.moral * 1.4); dire(etat, cid, 'vestiaire', 'Prime de victoire payée', `Victoire contre ${nomme(adv.club)} : le club verse ${montant(p.k)} aux joueurs, comme promis.`, { doux: 1, page: 'finances' }); }
    else if (r < 0 && p.n > 1) for (const id of joue) bouger(etat, id, -N.moral);
    g.pderniere = { cle: p.cle, k: p.k, r };
  }
  // Le lendemain des matchs : une coupe promise est-elle gagnée ou perdue ?
  function evenements(etat, cid) {
    const q = enCours(etat, cid); if (!q || !etat.nationales?.[q.k] && !etat.coupes?.[q.k]) return; const s = ves()?.enCourse(etat, cid, q.k); if (s === 2) finBut(etat, cid, true); else if (!s) finBut(etat, cid, false);
  }
  // Fin de saison, une fois le bilan écrit : le championnat, l'Europe, la montée et le maintien sont connus.
  function finSaison(etat) {
    for (const e of etat.entraineurs) {
      const cid = e.club, q = G(etat, cid) && enCours(etat, cid); if (!q) continue; const b = e.bilan[e.bilan.length - 1], id = b.ligue || ligueDe(etat, cid);
      finBut(etat, cid, q.k === 'titre' ? b.rang === 1 : q.k === 'montee' ? b.mouv > 0 : q.k === 'maintien' ? !(b.mouv < 0) && (!!div()?.sous(id) || b.rang <= membres(etat, id).length - champ(id).relegables) : q.k === 'europe' ? ['ucl', 'uel', 'uecl'].some(k => etat.qualifies?.[k]?.includes(cid)) : (etat.nationales?.[q.k] || etat.coupes?.[q.k])?.vainqueur === cid);
    }
  }
  function nouvelleSaison(etat, cid) { const g = G(etat, cid); for (const k of ['pmatch', 'pbut', 'pcompte', 'pderniere']) delete g[k]; }

  /* ----- Chaque jour : une promesse devenue inutile, l'adjoint qui s'en occupe, ou le capitaine qui demande ----- */
  function jour(etat, cid) {
    const g = G(etat, cid), e = coach(etat, cid); if (!g || !e || etat.termine) return; if (g.pmatch && !promise(etat, cid)) delete g.pmatch;
    const m = mode(etat, cid); if (m === 'non' || g.pmatch) return;
    if (m === 'adjoint') { const P = grand(etat, cid, 1), a = P && conseil(etat, cid, P); if (a?.n) promettre(etat, cid, a.n, true); return; }
    // Le capitaine vient te voir avant un match vraiment décisif, trois fois par saison au plus. Un derby a déjà son message.
    const d = g.pdem?.s === etat.saison ? g.pdem : null; if (d && (d.l.length >= 3 || etat.jour - d.l[d.l.length - 1] < 35)) return; const P = grand(etat, cid, 3); if (!P || !P.q || P.p < 5 || P.r === 'rival' || usure(etat, cid) < 1 || fixe('prime' + P.cle) < .3) return;
    const j = g.capitaine && joueur(etat, g.capitaine); if (!j || choix(etat, cid)[0].refus) return; (d || (g.pdem = { s: etat.saison, l: [] })).l.push(etat.jour);
    dire(etat, cid, 'joueur', 'Une prime pour ce match ?', `${j.nom} vient te voir au nom du groupe : « Coach, on joue contre ${nomme(P.adv)} ${dans(P.q)}. Une prime en cas de victoire nous ferait vraiment plaisir. »`, { doux: 1, prime: P.cle, fiche: j.id });
  }
  return { NIVEAUX, mode, compte, enveloppe, usure, grand, promise, possible, choix, conseil, promettre, buts, enCours, empeche, conseilBut, promettreBut, nomBut, retirer, bonus, apresMatch, evenements, finSaison, nouvelleSaison, jour, dans, direForce };
};
Object.assign(racine.Primes, { NIVEAUX, OBJECTIF });
})(typeof globalThis !== 'undefined' ? globalThis : window);
