/* Partenaires et maillots : un partenaire principal et un partenaire de manche à négocier, deux maillots à dessiner chaque saison.
   Toutes les marques sont inventées. Aucun affichage ici, aucun tirage du hasard de la partie : tant que rien n'est négocié
   ni présenté, une partie se déroule exactement comme avant.

   État, en champs facultatifs :
   g.negos = { s: saison, r: { 'fixe' | 'prime' | 'mixte' | 'm0'…'m2' : { n: demandes, plus: hausse obtenue en %, fin: 1 si la marque est partie } } }
   g.manche = { s, i: numéro de l'offre, mt: montant de la saison }
   g.kit = { s: saison de présentation, dom: dessin, ext: dessin, note, b: effet sur la boutique, v: motif d'avant }, dessin = { m: motif, c: [principale, seconde, détails] } */
(function (racine) {
'use strict';
const MARQUES = [
  ['Valbrume', 'eau minérale', '#2f8fd0'], ['Tournevent', 'vélos', '#e4572e'], ['Croustalie', 'biscuits', '#c98a2b'], ['Paravole', 'assurances', '#3d5a99'], ['Merlonne', 'banque', '#1f6f54'], ['Chênorel', 'meubles', '#7a4b2a'],
  ['Ondelune', 'téléphonie', '#7b4fc9'], ['Arcobrun', 'peintures', '#b8434e'], ['Frutombelle', 'jus de fruits', '#ef8f1c'], ['Railombre', 'voyages en train', '#37474f'], ['Tictavelle', 'montres', '#8a7330'], ['Soleverve', 'énergie solaire', '#d9a400'],
];
const MOTIFS = { bande: 'Bande centrale', uni: 'Uni', rayures: 'Rayures', cerceaux: 'Cerceaux', moitie: 'Deux moitiés', echarpe: 'Écharpe', chevron: 'Chevron', manches: 'Manches contrastées' }, CLES = Object.keys(MOTIFS);
const PALETTE = ['#ffffff', '#f2e6c9', '#ffd60a', '#ff9f1c', '#f25c19', '#e01e37', '#9d0f2a', '#5c1029', '#ff8fb8', '#7b2d9b', '#3a1f6b', '#12306b', '#1d5fd1', '#5fb7f0', '#0d8f8c', '#0f7a3d', '#7fc241', '#8a8f98', '#30363f', '#0b0d12'];
const HAUSSES = { 5: .72, 10: .48, 20: .24 }, PART_MANCHE = .035, PATIENCE = 2;

racine.Maillots = function (c, o) {
  const { club, force, fixe, borne } = c, { G, dire, noter } = o, rond = k => { const p = k >= 1000 ? 100 : k >= 100 ? 10 : 5; return Math.round(k / p) * p; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), ecart = (a, b) => { const x = rgb(a), y = rgb(b); return x.reduce((t, v, i) => t + Math.abs(v - y[i]), 0); };

  /* ----- Partenaires ----- */
  const ordre = (etat, cid) => MARQUES.map((m, i) => [fixe(['marque', etat.saison, cid, i].join()), m]).sort((a, b) => a[0] - b[0]).map(x => { const [nom, metier, couleur] = x[1]; return { nom, metier, couleur }; });
  // La marque d'une offre : les trois premières pour le maillot, les trois suivantes pour la manche. Elle se retrouve par calcul, sans rien garder.
  const marque = (etat, cid, k) => ordre(etat, cid)[k[0] === 'm' && k !== 'mixte' ? 3 + +k[1] : ['fixe', 'prime', 'mixte'].indexOf(k)];
  const negos = (etat, cid) => { const x = G(etat, cid).negos; return x?.s === etat.saison ? x : { s: etat.saison, r: {} }; }, suivi = (etat, cid, k) => negos(etat, cid).r[k] || { n: 0, plus: 0 };
  const manche = (etat, cid) => { const m = G(etat, cid)?.manche; return m?.s === etat.saison ? { ...m, marque: marque(etat, cid, 'm' + m.i) } : null; };
  const base = (etat, cid, i) => rond(o.budgetType(etat, cid) * PART_MANCHE * (.85 + .3 * fixe(['manche', etat.saison, cid, i].join())));
  const offresManche = (etat, cid) => manche(etat, cid) || etat.termine ? [] : [0, 1, 2].map(i => { const s = suivi(etat, cid, 'm' + i); return { k: 'm' + i, i, marque: marque(etat, cid, 'm' + i), mt: rond(base(etat, cid, i) * (1 + s.plus / 100)), fin: !!s.fin }; }).filter(x => !x.fin);
  const reste = (etat, cid) => ({ principal: G(etat, cid).offresSponsor.filter(x => !suivi(etat, cid, x.k).fin).length, manche: offresManche(etat, cid).length });
  // Demander plus. La marque accepte, refuse, ou s'en va si elle n'a plus de patience. La dernière offre reste toujours sur la table.
  function negocier(etat, cid, k, pct) {
    const g = G(etat, cid), pr = k[0] !== 'm' || k === 'mixte', of = pr ? g.offresSponsor.find(x => x.k === k) : offresManche(etat, cid).find(x => x.k === k), s = { ...suivi(etat, cid, k) }; if (!of || s.fin || !HAUSSES[pct]) return { erreur: 'Cette offre n’est plus valable.' };
    const M = marque(etat, cid, k); if (s.n >= PATIENCE) return { erreur: `${M.nom} ne négocie plus. À prendre ou à laisser.` }; const chance = HAUSSES[pct] + (g.supporters - 60) * .004 - s.plus * .02, ok = fixe(['nego', etat.saison, cid, k, s.n, pct].join()) < chance; s.n++;
    const der = (pr ? reste(etat, cid).principal : reste(etat, cid).manche) < 2; let texte;
    if (ok) { s.plus += pct; if (pr) of.montant = Math.round(of.montant * (1 + pct / 100) / 10) * 10; texte = `${M.nom} accepte : ${pct} % de plus.`; } else if (s.n >= PATIENCE && !der) { s.fin = 1; texte = `${M.nom} se retire. Tu en demandais trop.`; } else texte = `${M.nom} refuse. ${s.n >= PATIENCE ? 'C’est sa dernière offre.' : 'Une nouvelle demande est risquée.'}`;
    g.negos = negos(etat, cid); g.negos.r[k] = s; if (s.fin && pr) g.offresSponsor = g.offresSponsor.filter(x => x.k !== k); return { ok, parti: !!s.fin, texte };
  }
  function signerManche(etat, cid, i) { const x = offresManche(etat, cid).find(x => x.i === i); if (!x) return 'Cette offre n’est plus valable.'; G(etat, cid).manche = { s: etat.saison, i, mt: x.mt }; return ''; }
  const recette = (etat, cid) => manche(etat, cid)?.mt || 0;

  /* ----- Maillots ----- */
  const clair = c => { const [r, g, b] = rgb(c); return r * .3 + g * .59 + b * .11 > 150; };
  const defaut = (cid, ext) => { const [a, b] = club(cid).couleurs; return ext ? { m: 'uni', c: clair(a) ? ['#12306b', a, b] : ['#ffffff', a, b] } : { m: 'bande', c: [a, b, b] }; };
  const kit = (etat, cid) => { const k = G(etat, cid)?.kit; return { dom: k?.dom || defaut(cid), ext: k?.ext || defaut(cid, true) }; }, porte = (etat, cid) => etat.gestion?.[cid]?.kit || null;
  const presente = (etat, cid) => G(etat, cid)?.kit?.s === etat.saison, mode = (etat, cid) => CLES.slice().sort((a, b) => fixe('mode' + etat.saison + a) - fixe('mode' + etat.saison + b)).slice(0, 2);
  const valide = d => !!d && !!MOTIFS[d.m] && Array.isArray(d.c) && d.c.length === 3 && d.c.every(x => /^#[0-9a-f]{6}$/i.test(x));
  // Ce que les supporters en pensent, sur 100 : les couleurs du club d'abord, puis la lisibilité, la nouveauté et la mode.
  function avis(etat, cid, d) {
    const [a, b] = club(cid).couleurs, [x, y] = d.c, proche = (p, q) => ecart(p, q) < 110, l = [], g = G(etat, cid), avant = g.kit?.s === etat.saison ? g.kit.v : g.kit?.dom.m || 'bande'; let n = 0;
    if (proche(x, a)) { n += 42; l.push([1, 'La couleur du club est bien là.']); } else if (proche(x, b)) { n += 30; l.push([0, 'La deuxième couleur du club passe devant.']); } else { n += 6; l.push([-1, 'Ce ne sont pas les couleurs du club.']); }
    if (d.m === 'uni' || proche(y, a) || proche(y, b)) n += 18; else l.push([-1, 'La seconde couleur surprend.']);
    if (d.m !== 'uni' && ecart(x, y) < 130) l.push([-1, 'Le motif se voit à peine.']); else n += 16;
    if (d.m !== avant) { n += 10; l.push([1, 'Un nouveau motif, ça change.']); } else l.push([0, 'Le motif ressemble à celui d’avant.']); if (mode(etat, cid).includes(d.m)) { n += 14; l.push([1, 'Le motif est à la mode cette saison.']); }
    n = borne(n, 0, 100); return { n, l, mot: n >= 80 ? 'Les supporters vont l’adorer.' : n >= 60 ? 'Les supporters vont l’aimer.' : n >= 40 ? 'Les avis seront partagés.' : 'Les supporters ne vont pas l’aimer.', s: n >= 60 ? 1 : n >= 40 ? 0 : -1 };
  }
  const tropProches = k => ecart(k.dom.c[0], k.ext.c[0]) < 130;
  // Quatre dessins proposés, aux couleurs du club.
  function idees(etat, cid, ext) {
    const [a, b] = club(cid).couleurs, M = mode(etat, cid), autre = clair(a) ? '#12306b' : '#ffffff', t = i => CLES[Math.floor(fixe(['idee', etat.saison, cid, i].join()) * CLES.length)], suite = CLES.filter(m => m !== 'bande' && !M.includes(m)), z = suite[Math.floor(fixe('idee' + etat.saison + cid) * suite.length)];
    return ext ? [{ m: 'uni', c: [autre, a, b] }, { m: M[0], c: [autre, a, a] }, { m: 'uni', c: ['#0b0d12', a, clair(a) ? a : '#ffffff'] }, { m: t(1), c: [autre, b === autre ? a : b, a] }].map(d => ({ ...d })) : [{ m: M[0], c: [a, b, b] }, { m: M[1], c: [a, b, '#ffffff'] }, { m: z, c: [a, b, b] }, { m: 'bande', c: [a, b, b] }];
  }
  function presenter(etat, cid, k) {
    if (presente(etat, cid)) return { erreur: 'Les maillots de la saison sont déjà présentés.' }; if (!valide(k?.dom) || !valide(k?.ext)) return { erreur: 'Ce maillot n’est pas complet.' }; if (tropProches(k)) return { erreur: 'Les deux maillots se ressemblent trop.' };
    const g = G(etat, cid), A = avis(etat, cid, k.dom), b = Math.round(borne((A.n - 40) * .0025, -.05, .15) * 1000) / 1000, s = borne((A.n - 50) * .08, -4, 4), copie = d => ({ m: d.m, c: d.c.slice() });
    g.kit = { s: etat.saison, dom: copie(k.dom), ext: copie(k.ext), note: A.n, b, v: g.kit?.dom.m || 'bande' }; g.supporters = borne(g.supporters + s, 0, 100); if (o.med()) o.med().publier(etat, cid, A.s > 0 ? 'maillotbon' : A.s < 0 ? 'maillotmal' : 'maillotbof', { motif: MOTIFS[k.dom.m].toLowerCase() });
    return { note: A.n, mot: A.mot, ef: [[A.s, A.s > 0 ? 'Les supporters aiment le nouveau maillot.' : A.s < 0 ? 'Les supporters n’aiment pas ce maillot.' : 'Les supporters sont partagés.'], [Math.sign(b), b > 0 ? `La boutique vend mieux cette saison : ${Math.round(b * 100)} % de plus.` : b < 0 ? `La boutique vend moins cette saison : ${Math.round(-b * 100)} % de moins.` : 'La boutique vend comme d’habitude.']] };
  }
  const boutique = (etat, cid) => { const k = G(etat, cid)?.kit; return k?.s === etat.saison ? 1 + (k.b || 0) : 1; };
  // Les couleurs portées dans un match, pour le terrain vu de dessus.
  const couleurs = (etat, cid, chez) => { const k = porte(etat, cid); return k ? (chez ? k.dom : k.ext).c.slice(0, 2) : club(cid).couleurs; };
  return { MARQUES, MOTIFS, PALETTE, HAUSSES, marque, suivi, manche, offresManche, negocier, signerManche, recette, kit, porte, presente, mode, avis, tropProches, idees, presenter, boutique, couleurs, defaut };
};
})(globalThis);
