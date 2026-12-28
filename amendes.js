/* Règlement du vestiaire : retards, téléphone, matériel oublié, cartons rouges. Tu fixes les règles, tu les appliques ou tu pardonnes.
   L'argent des amendes va dans la caisse du vestiaire, jamais dans celle du club : elle sert à un repas d'équipe ou à un don.
   Les petites fautes sont inventées pour le jeu et restent sans gravité. Aucun affichage ici, aucun tirage du hasard de la partie :
   tant que tu ne réponds pas et que tu ne délègues rien, une partie se déroule exactement comme avant.

   État, en champs facultatifs : g.regles = { retard, telephone, materiel, rouge : sanction de 0 à 3 }, g.autorite (60 au départ), g.caisse en k€, g.caisseJ = date de la dernière dépense,
   g.fautes = { s: saison, n: { joueur: nombre }, l: dernières fautes, j: jour de la dernière }, g.modeRegles = 'adjoint' ou 'non' */
(function (racine) {
'use strict';
const SANCTIONS = ['Rien', 'Avertissement', 'Petite amende', 'Grosse amende'], PART = [0, 0, .02, .06]; // part du salaire d'un mois
const MODELES = { souple: { nom: 'Souple', r: [1, 0, 0, 1] }, juste: { nom: 'Équilibré', r: [2, 1, 1, 2] }, strict: { nom: 'Strict', r: [3, 2, 2, 3] } };
const FAUTES = {
  retard: { nom: 'Retard à l’entraînement', court: 'est arrivé en retard', p: 5, t: ['{x} est arrivé vingt minutes après le début de l’entraînement.', 'La séance avait commencé depuis un moment quand {x} est arrivé.', '{x} a raté l’échauffement ce matin. Le groupe l’a attendu.'] },
  telephone: { nom: 'Téléphone pendant la causerie', court: 'a utilisé son téléphone', p: 3, t: ['Le téléphone de {x} a sonné en pleine séance vidéo.', '{x} regardait son téléphone pendant que tu parlais au groupe.'] },
  materiel: { nom: 'Matériel oublié', court: 'a oublié son matériel', p: 2, t: ['{x} a oublié ses chaussures. L’entraînement a commencé sans lui.', '{x} s’est trompé de tenue pour la séance. Il a fallu l’attendre.'] },
  rouge: { nom: 'Carton rouge', court: 'a pris un carton rouge', p: 0, t: ['{x} a laissé l’équipe à dix contre {adv}.', 'Le carton rouge de {x} contre {adv} a compliqué le match.'] },
};
const CLES = Object.keys(FAUTES), SUJET = { professionnel: .2, meneur: .4, calme: .7, ambitieux: .8, sensible: 1, fier: 1.4 }, VEXE = { fier: 1.5, sensible: 1.4, ambitieux: 1.1, calme: .7, professionnel: .5, meneur: .7 };
const ECART = 9, CHANCE = .04, DELAI = 10, DEPART = 60, REPOS = 30;

racine.Amendes = function (c, o) {
  const { effectif, joueur, blesse, moral, fixe, borne } = c, { G, bouger, dire, contrat, masse } = o, perso = j => o.dis().personnalite(j), nomme = k => o.med()?.nomme(k) || c.club(k).nom, cent = x => Math.round(x * 100) / 100;
  const argent = k => k >= 1000 ? (k / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + '\u00a0M€' : k < 1 ? Math.round(k * 1000).toLocaleString('fr-FR') + '\u00a0€' : k.toLocaleString('fr-FR', { maximumFractionDigits: k < 10 ? 1 : 0 }) + '\u00a0k€';
  const mode = (etat, cid) => G(etat, cid).modeRegles || 'moi', regles = (etat, cid) => G(etat, cid).regles || Object.fromEntries(CLES.map((k, i) => [k, MODELES.juste.r[i]])), autorite = (etat, cid) => Math.round(G(etat, cid).autorite ?? DEPART), caisse = (etat, cid) => G(etat, cid).caisse || 0;
  const lire = (etat, cid) => { const f = G(etat, cid).fautes; return f?.s === etat.saison ? f : { s: etat.saison, n: {}, l: [], j: -99 }; };
  const modele = (etat, cid) => { const r = regles(etat, cid); return Object.keys(MODELES).find(m => CLES.every((k, i) => MODELES[m].r[i] === r[k])) || null; };
  const somme = (etat, id, n) => { const j = joueur(etat, id), v = j ? contrat(etat, j).salaire / 12 * PART[n] : 0; return n < 2 ? 0 : v >= 10 ? Math.round(v) : Math.max(.1, Math.round(v * 10) / 10); };
  function changer(etat, cid, r) { G(etat, cid).regles = { ...regles(etat, cid), ...(MODELES[r] ? Object.fromEntries(CLES.map((k, i) => [k, MODELES[r].r[i]])) : r) }; }

  /* ----- Une faute ----- */
  const valable = (etat, cid, m) => !!m.regle && !m.rep && m.s === etat.saison && etat.jour - m.j <= DELAI && !etat.termine && joueur(etat, m.regle.x)?.club === cid;
  // Les réponses possibles, dans l'ordre : appliquer le règlement, être plus sévère, pardonner.
  function reponsesDe(etat, cid, q) {
    const n = q.p, v = k => SANCTIONS[k].toLowerCase() + (k > 1 ? ` (${argent(somme(etat, q.x, k))})` : '');
    return [['regle', n ? `Appliquer le règlement : ${v(n)}` : 'Le règlement ne prévoit rien', 0], ...(n < 3 ? [['dur', `Être plus sévère : ${v(n + 1)}`, -1]] : []), ...(n ? [['pardon', 'Pardonner pour cette fois', 1]] : [])];
  }
  function signaler(etat, cid, k, id, plus = {}) {
    const g = G(etat, cid), j = joueur(etat, id); if (!j || mode(etat, cid) === 'non') return null; const f = g.fautes = lire(etat, cid), n = f.n[id] = (f.n[id] || 0) + 1, F = FAUTES[k]; f.j = etat.jour;
    const t = F.t[Math.floor(fixe(['mot', etat.saison, etat.jour, id].join()) * F.t.length)].replace('{x}', j.nom).replace('{adv}', plus.adv || ''), q = { k, x: id, n, p: regles(etat, cid)[k] }; f.l.unshift({ j: etat.jour, k, x: id, nom: j.nom }); f.l.length = Math.min(f.l.length, 12);
    dire(etat, cid, 'vestiaire', `${j.nom} ${F.court}`, `${t} ${n > 1 ? `C’est sa ${n}e faute de la saison.` : 'C’est la première fois cette saison.'} Que fait-on ?`, { fiche: id, regle: q, par: g.staff.adjoint.nom, doux: 1 });
    const m = g.messages[0]; if (mode(etat, cid) === 'adjoint') regler(etat, cid, m.n, 'regle', true); return m;
  }
  function regler(etat, cid, n, rep, par) {
    const g = G(etat, cid), m = g.messages.find(x => x.n === n), q = m?.regle; if (!q || !valable(etat, cid, m)) return { erreur: 'Cette histoire est déjà réglée.' };
    const choix = reponsesDe(etat, cid, q).find(r => r[0] === rep); if (!choix) return { erreur: 'Choisis une réponse.' };
    const j = joueur(etat, q.x), v = VEXE[perso(j)] || 1, bis = q.n > 1, s = rep === 'pardon' ? 0 : Math.min(3, q.p + (rep === 'dur' ? 1 : 0)), mt = somme(etat, q.x, s), a0 = autorite(etat, cid), ef = [], suite = [];
    const vexe = s ? -([0, .6, 1.6, 3][s] * v * (bis ? .7 : 1) + (rep === 'dur' ? 1.2 * v : 0)) : rep === 'pardon' ? 1.5 : 0, aut = rep === 'pardon' ? (bis ? -7 : q.p > 1 ? -4 : -2) : rep === 'dur' ? (bis ? 5 : 2) : q.p ? 3 : -1, groupe = rep === 'pardon' ? (bis ? -1.2 : -.4) : rep === 'dur' ? (bis ? .5 : -.6) : q.p ? .6 : 0;
    bouger(etat, q.x, vexe); g.autorite = borne((g.autorite ?? DEPART) + aut, 5, 100); g.cohesion = borne(g.cohesion + groupe, 10, 100); if (mt) g.caisse = cent(caisse(etat, cid) + mt);
    suite.push(rep === 'pardon' ? bis ? `${j.nom} te remercie, mais les autres trouvent que tu laisses trop passer.` : `${j.nom} te remercie et promet de faire attention.` : !s ? 'Le sujet est clos. Le groupe passe à autre chose.' : v > 1.2 && s > 1 ? `${j.nom} accepte, mais il est vexé.` : s === 1 ? `${j.nom} a compris le message.` : `${j.nom} paie sans discuter.`);
    if (Math.abs(vexe) >= .3) ef.push([Math.sign(vexe), vexe > 0 ? 'Son moral monte un peu.' : vexe < -3 ? 'Son moral baisse nettement.' : 'Son moral baisse un peu.']);
    ef.push([Math.sign(aut), aut > 0 ? 'Ton autorité monte.' : 'Ton autorité baisse.']); if (Math.abs(groupe) >= .5) ef.push([Math.sign(groupe), groupe > 0 ? 'Le groupe trouve la règle juste.' : rep === 'dur' ? 'Le groupe te trouve dur : la règle prévoyait moins.' : 'Le groupe n’aime pas les passe-droits.']); if (mt) ef.push([1, `${argent(mt)} de plus dans la caisse du vestiaire.`]);
    m.rep = rep; m.dit = par ? `Ton adjoint applique le règlement : ${SANCTIONS[s].toLowerCase()}.` : `${choix[1]}.`; m.retour = suite; m.effets = ef; const l = g.fautes?.l.find(y => y.x === q.x && y.r === undefined && y.k === q.k); if (l) { l.r = s; l.mt = mt; if (rep === 'pardon') l.p = 1; }
    if (a0 >= 35 && g.autorite < 35) dire(etat, cid, 'vestiaire', 'Ton autorité s’effrite', 'Plusieurs fautes sont restées sans suite. Les retards vont devenir plus fréquents.', { doux: 1, page: 'reglement' });
    return { textes: suite, effets: ef, mt, s };
  }

  /* ----- La caisse du vestiaire ----- */
  const prix = (etat, cid) => { const v = masse(etat, cid) / 4000; return v >= 10 ? Math.round(v) : Math.max(.3, Math.round(v * 10) / 10); };
  const attente = (etat, cid) => { const d = G(etat, cid).caisseJ; return d && d[0] === etat.saison ? Math.max(0, d[1] + REPOS - etat.jour) : 0; }; // un geste par mois au plus
  const USAGES = { repas: ['Payer un repas d’équipe', 'La cohésion et le moral montent.'], don: ['Donner à une association', 'Les supporters apprécient le geste.'] };
  function depenser(etat, cid, k) {
    const g = G(etat, cid), p = prix(etat, cid); if (!USAGES[k]) return { erreur: 'Choisis une idée.' }; const reste = attente(etat, cid); if (reste) return { erreur: `Le groupe vient d’en profiter. Attends encore ${reste} jour${reste > 1 ? 's' : ''}.` }; if (caisse(etat, cid) < p) return { erreur: `Il faut ${argent(p)} dans la caisse du vestiaire.` }; g.caisse = cent(g.caisse - p); g.caisseJ = [etat.saison, etat.jour];
    if (k === 'repas') { g.cohesion = borne(g.cohesion + 3, 10, 100); for (const j of effectif(etat, cid)) bouger(etat, j.id, 1.5); return { texte: 'Très bonne soirée : le groupe est plus soudé.' }; }
    g.supporters = borne(g.supporters + 2.5, 0, 100); for (const j of effectif(etat, cid)) bouger(etat, j.id, .5); return { texte: 'Les joueurs ont fait un don. Les supporters apprécient.' };
  }

  /* ----- Chaque jour, et après un match ----- */
  function jour(etat, cid) {
    if (etat.termine || etat.jour < -8 || mode(etat, cid) === 'non') return; const f = lire(etat, cid); if (etat.jour - f.j < ECART) return;
    const base = ['faute', etat.saison, etat.jour, cid, etat.graine].join(), l = effectif(etat, cid).filter(j => !blesse(etat, j.id)); if (fixe(base) > CHANCE * (1.6 - autorite(etat, cid) / 100) || !l.length) return;
    const w = l.map(j => (SUJET[perso(j)] ?? .8) * (moral(etat, j.id) < 45 ? 1.6 : 1) * (j.age <= 21 ? 1.3 : 1) / (1 + (f.n[j.id] || 0) * .5)); let h = fixe(base + 'qui') * w.reduce((a, b) => a + b, 0); const j = l[w.findIndex(x => (h -= x) <= 0)] || l[0];
    let q = fixe(base + 'quoi') * 10; signaler(etat, cid, CLES.find(k => (q -= FAUTES[k].p) <= 0) || 'retard', j.id);
  }
  function apresMatch(etat, cid, m, cp) { const adv = nomme((cp === m.dom ? m.ext : m.dom).club); for (const id of cp.exclus) if (id) signaler(etat, cid, 'rouge', id, { adv }); }
  function nouvelleSaison(etat, cid) { const g = G(etat, cid); delete g.fautes; if (g.autorite !== undefined) g.autorite = Math.round(g.autorite + (DEPART - g.autorite) * .4); }
  const mot = a => a >= 75 ? 'Tout le monde respecte les règles.' : a >= 50 ? 'Le groupe respecte plutôt les règles.' : a >= 35 ? 'Certains testent les limites.' : 'Les règles ne sont plus respectées.';
  return { argent, SANCTIONS, MODELES, FAUTES, USAGES, CLES, mode, regles, modele, autorite, mot, caisse, attente, prix, lire, somme, changer, valable, reponsesDe, signaler, regler, depenser, jour, apresMatch, nouvelleSaison };
};
})(globalThis);
