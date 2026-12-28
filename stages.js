/* Stages de préparation, en été et en hiver, avec des matchs amicaux.
   Aucun affichage ici. Tant qu'aucun stage n'est organisé, une partie se déroule exactement comme avant : ce module ne touche pas au hasard de la partie.
   Les matchs amicaux ne comptent ni dans les statistiques, ni dans les cartons, ni dans le musée.

   État, en champs facultatifs :
   g.stage = { s: saison, ete, hiv }, avec pour chaque période { k: programme, f: 1 si le bilan est fait, m: [{ j: jour, adv, chez, n: niveau, x, y, b: buteurs, dit }] }
   g.prepa = { s, fin: dernier jour de l'effet, p: puissance } après un stage physique ; g.modeStage = 'adjoint' quand l'adjoint s'occupe de tout */
(function (racine) {
'use strict';
/* cout et gain : en part des revenus annuels du club. Les effets d'un stage d'hiver, plus court, sont réduits. */
const PROGRAMMES = {
  maison: { nom: 'Au centre du club', but: 'Travailler la tactique', texte: 'On reste à la maison et on répète le système de jeu. C’est gratuit.', cout: 0, fam: 5 },
  montagne: { nom: 'En montagne', but: 'Travailler le physique', texte: 'Beaucoup de course. Les joueurs récupèrent mieux et se blessent moins pendant deux mois, mais ils râlent un peu.', cout: .004, prepa: 1, moral: -1 },
  mer: { nom: 'Au bord de la mer', but: 'Souder le groupe', texte: 'Du travail et du temps ensemble. La cohésion et le moral montent.', cout: .003, cohesion: 5, moral: 2 },
  tournee: { nom: 'Tournée à l’étranger', but: 'Gagner de l’argent', texte: 'Les matchs amicaux rapportent bien plus et les supporters sont contents, mais le voyage fatigue.', cout: .002, gain: 4, cohesion: 1.5, supporters: 3, fatigue: 12 },
};
const NIVEAUX = { facile: ['Facile', -9], egal: ['À ta portée', -1], fort: ['Très fort', 6] };
const JOURS_ETE = [-7, -5, -3], LIMITE_ETE = -4, FIN_ETE = -2, HIVER = { court: 116, long: 129 }, ANNONCE = 12, DUREE = 65, HIVERNAL = .6, GAIN = .0015;

racine.Stages = function (c, o) {
  const { clubs, club, effectif, force, forme, joueur, fixe, borne, tirage, estHumain, ligueDe } = c, { G, bouger, dire, compter, noter, montant, der } = o, taille = (etat, cid) => o.budgetType(etat, cid);
  const nomme = k => o.med()?.nomme(k) || club(k).nom, somme = l => l.reduce((a, b) => a + b, 0), rond = k => { const p = k >= 1000 ? 100 : k >= 100 ? 10 : 5; return Math.round(k / p) * p; };
  // Les championnats à 34 journées font une vraie pause autour du Nouvel An. Les autres jouent tout l'hiver : le stage se glisse dans une semaine sans match.
  const jourHiver = (etat, cid) => etat.champs[ligueDe(etat, cid)].journees.length < 38 ? HIVER.long : HIVER.court;
  const lire = (etat, cid) => { const x = G(etat, cid)?.stage; return x?.s === etat.saison ? x : null; };
  const jours = (etat, cid, p) => p === 'ete' ? JOURS_ETE : [jourHiver(etat, cid)], fin = (etat, cid, p) => p === 'ete' ? FIN_ETE : jourHiver(etat, cid) + 1;
  // La période pour laquelle un stage peut encore être organisé : 'ete', 'hiv' ou rien.
  function ouverte(etat, cid) {
    if (etat.termine || !G(etat, cid)) return null; const J = jourHiver(etat, cid), p = etat.jour <= LIMITE_ETE ? 'ete' : etat.jour >= J - ANNONCE && etat.jour < J - 1 ? 'hiv' : null;
    return p && !lire(etat, cid)?.[p] ? p : null;
  }
  const cout = (etat, cid, k, p) => rond(taille(etat, cid) * PROGRAMMES[k].cout * (p === 'hiv' ? HIVERNAL : 1)), gain = (etat, cid, k, chez) => Math.max(5, rond(taille(etat, cid) * GAIN * (PROGRAMMES[k].gain || (chez ? 1 : .5))));
  // Les adversaires proposés pour chaque date : un facile, un à ta portée, un très fort. Jamais un rival, ni un club de ton championnat.
  function dates(etat, cid, p = ouverte(etat, cid)) {
    if (!p) return []; const mien = ligueDe(etat, cid), f = force(etat, cid), pris = new Set(), long = p === 'ete' || jourHiver(etat, cid) === HIVER.court;
    const L = Object.keys(clubs).filter(k => k !== cid && !estHumain(etat, k) && ligueDe(etat, k) !== mien && !der()?.entre(cid, k) && (long || jourHiver(etat, k) === HIVER.long)).map(k => [k, force(etat, k)]);
    return jours(etat, cid, p).filter(j => j > etat.jour).map((j, i) => ({ j, chez: fixe(['chez', etat.saison, cid, p, j].join()) < .5, l: Object.keys(NIVEAUX).map(n => {
      const v = f + NIVEAUX[n][1], x = L.filter(([k]) => !pris.has(k)).sort((a, b) => Math.abs(a[1] - v) - Math.abs(b[1] - v)).slice(0, 7), k = x[Math.floor(fixe(['amical', etat.saison, cid, p, j, n].join()) * x.length)][0]; pris.add(k); return { n, adv: k, f: Math.round(force(etat, k)) };
    }) }));
  }
  function refus(etat, cid, k, p = ouverte(etat, cid)) { return !p ? 'Il est trop tard pour organiser ce stage.' : cout(etat, cid, k, p) > Math.max(0, G(etat, cid).solde) ? 'La caisse du club est trop basse.' : ''; }
  const systeme = (etat, cid) => etat.compos[cid]?.formation || '4-3-3', maitrise = (etat, cid) => G(etat, cid).fam[systeme(etat, cid)] ?? 38;
  function conseil(etat, cid, p = ouverte(etat, cid)) {
    const g = G(etat, cid), a = g.staff.adjoint.nom, bon = k => !refus(etat, cid, k, p), avis = (k, t) => ({ nom: a, k, t });
    if (g.cohesion < 55 && bon('mer')) return avis('mer', 'trouve que le groupe a besoin de se rapprocher.'); if (maitrise(etat, cid) < 58) return avis('maison', `pense que l’équipe ne connaît pas encore assez le ${systeme(etat, cid)}.`);
    return bon('montagne') ? avis('montagne', 'veut des joueurs en pleine forme pour les deux prochains mois.') : avis('maison', 'préfère garder l’argent du club.');
  }
  // niveaux : pour chaque date encore possible, 'facile', 'egal', 'fort' ou rien.
  function organiser(etat, cid, k, niveaux = [], par) {
    const p = ouverte(etat, cid), P = PROGRAMMES[k], non = !P ? 'Choisis un programme.' : refus(etat, cid, k, p); if (non) return { erreur: non };
    const g = G(etat, cid), prix = cout(etat, cid, k, p), m = dates(etat, cid, p).flatMap((d, i) => { const x = d.l.find(x => x.n === niveaux[i]); return x ? [{ j: d.j, adv: x.adv, chez: k !== 'tournee' && d.chez ? 1 : 0, n: x.n }] : []; });
    (g.stage = lire(etat, cid) || { s: etat.saison })[p] = { k, m }; if (prix) { compter(etat, cid, 'Stages et matchs amicaux', -prix); noter(etat, cid, 'Stage : ' + P.nom.toLowerCase(), -prix); }
    if (par) dire(etat, cid, 'club', `Ton adjoint a préparé le stage d’${p === 'ete' ? 'été' : 'hiver'}`, `${P.nom}, pour ${P.but.toLowerCase()}. ${m.length ? `Match${m.length > 1 ? 's' : ''} amica${m.length > 1 ? 'ux' : 'l'} contre ${m.map(x => nomme(x.adv)).join(', ')}.` : 'Aucun match amical.'}`, { doux: 1, page: 'stages' });
    return { p, k, prix, m };
  }
  function parDefaut(etat, cid, par) { const p = ouverte(etat, cid); return p ? organiser(etat, cid, conseil(etat, cid, p).k, dates(etat, cid, p).map((_, i) => i ? 'egal' : p === 'ete' ? 'facile' : 'egal'), par) : { erreur: 'Il est trop tard pour organiser ce stage.' }; }
  function deleguer(etat, cid, oui) { const g = G(etat, cid); if (oui) { g.modeStage = 'adjoint'; if (ouverte(etat, cid)) return parDefaut(etat, cid); } else delete g.modeStage; return {}; }
  const adjoint = (etat, cid) => G(etat, cid).modeStage === 'adjoint';

  /* ----- Matchs amicaux ----- */
  const tous = (etat, cid) => { const s = lire(etat, cid); return s ? ['ete', 'hiv'].flatMap(p => (s[p]?.m || []).map(m => ({ ...m, m, p, k: s[p].k }))) : []; };
  const fiche = (cid, m, k) => ({ ligne: m.chez ? [cid, m.adv, null, null] : [m.adv, cid, null, null], competition: '', titre: 'Match amical', amical: cid, m, k, options: { neutre: k === 'tournee' } });
  function aJouer(etat, cid) { if (etat.termine) return null; const x = tous(etat, cid).find(x => x.j === etat.jour && x.x === undefined); return x ? fiche(cid, x.m, x.k) : null; }
  const prochain = (etat, cid) => etat.termine ? null : tous(etat, cid).find(x => x.x === undefined && x.j >= etat.jour) || null;
  function terminer(etat, x, M) {
    const cid = x.amical, g = G(etat, cid), cote = M.dom.club === cid ? 'dom' : 'ext', moi = M[cote], lui = M[cote === 'dom' ? 'ext' : 'dom'], m = x.m, r = Math.sign(moi.buts - lui.buts), prime = gain(etat, cid, x.k, m.chez); if (m.x !== undefined) return;
    m.x = moi.buts; m.y = lui.buts; const noms = {}; for (const e of M.evenements) if (e.type === 'but' && e.cote === cote && e.joueur) { const n = joueur(etat, e.joueur)?.nom; if (n) noms[n] = (noms[n] || 0) + 1; } m.b = Object.entries(noms);
    compter(etat, cid, 'Stages et matchs amicaux', prime); g.cohesion = borne(g.cohesion + 1 + r * .4, 10, 100); const s = moi.formation; g.fam[s] = Math.round(borne((g.fam[s] ?? 38) + 1.5, 0, 100) * 10) / 10;
    const d = m.n === 'fort' ? [0, .8, 2.2][r + 1] : m.n === 'facile' ? [-2, -.5, .5][r + 1] : [-.6, .2, 1][r + 1]; for (const j of effectif(etat, cid)) bouger(etat, j.id, d);
    const risque = .006 * (o.risque?.(etat, cid) ?? 1), depart = new Set([...moi.onze, ...moi.sortis].filter(i => i && !moi.entres.includes(i))), joue = new Set([...moi.onze, ...moi.sortis, ...moi.exclus].filter(Boolean));
    for (const i of joue) {
      const j = joueur(etat, i); if (!j) continue; etat.forme[i] = Math.round(borne(forme(etat, i) - (depart.has(i) ? 9 : 5), 25, 100)); if (j.age <= 21 && j.pot > j.note) etat.evolution[i] = Math.round(((etat.evolution[i] || 0) + .05) * 1000) / 1000;
      if (!(etat.blessures[i] >= etat.creneau) && tirage(etat) < risque * c.repit(etat, cid)) { etat.blessures[i] = etat.creneau + 1 + Math.floor(tirage(etat) * 2); (etat.debutBlessure ??= {})[i] = [etat.jour, etat.blessures[i] - etat.creneau]; }
    }
  }
  function parAdjoint(etat, cid, m, k) { const x = fiche(cid, m, k), M = c.jouerVite(etat, c.creerMatch(etat, x.ligne[0], x.ligne[1], x.options, '')); terminer(etat, x, M); return M; }
  const score = m => `${m.x} - ${m.y}`, issue = m => m.x > m.y ? 'Victoire' : m.x < m.y ? 'Défaite' : 'Match nul';

  /* ----- Chaque jour ----- */
  function bilan(etat, cid, p, S) {
    const g = G(etat, cid), P = PROGRAMMES[S.k], q = p === 'hiv' ? HIVERNAL : 1, dit = []; S.f = 1;
    if (P.fam) { const s = systeme(etat, cid); g.fam[s] = Math.round(borne((g.fam[s] ?? 38) + P.fam * q, 0, 100) * 10) / 10; dit.push(`l’équipe connaît mieux le ${s}`); }
    if (P.prepa) { g.prepa = { s: etat.saison, fin: etat.jour + Math.round(DUREE * q), p: 1 }; dit.push('les joueurs sont prêts physiquement'); }
    if (P.cohesion) { g.cohesion = borne(g.cohesion + P.cohesion * q, 10, 100); dit.push('le groupe est plus soudé'); } if (P.supporters) { g.supporters = borne(g.supporters + P.supporters * q, 0, 100); dit.push('les supporters ont aimé la tournée'); }
    if (P.moral) for (const j of effectif(etat, cid)) bouger(etat, j.id, P.moral * q); if (P.fatigue) for (const j of effectif(etat, cid)) etat.forme[j.id] = Math.round(borne(forme(etat, j.id) - P.fatigue * q, 25, 100));
    const recu = somme(S.m.map(m => gain(etat, cid, S.k, m.chez))); S.r = recu; if (recu) noter(etat, cid, S.m.length > 1 ? `Recettes de ${S.m.length} matchs amicaux` : 'Recette du match amical', recu);
    dire(etat, cid, 'club', `Fin du stage d’${p === 'ete' ? 'été' : 'hiver'}`, `Bilan : ${dit.join(', ')}. ${S.m.map(m => `${issue(m)} ${score(m)} contre ${nomme(m.adv)}.`).join(' ')}${recu ? ` Recettes des matchs amicaux : ${montant(recu)}.` : ''}`, { doux: 1, page: 'stages' });
  }
  function jour(etat, cid) {
    const g = G(etat, cid); if (!g || etat.termine) return; if (g.prepa && (g.prepa.s !== etat.saison || etat.jour > g.prepa.fin)) delete g.prepa;
    const p = ouverte(etat, cid); if (p && adjoint(etat, cid)) parDefaut(etat, cid, true); else if (p === 'hiv' && g.stageDit !== etat.saison) { g.stageDit = etat.saison; dire(etat, cid, 'club', 'Veux-tu un stage d’hiver ?', `Il reste ${jourHiver(etat, cid) - 1 - etat.jour} jours pour choisir un programme et un match amical. Sans réponse, l’équipe s’entraîne comme d’habitude.`, { page: 'stages' }); }
    const s = lire(etat, cid); if (!s) return;
    for (const q of ['ete', 'hiv']) { const S = s[q]; if (!S || S.f) continue;
      for (const m of S.m) if (m.x === undefined) {
        if (m.j < etat.jour || m.j === etat.jour && adjoint(etat, cid)) parAdjoint(etat, cid, m, S.k);
        else if (m.j === etat.jour && !m.dit) { m.dit = 1; dire(etat, cid, 'club', `Match amical aujourd’hui : ${nomme(m.adv)}`, 'Joue-le pour essayer une tactique ou donner du temps de jeu. Si tu continues sans jouer, ton adjoint dirige l’équipe.', { page: 'stages' }); }
      }
      if (etat.jour >= fin(etat, cid, q)) bilan(etat, cid, q, S);
    }
  }
  function nouvelleSaison(etat, cid) { const g = G(etat, cid); delete g.stage; delete g.prepa; delete g.stageDit; if (!adjoint(etat, cid)) dire(etat, cid, 'club', 'Prépare ton stage d’été', 'Choisis un programme et jusqu’à trois matchs amicaux avant la reprise.', { doux: 1, page: 'stages' }); }
  // Effet d'un stage physique sur la récupération et sur les blessures.
  const enForme = (etat, cid) => { const p = G(etat, cid)?.prepa; return !!p && p.s === etat.saison && etat.jour <= p.fin; }, recuperation = (etat, cid) => enForme(etat, cid) ? 1.07 : 1, risque = (etat, cid) => enForme(etat, cid) ? .85 : 1;
  return { PROGRAMMES, NIVEAUX, ouverte, dates, cout, gain, refus, conseil, organiser, parDefaut, deleguer, adjoint, lire, tous, aJouer, prochain, terminer, parAdjoint, jour, nouvelleSaison, recuperation, risque, enForme, jourHiver, fin, issue, score };
};
})(globalThis);
