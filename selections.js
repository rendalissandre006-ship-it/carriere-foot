/* Sélections nationales : convocations, Ligue des nations, qualifications, grandes compétitions d'été et poste de sélectionneur.
   Aucun affichage ici. Rien n'utilise le hasard de la partie, sauf les matchs que tu diriges toi-même.
   Une sélection est un club spécial, d'identifiant « s-FRA », dont l'effectif est la liste des joueurs appelés.

   etat.sel = { s: saison, g: [phases de groupes], q: quarts de la Ligue des nations, am: matchs amicaux par soirée, n: soirées jouées, ete: compétitions d'été, vu }
   etat.selSuite = { A, B : ligues A et B de la prochaine Ligue des nations }   etat.selPal = [{ an, id, v, f, b }]   etat.caps[joueur] = [sélections, buts]
   entraineur.pays = 'FRA', entraineur.sel = { c: confiance, l: liste choisie, b: [bilans], d: saison d'arrivée } */
(function (racine) {
'use strict';
// Huit soirées internationales, un mercredi sans autre match : six à l'automne, deux à la fin de l'hiver. Jours comptés depuis le premier match de la saison.
const SOIREES = [39, 53, 60, 74, 88, 102, 186, 214], QUOTAS = { G: 3, D: 8, M: 6, A: 6 }, ANNONCE = 2;
const TOURS = { 32: 'Seizièmes de finale', 16: 'Huitièmes de finale', 8: 'Quarts de finale', 4: 'Demi-finales', 2: 'Finale' }, DE = { 32: 'en seizièmes', 16: 'en huitièmes', 8: 'en quarts', 4: 'en demi-finale', 2: 'en finale' };
const COMPS = {
  ndlA: { nom: 'Ligue des nations, ligue A', court: 'Ligue des nations' }, ndlB: { nom: 'Ligue des nations, ligue B', court: 'Ligue des nations' },
  qeuro: { nom: 'Qualifications pour l’Euro', court: 'Qualifications Euro' }, qcan: { nom: 'Qualifications pour la CAN', court: 'Qualifications CAN' },
  qcmE: { nom: 'Qualifications Coupe du monde, Europe', court: 'Qualifications Mondial' }, qcmF: { nom: 'Qualifications Coupe du monde, Afrique', court: 'Qualifications Mondial' }, qcmS: { nom: 'Qualifications Coupe du monde, Amérique du Sud', court: 'Qualifications Mondial' },
  fndl: { nom: 'Ligue des nations, phase finale', court: 'Ligue des nations', la: 'la Ligue des nations' }, euro: { nom: 'Euro', court: 'Euro', la: 'l’Euro' }, can: { nom: 'Coupe d’Afrique des nations', court: 'CAN', la: 'la CAN' },
  copa: { nom: 'Copa América', court: 'Copa América', la: 'la Copa América' }, cm: { nom: 'Coupe du monde', court: 'Coupe du monde', la: 'la Coupe du monde' }, amical: { nom: 'Match amical', court: 'Match amical' },
};
racine.Selections = function (c, o) {
  const S = racine.SELECTIONS, { clubs, effectif, joueur, blesse, forme, fixe, borne, estHumain, CRENEAUX } = c, { G, bouger, dire } = o, joli = t => t[0].toUpperCase() + t.slice(1), slug = t => racine.Moteur.slug(t), CODES = Object.keys(S.nations), id = p => 's-' + p, code = cid => String(cid).startsWith('s-') ? cid.slice(2) : null;
  const nom = p => S.nations[p][0], art = p => S.nations[p][1], conf = p => S.nations[p][2], dirigeable = p => !!S.listes[p];
  // « la France », « l'Italie », « Israël » ; puis « de la France », « du Portugal ».
  const le = p => { const a = art(p); return (a === 'l’' ? a : a ? a + ' ' : '') + nom(p); }, du = p => { const a = art(p); return a === 'le' ? 'du ' + nom(p) : a === 'les' ? 'des ' + nom(p) : a ? 'de ' + le(p) : (/^[AEIOUH]/.test(nom(p)) ? 'd’' : 'de ') + nom(p); };
  const coachDe = (etat, p) => etat.entraineurs.find(e => e.pays === p), dirige = (etat, cid) => { const p = code(cid); return !!p && !!coachDe(etat, p); };
  const annee = etat => 2026 + etat.saison, cle = (etat, ...l) => [etat.cle, etat.saison, ...l].join('|');

  /* ----- Joueurs de chaque pays ----- */
  const reels = {}, cherche = {}; // reels : id du joueur -> pays de sa vraie liste ; horsJeu : joueurs des listes qui ne sont pas dans les clubs du jeu
  const horsJeu = {};
  for (const k in clubs) for (const j of clubs[k].joueurs) (cherche[slug(j.nom)] ??= []).push(j);
  for (const p in S.listes) { horsJeu[p] = []; for (const q in S.listes[p]) for (const t of S.listes[p][q].split(';')) {
    const [brut, ou, note] = t.split(',').map(x => x.trim()), [n, club] = brut.split('@'), l = ou ? [] : (cherche[slug(n)] || []).filter(j => !club || j.club === club);
    if (l.length) reels[(l.find(j => j.nat === p) || l[0]).id] = p; else horsJeu[p].push({ id: id(p) + '/' + slug(n), nom: n, poste: q, note: +note || 70, nat: p, hors: ou || 'Club non renseigné', age: null, num: null, photo: null });
  } }
  const paysDe = j => reels[j.id] || S.alias[j.nat] || (S.nations[j.nat] ? j.nat : null);
  let memo = {}, clef = '';
  const garde = (etat, k, f) => { const x = [etat.cle, etat.saison, etat.creneau, etat.jour, etat.termine ? 1 : 0].join(); if (x !== clef) { clef = x; memo = {}; } return memo[k] ??= f(); };
  const oublier = () => { memo = {}; };
  // Tous les joueurs du jeu, rangés par pays.
  function viviers(etat) { return garde(etat, 'viviers', () => { const v = {}; for (const k in clubs) for (const j of effectif(etat, k)) { const p = paysDe(j); if (p) (v[p] ??= []).push(j); } return v; }); }
  // Ce que vaut un joueur pour un sélectionneur : son niveau, sa forme en club, et la vraie liste au début de la partie.
  function merite(etat, p, j) {
    const s = etat.saison, n = etat.notes[j.id], vrai = reels[j.id] === p || j.hors;
    return j.note + (vrai ? [0, 5, 3, 1.5][s] || 0 : 0) + (n && n[1] > 3 ? borne((n[0] / n[1] - 6.6) * 2, -2, 3) : 0) - (j.hors ? Math.max(0, s - 3) * .8 : 0) - (!vrai && j.age >= 33 ? 5 : 0) - (o.repos?.(etat, j.id) ? 99 : 0);
  }
  function candidats(etat, p) { return garde(etat, 'cand:' + p, () => [...(viviers(etat)[p] || []), ...(horsJeu[p] || [])].map(j => ({ j, m: merite(etat, p, j) })).sort((a, b) => b.m - a.m)); }
  const indispo = (etat, j) => !j.hors && (etat.blessures[j.id] ?? -1) >= etat.creneau, repos = (etat, i) => etat.sel?.repos?.[i] === etat.sel?.n;
  o.repos = repos;
  function choisir(etat, p) { // la liste de l'adjoint : 3 gardiens, 8 défenseurs, 6 milieux, 6 attaquants
    const l = candidats(etat, p).filter(x => !indispo(etat, x.j) && !repos(etat, x.j.id)).map(x => x.j), pris = []; for (const q in QUOTAS) pris.push(...l.filter(j => j.poste === q).slice(0, QUOTAS[q]));
    if (pris.length < 23) pris.push(...l.filter(j => !pris.includes(j) && j.poste !== 'G').slice(0, 23 - pris.length)); return pris.map(j => j.id);
  }
  // Les 23 joueurs appelés. Un joueur blessé ou parti est remplacé tout seul par le meilleur du même poste.
  function appeles(etat, p) {
    return garde(etat, 'app:' + p, () => {
      const e = coachDe(etat, p), par = new Map(candidats(etat, p).map(x => [x.j.id, x.j])), auto = choisir(etat, p); let l = auto;
      if (e?.sel?.l) { l = e.sel.l.filter(i => par.has(i) && !indispo(etat, par.get(i))); for (const i of e.sel.l) if (!l.includes(i) && l.length < 23) { const q = par.get(i)?.poste, r = auto.find(x => !l.includes(x) && par.get(x).poste === q) || auto.find(x => !l.includes(x)); if (r) l.push(r); } for (const i of auto) if (l.length < 23 && !l.includes(i)) l.push(i); }
      return l.map(i => par.get(i)).sort((a, b) => 'GDMA'.indexOf(a.poste) - 'GDMA'.indexOf(b.poste) || b.note - a.note);
    });
  }
  const equipe = (etat, cid) => { const p = code(cid); return dirigeable(p) ? garde(etat, 'eq:' + p, () => appeles(etat, p).map((j, i) => ({ ...j, de: j.hors ? null : j.club, club: cid, num: i + 1, cap: undefined }))) : []; };
  function onzeType(etat, p) { return garde(etat, 'onze:' + p, () => { const l = appeles(etat, p).slice().sort((a, b) => b.note - a.note), r = []; for (const [q, n] of [['G', 1], ['D', 4], ['M', 3], ['A', 3]]) r.push(...l.filter(j => j.poste === q).slice(0, n)); return r; }); }
  function force(etat, cid) { const p = code(cid); if (!dirigeable(p)) return S.nations[p][5]; const l = onzeType(etat, p); return l.length < 11 ? S.nations[p][5] : l.reduce((t, j) => t + j.note, 0) / l.length; }
  const F = (etat, p) => garde(etat, 'F:' + p, () => force(etat, id(p)));

  /* ----- Résultats des autres matchs, calculés sans toucher au hasard de la partie ----- */
  const poisson = (l, h) => { let k = 0, p = Math.exp(-l), s = p; while (h > s && k < 9) { k++; p *= l / k; s += p; } return k; };
  function score(etat, a, b, k, neutre, elim) {
    const d = F(etat, a) - F(etat, b), x = poisson(borne((neutre ? 1.25 : 1.42) * Math.exp(d / 13), .12, 5.500), fixe(k + 'a')), y = poisson(borne((neutre ? 1.25 : 1.12) * Math.exp(-d / 13), .12, 5.500), fixe(k + 'b')); if (!elim) return [x, y];
    if (x !== y) return [x, y]; const g = fixe(k + 'c') < .5 + d * .012, n = 3 + Math.floor(fixe(k + 'd') * 3); return g ? [x, y, n, n - 1] : [x, y, n - 1, n];
  }
  // Les matchs de la journée d d'un groupe de n équipes (méthode du cercle), l'une reçoit puis l'autre.
  function journee(n, d) { const l = [], r = d % (n - 1), retour = d >= n - 1; for (let i = 0; i < n / 2; i++) { const a = i ? (r + i) % (n - 1) : n - 1, b = (r - i + n - 1) % (n - 1), dom = i ? i % 2 === 1 : r % 2 === 0; l.push(dom !== retour ? [a, b] : [b, a]); } return l; }
  // Une phase de groupes : { id, g: groupes, r: résultats par journée, à la suite, 16 x buts à domicile + buts à l'extérieur, ou -1 }
  const matchsG = (P, d) => { const l = []; P.g.forEach((g, i) => { for (const [a, b] of journee(g.length, d)) l.push({ gr: i, a: g[a], b: g[b] }); }); return l.map((m, i) => { const v = P.r[d]?.[i] ?? -1; return { ...m, i, x: v < 0 ? null : v >> 4, y: v < 0 ? null : v & 15 }; }); };
  function tableG(P, i) {
    const T = Object.fromEntries(P.g[i].map(p => [p, { p, j: 0, g: 0, n: 0, d: 0, bp: 0, bc: 0, pts: 0 }]));
    for (let d = 0; d < P.r.length; d++) for (const m of matchsG(P, d)) if (m.gr === i && m.x !== null) for (const [q, a, b] of [[m.a, m.x, m.y], [m.b, m.y, m.x]]) { const t = T[q]; t.j++; t.bp += a; t.bc += b; if (a > b) { t.g++; t.pts += 3; } else if (a === b) { t.n++; t.pts++; } else t.d++; }
    return Object.values(T).sort(trier);
  }
  const trier = (a, b) => b.pts - a.pts || (b.bp - b.bc) - (a.bp - a.bc) || b.bp - a.bp || (a.p < b.p ? -1 : 1);
  // Répartit une liste, de la plus forte à la plus faible, en groupes : un pays par chapeau dans chaque groupe.
  function tirer(etat, l, n, k) { const t = l.slice().sort((a, b) => F(etat, b) - F(etat, a)), g = Array.from({ length: n }, () => []); for (let i = 0; i < t.length; i += n) t.slice(i, i + n).map((p, x) => [fixe(cle(etat, k, p)), p]).sort((a, b) => a[0] - b[0]).forEach(([, p], x) => g[x].push(p)); return g; }
  const meilleurs = (etat, q, n, k = 0) => CODES.filter(p => conf(p) === q).map(p => [F(etat, p) + k * (fixe(cle(etat, 'place', p)) - .5), p]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);

  /* ----- Programme d'une saison ----- */
  function creer(etat) {
    const an = annee(etat), g = [], R = n => Array.from({ length: n }, () => []), met = (k, gr, n = 6) => g.push({ id: k, g: gr, r: R(n) });
    if (an % 2) {
      const L = etat.selSuite || S.groupes; for (const x of ['A', 'B']) met('ndl' + x, etat.selSuite ? tirer(etat, L[x], 4, 'ndl' + x) : L[x].map(y => y.slice()));
      if (an === 2027) met('qcan', tirer(etat, meilleurs(etat, 'F', 48), 12, 'qcan'));
    } else if (an % 4 === 0) { met('qeuro', tirer(etat, meilleurs(etat, 'E', 48), 12, 'qeuro')); met('qcan', tirer(etat, meilleurs(etat, 'F', 48), 12, 'qcan')); }
    else { met('qcmE', tirer(etat, meilleurs(etat, 'E', 48), 12, 'qcmE')); met('qcmF', tirer(etat, meilleurs(etat, 'F', 40), 10, 'qcmF')); met('qcmS', [meilleurs(etat, 'S', 10).map(p => [fixe(cle(etat, 'cs', p)), p]).sort((a, b) => a[0] - b[0]).map(x => x[1])], 8); }
    etat.sel = { s: etat.saison, g, q: null, am: {}, n: 0, ete: null }; oublier();
  }
  // Partie ouverte en cours de saison : les soirées déjà passées sont jouées tout de suite, sans message ni fatigue.
  function preparer(etat) { if (etat.sel?.s === etat.saison) return; creer(etat); etat.caps ??= {}; if (etat.jour > SOIREES[0] || etat.termine) avancer(etat, true); }
  const enGroupe = (etat, n) => { const p = new Set(); for (const P of etat.sel.g) if (n < P.r.length) for (const g of P.g) for (const x of g) p.add(x); if (n > 5 && etat.sel.q) for (const [a, b] of etat.sel.q.m) { p.add(a); p.add(b); } return p; };
  // Les pays sans match officiel ce soir-là jouent un match amical contre un pays de niveau proche.
  function amicaux(etat, n) {
    return etat.sel.am[n] ??= (() => { const pris = enGroupe(etat, n), l = CODES.filter(p => !pris.has(p)).map(p => [F(etat, p) + 9 * fixe(cle(etat, 'am', n, p)), p]).sort((a, b) => b[0] - a[0]).map(x => x[1]), r = []; for (let i = 0; i + 1 < l.length; i += 2) r.push(fixe(cle(etat, 'dom', n, l[i])) < .5 ? [l[i], l[i + 1], null, null] : [l[i + 1], l[i], null, null]); return r; })();
  }
  function quarts(etat) { // vainqueurs de groupe contre deuxièmes d'un autre groupe, aller puis retour
    const P = etat.sel.g.find(x => x.id === 'ndlA'); if (!P || etat.sel.q) return; const T = P.g.map((_, i) => tableG(P, i)), d = 1 + Math.floor(fixe(cle(etat, 'quarts')) * 3); etat.sel.q = { m: T.map((t, i) => [T[(i + d) % 4][1].p, t[0].p]), r: [[], []] };
  }
  // Tous les matchs d'une soirée, avec de quoi écrire leur résultat.
  function matchsSoiree(etat, n) {
    const l = []; for (const P of etat.sel.g) if (n < P.r.length) for (const m of matchsG(P, n)) l.push({ comp: P.id, a: m.a, b: m.b, x: m.x, y: m.y, gr: m.gr, poser: v => { P.r[n][m.i] = Math.min(15, v[0]) * 16 + Math.min(15, v[1]); } });
    if (n > 5 && etat.sel.q) etat.sel.q.m.forEach(([a, b], i) => { const t = n - 6, R = etat.sel.q.r, v = R[t][i], [h, w] = t ? [b, a] : [a, b]; l.push({ comp: 'ndlA', quart: t + 1, a: h, b: w, x: v ? v[0] : null, y: v ? v[1] : null, tab: v?.[2] !== undefined ? v.slice(2) : null, aller: t && R[0][i] ? [R[0][i][0], R[0][i][1]] : null, poser: v => { R[t][i] = v; } }); });
    if (n >= etat.sel.n || etat.sel.am[n]) for (const m of n < etat.sel.n ? etat.sel.am[n] : amicaux(etat, n)) l.push({ comp: 'amical', a: m[0], b: m[1], x: m[2], y: m[3], poser: v => { m[2] = v[0]; m[3] = v[1]; } });
    return l;
  }
  const titreDe = (etat, m) => m.quart ? 'Ligue des nations, quart de finale ' + (m.quart > 1 ? 'retour' : 'aller') : COMPS[m.comp].nom + (m.gr !== undefined && etat.sel.g.find(P => P.id === m.comp)?.g.length > 1 ? ', groupe ' + (m.gr + 1) : '');
  function jouerIA(etat, m, k) {
    let v = score(etat, m.a, m.b, k, m.neutre, m.elim);
    if (m.aller) { const A = m.aller, ta = v[0] + A[1], tb = v[1] + A[0]; if (ta === tb) { const g = fixe(k + 'c') < .5; v = [v[0], v[1], g ? 4 : 3, g ? 3 : 4]; } }
    m.poser(v); m.x = v[0]; m.y = v[1]; return v;
  }

  /* ----- Ce que chaque match change pour les joueurs ----- */
  const compter = (etat, i, b) => { if (!estHumain(etat, c.clubDe(etat, i)) && !etat.entraineurs.some(e => e.pays && e.pays === paysCap(etat, i))) return; const s = (etat.caps ??= {})[i] ??= [0, 0]; s[0]++; s[1] += b; };
  const paysCap = (etat, i) => { const j = joueur(etat, i); return j ? paysDe(j) : code(i.split('/')[0]); };
  // buts : { joueur: n } quand le match a été joué pour de vrai, sinon ils sont répartis entre les titulaires.
  function apres(etat, p, k, marques, B, vrai) {
    const l = appelesDe(etat, p); if (!l.length) return; const POIDS = { G: 0, D: 1, M: 3, A: 7.5 }, tri = vrai ? [] : l.map(j => [j.note + 8 * fixe(k + j.id), j]).sort((a, b) => b[0] - a[0]).map(x => x[1]), xi = vrai ? vrai.onze : [...tri.filter(j => j.poste === 'G').slice(0, 1), ...tri.filter(j => j.poste !== 'G').slice(0, 10)].map(j => j.id);
    const buts = vrai ? vrai.buts : {}; if (!vrai && l.length >= 11) for (let n = 0; n < marques; n++) { const t = l.filter(j => xi.includes(j.id)), s = t.reduce((x, j) => x + POIDS[j.poste] * Math.pow(1.09, j.note - 75), 0); let r = fixe(k + p + 'but' + n) * s; const q = t.find(j => (r -= POIDS[j.poste] * Math.pow(1.09, j.note - 75)) < 0); if (q) buts[q.id] = (buts[q.id] || 0) + 1; }
    for (const j of l) {
      if (j.hors) { if (vrai && xi.includes(j.id)) compter(etat, j.id, buts[j.id] || 0); if (B && buts[j.id]) B[j.id] = (B[j.id] || 0) + buts[j.id]; continue; }
      const joue = xi.includes(j.id); if (B && buts[j.id]) B[j.id] = (B[j.id] || 0) + buts[j.id]; if (joue) compter(etat, j.id, buts[j.id] || 0);
      if (etat.termine) continue; // l'été, les joueurs ont le temps de récupérer
      etat.forme[j.id] = Math.round(borne(forme(etat, j.id) - (joue ? 13 : 3), 25, 100)); const cid = c.clubDe(etat, j.id), mien = estHumain(etat, cid);
      if (buts[j.id] && mien) { bouger(etat, j.id, 3); retour(etat, cid, j, { b: buts[j.id], p }); }
      if (joue && fixe(k + 'mal' + j.id) < .008 * (mien ? c.repit(etat, cid) : 1)) { const n = 1 + Math.floor(fixe(k + 'duree' + j.id) * 4); etat.blessures[j.id] = etat.creneau + n; (etat.debutBlessure ??= {})[j.id] = [etat.jour, n + 1]; if (mien) retour(etat, cid, j, { mal: n, p }); }
    }
  }
  const appelesDe = (etat, p) => dirigeable(p) || (viviers(etat)[p] || []).length ? appeles(etat, p) : [];
  let retours = null; const retour = (etat, cid, j, x) => { if (retours) (retours[cid] ??= []).push({ j, ...x }); };
  function direRetours(etat) {
    for (const cid in retours) { const l = retours[cid], B = l.filter(x => x.b), M = l.filter(x => x.mal); if (!B.length && !M.length) continue;
      const t = [...B.map(x => `${x.j.nom} a marqué ${x.b > 1 ? x.b + ' buts' : 'un but'} avec ${le(x.p)}.`), ...M.map(x => `${x.j.nom} revient avec une blessure : environ ${x.mal + 1} dates d’absence.`)]; dire(etat, cid, 'club', M.length > 1 ? `Retour de sélection : ${M.length} blessés` : M.length ? `Retour de sélection : ${M[0].j.nom} se blesse` : 'Retour de sélection', t.join(' '), { doux: 1, page: 'selections', fiche: (M[0] || B[0]).j.id }); }
    retours = null;
  }

  /* ----- Les jours qui passent ----- */
  // Les joueurs d'un club appelés pour la prochaine soirée.
  function convoques(etat, cid) { const q = prochaine(etat); if (!q) return []; if (q.n >= 6) quarts(etat); const joue = new Set(matchsSoiree(etat, q.n).flatMap(m => [m.a, m.b])); return effectif(etat, cid).map(j => { const p = paysDe(j); return p && joue.has(p) && appelesDe(etat, p).some(x => x.id === j.id) ? { j, p } : null; }).filter(Boolean).sort((a, b) => b.j.note - a.j.note); }
  const monMatch = (etat, p, l) => l.find(m => m.x === null && (m.a === p || m.b === p)) || null;
  function avancer(etat, muet) {
    if (etat.sel?.s !== etat.saison) return; const s = etat.sel;
    while (s.n < SOIREES.length) {
      const n = s.n, J = SOIREES[n], fini = etat.termine || etat.jour > J; if (!muet && s.vu !== n && etat.jour >= J - ANNONCE && !etat.termine) { s.vu = n; annoncer(etat, n, J); }
      if (etat.jour < J && !etat.termine) return; if (n >= 6) quarts(etat);
      const l = matchsSoiree(etat, n), attente = l.filter(m => m.x === null && (coachDe(etat, m.a) || coachDe(etat, m.b))); if (!muet) retours ??= {};
      for (const m of l) if (m.x === null && !attente.includes(m)) { const k = cle(etat, n, m.a, m.b), v = jouerIA(etat, m, k); if (!muet) { apres(etat, m.a, k, v[0]); apres(etat, m.b, k, v[1]); } }
      if (attente.length && !fini && !muet) { direRetours(etat); if (s.dit !== n) { s.dit = n; for (const e of etat.entraineurs) { const m = e.pays && monMatch(etat, e.pays, attente); if (m) dire(etat, e.club, 'club', `Ce soir : ${nom(m.a)} contre ${nom(m.b)}`, `${titreDe(etat, m)}. Dirige ton match, ou laisse ton adjoint s’en charger : si tu continues sans jouer, c’est lui qui dirige.`, { page: 'selections' }); } } return; }
      for (const m of attente) { const e = coachDe(etat, m.a) || coachDe(etat, m.b); muet ? jouerIA(etat, m, cle(etat, n, m.a, m.b)) : parAdjoint(etat, m, e); }
      direRetours(etat); s.n++; oublier(); for (const q in s.am) if (+q < s.n - 1) delete s.am[q];
      for (const e of etat.entraineurs) if (e.pays) bilanGroupes(etat, e, n);
    }
    if (etat.termine && !s.ete) creerEte(etat);
  }
  function annoncer(etat, n, J) {
    if (n >= 6) quarts(etat); const quand = n < 6 ? 'à l’automne' : 'à la fin de l’hiver';
    for (const e of etat.entraineurs) {
      const l = convoques(etat, e.club); if (l.length) dire(etat, e.club, 'club', l.length > 1 ? `${l.length} joueurs partent en sélection` : `${l[0].j.nom} part en sélection`, `${l.slice(0, 6).map(x => `${x.j.nom} (${nom(x.p)})`).join(', ')}${l.length > 6 ? ` et ${l.length - 6} autres` : ''}. ${l.length > 1 ? 'Ils jouent' : 'Match'} dans ${ANNONCE} jours. Tu peux demander à une fédération de laisser un joueur au repos.`, { doux: 1, page: 'selections' });
      if (e.pays) { const m = monMatch(etat, e.pays, matchsSoiree(etat, n)); if (m) dire(etat, e.club, 'club', `Sélection : ta liste pour ${nom(m.a)} contre ${nom(m.b)}`, `Ton adjoint a préparé une liste de 23 joueurs. Tu peux la changer avant le match, dans ${ANNONCE} jours.`, { doux: 1, page: 'selections' }); }
      else if (n === 1 && etat.selOffre !== etat.saison) { const p = CODES.filter(p => postuler(etat, e, p, true) === '').sort((a, b) => F(etat, b) - F(etat, a))[Math.floor(3 * fixe(cle(etat, 'offre', e.nom)))]; if (p) { etat.selOffre = etat.saison; dire(etat, e.club, 'club', `${joli(le(p))} te propose le poste de sélectionneur`, 'Tu garderais ton club, et tu dirigerais aussi la sélection : huit soirées dans la saison, puis les grandes compétitions l’été.', { page: 'selections' }); } }
    }
  }
  // Un joueur fatigué peut être laissé au repos, si le match n'a pas trop d'importance. Une demande par joueur et par soirée.
  function menager(etat, cid, i) {
    const s = etat.sel, x = convoques(etat, cid).find(x => x.j.id === i); if (!x) return { erreur: 'Ce joueur n’est pas appelé.' }; const cl = s.n + ':' + i; if ((s.dem ??= {})[cl]) return { erreur: 'La fédération a déjà répondu pour cette soirée.' }; s.dem = Object.fromEntries(Object.entries(s.dem).filter(([k]) => k.startsWith(s.n + ':'))); s.dem[cl] = 1;
    const m = matchsSoiree(etat, s.n).find(m => m.a === x.p || m.b === x.p), f = forme(etat, i), ok = f < 72 || (!m || m.comp === 'amical') && fixe(cle(etat, 'repos', cl)) < .75 || fixe(cle(etat, 'repos', cl)) < .2; if (!ok) return { ok: false, texte: `La fédération refuse : ${x.j.nom} est en forme et le match compte.` };
    (s.repos ??= {})[i] = s.n; bouger(etat, i, -2); oublier(); return { ok: true, texte: `${x.j.nom} reste au club pour se reposer. Son moral baisse un peu : il voulait jouer.` };
  }

  /* ----- L'été : phases finales ----- */
  function creerEte(etat) {
    const s = etat.sel, an = annee(etat), T = [], de = k => s.g.find(P => P.id === k), rangs = (k, n) => { const P = de(k); return P.g.map((_, i) => tableG(P, i)[n]); }, tri = (l, n) => l.sort(trier).slice(0, n).map(x => x.p), G4 = (l, n, k) => tirer(etat, l, n, k);
    const poules = (k, l, n) => { const g = G4(l, n, k + 'f'); T.push({ id: k, an, g, r: [[], [], []], t: [], b: {} }); };
    const q = k => [...rangs(k, 0), ...rangs(k, 1)].map(x => x.p);
    if (de('ndlA')) {
      quarts(etat); const w = s.q.m.map((_, i) => gagnantQuart(s.q, i)); T.push({ id: 'fndl', an, g: null, t: [[[w[0], w[1]], [w[2], w[3]]].map(x => [...x, null, null])], b: {} });
      const A = de('ndlA').g.flat(), B = de('ndlB').g.flat(), bas = rangs('ndlA', 3).map(x => x.p), haut = rangs('ndlB', 0).map(x => x.p), sort = rangs('ndlB', 3).map(x => x.p), A2 = A.filter(p => !bas.includes(p)).concat(haut), B1 = B.filter(p => !haut.includes(p) && !sort.includes(p)).concat(bas), dispo = meilleurs(etat, 'E', 54, 5).filter(p => !A2.includes(p) && !B1.includes(p) && !sort.includes(p));
      etat.selSuite = { A: A2, B: B1.concat(dispo.slice(0, 16 - B1.length)) };
    }
    if (de('qeuro')) poules('euro', q('qeuro'), 6);
    if (an % 4 === 0) poules('copa', [...meilleurs(etat, 'S', 10), ...meilleurs(etat, 'N', 6, 4)], 4);
    if (de('qcan')) poules('can', q('qcan'), 6);
    if (de('qcmE')) poules('cm', [...rangs('qcmE', 0).map(x => x.p), ...tri(rangs('qcmE', 1), 4), ...rangs('qcmF', 0).map(x => x.p), ...tableG(de('qcmS'), 0).slice(0, 6).map(x => x.p), ...meilleurs(etat, 'N', 7, 4), ...meilleurs(etat, 'A', 8, 4), ...meilleurs(etat, 'O', 1)], 12);
    s.ete = T; oublier();
    for (const e of etat.entraineurs) { const l = T.filter(t => paysEte(t).size), P = l.map(t => [t, effectif(etat, e.club).filter(j => paysEte(t).has(paysDe(j)) && appelesDe(etat, paysDe(j)).some(x => x.id === j.id))]).filter(x => x[1].length), moi = e.pays && l.find(t => paysEte(t).has(e.pays)); if (e.pays && !moi) e.sel.absent = etat.saison;
      dire(etat, e.club, 'club', moi ? `${joli(le(e.pays))} dispute ${COMPS[moi.id].la} ${an}` : `Cet été : ${l.filter(t => t.id !== 'copa').map(t => COMPS[t.id].la).join(' et ')}`, `${P.map(([t, x]) => `${joli(COMPS[t.id].la)} : ${x.slice(0, 5).map(j => j.nom).join(', ')}${x.length > 5 ? ` et ${x.length - 5} autres` : ''}.`).join(' ') || 'Aucun de tes joueurs n’y participe.'} ${moi ? 'Joue tes matchs avant de lancer la nouvelle saison.' : 'Tu peux suivre les matchs avant de lancer la nouvelle saison.'}`, { doux: 1, page: 'selections' }); }
  }
  const gagnantQuart = (q, i) => { const [a, b] = q.m[i], A = q.r[0][i], R = q.r[1][i], x = A[0] + R[1], y = A[1] + R[0]; return x > y || x === y && R[3] > R[2] ? a : b; };
  const paysEte = T => new Set(T.g ? T.g.flat() : T.t[0].flatMap(m => m.slice(0, 2)));
  const vainqueur = m => m[2] > m[3] || m[2] === m[3] && m[4] > m[5] ? m[0] : m[1];
  // Où en est une compétition d'été : la journée ou le tour à jouer, ses matchs, et son titre.
  function etape(etat, T) {
    if (T.v) return { fini: true, titre: 'Terminé', l: [] };
    if (T.g) for (let d = 0; d < 3; d++) { const l = matchsG(T, d); if (l.some(m => m.x === null)) return { titre: `Groupes, match ${d + 1} sur 3`, d, l: l.map(m => ({ comp: T.id, T, a: m.a, b: m.b, gr: m.gr, x: m.x, y: m.y, neutre: 1, poser: v => { T.r[d][m.i] = Math.min(15, v[0]) * 16 + Math.min(15, v[1]); } })) }; }
    const t = T.t[T.t.length - 1]; return { titre: TOURS[t.length * 2], n: t.length * 2, l: t.map(m => ({ comp: T.id, T, a: m[0], b: m[1], x: m[2], y: m[3], tab: m[4] !== undefined ? m.slice(4) : null, neutre: 1, elim: 1, poser: v => { v.forEach((z, i) => { m[2 + i] = z; }); } })) };
  }
  function suiteEte(etat, T) { // crée le tour suivant quand tout est joué
    if (T.v) return; if (T.g && !T.t.length) {
      if ([0, 1, 2].some(d => matchsG(T, d).some(m => m.x === null))) return; const R = T.g.map((_, i) => tableG(T, i).map((x, r) => ({ ...x, r, gr: i }))), n = [4, 8, 16, 32].find(n => n >= R.length * 2), q = [...R.flatMap(t => t.slice(0, 2)), ...R.map(t => t[2]).sort(trier).slice(0, n - R.length * 2)].sort((a, b) => a.r - b.r || trier(a, b));
      const haut = q.slice(0, n / 2), bas = q.slice(n / 2).reverse(), paires = haut.map(h => { const i = Math.max(0, bas.findIndex(x => x.gr !== h.gr)); return [h.p, bas.splice(i, 1)[0].p, null, null]; }); let ordre = [0]; while (ordre.length < paires.length) { const m = ordre.length * 2 - 1; ordre = ordre.flatMap(x => [x, m - x]); } T.t.push(ordre.map(i => paires[i])); return finRonde(etat, T);
    }
    const t = T.t[T.t.length - 1]; if (t.some(m => m[2] === null)) return; const w = t.map(vainqueur); if (w.length === 1) { T.v = w[0]; return finEte(etat, T); }
    T.t.push(Array.from({ length: w.length / 2 }, (_, i) => [w[2 * i], w[2 * i + 1], null, null])); finRonde(etat, T);
  }
  const enLice = (T, p) => { if (T.v) return T.v === p; if (!T.t.length) return paysEte(T).has(p); return T.t[T.t.length - 1].some(m => (m[0] === p || m[1] === p) && (m[2] === null || vainqueur(m) === p)); };
  function finRonde(etat, T) { for (const e of etat.entraineurs) if (e.pays && paysEte(T).has(e.pays) && !enLice(T, e.pays) && !T['sorti' + e.pays]) { T['sorti' + e.pays] = 1; bilanEte(etat, e, T); } }
  const monEte = (etat, e) => etat.sel?.ete?.find(T => e.pays && !T.v && enLice(T, e.pays)) || null;
  // Joue la journée ou le tour de T. Un match dirigé par un joueur attend, sauf si tout = vrai (l'adjoint s'en charge).
  function jouerEte(etat, T, tout) {
    const E = etape(etat, T); if (E.fini) return null; const attend = []; for (const m of E.l) if (m.x === null) { const e = coachDe(etat, m.a) || coachDe(etat, m.b); if (e && !tout) { attend.push(m); continue; } if (e) parAdjoint(etat, m, e); else { const k = cle(etat, T.id, T.t.length, E.d ?? '', m.a, m.b), v = jouerIA(etat, m, k); apres(etat, m.a, k, v[0], T.b); apres(etat, m.b, k, v[1], T.b); } }
    if (!attend.length) suiteEte(etat, T); return { E, attend };
  }
  function toutEte(etat) { avancer(etat); for (const T of etat.sel?.ete || []) for (let i = 0; !T.v && i < 12; i++) jouerEte(etat, T, true); }
  function finEte(etat, T) {
    const b = Object.entries(T.b).sort((a, z) => z[1] - a[1] || (a[0] < z[0] ? -1 : 1))[0], f = T.t[T.t.length - 1][0], qui = b && nomDe(etat, b[0]);
    (etat.selPal ??= []).push({ an: T.an, id: T.id, v: T.v, f: f[0] === T.v ? f[1] : f[0], ...(qui ? { b: [qui, b[1]] } : {}) }); if (etat.selPal.length > 40) etat.selPal.shift();
    for (const e of etat.entraineurs) { const l = effectif(etat, e.club).filter(j => paysDe(j) === T.v && appelesDe(etat, T.v).some(x => x.id === j.id)); for (const j of l) bouger(etat, j.id, 10); if (l.length) dire(etat, e.club, 'club', `${joli(le(T.v))} remporte ${COMPS[T.id].la} ${T.an}`, `${l.map(j => j.nom).join(', ')} ${l.length > 1 ? 'reviennent' : 'revient'} avec le titre et le plein de confiance.`, { doux: 1, page: 'selections' }); if (e.pays && paysEte(T).has(e.pays) && !T['sorti' + e.pays]) { T['sorti' + e.pays] = 1; bilanEte(etat, e, T); } }
  }
  const nomDe = (etat, i) => joueur(etat, i)?.nom || Object.values(horsJeu).flat().find(j => j.id === i)?.nom || null;

  /* ----- Le poste de sélectionneur ----- */
  const exige = (etat, p) => { const f = S.nations[p][5]; return f >= 86 ? 10 : f >= 84 ? 7 : f >= 82 ? 5 : f >= 80 ? 3 : 1; };
  const niveauCoach = (etat, e) => Math.max(e.nivMax || 1, 1);
  // Renvoie '' si le poste est à prendre, sinon la raison. essai : ne prend pas le poste.
  function postuler(etat, e, p, essai) {
    if (!dirigeable(p)) return 'Cette sélection ne peut pas être dirigée.'; if (e.pays === p) return 'Tu diriges déjà cette sélection.'; if (coachDe(etat, p)) return 'Un autre entraîneur de la partie a déjà ce poste.'; if ((e.selNon ?? 0) === etat.saison && e.selDe === p) return 'Cette fédération ne veut pas de toi cette saison.';
    if (niveauCoach(etat, e) < exige(etat, p)) return `Il faut être entraîneur de niveau ${exige(etat, p)}.`; if (etat.sel?.ete?.some(T => !T.v)) return 'Attends la fin des compétitions de l’été.'; if (essai) return '';
    if (e.pays) quitter(etat, e); e.pays = p; e.sel = { c: 60, d: etat.saison, b: e.selB || [] }; delete e.selB; oublier(); dire(etat, e.club, 'club', `Tu es à la tête ${du(p)}`, `${objectif(etat, e).texte} Ton adjoint prépare chaque liste, et tu peux la changer.`, { doux: 1, page: 'selections' }); return '';
  }
  function quitter(etat, e) { if (!e.pays) return; e.selB = e.sel?.b || []; e.selDe = e.pays; delete etat.compos[id(e.pays)]; delete e.pays; delete e.sel; oublier(); }
  // Objectif : ce que la fédération attend, selon la force du pays parmi ses adversaires.
  function objectif(etat, e) {
    const p = e.pays, s = etat.sel, T = s?.ete?.find(T => paysEte(T).has(p));
    if (T) { const l = [...paysEte(T)].sort((a, b) => F(etat, b) - F(etat, a)), r = l.indexOf(p) + 1, but = l.length === 4 ? 2 : r <= 2 ? 2 : r <= 5 ? 4 : r <= 10 ? 8 : l.length > 32 && r <= 24 ? 32 : 16, n = Math.min(but, l.length > 32 ? 32 : l.length > 16 ? 16 : l.length === 16 ? 8 : 4); return { k: 'ete', n, texte: `La fédération attend de toi d’aller ${DE[n]} de ${COMPS[T.id].la}.` }; }
    const P = s?.g.find(P => P.g.some(g => g.includes(p))); if (!P) return { k: 'amical', n: 0, texte: 'Une saison de matchs amicaux : la fédération veut voir de bons résultats.' };
    const g = P.g.find(g => g.includes(p)), r = g.slice().sort((a, b) => F(etat, b) - F(etat, a)).indexOf(p) + 1, n = P.id === 'qcmS' ? 6 : P.id.startsWith('ndl') ? (r <= 2 ? 2 : 3) : ['qcmF', 'qcmE'].includes(P.id) && r === 1 ? 1 : 2; return { k: P.id, n, texte: `La fédération attend de toi de finir ${n === 1 ? 'en tête' : `dans les ${n} premiers`}${P.id === 'qcmS' ? '' : ' de ton groupe'}.` };
  }
  const noterBilan = (etat, e, id, res, ok, plus) => { e.sel.b.push({ s: etat.saison, p: e.pays, id, res, ok: ok ? 1 : 0 }); if (e.sel.b.length > 20) e.sel.b.shift(); e.sel.c = borne(e.sel.c + plus, 0, 100); };
  function bilanGroupes(etat, e, n) {
    const P = etat.sel.g.find(P => P.g.some(g => g.includes(e.pays))); if (!P || P.r.length !== n + 1) return; const O = objectif(etat, e), r = tableG(P, P.g.findIndex(g => g.includes(e.pays))).findIndex(x => x.p === e.pays) + 1, ok = r <= O.n; noterBilan(etat, e, P.id, `${r}${r === 1 ? 'er' : 'e'} du groupe`, ok, ok ? 12 : -18);
    dire(etat, e.club, 'club', ok ? 'Sélection : objectif atteint' : 'Sélection : objectif manqué', `${joli(le(e.pays))} finit ${r}${r === 1 ? 're' : 'e'} de son groupe. ${ok ? 'La fédération est contente de toi.' : 'La fédération est déçue.'}`, { doux: 1, page: 'selections' });
  }
  function bilanEte(etat, e, T) {
    const t = T.t.length ? T.t.filter(l => l.some(m => m[0] === e.pays || m[1] === e.pays)).map(l => l.length * 2) : [], n = T.v === e.pays ? 1 : t.length ? Math.min(...t) : 99, l = [...paysEte(T)], O = objectif(etat, e), ok = n <= O.n, res = n === 1 ? 'Vainqueur' : n === 2 ? 'Finaliste' : n === 99 ? 'Sortie en groupes' : TOURS[n];
    noterBilan(etat, e, T.id, res, ok, n === 1 ? 40 : ok ? 18 : -22); if (n === 1) e.xp = (e.xp || 0) + 120; else if (ok) e.xp = (e.xp || 0) + 30;
    dire(etat, e.club, 'club', n === 1 ? `Titre gagné avec ${le(e.pays)} !` : `${joli(le(e.pays))} : fin du parcours`, n === 1 ? `Tu remportes ${COMPS[T.id].la} ${T.an}. Tout un pays fait la fête.` : `Parcours terminé dans ${COMPS[T.id].la} : ${res.toLowerCase()}. ${ok ? 'L’objectif est atteint.' : 'L’objectif est manqué.'}`, { doux: 1, page: 'selections' });
  }
  // Après l'été : une fédération trop déçue change de sélectionneur.
  function finSaison(etat) { toutEte(etat); for (const e of etat.entraineurs) if (e.pays && e.sel.c < 22) { const p = e.pays; quitter(etat, e); e.selNon = etat.saison + 1; e.selAdieu = p; } }
  function nouvelleSaison(etat) { for (const e of etat.entraineurs) if (e.selAdieu) { dire(etat, e.club, 'club', `${joli(le(e.selAdieu))} change de sélectionneur`, 'La fédération attendait de meilleurs résultats. Tu peux proposer tes services à un autre pays.', { page: 'selections' }); delete e.selAdieu; } }

  /* ----- Diriger un match ----- */
  // Le match que ce sélectionneur peut jouer maintenant, au format des autres matchs du jeu.
  function aJouer(etat, e) {
    if (!e?.pays || etat.sel?.s !== etat.saison) return null; const s = etat.sel; let m = null, titre;
    if (etat.termine) { const T = monEte(etat, e), E = T && etape(etat, T); m = E && monMatch(etat, e.pays, E.l); titre = m && `${COMPS[T.id].court}, ${E.titre.toLowerCase()}`; } else if (s.n < SOIREES.length && etat.jour === SOIREES[s.n]) { m = monMatch(etat, e.pays, matchsSoiree(etat, s.n)); titre = m && titreDe(etat, m); }
    return m ? { ligne: [id(m.a), id(m.b), null, null], competition: 'selection', titre, selection: e.pays, m, options: { neutre: !!m.neutre, eliminatoire: !!m.elim || !!m.aller, aller: m.aller || null } } : null;
  }
  // Écrit le résultat d'un match joué avec le moteur.
  function terminer(etat, x, M) {
    const e = coachDe(etat, x.selection), m = x.m, v = [M.dom.buts, M.ext.buts, ...(M.tab || [])], k = cle(etat, etat.sel.n, m.a, m.b); m.poser(v); m.x = v[0]; m.y = v[1]; retours ??= {};
    for (const [p, c] of [[m.a, M.dom], [m.b, M.ext]]) { const buts = {}; for (const z of M.evenements) if (z.type === 'but' && z.joueur && z.cote === (c === M.dom ? 'dom' : 'ext')) buts[z.joueur] = (buts[z.joueur] || 0) + 1; dirigeable(p) ? apres(etat, p, k, c.buts, m.T?.b, { onze: [...new Set([...c.onze, ...c.sortis, ...c.exclus])].filter(Boolean), buts }) : apres(etat, p, k, c.buts, m.T?.b); }
    if (!etat.termine) direRetours(etat); else retours = null;
    for (const q of etat.entraineurs) if (q.pays === m.a || q.pays === m.b) { const moi = q.pays === m.a ? 0 : 1, r = Math.sign(v[moi] - v[1 - moi]) || (v.length > 2 ? Math.sign(v[2 + moi] - v[3 - moi]) : 0), d = F(etat, q.pays) - F(etat, moi ? m.a : m.b); q.sel.c = borne(q.sel.c + r * 4 - borne(d * .3, -3, 3), 0, 100); if (r > 0) q.xp = (q.xp || 0) + 6; const b = q.sel.t ??= [0, 0, 0]; b[r > 0 ? 0 : r ? 2 : 1]++; }
    oublier(); if (m.T) jouerEte(etat, m.T);
  }
  function parAdjoint(etat, m, e) { const x = { ligne: [id(m.a), id(m.b)], selection: e.pays, m: { ...m, T: null }, options: { neutre: !!m.neutre, eliminatoire: !!m.elim || !!m.aller, aller: m.aller || null } }, M = c.jouerVite(etat, c.creerMatch(etat, x.ligne[0], x.ligne[1], x.options, 'selection')); if (m.T) { x.m.T = { b: m.T.b, v: 1 }; } terminer(etat, x, M); m.x = M.dom.buts; m.y = M.ext.buts; return M; }

  /* ----- Pour l'affichage ----- */
  function changerListe(etat, e, sort, entre) { const l = appeles(etat, e.pays).map(j => j.id), i = l.indexOf(sort), par = new Map(candidats(etat, e.pays).map(x => [x.j.id, x.j])); if (i < 0 || !par.has(entre) || l.includes(entre)) return 'Ce changement n’est pas possible.'; if (indispo(etat, par.get(entre))) return 'Ce joueur est blessé.'; if (par.get(sort).poste === 'G' && par.get(entre).poste !== 'G' && l.filter(x => par.get(x).poste === 'G').length < 2) return 'Il faut garder au moins un gardien.'; l[i] = entre; e.sel.l = l; oublier(); return ''; }
  const listeAuto = (etat, e) => { delete e.sel.l; oublier(); }, prochaine = etat => etat.sel && etat.sel.n < SOIREES.length && !etat.termine ? { n: etat.sel.n, jour: SOIREES[etat.sel.n] } : null;
  function prochainDe(etat, p) { const q = prochaine(etat); if (!q) return null; if (q.n >= 6) { if (!etat.sel.q) quarts(etat); } const m = matchsSoiree(etat, q.n).find(m => m.a === p || m.b === p); return m ? { ...m, jour: q.jour, titre: titreDe(etat, m) } : null; }
  // Tous les matchs de la saison d'un pays dans ses groupes et ses quarts, joués ou non.
  function parcours(etat, p) { const l = []; for (let n = 0; n < SOIREES.length; n++) { if (n > etat.sel.n && n >= 6) break; const m = [...(n < 6 || etat.sel.q || etat.sel.g.some(P => P.r.length > 6) ? matchsSoiree(etat, n) : [])].find(m => m.a === p || m.b === p); if (m) l.push({ ...m, jour: SOIREES[n] }); } return l; }
  const capsDe = (etat, i) => etat.caps?.[i] || null;
  return { oublier, SOIREES, COMPS, TOURS, preparer, avancer, equipe, force, dirige, coachDe, paysDe, appeles, candidats, indispo, convoques, menager, repos, changerListe, listeAuto, postuler, quitter, exige, objectif, aJouer, terminer, parAdjoint, prochaine, prochainDe, parcours, matchsSoiree, tableG, matchsG, titreDe, etape, jouerEte, toutEte, monEte, paysEte, enLice, vainqueur, finSaison, nouvelleSaison, nom, le, du, id, code, conf, dirigeable, nomDe, capsDe, codes: CODES, horsJeu, F, annee };
};
})(globalThis);
