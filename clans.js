/* Capitaine et clans du vestiaire : trois leaders, chacun suivi par une partie du groupe.
   Quand un leader va bien, son clan va bien. Le capitaine compte un peu pour tout le monde.
   Aucun affichage ici, et aucun tirage du hasard de la partie : ce qui varie dépend de sa graine, sans la changer.
   État, en champs facultatifs, qu'une ancienne partie retrouve toute seule :
   g.clans = { l : leaders, m : clan de chaque joueur, n : nouveaux encore sans clan (date d'arrivée), s : soutien gagné ou perdu par clan,
               p : jeunes confiés [leader, matchs], d : dernière demande à chaque leader, v : derniers évènements, t : date du dernier, q : promesse }
   g.brassard = { s : saison, n : changements de capitaine, j : date du dernier, v : le groupe a voté }, g.vieclans = 'capitaine' : il règle tout seul les évènements. */
(function (racine) {
'use strict';
const NOMBRE = 3, ENTRE = 5, DELAI = 5, INTEGRER = 8, ATTENTE = 8, PAR_LEADER = 2;
const MOTS = [[66, 'Derrière toi', 1], [51, 'Avec toi', 1], [40, 'Partagé', 0], [28, 'Distant', -1], [-1, 'Contre toi', -1]];
/* Deux joueurs du même pays, ou qui parlent la même langue, se rapprochent plus vite. */
const LANGUES = ['ESP ARG URU COL CHI MEX PAR ECU VEN CRC DOM EQG', 'POR BRA ANG MOZ CPV GBS', 'FRA SEN CIV CMR MLI GUI BFA BEN TOG GAB COD CGO MTQ GLP HAI MAD COM', 'ENG SCO WAL IRL NIR USA CAN AUS NZL JAM NGA GHA GAM SLE', 'GER AUT SUI', 'SRB CRO BIH MNE SVN', 'SWE NOR DEN ISL', 'MAR ALG TUN EGY', 'NED BEL SUR', 'ALB KOS'].map(s => new Set(s.split(' ')));
/* Accepte une réponse ferme ou une demande (écoute), et supporte plus ou moins bien une déception (fierté). */
const ECOUTE = { meneur: .15, ambitieux: .1, professionnel: .25, calme: .2, fier: -.25, sensible: -.15 }, FIERTE = { fier: 1.35, ambitieux: 1.2, sensible: 1.15, calme: .7, professionnel: .75 };
const DEMANDES = {
  motiver: { nom: 'Motiver son clan', aide: 'Le moral de son clan monte.', s: 1 },
  calmer: { nom: 'Parler à ceux qui vont mal', aide: 'Les joueurs déçus de son clan retrouvent le moral.', s: 0 },
  accueillir: { nom: 'Accueillir les nouveaux', aide: 'Ils entrent dans son clan tout de suite.', s: 1 },
};
/* La vie du vestiaire. t : façons de le dire, r : réponses [clé, texte, ton]. Le capitaine peut s'en occuper, sauf si seul : 1. */
const SCENES = {
  banc: { titre: v => `${v.x} parle pour son clan`, t: [v => `Coach, je viens pour ${v.noms}. Ils travaillent bien, mais ils ne jouent presque pas. Tu peux faire quelque chose ?`, v => `Je peux te parler ? Le temps est long sur le banc pour ${v.noms}. Je préfère t’en parler maintenant.`],
    r: [['tourner', () => 'Je vais les faire jouer', 1], ['expliquer', () => 'Ils doivent gagner leur place', 0], ['ferme', () => 'C’est moi qui fais l’équipe', -1]] },
  accroc: { titre: v => `Tension entre ${v.x} et ${v.y}`, t: [v => `Le ton est monté entre ${v.x} et ${v.y} à l’entraînement. Depuis, leurs deux clans ne se parlent plus beaucoup.`, v => `${v.x} et ${v.y} ne voient pas le jeu de la même façon. Chacun a son clan derrière lui, et le groupe se divise.`],
    r: [['ensemble', () => 'Les réunir tous les deux', 1], ['x', v => `Donner raison à ${v.x}`, 0], ['y', v => `Donner raison à ${v.y}`, 0]] },
  seul: { titre: v => `${v.x} a du mal à s’intégrer`, t: [v => `Coach, ${v.x} est arrivé il y a peu et il mange souvent seul. Tu veux que quelqu’un s’en occupe ?`, v => `${v.x} ne connaît pas encore grand monde ici. Il reste dans son coin après les séances.`],
    r: [['parrain', v => `Demander à ${v.y} de l’aider`, 1], ['parler', () => 'Je vais lui parler', 1], ['temps', () => 'Il lui faut du temps', 0]] },
  repas: { seul: 1, doux: 1, titre: v => `${v.x} propose un repas d’équipe`, t: [() => 'Coach, on n’a rien fait tous ensemble depuis un moment. Un repas avec tout le groupe, ça te va ?', () => 'Les gars ont envie de se retrouver hors du terrain. On organise un repas avec toute l’équipe ?'],
    r: [['payer', v => `Oui, et le club paie (${v.prix})`, 1], ['oui', () => 'Oui, organisez-vous', 1], ['non', () => 'Pas maintenant', -1]] },
  brassard: { seul: 1, titre: v => `${v.x} veut le brassard`, t: [v => v.banc ? `Coach, ${v.y} joue peu en ce moment. Moi, je me sens prêt à être capitaine.` : 'Coach, beaucoup de joueurs se tournent vers moi dans le vestiaire. J’aimerais être capitaine.'],
    r: [['donner', () => 'Le brassard est à toi', 1], ['attendre', () => 'Ton tour viendra', 0], ['garder', v => `${v.y} reste capitaine`, -1]] },
  vente: { titre: v => `${v.x} ne veut pas perdre ${v.y}`, t: [v => `Coach, j’ai vu que ${v.y} était à vendre. Il compte beaucoup pour nous. Tu peux changer d’avis ?`, v => `Vendre ${v.y} ? Dans mon clan, personne ne comprend. Dis-moi que ce n’est pas décidé.`],
    r: [['garder', () => 'D’accord, il reste', 1], ['expliquer', () => 'Je t’explique mon choix', 0], ['ferme', () => 'C’est ma décision', -1]] },
  distant: { titre: v => `Le clan ${v.dx} s’éloigne de toi`, t: [v => `Coach, ${v.x} et ses proches n’y croient plus vraiment. Il faudrait leur parler.`, v => `Autour ${v.dx}, on discute beaucoup de tes choix, et pas en bien. Il vaut mieux t’en occuper.`],
    r: [['ecouter', () => 'Je veux les écouter', 1], ['preuve', () => 'Les résultats parleront', 0], ['ferme', () => 'Que chacun fasse son travail', -1]] },
  merci: { seul: 1, doux: 1, titre: v => `${v.x} et son clan sont avec toi`, t: [() => 'Coach, les gars donneraient tout pour toi en ce moment. On continue comme ça ?', () => 'Dans mon clan, tout le monde aime travailler avec toi. Je voulais que tu le saches.'],
    r: [['merci', () => 'Merci, je suis fier de vous', 1], ['calme', () => 'Rien n’est encore gagné', 0], ['encore', () => 'J’en veux encore plus', -1]] },
};
const borne = (x, a, b) => Math.max(a, Math.min(b, x)), cent = x => Math.round(x * 100) / 100, signe = x => x > 0 ? 1 : x < 0 ? -1 : 0;
const moyenne = (l, f) => l.length ? l.reduce((t, x) => t + f(x), 0) / l.length : 0;
const famille = n => { const l = n.split(' '); if (l.length > 1 && /^(J[uú]nior|Jr\.?)$/.test(l[l.length - 1])) l.pop(); return l.length > 1 ? l.slice(1).join(' ') : l[0]; };
const de = n => (/^[AEIOUÀÁÂÄÅÉÈÊËÍÎÏÓÔÖÚÛÜŒ]/i.test(n) ? 'd’' : 'de ') + n;
const maj = t => t && t[0].toUpperCase() + t.slice(1), majs = l => l.map(([s, t]) => [s, maj(t)]);
const liste = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1];

racine.Clans = function (c, o) {
  const { effectif, joueur, moral, blesse, attributs, fixe } = c, { G, maintenant, bouger, statut, dire, compter, noter, montant, dis, med, ves } = o;
  const auClub = (etat, cid, id) => { const j = id && joueur(etat, id); return j && j.club === cid ? j : null; };
  const lead = (etat, j) => attributs(etat, j).leadership, perso = j => dis().personnalite(j), lien = (etat, cid, id) => G(etat, cid).lien?.[id] || 0;
  // Vaut entre 0 et 1, change d'une partie à l'autre et d'une date à l'autre, sans toucher au hasard de la partie.
  const sort = (etat, cid, mot) => fixe(mot + cid + maintenant(etat) + ':' + etat.graine);
  const annoncer = (etat, cid, titre, texte, plus) => dire(etat, cid, 'vestiaire', maj(titre), maj(texte), plus);

  /* ----- Former les clans et les tenir à jour ----- */
  const paire = (a, b) => fixe('ami' + (a.id < b.id ? a.id + b.id : b.id + a.id));
  const affinite = (a, b) => (a.nat === b.nat ? 2.2 : LANGUES.some(l => l.has(a.nat) && l.has(b.nat)) ? 1.1 : 0) + borne(1.6 - Math.abs(a.age - b.age) * .28, -.8, 1.6) + (a.poste === b.poste ? .8 : 0) + paire(a, b) * 1.8;
  // Le capitaine d'abord, puis les joueurs les plus écoutés, en évitant deux leaders qui se ressemblent trop.
  function former(etat, cid) {
    const g = G(etat, cid), l = effectif(etat, cid), O = dis().ordre(etat, cid).map(id => joueur(etat, id)), chefs = [auClub(etat, cid, g.capitaine)].filter(Boolean), a = id => chefs.some(x => x.id === id); if (l.length < 9) return null;
    while (chefs.length < NOMBRE) chefs.push(O.slice(0, 10).filter(j => !a(j.id)).map((j, i) => [j, i * .5 + Math.max(0, ...chefs.map(x => affinite(x, j))) * .7]).sort((x, y) => x[1] - y[1])[0][0]);
    const k = g.clans = { l: chefs.map(j => j.id), m: {}, n: {}, s: {}, p: {}, d: {}, v: {}, t: maintenant(etat) }, max = Math.ceil(l.length / NOMBRE) + 2, n = Object.fromEntries(k.l.map(id => [id, 1])); for (const id of k.l) k.m[id] = id;
    const A = l.filter(j => !a(j.id)).map(j => ({ id: j.id, a: chefs.map(x => [affinite(x, j), x.id]).sort((x, y) => y[0] - x[0]) })).sort((x, y) => y.a[0][0] - y.a[1][0] - x.a[0][0] + x.a[1][0]);
    for (const x of A) { const id = (x.a.find(y => n[y[1]] < max) || x.a[0])[1]; k.m[x.id] = id; n[id]++; }
    // Un leader n'est jamais presque seul : on lui rapproche les joueurs qui y perdent le moins.
    for (const id of k.l) while (n[id] < 5) { const cout = x => x.a.find(y => y[1] === k.m[x.id])[0] - x.a.find(y => y[1] === id)[0], x = A.filter(x => k.m[x.id] !== id && n[k.m[x.id]] > 5).sort((p, q) => cout(p) - cout(q))[0]; if (!x) break; n[k.m[x.id]]--; k.m[x.id] = id; n[id]++; }
    return k;
  }
  // Le joueur id prend la tête du clan de l'ancien leader.
  function succeder(k, ancien, id) {
    for (const x in k.m) if (k.m[x] === ancien) k.m[x] = id; for (const x in k.p) if (k.p[x][0] === ancien) delete k.p[x];
    k.m[id] = id; delete k.n[id]; delete k.p[id]; k.l[k.l.indexOf(ancien)] = id; if (k.s[ancien]) k.s[id] = cent(k.s[ancien] / 2); delete k.s[ancien]; delete k.d[ancien]; if (k.q?.c === ancien) k.q.c = id;
  }
  const membres = (k, id) => Object.keys(k.m).filter(x => k.m[x] === id);
  function suivre(etat, cid) {
    const g = G(etat, cid); if (!g) return null; const l = effectif(etat, cid), la = new Set(l.map(j => j.id)), O = () => dis().ordre(etat, cid);
    if (!la.has(g.capitaine)) { g.capitaine = O()[0] || null; if (g.clans) g.clans.i = 1; } // en attendant ton choix
    let k = g.clans || former(etat, cid); if (!k) return null;
    for (const id of k.l.slice()) if (!la.has(id)) { const neuf = O().find(x => k.m[x] === id && !k.l.includes(x)); if (neuf) succeder(k, id, neuf); }
    if (k.l.some(id => !la.has(id))) { const { s, v, d, t } = k; k = former(etat, cid); if (!k) return null; Object.assign(k, { v, d, t }); for (const id in s) if (k.l.includes(id)) k.s[id] = s[id]; }
    for (const x of [k.m, k.n, k.p]) for (const id in x) if (!la.has(id)) delete x[id];
    for (const j of l) if (!k.m[j.id] && k.n[j.id] === undefined) k.n[j.id] = maintenant(etat);
    if (k.l.every(id => k.m[id] === id) && !k.l.includes(g.capitaine)) succeder(k, k.m[g.capitaine] || proche(etat, k, joueur(etat, g.capitaine)), g.capitaine);
    return k;
  }
  // Le leader dont ce joueur est le plus proche.
  const proche = (etat, k, j) => k.l.slice().sort((a, b) => affinite(joueur(etat, b), j) - affinite(joueur(etat, a), j))[0];
  function integrer(etat, k, id, chef = proche(etat, k, joueur(etat, id))) { delete k.n[id]; k.m[id] = chef; return chef; }

  /* ----- Ce que montre l'interface ----- */
  const mot = s => MOTS.find(x => s >= x[0]);
  // De 0 à 100 : le leader compte pour un tiers, les autres pour le reste.
  function soutien(etat, cid, k, id, l = membres(k, id)) { const pt = x => 50 + lien(etat, cid, x) * 3.2 + (moral(etat, x) - 68) * .5; return borne(pt(id) * .35 + moyenne(l.filter(x => x !== id), pt) * .65 + (k.s[id] || 0) * 2.5, 0, 100); }
  function total(etat, cid, k = suivre(etat, cid)) { if (!k) return 55; const L = k.l.map(id => { const l = membres(k, id); return [soutien(etat, cid, k, id, l), l.length]; }); return L.reduce((t, x) => t + x[0] * x[1], 0) / L.reduce((t, x) => t + x[1], 0); }
  // Ce que les joueurs d'un clan ont en commun.
  function genre(l) {
    const part = f => l.filter(f).length / l.length, pays = {}; for (const j of l) pays[j.nat] = (pays[j.nat] || 0) + 1;
    const x = [['surtout des anciens', part(j => j.age >= 29), .5], ['surtout des jeunes', part(j => j.age <= 22), .45], ['surtout des attaquants', part(j => j.poste === 'A'), .45], ['surtout des milieux', part(j => j.poste === 'M'), .5], ['surtout des défenseurs', part(j => 'GD'.includes(j.poste)), .62], ['beaucoup de compatriotes', Math.max(...Object.values(pays)) / l.length, .6]].map(([t, p, s]) => [t, p / s]).sort((a, b) => b[1] - a[1])[0];
    return x[1] >= 1 ? x[0] : 'des profils variés';
  }
  function clans(etat, cid) {
    const k = suivre(etat, cid); if (!k) return []; const O = dis().ordre(etat, cid);
    return k.l.map(id => {
      const l = membres(k, id).sort((a, b) => a === id ? -1 : b === id ? 1 : O.indexOf(a) - O.indexOf(b)).map(x => joueur(etat, x)), autres = moyenne(l.slice(1), j => moral(etat, j.id)), s = soutien(etat, cid, k, id), e = moral(etat, id) - autres;
      return { chef: l[0], nom: 'Clan ' + de(famille(l[0].nom)), l, moral: moyenne(l, j => moral(etat, j.id)), soutien: s, mot: mot(s)[1], ton: mot(s)[2], genre: genre(l), sens: e >= 5 ? 1 : e <= -5 ? -1 : 0, jeunes: Object.keys(k.p).filter(x => k.p[x][0] === id).map(x => joueur(etat, x)), attente: Math.max(0, (k.d[id] ?? -99) + ATTENTE - maintenant(etat)) };
    });
  }
  const nouveaux = (etat, cid) => Object.keys(suivre(etat, cid)?.n || {}).map(id => joueur(etat, id));
  // Pour la fiche d'un joueur. chef : son leader, ou null tant qu'il est nouveau.
  function place(etat, cid, id) { const k = suivre(etat, cid), g = G(etat, cid); if (!k) return null; const x = k.m[id]; return { capitaine: g.capitaine === id, leader: x === id, chef: x ? joueur(etat, x) : null, nouveau: k.n[id] !== undefined, parrain: k.p[id] ? joueur(etat, k.p[id][0]) : null }; }
  const estLeader = (etat, cid, id) => !!suivre(etat, cid)?.l.includes(id);
  // Les joueurs du même clan, du plus proche au moins proche. null : il n'a pas encore de clan.
  function compagnons(etat, cid, j) { const k = suivre(etat, cid), x = k?.m[j.id]; return x ? membres(k, x).filter(id => id !== j.id).map(id => joueur(etat, id)).sort((a, b) => paire(b, j) - paire(a, j)) : null; }

  /* ----- Le capitaine ----- */
  const porteur = (etat, cid, onze) => { const g = G(etat, cid); if (onze.includes(g.capitaine)) return g.capitaine; const k = suivre(etat, cid); return k?.l.find(id => onze.includes(id)) || dis().ordre(etat, cid).find(id => onze.includes(id)) || null; };
  // Force en plus le jour du match : le brassard, puis un vestiaire qui suit ou non son entraîneur.
  function bonus(etat, cid, compo) { const id = porteur(etat, cid, compo.onze), j = id && joueur(etat, id); return (j ? borne((lead(etat, j) - 6) / 36, 0, .36) * (id === G(etat, cid).capitaine ? 1 : .6) : 0) + borne((total(etat, cid) - 55) * .008, -.22, .22); }
  // Pour qui voterait chaque joueur ?
  function voix(etat, cid) {
    const g = G(etat, cid), k = suivre(etat, cid), l = effectif(etat, cid), O = dis().ordre(etat, cid), C = [...new Set([g.capitaine, ...(k ? k.l : []), ...O])].filter(Boolean).slice(0, 5), n = Object.fromEntries(C.map(id => [id, 0]));
    for (const j of l) { const note = id => Math.max(0, 9 - O.indexOf(id)) * .4 + affinite(joueur(etat, id), j) * .8 + (k?.m[j.id] === id ? 2.2 : 0) + (id === j.id ? 1.5 : 0) + (id === g.capitaine ? 1 : 0) + fixe('vote' + j.id + id + etat.saison) * 1.6; n[C.slice().sort((a, b) => note(b) - note(a))[0]]++; }
    return C.map(id => ({ j: joueur(etat, id), n: n[id], lead: lead(etat, joueur(etat, id)), cap: id === g.capitaine })).sort((a, b) => b.n - a.n || b.lead - a.lead);
  }
  // Ce que changerait un nouveau capitaine. Avant le premier match, ou après un vote, l'ancien le prend mieux.
  function effets(etat, cid, id, vote) {
    const g = G(etat, cid), k = suivre(etat, cid), V = voix(etat, cid), n = effectif(etat, cid).length, x = V.find(v => v.j.id === id), vieux = joueur(etat, g.capitaine), part = (x?.n || 0) / n, fois = g.brassard?.s === etat.saison ? g.brassard.n || 0 : 0;
    const f = (g.serie?.length ? 1 : .5) * (vote ? .45 : 1) * (['Joueur clé', 'Titulaire'].includes(statut(etat, vieux)) ? 1 : .55), y = f * (FIERTE[perso(vieux)] || 1), meme = !!k && k.m[id] === k.m[vieux.id];
    return { neuf: joueur(etat, id), vieux, voix: x?.n || 0, total: n, fois, d: -8.5 * y, l: -2.4 * y, clan: meme ? 0 : -2.2 * f, soutien: meme ? 0 : -1.6 * f, meme, tous: vote ? .8 : part >= .3 ? .6 : part < .1 ? -1.4 * f : 0, cohesion: (vote ? 3 : 0) - (fois ? 3 : 0) };
  }
  const deception = d => d <= -7 ? 'sera très déçu' : d <= -3.5 ? 'sera déçu' : 'comprendra';
  // Avant de décider : ce que le groupe en penserait.
  function apercu(etat, cid, id) {
    const E = effets(etat, cid, id), a = famille(E.vieux.nom), b = famille(E.neuf.nom), r = [[1, `${b} sera fier de porter le brassard.`], [E.d <= -3.5 ? -1 : 0, `${a} ${deception(E.d)} de perdre le brassard.`.replace('comprendra de perdre le brassard', 'comprendra ton choix')]];
    if (E.clan) r.push([E.clan <= -1.5 ? -1 : 0, `Son clan ${E.clan <= -1.5 ? 'le prendra mal' : 'fera un peu la tête'}.`]);
    r.push([E.tous > 0 ? 1 : E.tous < 0 ? -1 : 0, E.voix ? `${E.voix} joueur${E.voix > 1 ? 's' : ''} sur ${E.total} voter${E.voix > 1 ? 'aient' : 'ait'} pour lui.` : 'Personne ne voterait pour lui.']);
    if (E.fois) r.push([-1, 'Tu as déjà changé de capitaine cette saison. Le groupe s’en lasse.']); return majs(r);
  }
  function nommer(etat, cid, id, vote) {
    const g = G(etat, cid), k = suivre(etat, cid), j = auClub(etat, cid, id); if (!j || !k) return { erreur: 'Ce joueur n’est plus au club.' }; if (id === g.capitaine) return { erreur: 'Il porte déjà le brassard.' };
    const E = effets(etat, cid, id, vote), a = E.vieux, N = famille(j.nom), A = famille(a.nom), ef = [[1, `${N} est ton nouveau capitaine.`]];
    for (const x of effectif(etat, cid)) { let d = x.id === id ? 6.5 : x.id === a.id ? E.d : E.tous + (k.m[x.id] === k.m[a.id] ? E.clan : k.m[x.id] === k.m[id] ? 1.2 : 0); if (d) bouger(etat, x.id, d); }
    dis().lier(etat, cid, a.id, E.l); dis().lier(etat, cid, id, 1.5); if (E.soutien) k.s[k.m[a.id]] = cent(borne((k.s[k.m[a.id]] || 0) + E.soutien, -10, 10));
    ef.push([E.d <= -3.5 ? -1 : 0, E.d <= -7 ? `${A} est très déçu.` : E.d <= -3.5 ? `${A} est déçu.` : `${A} comprend ton choix.`]); if (E.clan <= -.8) ef.push([-1, `Le clan ${de(A)} n’a pas aimé.`]); if (E.tous <= -.5) ef.push([-1, 'Le groupe ne comprend pas vraiment ce choix.']); else if (E.tous > 0) ef.push([1, 'Le groupe est d’accord avec ce choix.']);
    if (E.cohesion) { g.cohesion = borne(g.cohesion + E.cohesion, 10, 100); ef.push([signe(E.cohesion), E.cohesion > 0 ? 'La cohésion du groupe monte un peu.' : 'Encore un changement : la cohésion baisse un peu.']); }
    g.capitaine = id; g.brassard = { s: etat.saison, n: E.fois + 1, j: etat.saison * 1000 + etat.jour, ...(vote || g.brassard?.s === etat.saison && g.brassard.v ? { v: 1 } : {}) }; delete k.i; if (!k.l.includes(id)) succeder(k, k.m[id] || proche(etat, k, j), id);
    ves()?.poster(etat, cid, 'capitaine', j, a); med()?.publier(etat, cid, 'capitaine', { j: N, lead: lead(etat, j) }, { id }); return { ef: majs(ef), neuf: j, vieux: a };
  }
  const aVote = (etat, cid) => { const b = G(etat, cid).brassard; return b?.s === etat.saison && !!b.v; };
  function elire(etat, cid) {
    if (aVote(etat, cid)) return { erreur: 'Le groupe a déjà voté cette saison.' }; const g = G(etat, cid), V = voix(etat, cid), j = V[0].j;
    if (j.id !== g.capitaine) { const r = nommer(etat, cid, j.id, true); return { ...r, V }; }
    g.brassard = { s: etat.saison, n: g.brassard?.s === etat.saison ? g.brassard.n || 0 : 0, v: 1 }; delete suivre(etat, cid).i; bouger(etat, j.id, 3.5); g.cohesion = borne(g.cohesion + 2, 10, 100); return { V, neuf: j, vieux: j, ef: [[1, `Le groupe garde ${famille(j.nom)} comme capitaine.`], [1, 'La cohésion du groupe monte un peu.']] };
  }
  const demanderBrassard = (etat, cid, titre, plus) => { const j = joueur(etat, G(etat, cid).capitaine); if (j) annoncer(etat, cid, titre, `${plus}Tu peux en choisir un autre, ou laisser le groupe voter.${G(etat, cid).serie?.length ? '' : ' Avant le premier match, un changement passe mieux.'}`, { brassard: 1, doux: 1 }); };

  /* ----- Demander quelque chose à un leader ----- */
  const conseil = (etat, cid, C) => nouveaux(etat, cid).length ? 'accueillir' : C.l.filter(j => moral(etat, j.id) < 55).length >= 2 ? 'calmer' : 'motiver';
  function demander(etat, cid, id, cle) {
    const k = suivre(etat, cid), t = maintenant(etat), j = auClub(etat, cid, id); if (!j || !k?.l.includes(id) || !DEMANDES[cle]) return { erreur: 'Ce joueur n’est plus un leader.' }; if ((k.d[id] ?? -99) + ATTENTE > t) return { erreur: 'Tu lui as déjà demandé un service il y a peu.' };
    const N = famille(j.nom), v = .5 + lien(etat, cid, id) * .05 + (moral(etat, id) - 62) * .012 + (ECOUTE[perso(j)] || 0) * .7; if (v < .28) { k.d[id] = t - ATTENTE + 3; return { textes: [maj(`${N} n’a pas envie de parler pour toi en ce moment.`)], ef: [[0, moral(etat, id) < 50 ? 'Il a d’abord besoin de retrouver le moral.' : 'Il a d’abord besoin de te faire confiance.']] }; }
    k.d[id] = t; const f = (.6 + lead(etat, j) / 25) * borne(.6 + v * .5, .7, 1.2), l = membres(k, id).filter(x => x !== id), g = G(etat, cid), ef = []; let textes;
    if (cle === 'accueillir') { const n = Object.keys(k.n); if (!n.length) return { erreur: 'Aucun nouveau en ce moment.' }; for (const x of n) { integrer(etat, k, x, id); bouger(etat, x, 4 * f); } g.cohesion = borne(g.cohesion + 1.2, 10, 100); textes = [`${N} leur fait visiter le club et les invite à sa table.`]; ef.push([1, `${liste(n.map(x => famille(joueur(etat, x).nom)))} ${n.length > 1 ? 'entrent' : 'entre'} dans son clan.`], [1, 'La cohésion du groupe monte un peu.']); }
    else if (cle === 'calmer') { const q = l.filter(x => moral(etat, x) < 62); for (const x of q) bouger(etat, x, 5.5 * f); textes = q.length ? [`${N} a pris le temps de parler à ${q.length > 1 ? 'chacun' : 'lui seul'}.`] : [`${N} n’a trouvé personne à rassurer dans son clan.`]; ef.push(q.length ? [1, `${liste(q.slice(0, 3).map(x => famille(joueur(etat, x).nom))) + (q.length > 3 ? ` et ${q.length - 3} autres` : '')} ${q.length > 1 ? 'retrouvent' : 'retrouve'} le moral.`.replace(/ et ([^,]*) et (\d+ autres)/, ', $1 et $2')] : [0, 'Aucun effet cette fois.']); }
    else { for (const x of l) if (moral(etat, x) < 90) bouger(etat, x, 2.4 * f); g.cohesion = borne(g.cohesion + .6, 10, 100); textes = [`${N} a réuni les siens après la séance.`]; ef.push([1, `Le moral de son clan monte${f > 1.1 ? '' : ' un peu'}.`]); }
    return { textes: textes.map(maj), ef: majs(ef) };
  }
  // Un leader s'occupe d'un jeune ou d'un nouveau : il progresse plus vite et gagne en mental.
  const confiables = (etat, cid) => { const k = suivre(etat, cid); return !k ? [] : effectif(etat, cid).filter(j => (j.age <= 22 || k.n[j.id] !== undefined) && !k.p[j.id] && !k.l.includes(j.id)).sort((a, b) => b.pot - b.note - a.pot + a.note); };
  function confier(etat, cid, id, chef) {
    const k = suivre(etat, cid), j = auClub(etat, cid, id), x = auClub(etat, cid, chef); if (!j || !x || !k.l.includes(chef) || !confiables(etat, cid).some(y => y.id === id)) return { erreur: 'Ce choix n’est plus possible.' };
    if (Object.values(k.p).filter(y => y[0] === chef).length >= PAR_LEADER) return { erreur: maj(`${famille(x.nom)} s’occupe déjà de ${PAR_LEADER} joueurs.`) }; integrer(etat, k, id, chef); k.p[id] = [chef, 0]; bouger(etat, id, 2.5); return { texte: maj(`${famille(x.nom)} va s’occuper ${de(famille(j.nom))}.`) };
  }
  const reprendre = (etat, cid, id) => { const k = suivre(etat, cid); if (k?.p[id]) { delete k.p[id]; return true; } return false; };
  // Vitesse de progression : un bon exemple tire vers le haut, un leader déçu ne transmet rien de bon.
  const facteur = (etat, cid, j) => { const x = G(etat, cid)?.clans?.p?.[j.id], p = x && auClub(etat, cid, x[0]); return !p ? 1 : moral(etat, p.id) < 45 ? .95 : 1 + borne((lead(etat, p) - 6) * .016, .05, .2); };

  /* ----- Après chaque match ----- */
  function apresMatch(etat, cid, m, cp) {
    const g = G(etat, cid), k = suivre(etat, cid); if (!k) return; const t = maintenant(etat), joue = new Set([...cp.onze, ...cp.sortis, ...cp.exclus].filter(Boolean)), M0 = Object.fromEntries(k.l.map(id => [id, moral(etat, id)])), F = Object.fromEntries(k.l.map(id => [id, .6 + lead(etat, joueur(etat, id)) / 25])), cap = g.capitaine, mc = moral(etat, cap);
    for (const j of effectif(etat, cid)) { const x = k.m[j.id], v = moral(etat, j.id); let d = 0; if (x && x !== j.id) d += borne((M0[x] - v) * .05 * F[x], -1.2, 1.2); if (j.id !== cap) d += borne((mc - v) * .012, -.35, .35); if (!x) d -= .3; if (Math.abs(d) >= .05) bouger(etat, j.id, d); }
    for (const id in k.p) { const p = k.p[id], a = joueur(etat, p[0]), w = etat.travail[id] ??= {}; p[1]++; if (moral(etat, a.id) >= 45) for (const q of ['determination', 'sangfroid']) w[q] = cent(Math.min(2.5, (w[q] || 0) + .05 * F[p[0]])); if (p[1] === 12) annoncer(etat, cid, `${joueur(etat, id).nom} apprend aux côtés ${de(famille(a.nom))}`, 'Il progresse plus vite, et il gagne en caractère.', { fiche: id, doux: 1 }); }
    if (k.q) { const q = k.q, x = auClub(etat, cid, q.c); q.ids = q.ids.filter(id => auClub(etat, cid, id)); q.m++; q.n += q.ids.filter(id => joue.has(id)).length; if (!x || !q.ids.length) delete k.q; else if (q.n >= 5 || q.m >= 5) { const ok = q.n >= 5, N = famille(x.nom); delete k.q; for (const id of membres(k, q.c)) bouger(etat, id, ok ? 1.5 : -2.5); dis().lier(etat, cid, q.c, ok ? 1.2 : -2); k.s[q.c] = cent(borne((k.s[q.c] || 0) + (ok ? 1.5 : -2.5), -10, 10)); annoncer(etat, cid, ok ? `Promesse tenue pour le clan ${de(N)}` : `Le clan ${de(N)} se sent trahi`, ok ? 'Tu avais promis de faire tourner, et tu l’as fait. Son clan te suit davantage.' : 'Tu avais promis du temps de jeu à ses proches, et ils n’ont presque pas joué. Son clan s’éloigne de toi.', { fiche: q.c, ...(ok ? { doux: 1 } : {}) }); } }
    for (const id in k.s) { k.s[id] = cent(k.s[id] * .96); if (Math.abs(k.s[id]) < .15) delete k.s[id]; }
    const S = total(etat, cid, k); if (S >= 66) g.confiance = borne(g.confiance + .15, 0, 100); else if (S < 34) { g.confiance = borne(g.confiance - .7, 0, 100); if (t - (k.v.alerte ?? -99) >= 14) { k.v.alerte = t; annoncer(etat, cid, 'Le vestiaire ne te suit plus', 'Plusieurs clans doutent de toi, et la direction le voit. Parle à leurs leaders pour les ramener de ton côté.', { page: 'dynamique', alerte: 1 }); med()?.publier(etat, cid, 'tension', {}); } }
  }

  /* ----- La vie du vestiaire : un évènement de temps en temps ----- */
  const oublie = (k, cle, t, n) => t - (k.v[cle] ?? -99) >= n;
  function idees(etat, cid, k) {
    const g = G(etat, cid), t = maintenant(etat), S = dis().situation(etat, cid), l = effectif(etat, cid), L = [], cap = joueur(etat, g.capitaine), n = Math.max(0, ...l.map(j => etat.notes[j.id]?.[1] || 0)), points = S.l.length ? S.points / S.l.length : 1.4, ajoute = (p, x) => L.push([p, x]);
    if (S.joues < 3) return L;
    for (const id of k.l) {
      const s = soutien(etat, cid, k, id), l0 = membres(k, id).filter(x => x !== id).map(x => joueur(etat, x));
      if (n >= 6 && !k.q && oublie(k, 'banc', t, 24)) { const q = l0.filter(j => !blesse(etat, j.id) && !g.vente[j.id] && j.age >= 20 && ['Joueur clé', 'Titulaire', 'Rotation'].includes(statut(etat, j)) && (etat.notes[j.id]?.[1] || 0) / n < .3); if (q.length >= 2) ajoute(2.5, { k: 'banc', x: id, ids: q.slice(0, 3).map(j => j.id) }); }
      if (s < 41 && oublie(k, 'distant' + id, t, 14)) ajoute(3.5, { k: 'distant', x: id });
      if (s >= 60 && points >= 1.7 && oublie(k, 'merci', t, 26)) ajoute(1.2, { k: 'merci', x: id });
      const v = l0.find(j => g.vente[j.id] && oublie(k, 'vente' + j.id, t, 60) && ['Joueur clé', 'Titulaire'].includes(statut(etat, j))); if (v) ajoute(4, { k: 'vente', x: id, y: v.id });
    }
    if (oublie(k, 'accroc', t, 20)) { const q = k.l.slice().sort((a, b) => fixe('q' + a + t) - fixe('q' + b + t)); ajoute(.7 + borne((60 - g.cohesion) * .08, 0, 1.6) + (points < 1 ? .6 : 0), { k: 'accroc', x: q[0], y: q[1] }); }
    const seul = Object.keys(k.n).find(id => t - k.n[id] >= 2 && oublie(k, 'seul' + id, t, 99)); if (seul && oublie(k, 'seul', t, 10)) ajoute(2.5, { k: 'seul', x: seul, y: proche(etat, k, joueur(etat, seul)) });
    if (g.cohesion < 78 && points >= 1 && oublie(k, 'repas', t, 24)) ajoute(1, { k: 'repas', x: cap.id });
    if (oublie(k, 'brassard', t, 40)) { const V = voix(etat, cid), nc = V.find(v => v.cap).n, x = V.find(v => !v.cap && k.l.includes(v.j.id)), banc = !['Joueur clé', 'Titulaire'].includes(statut(etat, cap)); if (x && !blesse(etat, x.j.id) && (banc && x.n >= nc * .8 || x.n >= nc * 1.25 && x.n >= 7)) ajoute(1.6, { k: 'brassard', x: x.j.id, y: cap.id, ...(banc ? { banc: 1 } : {}) }); }
    return L;
  }
  const prixRepas = (etat, cid) => ves().choix(etat, cid, 'souder').find(x => x.cle === 'repas').prix;
  function mots(etat, cid, q) { const N = id => id && joueur(etat, id) ? famille(joueur(etat, id).nom) : ''; return { x: N(q.x), y: N(q.y), dx: de(N(q.x)), noms: liste((q.ids || []).map(N).filter(Boolean)), banc: q.banc, prix: q.k === 'repas' ? montant(prixRepas(etat, cid)) : '' }; }
  // Qui raconte : le leader concerné, ou le capitaine, ou l'adjoint si le capitaine est mêlé à l'histoire.
  function auteur(etat, cid, q) { if (['banc', 'repas', 'brassard', 'vente', 'merci'].includes(q.k)) return joueur(etat, q.x)?.nom || ''; const cap = joueur(etat, G(etat, cid).capitaine); return cap && cap.id !== q.x && cap.id !== q.y ? cap.nom : G(etat, cid).staff.adjoint.nom; }
  function proposer(etat, cid, q) {
    const g = G(etat, cid), k = g.clans, t = maintenant(etat), D = SCENES[q.k], v = mots(etat, cid, q); k.t = t; k.v[q.k] = t; if (q.k === 'seul' || q.k === 'distant') k.v[q.k + q.x] = t; if (q.k === 'vente') k.v[q.k + q.y] = t;
    annoncer(etat, cid, D.titre(v), D.t[Math.floor(sort(etat, cid, 'dit' + q.k) * D.t.length)](v), { fiche: q.x, clan: q, t, par: auteur(etat, cid, q), ...(D.doux ? { doux: 1 } : {}) }); if (g.vieclans === 'capitaine') { const m = g.messages[0]; regler(etat, cid, m.n, 'capitaine'); m.doux = 1; }
  }
  // Réponses possibles à un message, dans l'ordre d'affichage.
  function reponsesDe(etat, cid, q) { const v = mots(etat, cid, q), D = SCENES[q.k], cap = G(etat, cid).capitaine; return [...D.r.map(([cle, t, s]) => [cle, maj(t(v)), s]), ...(D.seul ? [] : [['capitaine', cap === q.x || cap === q.y ? 'Les laisser régler ça' : `Laisser ${famille(joueur(etat, cap)?.nom || '')} s’en occuper`, 0]])]; }
  const valable = (etat, cid, m) => { const q = m.clan; return !!q && !m.rep && [q.x, q.y].every(id => !id || auClub(etat, cid, id)); };

  function regler(etat, cid, n, cle, oubli) {
    const g = G(etat, cid), k = suivre(etat, cid), m = g.messages.find(m => m.n === n), q = m?.clan; if (!k || !q || m.rep) return { erreur: 'Tu as déjà répondu.' }; const R = reponsesDe(etat, cid, q).find(r => r[0] === cle);
    if (!valable(etat, cid, m)) { m.rep = '-'; m.retour = ['Cette histoire est déjà réglée.']; m.effets = []; return { textes: m.retour, effets: [] }; }
    if (!R && !(oubli && SCENES[q.k].seul)) return { erreur: 'Cette réponse n’est pas possible.' };
    const X = joueur(etat, q.x), Y = q.y && joueur(etat, q.y), x = famille(X.nom), y = Y ? famille(Y.nom) : '', cap = joueur(etat, g.capitaine), ef = [], ici = 'rep' + n + cle;
    const chef = id => k.l.includes(id) ? id : k.m[id] || k.l[0], accepte = j => sort(etat, cid, ici + j.id) < .5 + (ECOUTE[perso(j)] || 0) + lien(etat, cid, j.id) * .03;
    const lui = (j, d, l = 0) => { d *= d < 0 ? FIERTE[perso(j)] || 1 : 1; bouger(etat, j.id, d); if (l) dis().lier(etat, cid, j.id, l); if (Math.abs(d) >= 1) ef.push([signe(d), `Le moral ${de(famille(j.nom))} ${d > 0 ? 'monte' : 'baisse'} ${Math.abs(d) >= 4 ? 'nettement' : 'un peu'}.`]); };
    const clan = (id, d, s) => { const h = chef(id); for (const z of membres(k, h)) if (z !== h) bouger(etat, z, d); k.s[h] = cent(borne((k.s[h] || 0) + s, -10, 10)); if (Math.abs(s) >= .5) ef.push([signe(s), `Le clan ${de(famille(joueur(etat, h).nom))} ${s >= 1.5 ? 'se rapproche nettement de toi' : s > 0 ? 'te suit un peu plus' : s <= -1.2 ? 'est en colère contre toi' : 'te suit un peu moins'}.`]); };
    const soude = d => { g.cohesion = borne(g.cohesion + d, 10, 100); ef.push([signe(d), `La cohésion du groupe ${d > 0 ? 'monte' : 'baisse'}${Math.abs(d) >= 3 ? '' : ' un peu'}.`]); };
    const actions = {
      banc: { tourner: () => { k.q = { c: q.x, ids: q.ids, n: 0, m: 0 }; lui(X, 2.5, .5); clan(q.x, 1, .6); ef.push([0, `Promesse : ${q.ids.length > 2 ? 'cinq apparitions à eux trois' : 'cinq apparitions à eux deux'} sur les cinq prochains matchs.`]); return `${x} te remercie et passe le message.`; },
        expliquer: () => { if (accepte(X)) { lui(X, 1, .3); return `${x} comprend. Il va leur expliquer.`; } lui(X, -2, -.5); clan(q.x, -.8, -.6); return `${x} n’est pas convaincu, mais il n’insiste pas.`; },
        ferme: () => { lui(X, -3.5, -1); clan(q.x, -1.4, -1.2); return `${x} hoche la tête et retourne au vestiaire.`; } },
      accroc: { ensemble: () => { if (sort(etat, cid, ici) < .55 + (lien(etat, cid, q.x) + lien(etat, cid, q.y)) * .03 + (g.cohesion - 50) * .006) { soude(3.2); lui(X, 1.5, .4); lui(Y, 1.5, .4); return 'Ils se serrent la main devant tout le monde.'; } soude(-1); return 'Ils t’ont écouté, mais ils ne se parlent toujours pas.'; },
        x: () => { lui(X, 3, .8); clan(q.x, .8, .6); lui(Y, -5, -1.5); clan(q.y, -1.6, -1.3); return `${x} est soulagé. ${y} quitte ton bureau sans un mot.`; }, y: () => { lui(Y, 3, .8); clan(q.y, .8, .6); lui(X, -5, -1.5); clan(q.x, -1.6, -1.3); return `${y} est soulagé. ${x} quitte ton bureau sans un mot.`; } },
      seul: { parrain: () => { integrer(etat, k, q.x, chef(q.y)); lui(X, 4, .5); lui(Y, 1); ef.push([1, `${x} entre dans le clan ${de(famille(joueur(etat, chef(q.y)).nom))}.`]); return `${y} l’a invité à sa table dès le lendemain.`; }, parler: () => { if (k.n[q.x] !== undefined) k.n[q.x] -= 4; lui(X, 3, 1.5); ef.push([0, 'Il trouvera sa place un peu plus vite.']); return `${x} est content que tu aies pris le temps.`; }, temps: () => { lui(X, -1.2); return `${x} continue de travailler en silence.`; } },
      repas: { payer: () => { const p = prixRepas(etat, cid); if (p > g.solde) return actions.repas.oui(); compter(etat, cid, 'Vie du groupe', -p); noter(etat, cid, 'Repas d’équipe', -p); soude(4); for (const j of effectif(etat, cid)) bouger(etat, j.id, .8); ef.push([0, `Le club paie ${montant(p)}.`]); return 'Tout le monde est venu, et la soirée a duré.'; }, oui: () => { soude(2); return 'Chacun a apporté quelque chose. Bonne soirée.'; }, non: () => { lui(X, -1); return `${x} te redemandera plus tard.`; } },
      brassard: { donner: () => { const r = nommer(etat, cid, q.x); if (r.ef) ef.push(...r.ef); return `${x} te remercie. Il a déjà des idées pour le groupe.`; }, attendre: () => { if (accepte(X)) { lui(X, .5); return `${x} est patient. Il attendra son heure.`; } lui(X, -2.5, -.5); return `${x} espérait une autre réponse.`; }, garder: () => { lui(X, -4, -1); clan(q.x, -1, -.8); lui(Y, 2.5, .6); return `${y} te remercie de ta confiance.`; } },
      vente: { garder: () => { delete g.vente[q.y]; lui(Y, 4, 1); clan(q.x, 1, 1); ef.push([0, `${y} n’est plus à vendre.`]); return `${y} est soulagé, et ${x} te remercie.`; }, expliquer: () => { if (accepte(X)) { clan(q.x, -.4, -.2); return `${x} comprend, même si ça lui fait de la peine.`; } lui(X, -3, -.8); clan(q.x, -1, -.8); return `${x} t’écoute, mais il n’est pas d’accord.`; }, ferme: () => { lui(X, -4, -1.2); clan(q.x, -1.6, -1.3); return `${x} sort sans rien ajouter.`; } },
      distant: { ecouter: () => { if (accepte(X)) { lui(X, 3, 1.5); clan(q.x, 2, 2.6); return 'Ils avaient beaucoup de choses à dire. L’air est plus léger.'; } lui(X, 1.2, .5); clan(q.x, .6, 1); return 'Ils ont parlé, sans tout te dire.'; }, preuve: () => { const S = dis().situation(etat, cid); if (S.l.length && S.points / S.l.length >= 1.6) { clan(q.x, 1, 1.5); return 'Les derniers résultats sont bons. Ils n’ont rien à répondre.'; } clan(q.x, -.6, -.6); return 'Vu les derniers résultats, ils n’ont pas été convaincus.'; }, ferme: () => { if (['professionnel', 'meneur', 'ambitieux'].includes(perso(X))) { clan(q.x, 0, -.5); return `${x} serre les dents et retourne au travail.`; } lui(X, -3, -1); clan(q.x, -1.5, -1.5); return `${x} et ses proches se sentent encore moins écoutés.`; } },
      merci: { merci: () => { lui(X, 2, .5); clan(q.x, 1, .5); return `${x} sourit. Le message fera le tour du vestiaire.`; }, calme: () => { soude(.8); return `${x} est d’accord : rien n’est gagné.`; }, encore: () => { if (accepte(X)) { clan(q.x, .8, .5); return `${x} aime ton ambition. Son clan aussi.`; } clan(q.x, -.8, -.5); return `${x} aurait aimé profiter un peu du moment.`; } },
    };
    let texte;
    if (cle === 'capitaine' || !R) {
      if (SCENES[q.k].seul) texte = q.k === 'repas' ? 'Le repas n’a pas eu lieu.' : q.k === 'brassard' ? `${x} n’a pas eu de réponse. Il n’en parle plus.` : `${x} n’a pas eu de réponse.`;
      else { const mele = cap.id === q.x || cap.id === q.y, ok = lead(etat, cap) / 20 * .65 + moral(etat, cap.id) / 100 * .35 + (sort(etat, cid, ici) - .5) * .24 - (mele ? .12 : 0) >= .58, C = famille(cap.nom);
        if (q.k === 'seul' && ok) integrer(etat, k, q.x); if (ok) { clan(q.x, .5, .4); soude(q.k === 'accroc' ? 1.8 : .6); texte = mele ? 'Ils en ont parlé entre eux, et tout va mieux.' : `${C} a parlé à tout le monde. L’affaire est réglée.`; } else { clan(q.x, -.5, q.k === 'accroc' ? 0 : -.5); if (q.k === 'accroc') soude(-1.2); texte = mele ? 'Ils en ont parlé entre eux, sans tomber d’accord.' : `${C} a essayé, sans vraiment convaincre.`; } }
    } else texte = actions[q.k][cle]();
    m.rep = cle; if (!oubli) { m.lu = 1; m.dit = R[1]; } m.retour = [oubli && !SCENES[q.k].seul ? 'Tu n’as pas répondu. ' + maj(texte) : maj(texte)]; m.effets = majs(ef); return { textes: m.retour, effets: m.effets };
  }

  // Le lendemain de chaque match.
  function evenements(etat, cid) {
    const g = G(etat, cid), k = suivre(etat, cid), t = maintenant(etat); if (!k) return;
    if (k.i) { delete k.i; demanderBrassard(etat, cid, 'Qui portera le brassard ?', `Ton capitaine n’est plus là. ${joueur(etat, g.capitaine).nom} le remplace en attendant. `); }
    for (const m of g.messages) if (m.clan && !m.rep && t - m.t >= DELAI) regler(etat, cid, m.n, 'capitaine', true);
    for (const id in k.n) if (t - k.n[id] >= INTEGRER) { integrer(etat, k, id); bouger(etat, id, 2); }
    if (etat.termine || t - (k.t ?? -99) < ENTRE || g.courrier?.t === t || g.messages.some(m => m.clan && !m.rep) || sort(etat, cid, 'vie') > .6) return;
    const L = idees(etat, cid, k).filter(x => g.vieclans !== 'capitaine' || !SCENES[x[1].k].seul); if (!L.length) return; let h = sort(etat, cid, 'quoi') * L.reduce((s, x) => s + x[0], 0); proposer(etat, cid, (L.find(x => (h -= x[0]) <= 0) || L[0])[1]);
  }
  // Un joueur s'en va. ancien : c'était le capitaine.
  function depart(etat, cid, ancien) { const g = G(etat, cid), k = g?.clans && suivre(etat, cid); if (!k) return; delete k.i; if (ancien) demanderBrassard(etat, cid, 'Qui portera le brassard ?', `Ton capitaine est parti. ${joueur(etat, g.capitaine).nom} le remplace en attendant. `); }
  function accueil(etat, cid) { const g = G(etat, cid), k = suivre(etat, cid); if (k) demanderBrassard(etat, cid, 'Qui portera le brassard ?', `${joueur(etat, g.capitaine).nom} est ton capitaine pour l’instant. `); }
  // Nouvelle saison : les leaders qui comptent toujours gardent leur clan, les autres laissent leur place.
  function nouvelleSaison(etat, cid) {
    const g = G(etat, cid), k = g.clans && suivre(etat, cid); delete g.brassard; if (!k) return; const O = dis().ordre(etat, cid); k.p = {}; k.v = {}; k.d = {}; delete k.q; for (const id in k.s) k.s[id] = cent(k.s[id] / 2);
    for (const id of k.l.slice()) if (id !== g.capitaine && O.indexOf(id) > 9) { const x = O.find(y => k.m[y] === id && !k.l.includes(y)); if (x && O.indexOf(x) < O.indexOf(id) - 3) succeder(k, id, x); }
    delete k.i; accueil(etat, cid);
  }
  return { SCENES, DEMANDES, suivre, clans, nouveaux, place, estLeader, compagnons, total: (etat, cid) => total(etat, cid), mot, porteur, bonus, voix, effets, apercu, nommer, elire, aVote, conseil, demander, confiables, confier, reprendre, facteur, apresMatch, idees, proposer, auteur, reponsesDe, valable, regler, evenements, depart, accueil, nouvelleSaison, affinite, de, famille };
};
Object.assign(racine.Clans, { SCENES, DEMANDES, MOTS });
})(typeof globalThis !== 'undefined' ? globalThis : window);
