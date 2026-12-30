/* La musique de fond : quatre morceaux shatta composés pour le jeu (musique-<nom>.js), ou les fichiers de la personne.
   Les fichiers choisis restent dans son appareil (IndexedDB « carriere-foot-musique ») : ils ne partent nulle part, ni dans la partie, ni en ligne.
   Musique coupée : aucun son n'est ouvert, pour ne pas arrêter une musique qui joue déjà dans une autre application. */
(function (racine) {
'use strict';
const PRE = 'carriere-foot:', doc = racine.document;
const lire = k => { try { return localStorage.getItem(PRE + k); } catch { return null; } }, poser = (k, v) => { try { localStorage.setItem(PRE + k, v); } catch { } };
const MORCEAUX = [['savane', 'Savane'], ['balisier', 'Balisier'], ['alize', 'Alizé'], ['mangrove', 'Mangrove']], FONDU = 1.2, MAX = 60;
let ctx = null, gain = null, joue = null, tour = 0, geste = false, parole = false, miens = [], lecteur = null, prises = Object.create(null);
const etat = { source: lire('musique-source') === 'moi' ? 'moi' : 'jeu', oui: lire('musique') !== '0', volume: Math.min(100, Math.max(0, +(lire('musique-volume') ?? 60))), titre: '', souci: '' };
const change = () => racine.dispatchEvent?.(new Event('musique'));

/* ----- Les fichiers de la personne ----- */
let base = null; const pret = new Promise(ok => { try {
  const r = indexedDB.open('carriere-foot-musique', 1); r.onupgradeneeded = () => r.result.createObjectStore('titres', { autoIncrement: true }); r.onerror = r.onblocked = () => ok();
  r.onsuccess = () => { base = r.result; const c = base.transaction('titres').objectStore('titres').openCursor(); c.onerror = () => ok(); c.onsuccess = () => { const x = c.result; if (x) { miens.push({ k: x.key, nom: x.value.nom, f: x.value.f }); x.continue(); } else ok(); }; };
} catch { ok(); } }).then(() => { if (etat.source === 'moi' && !miens.length) etat.source = 'jeu'; change(); });
const propre = n => String(n).replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_+/g, ' ').trim().slice(0, 80) || 'Morceau';
async function ajouter(fichiers) {
  await pret; let n = 0, garde = true; etat.souci = '';
  for (const f of [...fichiers]) {
    if (miens.length >= MAX || !/^audio\/|^video\/mp4$/.test(f.type) && !/\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(f.name)) continue;
    const t = { nom: propre(f.name), f: new Blob([await f.arrayBuffer()], { type: f.type || 'audio/mpeg' }) };
    const k = base ? await new Promise(ok => { try { const r = base.transaction('titres', 'readwrite').objectStore('titres').add(t); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } }) : null;
    if (k === null) garde = false; miens.push({ k: k ?? 'p' + Math.random(), ...t }); n++;
  }
  if (n) { choisir('moi'); }
  change(); return { n, garde };
}
function retirer(k) {
  const i = miens.findIndex(t => String(t.k) === String(k)); if (i < 0) return; const [t] = miens.splice(i, 1);
  if (base && typeof t.k === 'number') try { base.transaction('titres', 'readwrite').objectStore('titres').delete(t.k); } catch { }
  if (!miens.length && etat.source === 'moi') choisir('jeu'); else if (joue?.t === t) suivant(); change();
}

/* ----- Le son ----- */
function ouvrir() {
  if (ctx) return true; const C = racine.AudioContext || racine.webkitAudioContext; if (!C) return false;
  try { if (racine.navigator.audioSession) racine.navigator.audioSession.type = 'ambient'; } catch { }   // se mélange aux autres applications au lieu de les couper
  try { ctx = new C(); gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination); return true; } catch { ctx = null; return false; }
}
const niveau = () => (etat.volume / 100) ** 1.6 * (parole ? .22 : 1);
function regler(d = .25) { if (ctx) { const g = gain.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(niveau(), t + d); } }
const charger = nom => prises[nom] ||= new Promise((ok, non) => { const s = doc.createElement('script'); s.src = `musique-${nom}.js?v=eb24d2b5`; s.onload = () => { s.remove(); const d = racine.MUSIQUES?.[nom]; if (!d) return non(new Error(nom)); delete racine.MUSIQUES[nom]; const b = atob(d), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); ok(o.buffer); }; s.onerror = () => { s.remove(); delete prises[nom]; non(new Error(nom)); }; doc.head.append(s); });
const decoder = b => new Promise((ok, non) => { const p = ctx.decodeAudioData(b, ok, non); p?.catch?.(non); });
function taire() {
  const j = joue; joue = null; if (!j) return;
  if (j.s) { j.s.onended = null; try { j.g.gain.cancelScheduledValues(ctx.currentTime); j.g.gain.setTargetAtTime(0, ctx.currentTime, .12); j.s.stop(ctx.currentTime + .6); } catch { } }
  if (j.url) { lecteur.onended = lecteur.onerror = null; lecteur.pause(); lecteur.removeAttribute('src'); URL.revokeObjectURL(j.url); }
}
function lancerTampon(t, b, moi) {
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(1, ctx.currentTime + FONDU); s.connect(g).connect(gain);
  s.onended = () => { if (moi === tour) suivant(); }; s.start(); joue = { t, s, g };
}
let liste = [], rates = 0;
function prochain() {
  const L = etat.source === 'moi' ? miens : MORCEAUX.map(([k, nom]) => ({ k, nom, jeu: 1 })); if (!L.length) return null;
  liste = liste.filter(k => L.some(t => t.k === k)); if (!liste.length) { const der = joue?.t.k ?? lire('musique-der'); liste = L.map(t => t.k).sort(() => Math.random() - .5); if (liste.length > 1 && String(liste[0]) === String(der)) liste.push(liste.shift()); }
  const k = liste.shift(); return L.find(t => t.k === k);
}
async function suivant() {
  const moi = ++tour, t = prochain(); taire(); if (!t || !etat.oui || !ouvrir()) return;
  etat.titre = t.nom; poser('musique-der', t.k); change();
  try {
    if (ctx.state !== 'running' && !doc.hidden) await ctx.resume();
    if (t.jeu) { const b = await decoder((await charger(t.k)).slice(0)); if (moi !== tour) return; lancerTampon(t, b, moi); }
    else await lancerFichier(t, moi);
    if (moi === tour) { rates = 0; etat.souci = ''; regler(.4); change(); }
  } catch (e) {
    if (moi !== tour || e?.name === 'NotAllowedError') return;
    etat.souci = t.jeu ? 'La musique n’a pas pu se charger.' : `« ${t.nom} » ne peut pas être lu ici.`; change(); if (++rates < (etat.source === 'moi' ? miens.length : MORCEAUX.length)) suivant();
  }
}
// Un long fichier est lu au fil de l'eau ; si la page l'interdit, il est décodé d'un coup.
async function lancerFichier(t, moi) {
  if (!lecteur) { lecteur = new Audio(); lecteur.setAttribute('playsinline', ''); ctx.createMediaElementSource(lecteur).connect(gain); }
  const url = URL.createObjectURL(t.f);
  try {
    joue = { t, url }; lecteur.src = url; await lecteur.play(); if (moi !== tour) return;
    lecteur.onended = () => { if (moi === tour) suivant(); };
  } catch (e) {
    if (moi !== tour) return; if (e?.name === 'NotAllowedError') throw e;
    lecteur.removeAttribute('src'); URL.revokeObjectURL(url); joue = null; const b = await decoder(await t.f.arrayBuffer()); if (moi === tour) lancerTampon(t, b, moi);
  }
}
function demarrer() { if (etat.oui && etat.volume && !joue && !doc.hidden) suivant(); }
function couper() { tour++; taire(); etat.titre = ''; if (ctx) { const c = ctx; ctx = gain = lecteur = null; setTimeout(() => c.close().catch(() => { }), 700); } }

/* ----- Réglages ----- */
function mettre(oui) { etat.oui = !!oui; poser('musique', oui ? '1' : '0'); if (oui) { if (!etat.volume) volume(60); rates = 0; demarrer(); } else couper(); change(); }
function volume(v) { etat.volume = Math.min(100, Math.max(0, Math.round(v))); poser('musique-volume', etat.volume); regler(.08); if (etat.oui && etat.volume && !joue) demarrer(); }
function choisir(s) { if (s === 'moi' && !miens.length) return false; etat.source = s; poser('musique-source', s); liste = []; rates = 0; if (etat.oui && geste) suivant(); change(); return true; }
// L'entraîneur parle : la musique baisse, puis remonte.
function baisser(oui) { parole = !!oui; regler(.35); }

/* ----- La fenêtre « Musique » ----- */
let fen = null; const h = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), ico = n => `<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
function dessiner() {
  if (!fen?.open) return; const moi = etat.source === 'moi', haut = fen.scrollTop, actif = doc.activeElement?.dataset?.mus, touche = doc.activeElement?.type === 'range'; if (touche) { titre(); return; }
  fen.innerHTML = `<div class="mus"><header><h2>Musique</h2><button class="bouton-rond" data-mus="fermer" aria-label="Fermer">${ico('croix')}</button></header>
  <div class="mus-l"><button class="${etat.oui ? '' : 'fort'}" data-mus="oui" aria-pressed="${etat.oui}">${ico(etat.oui ? 'pause' : 'lecture')}<span>${etat.oui ? 'Couper la musique' : 'Mettre la musique'}</span></button><button data-mus="suivant" ${etat.oui ? '' : 'disabled'}>Morceau suivant</button></div>
  <p class="mus-t" aria-live="polite"></p>
  <label>Volume<input type="range" min="0" max="100" step="5" value="${etat.volume}" ${etat.oui ? '' : 'disabled'}></label>
  <div class="choix" role="group" aria-label="Musique jouée"><button data-mus="jeu" aria-pressed="${!moi}">Shatta du jeu</button><button data-mus="moi" aria-pressed="${moi}">Ma musique${miens.length ? ` (${miens.length})` : ''}</button></div>
  ${miens.length ? `<ul>${miens.map(t => `<li><span>${h(t.nom)}</span><button data-mus="retirer" data-k="${h(t.k)}" aria-label="Retirer ${h(t.nom)}">Retirer</button></li>`).join('')}</ul>` : ''}
  <button data-mus="ajouter">Ajouter mes fichiers</button><input type="file" accept="audio/*,.mp3,.m4a,.aac,.wav" multiple hidden>
  <p class="doux petit">Tes fichiers restent sur cet appareil. Un titre d’Apple Music ou de Spotify ne peut pas être ajouté : coupe la musique du jeu et lance ta playlist dans son application.</p></div>`;
  titre(); fen.scrollTop = haut; if (actif) fen.querySelector(`[data-mus="${actif}"]:not([data-k])`)?.focus({ preventScroll: true });
}
function titre(t) { const p = fen?.querySelector('.mus-t'); if (p) p.textContent = t || etat.souci || (!etat.oui ? 'La musique est coupée.' : etat.titre ? 'En ce moment : ' + etat.titre : 'La musique va démarrer.'); }
function ouvrirFenetre() {
  if (!fen) {
    fen = doc.createElement('dialog'); fen.id = 'fmusique'; fen.setAttribute('aria-label', 'Musique'); doc.body.append(fen);
    fen.addEventListener('input', e => { e.stopPropagation(); if (e.target.type === 'range') volume(+e.target.value); });
    fen.addEventListener('change', async e => { e.stopPropagation(); if (e.target.type !== 'file' || !e.target.files.length) return; const f = [...e.target.files]; titre('J’ajoute tes fichiers…'); const r = await ajouter(f); titre(!r.n ? 'Aucun fichier audio lisible dans ce choix.' : r.garde ? '' : 'Ajouté pour cette fois : ce navigateur ne peut pas garder les fichiers.'); });
    fen.addEventListener('click', e => {
      e.stopPropagation(); if (e.target === fen) return fen.close(); const b = e.target.closest('[data-mus]'); if (!b) return; const a = b.dataset.mus; geste = true;
      if (a === 'fermer') fen.close(); else if (a === 'oui') mettre(!etat.oui); else if (a === 'suivant') racine.Musique.suivant(); else if (a === 'jeu') choisir('jeu'); else if (a === 'retirer') retirer(b.dataset.k);
      else if (a === 'ajouter' || a === 'moi' && !choisir('moi')) fen.querySelector('[type=file]').click();
    });
  }
  if (!fen.open) fen.showModal(); dessiner();
}
if (doc) {
  racine.addEventListener('musique', () => { doc.documentElement.dataset.son = etat.oui ? 'oui' : 'non'; dessiner(); }); doc.documentElement.dataset.son = etat.oui ? 'oui' : 'non';
  doc.addEventListener('click', e => { if (e.target.closest?.('[data-musique]')) { e.stopPropagation(); ouvrirFenetre(); } }, true);
  // Un navigateur n'autorise le son qu'après un premier toucher.
  const premier = () => { geste = true; if (etat.oui) pret.then(() => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => { }); demarrer(); }); };
  for (const e of ['pointerup', 'keydown', 'click']) doc.addEventListener(e, () => { if (!geste || etat.oui && ctx && ctx.state !== 'running') premier(); }, { capture: true, passive: true });
  doc.addEventListener('visibilitychange', () => { if (!ctx) return; if (doc.hidden) { lecteur?.pause(); ctx.suspend().catch(() => { }); } else ctx.resume().then(() => { if (joue?.url) return lecteur.play(); }).catch(() => { }); });
}
racine.Musique = { ouvrir: ouvrirFenetre, etat, mettre, volume, choisir, suivant: () => { rates = 0; if (!etat.oui) mettre(1); else suivant(); }, ajouter, retirer, baisser, miens: () => miens.map(t => ({ k: t.k, nom: t.nom })), pret, MORCEAUX, son: () => ({ ouvert: !!ctx, joue: joue ? joue.t.nom : null, niveau: gain?.gain.value ?? 0, etat: ctx?.state }), _noeud: () => gain };
})(typeof window === 'undefined' ? globalThis : window);
