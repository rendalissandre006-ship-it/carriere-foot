/* Musée du club : vrais palmarès, titres de la partie, records, légendes et meilleurs onze.
   Les titres d'avant la partie viennent de donnees/palmares.js. Tout le reste commence avec la partie.
   Aucun affichage ici, et aucun tirage du hasard : avec ou sans musée, les matchs donnent exactement les mêmes résultats.
   État, en champs facultatifs : etat.musee[club], gardé même quand l'entraîneur part.
     d : [saison, jour] du premier jour suivi        m : nombre de matchs suivis
     n : { joueur : [nom, poste] }                   s : { saison : { joueur : [matchs, buts, passes, total des notes] } }
     b : { saison : [championnat, rang, points, buts marqués, buts encaissés] }
     r : records des matchs et des transferts        h : [victoires, matchs sans défaite] de suite, en cours
     l : légendes, [{ id, s }], une par saison au plus */
(function (racine) {
'use strict';
const SEUIL = 40, RODAGE = 12; // matchs avant de pouvoir devenir une légende, matchs suivis avant d'annoncer un record
const NATIONS = { 'ligue-1': 'de France', 'premier-league': 'd’Angleterre', liga: 'd’Espagne', 'serie-a': 'd’Italie', bundesliga: 'd’Allemagne' };
const EUROPE = ['ucl', 'uel', 'uecl'], GRANDS = ['champ', 'cn', 'ucl', 'uel', 'uecl', 'cdc', 'autre'], IMAGES = { ucl: 'ucl', champ: 'championnat', cn: 'coupe', uel: 'uel', uecl: 'uecl', cdc: 'club', autre: 'club', bas: 'championnat', montee: 'montee' };
const PALIERS = [[0, [100, 150, 200, 300, 400], 'matchs'], [1, [50, 100, 150, 200], 'buts']];
const POIDS = { G: 8, D: 4, M: 2.6, A: 2 }, PLANS = ['4-3-3', '4-2-3-1', '4-4-2', '3-4-3', '3-5-2', '4-5-1'];

racine.Musee = function (c, o) {
  const { club, champ, ligueDe, effectif, joueur, classement, nationales, CRENEAUX } = c, { G, bouger, dire, montant, med, der } = o, VRAIS = racine.PALMARES || {};
  const nomme = k => med()?.nomme(k) || club(k).nom, nomDe = (mu, id) => mu.n[id]?.[0] || c.origine(id)?.nom || 'Un joueur', s = (n, mot) => `${n} ${mot}${n > 1 && !/s$/.test(mot) ? 's' : ''}`, anneeDe = saison => 2026 + saison; // un titre porte l'année où la saison finit
  const bilan = (etat, cid) => { const id = ligueDe(etat, cid), t = classement(etat, id), i = t.findIndex(x => x.club === cid), x = t[i]; return [id, i + 1, x.pts, x.bp, x.bc]; };
  const plus = (a, b) => { for (let i = 0; i < 4; i++) a[i] = Math.round((a[i] + b[i]) * 10) / 10; return a; };

  /* ----- Le registre du club ----- */
  // Les matchs déjà joués cette saison, dans l'ordre : { jour, l : ligne du match, comp }.
  function joues(etat, cid) {
    const L = [], M = racine.Moteur, met = (l, jour, comp) => { if (l && l[2] !== null && (l[0] === cid || l[1] === cid)) L.push({ jour, l, comp }); };
    CRENEAUX.forEach((k, i) => { for (const x of c.matchsDuCreneau(etat, i)) met(x.ligne, k.jour, x.competition); });
    for (const n of Object.values(etat.nationales || {})) n.tours.forEach((t, i) => { for (const l of t) met(l, M.JOURS_COUPE[c.defCoupe(n.id).debut + i], n.id); });
    for (const [id, b] of Object.entries(etat.barrages || {})) b.l.forEach((l, i) => met(l, M.JOURS_BARRAGES[i], id));
    return L.sort((a, b) => a.jour - b.jour);
  }
  function neuf(etat, cid) {
    const mu = { d: [etat.saison, etat.jour], m: 0, n: {}, s: {}, b: {}, r: {}, h: [0, 0], l: [] }, S = {};
    // Une partie plus ancienne que le musée : on reprend tout ce qu'elle sait encore.
    for (const j of effectif(etat, cid)) { const t = Object.values(etat.fiches?.[j.id] || {}).reduce(plus, [0, 0, 0, 0]); if (t[0]) { S[j.id] = t; mu.n[j.id] = [j.nom, j.poste]; } } if (Object.keys(S).length) mu.s[etat.saison] = S;
    for (const { jour, l, comp } of joues(etat, cid)) { const i = l[0] === cid ? 0 : 1; mu.d[1] = Math.min(mu.d[1], jour); resultat(mu, l[2 + i], l[3 - i], { adv: l[1 - i], c: comp, s: etat.saison, j: jour }); }
    for (const e of etat.entraineurs) for (const b of e.bilan) if (b.club === cid && !mu.b[b.saison]) { mu.b[b.saison] = b.saison === etat.saison ? bilan(etat, cid) : [b.ligue || ligueDe(etat, cid), b.rang]; if (b.saison < mu.d[0]) mu.d = [b.saison, 0]; }
    for (const x of [...etat.mouvements].reverse()) if (x.de === cid || x.vers === cid) marche(mu, cid, x);
    return mu;
  }
  // Lire ne crée rien ; seuls un match, un transfert ou le début d'une partie ouvrent le registre.
  const lire = (etat, cid) => etat.musee?.[cid] || neuf(etat, cid), ouvrir = (etat, cid) => (etat.musee ??= {})[cid] ??= neuf(etat, cid);
  const preparer = (etat, cid) => { ouvrir(etat, cid); };

  /* ----- Records ----- */
  // Chaque fonction renvoie les records battus, sans compter ceux qui viennent de naître.
  function resultat(mu, a, b, quand) {
    const r = mu.r, L = [], bat = (k, v) => { const deja = r[k]; r[k] = v; if (deja) L.push(k); }, x = { a, b, ...quand }; mu.m++;
    const loin = (q, d, t) => !q || d > Math.abs(q.a - q.b) || d === Math.abs(q.a - q.b) && t > q.a + q.b;
    if (a > b && loin(r.large, a - b, a + b)) bat('large', x); if (a < b && loin(r.lourde, b - a, a + b)) bat('lourde', x); if (a + b > 5 && a + b > (r.fou ? r.fou.a + r.fou.b : 0)) bat('fou', x);
    // Séries : v, la longueur ; ici, 1 tant que la série du record continue. Elle n'est annoncée qu'une fois.
    [['vic', a > b, 3], ['inv', a >= b, 6]].forEach(([k, ok, mini], i) => { const q = r[k]; if (!ok) { mu.h[i] = 0; if (q) delete q.ici; return; } const n = ++mu.h[i]; if (q?.ici) Object.assign(q, { v: n, s: quand.s, j: quand.j }); else if (n > (q?.v || 1)) { r[k] = { v: n, s: quand.s, j: quand.j, ici: 1 }; if (q && q.v >= mini) L.push(k); } });
    return L;
  }
  function marche(mu, cid, x) { if (!(x.prix > 0)) return ''; // prêt ou joueur libre : pas de prix
    const k = x.vers === cid ? 'achat' : 'vente'; if (x.prix <= (mu.r[k]?.v || 0)) return ''; mu.r[k] = { v: x.prix, id: x.id, nom: x.nom, adv: k === 'achat' ? x.de : x.vers, s: x.s, j: x.j }; return k; }
  function transfert(etat, j, de, vers, prix) { for (const k of [de, vers]) if (etat.gestion?.[k] || etat.musee?.[k]) marche(ouvrir(etat, k), k, { de, vers, prix, id: j.id, nom: j.nom, s: etat.saison, j: etat.jour }); }

  function apresMatch(etat, cid, m, cp, notes) {
    const suivi = !!etat.musee?.[cid], mu = ouvrir(etat, cid), dom = cp === m.dom, adv = dom ? m.ext : m.dom, S = mu.s[etat.saison] ??= {}, quand = { adv: adv.club, c: cp.comp, s: etat.saison, j: etat.jour }, B = {}, P = {}, r = mu.r;
    for (const e of m.evenements) if (e.type === 'but') { if (e.joueur) B[e.joueur] = (B[e.joueur] || 0) + 1; if (e.passe) P[e.passe] = (P[e.passe] || 0) + 1; }
    const tout = {}; for (const an in mu.s) for (const id in mu.s[an]) plus(tout[id] ??= [0, 0, 0, 0], mu.s[an][id]);
    const avant = Object.entries(mu.s).filter(([an]) => +an < etat.saison).flatMap(([, x]) => Object.values(x)), topSaison = Math.max(0, ...avant.map(x => x[1])), L = resultat(mu, cp.buts, adv.buts, quand), nouveau = [];
    for (const id of new Set([...cp.onze, ...cp.sortis, ...cp.exclus])) {
      const j = id && joueur(etat, id); if (!j) continue; const b = B[id] || 0, n = notes?.[id] || 6, x = S[id] ??= [0, 0, 0, 0], t0 = tout[id] || [0, 0, 0, 0]; mu.n[id] = [j.nom, j.poste];
      if (suivi) plus(x, [1, b, P[id] || 0, n]); const t1 = suivi ? plus([...t0], [1, b, 0, n]) : t0; // au premier match d'une vieille partie, les fiches comptent déjà ce match
      if (b > 1 && b > (r.coup?.v || 0)) { if (r.coup) L.push('coup'); r.coup = { v: b, id, ...quand }; } if (n > (r.note?.v || 7)) r.note = { v: n, id, ...quand };
      if (b && j.age < (r.jeune?.v || 99)) { if (r.jeune && j.age < 19) L.push('jeune'); r.jeune = { v: j.age, id, ...quand }; }
      for (const [i, marches, mot] of PALIERS) { const p = marches.find(p => t0[i] < p && t1[i] >= p); if (p) nouveau.push(`${j.nom} atteint ${p} ${mot} avec le club. ${i ? 'Les défenses s’en souviennent.' : 'Peu de joueurs sont aussi fidèles.'}`); }
      const autres = b ? Math.max(0, ...Object.entries(tout).filter(([k]) => k !== id).map(([, x]) => x[1])) : 0; if (b && autres >= 20 && t0[1] <= autres && t1[1] > autres) nouveau.push(`${j.nom} devient le meilleur buteur du club depuis le début de ta partie, avec ${t1[1]} buts.`);
      if (b && topSaison >= 10 && x[1] > topSaison && x[1] - b <= topSaison) nouveau.push(`${j.nom} a marqué ${x[1]} buts cette saison : aucun joueur du club n’en avait mis autant dans ta partie.`);
    }
    const g = G(etat, cid); if (dom && !m.neutre && g?.affluence > (r.foule?.v || 0)) r.foule = { v: g.affluence, ...quand };
    // Au plus une annonce par match, et rien pendant les premiers matchs suivis : tout serait un record.
    if (mu.m > RODAGE) {
      const T = { coup: () => `${nomDe(mu, r.coup.id)} marque ${r.coup.v} buts dans le même match.`, vic: () => `${r.vic.v} victoires de suite : le club n’avait jamais fait mieux dans ta partie.`, large: () => `Victoire ${r.large.a}-${r.large.b} contre ${nomme(adv.club)} : c’est la plus large de ta partie avec ce club.`, inv: () => `${r.inv.v} matchs de suite sans défaite : le club n’avait jamais fait mieux dans ta partie.`, jeune: () => `${nomDe(mu, r.jeune.id)} marque à ${r.jeune.v} ans : c’est le plus jeune buteur du club dans ta partie.` };
      const t = nouveau[0] || T[Object.keys(T).find(k => L.includes(k))]?.(); if (t) dire(etat, cid, 'club', nouveau[0] ? 'Un joueur entre dans l’histoire' : 'Nouveau record du club', t, { doux: 1, page: 'musee', musee: nouveau[0] ? 'legendes' : 'records' });
    }
  }
  // Fin de saison, une fois le bilan écrit.
  function finSaison(etat) {
    for (const e of etat.entraineurs) {
      const cid = e.club, mu = ouvrir(etat, cid), S = Object.entries(mu.s[etat.saison] || {}); mu.b[etat.saison] = bilan(etat, cid); if (S.length < 11) continue;
      const but = S.reduce((a, b) => b[1][1] > a[1][1] ? b : a), roi = onze(etat, cid, etat.saison).l.reduce((a, b) => (b?.v || 0) > (a?.v || 0) ? b : a);
      dire(etat, cid, 'club', 'Ta saison entre au musée', `Le meilleur onze de la saison t’y attend.${but[1][1] ? ` Meilleur buteur : ${nomDe(mu, but[0])}, ${s(but[1][1], 'but')}.` : ''}${roi ? ` Le plus régulier : ${roi.nom}.` : ''}`, { doux: 1, page: 'musee', musee: 'onze' });
    }
  }
  // Nouvelle saison : les grands joueurs partis pendant l'été ont peut-être leur place au mur.
  function nouvelleSaison(etat, cid) {
    const mu = ouvrir(etat, cid), la = new Set(effectif(etat, cid).map(j => j.id)), l = carrieres(etat, cid).filter(x => x.m >= SEUIL && mu.s[etat.saison - 1]?.[x.id] && !la.has(x.id) && !legende(mu, x.id)).slice(0, 3); if (!l.length) return;
    dire(etat, cid, 'club', l.length > 1 ? 'Des joueurs importants sont partis' : 'Un joueur important est parti', `${l.map(x => `${x.nom} (${s(x.m, 'match')}${x.b ? ', ' + s(x.b, 'but') : ''})`).join(', ')}. Tu peux ${l.length > 1 ? 'leur' : 'lui'} rendre hommage au musée du club.`, { doux: 1, page: 'musee', musee: 'legendes' });
  }
  const QUAND = { large: 'Plus large victoire', lourde: 'Plus lourde défaite', fou: 'Match avec le plus de buts', vic: 'Victoires de suite', inv: 'Matchs de suite sans défaite', foule: 'Meilleure affluence' };
  // Les records à afficher, par famille. v : la valeur ; id : joueur ; adv : l'autre club ; c, s, j : compétition, saison et jour.
  function records(etat, cid) {
    const mu = lire(etat, cid), r = mu.r, A = [], J = [], C = [], F = n => n.toLocaleString('fr-FR'), an = Object.entries(mu.s), max = i => an.flatMap(([a, x]) => Object.entries(x).map(([id, t]) => ({ id, s: +a, v: t[i] }))).reduce((a, b) => b.v > (a?.v || 0) ? b : a, null);
    for (const k of ['large', 'lourde', 'fou']) if (r[k]) A.push({ ...r[k], k, nom: QUAND[k], v: `${r[k].a}-${r[k].b}` });
    for (const k of ['vic', 'inv']) if (r[k]?.v > 1) A.push({ ...r[k], k, nom: QUAND[k], enCours: !!r[k].ici }); if (r.foule) A.push({ ...r.foule, k: 'foule', nom: QUAND.foule, v: F(r.foule.v) });
    const but = max(1), passe = max(2); if (but?.v) J.push({ ...but, k: 'but', nom: 'Buts en une saison' }); if (passe?.v) J.push({ ...passe, k: 'passe', nom: 'Passes décisives en une saison' });
    if (r.coup) J.push({ ...r.coup, k: 'coup', nom: 'Buts en un match' }); if (r.note) J.push({ ...r.note, k: 'note', nom: 'Meilleure note en un match', v: r.note.v.toFixed(1).replace('.', ',') }); if (r.jeune) J.push({ ...r.jeune, k: 'jeune', nom: 'Plus jeune buteur', v: r.jeune.v + ' ans' });
    // Classement : la première division passe avant la deuxième, puis le meilleur rang.
    const B = Object.entries(mu.b).map(([a, b]) => ({ s: +a, id0: b[0], rang: b[1], pts: b[2] })), haut = B.slice().sort((a, b) => !!champ(a.id0)?.monte - !!champ(b.id0)?.monte || a.rang - b.rang || b.s - a.s)[0], pts = B.filter(b => b.pts).sort((a, b) => b.pts - a.pts)[0];
    if (haut) C.push({ k: 'rang', nom: 'Meilleur classement', v: haut.rang + (haut.rang > 1 ? 'e' : 'er'), c: haut.id0, s: haut.s }); if (pts) C.push({ k: 'pts', nom: 'Points en une saison', v: pts.pts, c: pts.id0, s: pts.s });
    for (const [k, n] of [['achat', 'Plus gros achat'], ['vente', 'Plus grosse vente']]) if (r[k]) C.push({ ...r[k], k, nom: n, v: montant(r[k].v), qui: r[k].nom });
    for (const x of [...J, ...C]) if (x.id) x.qui ??= nomDe(mu, x.id); return [['Les matchs', A], ['Les joueurs', J], ['Les saisons et les transferts', C]].filter(x => x[1].length);
  }

  /* ----- Vitrine : les vrais titres d'avant, puis ceux de la partie ----- */
  const sommet = cid => { const k = club(cid).championnat; return champ(k)?.monte || k; }, coupeDe = cid => nationales.find(d => d.championnat === sommet(cid))?.id;
  const nomTitre = (cid, k) => k === 'champ' ? 'Championnat ' + (NATIONS[sommet(cid)] || 'national') : k === 'cn' ? c.nomComp(coupeDe(cid)) : k === 'cdc' ? 'Coupe des Coupes' : k === 'autre' ? VRAIS[cid].autre[0] : k === 'bas' ? 'Champion de ' + champ(club(cid).championnat).nom : k === 'montee' ? 'Montée en ' + champ(sommet(cid)).nom : c.nomComp(k);
  // surs : titres de la saison en cours déjà certains (Carriere.titres). etat peut manquer, avant de commencer une partie.
  function vitrine(etat, cid, surs = []) {
    const R = VRAIS[cid] || {}, haut = sommet(cid), cn = coupeDe(cid), T = Object.fromEntries([...GRANDS, 'bas', 'montee'].map(k => [k, []])), met = (k, saison) => { if (T[k] && !T[k].some(x => x.s === saison)) T[k].push({ s: saison, toi: etat.entraineurs.some(e => saison === etat.saison && e.club === cid || e.bilan.some(b => b.saison === saison && b.club === cid)) }); };
    for (const p of etat?.palmares || []) {
      for (const [id, v] of Object.entries(p.champions || {})) if (v === cid) met(id === haut ? 'champ' : 'bas', p.saison); if (p.nationales?.[cn] === cid) met('cn', p.saison); for (const k of EUROPE) if (p.coupes?.[k] === cid) met(k, p.saison);
      if (p.divisions?.some(d => d.montent.includes(cid))) met('montee', p.saison);
    }
    if (etat && !etat.palmares.some(p => p.saison === etat.saison)) { if (etat.nationales?.[cn]?.vainqueur === cid) met('cn', etat.saison); for (const k of EUROPE) if (etat.coupes?.[k]?.vainqueur === cid) met(k, etat.saison); for (const x of surs) if (x.type === 'championnat') met(x.comp === haut ? 'champ' : 'bas', etat.saison); }
    return [...GRANDS, 'bas', 'montee'].map(k => { const a = k === 'autre' ? R.autre && [1, R.autre[1]] : R[k], jeu = T[k]; return { k, img: IMAGES[k], avant: a ? a[0] : 0, an: jeu.length ? anneeDe(Math.max(...jeu.map(x => x.s))) : a ? a[1] : 0, vieux: a ? a[1] : 0, jeu, n: (a ? a[0] : 0) + jeu.length, toi: jeu.filter(x => x.toi).length, grand: GRANDS.includes(k) }; })
      .filter(x => x.n || ['champ', 'cn', ...EUROPE].includes(x.k)).map(x => ({ ...x, nom: nomTitre(cid, x.k) }));
  }
  // Trophées remis à la soirée de fin de saison à des joueurs du club : [{ k : trophée, l : [{ s, nom, id }] }].
  function persos(etat, cid) { const T = {}; for (const p of etat.palmares) for (const [k, l] of Object.entries(p.trophees || {})) if (l[0]?.club === cid && k !== 'club') (T[k] ??= []).push({ s: p.saison, nom: l[0].nom, id: l[0].id }); return Object.entries(T).map(([k, l]) => ({ k, l: l.reverse() })); }

  /* ----- Carrières et légendes ----- */
  const legende = (mu, id) => mu.l.find(x => x.id === id), corrige = (x, k) => (x[3] + 6.4 * k) / (x[0] + k); // une note tenue longtemps vaut plus qu'un seul grand match
  function carrieres(etat, cid) {
    const mu = lire(etat, cid), T = {}, la = new Set(effectif(etat, cid).map(j => j.id)), gains = {}; for (const x of vitrine(etat, cid)) if (x.k !== 'montee') for (const t of x.jeu) gains[t.s] = (gains[t.s] || 0) + 1;
    for (const an of Object.keys(mu.s).map(Number).sort((a, b) => a - b)) for (const [id, x] of Object.entries(mu.s[an])) { const t = T[id] ??= { id, nom: nomDe(mu, id), poste: mu.n[id]?.[1] || 'M', m: 0, b: 0, p: 0, total: 0, de: an, titres: 0, ici: la.has(id) }; t.m += x[0]; t.b += x[1]; t.p += x[2]; t.total += x[3]; t.a = an; if (x[0] > 4) t.titres += gains[an] || 0; }
    return Object.values(T).filter(t => t.m).map(t => { const note = t.total / t.m; return { ...t, note, mur: legende(mu, t.id)?.s, points: t.m * .5 + t.b * (POIDS[t.poste] || 2) + t.p * 1.4 + Math.max(0, note - 6.5) * t.m * .9 + t.titres * 9 }; }).sort((a, b) => b.points - a.points || b.m - a.m);
  }
  // Qui peut entrer au mur, du plus grand au moins grand. Le premier est celui que les supporters réclament.
  const candidats = (etat, cid, l = carrieres(etat, cid)) => l.filter(x => x.m >= SEUIL && !x.mur);
  // Les prochains à pouvoir y entrer, pour donner une idée du chemin.
  const presque = (etat, cid, l = carrieres(etat, cid)) => l.filter(x => x.m < SEUIL && x.ici).sort((a, b) => b.m - a.m || b.points - a.points).slice(0, 3);
  const place = (etat, cid) => !lire(etat, cid).l.some(x => x.s === etat.saison);
  function introniser(etat, cid, id) {
    const l = candidats(etat, cid), x = l.find(x => x.id === id); if (!x) return { erreur: `Il faut au moins ${SEUIL} matchs avec le club.` }; if (!place(etat, cid)) return { erreur: 'Une seule légende par saison. La prochaine place s’ouvre la saison prochaine.' };
    const mu = ouvrir(etat, cid), g = G(etat, cid), j = joueur(etat, id), rival = j && j.club !== cid && der()?.entre(cid, j.club), favori = l[0].id === id, ef = []; mu.l.push({ id, s: etat.saison });
    if (rival) ef.push([0, `Il joue maintenant chez un rival, ${nomme(j.club)} : les supporters sont partagés.`]); else { g.supporters = Math.min(100, g.supporters + (favori ? 4 : 2)); ef.push([1, favori ? 'C’est le joueur que les supporters réclamaient : ils sont ravis.' : 'Les supporters apprécient l’hommage.']); }
    if (x.ici) { bouger(etat, id, 9); g.cohesion = Math.min(100, g.cohesion + 1.5); ef.push([1, `${x.nom} est très fier : son moral monte.`], [1, 'Le groupe est un peu plus soudé.']); } else ef.push([0, j ? `Il a remercié le club depuis ${nomme(j.club)}.` : 'Il a pris sa retraite, et il est revenu au stade pour l’occasion.']);
    if (med()) med().publier(etat, cid, 'legende', { j: x.nom, m: s(x.m, 'match') }, { id }); return { x, favori, ef };
  }

  /* ----- Meilleur onze d'une saison, ou de toute la partie (saison 0) ----- */
  function onze(etat, cid, saison = 0) {
    const mu = lire(etat, cid), T = {}, K = saison ? 6 : 14; for (const an in mu.s) if (!saison || +an === saison) for (const id in mu.s[an]) plus(T[id] ??= [0, 0, 0, 0], mu.s[an][id]);
    const l = Object.entries(T).filter(([, x]) => x[0]).map(([id, x]) => ({ id, nom: nomDe(mu, id), poste: mu.n[id]?.[1] || 'M', m: x[0], b: x[1], p: x[2], note: x[3] / x[0], v: corrige(x, K) })), M = racine.Moteur; let mieux = null;
    const place = f => {
      const ps = M.postes(f), D = M.DISPOSITIONS[f], pris = new Set(), xi = Array(11).fill(null), paires = []; let total = 0;
      ps.forEach((p, i) => { for (const x of l) if (x.poste === p) paires.push([x.v * 10 - c.malusCote(x, D[i][2]), i, x]); });
      for (const [v, i, x] of paires.sort((a, b) => b[0] - a[0])) if (!xi[i] && !pris.has(x.id)) { xi[i] = x; pris.add(x.id); total += v; }
      // Deux joueurs de la même ligne échangent leur place quand le total y gagne.
      for (let i = 0; i < 11; i++) for (let n = i + 1; n < 11; n++) if (ps[i] === ps[n] && xi[i] && xi[n]) { const q = (x, k) => c.malusCote(x, D[k][2]); if (q(xi[i], n) + q(xi[n], i) < q(xi[i], i) + q(xi[n], n) - 1e-9) { total += q(xi[i], i) + q(xi[n], n) - q(xi[i], n) - q(xi[n], i);[xi[i], xi[n]] = [xi[n], xi[i]]; } }
      return { f, l: xi, total };
    };
    for (const f of PLANS) { const x = place(f); if (!mieux || x.total > mieux.total + 1e-9) mieux = x; } return mieux;
  }
  const saisons = (etat, cid) => Object.keys(lire(etat, cid).s).map(Number).sort((a, b) => b - a);
  return { SEUIL, lire, preparer, apresMatch, transfert, finSaison, nouvelleSaison, records, vitrine, persos, carrieres, candidats, presque, place, introniser, onze, saisons, nomTitre, anneeDe, legendes: (etat, cid) => lire(etat, cid).l };
};
})(typeof globalThis !== 'undefined' ? globalThis : window);
