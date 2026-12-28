/* Derbys et rivalités : quels matchs sont à part, et ce que cela change.
   Les rivalités viennent de donnees/rivaux.js. Aucun affichage ici, et aucun tirage du hasard de la partie :
   sans rival en face, un match donne exactement le même résultat qu'avant.
   État, en champs facultatifs : e.duels (bilan de l'entraîneur contre chaque rival), g.derby (prochain derby : annonce et préparation). */
(function (racine) {
'use strict';
const FORCES = ['', 'Petite rivalité', 'Grand match', 'Très grand match'], DELAI = 6;
/* Préparer un derby. s : ton du choix. Tout de suite, x : supporters, e : moral, f : condition physique.
   Le jour du match, m : force en plus, c : cartons (0, comme un match normal). d : supporters en plus si le match est perdu. */
const PREPAS = {
  ouvert: { nom: 'Ouvrir l’entraînement aux supporters', aide: 'Supporters et joueurs contents. En cas de défaite, la déception sera plus forte.', s: 1, x: 2, e: 1, m: .35, d: -3 },
  calme: { nom: 'S’entraîner loin du bruit', aide: 'Les joueurs récupèrent, et prendront moins de cartons.', s: 0, f: 4, c: 0 },
  fort: { nom: 'Rappeler ce que ce match représente', aide: 'L’équipe sera plus forte, mais prendra plus de cartons.', s: -1, m: .65, c: 1.6 },
};
const ERREURS = [.35, .25, .15, .08, .03];

racine.Derbys = function (c, o) {
  const { club, clubs, effectif, force, forme, estHumain, fixe, borne } = c, { G, bouger, dire, med, ves } = o;
  const PAIRES = new Map((racine.RIVAUX || []).map(([a, b, f, genre, nom]) => [cleDe(a, b), { f, genre, nom }]));
  function cleDe(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
  const nomme = cid => med()?.nomme(cid) || club(cid).nom, maj = t => t[0].toUpperCase() + t.slice(1);
  // Rivalité vue par le club cid : titre pour un en-tête, le et du pour une phrase.
  function entre(cid, adv) {
    const p = PAIRES.get(cleDe(cid, adv)); if (!p) return null;
    const le = !p.nom ? 'le match contre ' + nomme(adv) : /^Le /.test(p.nom) ? 'le ' + p.nom.slice(3) : /^(Derby|Choc) /.test(p.nom) ? 'le ' + p.nom[0].toLowerCase() + p.nom.slice(1) : 'le ' + p.nom;
    return { ...p, adv, titre: p.nom || 'Match de rivaux', le, Le: maj(le), du: 'du' + le.slice(2), au: 'au' + le.slice(2) };
  }
  const forceDe = (a, b) => PAIRES.get(cleDe(a, b))?.f || 0;
  const rivaux = cid => Object.keys(clubs).filter(k => k !== cid && forceDe(cid, k)).map(k => entre(cid, k)).sort((a, b) => b.f - a.f);

  /* ----- Bilan de l'entraîneur contre chaque rival ----- */
  const coach = (etat, cid) => etat.entraineurs.find(e => e.club === cid);
  // Matchs du club déjà joués cette saison, toutes compétitions confondues.
  function joues(etat, cid) {
    const l = etat.champs[c.ligueDe(etat, cid)].journees.flat();
    for (const x of Object.values(etat.nationales || {})) l.push(...x.tours.flat());
    for (const x of Object.values(etat.barrages || {})) l.push(...x.l);
    for (const x of Object.values(etat.coupes || {})) l.push(...x.ligue.flat(), ...x.tours.flat().flatMap(d => d.m));
    return l.filter(m => Number.isInteger(m[2]) && (m[0] === cid || m[1] === cid));
  }
  function noter(D, cid, adv, r, pour, contre, s) { const d = D[cid + '-' + adv] ??= { g: 0, n: 0, p: 0, l: [] }; d[r > 0 ? 'g' : r < 0 ? 'p' : 'n']++; d.l.push([r, pour, contre, s]); if (d.l.length > 6) d.l.shift(); }
  // Une ancienne partie retrouve les derbys de la saison en cours, si l'entraîneur était déjà là.
  function duels(etat, e) {
    if (e.duels) return e.duels; const D = e.duels = {}; if (e.depuis?.s === etat.saison && !e.depuis.ete) return D;
    for (const [a, b, x, y, t] of joues(etat, e.club)) { const chez = a === e.club, adv = chez ? b : a; if (forceDe(e.club, adv)) noter(D, e.club, adv, (Math.sign(x - y) || (t ? Math.sign(t[0] - t[1]) : 0)) * (chez ? 1 : -1), chez ? x : y, chez ? y : x, etat.saison); }
    return D;
  }
  const bilan = (etat, cid, adv) => { const e = coach(etat, cid); return e && duels(etat, e)[cid + '-' + adv] || { g: 0, n: 0, p: 0, l: [] }; };
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  const direBilan = b => b.g + b.n + b.p ? `${pluriel(b.g, 'victoire')}, ${pluriel(b.n, 'nul')}, ${pluriel(b.p, 'défaite')}` : 'Aucun match avec toi';

  /* ----- Le prochain derby ----- */
  const cleMatch = (etat, x) => [etat.saison, x.competition, x.ligne[0], x.ligne[1]].join('-');
  // Le prochain match, si c'est contre un rival. q : jours qui restent.
  function prochain(etat, cid) {
    const x = !etat.termine && o.prochain(etat, cid); if (!x) return null; const adv = x.ligne[0] === cid ? x.ligne[1] : x.ligne[0], D = entre(cid, adv);
    return D && { ...D, x, chez: x.ligne[0] === cid, q: Math.max(0, x.jour - etat.jour), cle: cleMatch(etat, x) };
  }
  const choisi = (etat, cid, cle) => { const d = G(etat, cid)?.derby; return d && d.cle === cle && PREPAS[d.k] ? d.k : ''; };
  const dans = q => q <= 0 ? 'aujourd’hui' : q === 1 ? 'demain' : `dans ${q} jours`;
  // Chaque jour : le derby est annoncé quelques jours avant, une seule fois.
  function jour(etat, cid) {
    const e = coach(etat, cid), g = G(etat, cid); if (!g || !e) return; duels(etat, e); const P = prochain(etat, cid); if (!P || !P.q || P.q > DELAI || g.derby?.cle === P.cle) return;
    g.derby = { cle: P.cle }; const b = bilan(etat, cid, P.adv);
    dire(etat, cid, 'club', `${P.titre} ${dans(P.q)}`, `Tu ${P.x.options?.neutre ? 'joues contre' : P.chez ? 'reçois' : 'vas chez'} ${nomme(P.adv)}, ton rival. ${b.g + b.n + b.p ? `Ton bilan : ${direBilan(b)}. ` : ''}Les supporters attendent ce match plus que les autres.`, { derby: P.cle, ...(P.f < 2 ? { doux: 1 } : {}) });
    med()?.derbyProche(etat, cid, P, P.q); if (P.f > 1) ves()?.poster(etat, cid, 'derbyav');
  }

  /* ----- Préparer le derby : un seul choix, facultatif ----- */
  const possible = (etat, cid) => { const P = prochain(etat, cid); return P && P.q >= 1 && P.q <= DELAI && !choisi(etat, cid, P.cle) ? P : null; };
  function avis(etat, cid, P) {
    const a = G(etat, cid).staff.adjoint, l = effectif(etat, cid).slice().sort((x, y) => y.note - x.note).slice(0, 14), f = l.reduce((t, j) => t + forme(etat, j.id), 0) / (l.length || 1), ecart = force(etat, P.adv) - force(etat, cid) + (P.chez ? -1 : 1);
    const notes = { calme: f < 80 ? 1 : .1, fort: .3 + borne(ecart * .12, -.3, .6), ouvert: .5 }, tri = Object.keys(notes).sort((x, y) => notes[y] - notes[x]), k = tri[fixe('derby' + P.cle + cid) < ERREURS[a.niv - 1] ? 1 : 0];
    return { nom: a.nom, k, t: { calme: 'trouve que le groupe a besoin de calme.', fort: 'pense qu’il faudra beaucoup d’envie pour gagner.', ouvert: 'pense que les supporters peuvent porter l’équipe.' }[k] };
  }
  function preparer(etat, cid, k) {
    const P = possible(etat, cid), p = PREPAS[k]; if (!P || !p) return { erreur: 'La préparation de ce match est terminée.' }; const g = G(etat, cid), l = effectif(etat, cid), ef = []; g.derby = { cle: P.cle, k };
    if (p.x) { g.supporters = borne(g.supporters + p.x, 0, 100); ef.push([1, 'Les supporters adorent l’idée.']); }
    if (p.e) { for (const j of l) bouger(etat, j.id, p.e); ef.push([1, 'Le moral du groupe monte un peu.']); }
    if (p.f) { for (const j of l) { const n = forme(etat, j.id) + p.f; if (n >= 100) delete etat.forme[j.id]; else etat.forme[j.id] = n; } ef.push([1, `Condition : +${p.f} % pour tout le monde.`]); }
    if (p.m) ef.push([1, p.m > .5 ? 'L’équipe sera plus forte le jour du match.' : 'L’équipe sera un peu plus forte le jour du match.']);
    if (p.c !== undefined) ef.push(p.c ? [-1, 'Plus de risque de cartons.'] : [1, 'Moins de risque de cartons.']); if (p.d) ef.push([0, 'Si tu perds, les supporters seront plus déçus.']);
    return { k, nom: p.nom, ef, P };
  }

  /* ----- Pendant le match ----- */
  // Plus de cartons des deux côtés, et un écart de niveau qui compte un peu moins : tout le monde joue son match.
  function installer(etat, m) {
    const D = entre(m.dom.club, m.ext.club); if (!D) return; const e = force(etat, m.dom.club) + (m.neutre ? 0 : 1) - force(etat, m.ext.club), v = Math.min(1.2, Math.abs(e) * .04 * D.f), cle = [etat.saison, m.dom.comp, m.dom.club, m.ext.club].join('-');
    m.derby = { ...D, plus: [e < 0 ? v : 0, e > 0 ? v : 0], tension: [1 + .1 * D.f, 1 + .1 * D.f] };
    [m.dom, m.ext].forEach((cp, i) => { const p = estHumain(etat, cp.club) && PREPAS[choisi(etat, cp.club, cle)]; if (!p) return; m.derby.plus[i] += p.m || 0; if (p.c !== undefined) m.derby.tension[i] = 1 + .1 * D.f * p.c; });
  }

  /* ----- Après le match : tout compte plus fort ----- */
  function apresMatch(etat, cid, m, cp) {
    const dom = cp === m.dom, adv = dom ? m.ext : m.dom, D = entre(cid, adv.club), e = coach(etat, cid), g = G(etat, cid); if (!D || !e) return;
    const r = Math.sign(cp.buts - adv.buts) || (m.tab ? Math.sign(m.tab[0] - m.tab[1]) * (dom ? 1 : -1) : 0), chez = m.neutre ? 0 : dom ? 1 : -1, s = r * 3 - borne((force(etat, cid) + chez - force(etat, adv.club)) * .28, -2.4, 2.4), k = choisi(etat, cid, [etat.saison, cp.comp, m.dom.club, m.ext.club].join('-')), avant = g.supporters;
    // duels(…) d'abord : pour une ancienne partie, ce match n'est pas encore écrit dans le calendrier.
    noter(duels(etat, e), cid, adv.club, r, cp.buts, adv.buts, etat.saison);
    g.supporters = borne(g.supporters + s * .4 * D.f + (r < 0 && PREPAS[k]?.d || 0), 0, 100); g.confiance = borne(g.confiance + s * .16 * D.f, 0, 100); for (const j of effectif(etat, cid)) bouger(etat, j.id, s * .14 * D.f); if (r > 0) e.xp = (e.xp || 0) + 4 * D.f;
    const n = Math.round(g.supporters) - Math.round(avant);
    dire(etat, cid, 'club', `${D.titre} : ${r > 0 ? 'victoire' : r < 0 ? 'défaite' : 'match nul'} ${Math.max(cp.buts, adv.buts)}-${Math.min(cp.buts, adv.buts)}`, `${r > 0 ? ({ ville: 'Toute la ville', region: 'Toute la région', pays: 'Tout le pays' })[D.genre] + ' en parle.' : r < 0 ? 'Les supporters ont du mal à l’accepter.' : 'Personne ne gagne, et la rivalité continue.'}${n ? ` Soutien des supporters : ${n > 0 ? '+' : '−'}${Math.abs(n)} %.` : ''} Ton bilan contre ${nomme(adv.club)} : ${direBilan(bilan(etat, cid, adv.club))}.`, { page: 'direction', doux: 1 });
  }

  /* ----- Tribunes et transferts ----- */
  const foule = (cid, adv) => adv ? .04 * forceDe(cid, adv) : 0;
  // Un rival vend plus cher.
  const surcout = (cid, vendeur) => 1 + .07 * (cid && vendeur ? forceDe(cid, vendeur) : 0);
  const POIDS = { 'Joueur clé': 1.6, Titulaire: 1.2, Rotation: .7 };
  // Colère des supporters si ce joueur part chez un rival, de 0 à 7 environ.
  const colere = (cid, vers, statut) => 1.5 * forceDe(cid, vers) * (POIDS[statut] || .3);
  function vendu(etat, cid, vers, statut) { const v = colere(cid, vers, statut), g = G(etat, cid); if (v && g) g.supporters = borne(g.supporters - v, 0, 100); }
  function achete(etat, cid, de) { const f = forceDe(cid, de), g = G(etat, cid); if (f && g) g.supporters = borne(g.supporters + .6 * f, 0, 100); }
  // L'entraîneur arrive de chez un rival : l'accueil est plus froid. Renvoie la rivalité, ou null.
  const transfuge = (etat, cid) => { const p = coach(etat, cid)?.postes?.at(-1); return p && p.vers === cid && (p.ete ? etat.saison === p.s + 1 : etat.saison === p.s) ? entre(cid, p.de) : null; };
  function arrivee(etat, cid) { const D = transfuge(etat, cid), g = G(etat, cid); if (D && g) g.supporters = borne(g.supporters - 6 * D.f, 0, 100); }

  return { PREPAS, FORCES, entre, forceDe, rivaux, bilan, direBilan, prochain, choisi, possible, avis, preparer, jour, dans, installer, apresMatch, foule, surcout, colere, vendu, achete, transfuge, arrivee };
};
Object.assign(racine.Derbys, { PREPAS, FORCES });
})(typeof globalThis !== 'undefined' ? globalThis : window);
