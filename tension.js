/* Tension entre deux entraîneurs, dans un match entre amis. Règles sans affichage : tout se calcule à l'identique sur les deux appareils,
   à partir du match, de l'ordre des gestes et de Moteur.fixe. Le hasard de la partie n'est jamais touché.
   Le trash-talk est écrit en clair, porte sur le foot et vise l'entraîneur ou son équipe : pas d'injure, rien de personnel, aucun vrai joueur visé. */
(function (racine) {
'use strict';
const borne = (x, a, b) => Math.max(a, Math.min(b, x)), cotes = ['dom', 'ext'], autre = c => c === 'dom' ? 'ext' : 'dom';
// Pendant le match : [phrase, effet sur la tension, quand : devant, derriere, egal ou toujours]
const MOTS = [
  ['Beau match, coach !', -14, ''], ['On reste calmes, tous les deux.', -9, ''], ['Ton équipe joue bien, respect.', -14, ''], ['Que le meilleur gagne.', -9, ''],
  ['Ta défense, c’est un moulin : tout le monde entre !', 16, 'devant'], ['Regarde le score, il parle à ma place.', 14, 'devant'], ['Tu veux qu’on joue à dix pour t’aider ?', 20, 'devant'], ['Tes joueurs cherchent déjà la sortie !', 16, 'devant'], ['Prends des notes, c’est un cours gratuit.', 18, 'devant'], ['Range ta tactique, elle a pris l’eau !', 14, 'devant'],
  ['Profite bien, ça ne va pas durer !', 12, 'derriere'], ['Un coup de chance, et tu te prends pour un génie ?', 18, 'derriere'], ['Tu mènes et tu trembles déjà !', 16, 'derriere'], ['On vous laisse un peu d’avance, par pitié.', 14, 'derriere'], ['Même devant, vous jouez comme des peureux !', 20, 'derriere'], ['Garde ton sourire pour la fin, tu vas le perdre.', 14, 'derriere'],
  ['On dirait que tes joueurs se sont connus ce matin !', 16, 'egal'], ['Ton plan de jeu, tu l’as trouvé dans un paquet de chips ?', 18, 'egal'], ['Zéro idée, zéro jeu. C’est ça, ton équipe ?', 18, 'egal'], ['Tu joues le nul ? Je savais que tu avais peur.', 16, 'egal'], ['On n’a même pas encore commencé à jouer !', 12, 'egal'], ['Ton banc est plus réveillé que ton équipe !', 14, 'egal'],
  ['Je t’ai lu comme un livre pour enfants.', 16, ''], ['Rentre chez toi, tu gagneras du temps !', 20, ''], ['Tes attaquants ne marqueraient pas dans un but vide !', 18, ''], ['Même mes jeunes te battraient !', 18, ''], ['Tu parles beaucoup pour quelqu’un qui défend à onze.', 14, ''], ['Tu entraînes, ou tu regardes juste le match ?', 20, ''],
];
// Après le coup de sifflet final
const GESTES = {
  bravo: ['Le féliciter', 'Bravo, vous avez fait un grand match.', -25], main: ['Lui serrer la main', 'Merci pour le match.', -12], rien: ['Rentrer au vestiaire', '', 0],
  chambrer: ['Le chambrer', 'Merci pour l’entraînement, reviens quand tu veux !', 18], provoquer: ['Le provoquer', 'Ton équipe est nulle, et tout le monde l’a vu ce soir !', 35],
};
const FACE = 25000, ATTENTE = 6; // le temps de choisir son geste ; minutes de jeu entre deux mots
const NIVEAUX = [[30, 'Calme'], [50, 'Tendu'], [72, 'Électrique'], [101, 'Explosif']];
const niveau = t => NIVEAUX.find(n => t < n[0])[1];
const paire = (a, b) => [a, b].sort().join('|');
function creer(M, etat, m) {
  const G = M.gestion, fixe = q => racine.Moteur.fixe('tension' + m.graine + m.minute + q), coach = c => etat.entraineurs.find(e => e.club === m[c].club)?.nom || 'L’entraîneur', nom = id => M.joueur(etat, id)?.nom || 'Un joueur', club = c => M.club(m[c].club).nom;
  const T = { v: borne(10 + 7 * (m.derby?.f || 0) + (etat.rancunes?.[paire(m.dom.club, m.ext.club)] || 0), 0, 60), mots: { dom: -99, ext: -99 }, gestes: {}, piques: { dom: 0, ext: 0 }, bagarres: 0, dernier: -99, issue: null };
  const base = Math.min(T.v, 30), monter = x => { T.v = borne(T.v + x, 0, 100); }, dit = texte => ({ min: m.minute, type: 'texte', texte });
  const recalculer = () => M.changerTactique(etat, m, 'dom', m.dom.tactique);
  // Un joueur de champ, au hasard fixe
  const choisir = (c, q, sauf = []) => m[c].onze.slice(1).filter(id => id && !sauf.includes(id)).sort((a, b) => fixe(q + a) - fixe(q + b))[0];
  const attente = c => Math.max(0, T.mots[c] + ATTENTE - m.minute);
  // Ce qu'on peut dire maintenant : deux mots calmes, puis quatre piques selon le score. Le choix change toutes les dix minutes.
  function choix(c) {
    const e = m[c].buts - m[autre(c)].buts, q = e > 0 ? 'devant' : e < 0 ? 'derriere' : 'egal', g = Math.floor(m.minute / 10), l = MOTS.map(([t, v, quand], k) => ({ k, t, v, quand, x: racine.Moteur.fixe('mots' + m.graine + c + g + k) })).sort((a, b) => a.x - b.x);
    return [...l.filter(x => x.v < 0).slice(0, 2), ...l.filter(x => x.v > 0 && x.quand === q).slice(0, 3), ...l.filter(x => x.v > 0 && !x.quand).slice(0, 1)];
  }
  // Une pique tirée au sort pour les disputes
  const pique = (q, quand = '') => { const l = MOTS.filter(x => x[1] > 0 && x[2] === quand); return l[Math.floor(fixe(q) * l.length)][0]; };
  const etatDe = c => { const e = m[c].buts - m[autre(c)].buts; return e > 0 ? 'devant' : e < 0 ? 'derriere' : 'egal'; };
  function mot(c, k) {
    if (!Number.isInteger(k) || !MOTS[k] || m.fin || attente(c)) return null; T.mots[c] = m.minute; monter(MOTS[k][1]);
    let effet = '';
    if (MOTS[k][1] > 0) { // une provocation peut réveiller l'équipe d'en face, ou la troubler
      T.piques[c]++; const a = m[autre(c)], v = fixe('effet' + c) < .5 ? -.3 : .3; a.bonus = borne(a.bonus + v, -1.3, 1.8); recalculer(); effet = v > 0 ? `${club(autre(c))} se réveille.` : `${club(autre(c))} perd un peu ses nerfs.`;
    }
    return { k, de: coach(c), t: MOTS[k][0], effet };
  }
  // Après chaque minute. faits : ce qui vient de se passer. Rend les événements ajoutés.
  function minute(faits) {
    for (const e of faits) monter(e.type === 'jaune' ? 5 : e.type === 'rouge' ? 12 : e.type === 'but' ? m.minute > 75 && Math.abs(m.dom.buts - m.ext.buts) < 2 ? 8 : 4 : 0);
    if (T.v > base) monter(-Math.min(.35, T.v - base));
    if (m.fin || T.v < 45 || m.minute - T.dernier < 8 || fixe('oui') > (T.v - 45) / 55 * .16) return [];
    T.dernier = m.minute; const a = choisir('dom', 'a'), b = choisir('ext', 'b'); if (!a || !b) return [];
    if (T.v >= 80 && !T.bagarres && cotes.every(c => m[c].onze.filter(Boolean).length >= 10)) {
      T.bagarres = 1; const l = [dit(`Bagarre générale ! Les deux bancs entrent sur le terrain, ${coach('dom')} et ${coach('ext')} sont séparés par l’arbitre.`)];
      for (const [c, id] of [['dom', a], ['ext', b]]) { m[c].exclus.push(id); m[c].onze[m[c].onze.indexOf(id)] = null; const e = { min: m.minute, type: 'rouge', cote: c, joueur: id }; m.evenements.push(e); l.push(e); }
      recalculer(); monter(-28); return l;
    }
    if (T.v >= 62) {
      const l = [dit(`${nom(a)} et ${nom(b)} s’accrochent. L’arbitre les sépare.`)];
      for (const [c, id] of [['dom', a], ['ext', b]]) if (!m[c].jaunes.includes(id)) { m[c].jaunes.push(id); const e = { min: m.minute, type: 'jaune', cote: c, joueur: id }; m.evenements.push(e); l.push(e); }
      monter(3); return l;
    }
    const c = fixe('qui') < .5 ? 'dom' : 'ext'; monter(3); return [dit(fixe('sorte') < .5 ? `${nom(c === 'dom' ? a : b)} et ${coach(autre(c))} se chauffent devant le banc.` : `Le banc de ${club(c)} chambre celui d’en face : « ${pique('banc', etatDe(c))} »`)];
  }
  function geste(c, k) { if (!m.fin || T.issue || T.gestes[c] || !Object.hasOwn(GESTES, k)) return false; T.gestes[c] = k; return true; }
  // Les deux ont choisi, ou le temps est passé : ce qui arrive sur la pelouse.
  function conclure() {
    if (T.issue) return T.issue; const g = cotes.map(c => T.gestes[c] || 'rien'), mal = g.map(k => GESTES[k][2] > 0), bien = g.map(k => GESTES[k][2] < 0), fautif = cotes.filter((c, i) => mal[i]);
    const total = T.v + GESTES[g[0]][2] + GESTES[g[1]][2] + (fixe('fin') - .5) * 12; let n = total < 50 ? 'salut' : total < 72 ? 'mots' : total < 95 ? 'bousculade' : 'bagarre';
    if (!fautif.length && n !== 'salut') n = bien[0] || bien[1] ? 'salut' : 'mots'; if (fautif.length && n === 'salut') n = 'froid'; if (n === 'salut' && bien[0] && bien[1]) n = 'accolade'; if (n === 'salut' && !bien[0] && !bien[1]) n = 'vide';
    const D = coach('dom'), E = coach('ext'), qui = fautif.length === 1 ? fautif[0] : fixe('qui') < .5 ? 'dom' : 'ext', nb = n === 'bagarre' ? 2 : n === 'bousculade' ? 1 : 0, punis = {};
    for (const c of cotes) { punis[c] = []; for (let i = 0; i < nb; i++) { const id = choisir(c, 'puni' + i, punis[c]); if (id) punis[c].push(id); } }
    const joueur = nom(choisir(autre(qui), 'face')), S = {
      accolade: ['Respect', `${D} et ${E} se prennent dans les bras. Le public applaudit.`], salut: ['Poignée de main', `${D} et ${E} se saluent et rentrent au vestiaire.`], vide: ['Chacun de son côté', `${D} et ${E} rentrent au vestiaire sans se saluer.`],
      froid: ['Poignée de main glaciale', `${coach(qui)} a cherché l’autre banc, mais personne n’a répondu.`], mots: ['Échange de mots', fautif.length ? `${coach(qui)} s’en prend au banc d’en face : « ${pique('fin', etatDe(qui))} » ${joueur} vient lui répondre, on les sépare.` : `Les deux bancs se chambrent en rentrant : « ${pique('fin', etatDe(qui))} »`],
      bousculade: ['Bousculade !', `${coach(qui)} et ${joueur} en viennent à se pousser. Les adjoints les séparent.`], bagarre: ['Bagarre générale !', `Tout part d’une dispute entre ${coach(qui)} et ${joueur}. Les deux équipes s’en mêlent, il faut la sécurité pour les séparer.`],
    }[n];
    return T.issue = { n, titre: S[0], texte: S[1], gestes: { dom: g[0], ext: g[1] }, fautif, punis, total: borne(Math.round(total), 0, 100) };
  }
  // Ce que ça change pour un club, en mots.
  const amende = (I, c) => (I.n === 'bagarre' ? 150 : I.n === 'bousculade' ? 50 : 0) * (I.fautif.includes(c) ? 2 : 1);
  function effets(c) {
    const I = T.issue, l = []; if (!I) return l; const s = I.punis[c].map(nom), a = amende(I, c);
    if (I.n === 'accolade') l.push([1, 'Le moral des joueurs monte un peu.'], [1, 'Les supporters aiment ce respect.']);
    if (s.length) l.push([-1, `${s.join(' et ')} ${s.length > 1 ? 'sont suspendus' : 'est suspendu'}${I.n === 'bagarre' ? ' pour les prochains matchs' : ''}.`]); if (a) l.push([-1, `Amende de ${G.montant(a)} pour le club.`]);
    if (I.n === 'bagarre') l.push([1, 'Le vestiaire est plus soudé.']); if (nbConf(I, c)) l.push([-1, 'La direction n’apprécie pas.']); if (['froid', 'vide', 'salut'].includes(I.n) || I.n === 'mots' && !l.length) l.push([0, 'Rien ne change pour ton équipe.']); return l;
  }
  const nbConf = (I, c) => I.n === 'bagarre' ? 4 : I.n === 'bousculade' ? 2 : I.n === 'mots' && I.fautif.includes(c) ? 1 : 0;
  // Après M.terminer : les conséquences dans la partie.
  function appliquer() {
    const I = conclure(), k = paire(m.dom.club, m.ext.club);
    for (const c of cotes) {
      const cid = m[c].club, g = G.etatClub(etat, cid); if (!g) continue; const a = amende(I, c), f = nbConf(I, c);
      if (I.n === 'accolade') { for (const j of M.effectif(etat, cid)) G.bouger(etat, j.id, 1); g.supporters = borne(g.supporters + 1, 0, 100); }
      for (const id of I.punis[c]) etat.suspendus[id] = Math.max(etat.suspendus[id] ?? -1, etat.creneau + (I.n === 'bagarre' ? 3 : 2));
      if (a) { G.compter(etat, cid, 'Amendes', -a); G.noter(etat, cid, 'Amende après le match', -a); } if (f) g.confiance = borne(g.confiance - f, 0, 100); if (I.n === 'bagarre') g.cohesion = borne(g.cohesion + 3, 10, 100);
      if (a || I.n === 'accolade') G.dire(etat, cid, 'club', I.titre, `${I.texte} ${effets(c).map(e => e[1]).join(' ')}`);
    }
    const r = Math.round(borne((I.total - 25) * .4, 0, 30)); if (r) (etat.rancunes ??= {})[k] = r; else if (etat.rancunes) delete etat.rancunes[k];
  }
  return Object.assign(T, { choix, mot, minute, geste, conclure, effets, appliquer, attente, coach });
}
racine.Tension = { creer, MOTS, GESTES, FACE, niveau };
})(globalThis);
