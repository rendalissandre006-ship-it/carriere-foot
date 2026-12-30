/* Carrière en ligne à plusieurs : chacun son club, sur son appareil.
   La partie est la même que hors ligne (plusieurs entraîneurs dans etat.entraineurs), gardée sur un serveur.
   - Chacun modifie sa copie ; envoyer() la dépose. Si quelqu'un a écrit entre-temps, fusion() réunit les deux.
   - Le calendrier n'avance que quand tous les joueurs sont prêts : le serveur le vérifie. L'appareil du dernier prêt calcule la suite (avancer).
   - Les jours de match, les matchs de tous les joueurs commencent ensemble, quand chacun l'a demandé (e.duels['coup:jour']).
   - Deux joueurs l'un contre l'autre : le match part quand les deux l'ont demandé, se joue comme un match contre l'ordinateur en temps forts, vitesse x1 obligatoire, et se déroule à l'identique sur les deux appareils :
     même hasard, même horloge (celle du serveur), et chaque changement est daté par le serveur puis rejoué des deux côtés (table).
   Adresse du serveur : donnees/en-ligne.js. Sans ce fichier, rien ne change dans le jeu. */
(function (racine) {
'use strict';

/* ---------- Règles, sans affichage ---------- */
const objet = x => x !== null && typeof x === 'object', clair = x => JSON.stringify(x), pareil = (a, b) => a === b || objet(a) && objet(b) && clair(a) === clair(b);
// Un joueur signé, prêté ou parti des deux côtés à la fois : une seule des deux actions peut rester.
const UNIQUES = /^\/(transferts|prets|partis)\//;
/* Réunit deux versions parties de la même base. Les nombres changés des deux côtés s'additionnent, les listes s'ajoutent.
   heurts reçoit les actions impossibles à garder toutes les deux. */
function fusion(base, moi, eux, heurts = [], ou = '') {
  if (pareil(moi, base)) return eux; if (pareil(eux, base) || pareil(moi, eux)) return moi;
  if (UNIQUES.test(ou)) { heurts.push(ou); return eux; }
  if (ou === '/graine') return eux;
  if (Array.isArray(moi) && Array.isArray(eux)) {
    const b = Array.isArray(base) ? base : [], decale = l => l.length === b.length && l.length > 1 && !pareil(l[0], b[0]) && (pareil(l[1], b[0]) || pareil(l[l.length - 2], b[l.length - 1]));
    if (moi.length === b.length && eux.length === b.length && !decale(moi) && !decale(eux)) return b.map((x, i) => fusion(x, moi[i], eux[i], heurts, ou + '/' + i));
    const B = new Set(b.map(clair)), M = new Set(moi.map(clair)), E = new Set(eux.map(clair)), neufs = moi.filter(x => !B.has(clair(x)) && !E.has(clair(x))), reste = eux.filter(x => !B.has(clair(x)) || M.has(clair(x)));
    return neufs.length && moi.length && pareil(neufs[0], moi[0]) ? [...neufs, ...reste] : [...reste, ...neufs];
  }
  if (objet(moi) && objet(eux) && !Array.isArray(moi) && !Array.isArray(eux)) {
    const b = objet(base) && !Array.isArray(base) ? base : {}, r = {};
    for (const k of new Set([...Object.keys(eux), ...Object.keys(moi)])) { const v = fusion(b[k], moi[k], eux[k], heurts, ou + '/' + k); if (v !== undefined) r[k] = v; }
    return r;
  }
  if (typeof moi === 'number' && typeof eux === 'number' && typeof base === 'number') return Math.round((eux + moi - base) * 1e6) / 1e6;
  return eux;
}
const SEMAINE = 7;
// Termine la journée puis fait passer les jours jusqu'au prochain match d'un des joueurs, une semaine au plus.
function avancer(M, K, e) {
  delete e.duels; delete e.autresJ;
  if (e.termine) { const pris = new Set(), n = e.entraineurs.map((x, i) => { const v = [e.futurs?.[i], x.limoge ? null : x.club, ...(x.limoge ? M.gestion.emploi.offresEte(e, x) : [])].find(k => k && k !== x.limoge && !pris.has(k) && !e.entraineurs.some((y, q) => q > i && !y.limoge && !e.futurs?.[q] && y.club === k)); pris.add(v); return v; }); delete e.futurs; delete e.resultats; M.saisonSuivante(e, n); K.suivre(e); }
  else {
    const clore = () => {
      const l = M.matchsDuJour(e), blocs = {}, j = e.jour; M.finirJour(e); K.suivre(e);
      for (const x of l) (blocs[x.competition] ??= { comp: x.competition, nom: x.titre, l: [] }).l.push(x.ligne.slice());
      if (l.some(x => x.ligne.slice(0, 2).some(k => M.estHumain(e, k))) || !e.resultats) e.resultats = { j, blocs: Object.values(blocs) };
    };
    if (M.matchsDuJour(e).length) clore();
    const amical = () => e.entraineurs.some(x => !x.limoge && M.gestion.stages.aJouer(e, x.club));
    for (let n = 0; n < SEMAINE && !e.termine && !e.entraineurs.some(x => x.renvoi);) { if (M.aJouer(e).length || n && amical()) break; if (M.matchsDuJour(e).length) clore(); else { if (!M.passerJour(e)) break; n++; } }
  }
  // Les matchs sans joueur se jouent ici, une seule fois pour tout le monde ; le détail sert aux scores en direct.
  if (!e.termine) for (const x of M.aJouer(e)) { e.autresJ ??= {}; e.autresJ[x.competition] ??= M.jouerAutres(e, x); }
}
// Les joueurs arrivés après le début deviennent entraîneurs, dans l'ordre de leur place.
function accueillir(M, K, e, joueurs) {
  const l = joueurs.filter(j => j.place !== null && j.place >= e.entraineurs.length).sort((a, b) => a.place - b.place); let n = 0;
  for (const j of l) { if (j.place !== e.entraineurs.length) break; if (M.estHumain(e, j.club)) continue; e.entraineurs.push({ nom: j.nom, club: j.club, bilan: [], depuis: { s: e.saison, j: e.jour } }); n++; }
  if (n) { M.completer(e); K.suivre(e); }
  return n;
}
const cleDuel = (e, x) => e.jour + ':' + x.ligne[0] + ':' + x.ligne[1];

/* ---------- Échanges avec le serveur ---------- */
async function serrer(t) {
  if (typeof CompressionStream === 'undefined') return 'j:' + t;
  const o = new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); let s = ''; for (let i = 0; i < o.length; i += 8192) s += String.fromCharCode(...o.subarray(i, i + 8192));
  return 'g:' + btoa(s);
}
async function ouvrir(t) {
  if (t[0] === 'j') return t.slice(2);
  const s = atob(t.slice(2)), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
  return new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
const ERREURS = { inconnu: 'Cet appareil n’est plus dans la partie.', absente: 'Aucune partie avec ce code. Vérifie les 6 lettres et chiffres.', nom: 'Écris ton nom.', 'nom pris': 'Ce nom est déjà pris dans la partie. Choisis-en un autre.', 'club pris': 'Ce club est déjà pris. Choisis-en un autre.', club: 'Choisis un club.', complet: 'La partie est complète : 8 joueurs au maximum.', commencee: 'La partie a déjà commencé.', change: 'Quelqu’un vient d’arriver ou de changer de club. Réessaie.', plein: 'Le serveur est plein pour le moment.', reserve: 'Seul le créateur de la partie peut faire ça.', dernier: 'Il faut au moins un joueur attendu.', recent: 'Ce joueur est venu il y a moins de trois jours : la partie l’attend.' };
function client({ url, cle }) {
  return async (nom, args) => {
    let r; const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
    try { r = await fetch(url + '/rest/v1/rpc/foot_' + nom, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cle, ...(cle.startsWith('ey') ? { Authorization: 'Bearer ' + cle } : {}) }, body: JSON.stringify(args), signal: c.signal }); }
    catch { throw Object.assign(new Error('Pas de connexion. Nouvel essai dans un instant.'), { reseau: 1 }); } finally { clearTimeout(t); }
    let v = null; try { v = await r.json(); } catch {}
    if (!r.ok) throw Object.assign(new Error(ERREURS[v?.message] || 'Le serveur ne répond pas bien. Réessaie dans un instant.'), { code: v?.message, reseau: r.status >= 500 || r.status === 429 });
    return v;
  };
}

/* ---------- Match entre deux joueurs, en direct ---------- */
// Même rythme qu'un match contre l'ordinateur en temps forts, vitesse x1 : 0,22 s par minute de jeu, et le chrono s'arrête pendant chaque action.
// SCENE : l'arrêt pour un but ou une occasion. Il est fixe, pour que les deux appareils gardent la même heure. La mi-temps dure 20 s.
const MI = 9900, PAUSE = 20000, SCENE = { but: 9000, occasion: 8000 }, quand = k => k * MI / 45 + (k > 45 ? PAUSE : 0);
/* Les deux appareils font avancer la même table. log : actions datées par le serveur, dans l'ordre ; t : heure du match jusqu'où log est complet.
   La minute k se joue à heure(k) : quand(k) plus les actions déjà vues, après toutes les actions datées avant elle. Rien d'autre ne doit toucher au match.
   voir(quoi, cote, detail) prévient l'écran. */
function table(M, Ves, etat, m, voir = () => {}, rythme = 1) {
  const D = { t: -1e9, log: [], i: 0, adjoint: { dom: true, ext: true }, dit: {}, tension: racine.Tension.creer(M, etat, m) }, X = D.tension, cotes = ['dom', 'ext'], avant = []; let arrets = 0;
  const heure = k => (quand(k) + (avant[k] ?? arrets)) / rythme, finFace = () => (quand(m.minute) + arrets) / rythme + racine.Tension.FACE;
  const periode = () => m.minute <= 45 ? 'p1' : m.minute <= 90 ? 'p2' : 'p3', entier = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  const dernier = n => m.evenements.slice(n);
  function agir(a) {
    const cote = cotes.find(c => m[c].club === a.c), c = m[cote], n = m.evenements.length; if (!cote) return [];
    if (a.a === 'geste') { if (a.t < finFace() && X.geste(cote, a.k)) voir('geste', cote, a.k); return []; }
    if (m.fin) return []; if (a.a === 'mot') { const r = X.mot(cote, a.k); voir('mot', cote, r); return r?.effet ? [{ min: m.minute, type: 'texte', texte: r.effet }] : []; }
    let fait = false;
    if (a.a === 'adjoint') { D.adjoint[cote] = !!a.v; fait = true; }
    else if (a.a === 'cri' || a.a === 'mi') {
      const k = (a.a === 'mi' ? 'mi' : periode()) + cote; if (D.dit[k] || a.a === 'mi' && m.minute !== 45 || m.minute < 1) return [];
      const r = Ves.parler(etat, m, cote, a.a, String(a.ton || ''), !!a.par); if (!r) return []; D.dit[k] = 1; voir(a.a, cote, r); return [];
    } else {
      if (a.a === 'remplacer') fait = M.remplacer(etat, m, cote, a.sort, a.entre);
      else if (a.a === 'echanger') fait = M.echanger(etat, m, cote, a.x, a.y);
      else if (a.a === 'formation') fait = Object.hasOwn(racine.Moteur.FORMATIONS, a.f) && M.changerFormation(etat, m, cote, a.f);
      else if (a.a === 'tactique') { fait = Object.hasOwn(racine.Moteur.TACTIQUES, a.v) && c.tactique !== a.v; if (fait) M.changerTactique(etat, m, cote, a.v); }
      else if (a.a === 'consigne') { const q = Object.hasOwn(racine.Moteur.CONSIGNES, a.k) && racine.Moteur.CONSIGNES[a.k]; fait = !!q && entier(a.v, q.choix.length); if (fait) M.changerConsigne(etat, m, cote, a.k, a.v); }
      if (fait) D.adjoint[cote] = false; // il prend la main : son adjoint ne change plus rien
    }
    voir(a.a, cote, fait ? a : null); return dernier(n);
  }
  // L'adjoint fait entrer un joueur frais tant que l'entraîneur n'a rien changé lui-même.
  function adjoint(cote) {
    const c = m[cote], g = q => racine.Moteur.fixe(m.graine + cote + m.minute + q); if (!D.adjoint[cote] || g('oui') > .8) return;
    const ps = racine.Moteur.postes(c.formation), l = c.onze.map((id, i) => ({ id, i })).filter(x => x.i && x.id && !c.entres.includes(x.id) && (ps[x.i] !== 'D' || g('d' + x.i) > .6)).sort((a, b) => M.forme(etat, a.id) - M.forme(etat, b.id) || a.i - b.i)[0]; if (!l) return;
    const b = M.groupe(etat, c.club).filter(j => j.poste === ps[l.i] && !c.onze.includes(j.id) && !c.sortis.includes(j.id) && !c.exclus.includes(j.id) && !M.blesse(etat, j.id)).sort((a, z) => z.note - a.note || (a.id < z.id ? -1 : 1))[0];
    if (b) M.remplacer(etat, m, cote, l.id, b.id);
  }
  return Object.assign(D, {
    heure, finFace, pause: () => m.minute === 45 && !m.fin && !D.reprise,
    // Un pas : une action ou une minute. Rend les événements à montrer, ou rien s'il faut attendre.
    pas() {
      if (m.fin) { // le face-à-face : on attend les deux gestes, ou la fin du temps
        if (X.issue) return null; const g = D.log[D.i]; if (g) { D.i++; return agir(g); }
        if (X.gestes.dom && X.gestes.ext || D.t >= finFace()) { X.conclure(); voir('issue'); return []; } return null;
      }
      const k = m.minute + 1, T = heure(k), a = D.log[D.i];
      if (a && a.t < T) { D.i++; return agir(a); }
      if (D.t < T) return null;
      if (k === 46 && !D.reprise) { D.reprise = true; for (const c of cotes) if (!D.dit['mi' + c] && Ves.mode(etat, m[c].club) !== 'non') { D.dit['mi' + c] = 1; voir('mi', c, Ves.parler(etat, m, c, 'mi', '', true)); } voir('reprise'); }
      const n = m.evenements.length; avant[k] = arrets; M.minute(etat, m); for (const e of dernier(n)) arrets += SCENE[e.type] || 0;
      if (m.minute === 45) { Ves.mitemps(etat, m); voir('pause'); }
      if (!m.fin && [58, 67, 75, 82].includes(m.minute)) for (const c of cotes) adjoint(c);
      const l = dernier(n); return [...l, ...X.minute(l)];
    },
  });
}

/* ---------- Dans le jeu ---------- */
// E : ce que interface.js prête (voir la fin de ce fichier-là).
function brancher(E) {
  const C = racine.EN_LIGNE, { M, K, h, dire, icone, maillot } = E;
  if (!C?.url) return null;
  // Dans Claude, la page n'a pas le droit de joindre le serveur : on y montre seulement l'adresse du jeu en ligne.
  const ferme = !!racine.claude?.use, rpc = client(C);
  const version = document.querySelector('meta[name="version-jeu"]')?.content, sceau = version || 1; // la version du jeu sur cet appareil
  let ecran = null, S = null, attente = null, minuteur = null, occupe = false;
  // S : la partie ouverte. { code, jeton, n, v : version, u : rendez-vous, base : dernier état commun (texte), joueurs, lance }
  const lireParties = () => { try { return JSON.parse(E.lire('en-ligne')) || []; } catch { return []; } }, ranger = l => E.poser('en-ligne', JSON.stringify(l));
  const garder = p => ranger([{ ...lireParties().find(x => x.code === p.code), ...p }, ...lireParties().filter(x => x.code !== p.code)].slice(0, 40)), oublier = code => ranger(lireParties().filter(x => x.code !== code));
  // Cinq places en ligne. Une partie rangée garde sa clé sur l'appareil : elle n'est jamais effacée et peut revenir.
  const PLACES = 5, visibles = () => lireParties().filter(p => !p.range), rangees = () => lireParties().filter(p => p.range), complet = () => visibles().length >= PLACES, PLEIN = 'Tes 5 places en ligne sont prises. Range d’abord une partie.';
  // Le compte (compte.js) garde les parties solo et les places en ligne sur le serveur, pour changer d'appareil.
  const compte = ferme || !racine.Compte ? null : racine.Compte.creer({ rpc, lire: E.lire, poser: E.poser, serrer, ouvrir, lireParties, ranger, dire, solo: { ouverte: () => S ? null : E.emplacement(), occupe: () => E.occupe(), rouvrir: n => E.rouvrir(n) }, change: () => { if (S) return; if (ecran === 'accueil') accueil(); else if (!ecran) E.depart(); } });
  const pageCompte = compte && racine.Compte.ecran(compte, { h, icone, dire, titre: () => { ecran = null; E.accueil(); }, haut: (t, r) => haut(t, r), page: html => { E.fermer(); ecran = 'compte'; E.app.innerHTML = html; scrollTo(0, 0); E.caleFond(); } });
  if (compte) { // au départ, au retour sur la page, puis dès qu'une partie a changé
    let vu = 0; const voir = async force => { if (document.hidden || !compte.etat().moi || E.enMatch() || !force && Date.now() - vu < 120000 && !compte.sale()) return; vu = Date.now(); await compte.synchro(); pageCompte.suivi(); };
    setTimeout(() => voir(true), 300); setInterval(voir, 15000); document.addEventListener('visibilitychange', () => voir(true));
  }
  const actif = () => !!S?.lance && !!E.etat(), moiJ = () => S?.joueurs.find(j => j.n === S.n), chez = id => M.club(id)?.nom || '';
  const bloquants = () => S.joueurs.filter(j => j.requis && !j.pret), noms = l => l.length < 3 ? l.map(j => j.nom).join(' et ') : `${l[0].nom} et ${l.length - 1} autres`;
  const monMatch = () => { const e = E.etat(); return e && !e.termine && M.aJouer(e).find(x => x.ligne.includes(E.monClub())); };

  /* ----- Synchronisation ----- */
  let envoi = null, tempo = null;
  function sauver() { clearTimeout(tempo); tempo = setTimeout(() => envoyer().catch(() => {}), 700); }
  function envoyer(o = {}) { return envoi = (envoi || Promise.resolve()).catch(() => {}).then(() => deposer(o)); }
  const place = () => moiJ()?.place ?? -1;
  async function deposer({ urgent } = {}) {
    if (!actif() || E.enMatch() || S.fige) return;
    for (let essai = 0; essai < 6; essai++) {
      const texte = JSON.stringify(E.etat()); if (texte === S.base) return;
      const id = Math.random().toString(36).slice(2), s = S; let r;
      const args = { p_code: s.code, p_jeton: s.jeton, p_version: s.v, p_etat: await serrer(texte), p_id: id, p_urgent: !!urgent, p_clubs: E.etat().entraineurs.map(e => e.club) };
      try { r = await rpc('ecrire', args); } catch (e) { if (!e.reseau) throw e; try { await new Promise(f => setTimeout(f, 1200)); r = await rpc('ecrire', args); } catch (x) { liaison(false); tempo = setTimeout(() => envoyer({ urgent }).catch(() => {}), 5000); throw x; } }
      if (S !== s) return; liaison(true); s.joueurs = r.joueurs;
      if (r.ok || r.deja && r.v === s.v + 1) { s.base = texte; s.v = r.v; const autre = r.u - s.u - (urgent ? 1 : 0); if (!r.deja && autre <= 0) s.u = r.u; montrerEtat(); return; }
      if (r.deja) s.base = texte;
      if (!recevoir(await ouvrir(r.etat), r)) return; // une fenêtre est ouverte : on reprendra après
    }
  }
  // Prend la version du serveur, avec mes changements pas encore partis. Faux si ce n'est pas le moment.
  let retard = false;
  function recevoir(texte, r) {
    if (!actif() || S.fige) return false;
    const nouveau = r.u !== S.u, forcer = E.enMatch() && nouveau && avance(texte);
    if (E.occupe() && !forcer) { retard = true; return false; }
    retard = false; const eux = JSON.parse(texte), ici = JSON.stringify(E.etat()), heurts = []; let v = eux;
    const jourAvant = E.etat().jour, saisonAvant = E.etat().saison, bouge = eux.jour !== jourAvant || eux.saison !== saisonAvant;
    if (forcer) { E.quitterMatch(); dire('La journée s’est terminée sans toi : ton adjoint a dirigé le match.'); }
    else if (ici !== S.base) { const b = JSON.parse(S.base).entraineurs.length; v = eux.entraineurs.length > b && E.etat().entraineurs.length > b ? eux : fusion(JSON.parse(S.base), JSON.parse(ici), eux, heurts); if (heurts.length) { v = eux; dire('Un autre entraîneur a été plus rapide : ta dernière action est annulée.'); } }
    S.base = texte; S.v = r.v; S.u = r.u; if (r.joueurs) S.joueurs = r.joueurs;
    E.remplacer(M.charger(JSON.parse(JSON.stringify(v))).etat, place(), bouge); if (JSON.stringify(E.etat()) !== S.base) sauver();
    if (bouge) E.arriver(); return true;
  }
  const avance = t => { const e = JSON.parse(t), ici = E.etat(); return e.jour !== ici.jour || e.saison !== ici.saison; };
  let lie = true; function liaison(ok) { if (lie !== ok) { lie = ok; montrerEtat(); } }

  /* ----- Regarder où en sont les autres ----- */
  let vuLe = 0;
  async function suivre() {
    clearTimeout(minuteur); if (!S) return; const s = S;
    try {
      if (!document.hidden && !occupe) {
        // L'état complet n'est pris que s'il a changé : résultat d'un autre joueur, classement, transferts.
        const r = await rpc('suivre', { p_code: s.code, p_jeton: s.jeton, p_version: null }); if (S !== s) return; liaison(true); s.joueurs = r.joueurs; s.n = r.n;
        if (!s.lance) { if (r.lance) return entrer(); if (ecran === 'salon') dessinerSalon(); }
        else if ((r.u !== s.u || r.v !== s.v && Date.now() - vuLe > 3000 && !document.activeElement?.matches('input,select,textarea') || retard) && (!E.occupe() || r.u !== s.u && E.enMatch())) await prendre();
        else montrerEtat();
        if (S === s && s.lance) { lancer(); await essayerAvance(); }
      }
    } catch (e) { if (S !== s) return; if (e.code === 'inconnu') { oublier(s.code); sortir(); dire('Tu n’es plus dans cette partie.'); return accueil(); } liaison(false); }
    if (S === s) minuteur = setTimeout(suivre, s.lance && !moiJ()?.pret && !monCoup() ? 4000 : 2500);
  }
  async function prendre() {
    await envoi?.catch(() => {}); if (!S) return; const s = S, r = await rpc('suivre', { p_code: s.code, p_jeton: s.jeton, p_version: s.v }); if (S !== s) return; vuLe = Date.now(); s.joueurs = r.joueurs;
    if (r.etat) recevoir(await ouvrir(r.etat), r); else s.u = r.u;
    if (!E.occupe() && accueillir(M, K, E.etat(), s.joueurs)) { sauver(); E.dessiner(); dire('Un nouvel entraîneur arrive dans la partie.'); }
    lancer();
  }
  // Tout le monde est prêt : le premier appareil qui le voit calcule la suite, le serveur n'en garde qu'une.
  async function essayerAvance() {
    if (!actif() || occupe || !moiJ()?.pret || bloquants().length || E.occupe()) return;
    occupe = true; montrerEtat();
    try {
      await envoyer(); if (!S || retard) return; const s = S, e = M.charger(JSON.parse(JSON.stringify(E.etat()))).etat; if (JSON.stringify(E.etat()) !== s.base) return;
      avancer(M, K, e); const texte = JSON.stringify(e), id = Math.random().toString(36).slice(2);
      const r = await rpc('ecrire', { p_code: s.code, p_jeton: s.jeton, p_version: s.v, p_etat: await serrer(texte), p_id: id, p_avance: true, p_clubs: e.entraineurs.map(x => x.club) }); if (S !== s) return; s.joueurs = r.joueurs;
      if (r.ok) recevoir(texte, r); else if (r.etat) recevoir(await ouvrir(r.etat), r);
    } finally { if (E.etat() && !E.enMatch()) M.charger(E.etat()); occupe = false; if (S) montrerEtat(); }
  }
  async function pret(v) {
    if (occupe || !S) return; const e = E.etat();
    if (v && monMatch()) return E.aller('match'); if (v && e.entraineurs[place()]?.renvoi) return E.dessiner();
    if (v && e.termine) { const k = E.futur(); if (S.joueurs.some(j => j.place !== null && j.place !== place() && (e.futurs?.[j.place] || j.club) === k)) return dire('Ce club est pris par un autre joueur. Choisis-en un autre.'); choix(k); }
    try {
      await envoyer(); if (retard && !E.occupe()) { await prendre(); if (!S || E.etat().saison !== e.saison || E.etat().jour !== e.jour) return; } if (retard) return dire('Ferme la fenêtre ouverte, puis réessaie.');
      const jour = e.saison + ':' + e.jour; let r;
      for (let i = 0; i < 5; i++) { const u = S.u; r = await rpc('pret', { p_code: S.code, p_jeton: S.jeton, p_pret: v, p_urgent: u }); if (!S) return; S.joueurs = r.joueurs; if (!v || r.u === u) break; /* refusé : un rendez-vous ou un joueur nouveau entre-temps */ if (S.u !== r.u) await prendre(); if (!S || E.etat().saison + ':' + E.etat().jour !== jour) return; }
      montrerEtat();
      if (v && moiJ()?.pret && bloquants().length) dire('Tu es prêt. On attend ' + noms(bloquants()) + '.'); suivre();
    } catch (x) { dire(x.message); }
  }

  /* ----- Deux joueurs l'un contre l'autre ----- */
  const duelDe = x => { const j = x && x.ligne.slice(0, 2).map(k => S.joueurs.find(j => j.club === k)); return j && j[0] && j[1] && j.every(p => p.requis) ? j : null; };
  // Le coup d'envoi commun. avec : les autres joueurs qui ont encore un match à jouer ce jour-là. d : les clubs qui ont dit être prêts.
  const cleCoup = () => 'coup:' + E.etat().jour, avecMoi = () => S.joueurs.filter(j => j.n !== S.n && j.requis && M.matchsDuJour(E.etat()).some(y => y.ligne[2] === null && y.ligne.slice(0, 2).includes(j.club)));
  const monCoup = () => { const x = actif() && monMatch(); if (!x) return null; const avec = avecMoi(), d = E.etat().duels?.[cleCoup()] || {}; return { x, avec, d, manque: avec.filter(j => d[j.club] !== sceau), moi: E.monClub(), autre: duelDe(x)?.find(p => p.n !== S.n) }; };
  const monDuel = () => { const c = monCoup(); return c?.autre ? { ...c, cle: cleDuel(E.etat(), c.x) } : null; };
  let partant = false, lance = '';
  async function demanderCoup() { const D = monCoup(); if (!D) return; const e = E.etat(); ((e.duels ??= {})[cleCoup()] ??= {})[D.moi] = sceau; E.dessiner(); try { await envoyer({ urgent: true }); lancer(); suivre(); } catch (x) { dire(x.message); } }
  // Tout le monde est là : le match s'ouvre tout seul, en direct entre deux joueurs, comme d'habitude contre l'ordinateur.
  function lancer() {
    const D = monCoup(); if (!D || !D.d[D.moi]) return;
    // Les effectifs viennent des fichiers du jeu : le match ne part que si tous les appareils ont la même version.
    if (D.d[D.moi] !== sceau) { if (!E.occupe()) demanderCoup(); return; }
    if (D.manque.some(j => D.d[j.club])) aJour();
    if (D.manque.length || E.occupe() || S.fige) return; if (D.autre) return lancerDuel();
    const k = [S.code, E.etat().saison, E.etat().jour].join(':'); if (lance === k) return; lance = k; E.jouer();
  }
  async function lancerDuel() {
    const D = monDuel(); if (!D || partant || S.fige || E.occupe() || !D.d[D.moi] || D.manque.length) return;
    if (JSON.stringify(E.etat()) !== S.base) return void envoyer().then(lancerDuel, () => {});
    const s = S, base = s.base, cle = E.etat().saison + ':' + D.cle, demander = (depuis, action) => rpc('duel', { p_code: s.code, p_jeton: s.jeton, p_cle: cle, p_depuis: depuis, p_action: action || null });
    partant = true; let r; try { r = await demander(0); } catch { return; } finally { partant = false; }
    if (S !== s || s.fige || E.occupe() || s.base !== base || JSON.stringify(E.etat()) !== base || monDuel()?.cle !== D.cle) return;
    E.etat().graine = Math.floor(racine.Moteur.fixe(s.code + E.etat().saison + D.cle) * 2 ** 31);
    let T = null, recu = performance.now(), tic = null;
    const noter = r => { for (const a of r.log) if (a.i >= T.log.length) T.log.push(a); if (r.t > T.t) { T.t = r.t; recu = performance.now(); } };
    // L'écran du match appelle ces fonctions (voir interface.js).
    E.duel(D.x, {
      ouvrir(m, voir) {
        T = table(M, E.Ves, E.etat(), m, voir, C.rythme || 1); noter(r); let dernier = performance.now();
        const boucle = async () => { if (S !== s || E.duelEnCours() !== T || T.interview('dom') && T.interview('ext')) return; if (!document.hidden) try { noter(await demander(T.log.length)); dernier = performance.now(); } catch {} tic = setTimeout(boucle, 1100 / Math.min(3, C.rythme || 1)); };
        document.addEventListener('visibilitychange', () => { if (!document.hidden && E.duelEnCours() === T) { clearTimeout(tic); boucle(); } });
        tic = setTimeout(boucle, 600);
        T.maintenant = () => T.t + performance.now() - recu; T.coupe = () => performance.now() - dernier > 6000;
        T.agir = async a => { try { noter(await demander(T.log.length, a)); return true; } catch (e) { dire(e.reseau ? 'Pas de connexion : refais ton changement dans un instant.' : e.message); return false; } };
        // Un événement déjà loin derrière (page rouverte, veille) est écrit sans être rejoué.
        // Un but a droit à plus de retard, le temps de sa scène en 3D, sauf vers la fin : le face-à-face commence à la même heure pour les deux.
        T.vieux = (min, but) => T.t - T.heure(min) > (but === undefined ? 16000 : !but || min > m.limite - 6 ? 10000 : 24000) / (C.rythme || 1);
        // Ce que chaque entraîneur a dit au micro après le match.
        T.interview = c => { const a = T.log.find(a => a.a === 'interview' && a.c === m[c].club); return a ? String(a.texte ?? '').slice(0, 200) : ''; };
        T.montre = () => { const t = T.maintenant(), s = x => Math.max(0, Math.ceil(x / 1000)); return T.coupe() ? 'Connexion…' : m.fin ? `${s(T.finFace() - t)} s` : t < 0 ? `Début dans ${s(-t)} s` : T.pause() ? `Reprise dans ${s(T.heure(46) - t)} s` : 'Vitesse x1'; };
        return T;
      },
    });
  }
  /* La tension pendant le match, et le face-à-face à la fin */
  const TE = racine.Tension, enCours = () => E.direct?.()?.duel ? E.direct() : null, moiC = d => d.m.dom.club === E.monClub() ? 'dom' : 'ext', luiC = d => moiC(d) === 'dom' ? 'ext' : 'dom', sel = q => document.querySelector(q);
  const cit = t => '«\u00a0' + t.replace(/ (?=[!?:;])/g, '\u00a0') + '\u00a0»';
  const jauge = v => `<span class="el-jauge" role="meter" aria-label="Tension" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(v)}"><i style="width:${v}%"></i></span>`;
  const blocBanc = () => '<div id="el-banc"></div>';
  let ouvert = false, bulle = 0;
  function dessinerBanc() {
    const d = enCours(), z = sel('#el-banc'); if (!d || !z) return; const X = d.duel.tension, a = X.attente(moiC(d)), cle = [ouvert, Math.round(X.v), a, d.finVu, ouvert && X.choix(moiC(d)).map(x => x.k)].join(); if (z.dataset.e === cle) return; z.dataset.e = cle; z.hidden = !!d.finVu; z.className = 'el-t' + (X.v < 30 ? 0 : X.v < 50 ? 1 : X.v < 72 ? 2 : 3);
    const f = z.contains(document.activeElement) ? document.activeElement.dataset.k || document.activeElement.dataset.el : '';
    z.innerHTML = `<button data-el="banc" aria-expanded="${ouvert}"><b>${TE.niveau(X.v)}</b>${jauge(X.v)}<span>${ouvert ? 'Fermer' : 'Parler à ' + h(X.coach(luiC(d)))}</span></button>${ouvert ? `<div class="el-mots">${X.choix(moiC(d)).map(({ k, t, v }) => `<button data-el="mot" data-k="${k}" class="${v > 0 ? 'ton-non' : 'ton-oui'}" ${a ? 'disabled' : ''}>${cit(t)}</button>`).join('')}${a ? `<p class="petit doux">Tu pourras reparler dans ${a} minute${a > 1 ? 's' : ''} de jeu.</p>` : ''}</div>` : ''}`;
    if (f) (z.querySelector(`[data-k="${f}"]:not([disabled])`) || z.querySelector('[data-el=banc]'))?.focus({ preventScroll: true });
  }
  function voirTension(quoi, cote, r) {
    const d = enCours(); if (!d) return; let z = sel('#el-bulle'); if (!z && sel('.jour')) { z = document.createElement('div'); z.id = 'el-bulle'; z.setAttribute('role', 'status'); sel('.jour').append(z); void z.offsetWidth; }
    if (quoi === 'mot') { if (!r) return; if (z && !d.duel.vieux(d.m.minute)) { clearTimeout(bulle); z.className = 'vu ' + (cote === moiC(d) ? 'moi' : 'lui') + (TE.MOTS[r.k][1] > 0 ? ' dur' : ''); z.innerHTML = `<small>${h(r.de)}</small><b>${cit(r.t)}</b>`; bulle = setTimeout(() => { z.className = ''; }, 4500); } dessinerBanc(); return; }
    if (quoi === 'geste' || quoi === 'issue') dessinerFace();
  }
  function ouvrirFace() { ouvert = false; dessinerBanc(); if (sel('#el-face')) return; const n = document.createElement('div'); n.id = 'el-face'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-labelledby', 'el-face-t'); sel('.jour')?.append(n); dessinerFace(); }
  function dessinerFace() {
    const d = enCours(), z = sel('#el-face'); if (!d || !z) return; const X = d.duel.tension, moi = moiC(d), lui = luiC(d), I = X.issue, dure = I && ['bousculade', 'bagarre'].includes(I.n), camp = c => `<div class="el-coach">${maillot(M.club(d.m[c].club), 64)}<b>${h(X.coach(c))}</b>${I && TE.GESTES[I.gestes[c]][1] ? `<q>${TE.GESTES[I.gestes[c]][1]}</q>` : ''}</div>`;
    z.className = I ? 'issue ' + I.n : ''; const tete = `<div class="el-scene">${camp('dom')}<div class="el-choc" aria-hidden="true">${dure || I?.n === 'mots' ? '!!!' : I?.n === 'accolade' ? icone('coeur') : ''}</div>${camp('ext')}</div>`;
    z.innerHTML = `<section>${I ? `<h2 id="el-face-t">${I.titre}</h2>${tete}<p>${h(I.texte)}</p><ul class="el-effets">${X.effets(moi).map(([s, t]) => `<li class="${s > 0 ? 'bien' : s < 0 ? 'mal' : 'doux'}">${h(t)}</li>`).join('')}</ul><button class="fort" data-el="facefin">Aller à l’interview</button>`
      : `<header><h2 id="el-face-t">Face à ${h(X.coach(lui))}</h2><b id="el-face-h"></b></header>${tete}<div class="el-tens"><span>${TE.niveau(X.v)}</span>${jauge(X.v)}</div>${X.gestes[moi] || d.gesteEnvoye ? `<p>Tu as choisi : <b>${TE.GESTES[X.gestes[moi] || d.gesteEnvoye][0]}</b>. On attend ${h(X.coach(lui))}.</p>` : `<p>Le match est fini. Que fais-tu ?</p><div class="el-gestes">${Object.entries(TE.GESTES).map(([k, [n, t, v]]) => `<button data-el="geste" data-k="${k}" class="${v > 0 ? 'ton-non' : v < 0 ? 'ton-oui' : ''}"><b>${n}</b>${t ? `<small>${cit(t)}</small>` : ''}</button>`).join('')}</div>`}`}</section>`;
    z.querySelector('button')?.focus({ preventScroll: true }); 
  }
  /* L'interview : chacun écrit et dit la sienne, puis voit et entend celle de l'autre. */
  function interviews() {
    const d = enCours(), I = racine.Interview; if (!d || d.micro) return; d.micro = true; const T = d.duel, moi = moiC(d), lui = luiC(d), ici = () => enCours() === d, debut = performance.now();
    const infos = c => ({ ...E.infosMatch(d.m, c), nom: T.tension.coach(c) }), dire2 = (c, texte, suite) => I.jouer({ ...infos(c), texte, autre: c === moi ? 0 : 1 }, () => { if (ici()) suite(); });
    const fin = () => { sel('#el-micro')?.remove(); d.interviews = true; E.rafraichir(); };
    const attendre = () => {
      if (!ici()) return; const t = T.interview(lui); if (t && !d.seul) { sel('#el-micro')?.remove(); return dire2(lui, t, fin); } if (d.seul) return fin();
      if (!sel('#el-micro')) { const n = document.createElement('div'); n.id = 'el-micro'; n.className = 'el-voile'; n.setAttribute('role', 'status'); n.innerHTML = `<section><h2>Interview de ${h(T.tension.coach(lui))}</h2><p>${h(T.tension.coach(lui))} prépare sa réponse. Tu vas la voir et l’entendre ici.</p><button data-el="sansattendre" hidden>Continuer sans attendre</button></section>`; sel('.jour')?.append(n); }
      const b = sel('#el-micro button'); if (b?.hidden && performance.now() - debut > 60000 / (C.rythme || 1)) b.hidden = false; setTimeout(attendre, 400);
    };
    const envoyerTexte = async texte => { for (let i = 0; i < 20 && ici() && !T.interview(moi); i++) if (!await T.agir({ a: 'interview', texte })) await new Promise(f => setTimeout(f, 2500)); };
    if (T.interview(moi)) return attendre(); // page rouverte : la réponse est déjà partie
    I.ecrire(infos(moi), t => { if (!ici()) return; envoyerTexte(t.replace(/"/g, '”').replace(/\\/g, '/')); dire2(moi, t, attendre); });
  }
  // Les réponses connues entrent dans les Médias de la partie.
  function noterInterviews() { const d = enCours(); if (d) for (const c of ['dom', 'ext']) { const t = d.duel.interview(c); if (t) E.media(d.m[c].club, t, E.infosMatch(d.m, c).resultat); } }
  // Appelé à chaque image du match
  function battre() { const d = enCours(); if (!d) return; dessinerBanc(); const t = sel('#el-face-h'); if (t) { const v = d.duel.montre(); if (t.textContent !== v) t.textContent = v; } }

  // Fin d'un duel : les deux appareils ont le même résultat. Le premier arrivé compte, l'autre le reprend tel quel.
  async function finDuel() {
    const s = S, moi = JSON.stringify(E.etat()); s.fige = 1; clearTimeout(minuteur);
    try { await envoi?.catch(() => {}); for (let i = 0; i < 20 && S === s; i++) try {
      const r = await rpc('suivre', { p_code: s.code, p_jeton: s.jeton, p_version: s.v }); if (S !== s) return;
      if (r.etat) { const eux = JSON.parse(await ouvrir(r.etat)), base = JSON.parse(s.base), x = l => M.aJouer(l).some(y => y.ligne.includes(E.monClub())); const joue = eux.jour !== base.jour || !x(eux); s.v = r.v; s.u = r.u; s.joueurs = r.joueurs; s.base = JSON.stringify(eux); E.remplacer(M.charger(joue ? JSON.parse(s.base) : fusion(base, JSON.parse(moi), JSON.parse(s.base))).etat, place(), false); if (joue) { s.fige = 0; return E.arriver(); } }
      s.fige = 0; await envoyer(); return E.arriver();
    } catch { s.fige = 1; await new Promise(f => setTimeout(f, 2500)); } } finally { s.fige = 0; if (S === s) suivre(); }
  }

  /* ----- Ouvrir, quitter ----- */
  async function reprendre(p) {
    quitter(); clearTimeout(veille); if (lireParties().find(x => x.code === p.code)?.range) { if (complet()) return accueil(PLEIN); garder({ code: p.code, range: false }); } E.poser('en-ligne-active', p.code); S = { code: p.code, jeton: p.jeton, n: p.n, joueurs: [], v: 0, u: 0, base: '', lance: false }; E.fermer(); ecran = 'salon'; E.app.innerHTML = cadre('Partie en ligne', '<p>Connexion…</p>');
    try { const r = await rpc('suivre', { p_code: p.code, p_jeton: p.jeton, p_version: null }); Object.assign(S, { joueurs: r.joueurs, n: r.n }); garder({ code: p.code, jeton: p.jeton, nom: moiJ().nom, club: moiJ().club, avec: autres(r.joueurs) }); if (r.lance) return entrer(); dessinerSalon(); suivre(); }
    catch (e) { quitter(); if (e.code === 'inconnu') { oublier(p.code); E.poser('en-ligne-active', null); } accueil(e.message); }
  }
  async function entrer() {
    const s = S; try {
      const r = await rpc('suivre', { p_code: s.code, p_jeton: s.jeton, p_version: 0 }); if (S !== s) return; const texte = await ouvrir(r.etat);
      Object.assign(s, { lance: true, v: r.v, u: r.u, joueurs: r.joueurs, n: r.n, base: texte }); ecran = null; vuLe = Date.now();
      const e = M.charger(JSON.parse(texte)).etat, neuf = accueillir(M, K, e, s.joueurs);
      if (!e.entraineurs[place()]) { S = null; dire('Un autre entraîneur a pris ce club. Rejoins la partie avec un autre club.'); oublier(s.code); return accueil(); }
      E.poser('active', null); aider(true); E.remplacer(e, place(), true); garder({ code: s.code, jeton: s.jeton, nom: moiJ().nom, club: E.monClub(), avec: autres(s.joueurs), saison: e.saison }); E.arriver(); dire('Tu es dans la partie en ligne' + (autres(s.joueurs).length ? ' avec ' + ensemble(autres(s.joueurs)) : '') + '.'); if (neuf || JSON.stringify(e) !== texte) sauver(); minuteur = setTimeout(suivre, 1500);
    } catch (e) { quitter(); accueil(e.message); }
  }
  // L'aide pas à pas (guides.js) parle de « Continuer » ; en ligne, ce bouton s'appelle « Je suis prêt ».
  const pas = racine.Guides?.GUIDES.accueil?.[1], seul = pas?.[0];
  function aider(v) { if (seul) pas[0] = v ? [seul[0], 'Dis que tu es prêt', 'Règle ton équipe, puis touche ce bouton. Les jours passent jusqu’au prochain match quand vous êtes tous prêts.'] : seul; }
  const AIDE = '<h3>Jouer en ligne</h3><ol class="etapes"><li><b>Appuie sur Je suis prêt.</b> Le temps avance seulement quand vous êtes tous prêts.</li><li><b>Les jours de match,</b> touche Prêt pour le coup d’envoi. Vos matchs commencent ensemble quand tout le monde l’a fait.</li><li><b>Contre un ami,</b> le match se joue en temps forts à la vitesse x1, en direct pour vous deux.</li><li><b>Le bouton des joueurs,</b> en haut, montre qui est prêt et qui on attend.</li></ol>';
  /* ----- Ne pas perdre la partie : au départ du jeu et dans une carrière solo, on la rappelle ----- */
  const autres = l => l.filter(j => j.n !== S.n).map(j => j.nom), ensemble = l => l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1];
  let veille = 0, nouvelle = null; // nouvelle : { code, joueurs, lance }, ce que le serveur dit de ma dernière partie quand je n'y suis pas
  async function veiller() {
    clearTimeout(veille); if (S || ferme) return; const p = visibles()[0]; if (!p) return;
    if (!document.hidden) try { const r = await rpc('voir', { p_code: p.code }); if (S) return; nouvelle = { code: p.code, ...r }; montrerRappel(); } catch (e) { if (e.code === 'absente') { oublier(p.code); nouvelle = null; montrerRappel(); return; } }
    veille = setTimeout(veiller, 20000);
  }
  function rappel() {
    if (ferme || S) return ''; const p = visibles()[0]; if (!p) return '<div id="el-rappel" hidden></div>'; if (nouvelle?.code !== p.code) { clearTimeout(veille); veille = setTimeout(veiller, 50); }
    const l = nouvelle?.code === p.code ? nouvelle.joueurs.filter(j => j.nom !== p.nom) : [], la = l.filter(j => j.ici), solo = !!E.etat(); if (solo && !l.some(j => j.vu < 86400)) return '<div id="el-rappel" hidden></div>';
    const qui = la.length ? `<b>${h(ensemble(la.map(j => j.nom)))}</b> ${la.length > 1 ? 'sont' : 'est'} dans votre partie en ligne${nouvelle.lance ? ' et t’attend' + (la.length > 1 ? 'ent' : '') : ''}.` : `Ta partie en ligne${p.avec?.length ? ` avec <b>${h(ensemble(p.avec))}</b>` : ''} est enregistrée.`;
    return `<section id="el-rappel" class="el-rappel"><p>${solo ? 'Ici, tu joues ta carrière en solo. ' : ''}${qui}</p><button class="fort" data-el="reprendre" data-code="${h(p.code)}">Entrer dans la partie en ligne${p.club ? `, ${h(chez(p.club))}` : ''}</button></section>`;
  }
  function montrerRappel() { const z = document.querySelector('#el-rappel'), t = z && rappel(); if (t && z.outerHTML !== t) z.outerHTML = t; }
  // En haut de l'accueil, pendant la partie : qui est là, qui est prêt.
  function etatJoueurs() {
    if (!actif()) return ''; const l = bloquants().filter(j => !j.ici && j.n !== S.n);
    return `<section id="el-etat" class="el-etat"><button data-el="joueurs"><b>Partie en ligne</b> ${h(S.code.slice(0, 3))} ${h(S.code.slice(3))}</button><ul>${S.joueurs.map(j => { const [c, t] = j.n === S.n ? j.pret ? ['ok', 'prêt'] : ['la', 'pas encore prêt'] : j.pret ? ['ok', j.ici ? 'prêt' : 'prêt, jeu fermé'] : j.ici ? ['la', 'en ligne, pas encore prêt'] : ['non', 'pas dans la partie']; return `<li class="${c}">${maillot(M.club(j.club), 22)}<span><b>${j.n === S.n ? 'Toi' : h(j.nom)}</b> ${t}</span></li>`; }).join('')}</ul>${l.length ? `<p>${h(noms(l))} doit ouvrir le jeu et toucher « Entrer dans la partie en ligne ».</p>` : ''}</section>`;
  }
  function sortir() { E.poser('en-ligne-active', null); quitter(); }
  function quitter() { aider(false); clearTimeout(minuteur); clearTimeout(tempo); if (actif() && !E.enMatch()) envoyer().catch(() => {}); S = null; ecran = null; retard = false; }

  /* ----- Écrans ----- */
  const cadre = (titre, corps) => `<header class="bande vert"><div class="pile"><h1>${titre}</h1></div></header><main class="bande"><div class="pile el-page">${corps}</div></main>`;
  const code = c => `<b class="el-code">${h(c.slice(0, 3))} ${h(c.slice(3))}</b>`, lien = c => location.href.split('#')[0] + '#partie-' + c;
  const propre = t => (t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  let form = { nom: '', code: '', club: null, champ: null, vus: null };
  function accueil(msg = '') {
    E.fermer(); ecran = 'accueil'; const l = visibles(), R = rangees(), plein = complet();
    if (ferme) { E.app.innerHTML = cadre('Jouer en ligne', `<p>Pour jouer à plusieurs, ouvre le jeu sur son site. Tes amis utilisent le même lien, sans créer de compte.</p>${C.site ? `<p><a href="${h(C.site)}" target="_blank" rel="noopener">${h(C.site)}</a></p>` : ''}<div class="rang"><button data-el="fermer">Retour</button></div>`); return; }
    if (!msg && !l.length && !R.length) return formulaire();
    E.app.innerHTML = `<main class="ecran-t el-liste-t">${haut('Jeu en ligne', 'fermer', `<b>${l.length} sur ${PLACES}</b>`)}${msg ? `<p class="alerte" role="alert">${h(msg)}</p>` : ''}
      <div class="sauvs">${l.map(carte).join('')}${Array.from({ length: Math.max(0, PLACES - l.length) }, (_, i) => `<div class="sauv vide"><button data-el="nouvelle"><i aria-hidden="true">+</i><b>Créer ou rejoindre</b><small>Place ${l.length + i + 1}</small></button></div>`).join('')}</div>
      ${plein ? '<p class="doux">Tes 5 places sont prises. Pour une nouvelle partie, range d’abord une des tiennes. Tu pourras la reprendre plus tard.</p>' : ''}
      ${R.length ? `<details class="t-fiche el-rangees"><summary>Parties rangées (${R.length})</summary><ul class="el-liste">${R.map(p => `<li>${p.club ? maillot(M.club(p.club), 30) : '<i class="el-vide"></i>'}<span><b>${h(p.club ? chez(p.club) : 'En préparation')}</b><small>Code ${h(p.code)}${p.avec?.length ? ', avec ' + h(ensemble(p.avec)) : ''}</small></span><button data-el="ressortir" data-code="${h(p.code)}" ${plein ? 'disabled' : ''}>Remettre</button></li>`).join('')}</ul></details>` : ''}</main>`; scrollTo(0, 0); E.caleFond(); surveiller();
  }
  const haut = (titre, retour, droite = '') => `<header class="t-haut"><button data-el="${retour}" aria-label="Retour">${icone('retour')}</button><h1>${titre}</h1>${droite}</header>`;
  // Créer une partie, en rejoindre une, ou retrouver sa place.
  function formulaire() {
    if (complet()) return accueil(PLEIN); const l = lireParties(); E.fermer(); ecran = 'formulaire';
    E.app.innerHTML = `<main class="ecran-t">${haut('Nouvelle partie en ligne', l.length ? 'ouvrir' : 'fermer')}<p>Chacun dirige son club, sur son appareil. Le temps avance quand tout le monde est prêt.</p>
      <label class="el-nom">Ton prénom<input id="el-nom" maxlength="24" autocomplete="nickname" value="${h(form.nom || l[0]?.nom || '')}"></label>
      <div class="el-deux"><section class="t-fiche"><h2>Créer une partie</h2><p>Tu reçois un code à donner à tes amis.</p><button class="fort" data-el="creer">Créer</button></section>
      <section class="t-fiche"><h2>Rejoindre une partie</h2><label>Code de la partie<input id="el-code" maxlength="8" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${h(form.code)}"></label><button class="fort" data-el="voir">Rejoindre</button></section></div>
      <details class="t-fiche"><summary>Reprendre ma place depuis un autre appareil</summary><p>Il faut le code de la partie et ta clé personnelle. Elle est affichée dans la fenêtre des joueurs, sur ton premier appareil.</p><div class="rang bas"><label>Code<input id="el-code2" maxlength="8" autocomplete="off"></label><label>Clé personnelle<input id="el-cle" maxlength="16" autocomplete="off"></label><button data-el="retrouver">Reprendre</button></div></details></main>`; scrollTo(0, 0); E.caleFond();
  }
  // Une partie de la liste : mon club, les autres joueurs, et ce que le serveur en dit.
  const carte = p => { const k = p.club && M.club(p.club); return `<div class="sauv"${k ? ` style="--c1:${h(k.couleurs[0])};--c2:${h(k.couleurs[1])}"` : ''}><button data-el="reprendre" data-code="${h(p.code)}"><span class="sauv-m">${k ? maillot(k, 56) : '<i class="el-vide"></i>'}</span><b>${h(k ? k.nom : 'En préparation')}</b><small data-elsuivi="${h(p.code)}">${suivi(p)}</small><small>${h([p.saison && 'Saison ' + p.saison, 'code ' + p.code].filter(Boolean).join(', '))}</small><span class="sauv-go">Jouer</span></button><button class="sauv-x" data-el="mettrecote" data-code="${h(p.code)}">Ranger</button></div>`; };
  const etats = {}; let garde = 0;
  function suivi(p) {
    const e = etats[p.code]; if (!e) return p.avec?.length ? `Avec ${h(ensemble(p.avec))}` : ''; if (e.absente) return 'Cette partie n’existe plus sur le serveur.';
    const l = e.joueurs.filter(j => j.nom !== p.nom); if (!l.length) return 'Seul pour le moment'; return l.map(j => `<span class="el-la ${j.ici ? 'oui' : ''}">${h(j.nom)}${j.club ? ` (${h(chez(j.club))})` : ''}, ${j.ici ? 'dans la partie' : 'absent'}</span>`).join(' ');
  }
  async function surveiller() {
    clearTimeout(garde); if (ecran !== 'accueil' || S || ferme) return;
    if (!document.hidden) await Promise.all(visibles().map(async p => { try { etats[p.code] = await rpc('voir', { p_code: p.code }); } catch (e) { if (e.code === 'absente') etats[p.code] = { absente: 1 }; } const z = document.querySelector(`[data-elsuivi="${p.code}"]`); if (z && ecran === 'accueil') z.innerHTML = suivi(p); }));
    clearTimeout(garde); if (ecran === 'accueil' && !S) garde = setTimeout(surveiller, 15000);
  }
  function grilleClubs(pris, choisi, action) {
    const L = E.LIGUES, c = L.find(x => x.id === form.champ) || L[0];
    return `<label>Championnat<select id="el-champ">${L.map(x => `<option value="${h(x.id)}" ${x === c ? 'selected' : ''}>${h(x.nom)} (${h(x.pays)})</option>`).join('')}</select></label><div class="clubs">${c.clubs.map(k => `<button data-el="${action}" data-k="${h(k.id)}" aria-pressed="${choisi === k.id}" ${pris.includes(k.id) ? 'disabled' : ''}>${maillot(k, 52)}<span>${h(k.nom)}</span></button>`).join('')}</div>`;
  }
  // Partie déjà commencée : on choisit son club avant d'entrer.
  function choisirClub() { ecran = 'club'; E.app.innerHTML = cadre('Choisis ton club', `<p>La partie a déjà commencé avec ${h(form.vus.map(j => `${j.nom} (${chez(j.club)})`).join(', '))}. Prends un club libre.</p>${grilleClubs(form.vus.map(j => j.club), null, 'prendre')}<div class="rang"><button data-el="accueil">Retour</button></div>`); E.caleFond(); }
  let dernierSalon = '';
  function dessinerSalon() {
    const moi = moiJ(); if (!moi) return; ecran = 'salon'; const manque = S.joueurs.filter(j => !j.club), loin = S.joueurs.filter(j => j.n !== S.n && !j.ici), grille = grilleClubs(S.joueurs.filter(j => j.n !== S.n).map(j => j.club), moi.club, 'club'), t = cadre('Avant de commencer', `<div class="el-invite"><div><span>Code de la partie</span>${code(S.code)}</div><button data-el="copier">Copier le lien d’invitation</button></div>
      <h2>${S.joueurs.length} joueur${S.joueurs.length > 1 ? 's' : ''}</h2><ul class="el-liste">${S.joueurs.map(j => `<li>${j.club ? maillot(M.club(j.club), 30) : '<i class="el-vide"></i>'}<span><b>${h(j.nom)}${j.n === S.n ? ' (toi)' : ''}</b><small>${j.club ? h(chez(j.club)) : 'Choisit son club'}${j.hote ? ', créateur' : ''}${j.n !== S.n && !j.ici ? ', jeu fermé' : ''}</small></span>${moi.hote && j.n !== S.n ? `<button data-el="retirer" data-n="${j.n}">Retirer</button>` : ''}</li>`).join('')}</ul>
      ${moi.hote ? `<button class="fort" data-el="lancer" ${manque.length || occupe ? 'disabled' : ''}>${occupe ? 'Préparation…' : 'Commencer la partie'}</button><p class="petit doux">${manque.length ? 'On attend le club de ' + h(noms(manque)) + '.' : S.joueurs.length < 2 ? 'Tu peux commencer seul : tes amis pourront arriver plus tard avec le code.' : loin.length ? `${h(noms(loin))} n’a plus le jeu ouvert. Attends son retour pour commencer ensemble.` : 'Tout le monde a son club et le jeu ouvert.'}</p>` : `<p class="${moi.club ? 'el-attends' : ''}">${moi.club ? `<b>Ton club est choisi. Reste sur cette page.</b> La partie s’ouvrira toute seule quand ${h(S.joueurs.find(j => j.hote).nom)} la lancera.` : 'Choisis ton club ci-dessous.'}</p>`}
      ${moi.club ? `<details id="el-changer"><summary>Changer de club</summary>${grille}</details>` : `<h2>Ton club</h2>${grille}`}<div class="rang"><button data-el="partirsalon">${moi.hote ? 'Supprimer la partie' : 'Quitter la partie'}</button></div>`);
    if (t === dernierSalon && document.querySelector('.el-liste')) return; if (document.activeElement?.id === 'el-champ') return; const y = scrollY, a = document.activeElement?.dataset?.k, plie = document.querySelector('#el-changer')?.open; dernierSalon = t; E.app.innerHTML = t; if (plie) document.querySelector('#el-changer')?.setAttribute('open', ''); scrollTo(0, y); E.caleFond(); if (a) document.querySelector(`[data-k="${a}"]`)?.focus({ preventScroll: true });
  }
  // Fenêtre des joueurs, pendant la partie.
  const dit = j => j.pret ? '<b class="bien">Prêt</b>' : !j.requis ? '<span class="doux">Remplacé par son adjoint</span>' : `<b class="${j.ici ? 'moy' : 'mal'}">${j.ici ? 'Pas encore prêt' : 'Pas dans la partie'}</b>`, depuis = j => j.ici ? 'dans la partie en ce moment' : j.vu < 3600 ? `jeu fermé ou autre carrière, vu il y a ${Math.max(1, Math.round(j.vu / 60))} min` : j.vu < 86400 ? `vu il y a ${Math.round(j.vu / 3600)} h` : `vu il y a ${Math.round(j.vu / 86400)} j`;
  const lignes = () => { const moi = moiJ(), hote = S.joueurs.find(j => j.hote), droit = moi.hote || hote.vu > 259200; return S.joueurs.map(j => `<li>${maillot(M.club(j.club), 30)}<span><b>${h(j.nom)}${j.n === S.n ? ' (toi)' : ''}</b><small>${h(chez(j.club))}, ${depuis(j)}</small></span>${dit(j)}${droit && j.n !== S.n && j.vu > 259200 ? `<label class="case"><input type="checkbox" data-elrequis="${j.n}" ${j.requis ? 'checked' : ''}><span>L’attendre</span></label>` : ''}</li>`).join(''); };
  function fenetre() {
    const moi = moiJ();
    E.montrer(`<div class="el-f"><h2>Les joueurs inscrits</h2><ul class="el-liste" id="el-lignes">${lignes()}</ul><p class="petit doux">Le temps n’avance que quand tout le monde est prêt. Si quelqu’un ne vient plus pendant trois jours, son adjoint peut le remplacer jusqu’à son retour.</p>
      <div class="el-invite"><div><span>Code de la partie</span>${code(S.code)}</div><button data-el="copier">Copier le lien d’invitation</button></div><p class="petit">Ta clé personnelle, pour reprendre ta place sur un autre appareil : <b>${h(S.jeton)}</b>. Garde-la pour toi.</p></div>`);
  }
  const texteBouton = () => {
    const l = bloquants(); if (!lie) return ['Hors connexion', 'Nouvel essai…']; if (occupe) return ['Ça avance…', 'Les jours passent'];
    if (moiJ()?.pret) return ['Prêt', l.length ? 'On attend ' + noms(l) : 'On y va']; if (monMatch()) return ['Mon match en ligne', 'Jour de match'];
    const a = l.filter(j => j.n !== S.n); if (E.etat().termine) return ['Je suis prêt', 'Saison suivante']; return ['Je suis prêt', a.length ? `${S.joueurs.filter(j => j.requis && j.pret).length} sur ${S.joueurs.filter(j => j.requis).length} prêts` : l.length ? 'On n’attend que toi' : ''];
  };
  // Le bouton de l'en-tête, à la place de « Continuer ».
  function bouton() { const [a, b] = texteBouton(), p = moiJ()?.pret; return `<button class="bouton-rond el-joueurs" data-el="joueurs" aria-label="Les joueurs de la partie">${icone('groupe')}<i>${S.joueurs.length}</i></button><button class="fort continuer ${p ? 'el-pret' : ''}" data-el="pret" aria-pressed="${!!p}"><b>${h(a)}</b><span>${h(b)}</span></button>`; }
  function montrerEtat() { if (!actif()) return; const e = document.querySelector('#el-etat'), et = e && etatJoueurs(); if (e && e.outerHTML !== et && !e.contains(document.activeElement)) e.outerHTML = et; const b = document.querySelector('button.continuer[data-el="pret"]'); if (b) { const [x, y] = texteBouton(); b.children[0].textContent = x; b.children[1].textContent = y; b.setAttribute('aria-pressed', !!moiJ()?.pret); b.classList.toggle('el-pret', !!moiJ()?.pret); } const l = document.querySelector('#el-lignes'); if (l && !l.contains(document.activeElement)) l.innerHTML = lignes(); const d = document.querySelector('#el-duel'); if (d) d.outerHTML = blocDuel(); }
  function blocDuel() {
    const D = monCoup(); if (!D || !D.avec.length) return ''; const pret = D.d[D.moi], n = noms(D.manque), la = D.avec.filter(j => D.d[j.club] === sceau);
    return `<div id="el-duel" class="el-duel"><p>${D.autre ? `Tu joues contre <b>${h(D.autre.nom)}</b>.` : `<b>${h(ensemble(D.avec.map(j => j.nom)))}</b> ${D.avec.length > 1 ? 'jouent' : 'joue'} aussi aujourd’hui.`} ${D.manque.length ? pret ? `On attend <b>${h(n)}</b>. ${D.autre ? 'Le match partira' : 'Vos matchs partiront'} tout seul${D.autre ? '' : 's'}.` : la.length ? `${h(ensemble(la.map(j => j.nom)))} ${la.length > 1 ? 'sont prêts' : 'est prêt'}.` : '' : pret ? 'C’est parti.' : 'Il ne manque que toi.'}</p>${pret ? D.manque.length || D.autre ? '' : '<button class="fort" data-jouer>Reprendre le match</button>' : `<button class="fort" data-el="${D.autre ? 'duel' : 'coup'}">Prêt pour le coup d’envoi</button>`}<p class="petit doux">${D.autre ? 'Le match se joue en temps forts à la vitesse x1, en direct pour vous deux. Pendant le jeu, tu fais tes changements et ta tactique, et tu parles à tes joueurs.' : 'Vos matchs commencent en même temps. La journée se termine quand tout le monde a fini.'}</p></div>`;
  }
  const pageLigne = () => `<h2>Partie en ligne</h2><p>Enregistrée sur le serveur, code ${h(S.code)}. Tu peux fermer la page et revenir quand tu veux.</p><div class="rang"><button class="fort" data-el="joueurs">Voir les joueurs</button><button data-exporter>Exporter une copie</button><button data-accueil>Quitter vers l’accueil</button></div>`;

  /* ----- Boutons ----- */
  async function faire(f) { if (occupe) return; occupe = true; try { await f(); } catch (e) { dire(e.message); } finally { occupe = false; montrerEtat(); if (ecran === 'salon' && S && !S.lance) dessinerSalon(); } }
  function clic(t) {
    const a = t.dataset.el; if (!a) return false; if (a.startsWith('co-')) { pageCompte?.clic(a.slice(3)); return true; } const v = id => document.getElementById(id)?.value || '';
    if (ecran === 'formulaire') { form.nom = v('el-nom').trim(); form.code = propre(v('el-code')); }
    const rejoindre = async club => { const r = await rpc('rejoindre', { p_code: form.code, p_nom: form.nom, p_club: club }); garder({ code: r.code, jeton: r.jeton, nom: form.nom, club }); await reprendre({ code: r.code, jeton: r.jeton, n: r.n }); };
    const A = {
      ouvrir: () => accueil(), nouvelle: () => formulaire(), accueil: () => { sortir(); accueil(); }, fermer: () => { sortir(); E.accueil(); },
      creer: () => faire(async () => { if (complet()) throw new Error(PLEIN); if (!form.nom) throw new Error(ERREURS.nom); const r = await rpc('creer', { p_nom: form.nom }); garder({ code: r.code, jeton: r.jeton, nom: form.nom, club: null }); await reprendre(r); }),
      voir: () => faire(async () => { if (!form.nom) throw new Error(ERREURS.nom); if (form.code.length !== 6) throw new Error(ERREURS.absente); const p = lireParties().find(p => p.code === form.code); if (p) return reprendre(p); if (complet()) throw new Error(PLEIN); const r = await rpc('voir', { p_code: form.code }); if (!r.lance) return rejoindre(null); form.vus = r.joueurs; choisirClub(); }),
      prendre: () => faire(() => rejoindre(t.dataset.k)),
      reprendre: () => reprendre(lireParties().find(p => p.code === t.dataset.code)),
      mettrecote: () => { garder({ code: t.dataset.code, range: true }); accueil(); dire('Partie rangée. Tu la retrouves en bas, dans Parties rangées.'); },
      ressortir: () => { if (complet()) return dire(PLEIN); garder({ code: t.dataset.code, range: false }); accueil(); },
      retrouver: () => { const c = propre(v('el-code2')), k = propre(v('el-cle')); if (c.length !== 6 || k.length !== 12) return dire('Le code a 6 caractères et la clé 12.'); if (complet() && !lireParties().some(p => p.code === c)) return dire(PLEIN); reprendre({ code: c, jeton: k }); },
      club: () => faire(async () => { S.joueurs = await rpc('club', { p_code: S.code, p_jeton: S.jeton, p_club: t.dataset.k }); garder({ code: S.code, jeton: S.jeton, nom: moiJ().nom, club: t.dataset.k }); document.querySelector('#el-changer')?.removeAttribute('open'); document.activeElement?.blur(); dessinerSalon(); scrollTo(0, 0); }),
      retirer: () => faire(async () => { S.joueurs = await rpc('retirer', { p_code: S.code, p_jeton: S.jeton, p_n: +t.dataset.n }); }),
      partirsalon: () => { if (!t.dataset.sur) { t.dataset.sur = 1; t.textContent = 'Confirmer'; return; } faire(async () => { await rpc('retirer', { p_code: S.code, p_jeton: S.jeton, p_n: S.n }); oublier(S.code); sortir(); accueil(); }); },
      lancer: () => faire(async () => {
        dessinerSalon(); const l = S.joueurs.slice(), e = M.nouvellePartie(l.map(j => ({ nom: j.nom, club: j.club })), Math.floor(Math.random() * 2 ** 31)); K.suivre(e);
        await rpc('lancer', { p_code: S.code, p_jeton: S.jeton, p_ordre: l.map(j => j.n), p_etat: await serrer(JSON.stringify(e)) }); await entrer(); }),
      copier: () => navigator.clipboard?.writeText(lien(S.code)).then(() => dire('Lien copié : envoie-le à tes amis.'), () => dire('Copie impossible ici. Donne le code ' + S.code + '.')) ?? dire('Donne le code ' + S.code + '.'),
      joueurs: fenetre, pret: () => pret(!moiJ()?.pret), duel: demanderCoup, coup: demanderCoup,
      banc: () => { ouvert = !ouvert; dessinerBanc(); }, mot: () => { const d = enCours(); if (!d) return; ouvert = false; dessinerBanc(); d.duel.agir({ a: 'mot', k: +t.dataset.k }); },
      geste: async () => { const d = enCours(); if (!d || d.gesteEnvoye) return; d.gesteEnvoye = t.dataset.k; dessinerFace(); if (!await d.duel.agir({ a: 'geste', k: t.dataset.k })) { d.gesteEnvoye = null; dessinerFace(); } },
      facefin: () => { sel('#el-face')?.remove(); interviews(); }, sansattendre: () => { const d = enCours(); if (d) d.seul = true; },
    };
    A[a]?.(); return true;
  }
  document.addEventListener('change', ev => {
    const t = ev.target; if (t.id === 'el-champ') { form.champ = t.value; ecran === 'club' ? choisirClub() : (t.blur(), dessinerSalon()); }
    if (t.dataset?.elrequis && S) { const n = +t.dataset.elrequis, v = t.checked; rpc('requis', { p_code: S.code, p_jeton: S.jeton, p_n: n, p_requis: v }).then(l => { S.joueurs = l; t.blur(); montrerEtat(); }, e => { t.checked = !v; dire(e.message); }); }
  });
  E.fen.addEventListener('close', () => { if (actif()) { sauver(); if (retard) suivre(); } });
  document.addEventListener('visibilitychange', () => { if (!S) { if (!document.hidden && document.querySelector('#el-rappel')) veiller(); return; } if (document.hidden) { if (actif()) envoyer().catch(() => {}); } else suivre(); });
  // Tous les appareils doivent avoir la même version du jeu : dès que le site change, la page se recharge, jamais pendant un match ou une saisie.
  let verif = 0;
  async function aJour() {
    if (!version || document.hidden || Date.now() - verif < 20000) return; verif = Date.now();
    try {
      const sans = { cache: 'no-store' }, v = (await (await fetch('version.txt?' + Date.now(), sans)).text()).trim(); if (!/^\w{8}$/.test(v) || v === version || sessionStorage.getItem('version-essayee') === v) return;
      if (!(await (await fetch(location.pathname, { cache: 'reload' })).text()).includes(`content="${v}"`)) return;
      const pris = () => E.enMatch() || E.occupe() || occupe || [...document.querySelectorAll('input:not([type]),input[type=text],input[type=email],input[type=password],textarea')].some(x => x.value); if (pris()) return;
      if (actif()) { await envoyer(); if (retard || pris()) return; } sessionStorage.setItem('version-essayee', v); location.reload();
    } catch {}
  }
  if (version) { aJour(); setInterval(aJour, 60000); document.addEventListener('visibilitychange', aJour); }
  // Lien d'invitation : #partie-CODE
  function invitation() { const c = propre(location.hash.match(/^#partie-(\w{6})$/)?.[1]); if (!c || ferme) return false; try { history.replaceState(null, '', location.pathname + location.search); } catch {} const p = lireParties().find(p => p.code === c); if (p) reprendre(p); else { form.code = c; formulaire(); } return true; }
  // Rouvrir le jeu ramène dans la partie en ligne, si on y était.
  function retour() { const c = E.lire('en-ligne-active'), p = c && !ferme && lireParties().find(p => p.code === c); if (p) reprendre(p); return !!p; }
  function choix(k) { (E.etat().futurs ??= {})[place()] = k; sauver(); }
  const vus = () => { try { return JSON.parse(E.lire('en-ligne-vus-' + S.code)) || {}; } catch { return {}; } };
  return { compte: () => pageCompte?.bouton() || '', blocBanc, voirTension, ouvrirFace, battre, noterInterviews, aide: t => AIDE + t.replace(/^<h3>.*?<\/h3><ol[^>]*>(<li>.*?<\/li>){2}/, '<h3>Le reste du jeu</h3><ol class="etapes">'), actif, clic, sauver, bouton, invitation, retour, rappel, etatJoueurs, quitter: sortir, blocDuel, pageLigne, finDuel, envoyer, enDuel: () => !!monCoup()?.avec.length, autres: x => E.etat().autresJ?.[x.competition] || [],
    vus, voir: cles => { const v = vus(); for (const k of cles) v[k] = 1; E.poser('en-ligne-vus-' + S.code, JSON.stringify(v)); }, choix, futur: () => E.etat().futurs?.[place()] };
}
racine.EnLigne = { fusion, avancer, accueillir, brancher, serrer, ouvrir, table, quand };
})(globalThis);
