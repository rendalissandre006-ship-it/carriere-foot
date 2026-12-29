/* Compte du jeu, facultatif : une adresse mail et un mot de passe pour retrouver ses parties sur un autre appareil.
   Chaque partie (solo, ou place dans une partie en ligne) a une clé et une version sur le serveur.
   Règle : rien n'est jamais écrasé en silence. Si deux appareils ont avancé la même partie solo chacun de leur côté, on garde les deux. */
(function (racine) {
const PLACES = [1, 2, 3, 4, 5];
// Empreinte courte d'un texte, pour savoir s'il a changé.
function empreinte(t) { let a = 2166136261, b = 5381; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) + c | 0; } return t.length.toString(36) + '-' + (a >>> 0).toString(36) + (b >>> 0).toString(36); }
const neuve = () => 's-' + Array.from(crypto.getRandomValues(new Uint8Array(10)), x => x.toString(16).padStart(2, '0')).join('');

/* O : { rpc, lire, poser, serrer, ouvrir, lireParties, ranger, solo: { ouverte(), occupe(), rouvrir(n) }, change(), dire(t) } */
function creer(O) {
  const { rpc, lire, poser } = O, lu = k => { try { return JSON.parse(lire(k)); } catch { return null; } };
  let encours = null, encore = false, C = { moi: lu('compte'), autres: [], quand: 0, souci: '' };
  // lien : { solo: { n: { id, v, h, c } }, ligne: { cle: { v, h, c } } }. c : le compte à qui la partie est rattachée.
  const lien = () => { const l = lu('compte-lien') || {}; return { solo: l.solo || {}, ligne: l.ligne || {} }; }, lier = l => poser('compte-lien', JSON.stringify(l));
  const cleLigne = p => 'l-' + p.code + '-' + empreinte(p.jeton).replace(/[^a-z0-9]/g, ''), utile = p => JSON.stringify({ code: p.code, jeton: p.jeton, nom: p.nom, club: p.club, avec: p.avec, saison: p.saison, range: !!p.range });
  const R = f => (nom, a = {}) => rpc('compte_' + nom, { p_jeton: f, ...a });

  async function tour() {
    const moi = C.moi, appel = R(moi.jeton), L = new Map((await appel('liste')).map(x => [x.cle, x])), l = lien(), memes = () => C.moi === moi; let change = false;
    const ecrire = async (cle, v, t) => appel('ecrire', { p_cle: cle, p_v: v, p_contenu: t === null ? null : await O.serrer(t) });
    const telecharger = async cle => { const r = await appel('lire', { p_cle: cle }); return r && r.contenu !== null ? { v: r.v, t: await O.ouvrir(r.contenu) } : null; };
    // Remplace une partie de l'appareil. Faux si ce n'est pas le moment : un match est en cours, ou elle vient de changer.
    const remplacer = (n, t, avant) => { if (lire('partie-' + n) !== avant) return false; const la = O.solo.ouverte() === n; if (la && O.solo.occupe()) return false; if (!poser('partie-' + n, t)) { C.souci = 'Cet appareil n’a plus de place pour enregistrer une partie.'; return false; } if (t === null) { for (const k of ['active', 'derniere']) if (lire(k) === String(n)) poser(k, null); } change = true; if (la) O.solo.rouvrir(n); return true; };
    for (const n of PLACES) {
      const t = lire('partie-' + n), k = l.solo[n]; if (k && k.c !== moi.id) { if (t === null) { delete l.solo[n]; lier(l); } continue; }
      if (t === null) { // supprimée ici
        if (!k) continue; const s = L.get(k.id); if (s && !s.efface && s.v === k.v) { const r = await ecrire(k.id, k.v, null); if (r.ok) s.efface = true; } if (!memes()) return; delete l.solo[n]; lier(l); continue;
      }
      const e = empreinte(t), s = k && L.get(k.id), envoyer = async (id, v) => { const r = await ecrire(id, v, t); if (memes() && r.ok) { l.solo[n] = { id, v: r.v, h: e, c: moi.id }; lier(l); L.set(id, { cle: id, v: r.v }); } };
      if (!k) await envoyer(neuve(), 0);
      else if (!s || s.efface) { if (s && e === k.h && remplacer(n, null, t)) { delete l.solo[n]; lier(l); } else if (!s || e !== k.h) await envoyer(neuve(), 0); }
      else if (s.v === k.v) { if (e !== k.h) await envoyer(k.id, k.v); }
      else { // un autre appareil l'a avancée
        const d = await telecharger(k.id); if (!memes()) return; if (!d) continue;
        if (empreinte(d.t) === e || e === k.h && remplacer(n, d.t, t)) { l.solo[n] = { id: k.id, v: d.v, h: empreinte(d.t), c: moi.id }; lier(l); }
        else if (e !== k.h) { await envoyer(neuve(), 0); O.dire('Cette partie a aussi avancé sur un autre appareil : les deux sont gardées.'); }
      }
      if (!memes()) return;
    }
    // Parties du compte absentes d'ici : dans les places libres, les autres attendent
    const la = new Set(Object.values(l.solo).filter(k => k.c === moi.id).map(k => k.id)), autres = [];
    for (const s of L.values()) if (s.cle[0] === 's' && !s.efface && !la.has(s.cle)) {
      const n = PLACES.find(n => lire('partie-' + n) === null); if (!n) { autres.push(s.cle); continue; }
      const d = await telecharger(s.cle); if (!memes()) return; if (d && remplacer(n, d.t, null)) { l.solo[n] = { id: s.cle, v: d.v, h: empreinte(d.t), c: moi.id }; lier(l); }
    }
    // Places dans les parties en ligne : la dernière écriture compte, la partie elle-même est déjà sur le serveur
    const ici = new Map(O.lireParties().map(p => [cleLigne(p), p]));
    for (const cle of Object.keys(l.ligne)) if (!ici.has(cle) && l.ligne[cle].c === moi.id) { const s = L.get(cle); if (s && !s.efface) { const r = await ecrire(cle, s.v, null); if (r.ok) s.efface = true; } if (!memes()) return; delete l.ligne[cle]; lier(l); }
    for (const [cle, p] of ici) {
      const t = utile(p), e = empreinte(t), k = l.ligne[cle], s = L.get(cle); if (k && k.c !== moi.id) continue;
      if (k && s?.efface) { O.ranger(O.lireParties().filter(x => cleLigne(x) !== cle)); delete l.ligne[cle]; lier(l); change = true; continue; }
      if (s && !s.efface && (!k || s.v !== k.v)) { const d = await telecharger(cle); if (!memes()) return; if (!d) continue; const q = JSON.parse(d.t); O.ranger(O.lireParties().map(x => cleLigne(x) === cle ? { ...x, ...q } : x)); l.ligne[cle] = { v: d.v, h: empreinte(utile({ ...p, ...q })), c: moi.id }; lier(l); change = true; }
      else if (!k || e !== k.h) { const r = await ecrire(cle, s?.v || 0, t); if (!memes()) return; if (r.ok) { l.ligne[cle] = { v: r.v, h: e, c: moi.id }; lier(l); } }
    }
    for (const s of L.values()) if (s.cle[0] === 'l' && !s.efface && !ici.has(s.cle)) {
      if (O.lireParties().some(p => s.cle.startsWith('l-' + p.code + '-'))) continue; // une autre place de la même partie est déjà ici
      const d = await telecharger(s.cle); if (!memes()) return; if (!d) continue; O.ranger([...O.lireParties(), JSON.parse(d.t)]); l.ligne[s.cle] = { v: d.v, h: empreinte(utile(JSON.parse(d.t))), c: moi.id }; lier(l); change = true;
    }
    C.autres = autres; C.quand = Date.now(); if (change) O.change();
  }
  // Une synchronisation à la fois. Rend vrai si tout est passé.
  async function synchro() {
    if (!C.moi) return false; if (encours) { encore = true; return encours; }
    encours = (async () => { try { do { encore = false; C.souci = ''; await tour(); } while (encore && C.moi); return !C.souci; } catch (e) { if (e.code === 'deconnecte') { oublier(); O.dire('Tu es déconnecté de ton compte. Tes parties restent sur cet appareil.'); O.change(); } else C.souci = e.message; return false; } finally { encours = null; } })();
    return encours;
  }
  const oublier = () => { C.moi = null; C.autres = []; C.quand = 0; poser('compte', null); };
  const accepter = r => { if (r.erreur) throw Object.assign(new Error(ERREURS[r.erreur]), { code: r.erreur }); C.moi = { jeton: r.jeton, id: r.id, mail: r.mail }; poser('compte', JSON.stringify(C.moi)); };
  // Quelque chose a-t-il changé ici depuis le dernier envoi ?
  function sale() { const l = lien(); return PLACES.some(n => { const t = lire('partie-' + n), k = l.solo[n]; return k ? k.c === C.moi?.id && (t === null || empreinte(t) !== k.h) : t !== null; }) || O.lireParties().some(p => { const k = l.ligne[cleLigne(p)]; return !k || k.c === C.moi?.id && k.h !== empreinte(utile(p)); }); }
  return { etat: () => C, synchro, sale,
    creer: async (mail, passe) => { accepter(await rpc('compte_creer', { p_mail: mail, p_passe: passe })); return synchro(); },
    entrer: async (mail, passe) => { accepter(await rpc('compte_entrer', { p_mail: mail, p_passe: passe })); return synchro(); },
    sortir: async () => { const j = C.moi?.jeton; await synchro(); oublier(); try { await rpc('compte_sortir', { p_jeton: j }); } catch {} },
    changer: async (a, b) => { const r = await R(C.moi.jeton)('passe', { p_ancien: a, p_neuf: b }); if (r.erreur) throw new Error(ERREURS[r.erreur]); },
    effacer: async p => { const r = await R(C.moi.jeton)('effacer', { p_passe: p }); if (r.erreur) throw new Error(ERREURS[r.erreur]); oublier(); poser('compte-lien', null); } };
}
const ERREURS = { identifiants: 'Adresse mail ou mot de passe incorrect.', attends: 'Trop d’essais. Attends dix minutes, puis réessaie.', mail: 'Écris une adresse mail valide.', 'mail pris': 'Cette adresse a déjà un compte. Touche « J’ai déjà un compte ».', court: 'Choisis un mot de passe d’au moins 8 caractères.', deconnecte: 'Tu es déconnecté de ton compte.', 'compte plein': 'Ton compte est plein : supprime d’anciennes parties.' };

/* ----- Écran du compte -----
   U : { h, icone, dire, page(html), titre(), haut(titre, retour) } */
function ecran(K, U) {
  const { h } = U; let neuf = true, occupe = false, mailTape = '', cours = '';
  const $ = s => document.querySelector(s), heure = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const passe = (id, texte, auto) => `<label>${texte}<input id="${id}" type="password" minlength="8" maxlength="72" autocomplete="${auto}" required></label>`;
  const etat = () => { const c = K.etat(); return cours || (c.souci ? h(c.souci) : c.quand ? `Tout est enregistré, à ${heure(c.quand)}.` : 'Enregistrement en cours…'); };
  function bouton() { const c = K.etat(); return `<div id="co-etat">${c.moi ? `<button class="co-b" data-el="co-ouvrir">${U.icone('joueur')}<span><b>Mon compte</b><small>${h(c.moi.mail)}</small></span></button>` : `<button class="co-b" data-el="co-ouvrir">${U.icone('joueur')}<span><b>Se connecter</b><small>Pour retrouver tes parties sur un autre téléphone</small></span></button>`}</div>`; }
  function page() {
    const c = K.etat(); U.page(`<main class="ecran-t co-page">${U.haut(c.moi ? 'Mon compte' : neuf ? 'Créer mon compte' : 'Me connecter', 'co-retour')}${c.moi ? dedans(c) : dehors()}</main>`);
  }
  const dehors = () => `<form id="co-form" class="t-fiche"><p>Le compte est facultatif et gratuit. Tes parties solo et en ligne te suivent sur chaque appareil où tu te connectes.</p>
    <label>Adresse mail<input id="co-mail" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="200" value="${h(mailTape)}" required></label>${passe('co-passe', 'Mot de passe', neuf ? 'new-password' : 'current-password')}
    ${neuf ? '<p class="petit doux">8 caractères au moins, et différent de celui de ta boîte mail. Note-le bien : le jeu ne peut pas te le renvoyer par mail.</p>' : ''}<p id="co-erreur" class="alerte" role="alert" hidden></p>
    <button class="fort" type="submit" data-el="co-envoi">${neuf ? 'Créer mon compte' : 'Me connecter'}</button><button type="button" data-el="co-bascule">${neuf ? 'J’ai déjà un compte' : 'Je n’ai pas de compte'}</button></form>`;
  const dedans = c => `<section class="t-fiche"><p>Connecté avec <b>${h(c.moi.mail)}</b></p><p id="co-suivi" role="status">${etat()}</p>${c.autres.length ? `<p>${c.autres.length > 1 ? `${c.autres.length} autres parties solo attendent` : 'Une autre partie solo attend'} dans ton compte. ${c.autres.length > 1 ? 'Elles arriveront' : 'Elle arrivera'} ici quand une place solo sera libre.</p>` : ''}
    <p class="petit doux">Sur ton nouveau téléphone, ouvre le jeu et connecte-toi avec cette adresse. Supprimer une partie solo la supprime sur tous tes appareils.</p><div class="rang"><button data-el="co-maintenant">Enregistrer maintenant</button><button data-el="co-sortir">Me déconnecter</button></div></section>
    <details class="t-fiche"><summary>Changer de mot de passe</summary><form id="co-form-passe">${passe('co-ancien', 'Mot de passe actuel', 'current-password')}${passe('co-neuf', 'Nouveau mot de passe', 'new-password')}<p class="petit doux">Tes autres appareils devront se reconnecter.</p><button type="submit" data-el="co-envoi">Changer</button></form></details>
    <details class="t-fiche"><summary>Supprimer mon compte</summary><form id="co-form-effacer"><p>Le compte et ses copies sont effacés du serveur, pour toujours. Les parties de cet appareil restent.</p>${passe('co-fin', 'Mot de passe', 'current-password')}<button type="submit" data-el="co-envoi">Supprimer mon compte</button></form></details>`;
  const suivi = () => { const z = $('#co-suivi'); if (z) z.textContent = ''; if (z) z.innerHTML = etat(); };
  async function faire(texte, f) { if (occupe) return; occupe = true; cours = texte; suivi(); const e = $('#co-erreur'), b = $('#co-form [type=submit]'); if (e) e.hidden = true; if (b) b.disabled = true; try { await f(); } catch (x) { const t = ERREURS[x.code] || x.message; if (e?.isConnected) { e.textContent = t; e.hidden = false; } else U.dire(t); } finally { occupe = false; cours = ''; if (b?.isConnected) b.disabled = false; suivi(); } }
  document.addEventListener('submit', ev => {
    const f = ev.target, v = s => $(s).value;
    if (f.id === 'co-form') { ev.preventDefault(); mailTape = v('#co-mail').trim(); const p = v('#co-passe'), n = neuf; faire('Connexion…', async () => { await (n ? K.creer : K.entrer)(mailTape, p); neuf = false; if ($('.co-page')) page(); U.dire(n ? 'Compte créé. Tes parties sont enregistrées.' : 'Tu es connecté. Tes parties sont là.'); }); }
    if (f.id === 'co-form-passe') { ev.preventDefault(); faire('', async () => { await K.changer(v('#co-ancien'), v('#co-neuf')); page(); U.dire('Mot de passe changé.'); }); }
    if (f.id === 'co-form-effacer') { ev.preventDefault(); faire('', async () => { await K.effacer(v('#co-fin')); neuf = true; page(); U.dire('Compte supprimé. Tes parties restent sur cet appareil.'); }); }
  });
  const clic = a => { ({ ouvrir: () => { if (!K.etat().moi) neuf = !mailTape; page(); if (K.etat().moi) K.synchro().then(() => $('.co-page') && suivi()); }, retour: U.titre, bascule: () => { mailTape = $('#co-mail').value.trim(); neuf = !neuf; page(); }, maintenant: () => faire('Enregistrement…', K.synchro), sortir: () => faire('Déconnexion…', async () => { await K.sortir(); neuf = false; page(); U.dire('Déconnecté. Tes parties restent sur cet appareil.'); }) })[a]?.(); };
  return { bouton, page, clic, suivi };
}
racine.Compte = { creer, ecran, empreinte };
})(globalThis);
