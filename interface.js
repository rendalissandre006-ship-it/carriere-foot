/* Affichage du jeu. Les règles sont dans moteur.js et gestion.js, le match vu du dessus dans match2d.js,
   les effectifs et les réglages dans le dossier "donnees". */
{
const $ = (s, r = document) => r.querySelector(s), app = $('#app'), fen = $('#fenetre');
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const M = Moteur.creer(CHAMPIONNATS, globalThis.EUROPE || null), { CRENEAUX, FORMATIONS, TACTIQUES, TOURS, NOMS_COUPES } = Moteur;
// Les championnats dans l'ordre des écrans : une deuxième division vient juste après la première.
const LIGUES = M.champs.filter(c => !c.monte).flatMap(c => [c, ...M.champs.filter(b => b.monte === c.id)]);
const POSTES = { G: 'Gardien', D: 'Défenseur', M: 'Milieu', A: 'Attaquant' };
const PREFIXE = 'carriere-foot:', EMPLACEMENTS = [1, 2, 3, 4, 5];
let EL = null; // carrière en ligne (en-ligne.js), ou rien
let etat = null, emplacement = null, moi = 0, page = 'accueil', direct = null, derniers = null;
const vue = { comp: null, journee: null, club: null, recherche: '', tri: 'poste', triMarche: 'note', sens: 1, filtre: null };
const brouillon = { noms: ['Entraîneur 1'], clubs: [null], actif: 0, champ: CHAMPIONNATS[0].id, place: null };

/* ----- Sauvegardes (dans ce navigateur) ----- */
const lire = k => { try { return localStorage.getItem(PREFIXE + k); } catch { return null; } };
const poser = (k, v) => { try { v === null ? localStorage.removeItem(PREFIXE + k) : localStorage.setItem(PREFIXE + k, v); return true; } catch { return false; } };
function sauver() { if (EL?.actif()) return EL.sauver(); if (etat && emplacement && !poser('partie-' + emplacement, JSON.stringify(etat))) dire('Sauvegarde impossible dans ce navigateur. Utilise « Exporter » dans l’onglet Parties.'); }
let minuteInfo; function dire(t) { const z = $('#info'); z.textContent = t; try { if (z.matches(':popover-open')) z.hidePopover(); z.showPopover(); } catch {} clearTimeout(minuteInfo); minuteInfo = setTimeout(() => z.textContent = '', 4000); }
function ouvrir(n, json, silencieux) {
  try {
    const r = M.charger(json);
    // Avant de compléter une ancienne partie, on garde une copie de l'original.
    if (r.ajouts.length) poser('copie-' + n, typeof json === 'string' ? json : JSON.stringify(json));
    etat = r.etat; K.suivre(etat); emplacement = n; moi = 0; page = 'accueil'; passe.length = 0; derniers = null; vue.comp = vue.club = vue.journee = vue.futurs = null;
    if (r.ajouts.length) { sauver(); dire('Partie mise à jour : ' + r.ajouts.map(x => ({ europe: 'coupes d’Europe', uecl: 'Ligue Conférence', gestion: 'gestion du club' })[x] || nomComp(x)).join(', ') + ' en plus.'); }
    poser('active', n); poser('derniere', n); dessiner();
  } catch (e) { etat = null; if (!silencieux) dire(e.message || 'Partie illisible.'); accueil(); }
}

/* ----- Photos ajoutées par le joueur (IndexedDB) ----- */
const mesPhotos = new Map(); let base = null;
const photosPretes = new Promise(ok => { try {
  const r = indexedDB.open('carriere-foot', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('photos');
  r.onerror = () => ok();
  r.onsuccess = () => { base = r.result; const c = base.transaction('photos').objectStore('photos').openCursor(); c.onerror = () => ok(); c.onsuccess = () => { const x = c.result; if (x) { mesPhotos.set(x.key, x.value); x.continue(); } else ok(); }; };
} catch { ok(); } });
function garderPhoto(id, v) {
  v ? mesPhotos.set(id, v) : mesPhotos.delete(id);
  if (!base) return dire('Photo visible maintenant, mais ce navigateur ne peut pas la garder.');
  const s = base.transaction('photos', 'readwrite').objectStore('photos'); v ? s.put(v, id) : s.delete(id);
}
async function reduire(fichier) {
  const url = URL.createObjectURL(fichier);
  try { const i = new Image(); i.src = url; await i.decode(); const l = Math.min(360, i.naturalWidth), c = document.createElement('canvas'); c.width = l; c.height = Math.round(l * i.naturalHeight / i.naturalWidth); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85); }
  finally { URL.revokeObjectURL(url); }
}
const photoDe = j => mesPhotos.get(j.id) || j.photo;
// Les photos du jeu sont rangées par club, cinq par rangée : « c/psg.webp#3/2 » est la case 3 d'une planche de deux rangées. Une photo ajoutée par la personne reste une image simple.
function image(j) { const p = photoDe(j), k = p && /^(c\/[\w-]+\.webp)#(\d+)\/(\d+)$/.exec(p.fichier); if (k) return `<svg class="ph" viewBox="0 0 1 1" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><image href="${k[1]}" x="${-(k[2] % 5)}" y="${-Math.floor(k[2] / 5)}" width="5" height="${k[3]}" preserveAspectRatio="none"/></svg>`; return p ? `<img src="${h(p.fichier)}" alt="" loading="lazy">` : '<svg aria-hidden="true"><use href="#silhouette"/></svg>'; }
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.outerHTML = '<svg aria-hidden="true"><use href="#silhouette"/></svg>'; }, true);
function credit(j) {
  const p = photoDe(j);
  if (!p) return 'Pas de photo vérifiée';
  if (mesPhotos.has(j.id)) return 'Ta photo' + (p.auteur ? ', ' + h(p.auteur) : '') + (p.licence ? ', ' + h(p.licence) : '');
  return `Photo : ${h(p.auteur)}, ${h(p.licence)}${p.modif ? ', ' + h(p.modif) : ''}` + (/^https:\/\//.test(p.lien) ? ` · <a href="${h(p.lien)}" target="_blank" rel="noopener">Wikimedia Commons</a>` : '');
}

/* ----- Petits morceaux ----- */
function maillot(c, t = 28) {
  const kit = etat && G.maillots.porte(etat, c.id); if (kit) return tenue(kit.dom, t);
  const [a, b] = c.couleurs; return tenue({ m: 'bande', c: [a, b || a, b || a] }, t);
}
// Un maillot dessiné. d : motif et trois couleurs ; marque : nom écrit sur la poitrine, pour les grands dessins.
const CORPS = 'M13.2 4C9.5 5 5.7 7 3.3 9.3 2.7 12.6 3.7 16.7 5.5 19.8 7.7 19.6 9.9 18.7 11.7 17.4 12.2 23.5 12 30 11.4 36 17 37.1 23 37.1 28.6 36 28 30 27.8 23.5 28.3 17.4 30.1 18.7 32.3 19.6 34.5 19.8 36.3 16.7 37.3 12.6 36.7 9.3 34.3 7 30.5 5 26.8 4 24.5 7.3 15.5 7.3 13.2 4z';
// Les ombres du tissu : côté droit, coutures des manches, plis, puis un reflet à gauche.
const PLIS = '<path d="M25 5c2.5 9 2 21-.5 33H30V18l8 3V7L27 3z" opacity=".17"/><g fill="none" stroke="#000"><path d="M11.700 17.400c-.2-3 .1-5.600.9-8M28.300 17.400c.2-3-.1-5.600-.9-8" opacity=".3"/><path d="M12 24c3 1.800 6 2.200 9 1.600M12 31c4 1.800 8 1.600 12 .2M28 21c-1.600 2-3.600 3.200-6 3.800" stroke-width=".9" opacity=".14"/></g><path d="M5 10.500c2.400-2.200 5-3.600 7.600-4.400l1 2.200c-3.200.7-6 2.100-8 4.300zM13.500 12c-.5 6-.4 13-.8 21l2.600.4c.2-8 .1-15-.2-21z" fill="#fff" opacity=".2"/>'; let tenues = 0;
function tenue(d, t = 28, marque = '') {
  const [a, b, c] = d.c.map(h), n = 'tn' + ++tenues, r = (x, y, l, e) => `<rect x="${x}" y="${y}" width="${l}" height="${e}" fill="${b}"/>`, manches = `<path d="M12 3 2 9l5 11 5.500-3V3zM28 3l10 6-5 11-5.500-3V3z" fill="${b}"/>`;
  const M = { bande: r(17, 0, 6, 40), uni: '', rayures: [13.2, 18.6, 24].map(x => r(x, 0, 2.8, 40)).join(''), cerceaux: [9, 16, 23, 30].map(y => r(0, y, 40, 3.5)).join(''), moitie: r(20, 0, 20, 40), echarpe: `<path d="M9 4h6l16 28v6z" fill="${b}"/>`, chevron: `<path d="M11 10l9 8 9-8v5.500l-9 8-9-8z" fill="${b}"/>`, manches }[d.m];
  const [x, y, z] = marque ? [d.c[0], d.c[1], d.c[2]].map(k => [1, 3, 5].map(i => parseInt(k.slice(i, i + 2), 16)).reduce((s, v, i) => s + v * [.3, .59, .11][i], 0)) : [], fonce = d.m === 'uni' || d.m === 'manches' ? x > 150 : (x + y) / 2 > 140, txt = fonce ? '#0b1420' : '#ffffff';
  return `<svg class="maillot" style="width:${t / 16}rem;height:${t / 16}rem" viewBox="0 0 40 40" aria-hidden="true"><clipPath id="${n}"><path d="${CORPS}"/></clipPath><g clip-path="url(#${n})"><path d="${CORPS}" fill="${a}"/>${M}<path d="M2.6 10.5l3.3 10M37.4 10.5l-3.3 10" stroke="${c}" stroke-width="3"/><path d="M13.2 4C15.500 7.300 24.500 7.300 26.800 4" fill="none" stroke="${c}" stroke-width="2.800"/>${PLIS}</g>${marque ? `<text x="20" y="19.500" text-anchor="middle" font-size="${Math.min(3.4, 24 / marque.length)}" font-weight="700" fill="${txt}" stroke="${fonce ? '#fff' : '#0b1420'}" stroke-width=".55" stroke-opacity=".55" paint-order="stroke">${h(marque)}</text>` : ''}<path d="${CORPS}" fill="none" stroke="#8fa0b4" stroke-opacity=".75" stroke-width="${t > 60 ? .5 : 1}"/></svg>`;
}
const nomClub = id => h(M.club(id).nom), coach = () => etat.entraineurs[moi], monClub = () => coach().club;
const mienne = id => etat.entraineurs.some(e => e.club === id);
const date = i => M.dateCreneau(etat, i).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const dateCourte = i => M.dateCreneau(etat, i).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const barre = f => `<span class="barre" title="Forme ${f} %"><i class="${f < 60 ? 'faible' : ''}" style="width:${f}%"></i></span>`;
const options = (l, v) => l.map(([k, n]) => `<option value="${h(k)}"${k === v ? ' selected' : ''}>${h(n)}</option>`).join('');
const nomJoueur = id => { const j = id && M.joueur(etat, id); return j ? h(j.nom) : 'un joueur non renseigné'; };
const saisonTexte = n => (2025 + n) + '-' + (2026 + n);
function resultat(m, note = '') {
  const s = m[2] === null ? '–' : m[2] + ' - ' + m[3], D = Der.entre(m[0], m[1]), der = D && (D.nom || mienne(m[0]) || mienne(m[1])) ? etiqRival(D) : '', plus = Array.isArray(m[4]) ? `Tirs au but : ${m[4][0]} - ${m[4][1]}` : m[4] === 0 ? 'Après prolongation' : '';
  return `<div class="res${mienne(m[0]) || mienne(m[1]) ? ' moi' : ''}"><span>${nomClub(m[0])}</span><b>${s}</b><span>${nomClub(m[1])}</span>${plus || note || der ? `<small>${der}${note}${note && plus ? '. ' : ''}${plus}</small>` : ''}</div>`;
}

/* ----- Écran de début : le titre, les parties en solo, la nouvelle carrière ----- */
let depart = 'titre', aEffacer = null;
const SITE_EN_LIGNE = 'https://rendalissandre006-ship-it.github.io/carriere-foot/';
// Ce qu'on lit d'une partie pour la montrer sur sa carte, sans la charger ni la modifier.
function resume(n) {
  const t = lire('partie-' + n); if (!t) return { n };
  try {
    const e = JSON.parse(t), clubs = e.entraineurs.map(x => M.club(x.club)), r = { n, t, clubs, noms: e.entraineurs.map(x => x.nom), saison: e.saison };
    try { if (Number.isFinite(e.jour)) r.date = M.dateJour(e, e.jour).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch {}
    try { const l = M.classement(e, M.ligueDe(e, clubs[0].id)), i = l.findIndex(x => x.club === clubs[0].id); if (i >= 0 && l.some(x => x.j)) r.rang = i ? i + 1 + 'e' : '1er'; } catch {}
    return r;
  } catch { return { n, t, casse: true }; }
}
const DESSIN_SOLO = `<svg class="t-dessin" viewBox="0 0 240 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h240v110H0z" fill="#0b5b43"/><path d="M44 8h152l38 98H6z" fill="#0d6b4f"/><path d="M34.700 32h170.600l9.300 24H25.400zM15.700 81h208.600l9.700 25H6z" fill="#0f7759"/><g fill="none" stroke="#ffffff8c" stroke-width="1.500"><path d="M44 8h152l38 98H6zM25.400 56h189.200"/><ellipse cx="120" cy="56" rx="27" ry="11"/><path d="M89 8l-5 15h72l-5-15M73 106l7-23h80l7 23"/></g><g fill="#f4f8fb"><circle cx="120" cy="92" r="5"/><circle cx="72" cy="78" r="4.600"/><circle cx="100" cy="76" r="4.600"/><circle cx="142" cy="76" r="4.600"/><circle cx="168" cy="78" r="4.600"/><circle cx="82" cy="55" r="4.200"/><circle cx="160" cy="54" r="4.200"/></g><g class="t-trace" fill="none" stroke="#ffd60a" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M88 52c12-17 25-19 41-25"/><path d="m121.500 24 8.500 2.600-5 7.400"/></g><circle cx="136" cy="24" r="4.600" fill="#ffd60a"/></svg>`;
const chandail = (x, a, b, dos) => `<g transform="translate(${x} 27) scale(1.450)"><path d="M13 4 3 10l4 9 5-2v19h16V17l5 2 4-9-10-6c-2 4-12 4-14 0z" fill="${a}"/><path d="M3 10l4 9 3-1.200-4-9.600zM37 10l-4 9-3-1.200 4-9.600z" fill="${b}"/><text x="20" y="27" text-anchor="middle" fill="${b}" font-size="12" font-weight="700" font-family="Barlow Condensed,Arial Narrow,sans-serif">${dos}</text></g>`;
const DESSIN_LIGNE = `<svg class="t-dessin" viewBox="0 0 240 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h132l-24 110H0z" fill="#17479e"/><path d="M132 0h108v110H108z" fill="#a51f33"/><path d="M132 0h5l-24 110h-5z" fill="#fff"/>${chandail(58, '#f4f8fb', '#17479e', 10)}${chandail(124, '#f4f8fb', '#a51f33', 9)}</svg>`;
const PIED = '<p class="t-pied">Jeu non officiel, sans lien avec les clubs ni les ligues. Les notes des joueurs sont des estimations.</p>';
function accueil(ou = 'titre') {
  if (direct) cancelAnimationFrame(direct.image); direct = null; etat = null; emplacement = null; depart = ou; aEffacer = null;
  const parties = EMPLACEMENTS.map(resume); if (ou === 'nouvelle' && !EMPLACEMENTS.includes(brouillon.place)) brouillon.place = (parties.find(p => !p.t) || {}).n || null;
  if (ou === 'nouvelle' && !brouillon.place) { depart = 'solo'; }
  app.innerHTML = depart === 'titre' ? ecranTitre(parties) : depart === 'solo' ? ecranSolo(parties) : ecranNouvelle();
  caleFond();
}
function ecranTitre(parties) {
  const prises = parties.filter(p => p.t), d = prises.find(p => p.n === +(lire('active') || lire('derniere')) && !p.casse);
  return `<main class="ecran-t titre"><div class="t-gauche"><button class="bouton-rond son" data-musique aria-label="Musique">${icone('note')}</button><h1>Carrière<br>d'entraîneur</h1><p class="t-sous">Prends un club, compose ton équipe et gagne des titres.</p>
    ${EL ? EL.compte() : ''}
    ${d ? `<button class="t-reprendre" data-ouvrir="${d.n}">${maillot(d.clubs[0], 40)}<span><b>Reprendre</b><small>${h(d.clubs.map(c => c.nom).join(', '))}${d.date ? ', ' + h(d.date) : ''}</small></span></button>` : ''}
    </div><div class="t-choix">
    <button class="t-carte" data-solo>${DESSIN_SOLO}<span><b>Jeu solo</b><small>${prises.length ? `${prises.length} partie${prises.length > 1 ? 's' : ''} sur ${EMPLACEMENTS.length}` : 'Ta carrière, à ton rythme'}</small></span></button>
    <button class="t-carte" data-el="ouvrir">${DESSIN_LIGNE}<span><b>Jeu en ligne</b><small>Avec tes amis, chacun son club</small></span></button>
    <div id="ligne-etat">${EL ? EL.rappel() : ""}</div></div>${PIED}</main>`;
}
function ecranSolo(parties) {
  const der = +(lire('active') || lire('derniere'));
  return `<main class="ecran-t"><header class="t-haut"><button data-titre aria-label="Retour">${icone('retour')}</button><h1>Jeu solo</h1><button data-importer>Importer une partie</button></header>
    <div class="sauvs">${parties.map(p => !p.t ? `<div class="sauv vide"><button data-nouvelle="${p.n}"><i aria-hidden="true">+</i><b>Nouvelle partie</b><small>Emplacement ${p.n}</small></button></div>`
      : `<div class="sauv${p.n === der ? ' der' : ''}"${p.casse ? '' : ` style="--c1:${h(p.clubs[0].couleurs[0])};--c2:${h(p.clubs[0].couleurs[1])}"`}><button data-ouvrir="${p.n}">${p.casse ? `<b>Partie ${p.n}</b><small>Cette partie ne peut pas être lue.</small>` : `<span class="sauv-m">${p.clubs.slice(0, 4).map(c => maillot(c, p.clubs.length > 1 ? 34 : 56)).join('')}</span><b>${h(p.clubs.map(c => c.nom).join(', '))}</b><small>${h(p.noms.join(', '))}</small><small>Saison ${saisonTexte(p.saison)}${p.rang ? ', ' + p.rang : ''}</small>${p.date ? `<small>${h(p.date)}</small>` : ''}`}<span class="sauv-go">Jouer</span></button><button class="sauv-x" data-effacer="${p.n}">Supprimer</button></div>`).join('')}</div></main>`;
}
function ecranNouvelle() {
  const b = brouillon, c = M.champ(b.champ);
  return `<main class="ecran-t neuve"><header class="t-haut"><button data-solo aria-label="Retour">${icone('retour')}</button><h1>Nouvelle partie</h1><button class="fort" data-commencer ${b.clubs.every(Boolean) ? '' : 'disabled'}>${b.clubs.every(Boolean) ? 'Commencer' : 'Choisis un club'}</button></header>
  <div class="t-fiche pile">
    <div class="rang bas">${b.noms.map((n, i) => `<label>${b.noms.length > 1 ? 'Entraîneur ' + (i + 1) : 'Ton nom'}<input id="nom${i}" data-nom="${i}" value="${h(n)}" maxlength="24"></label>`).join('')}
      <label>Championnat<select id="champ">${options(LIGUES.map(x => [x.id, x.nom + ' (' + x.pays + ')']), b.champ)}</select></label>
      ${b.noms.length < 4 ? '<button data-plus>Ajouter un entraîneur</button>' : ''}${b.noms.length > 1 ? '<button data-moins>Retirer le dernier</button>' : ''}</div>
    ${b.noms.length > 1 ? `<p class="petit doux">Vous vous passez l'appareil dans la même partie. Touche un nom, puis son club.</p><div class="rang">${b.noms.map((n, i) => `<button data-actif="${i}" ${i === b.actif ? 'class="fort"' : ''}>${h(n)} : ${b.clubs[i] ? nomClub(b.clubs[i]) : 'à choisir'}</button>`).join('')}</div>` : ''}
    ${c.monte ? `<p>Le but est de monter en ${h(M.champ(c.monte).nom)}. Les 2 premiers montent, les 3 suivants jouent les barrages.</p>` : ''}
    <div class="clubs">${c.clubs.map(k => `<button data-club="${k.id}" aria-pressed="${b.clubs[b.actif] === k.id}" ${b.clubs.some((x, i) => x === k.id && i !== b.actif) ? 'disabled' : ''}>${maillot(k, 52)}<span>${h(k.nom)}</span>${k.verifie ? '' : '<span class="petit alerte">Effectif à vérifier</span>'}</button>`).join('')}</div></div></main>`;
}
function clicAccueil(t) {
  const b = brouillon, d = t.dataset;
  if ('fermer' in d) return fen.close();
  if (d.ouvrir) return ouvrir(+d.ouvrir, lire('partie-' + d.ouvrir));
  if ('importer' in d) return importer();
  if ('titre' in d || 'solo' in d) { accueil('solo' in d ? 'solo' : 'titre'); return scrollTo(0, 0); }
  if (d.nouvelle) { Object.assign(b, { noms: [b.noms[0]], clubs: [null], actif: 0, place: +d.nouvelle }); accueil('nouvelle'); return scrollTo(0, 0); }
  if (d.effacer) {
    if (aEffacer !== d.effacer) { app.querySelectorAll('.sauv-x').forEach(x => { x.textContent = 'Supprimer'; x.classList.remove('sur'); }); aEffacer = d.effacer; t.textContent = 'Toucher encore'; t.classList.add('sur'); return; }
    for (const k of ['active', 'derniere']) if (lire(k) === d.effacer) poser(k, null); poser('partie-' + d.effacer, null); poser('copie-' + d.effacer, null); accueil('solo'); return dire('Partie supprimée.');
  }
  if ('site' in d) { montrer(`<div class="pile"><h2>Jeu en ligne</h2><p>Les parties en ligne se jouent sur le site du jeu. Tes amis ouvrent le même lien, sans créer de compte.</p><p><a href="${SITE_EN_LIGNE}" target="_blank" rel="noopener">Ouvrir le site du jeu</a></p></div>`); return; }
  if ('plus' in d) { b.noms.push('Entraîneur ' + (b.noms.length + 1)); b.clubs.push(null); b.actif = b.noms.length - 1; }
  if ('moins' in d) { b.noms.pop(); b.clubs.pop(); b.actif = 0; }
  if (d.actif) b.actif = +d.actif;
  if (d.club) { b.clubs[b.actif] = d.club; const v = b.clubs.findIndex(x => !x); if (v >= 0) b.actif = v; }
  if ('commencer' in d) {
    const n = b.place; if (!n || lire('partie-' + n)) return accueil('solo');
    etat = M.nouvellePartie(b.noms.map((nom, i) => ({ nom: nom.trim() || 'Entraîneur ' + (i + 1), club: b.clubs[i] })), Math.floor(Math.random() * 2 ** 31)); K.suivre(etat);
    emplacement = n; moi = 0; page = 'accueil'; derniers = null; vue.comp = vue.club = vue.journee = null; b.place = null; poser('active', n); poser('derniere', n); sauver(); scrollTo(0, 0); return dessiner();
  }
  const y = scrollY; accueil('nouvelle'); scrollTo(0, y);
  if (d.club) $(`[data-club="${d.club}"]`)?.focus({ preventScroll: true });
}
function importer() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => { const n = EMPLACEMENTS.find(n => !lire('partie-' + n)); if (!n) return dire('Les cinq emplacements sont pris. Supprime d’abord une partie.'); if (!i.files[0]) return; const t = await i.files[0].text(); ouvrir(n, t); if (etat) sauver(); };
  i.click();
}
async function exporter() {
  const nom = 'carriere-foot-saison-' + etat.saison + '.json', data = JSON.stringify(etat);
  try {
    if (globalThis.claude?.use) { const d = await claude.use('downloads'); if (d) { await d.save({ filename: nom, data }); return; } throw 0; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = nom; a.click();
  } catch { dire('Le téléchargement n’a pas abouti.'); }
}

/* ----- Cadre du jeu : barre du haut, menu qui s'ouvre, sous-menu en icônes ----- */
// [page d'arrivée, nom, icône, [[page, nom, icône]]]. L'ordre des pages est celui des points de l'en-tête.
const RUBRIQUES = [
  ['accueil', 'Accueil', 'maison', [['accueil', 'Aperçu', 'maison'], ['avant', 'Avant-match', 'sifflet'], ['calendrier', 'Calendrier', 'agenda']]],
  ['effectif', 'Club', 'club', [['effectif', 'Équipe première', 'maillot'], ['reserve', 'Équipe réserve', 'maillot'], ['jeunes', 'Équipe de jeunes', 'jeunes'], ['tactique', 'Tactique', 'plan'], ['rapport', 'Rapport d’équipe', 'stats'], ['entrainement', 'Entraînement', 'chrono'], ['stages', 'Stages et amicaux', 'valise'], ['medical', 'Centre médical', 'soin'], ['dynamique', 'Vestiaire', 'groupe'], ['reglement', 'Règlement', 'sifflet'], ['plan', 'Plan à long terme', 'cible'], ['staff', 'Staff', 'casquette'], ['infra', 'Installations', 'stade'], ['musee', 'Musée du club', 'coupe']]],
  ['carriere', 'Entraîneur', 'joueur', [['carriere', 'Mon profil', 'joueur'], ['direction', 'Confiance et objectifs', 'pouce'], ['parcours', 'Mon historique', 'journal'], ['trophees', 'Trophées', 'etoile'], ['vacances', 'Vacances', 'valise']]],
  ['finances', 'Finances', 'argent', [['finances', 'Finances', 'argent'], ['maillots', 'Maillots et sponsors', 'crayon']]],
  ['marche', 'Transferts', 'echange', [['marche', 'Recherche', 'loupe'], ['suivis', 'Joueurs suivis', 'jumelles'], ['offres', 'Ventes et prêts', 'contrat'], ['agents', 'Agents', 'mallette'], ['mouvements', 'Mouvements', 'echange']]],
  ['champ', 'Monde', 'coupe', [['champ', 'Compétitions', 'liste'], ['comp', 'Compétition', 'coupe'], ['joueurs', 'Clubs', 'ecu'], ['selections', 'Sélections', 'echarpe']]],
  ['messages', 'Messages', 'bulle', [['messages', 'Messages', 'message'], ['equipe', 'À l’équipe', 'groupe'], ['medias', 'Médias', 'fil'], ['rumeurs', 'Rumeurs', 'porte']]],
  ['parties', 'Réglages', 'reglage', [['parties', 'Réglages', 'reglage']]],
];
// Ce que le menu montre en plus des pages : [nom, icône, attributs du bouton]. Tout ce qu'on peut ouvrir est écrit dans le menu.
const EN_PLUS = {
  effectif: () => [['Blessés et suspendus', 'soin', 'data-page="medical" data-vers="med:blessures"'], ['Statistiques', 'stats', 'data-page="rapport" data-vers="rap:stats"']],
  finances: () => [['Comptes', 'liste', 'data-page="finances" data-vers="fin:comptes"'], ['Billets et partenaire', 'contrat', 'data-page="finances" data-vers="fin:revenus"'], ['Budgets', 'cible', 'data-budgets']],
  champ: () => [...new Set([M.ligueDe(etat, monClub()), ...mesComps(), 'ucl', 'uel', 'uecl'])].map(k => [nomComp(k), 'coupe', `data-comp="${h(k)}"`]),
  parties: () => [['Comment jouer', 'liste', 'data-aide'], ['Musique', 'note', 'data-musique']],
};
let vuePage = ''; // l'écran déjà affiché : l'arrivée ne s'anime qu'en changeant d'écran
const icone = n => `<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const rubrique = () => RUBRIQUES.find(r => r[3].some(p => p[0] === ({ europe: 'comp', match: 'accueil' }[page] || page))) || null;
const titrePage = () => page === 'match' ? etat.termine ? 'Fin de saison' : 'Jour de match' : page === 'europe' ? nomComp(vue.comp || 'ucl') : page === 'comp' && vue.comp ? nomComp(vue.comp) : RUBRIQUES.flatMap(r => r[3]).find(p => p[0] === page)?.[1] || '';
const K = Carriere(M);
const G = M.gestion, monG = () => G.etatClub(etat, monClub()), eur = G.montant, monEffectif = () => M.effectif(etat, monClub());
/* Derbys : une à trois flammes selon l'importance du match, et le nom courant de la rencontre. */
const Der = G.derbys, flammes = f => `<span class="flammes" role="img" aria-label="${Der.FORCES[f]}" title="${Der.FORCES[f]}">${icone('flamme').repeat(f)}</span>`;
const etiqRival = D => D ? `<span class="rival-e">${flammes(D.f)}<b>${h(D.titre)}</b></span>` : '';
const bilanRival = b => `<span class="bilan-r">${b.l.length ? pastillesForme(b.l.map(x => x[0] > 0 ? 'g' : x[0] ? 'p' : 'n').slice(-5)) : ''}<span>${Der.direBilan(b)}</span></span>`;
const panneau = (titre, corps, plus = '', cls = '') => `<section class="panneau ${cls}"><header><h2>${titre}</h2>${plus}</header>${corps}</section>`;
const lien = (p, t) => `<button class="lien" data-page="${p}">${t}</button>`;
const jauge = (v, max = 100, bas = 40) => `<span class="barre large"><i class="${v / max * 100 < bas ? 'faible' : v / max * 100 < 65 ? 'moyen' : ''}" style="width:${Math.max(2, Math.min(100, v / max * 100))}%"></i></span>`;
const humeur = v => v >= 85 ? 'Excellent' : v >= 72 ? 'Bon' : v >= 58 ? 'Correct' : v >= 40 ? 'Moyen' : 'Mauvais';
const clHumeur = v => v >= 72 ? 'bien' : v >= 50 ? 'moy' : 'mal';
const etoiles = n => `<span class="etoiles" aria-label="${n} sur 5">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
const chiffre = (t, v, note = '') => `<div class="chiffre"><span>${t}</span><b>${v}</b>${note ? `<small>${note}</small>` : ''}</div>`;
const finContrat = n => 2026 + n;
const potTexte = j => { const [a, b] = G.fourchette(etat, monClub(), j); return a === b ? a : a + '-' + b; };
const noteMoy = id => { const n = etat.notes[id]; return n && n[1] ? (n[0] / n[1]).toFixed(2).replace('.', ',') : '–'; };

/* Le petit langage visuel commun : rond = note de base, hexagone = note effective, visage = moral. */
const cran = v => v >= 82 ? 'n5' : v >= 75 ? 'n4' : v >= 69 ? 'n3' : v >= 62 ? 'n2' : 'n1';
const rond = (v, cls = '') => `<b class="rond ${cran(v)} ${cls}">${v}</b>`;
const hexa = (v, base = v, cls = '') => `<b class="hexa ${v >= base ? 'h3' : v >= base - 4 ? 'h2' : 'h1'} ${cls}">${v}</b>`;
const visage = (v, cls = '') => `<svg class="visage ${clHumeur(v)} ${cls}" viewBox="0 0 24 24" role="img" aria-label="Moral ${humeur(v).toLowerCase()}"><circle cx="12" cy="12" r="10"/><path d="M8.500 9v1M15.500 9v1M7.500 ${v >= 72 ? '14c1.500 3.500 7.500 3.500 9 0' : v >= 50 ? '15h9' : '16.500c1.500-3 7.500-3 9 0'}"/></svg>`;
const COTE = {}; for (const c of 'GD') for (const id of (globalThis.COTES?.[c] || '').split(/\s+/)) COTE[id] = c;
const posteDe = j => { const c = COTE[j.id] || ''; return j.poste === 'G' ? 'G' : j.poste === 'D' ? 'D' + (c || 'C') : j.poste === 'M' ? 'M' + (c || 'C') : c ? 'A' + c : 'BU'; };
const NOMS_POSTES = { G: 'Gardien', DG: 'Latéral gauche', DD: 'Latéral droit', DC: 'Défenseur central', MG: 'Milieu gauche', MD: 'Milieu droit', MC: 'Milieu central', AG: 'Ailier gauche', AD: 'Ailier droit', BU: 'Attaquant' };
const court = j => { const n = j.nom.split(' '); return h(n.length > 1 ? n[0][0] + '. ' + n.slice(n.length > 2 && n[n.length - 2].length <= 3 ? -2 : -1).join(' ') : j.nom); };
// Même calcul que le moteur du match : condition et moral, plus la part de cohésion ajoutée à l'équipe.
function detailNote(j, p = j.poste) {
  const g = G.etatClub(etat, j.club), b = j.note - (j.poste === p ? 0 : p === 'G' || j.poste === 'G' ? 40 : 7), c = -b * .18 * (1 - M.forme(etat, j.id) / 100), m = (b + c) * (M.moral(etat, j.id) - 70) * .0006, k = g ? (g.cohesion - 60) * .012 : 0, e = M.motivation(etat, j);
  return { c, m, k, e, v: Math.round(b + c + m + k + e) };
}
const effective = (j, p) => detailNote(j, p).v;
const ecart = v => `<b class="ecart ${v > .04 ? 'bien' : v < -.04 ? 'mal' : 'doux'}">${v > .04 ? '+' : v < -.04 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',')}</b>`;
const absent = j => M.suspendu(etat, j.id) ? 'suspendu' : M.blesse(etat, j.id) ? 'blessé' : '';
function carteJ(j, attr, { p = j.poste, sigle = posteDe(j), cls = '', style = '', id = '' } = {}) {
  const f = M.forme(etat, j.id), g = G.etatClub(etat, j.club), a = absent(j);
  return `<button class="cj ${cls} ${a ? 'out' : ''}" ${attr} ${id ? `data-glisse="${h(id)}"` : ''} style="${style}" aria-label="${h(j.nom)}, ${sigle}, note ${j.note}, condition ${f} %${a ? ', ' + a : ''}"><span class="cj-h"><span class="cj-p">${image(j)}</span>${g?.capitaine === j.id ? '<i class="bras" title="Capitaine">C</i>' : ''}<span class="cj-v">${rond(j.note)}${hexa(effective(j, p), j.note)}<i class="sig p${p}">${sigle}</i></span>${a ? `<i class="croix">${a === 'blessé' ? '+' : '!'}</i>` : ''}</span><span class="cj-n">${court(j)}</span><span class="cj-l">${g ? `<i class="coh">${Math.round(g.cohesion)}</i>` : ''}<i class="p${p}">${sigle}</i>${visage(M.moral(etat, j.id))}</span><span class="barre"><i class="${f < 60 ? 'faible' : f < 80 ? 'moyen' : ''}" style="width:${f}%"></i></span></button>`;
}
/* Terrain en perspective. projeter() place aussi bien les lignes que les joueurs : largeur 0-100, profondeur 0-100. */
const projeter = (x, y) => [50 + (x - 50) / 50 * (48.500 - 12 * y / 100), 97 - 94 * y / 100].map(n => +n.toFixed(2));
const LIGNES = (() => {
  const t = l => 'M' + l.map(p => projeter(...p).join(' ')).join('L'), cercle = Array.from({ length: 33 }, (_, i) => [50 + 13 * Math.cos(i * Math.PI / 16), 50 + 9 * Math.sin(i * Math.PI / 16)]);
  const bandes = Array.from({ length: 12 }, (_, i) => `<path d="${t([[0, i * 100 / 12], [100, i * 100 / 12], [100, (i + 1) * 100 / 12], [0, (i + 1) * 100 / 12]])}Z" fill="${i % 2 ? '#1d6434' : '#24733d'}"/>`).join('');
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${t([[-2, -2], [102, -2], [102, 102], [-2, 102]])}Z" fill="#18502c"/>${bandes}<defs><linearGradient id="ombre-t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#031008" stop-opacity=".5"/><stop offset=".45" stop-color="#031008" stop-opacity=".06"/><stop offset="1" stop-color="#031008" stop-opacity=".22"/></linearGradient><radialGradient id="lum-t" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#d9ffd0" stop-opacity=".17"/><stop offset="1" stop-color="#d9ffd0" stop-opacity="0"/></radialGradient></defs><path d="${t([[-2, -2], [102, -2], [102, 102], [-2, 102]])}Z" fill="url(#lum-t)"/><path d="${t([[-2, -2], [102, -2], [102, 102], [-2, 102]])}Z" fill="url(#ombre-t)"/><path d="${[[[3, 2], [97, 2], [97, 98], [3, 98], [3, 2]], [[3, 50], [97, 50]], [[22, 2], [22, 17], [78, 17], [78, 2]], [[38, 2], [38, 7], [62, 7], [62, 2]], [[22, 98], [22, 83], [78, 83], [78, 98]], [[38, 98], [38, 93], [62, 93], [62, 98]], cercle].map(t).join('')}" fill="none" stroke="#e9f5e4b0" stroke-width="1.600" vector-effect="non-scaling-stroke"/></svg>`;
})();
const placeSur = (x, y) => { const [a, b] = projeter(x, 7 + y * .98); return `left:${a}%;top:${b}%`; };

const dateLe = (jour, o = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) => M.dateJour(etat, jour).toLocaleDateString('fr-FR', o);
const jourCourt = () => dateLe(etat.jour, { weekday: 'short', day: 'numeric', month: 'long', year: '2-digit' });
const mesMatchs = () => etat.termine ? [] : M.aJouer(etat);
let menuOuvert = false; const passe = [];
function aller(p, garder) { if (!garder && p !== page) { passe.push(page); if (passe.length > 30) passe.shift(); } page = p; menuOuvert = false; vue.choix = null; scrollTo(0, 0); }

/* le stade du fond commence sous l'en-tête et à droite du menu */
function caleFond() { const H = $('.haut') || $('.bandeau'), R = $('.rail'), v = R && R.offsetHeight > R.offsetWidth, s = document.documentElement.style; for (const [k, x] of [['--haut', H ? H.offsetHeight : 0], ['--cote', v ? R.offsetWidth : 0], ['--bas', R && !v ? R.offsetHeight : 0]]) s.setProperty(k, x + 'px'); }
addEventListener('resize', caleFond);
function dessiner() { dessinerPage(); caleFond(); renvois(); Gui.regarder(); }
// L'aide pas à pas (guides.js) : l'écran affiché, ou la fenêtre ouverte dessus.
const contexteAide = () => !etat || gala || parole || conf || course || menuOuvert ? null : fen.open ? $('.nego-f .nl', fen) ? 'nego' : $('.fiche', fen) ? mienne(M.joueur(etat, vue.fiche)?.club) ? 'fiche' : 'achat' : null : direct ? direct.finVu || direct.duel || direct.mi ? null : 'direct' : page === 'match' && (etat.termine || !$('[data-jouer]')) ? null : page;
const Gui = Guides.brancher({ h, lire, poser, fen, dire: t => dire(t), contexte: contexteAide,
  // Le match attend pendant l'explication.
  arreter: k => { if (k !== 'direct' || direct.pause) return false; direct.pause = true; majDirect(); return true; }, reprendre: () => { if (direct && !direct.finVu) { direct.pause = false; majDirect(); } }, ouvrirPage: k => { if (fen.open) fen.close(); if (page !== k) { aller(k); dessiner(); } }, redire: () => montrer(Gui.sommaire(page, EL?.actif() ? EL.aide(AIDE) : AIDE)) });
// Un écusson dessiné pour le jeu, aux couleurs du club : ce n'est pas le blason officiel.
const ecusson = c => `<svg class="ecusson" viewBox="0 0 24 28" aria-hidden="true"><path d="M2 3q10 3 20 0v12q0 8-10 12Q2 23 2 15z" fill="${h(c.couleurs[0])}"/><path d="M12 4.500q5 0 10-1.500v12q0 8-10 12z" fill="${h(c.couleurs[1] || '#ffffff')}"/><path d="M2 3q10 3 20 0v12q0 8-10 12Q2 23 2 15z" fill="none" stroke="#9db0c8" stroke-width="1.600"/></svg>`;
// Le volet à côté des icônes : tous les écrans du jeu, écrits et rangés. Il s'ouvre sur la rubrique touchée.
function voletMenu(c, ici, pastille) {
  return `<nav class="volet-menu" aria-label="Tous les écrans">${RUBRIQUES.map(x => `<section class="${menuOuvert === x[0] ? 'choisi' : ''}"><h2>${x[2] === 'club' ? ecusson(c) : icone(x[2])}${x[1]}</h2><div>${x[3].filter(p => p[0] !== 'comp').map(([k, n, i]) => `<button data-page="${k}" ${ici(k) ? 'aria-current="page"' : ''}>${icone(i)}<span>${n}</span>${pastille(k)}</button>`).join('')}${(EN_PLUS[x[0]]?.() || []).map(([n, i, a]) => `<button ${a}>${icone(i)}<span>${h(n)}</span></button>`).join('')}</div></section>`).join('')}</nav>`;
}
function dessinerPage() {
  if (!etat) return accueil();
  if (direct) return dessinerDirect();
  const c = M.club(monClub()), g = monG(), r = rubrique(), nl = g.messages.filter(m => !m.lu).length, jeu = mesMatchs(), monMatch = jeu.some(x => x.ligne.includes(monClub())), avantMatch = page === 'match' && monMatch, fin = etat.termine, P = r?.[3] || [], d = o => dateLe(etat.jour, o);
  const nf = G.medias.nouveaux(etat, monClub()); if (page === 'medias') G.medias.espace(etat, monClub()).vu = G.medias.espace(etat, monClub()).n;
  const ne = page === 'equipe' ? 0 : G.vestiaire.nouveaux(etat, monClub()); if (page === 'equipe') G.vestiaire.espace(etat, monClub()).vu = G.vestiaire.espace(etat, monClub()).n;
  const go = EL?.actif() ? EL.bouton() : page === 'vacances' && !fin ? `<button class="fort continuer" data-partir><b>Partir</b><span>en vacances</span></button>` : avantMatch || page === 'match' && (fin || jeu.length) ? '' : `<button class="fort continuer" data-continuer ${fin || jeu.length ? 'data-page="match"' : 'data-suite'}><b>Continuer</b><span>${fin ? 'Bilan de saison' : monMatch ? 'Jour de match' : jeu.length ? 'Autre entraîneur' : ''}</span></button>`;
  const pastille = (k, tout) => k === 'messages' && (tout ? nl + ne : nl) ? `<i class="pastille">${tout ? nl + ne : nl}</i>` : k === 'equipe' && ne ? `<i class="pastille">${ne}</i>` : ['offres', 'marche'].includes(k) && g.offres.length ? `<i class="pastille">${g.offres.length}</i>` : k === 'medias' && page !== k && nf ? `<i class="pastille">${nf > 9 ? '9+' : nf}</i>` : '', ici = k => page === k || k === 'comp' && page === 'europe';
  app.innerHTML = `<div class="jeu ${P.length > 1 ? 'avecmenu' : ''} ${menuOuvert ? 'ouvert' : ''} p-${page}" style="--club:${h(c.couleurs[0])};--club2:${h(c.couleurs[1] || c.couleurs[0])}">
  <nav class="rail" aria-label="Menu principal"><button class="rail-r" data-retour aria-label="Retour" ${passe.length || page !== 'accueil' ? '' : 'disabled'}>${icone('retour')}</button>${RUBRIQUES.map(x => `<button data-section="${x[0]}" ${menuOuvert === x[0] ? 'aria-expanded="true"' : ''} ${r === x ? 'aria-current="page"' : ''} aria-label="${x[1]}${x[0] === 'messages' && nl + ne ? `, ${nl + ne} non lu${nl + ne > 1 ? 's' : ''}` : ''}">${x[2] === 'club' ? ecusson(c) : icone(x[2])}<span>${x[1]}</span>${pastille(x[0], 1)}</button>`).join('')}</nav>${menuOuvert ? voletMenu(c, ici, pastille) : ''}
  <header class="haut"><button class="blason" data-page="accueil" aria-label="${h(c.nom)}, aperçu">${maillot(c, 34)}<span><b>${h(c.nom)}</b><i>${h(titrePage())}</i></span></button>${etat.entraineurs.length > 1 && !EL?.actif() ? `<label class="cote"><span class="cachee">Entraîneur</span><select id="moi">${options(etat.entraineurs.map((e, i) => [String(i), e.nom]), String(moi))}</select></label>` : ''}<div class="vide"></div>
    ${P.length > 1 && P.some(p => ici(p[0])) ? `<button class="pager" data-pager aria-label="Changer d’écran, ${P.findIndex(p => ici(p[0])) + 1} sur ${P.length}">${P.map(p => `<i class="${ici(p[0]) ? 'ici' : ''}"></i>`).join('')}</button>` : ''}
    <button class="bouton-rond plus son" data-musique aria-label="Musique">${icone('note')}</button><button class="bouton-rond aide" data-aide aria-label="Comment jouer">?</button><button class="bouton-rond plus" data-menu aria-expanded="${!!menuOuvert}" aria-label="Tout le menu">${icone('menu')}</button>
    <button class="caisse" data-page="finances" aria-label="Caisse du club ${eur(g.solde)}">${icone('argent')}<b class="${g.solde < 0 ? 'mal' : ''}">${eur(g.solde)}</b></button>
    <button class="datecase" data-page="calendrier" aria-label="${d()}, calendrier"><span>${d({ weekday: 'long' })}</span><b>${d({ day: 'numeric', month: 'short' })}</b><span>${d({ year: 'numeric' })}</span></button>${go}</header>
    ${menuOuvert ? '<div class="voile" data-menu></div>' : ''}${P.length > 1 ? `<nav class="sousmenu" aria-label="${r[1]}">${P.map(([k, n, i]) => `<button data-page="${k}" ${ici(k) ? 'aria-current="page"' : ''}>${icone(i)}<span>${n}</span>${pastille(k)}</button>`).join('')}</nav>` : ''}<main class="page ${glissee || (vuePage !== page ? 'arrive' : '')}">${(PAGES[page] || PAGES.accueil)()}</main></div>`; glissee = ''; vuePage = page;
  salonEnBas(); if (menuOuvert) { const v = $('.volet-menu'), z = $('.choisi', v); if (z) v.scrollTop = z.offsetTop - 6; }
  const s = $('.sousmenu'), q = s && $('[aria-current]', s); if (q && s.scrollWidth > s.clientWidth) s.scrollLeft = q.offsetLeft - (s.clientWidth - q.offsetWidth) / 2;
}
// Écran précédent ou suivant de la rubrique : points de l'en-tête, ou doigt qui glisse sur le côté.
let glissee = '';
function changerEcran(n) { const l = rubrique()?.[3] || [], i = l.findIndex(p => p[0] === (page === 'europe' ? 'comp' : page)), p = l[i + n]; if (i < 0 || !p) return; aller(p[0]); glissee = n > 0 ? 'versg' : 'versd'; dessiner(); }
const AIDE = `<h3>Comment jouer</h3><ol class="etapes"><li><b>Appuie sur Continuer.</b> Les jours défilent. Le jeu s’arrête tout seul quand tu as un match ou un message.</li><li><b>Le jour du match,</b> choisis Jouer le match pour le voir, ou Jeu rapide pour le résultat.</li><li><b>Les icônes du menu</b> ouvrent la liste de tous les écrans, rangés par sujet. Pour passer d’un écran à l’autre, glisse le doigt sur le côté, touche les points du haut ou le bouton aux trois traits.</li><li><b>Avant un match,</b> touche Changer l’équipe : touche un joueur du terrain puis son remplaçant, ou fais glisser une carte sur l’autre. Pendant le match, c’est pareil dans Changements.</li><li><b>Pour gérer un joueur,</b> ouvre sa fiche et touche Actions : réserve, listes de transferts et de prêts, contrat, départ.</li><li><b>Pour parler à un joueur,</b> touche Parler dans sa fiche ou dans Entraînement. Certains joueurs t’écrivent aussi : réponds-leur dans Messages.</li><li><b>Pour parler à toute l’équipe,</b> ouvre Messages, puis À l’équipe : félicite, calme, demande plus d’efforts ou choisis la compétition à jouer à fond. Les jours de match, tu peux aussi parler au vestiaire avant, à la pause et après, ou laisser ton adjoint le faire.</li><li><b>Dans Club, puis Vestiaire,</b> trois leaders ont chacun leur clan. Choisis ton capitaine, demande à un leader de motiver les siens ou de s’occuper d’un jeune.</li><li><b>En France, on monte et on descend.</b> Les couleurs du classement montrent les places de montée, de barrage et de descente entre la Ligue 1 et la Ligue 2.</li><li><b>Une flamme dans le calendrier</b> annonce un match contre un rival. Il compte plus pour les supporters et la direction. Dans les jours qui précèdent, choisis comment le préparer.</li><li><b>Avant et après les grands matchs,</b> les journalistes te posent deux ou trois questions. Tes réponses touchent les joueurs, les supporters, la direction et l’adversaire. Une promesse de victoire se paie si tu perds.</li><li><b>Pour motiver l’équipe,</b> promets une prime avant un grand match, ou pour un objectif de la saison dans Entraîneur, puis Confiance et objectifs. Le club ne la paie que si elle est gagnée.</li><li><b>Dans Club, puis Musée,</b> tu retrouves les vrais titres du club, ceux que tu gagnes, les records et le meilleur onze. Chaque saison, tu choisis une légende.</li><li><b>Dans Médias,</b> à côté de Messages, les supporters commentent ton équipe. Réponds-leur : ils te suivront, ou non. Tu y trouves aussi les rumeurs de tous les clubs.</li><li><b>Sur une carte,</b> le rond est la note de base et l’hexagone la note du jour. La barre est la condition physique, le visage le moral.</li><li><b>Pour recruter,</b> touche Transferts, puis cherche un joueur. Mets-toi d’accord avec son club, puis avec son agent.</li><li><b>Avec un agent,</b> tu règles le salaire, la durée, les primes et la clause de départ. Tu as quelques essais avant qu’il parte. Ton adjoint te donne son avis, et peut négocier pour toi.</li><li><b>Ta place se mérite.</b> Trop loin de l’objectif, la direction te donne quatre matchs pour réagir. Si tu fais du bon travail, d’autres clubs te veulent. Dans Confiance et objectifs, tu vois si ton poste est solide, et tu peux empêcher les renvois.</li><li><b>En fin de saison,</b> la soirée des trophées remet le Ballon d’or et rejoue les plus beaux buts. Tu peux la revoir dans Entraîneur, puis Trophées.</li></ol><p class="doux">Le reste (finances, entraînement, installations) tourne tout seul si tu n’y touches pas.</p>`;

/* ----- Les jours qui passent ----- */
const nomComp = M.nomComp, estBarrage = id => String(id).startsWith(Moteur.BARRAGE), jourMois = j => dateLe(j, { day: 'numeric', month: 'long' });
function agendaMoi(cid = monClub()) {
  const A = new Map();
  CRENEAUX.forEach((c, i) => { const x = M.matchsDuCreneau(etat, i).find(x => x.ligne[0] === cid || x.ligne[1] === cid); if (x) A.set(c.jour, { ...x, jour: c.jour }); });
  for (const n of Object.values(etat.nationales || {})) { const d = M.defCoupe(n.id); n.tours.forEach((t, i) => { const l = t.find(m => m[0] === cid || m[1] === cid), k = d.debut + i; if (l) A.set(Moteur.JOURS_COUPE[k], { ligne: l, competition: n.id, titre: d.nom + ', ' + Moteur.TOURS_COUPE[k].toLowerCase(), jour: Moteur.JOURS_COUPE[k] }); }); }
  for (const [id, b] of Object.entries(etat.barrages || {})) b.l.forEach((l, i) => { if (l[0] === cid || l[1] === cid) A.set(Moteur.JOURS_BARRAGES[i], { ligne: l, competition: id, titre: 'Barrages, ' + Moteur.TOURS_BARRAGES[i], jour: Moteur.JOURS_BARRAGES[i] }); });
  if (cid === monClub() && !etat.termine) for (const { m } of G.stages.tous(etat, cid)) A.set(m.j, { ligne: m.chez ? [cid, m.adv, m.x ?? null, m.y ?? null] : [m.adv, cid, m.y ?? null, m.x ?? null], competition: '', titre: 'Match amical', amical: 1, jour: m.j });
  return A;
}
const issue = (l, cid) => { if (l[2] === null) return ''; const i = l[0] === cid ? 0 : 1, a = l[2 + i], b = l[3 - i], t = Array.isArray(l[4]) ? l[4][i] - l[4][1 - i] : 0; return a > b || t > 0 ? 'g' : a < b || t < 0 ? 'p' : 'n'; };
function caseJour(j, x, cls = '') {
  const cid = monClub(), adv = x && M.club(x.ligne[0] === cid ? x.ligne[1] : x.ligne[0]), r = x && issue(x.ligne, cid), D = x && Der.entre(cid, adv.id);
  return `<div class="jourcase ${cls} ${D ? 'derby' : ''} ${j === etat.jour ? 'ici' : j < etat.jour ? 'fini' : ''} ${r ? 'r-' + r : ''}"><span class="num"><i>${dateLe(j, { weekday: 'short' })}</i> ${dateLe(j, { day: 'numeric' })}</span>${D ? `<i class="feu" title="${h(D.titre)}">${icone('flamme')}</i>` : ''}${x ? `<span class="rdv" title="${h(x.titre)}">${maillot(adv, 26)}<b>${h(adv.court || adv.nom)}</b><small>${r ? x.ligne[2] + ' - ' + x.ligne[3] : x.ligne[0] === cid ? 'Dom.' : 'Ext.'}</small><small class="comp">${x.amical ? 'Amical' : h(nomComp(x.competition))}</small></span>` : ''}</div>`;
}
function bandeJours(A = agendaMoi()) { return `<div class="bandejours">${[0, 1, 2, 3, 4, 5, 6].map(i => caseJour(etat.jour + i, A.get(etat.jour + i))).join('')}</div>`; }
let course = null;
function pasJour() {
  if (etat.termine) return 'fin';
  if (M.aJouer(etat).length) return 'match';
  const n = monG().nmsg || 0;
  if (M.matchsDuJour(etat).length) clore(); else M.passerJour(etat);
  return etat.termine ? 'fin' : etat.entraineurs.some(e => e.renvoi) ? 'renvoi' : monG().messages.some(m => m.n > n && !m.doux) ? 'message' : M.aJouer(etat).length ? 'match' : null;
}
function lancerJours() {
  if (course) { course.pas = 60; return; }
  if (lire('jours') === '0' || matchMedia('(prefers-reduced-motion: reduce)').matches) { let s; while (!(s = pasJour())); return arriver(s); }
  course = { pas: 330, A: agendaMoi() }; dessinerCourse(); course.t = setTimeout(tic, course.pas);
}
function dessinerCourse() {
  let d = $('#course'); if (!d) { d = document.createElement('div'); d.id = 'course'; document.body.append(d); }
  d.innerHTML = `<div class="course"><p>${dateLe(etat.jour)}</p>${bandeJours(course.A)}<div class="rang centre"><button data-plusvite>Plus vite</button><button data-stopjours>S’arrêter ici</button></div></div>`;
}
function tic() { const n = etat.creneau, s = pasJour(); if (s) return arriver(s); if (etat.creneau !== n) course.A = agendaMoi(); dessinerCourse(); course.t = setTimeout(tic, course.pas); }
function arriver(s) {
  if (course) clearTimeout(course.t); course = null; $('#course')?.remove(); sauver();
  if (s === 'message') { vue.msg = (monG().messages.find(m => !m.lu && !m.doux) || monG().messages.find(m => !m.lu))?.n; aller('messages'); lireMessage(vue.msg); }
  else if (s === 'match' || s === 'fin') { const l = M.aJouer(etat); if (s === 'match' && !l.some(x => x.ligne.includes(monClub()))) moi = etat.entraineurs.findIndex(e => l.some(r => r.ligne.includes(e.club))); aller('match'); }
  dessiner(); if (s !== 'match') feter();
}
// Termine les matchs du jour et garde les résultats à afficher.
function clore() {
  const l = M.matchsDuJour(etat), blocs = {}, j = etat.jour, moiC = M.ligueDe(etat, monClub()); M.finirJour(etat); K.suivre(etat);
  for (const x of l) (blocs[x.competition] ??= { nom: x.titre, l: [] }).l.push(x.ligne);
  const mien = b => b[1].l.some(m => mienne(m[0]) || mienne(m[1]));
  derniers = { titre: 'Résultats du ' + dateLe(j, { day: 'numeric', month: 'long' }), blocs: Object.entries(blocs).sort((a, b) => mien(b) - mien(a) || (b[0] === moiC) - (a[0] === moiC)).map(x => x[1]) };
}
// Après un match : au tour d'un autre entraîneur, sinon la journée se termine et on revient à l'aperçu.
function suite() {
  if (EL?.actif()) { aller(etat.termine ? 'match' : 'accueil', true); passe.length = 0; sauver(); return dessiner(); }
  const reste = M.aJouer(etat);
  if (reste.length) { moi = etat.entraineurs.findIndex(e => reste.some(r => r.ligne.includes(e.club))); page = 'match'; dire('Au tour de ' + etat.entraineurs[moi].nom + '.'); }
  else { if (M.matchsDuJour(etat).length) clore(); aller(etat.termine ? 'match' : 'accueil', true); passe.length = 0; }
  sauver(); scrollTo(0, 0); dessiner(); if (!reste.length) feter();
}
function pageCalendrier() {
  const A = agendaMoi(), d0 = M.dateJour(etat, etat.jour), k = vue.mois ?? 0, m = new Date(d0.getFullYear(), d0.getMonth() + k, 1), zero = M.dateJour(etat, 0), J = d => Math.round((d - zero) / 864e5), n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), vides = (m.getDay() + 6) % 7, l = [...A.values()].filter(x => x.jour >= etat.jour && x.ligne[2] === null).sort((a, b) => a.jour - b.jour).slice(0, 8);
  return `<div class="deuxtiers"><section class="panneau"><header><button data-mois="${k - 1}" aria-label="Mois précédent">${icone('retour')}</button><h2>${m.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2><button data-mois="${k + 1}" class="tourne" aria-label="Mois suivant">${icone('retour')}</button></header><div class="mois">${['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'].map(x => `<b>${x}</b>`).join('')}${'<span></span>'.repeat(vides)}${Array.from({ length: n }, (_, i) => { const j = J(new Date(m.getFullYear(), m.getMonth(), i + 1)); return caseJour(j, A.get(j)); }).join('')}</div></section>
  ${panneau('Prochains matchs', l.length ? `<div class="liste">${l.map(x => { const a = M.club(x.ligne[0] === monClub() ? x.ligne[1] : x.ligne[0]); return `<div>${maillot(a, 30)}<span class="corps"><b>${h(a.nom)}</b><br><span class="petit doux">${h(x.titre)}</span>${etiqRival(Der.entre(monClub(), a.id))}</span><span class="petit">${dateLe(x.jour, { day: 'numeric', month: 'short' })}<br>${x.ligne[0] === monClub() ? 'Domicile' : 'Extérieur'}</span></div>`; }).join('')}</div><p class="petit doux">Les tours de coupe apparaissent après chaque tirage.</p>` : `<p class="doux">${attenteBarrage() || 'Plus de match prévu cette saison.'}</p>`)}</div>`;
}

/* ----- Aperçu ----- */
function moyenneGroupe(l, f) { return l.length ? l.reduce((t, j) => t + f(j), 0) / l.length : 0; }
function vedettes() {
  const l = monEffectif(), max = f => l.filter(j => f(j) > 0).sort((a, b) => f(b) - f(a))[0], n = j => { const x = etat.notes[j.id]; return x && x[1] ? x[0] / x[1] : 0; }, b = M.buteurs(etat, x => x.club === monClub(), 1)[0];
  const r = [['En forme', max(n), j => `Note moyenne ${noteMoy(j.id)}`], ['Meilleur buteur', b && l.find(j => j.id === b.id), () => `${b.buts} but${b.buts > 1 ? 's' : ''}`], ['Joueur cadre', max(j => j.note), () => 'La meilleure note du groupe'], ['Grand espoir', max(j => j.age <= 21 ? j.pot : 0), j => `Potentiel ${potTexte(j)}`]];
  return r.filter((x, i) => x[1] && !r.slice(0, i).some(y => y[1] === x[1]));
}
// Un club qui joue les barrages peut attendre son adversaire quelques jours, sans match au calendrier.
function attenteBarrage(cid = monClub()) {
  const J = Moteur.JOURS_BARRAGES, dit = (qui, quand) => `Tu joues les barrages. Ton adversaire sera ${qui}, ${quand}.`;
  for (const b of Object.values(etat.barrages || {})) {
    if (b.trois === cid && b.l.length < 2) return dit(`le vainqueur de ${nomClub(b.l[0][0])} contre ${nomClub(b.l[0][1])}`, `le ${jourMois(J[1])} chez toi`);
    if (b.haut === cid && !b.bas) return dit('le vainqueur des deux premiers tours', `match aller le ${jourMois(J[2])}`);
    if (b.bas === cid && !b.haut) return dit('connu à la fin du championnat de l’autre division', `match aller le ${jourMois(J[2])} chez toi`);
  }
  return '';
}
function carteProchain(x) {
  if (!x) return panneau(etat.termine ? 'Saison terminée' : 'Prochain match', `<p>${etat.termine ? 'Appuie sur Continuer pour voir les champions et lancer la saison suivante.' : attenteBarrage() || 'Ton club n’a plus de match prévu cette saison.'}</p>`, '', 'b-match');
  const k = x.ligne.slice(0, 2).map(i => M.club(i)), chez = k[0].id === monClub(), dans = x.jour - etat.jour;
  return `<section class="panneau b-match duelfond" style="--a:${k[0].couleurs[0]};--a2:${k[0].couleurs[1]};--b:${k[1].couleurs[0]};--b2:${k[1].couleurs[1]}"><div class="duelclubs">${k.map((c, i) => `<div class="camp">${maillot(c, 68)}<h2>${h(c.nom)}</h2></div>${i ? '' : `<div class="forces">${rond(Math.round(M.force(etat, k[0].id)), 'grand')}<span>contre</span>${rond(Math.round(M.force(etat, k[1].id)), 'grand')}</div>`}`).join('')}</div>
    <div class="acces"><button data-page="avant">${icone('sifflet')}Avant-match</button><button data-page="tactique">${icone('plan')}Tactique</button></div>
    <div class="infos">${etiqRival(Der.entre(k[0].id, k[1].id))}<span>${icone('agenda')}<b>${dateLe(x.jour, { weekday: 'long', day: 'numeric', month: 'long' })}</b> ${dans <= 0 ? 'Aujourd’hui' : dans === 1 ? 'Demain' : `Dans ${dans} jours`}</span><span>${icone('coupe')}${h(x.titre)}</span><span>${icone('stade')}${k[0].stade ? h(k[0].stade) : chez ? 'À domicile' : 'À l’extérieur'}</span></div></section>`;
}
function statutComp(id, cid = monClub()) {
  if (M.champ(id)) { const l = M.classement(etat, id), i = l.findIndex(x => x.club === cid); return i < 0 ? `En tête : ${nomClub(l[0].club)}` : l[i].j ? `${i + 1}${i ? 'e' : 'er'}, ${l[i].pts} point${l[i].pts > 1 ? 's' : ''}` : 'Pas encore commencé'; }
  if (estBarrage(id)) { const b = etat.barrages?.[id]; return !G.divisions.ouvert(etat) ? 'Commence la saison prochaine' : !b ? 'À partir du ' + jourMois(Moteur.JOURS_BARRAGES[0]) : b.gagnant === cid ? b.haut === cid ? 'Tu restes en ' + nomComp(M.champ(id.slice(4)).monte) : 'Montée gagnée !' : b.gagnant ? 'Vainqueur : ' + nomClub(b.gagnant) : enBarrage(b, cid) && b.l.slice(0, b.n).some(l => issue(l, cid) === 'p') && b.bas !== cid && b.haut !== cid ? 'Éliminé' : `${majus(Moteur.TOURS_BARRAGES[b.n])} le ${jourMois(Moteur.JOURS_BARRAGES[b.n])}`; }
  const n = etat.nationales?.[id], c = etat.coupes?.[id];
  if (n) { const T = Moteur.TOURS_COUPE, d = M.defCoupe(id).debut, k = n.tours.length - 1, dans = n.tours[k].some(m => m[0] === cid || m[1] === cid), en = n.tours[0].some(m => m[0] === cid || m[1] === cid); return n.vainqueur ? n.vainqueur === cid ? 'Vainqueur !' : 'Vainqueur : ' + nomClub(n.vainqueur) : en && !dans ? 'Éliminé' : `${T[d + k]} le ${dateLe(Moteur.JOURS_COUPE[d + k], { day: 'numeric', month: 'long' })}`; }
  if (c) { if (c.vainqueur) return c.vainqueur === cid ? 'Vainqueur !' : 'Vainqueur : ' + nomClub(c.vainqueur); if (!c.tours.length) { const l = M.classementCoupe(c), i = l.findIndex(x => x.club === cid); return i < 0 ? 'Phase de ligue' : `Phase de ligue, ${i + 1}${i ? 'e' : 'er'}`; } const t = c.tours[c.tours.length - 1], dans = t.some(d => d.m[0].slice(0, 2).includes(cid)); return c.clubs.includes(cid) && !dans && c.tours.length > 1 ? 'Éliminé' : TOURS[c.tours.length]; }
  return 'Commence la saison prochaine';
}
const enBarrage = (b, cid) => b.trois === cid || b.haut === cid || b.l.some(l => l[0] === cid || l[1] === cid);
const mesComps = (cid = monClub()) => [M.ligueDe(etat, cid), ...Object.keys(etat.barrages || {}).filter(k => enBarrage(etat.barrages[k], cid)), ...Object.keys(etat.nationales || {}).filter(k => etat.nationales[k].tours[0].some(m => m[0] === cid || m[1] === cid)), ...Object.keys(etat.coupes || {}).filter(k => etat.coupes[k].clubs.includes(cid))];
function pageAccueil() {
  const g = monG(), cid = monClub(), l = monEffectif(), abs = l.filter(absent), x = etat.termine ? null : M.prochainMatch(etat, cid), e = coach(), k = K.niveau(etat, e), nl = g.messages.filter(m => !m.lu).length, pts = K.points(etat, e), nf = Med.nouveaux(etat, cid);
  const libres = 2 + g.infra.recrutement - g.missions.length, murs = g.jeunes.filter(j => j.r >= 62).length, v = vedettes(), iv = Math.min(vue.vedette || 0, Math.max(0, v.length - 1)), star = v[iv], niveaux = Object.values(g.infra), nm = niveaux.reduce((a, b) => a + b, 0) / niveaux.length;
  const jour = M.aJouer(etat).find(x => x.ligne.includes(cid)), cp = jour && Pr.mode(etat, cid) === 'moi' && Pr.avant(etat, cid, jour), ne = Ves.nouveaux(etat, cid), av = Ves.conseil(etat, cid), derby = Der.possible(etat, cid), pv = Prm.mode(etat, cid) === 'moi' && Prm.possible(etat, cid), lettres = g.messages.filter(m => !m.clause && aRepondre(m)), paye = g.messages.find(m => m.clause && aRepondre(m)), taches = [Sta.aJouer(etat, cid) && ['stages', 'sifflet', 'Match amical aujourd’hui', 1], Sta.ouverte(etat, cid) && !Sta.adjoint(etat, cid) && ['stages', 'valise', Sta.ouverte(etat, cid) === 'ete' ? 'Préparer le stage d’été' : 'Préparer le stage d’hiver', 1], Sel.aJouer(etat, e) && ['selections', 'echarpe', 'Match de ta sélection', 1], g.ult && ['direction', 'sifflet', `Ultimatum : ${Math.max(0, g.ult.but - g.ult.pts)} points à prendre`, g.ult.n], g.courtise && ['@offre', 'contrat', 'Un club te veut', 1], paye && ['messages', 'mallette', 'Clause payée !', 1, paye.n], derby && ['@derby', 'flamme', `Préparer ${derby.nom ? derby.le : 'le match'}`, 1], pv && pv.p >= 4.5 && ['@prime', 'argent', 'Promettre une prime', 1], lettres.length && ['messages', 'bulle', lettres.length > 1 ? 'Réponses à donner' : lettres[0].agent ? 'Un agent attend ta réponse' : lettres[0].regle ? 'Une faute à régler' : 'Un joueur attend ta réponse', lettres.length, lettres[0].n], cp && !cp.fait && ['match', 'micro', 'Conférence de presse', 1], (ne || av.k) && ['equipe', 'groupe', ne ? 'Messages de l’équipe' : 'Écrire à l’équipe', ne], g.offresSponsor.length && ['maillots', 'contrat', 'Choisir un partenaire', g.offresSponsor.length], g.offres.length && ['offres', 'echange', g.offres.length > 1 ? 'Offres de transfert' : 'Offre de transfert', g.offres.length], pts && ['carriere', 'etoile', 'Points à placer', pts], abs.length && ['medical', 'soin', 'Joueurs absents', abs.length], ['suivis', 'jumelles', libres > 0 ? 'Envoyer un recruteur' : 'Recruteurs en mission', 0], ['jeunes', 'jeunes', 'Équipe de jeunes', murs], ['entrainement', 'chrono', 'Entraînement', 0], etat.jour < 40 && !G.maillots.presente(etat, cid) && ['maillots', 'crayon', 'Dessiner le maillot', 0]].filter(Boolean);
  return `${EL ? EL.actif() ? EL.etatJoueurs() : EL.rappel() : ''}<div class="taches" aria-label="Tâches">${taches.map(t => `<button ${t[0] === '@offre' ? 'data-voiroffre' : t[0] === '@derby' ? 'data-derby' : t[0] === '@prime' ? 'data-prime' : t[4] ? `data-message="${t[4]}"` : `data-page="${t[0]}"`}>${icone(t[1])}<span>${t[2]}</span>${t[3] ? `<i class="pastille">${t[3]}</i>` : ''}</button>`).join('')}</div>
  ${etat.saison === 1 && etat.jour < 0 ? `<section class="panneau guide"><p>${EL?.actif() ? "<b>Règle ton équipe, puis appuie sur Je suis prêt.</b> Les jours passent jusqu’au prochain match quand tous les joueurs sont prêts." : "<b>Pour commencer, appuie sur Continuer.</b> Les jours avancent et le jeu s’arrête quand tu as un match ou un message."}</p><button data-aide>Comment jouer</button></section>` : ''}
  <div class="bord">
  ${carteProchain(x)}
  ${panneau('Les prochains jours', bandeJours(), lien('calendrier', 'Calendrier'), 'b-jours')}
  ${panneau(`Messages${nl ? ` <i class="pastille">${nl}</i>` : ''}`, `<div class="courrier">${g.messages.slice(0, 5).map(m => `<button data-message="${m.n}" class="${m.lu ? '' : 'neuf'}">${h(m.titre)}</button>`).join('') || '<p class="doux">Rien de nouveau.</p>'}</div>`, lien('messages', 'Tout voir'), 'b-messages')}
  ${panneau('Manager', `<div class="grade"><b class="anneau">${k.niv}</b><div><b>${h(e.nom)}</b><span class="petit doux">${k.nom}</span><span class="barre large"><i style="width:${k.reste / 40 * 100}%"></i></span></div></div><div class="mesures"><div>Direction ${jauge(g.confiance)}</div><div>Supporters ${jauge(g.supporters)}</div></div><p class="petit doux">Objectif : ${G.but(etat, cid)}.</p>`, lien('carriere', pts ? `${pts} point${pts > 1 ? 's' : ''} à placer` : 'Mes qualités'), 'b-coach')}
  ${panneau(`Médias${nf ? ` <i class="pastille">${nf > 9 ? '9+' : nf}</i>` : ''}`, `<div class="apercu-m">${Med.espace(etat, cid).l.slice(0, 3).map(p => { const a = Med.auteur(p.a); return `<button data-lirepost="${p.n}">${avatar(a)}<span><b>${h(a.nom)}</b> ${h(p.t)}</span></button>`; }).join('') || '<p class="doux">Les supporters réagiront après ton premier match.</p>'}</div>`, lien('medias', 'Tout voir'), 'b-medias')}
  ${panneau('Compétitions', `<div class="comps">${mesComps().map(id => `<button data-comp="${id}"><b>${h(nomComp(id))}${g.cap?.k === id ? '<i class="prio">Priorité</i>' : ''}</b><span>${statutComp(id)}</span></button>`).join('')}</div>`, lien('champ', 'Toutes'), 'b-comps')}
  ${star ? `<section class="panneau b-vedette"><header><h2>${star[0]}</h2><div class="points">${v.map((q, i) => `<button data-vedette="${i}" aria-label="${q[0]}" aria-pressed="${i === iv}"></button>`).join('')}</div></header><button class="star" data-fiche="${h(star[1].id)}"><span class="buste" style="--c1:${sombre(M.club(cid).couleurs)}">${image(star[1])}</span><span class="qui"><b>${h(star[1].nom)}</b><span>${star[2](star[1])}</span><span class="faits"><span>${star[1].age} ans</span><span>${NOMS_POSTES[posteDe(star[1])]}</span></span></span>${rond(star[1].note, 'grand')}</button>${photoDe(star[1]) ? credit(star[1]) : ''}</section>` : ''}
  ${panneau('Classement', tableau(M.ligueDe(etat, cid), cid), `<button class="lien" data-comp="${M.ligueDe(etat, cid)}">Complet</button>`, 'b-table')}
  ${panneau('Transferts', etat.mouvements.length ? listeFlux(etat.mouvements.slice(0, 4)) : '<p class="doux">Aucun mouvement pour le moment.</p>', lien('mouvements', 'Tout voir'), 'b-transferts')}
  ${panneau('Installations', `<div class="lieux"><div>${icone('stade')}<b>${g.capacite.toLocaleString('fr-FR')}</b><span>places</span></div><div>${cadran(nm / 5, nm.toFixed(1).replace('.', ','))}<span>niveau moyen sur 5</span></div></div>${g.travaux.length ? `<p class="petit">${g.travaux.length} chantier${g.travaux.length > 1 ? 's' : ''} en cours</p>` : ''}`, lien('infra', 'Voir le plan'), 'b-lieux')}
  ${derniers ? panneau(h(derniers.titre), derniers.blocs.slice(0, 1).map(b => `<h3>${h(b.nom)}</h3>${b.l.map(m => resultat(m)).join('')}`).join(''), '', 'b-resultats') : ''}</div>`;
}
const cadran = (p, t) => `<svg viewBox="0 0 80 50" class="cadran" aria-hidden="true"><path d="M8 44a32 32 0 0 1 64 0" pathLength="100"/><path class="plein ${p < .35 ? 'bas' : p < .6 ? 'mid' : ''}" d="M8 44a32 32 0 0 1 64 0" pathLength="100" style="stroke-dasharray:${Math.max(.01, Math.min(1, p)) * 100} 100"/><text x="40" y="43">${t}</text></svg>`;
const listeFlux = l => `<div class="flux">${l.map(m => { const c = M.club(m.vers), j = M.joueur(etat, m.id); return `<div class="${mienne(m.de) || mienne(m.vers) ? 'moi' : ''}">${j ? `<button class="lien" data-fiche="${h(m.id)}">${h(m.nom)}</button>` : `<span>${h(m.nom)}</span>`}<span class="cache">${m.de ? nomClub(m.de) : ''}</span>${icone('fleche')}${c ? `${maillot(c, 20)}<span>${h(c.court || c.nom)}</span>` : '<span></span><span>Parti</span>'}<b>${typeof m.prix === 'number' ? m.prix ? eur(m.prix) : 'Libre' : h(m.prix)}</b></div>`; }).join('')}</div>`;
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

/* ----- Messages : liste à gauche, lecture à droite ----- */
const TYPES = { club: 'Club', transfert: 'Transferts', medical: 'Médical', jeunes: 'Jeunes', recrutement: 'Observation', vestiaire: 'Vestiaire', joueur: 'Joueurs' };
const aRepondre = m => m.agent ? G.agents.valable(etat, monClub(), m) : m.clause ? monG().paye?.id === m.fiche : m.clan ? G.clans.valable(etat, monClub(), m) : m.regle ? G.amendes.valable(etat, monClub(), m) : m.lettre && !m.rep && M.joueur(etat, m.fiche)?.club === monClub();
const dateMessage = m => { const s = etat.saison; if (m.j === undefined) return s === m.s ? date(m.c) : 'Saison ' + saisonTexte(m.s); return M.dateJour({ saison: m.s }, m.j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); };
// Une histoire de vestiaire : les joueurs dont on parle, à côté du message.
const concernes = q => `<div class="pile serre"><div class="liste">${[q.x, q.y, ...(q.ids || [])].map(id => id && M.joueur(etat, id)).filter(j => j?.club === monClub()).map(j => `<button data-fiche="${h(j.id)}"><span class="mini">${image(j)}</span><span class="corps"><b>${h(j.nom)}</b><br><span class="petit doux">${h(placeVestiaire(j))}</span></span>${visage(M.moral(etat, j.id))}</button>`).join('')}</div><button data-page="dynamique">Voir le vestiaire</button></div>`;
function lireMessage(n) { const m = monG().messages.find(m => m.n === n); if (m) { m.lu = 1; vue.msg = n; } return m; }
function pageMessages() {
  const g = monG(), t = vue.typeMsg || '', l = g.messages.filter(m => !t || m.type === t), m = l.find(m => m.n === vue.msg) || l[0]; let d0 = '';
  const j = m?.fiche && M.joueur(etat, m.fiche), i = j ? g.offres.findIndex(o => o.id === j.id && (!m.offre || o.club === m.offre)) : -1, o = g.offres[i];
  const Q = m?.clan || m?.agent || m?.regle, L = m?.lettre || Q, R = m?.agent ? Agt.reponsesDe(m) : m?.regle ? aRepondre(m) && Amd.reponsesDe(etat, monClub(), m.regle) : Q ? aRepondre(m) && Cla.reponsesDe(etat, monClub(), Q) : L && G.discussions.reponsesDe(L), dit = m?.agent ? !m.oubli && R.find(x => x[0] === m.rep) : Q ? m.dit && [0, m.dit] : L && R.find(x => x[0] === m.rep), chez = j?.club === monClub();
  const boutons = m ? [L && aRepondre(m) && R.map(([k, n, s]) => `<button class="${classeTon(s)}" data-repondre="${m.n}" data-cle="${k}">${h(n)}</button>`).join(''), m.sujet && chez && `<button class="fort" data-causer="${h(j.id)}" data-sujet="${m.sujet}">Lui parler</button>`, o && `<button class="fort" data-accepter="${i}">${o.pret ? 'Accepter le prêt' : 'Accepter ' + eur(o.prix)}</button><button data-negocier="${i}">Demander plus</button><button data-refuser="${i}">Refuser</button>`, m.emploi && (g.courtise ? '<button class="fort" data-voiroffre>Voir l’offre</button>' : '<span class="petit doux">Cette offre n’est plus valable.</span>'), m.brassard && '<button class="fort" data-capitaine>Choisir le capitaine</button>', m.clause && aRepondre(m) && `<button class="fort" data-nego="${h(m.fiche)}">Le retenir</button><button data-clausepartir>Le laisser partir</button>`, m.derby && Der.possible(etat, monClub())?.cle === m.derby && '<button class="fort" data-derby>Préparer le match</button>', m.prime && Prm.possible(etat, monClub())?.cle === m.prime && '<button class="fort" data-prime>Promettre une prime</button>', m.tirage && `<button class="fort" data-tirage="${m.tirage.join()}">Voir le tirage</button>`, !o && m.comp && `<button class="fort" data-comp="${m.comp}">Voir la compétition</button>`, !o && !m.comp && m.page && `<button class="fort" data-page="${m.page}" ${m.musee ? `data-musee="${m.musee}"` : ''}>Ouvrir : ${(RUBRIQUES.flatMap(r => r[3]).find(p => p[0] === m.page) || [0, 'voir'])[1].toLowerCase()}</button>`, j && !L && `<button data-fiche="${h(j.id)}">Fiche du joueur</button>`].filter(Boolean).join('') : '';
  return `<div class="courriers"><div class="pile serre"><div class="rang serre"><select id="typemsg" aria-label="Type de messages">${options([['', 'Tous'], ...Object.entries(TYPES)], t)}</select><button data-toutlu>Tout lu</button></div><div class="panneau boite">${l.map(x => { const d = dateMessage(x), s = d === d0 ? '' : `<h3>${d}</h3>`; d0 = d; return `${s}<button data-message="${x.n}" class="${x.lu ? '' : 'neuf'}" ${x === m ? 'aria-current="true"' : ''}>${h(x.titre)}${aRepondre(x) ? '<i class="arep">À répondre</i>' : ''}</button>`; }).join('') || '<p class="doux">Rien ici.</p>'}</div></div>
  <section class="panneau lecture">${m ? `<header><div><h2>${h(m.titre)}</h2><p class="date">${dateMessage(m)}</p></div><button class="bouton-rond" data-jeter="${m.n}" aria-label="Supprimer ce message">${icone('poubelle')}</button></header>${L ? `<div class="corpsmsg lettre"><div class="echange"><p class="bulle lui">${m.par ? `<b>${h(m.par)}</b>` : ''}${h(m.texte)}</p>${dit ? `<p class="bulle moi">${h(dit[1])}</p>` : ''}${m.retour ? `<div class="suite">${m.retour.map(t => `<p>${h(t)}</p>`).join('')}${listeEffets(m.effets)}</div>` : ''}${boutons ? `<div class="reponses">${boutons}</div>` : ''}</div>${m.agent ? j ? `<div class="pile serre">${carteId(j)}<button data-fiche="${h(j.id)}">Voir sa fiche</button></div>` : '' : m.regle ? j ? `<div class="pile serre">${carteId(j)}<button data-page="reglement">Voir le règlement</button></div>` : '' : Q ? concernes(Q) : chez ? `<div class="pile serre">${carteCauserie(j)}<button data-fiche="${h(j.id)}">Voir sa fiche</button></div>` : '<p class="doux">Il n’est plus au club.</p>'}</div>` : `<div class="corpsmsg"><div class="pile"><p>${h(m.texte)}</p>${o ? alerteRival(o, j) : ''}${j && boutons ? `<div class="rang serre">${boutons}</div>` : ''}</div>${j ? carteId(j) : ''}</div>${!j && boutons ? `<div class="rang serre pied">${boutons}</div>` : ''}`}` : '<p class="doux">Aucun message.</p>'}</section></div>`;
}

/* ----- Écrire à toute l'équipe : le groupe à gauche, ce que tu peux dire à droite ----- */
const Ves = G.vestiaire;
const jourMot = m => m.s === etat.saison && etat.jour - m.j < 2 ? etat.jour - m.j ? 'Hier' : 'Aujourd’hui' : M.dateJour({ saison: m.s }, m.j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
function salon() {
  const l = Ves.espace(etat, monClub()).l, dernier = l.findLast(m => m.k); let d0 = '';
  return l.map(m => { const d = jourMot(m), s = d === d0 ? '' : `<h3>${d}</h3>`, neuf = m.n === vue.anim; d0 = d; let i = 0;
    return `${s}<div class="mots ${neuf ? 'frais' : ''}">${m.t ? `<p class="bulle moi">${insec(m.t)}</p>` : ''}${m.r.map(([id, nom, t]) => { const j = M.joueur(etat, id); return `<div class="mot" style="--i:${++i}"><button data-fiche="${h(id)}" ${j ? '' : 'disabled'} aria-label="Fiche de ${h(nom)}">${image(j || { id })}</button><p class="bulle lui"><b>${h(nom)}</b>${insec(t)}</p></div>`; }).join('')}${m === dernier && m.e ? `<div class="bilan-m" style="--i:${++i}">${listeEffets(m.e)}</div>` : ''}</div>`; }).join('');
}
// Le fil s'ouvre sur le dernier message. Après un envoi, il part de ta phrase puis descend avec les réponses.
function salonEnBas() {
  const f = $('.salon'); if (!f) return; const n = $('.frais', f), pas = matchMedia('(prefers-reduced-motion:reduce)').matches; vue.anim = 0; f.scrollTop = f.scrollHeight; if (!n || pas) return;
  f.scrollTop = n.offsetTop - f.offsetTop - 6; setTimeout(() => { if (f.isConnected) f.scrollTo({ top: f.scrollHeight, behavior: 'smooth' }); }, n.children.length * 550);
}
function pageEquipe() {
  const cid = monClub(), g = monG(), q = vue.eq?.cid === cid ? vue.eq : null, l = monEffectif(), mo = moyenneGroupe(l, j => M.moral(etat, j.id)), T = Ves.types(etat, cid), P = Ves.priorites(etat, cid), cap = g.cap, E = Ves.espace(etat, cid), vus = [...new Set(E.l.flatMap(m => m.r.map(r => r[0])))].map(id => M.joueur(etat, id));
  const tete = (t, plus = '') => `<header><button class="bouton-rond" data-eqretour aria-label="Retour">${icone('retour')}</button><h2>${t}</h2>${plus}</header>`, dit = (a, seul) => `<p class="avis-a"><b>${h(a.nom)}${seul ? '\u00a0:' : ''}</b> ${insec(a.t)}</p>`; let corps;
  if (q?.k === 'priorite' && q.c) corps = `${tete(h(nomComp(q.c)))}<div class="phrases">${[2, 1].map(f => `<button data-capfixer="${f}" ><b>${insec(Ves.phraseCap(q.c, f))}</b><small>${Ves.resumeCap(q.c, f).map(e => h(e[1])).join(' ')}</small></button>`).join('')}</div>`;
  else if (q?.k === 'priorite') corps = `${tete('Fixer une priorité')}${P.length > 1 ? `<div class="phrases">${P.map(p => `<button data-capcomp="${p.k}" ${cap?.k === p.k ? 'aria-pressed="true"' : ''}><b>${h(p.nom)}${cap?.k === p.k ? '<i class="prio">Priorité</i>' : ''}</b><small>${h(p.avis)}</small></button>`).join('')}${cap ? '<button data-capfixer="0"><b>On joue tout à fond</b><small>Plus de priorité : la même envie partout.</small></button>' : ''}</div>` : '<p class="doux">Il ne reste qu’une compétition : tout le groupe est déjà concentré dessus.</p>'}`;
  else if (q) { const a = Ves.avis(etat, cid, q.k); corps = `${tete(T.find(t => t.k === q.k).nom)}${dit(a)}<div class="phrases">${Ves.choix(etat, cid, q.k).map(x => `<button data-envoyer="${x.cle}" class="${classeTon(x.s)}"><b>${insec(x.t)}</b>${x.prix || x.cle === a.cle ? `<small>${x.prix ? 'Coûte ' + eur(x.prix) : ''}${x.cle === a.cle ? '<em>Conseillé</em>' : ''}</small>` : ''}</button>`).join('')}</div>`; }
  else { const a = Ves.conseil(etat, cid); corps = `<button class="cap-l" data-equipe="priorite" ${T[0].ok && P.length > 1 ? '' : 'disabled'}>${icone('cible')}<span><b>${cap ? 'Priorité : ' + h(nomComp(cap.k)) : 'Aucune priorité'}</b><small>${cap ? P.length > 1 ? (cap.f === 2 ? 'L’équipe met tout dessus.' : 'Sans lâcher le reste.') : 'C’est votre dernière compétition.' : P.length > 1 ? 'L’équipe joue tout avec la même envie.' : 'Il ne reste qu’une compétition.'}</small></span>${P.length > 1 ? `<i>${T[0].ok ? cap ? 'Changer' : 'Choisir' : h(T[0].raison)}</i>` : ''}</button>${dit(a, 1)}<div class="types-m">${T.slice(1).map(t => `<button data-equipe="${t.k}" ${t.ok ? '' : 'disabled'} class="${a.k === t.k ? 'demande' : ''}">${icone(t.icone)}<span><b>${t.nom}</b>${t.ok ? a.k === t.k ? '<small>Conseillé aujourd’hui</small>' : '' : `<small>${h(t.raison)}</small>`}</span></button>`).join('')}</div>`; }
  return `<div class="equipe"><section class="panneau salon-p"><header><h2>Le groupe de l’équipe</h2><span class="petit ${clHumeur(mo)}">${visage(mo)} Moral ${humeur(mo).toLowerCase()}</span></header><div class="salon" role="log" aria-label="Messages de l’équipe">${salon()}</div>${creditsPhotos(vus)}</section><section class="panneau ecrire">${corps}</section></div>`;
}

/* ----- Médias : fil des supporters, rumeurs de tous les clubs, comptes qui te suivent ----- */
const Med = G.medias, ilya = (s, j) => { const d = s === etat.saison ? etat.jour - j : 99; return d <= 0 ? 'Aujourd’hui' : d === 1 ? 'Hier' : d < 7 ? `Il y a ${d} jours` : M.dateJour({ saison: s }, j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
const bref = cid => h(Med.nomme(cid).replace(/^(le |la |l’)/, ''));
const puces = (nom, l, actif) => `<div class="puces-f" role="group">${l.map(([k, n]) => `<button data-volet="${nom}:${k}" aria-pressed="${k === actif}">${n}</button>`).join('')}</div>`;
const avatar = a => `<span class="avatar ${a.media ? 'media' : ''}" style="--t:${a.media ? 215 : a.i * 47 % 360}" aria-hidden="true">${icone(a.media ? a.role.startsWith('Journaliste') ? 'micro' : a.role.startsWith('Média') ? 'journal' : 'porte' : Med.CARACTERES[a.k].icone)}</span>`;
const compact = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' M' : n >= 1e4 ? Math.round(n / 1e3) + ' k' : n.toLocaleString('fr-FR');
const fiab = r => `<span class="fiab f${r.st === 'cours' ? r.f : 0} ${r.st}"><span aria-hidden="true">${r.st === 'cours' ? '<i></i><i></i><i></i><i></i>' : ''}</span><b>${r.st === 'cours' ? Med.FIABILITES[r.f] : Med.ETATS[r.st]}</b></span>`;
function carteRumeur(r, mini) {
  const cid = monClub(), j = M.joueur(etat, r.id), a = M.club(r.de), b = M.club(r.vers), s = Med.SOURCES[r.src], av = Med.opinion(etat, r), mien = r.moi === cid, fini = r.st !== 'cours', [ok, tot] = etat.rumeurs.src[r.src] || [0, 0];
  const avis = mien ? r.a ? `${av} % des supporters veulent qu’il vienne` : `${av} % des supporters veulent le garder` : `${av} % des supporters y croient`;
  return `<article class="rum ${r.st} ${mien ? 'mien' : ''} ${mini ? 'mini-r' : ''}"><button class="buste" data-fiche="${h(r.id)}" style="--c1:${h(sombre(a.couleurs))}" aria-label="Fiche de ${h(r.nom)}">${j ? image(j) : '<svg aria-hidden="true"><use href="#silhouette"/></svg>'}</button><div class="rum-c">
    <p class="rum-n"><b>${h(r.nom)}</b>${j && !mini ? `<span class="doux petit">${j.age} ans, ${NOMS_POSTES[posteDe(j)].toLowerCase()}</span>` : ''}</p>
    <p class="rum-v">${maillot(a, 18)}<span>${bref(a.id)}</span>${icone('fleche')}${maillot(b, 18)}<span>${bref(b.id)}</span><b class="prix">${eur(r.prix)}</b></p>
    <p class="rum-f">${fiab(r)}<span>${fini ? r.st === 'officiel' ? 'Le transfert est signé.' : r.st === 'ailleurs' ? 'Il a choisi un autre club.' : r.st === 'dementi' ? 'Les clubs disent non.' : 'La piste est terminée.' : Med.etape(r)}</span></p>
    ${mini ? '' : `<p class="petit doux">Selon ${h(s.nom)}, ${ilya(r.s, r.j).toLowerCase()}${tot >= 3 ? ` (${ok} vraie${ok > 1 ? 's' : ''} sur ${tot})` : ''}</p>`}
    ${fini || mini ? '' : `<p class="avis"><span class="barre large"><i style="width:${av}%"></i></span><span>${avis}</span></p>`}
    ${mien && !fini && !mini ? `<div class="rang serre">${r.a ? `<button data-fiche="${h(r.id)}">Voir le joueur</button>` : monG().offres.some(o => o.id === r.id) ? '<button class="fort" data-page="offres">Une offre est arrivée</button>' : `<button data-causer="${h(r.id)}">Parler au joueur</button>`}</div>` : ''}</div></article>`;
}
function carteMessage(p) {
  const cid = monClub(), a = Med.auteur(p.a), md = Med.espace(etat, cid), r = p.r && etat.rumeurs.l.find(r => r.n === p.r), j = p.id && M.joueur(etat, p.id), co = Med.commentaire(p), peut = Med.ouvert(etat, p), R = p.k && Med.REPONSES[p.k], dit = p.rep && Med.reponse(p), delegue = peut && Med.mode(etat, cid) === 'adjoint', suit = !a.media && Med.profils(etat, cid).find(x => x.i === a.i)?.suit, ouv = vue.rep === String(p.n) && peut;
  return `<article class="post" id="post-${p.n}">${avatar(a)}<div class="post-c"><p class="post-h"><b>${h(a.nom)}</b><span class="doux">${h(a.role)}</span>${suit ? '<i class="suit">Te suit</i>' : ''}<span class="doux quand">${ilya(p.s, p.j)}</span></p>
    <p class="post-t">${h(p.t)}</p>
    ${p.m ? `<p class="post-m">${maillot(M.club(p.m[0]), 20)}<span>${bref(p.m[0])}</span><b>${p.m[2]} - ${p.m[3]}</b><span>${bref(p.m[1])}</span>${maillot(M.club(p.m[1]), 20)}${p.m[4] ? `<small>${p.m[4][0]} - ${p.m[4][1]} aux tirs au but</small>` : ''}</p>` : ''}
    ${r ? carteRumeur(r, true) : j ? `<button class="post-j" data-fiche="${h(j.id)}"><span class="buste" style="--c1:${h(sombre(M.club(j.club).couleurs))}">${image(j)}</span>${h(j.nom)}</button>` : ''}
    ${co ? `<p class="post-co">${avatar(co.a)}<span><b>${h(co.a.nom)}</b> ${h(co.t)}</span></p>` : ''}
    ${dit ? `<div class="post-r"><p class="bulle moi">${p.par ? `<b>${h(p.par)}, ton adjoint</b> ` : ''}${h(dit)}</p><p class="bulle lui"><b>${h(a.nom)}</b> ${h(Med.suite(p))}</p>${listeEffets(p.ef)}</div>` : ''}
    ${ouv ? `<div class="post-q"><p class="petit">${icone('baguette')}<span>${h(Med.CARACTERES[a.k].aide)}</span></p>${R.map(([k, n, s]) => `<button class="${classeTon(s)}" data-media="${p.n}" data-cle="${k}">${h(n)}</button>`).join('')}<button class="parlui" data-mediadjoint="${p.n}">${icone('sifflet')}Laisser mon adjoint répondre</button></div>` : ''}
    <p class="post-b"><button class="coeur" data-aimer="${p.n}" aria-pressed="${!!p.ai}" aria-label="J’aime, ${p.lk}">${icone('coeur')}${compact(p.lk)}</button><span class="doux">${icone('bulle')}${p.rp + (co ? 1 : 0) + (dit ? 1 : 0)}</span>${peut ? `<button class="${ouv ? '' : 'rep'}" data-volet="rep:${ouv ? '' : p.n}">${icone(ouv ? 'croix' : 'repondre')}${ouv ? 'Fermer' : delegue ? 'Répondre avant lui' : 'Répondre'}</button>` : ''}</p>${delegue && !ouv ? '<p class="petit doux">Ton adjoint répondra avant le prochain match.</p>' : ''}</div></article>`;
}
function courbe(l) { if (l.length < 2) return ''; const a = Math.min(...l), b = Math.max(...l), e = b - a || 1, P = l.map((v, i) => `${(i / (l.length - 1) * 100).toFixed(1)},${(26 - (v - a) / e * 22).toFixed(1)}`); return `<svg class="courbe" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path class="aire" d="M0,30L${P.join('L')}L100,30Z"/><path d="M${P.join('L')}" vector-effect="non-scaling-stroke"/></svg>`; }
const FILTRES_FIL = [['', 'Tout'], ['rep', 'À répondre'], ['club', 'Le club'], ['joueurs', 'Joueurs'], ['toi', 'Toi'], ['rumeurs', 'Rumeurs']];
function voletFil() {
  const cid = monClub(), md = Med.espace(etat, cid), f = vue.filmed || '', l = md.l.filter(p => !f || (f === 'rep' ? Med.ouvert(etat, p) : p.g === f)), n = +(vue.plusfil || 12), T = Med.tendances(etat, cid), [hum, sens] = Med.humeur(etat, cid), P = Med.profils(etat, cid), av = md.h.at(-2), delta = av ? md.ab - av : 0, e = coach();
  return `<div class="medias"><div class="fil-p">${puces('filmed', FILTRES_FIL, f)}<section class="panneau mur">${l.slice(0, n).map(carteMessage).join('') || `<p class="doux vide-f">${f === 'rep' ? 'Tout le monde a eu sa réponse.' : 'Rien ici pour l’instant. Les supporters écrivent surtout après les matchs.'}</p>`}${l.length > n ? `<button data-volet="plusfil:${n + 12}">Voir plus</button>` : ''}</section></div>
  <aside class="pile serre"><section class="panneau compte"><div class="compte-h"><span class="avatar moi" aria-hidden="true">${icone('sifflet')}</span><div><b>${h(e.nom)}</b><span class="doux petit">Entraîneur, ${nomClub(cid)}</span></div></div><p class="ab"><b>${md.ab.toLocaleString('fr-FR')}</b> abonnés${delta ? ` <span class="${delta > 0 ? 'bien' : 'mal'}">${delta > 0 ? '+' : '−'}${Math.abs(delta).toLocaleString('fr-FR')}</span>` : ''}</p>${courbe(md.h)}<div class="lignes"><div><span>Supporters</span><b class="${sens > 0 ? 'bien' : sens < 0 ? 'mal' : 'moy'}">${hum}</b></div><div><span>Comptes qui te suivent</span><b>${P.filter(p => p.suit).length} sur ${P.length}</b></div></div></section>
  ${T.length ? panneau('Sujets du moment', `<div class="sujets-m">${T.map(x => `<button ${x.fiche ? `data-fiche="${h(x.fiche)}"` : x.comp ? `data-comp="${x.comp}"` : x.page ? `data-page="${x.page}"` : `data-volet="reseau:${x.volet}"`}><b>${h(x.t)}</b><span>${h(x.d)}</span></button>`).join('')}</div>`) : ''}</aside></div>`;
}
function voletRumeurs() {
  const cid = monClub(), mien = M.ligueDe(etat, cid), f = vue.filrum || '', R = etat.rumeurs, dans = (r, k) => k === 'moi' ? r.moi === cid || r.de === cid || r.vers === cid : k === 'champ' ? [r.de, r.vers].some(x => M.ligueDe(etat, x) === mien) : k === 'fini' ? r.st !== 'cours' : r.st === 'cours', n = +(vue.plusrum || 14), l = R.l.filter(r => dans(r, f) && (f === 'fini' || r.st === 'cours' || r.st === 'officiel')).sort((a, b) => f === 'fini' ? b.ts - a.ts : (b.moi === cid) - (a.moi === cid) || (a.st === 'cours') - (b.st === 'cours') || b.n - a.n), S = Med.SOURCES.map(s => [s, ...(R.src[s.i] || [0, 0])]).sort((a, b) => (b[2] > 2 ? b[1] / b[2] : -1) - (a[2] > 2 ? a[1] / a[2] : -1) || b[0].f - a[0].f), F = G.mercato(etat);
  return `<div class="medias"><div class="fil-p">${puces('filrum', [['', 'Toutes'], ['moi', 'Mon club'], ['champ', 'Mon championnat'], ['fini', 'Terminées']], f)}<p class="petit marche-e">${icone('echange')}<span>${F ? 'Le marché est ouvert : les transferts peuvent se signer.' : 'Le marché est fermé : on parle déjà du prochain.'}</span></p><div class="rums">${l.slice(0, n).map(r => carteRumeur(r)).join('') || `<p class="panneau doux">${f === 'moi' ? 'Aucune rumeur sur ton club pour l’instant.' : 'Aucune rumeur ici.'}</p>`}</div>${l.length > n ? `<button data-volet="plusrum:${n + 14}">Voir plus de rumeurs</button>` : ''}</div>
  <aside class="pile serre">${panneau('Qui croire ?', `<div class="sources">${S.map(([s, ok, tot]) => `<div>${avatar({ ...s, media: 1 })}<span class="corps"><b>${h(s.nom)}</b><span class="doux petit">${h(s.role)}</span></span>${tot > 2 ? `<span class="part ${ok / tot >= .45 ? 'bien' : ok / tot < .2 ? 'mal' : 'moy'}"><b>${Math.round(ok / tot * 100)} %</b><small>vraies</small></span>` : '<small class="doux">Bientôt</small>'}</div>`).join('')}</div><p class="petit doux">Le bilan se remplit quand les rumeurs se terminent.</p>`)}</aside></div>`;
}
function voletAbonnes() {
  const cid = monClub(), P = Med.profils(etat, cid).sort((a, b) => b.suit - a.suit || b.avis - a.avis);
  return `<div class="abonnes">${P.map(a => `<section class="panneau">${avatar(a)}<div><p class="post-h"><b>${h(a.nom)}</b>${a.suit ? '<i class="suit">Te suit</i>' : '<i class="suit non">Ne te suit pas</i>'}</p><p class="petit">${h(a.role)}, ${a.avis >= 2 ? 'adore tes réponses' : a.avis === 1 ? 'aime tes réponses' : a.avis === 0 ? 'attend de voir' : a.avis === -1 ? 'doute de toi' : 'n’aime pas tes réponses'}</p><p class="petit doux">${h(Med.CARACTERES[a.k].aide)}</p></div></section>`).join('')}</div>`;
}
const NOTE_MEDIAS = '<p class="petit note-m">Comptes, médias et journalistes inventés pour le jeu.</p>';
// Qui répond : les messages du fil et les conférences de presse, au même endroit.
function quiRepond() {
  const cid = monClub(), mo = Med.mode(etat, cid), n = Med.aRepondre(etat, cid);
  return `<section class="panneau qui-m">${quiParle('Qui répond aux messages ?', 'repmedias', mo, DEUX)}${quiParle('Qui répond aux journalistes ?', 'conferences', Pr.mode(etat, cid))}${n && mo === 'moi' ? `<button data-mediatout>Confier ${n > 1 ? `les ${n} messages` : 'le message'} à mon adjoint</button>` : ''}</section>`;
}
function pageMedias() { const v = vue.reseau || 'fil', n = Med.enCours(etat).length; return `${onglets('reseau', [['fil', 'Le fil des tribunes'], ['rumeurs', `Rumeurs${n ? ` (${n})` : ''}`], ['abonnes', 'Abonnés']], v)}${v === 'fil' ? quiRepond() : ''}<div class="volet">${{ fil: voletFil, rumeurs: voletRumeurs, abonnes: voletAbonnes }[v]()}</div>${NOTE_MEDIAS}`; }
function pageRumeurs() { return voletRumeurs() + NOTE_MEDIAS; }

/* ----- Discussion avec un joueur : sujet, ton, réaction ----- */
const classeTon = s => s > 0 ? 'ton-oui' : s < 0 ? 'ton-non' : 'ton-moyen';
const listeEffets = l => `<ul class="effets">${(l || []).map(([s, t]) => `<li class="${s > 0 ? 'bien' : s < 0 ? 'mal' : 'doux'}"><b aria-hidden="true">${s > 0 ? '▲' : s < 0 ? '▼' : '•'}</b>${h(t)}</li>`).join('')}</ul>`;
const recents = l => l.length ? `<span class="recents">${l.map(n => `<b class="${n >= 7 ? 'bien' : n < 5.8 ? 'mal' : ''}">${n.toFixed(1).replace('.', ',')}</b>`).join('')}</span>` : '–';
const seanceTexte = (v, e) => `<b class="${v >= 6.8 ? 'bien' : v < 5.9 ? 'mal' : ''}">${v.toFixed(1).replace('.', ',')}</b>${e ? `<i class="${e > 0 ? 'bien' : 'mal'}" title="${e > 0 ? 'Il s’entraîne plus dur' : 'Il lève le pied'}">${e > 0 ? '▲' : '▼'}</i>` : ''}`;
function carteCauserie(j) {
  const c = G.discussions.carte(etat, monClub(), j.id), m = M.moral(etat, j.id), r = (a, b, k = '') => `<div><span>${a}</span><b class="${k}">${b}</b></div>`;
  return `<div class="cause-c"><div class="cause-h"><span class="buste" style="--c1:${h(sombre(M.club(j.club).couleurs))}">${image(j)}</span><div><b>${h(j.nom)}</b><span class="p${j.poste}">${j.num ? 'N° ' + j.num + ', ' + NOMS_POSTES[posteDe(j)].toLowerCase() : NOMS_POSTES[posteDe(j)]}</span><span class="${clHumeur(m)}">${visage(m)} Moral ${humeur(m).toLowerCase()}</span></div></div>
  <div class="lignes">${r('Confiance en toi', c.confiance, { Totale: 'bien', Bonne: 'bien', Correcte: '', Faible: 'moy', Rompue: 'mal' }[c.confiance])}${r('Envie de partir', ['Aucune', 'Il y pense', 'Il veut partir'][c.envie], ['', 'moy', 'mal'][c.envie])}<div><span>Forme</span>${recents(c.recents)}</div>${r('Matchs joués', c.matchs)}<div><span>Entraînement</span><span class="seance">${seanceTexte(c.seance, c.elan)}</span></div>${r('Statut', c.statut)}${r('Caractère', c.personnalite)}${r('Dans le groupe', c.hierarchie + ', ' + c.groupe.toLowerCase())}${c.place ? r('Vestiaire', h(placeVestiaire(j))) : ''}</div>${c.promesse ? `<p class="promesse"><b>Ta promesse</b> ${h(c.promesse)}</p>` : ''}</div>`;
}
function causer(id, sujet, reac, retour) {
  const j = M.joueur(etat, id), cid = monClub(), D = G.discussions; if (!j || j.club !== cid) return dire('Ce joueur n’est plus au club.');
  const v = vue.causer = { id, sujet, retour: retour ?? (vue.causer?.id === id ? vue.causer.retour : '') }, S = D.sujets(etat, cid, id), s = S.find(x => x.k === sujet); let corps;
  if (reac) corps = `<p class="bulle moi">${h(s.nom)} : ${h(reac.ton)}</p><div class="suite">${reac.textes.map(t => `<p>${h(t)}</p>`).join('')}${listeEffets(reac.effets.map(e => [e.s, e.t]))}</div>${monG().promesses?.some(p => p.id === id && p.k === 'contrat') && !Agt.empeche(etat, cid, id, Agt.sorte(etat, cid, id)) ? `<div class="rang serre"><button data-nego="${h(id)}">Négocier avec son agent</button></div>` : ''}`;
  else if (s?.ok) { const a = D.avis(etat, cid, id, sujet), T = D.TONS[sujet]; corps = `<h3>${h(s.nom)}</h3><div class="tons">${T.map(([k, n, x]) => `<button class="${classeTon(x)}" data-tonalite="${k}">${h(n)}</button>`).join('')}</div><section class="adjoint"><h3>Commentaires de l’adjoint</h3><p><b>${h(a.nom)}</b> ${h(a.texte)}</p><p class="petit">Son conseil : <b>${h(T.find(t => t[0] === a.conseil)[1].toLowerCase())}</b></p></section>`; }
  else corps = `<h3>${s ? `${h(s.nom)} : ${h(s.raison.toLowerCase())}. Un autre sujet ?` : 'De quoi veux-tu lui parler ?'}</h3><div class="sujets">${S.map(x => `<button data-sujet="${x.k}" ${x.ok ? '' : 'disabled'} class="${x.demande ? 'demande' : ''}">${icone('bulle')}<span><b>${h(x.nom)}</b>${x.ok ? x.demande ? '<small>Il veut en parler</small>' : '' : `<small>${h(x.raison)}</small>`}</span></button>`).join('')}</div>`;
  montrer(`<div class="causerie"><header class="cause-t"><h2>Conversation avec ${h(j.nom)}</h2><button class="bouton-rond" data-causefin aria-label="Fermer">${icone('croix')}</button></header><div class="cause-g">${corps}</div>${carteCauserie(j)}<footer>${reac || s?.ok ? `<button data-causer="${h(id)}">Choisir un autre sujet</button>` : `<button data-causefin="retour">Retour</button>`}<button class="fort" data-causefin>Fin de la discussion</button></footer></div>`, true);
}

/* ----- Avant-match : les deux équipes face à face ----- */
function demiTerrain(cid, compo) {
  const k = M.club(cid), D = Moteur.DISPOSITIONS[compo.formation], ps = Moteur.postes(compo.formation), par = new Map(M.effectif(etat, cid).map(j => [j.id, j])), miens = mienne(cid);
  return `<div class="terrain3 petitt">${LIGNES}${D.map(([x, y, s], i) => { const j = par.get(compo.onze[i]); return `<div class="pj" style="${placeSur(x, y)}"><span class="pj-h">${j ? `<span class="cj-p">${image(j)}</span>${miens ? hexa(effective(j, ps[i]), j.note) : rond(j.note)}` : maillot(k, 34)}</span><span class="pj-n">${j ? h(j.nom.split(' ').slice(-1)[0]) : s}</span></div>`; }).join('')}</div>`;
}
function pageMatch() {
  if (etat.termine) return pageFin();
  const cid = monClub(), jeu = M.aJouer(etat), x = jeu.find(x => x.ligne.includes(cid)), reste = jeu.filter(j => j !== x);
  if (!x) { const p = M.prochainMatch(etat, cid); return `<div class="bord">${carteProchain(p)}${reste.length ? panneau('À jouer aujourd’hui', `<p>${reste.map(r => nomClub(r.ligne[0]) + ' contre ' + nomClub(r.ligne[1])).join(', ')}</p>${EL?.actif() ? '' : etat.entraineurs.map((e, i) => reste.some(r => r.ligne.includes(e.club)) ? `<button class="fort" data-main="${i}">Passer la main à ${h(e.nom)}</button>` : '').join('')}`) : ''}</div>`; }
  const C = x.ligne.slice(0, 2).map(k => M.club(k)), compo = C.map(k => mienne(k.id) ? M.composition(etat, k.id) : { ...M.planIA(etat, k.id), roles: [] }), moiI = C[0].id === cid ? 0 : 1, co = compo[moiI], A = C[1 - moiI], D = Der.entre(cid, A.id), prepa = D && Der.PREPAS[Der.choisi(etat, cid, Der.prochain(etat, cid)?.cle)], txt = c => clarte(c) > 150 ? '#0b1420' : '#fff';
  const banc = (k, c) => k.exterieur ? '<span class="doux">Effectif non détaillé</span>' : M.groupe(etat, k.id).filter(j => !c.onze.includes(j.id) && !absent(j)).sort((a, b) => b.note - a.note).slice(0, 9).map(j => `<span><i style="background:${k.couleurs[0]}"></i>${h(j.nom.split(' ').slice(-1)[0])}</span>`).join('');
  return `<div class="avantmatch"><div class="bandeauduel">${EL?.enDuel?.() ? '' : '<button data-vite>Jeu rapide</button>'}${C.map((k, i) => `<b class="cote${i}" style="background:${k.couleurs[0]};color:${txt(k.couleurs[0])}"><span>${h(k.nom)}</span></b>`).join(`<span class="milieu">${maillot(C[0], 40)}${maillot(C[1], 40)}</span>`)}${EL?.enDuel?.() ? '' : '<button class="fort" data-jouer>Jouer le match</button>'}</div>${EL?.actif() ? EL.blocDuel() : ''}
  <p class="infosmatch">${etiqRival(D)}<span>${icone('agenda')}${dateLe(etat.jour, { day: 'numeric', month: 'long', year: 'numeric' })}</span><span>${icone('coupe')}${h(x.titre)}</span><span>${icone('stade')}${x.options?.neutre ? 'Terrain neutre' : C[0].stade ? h(C[0].stade) : 'Chez ' + h(C[0].nom)}</span>${x.options?.tabDirect ? '<span>Tirs au but en cas d’égalité, sans prolongation</span>' : ''}${x.options?.aller ? `<span>Aller : ${nomClub(x.ligne[1])} ${x.options.aller[0]} - ${x.options.aller[1]} ${nomClub(x.ligne[0])}</span>` : ''}${ligneePrime(cid)}<button class="changer" data-page="tactique">${icone('echange')}Changer l’équipe</button></p>${bandeConf(Pr.avant(etat, cid, x))}
  <div class="faceaface">${C.map((k, i) => `<div>${demiTerrain(k.id, compo[i])}<div class="bancs"><b>Remplaçants</b>${banc(k, compo[i])}</div><p class="entraineur">${maillot(k, 34)}<span>${mienne(k.id) ? h(etat.entraineurs.find(e => e.club === k.id).nom) : 'Entraîneur adverse'}<br><span class="petit doux">${compo[i].formation}, ${h(TACTIQUES[compo[i].tactique].nom.toLowerCase())}, niveau ${Math.round(M.force(etat, k.id))}</span></span></p></div>`).join('')}</div>
  <div class="grille">${panneau('Ta préparation', `${co.remplaces?.length ? `<p class="alerte">Remplacé automatiquement : ${co.remplaces.map(nomJoueur).join(', ')}.</p>` : ''}<p>${h(co.formation)}, ${h(TACTIQUES[co.tactique].nom.toLowerCase())}, ${co.auto ? 'onze choisi automatiquement' : 'onze choisi par toi'}.${prepa ? ` Cette semaine : ${h(prepa.nom[0].toLowerCase() + prepa.nom.slice(1))}.` : ''}</p>${quiParle('Qui parle au vestiaire ?', 'causeries', Ves.mode(etat, cid))}${quiParle('Qui répond aux journalistes ?', 'conferences', Pr.mode(etat, cid))}`)}
  ${panneau('L’adversaire', blocAdversaire(A), lien('avant', 'Avant-match'))}</div></div>`;
}

/* ----- Avant-match : préparer la prochaine rencontre ----- */
const onglets = (nom, l, actif) => `<div class="onglets">${l.map(([k, n]) => `<button data-volet="${nom}:${k}" ${k === actif ? 'aria-current="true"' : ''}>${n}</button>`).join('')}</div>`;
const pouce = t => `<svg class="ico pouce ${t > 0 ? 'bien' : t < 0 ? 'mal bas' : 'moy cote2'}" aria-hidden="true"><use href="#i-pouce"/></svg><span class="cachee">${t > 0 ? 'Bien :' : t < 0 ? 'Attention :' : 'Moyen :'}</span>`;
const etoilesDemi = n => `<span class="etoiles" role="img" aria-label="${String(n).replace('.', ',')} étoiles sur 5"><i>★★★★★</i><b style="width:${n / 5 * 100}%">★★★★★</b></span>`;
const formeClub = cid => [...agendaMoi(cid).values()].filter(x => x.ligne[2] !== null && !x.amical).sort((a, b) => a.jour - b.jour).slice(-5).map(x => issue(x.ligne, cid));
const pastillesForme = l => l.length ? `<span class="forme5">${l.map(k => `<i class="f-${k}" title="${{ g: 'Victoire', n: 'Match nul', p: 'Défaite' }[k]}">${{ g: 'V', n: 'N', p: 'D' }[k]}</i>`).join('')}</span>` : '<span class="petit doux">Aucun match joué</span>';
function miniTerrain(k, formation, cle) {
  return `<div class="mini-t" style="--c:${h(k.couleurs[0])};--t:${clarte(k.couleurs[0]) > 150 ? '#0b1420' : '#fff'};--b:${h(k.couleurs[1])}" role="img" aria-label="${formation}">${Moteur.DISPOSITIONS[formation].map(([x, y, n], i) => `<i class="${i === cle ? 'cle' : ''}" style="left:${x}%;bottom:${3 + y * .98}%">${n}</i>`).join('')}</div>`;
}
const listeThemes = (l, t, vide) => `<div class="themes ${t}">${l.length ? l.map(k => `<span>${Rapport.THEMES[k][0]}</span>`).join('') : `<em>${vide}</em>`}</div>`;
// Ce que vaut mon plan contre l'adversaire, avec les raisons et le plan de l'adjoint.
function blocPlan(advId) {
  const P = M.rapport, cid = monClub(), co = M.composition(etat, cid), p = P.plan(etat, cid, co, advId), c = P.planConseille(etat, cid, advId), pareil = co.tactique === c.tactique && Object.keys(Moteur.CONSIGNES).every(k => (co.consignes[k] ?? 1) === (c.consignes[k] ?? 1)), t = p.total, mot = t >= 2.5 ? 'Excellent plan' : t >= .8 ? 'Bon plan' : t > -.8 ? 'Plan neutre' : t > -2.5 ? 'Plan risqué' : 'Mauvais plan';
  return `<div class="planv"><p><b class="${t >= .8 ? 'bien' : t <= -.8 ? 'mal' : 'moy'}">${mot}</b> <span class="petit doux">contre ${nomClub(advId)}</span></p>${p.l.length ? `<ul class="prepa">${p.l.slice(0, 4).map(x => `<li>${pouce(x.v > 0 ? 1 : -1)}<span>${h(x.t)}</span></li>`).join('')}</ul>` : '<p class="petit doux">Ton style et tes consignes ne changent rien face à eux.</p>'}${!pareil && c.total > t + .4 ? `<button data-plan="${h(advId)}">Prendre le plan de l’adjoint</button>` : ''}</div>`;
}
function blocAdversaire(A) {
  const P = M.rapport, p = P.points(etat, A.id), pl = P.compoDe(etat, A.id), cle = p && M.effectif(etat, A.id).filter(j => pl.onze.includes(j.id)).sort((a, b) => b.note - a.note)[0], C = P.conseils(etat, monClub(), A.id);
  return `<div class="adv"><div class="lignes"><div><span>Style</span><b>${h(TACTIQUES[pl.tactique].nom)}</b></div><div><span>Formation</span><b>${pl.formation}</b></div>${cle ? `<div><span>Joueur clé</span><button class="lien" data-fiche="${h(cle.id)}">${court(cle)}, ${cle.note}</button></div>` : ''}</div>${miniTerrain(A, pl.formation, cle ? pl.onze.indexOf(cle.id) : -1)}</div>
  ${p ? `<div class="pf"><div><h4 class="bien">Points forts</h4>${listeThemes(p.plus, 'plus', 'Aucun point fort trouvé')}</div><div><h4 class="mal">Faiblesses</h4>${listeThemes(p.moins, 'moins', 'Aucune faiblesse trouvée')}</div></div>${C.map(x => `<div class="conseil"><p>${h(x.t)}</p>${x.fait ? `<b class="bien">Fait</b>` : `<button data-viser="${x.consigne}:${x.v}">Appliquer</button>`}</div>`).join('')}` : `<p class="petit doux">Ce club joue hors des championnats du jeu : on ne connaît que son niveau, ${Math.round(M.force(etat, A.id))}.</p>`}`;
}
function pageAvant() {
  const cid = monClub(), x = etat.termine ? null : M.prochainMatch(etat, cid); if (!x) return `<div class="bord">${carteProchain(null)}</div>`;
  const P = M.rapport, C = x.ligne.slice(0, 2).map(k => M.club(k)), chez = C[0].id === cid, A = C[chez ? 1 : 0], co = M.composition(etat, cid), dans = x.jour - etat.jour, aff = P.avisAdjoint(etat, cid, A.id, x.options?.neutre ? null : chez), g = monG();
  const D = Der.prochain(etat, cid), k0 = D && Der.choisi(etat, cid, D.cle);
  return `<div class="centre3">
  ${D ? '<div class="pile">' : ''}<section class="panneau carte-m duelfond" style="--a:${C[0].couleurs[0]};--a2:${C[0].couleurs[1]};--b:${C[1].couleurs[0]};--b2:${C[1].couleurs[1]}"><p class="centre">${D ? etiqRival(D) + '<br>' : ''}<b>${h(x.titre)}</b><br><span class="petit">${dateLe(x.jour, { weekday: 'long', day: 'numeric', month: 'long' })}, ${dans <= 0 ? 'aujourd’hui' : dans === 1 ? 'demain' : `dans ${dans} jours`}</span></p>
  <div class="duelclubs">${C.map((k, i) => `<div class="camp">${maillot(k, 54)}<h2>${h(k.nom)}</h2>${etoilesDemi(Math.round(P.niveauEtoiles(M.force(etat, k.id)) * 2) / 2)}${pastillesForme(formeClub(k.id))}</div>${i ? '' : '<b class="contre">contre</b>'}`).join('')}</div>
  <p class="centre petit">${icone('stade')}${x.options?.neutre ? 'Terrain neutre' : C[0].stade ? h(C[0].stade) : 'Chez ' + h(C[0].nom)}</p></section>
  ${D ? `${panneau('Face à ton rival', `${bilanRival(Der.bilan(etat, cid, A.id))}${k0 ? `<p>Ta préparation : <b>${h(Der.PREPAS[k0].nom)}</b></p>` : Der.possible(etat, cid) ? '<button class="fort" data-derby>Préparer le match</button>' : D.q ? '<p class="petit doux">Tu pourras préparer ce match 6 jours avant.</p>' : ''}`)}</div>` : ''}
  <div class="pile">${panneau('Ma tactique', `<div class="adv"><div class="lignes"><div><span>Style</span><b>${h(TACTIQUES[co.tactique].nom)}</b></div><div><span>Formation</span><b>${co.formation}</b></div><div><span>Onze</span><b>${co.auto ? 'Automatique' : 'Choisi par toi'}</b></div></div>${miniTerrain(M.club(cid), co.formation, -1)}</div>${blocPlan(A.id)}`, lien('tactique', 'Changer'))}
  ${panneau('Préparation', `<ul class="prepa">${P.preparation(etat, cid, x.competition).map(l => `<li>${pouce(l.ton)}<span>${h(l.t)}</span></li>`).join('')}</ul>${Prm.mode(etat, cid) !== 'non' && Prm.possible(etat, cid) ? `<button data-prime>${icone('argent')}Promettre une prime de victoire</button>` : ''}`, lien('entrainement', 'Entraînement'))}</div>
  <div class="pile">${panneau('L’adversaire', blocAdversaire(A))}<section class="panneau adjoint"><h3>Commentaires de l’adjoint</h3><p><b>${h(g.staff.adjoint.nom)} :</b> ${h(aff)}</p></section></div></div>`;
}

/* ----- Rapport d'équipe ----- */
function pageRapport() {
  const cid = monClub(), P = M.rapport, v = vue.rap || 'resume', co = M.composition(etat, cid), par = new Map(monEffectif().map(j => [j.id, j]));
  const bilan = (l, ton, vide) => l.length ? l.map(x => `<div class="trait-l">${pouce(ton)}<span class="corps"><b>${h(x.t)}</b><span class="petit doux">${h(x.d)}</span></span>${x.page ? lien(x.page, 'Agir') : ''}</div>`).join('') : `<p class="doux">${vide}</p>`;
  const V = {
    resume: () => { const b = P.resume(etat, cid); return `<div class="deuxp">${panneau('<span class="bien">Qualités</span>', bilan(b.plus, 1, 'Rien ne ressort pour le moment.'))}${panneau('<span class="mal">Défauts</span>', bilan(b.moins, -1, 'Rien d’inquiétant pour le moment.'))}</div>`; },
    onze: () => {
      const o = M.meilleurOnze(etat, cid, co.formation), ps = Moteur.postes(co.formation), D = Moteur.DISPOSITIONS[co.formation], entre = o.filter(id => id && !co.onze.includes(id)), sort = co.onze.filter(id => id && !o.includes(id));
      return `<div class="deuxtiers">${panneau('Titulaires conseillés', `<div class="terrain3 petitt">${LIGNES}${D.map(([x, y, n], i) => { const j = par.get(o[i]); return `<div class="pj ${j && entre.includes(j.id) ? 'neuf' : ''}" style="${placeSur(x, y)}"><span class="pj-h">${j ? `<span class="cj-p">${image(j)}</span>${hexa(effective(j, ps[i]), j.note)}` : ''}</span><span class="pj-n">${j ? h(j.nom.split(' ').slice(-1)[0]) : n}</span></div>`; }).join('')}</div>`)}
      ${panneau('Avis de l’adjoint', `${entre.length ? `<p>Avec le ${co.formation}, il ferait ${entre.length > 1 ? entre.length + ' changements' : 'un changement'}.</p><h3 class="bien">Ils entrent</h3><p>${entre.map(id => h(par.get(id).nom)).join(', ')}</p><h3 class="mal">Ils sortent</h3><p>${sort.map(id => h(par.get(id).nom)).join(', ') || 'Personne'}</p><button class="fort" data-prendreonze>Prendre ce onze</button>` : '<p>Il alignerait la même équipe que toi.</p>'}<p class="petit doux">Il regarde le niveau, la fatigue, le moral et l’entraînement du moment.</p>`, lien('tactique', 'Tactique'))}</div>`;
    },
    fond: () => panneau('Profondeur de l’effectif', `<div class="defile"><table class="dense"><thead><tr><th>Place</th><th class="nom">Titulaire</th><th class="nom">Premier remplaçant</th><th class="nom">Deuxième</th><th>Avis</th></tr></thead><tbody>${P.profondeur(etat, cid).map(x => { const c = j => j ? `<button class="joueur" data-fiche="${h(j.id)}"><b>${court(j)}</b><span class="doux">${j.note}</span></button>` : '–'; return `<tr><td><b class="p${x.poste}">${x.place}</b></td><td class="nom">${c(x.titulaire)}</td><td class="nom">${c(x.suivants[0])}</td><td class="nom">${c(x.suivants[1])}</td><td class="${x.ton > 0 ? 'bien' : x.ton ? 'mal' : 'moy'}">${x.avis}</td></tr>`; }).join('')}</tbody></table></div>`, lien('plan', 'Plan à long terme')),
    stats: () => {
      const t = P.stats(etat, cid); if (!t.j) return panneau('Statistiques', '<p class="doux">Elles apparaîtront après ton premier match de championnat.</p>');
      const l = monEffectif(), top = f => l.map(j => [j, f(j)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5), pa = top(j => (etat.stats[j.id] || [0, 0])[1]), bu = top(j => (etat.stats[j.id] || [0, 0])[0]), no = top(j => { const n = etat.notes[j.id]; return n && n[1] >= Math.max(2, t.j * .3) ? n[0] / n[1] : 0; }), e = n => n + (n === 1 ? 'er' : 'e'), li = (x, f) => x.length ? `<div class="liste">${x.map(([j, v]) => `<button data-fiche="${h(j.id)}"><span class="corps"><b>${h(j.nom)}</b></span><b>${f(v)}</b></button>`).join('')}</div>` : '<p class="doux">Personne encore.</p>';
      return `<div class="grille">${panneau('En championnat', `<div class="chiffres">${chiffre('Classement', e(t.rang), `${t.pts} points en ${t.j} matchs`)}${chiffre('Buts marqués', t.bp, `${e(t.rangBp)} attaque`)}${chiffre('Buts encaissés', t.bc, `${e(t.rangBc)} défense`)}${chiffre('Sans encaisser', t.zero, `${e(t.rangZero)} du championnat`)}${chiffre('Sans défaite', t.invaincu, 'matchs de suite au mieux')}${t.large ? chiffre('Plus large victoire', t.large.s.join(' - '), 'contre ' + nomClub(t.large.adv)) : ''}</div><table><thead><tr><th class="nom"></th><th>Gagnés</th><th>Nuls</th><th>Perdus</th></tr></thead><tbody><tr><td class="nom">À domicile</td>${t.dom.map(x => `<td>${x}</td>`).join('')}</tr><tr><td class="nom">À l’extérieur</td>${t.ext.map(x => `<td>${x}</td>`).join('')}</tr></tbody></table>`, '', 'large2')}${panneau('Buteurs', li(bu, v => v))}${panneau('Passeurs', li(pa, v => v))}${panneau('Meilleures notes', li(no, v => v.toFixed(1).replace('.', ',')))}</div>`;
    },
  };
  return `${onglets('rap', [['resume', 'Résumé'], ['onze', 'Titulaires conseillés'], ['fond', 'Profondeur'], ['stats', 'Statistiques']], v)}<div class="volet">${V[v]()}</div>`;
}

/* ----- Centre médical ----- */
const RISQUES = [['Risque faible', 'bien'], ['À surveiller', 'moy'], ['Risque élevé', 'mal']];
function pageMedical() {
  const cid = monClub(), g = monG(), S = M.rapport.sante(etat, cid), v = vue.med || 'general', danger = S.evaluation.filter(x => x.risque), ch = S.charge, date = b => dateLe(Moteur.CRENEAUX[b.retour].jour, { day: 'numeric', month: 'long' }), gr = n => `<span class="gravite g${n}" role="img" aria-label="Gravité ${n} sur 4">${'<i></i>'.repeat(4)}</span>`;
  const V = {
    general: () => `<div class="centre3">${panneau('Santé de l’effectif', `<div class="lignes"><div><span>Joueurs</span><b>${S.taille}</b></div><div><span>Condition moyenne</span><b>${Math.round(S.condition)} %</b></div><div><span>Charge d’entraînement</span><b class="${ch > 5.8 ? 'mal' : ch > 5 ? 'moy' : ''}">${ch > 5.8 ? 'Forte' : ch > 5 ? 'Soutenue' : ch < 3 ? 'Légère' : 'Normale'}</b></div><div><span>Médecin</span><b>${etoiles(g.staff.medecin.niv)}</b></div><div><span>Préparateur physique</span><b>${etoiles(g.staff.physique.niv)}</b></div><div><span>Pôle médical</span><b>Niveau ${g.infra.medical}</b></div></div><button data-page="entrainement">${icone('chrono')}Alléger l’entraînement</button>`, '', 'boutonico')}
    ${panneau(`${S.blesses.length ? S.blesses.length : 'Aucun'} blessé${S.blesses.length > 1 ? 's' : ''}`, `<div class="liste">${S.blesses.map(b => `<button data-fiche="${h(b.j.id)}"><span class="corps"><b>${h(b.j.nom)}</b><br><span class="petit doux">${b.nom}</span></span><span class="petit">${date(b)}</span></button>`).join('') || '<p class="doux">Tout le monde est disponible.</p>'}</div>${S.suspendus.length ? `<h3>Suspendus</h3><p>${S.suspendus.map(j => h(j.nom)).join(', ')}</p>` : ''}`)}
    ${panneau(`${danger.length || 'Aucun joueur'} en danger`, `<div class="liste">${danger.slice(0, 8).map(x => `<button data-fiche="${h(x.j.id)}"><span class="corps"><b>${h(x.j.nom)}</b></span><span class="triangle ${RISQUES[x.risque][1]}" role="img" aria-label="${RISQUES[x.risque][0]}"><b>!</b></span></button>`).join('') || '<p class="doux">Personne n’est vraiment fatigué.</p>'}</div>`, danger.length > 8 ? '<button class="lien" data-volet="med:risques">Tout voir</button>' : '')}</div>`,
    blessures: () => panneau('Liste des joueurs blessés', S.blesses.length ? `<div class="defile"><table class="dense"><thead><tr><th class="nom">Nom</th><th class="nom">Blessure</th><th>Date</th><th>Retour prévu</th><th>Gravité</th></tr></thead><tbody>${S.blesses.map(b => `<tr><td class="nom"><button class="joueur" data-fiche="${h(b.j.id)}"><b>${h(b.j.nom)}</b></button></td><td class="nom">${b.nom}</td><td>${b.jour === null ? '–' : dateLe(b.jour, { day: 'numeric', month: 'short' })}</td><td>${date(b)}</td><td>${gr(b.gravite)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="doux">Aucun blessé pour le moment.</p>'),
    risques: () => panneau('Évaluation des risques', `<div class="defile"><table class="dense"><thead><tr><th class="nom">Nom</th><th>Évaluation</th><th>Fatigue</th><th>Matchs joués</th><th>Se blesse facilement</th></tr></thead><tbody>${S.evaluation.map(x => `<tr><td class="nom"><button class="joueur" data-fiche="${h(x.j.id)}"><b>${h(x.j.nom)}</b></button></td><td><b class="${RISQUES[x.risque][1]}">${RISQUES[x.risque][0]}</b></td><td>${x.fatigue} %</td><td>${x.joue} %</td><td>${x.fragile ? `<b class="mal">Oui</b>` : '<span class="doux">Non</span>'}</td></tr>`).join('')}</tbody></table></div><p class="petit doux">Un joueur fatigué se blesse plus souvent. Laisse-le souffler ou allège l’entraînement. La fragilité est inventée par le jeu, comme les blessures.</p>`),
  };
  return `${onglets('med', [['general', 'Général'], ['blessures', 'Blessures'], ['risques', 'Évaluation']], v)}<div class="volet">${V[v]()}</div>`;
}

/* ----- Vacances de l'entraîneur ----- */
const RETOURS = () => { const j = etat.jour, d = M.dateJour(etat, j), m = new Date(d.getFullYear(), d.getMonth() + 1, d.getDate()); return [['jour', 'Le jour suivant', j + 1], ['semaine', 'La semaine suivante', j + 7], ['mois', 'Le mois prochain', j + Math.round((m - d) / 864e5)]]; };
function pageVacances() {
  if (etat.termine) return panneau('Vacances', '<p>La saison est finie. Lance la suivante avec Continuer.</p>');
  const cid = monClub(), o = K.conges(etat, cid), g = monG(), R = RETOURS(), q = vue.retour || 'semaine';
  return `<div class="deuxtiers">${panneau('Pendant mon absence', `<div class="options">${K.CONGES.map(([k, n, , aide]) => `<label class="case ${k === 'refuserHors' && o.refuserTout ? 'eteint' : ''}"><input type="checkbox" data-conge="${k}" ${o[k] || k === 'refuserHors' && o.refuserTout ? 'checked' : ''} ${k === 'refuserHors' && o.refuserTout ? 'disabled' : ''}><span>${n}${aide ? `<small class="doux">${aide}</small>` : ''}</span></label>`).join('')}<label class="case"><input type="checkbox" id="delegue" ${g.delegue?.contrats ? 'checked' : ''}><span>Laisser mon adjoint prolonger les contrats importants en fin de saison</span></label></div>`)}
  ${panneau('Revenir de vacances', `<div class="retours">${R.map(([k, n, j]) => `<button data-revenir="${k}" aria-pressed="${k === q}"><b>${n}</b><span>${dateLe(j, { weekday: 'long', day: 'numeric', month: 'long' })}</span></button>`).join('')}</div><p class="petit doux">Mon adjoint dirige les matchs. Les jours passent d’un coup, puis tu vois le bilan.</p><div class="duo"><button data-page="accueil">Annuler</button><button class="fort" data-partir>Partir en vacances</button></div>`)}</div>`;
}
function partir() {
  const cid = monClub(), j = RETOURS().find(x => x[0] === (vue.retour || 'semaine'))[2], b = K.vacances(etat, cid, j, clore), c = M.classement(etat, M.ligueDe(etat, cid)), rang = c.findIndex(x => x.club === cid) + 1, tot = { g: 0, n: 0, p: 0 };
  for (const m of b.matchs) tot[issue(m.ligne, cid)]++; sauver(); aller(etat.termine ? 'match' : 'accueil', true); dessiner();
  montrer(`<h2>Retour de vacances</h2><p>Du ${dateLe(b.du, { day: 'numeric', month: 'long' })} au ${dateLe(b.au, { day: 'numeric', month: 'long' })}.${b.raison ? ` <b>Tu rentres plus tôt.</b> ${h(b.raison)}` : ''}</p>${b.matchs.length ? `<div class="res-v">${b.matchs.map(m => `<div class="res"><span>${nomClub(m.ligne[0])}</span><b class="${{ g: 'bien', p: 'mal', n: 'moy' }[issue(m.ligne, cid)]}">${m.ligne[2]} - ${m.ligne[3]}</b><span>${nomClub(m.ligne[1])}</span><small>${h(m.titre)}</small></div>`).join('')}</div>` : '<p class="doux">Aucun match pendant ton absence.</p>'}<ul class="puces"><li>Championnat : ${rang}${rang === 1 ? 'er' : 'e'}, ${c[rang - 1].pts} points.</li>${b.refus ? `<li>${b.refus} offre${b.refus > 1 ? 's' : ''} refusée${b.refus > 1 ? 's' : ''} par ton adjoint.</li>` : ''}${b.reponses ? `<li>Il a répondu à ${b.reponses} joueur${b.reponses > 1 ? 's' : ''}.</li>` : ''}${b.messages ? `<li>${b.messages} message${b.messages > 1 ? 's' : ''} à lire.</li>` : ''}</ul>`);
}

function pageFin() {
  const p = etat.palmares[etat.palmares.length - 1];
  return `<section class="bande vert"><div class="pile"><h1>Fin de la saison ${saisonTexte(etat.saison)}</h1>${etat.entraineurs.map(e => { const b = e.bilan[e.bilan.length - 1]; return `<p class="gros">${h(e.nom)} finit ${rg(b.rang)}${b.ligue ? ' de ' + nomComp(b.ligue) : ''} avec ${nomClub(b.club)}. Objectif ${M.tenu(b) ? 'atteint' : 'manqué'} : ${M.nomObjectif(etat, b.club, b.objectif)}.${b.mouv ? ` <b>${b.mouv > 0 ? 'Le club monte' : 'Le club descend'} en ${nomComp(prochaineLigue(b))}.</b>` : ''}${finPrime(b.club)}</p>`; }).join('')}</div></section>
  <section class="bande"><div class="fin-s"><div class="pile">${(p.divisions || []).map(montees).join('')}<h2>Champions</h2>${ligneePalmares(p)}${p.trophees ? `<div class="rang"><button data-gala="${p.saison}">Revoir la soirée des trophées</button><button data-page="musee" data-musee="onze">Le onze de la saison</button><button data-page="selections">${etat.sel?.ete?.some(T => T.id !== 'fndl') ? 'Les compétitions de l’été' : 'Les sélections cet été'}</button></div>` : ''}</div><div class="pile"><h2>Saison suivante</h2>${etat.entraineurs.map((e, i) => EL?.actif() && i !== moi ? '' : choixEte(e, i)).join('')}
  <div class="rang bas">${EL?.actif() ? '<p>La saison suivante commence quand tout le monde est prêt.</p>' : `<button class="fort" data-saison>Lancer la saison ${saisonTexte(etat.saison + 1)}</button>`}</div><p class="petit doux">Les jeunes progressent, les plus anciens déclinent ou arrêtent. ${G.divisions ? G.divisions.ouvert(etat) ? 'Pour le moment, on monte et on descend seulement entre la Ligue 1 et la Ligue 2.' : 'Les montées et les descentes entre la Ligue 1 et la Ligue 2 commencent la saison prochaine.' : ''}</p></div></div></section>`;
}
// La division où un club jouera la saison d'après, quand il vient de monter ou de descendre.
const prochaineLigue = b => { const d = etat.palmares.find(p => p.saison === b.saison)?.divisions?.find(d => [...d.montent, ...d.descendent].includes(b.club)); return d ? b.mouv > 0 ? d.haut : d.bas : b.ligue; };
const montees = d => `<h2>Montées et descentes</h2><div class="mouvs">${[['monte', 'Montent en ' + nomComp(d.haut), d.montent], ['baisse', 'Descendent en ' + nomComp(d.bas), d.descendent]].map(([c, t, l]) => `<div class="${c}"><h3>${icone('fleche')}${h(t)}</h3>${l.map(k => `<p class="${mienne(k) ? 'moi' : ''}">${maillot(M.club(k), 24)}${nomClub(k)}</p>`).join('')}</div>`).join('')}</div>`;
const ligneePalmares = p => `<ul style="margin:0;padding-left:20px">${LIGUES.filter(c => p.champions[c.id]).map(c => `<li>${h(c.nom)} : <b>${nomClub(p.champions[c.id])}</b></li>`).join('')}${[...Object.entries(p.coupes), ...Object.entries(p.nationales || {})].map(([k, v]) => `<li>${h(nomComp(k))} : <b>${nomClub(v)}</b></li>`).join('')}${p.buteur ? `<li>Meilleur buteur : <b>${h(p.buteur.nom)}</b> (${nomClub(p.buteur.club)}), ${p.buteur.buts} buts</li>` : ''}</ul>`;


/* ----- Ton poste : réputation, offres d'autres clubs, ultimatum et renvoi ----- */
const Emp = G.emploi, rg = n => n + (n === 1 ? 'er' : 'e'), majus = t => t[0].toUpperCase() + t.slice(1), nomLigue = k => h(M.champ(M.ligueDe(etat, k)).nom), butTexte = (n, k) => n === 1 ? 'Champion' : majus(M.nomObjectif(etat, k, n).replace(/^l(e|a|es) /, ''));
const renomme = e => { const r = Emp.renom(etat, e); return `<span class="renom">${etoiles(r.n)} ${r.nom}</span>`; };
// Saisons terminées et changements de club, du plus récent au plus ancien.
function parcours(e) {
  const l = [...e.bilan.map(x => [x.saison * 1000 + 700, `${saisonTexte(x.saison)} : ${nomClub(x.club)}, ${rg(x.rang)}${x.ligue ? ' de ' + nomComp(x.ligue) : ''}${x.mouv ? x.mouv > 0 ? ', <b>montée</b>' : ', <b>descente</b>' : ''} (objectif top ${x.objectif})`]), ...(e.postes || []).map(x => [x.s * 1000 + (x.ete ? 701 : x.j), `${x.ete ? 'Été ' + (2026 + x.s) : majus(M.dateJour({ saison: x.s }, x.j).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))} : ${x.r ? 'renvoi' : 'départ'} ${h(Med.du(x.de))}, arrivée ${h(Med.au(x.vers))}`])].sort((a, b) => b[0] - a[0]);
  return l.length ? `<ul class="puces">${l.map(x => `<li>${x[1]}</li>`).join('')}</ul>` : '<p class="doux">Ta première saison est en cours.</p>';
}
function panneauPoste() {
  const e = coach(), g = monG(), p = Emp.poste(etat, e), u = g.ult, non = !Emp.possible(etat);
  const texte = u ? `Il te faut ${u.but} points en 4 matchs de championnat.` : non ? 'La direction ne peut pas te renvoyer.' : p.n === 2 ? 'Si rien ne change, la direction prendra quelqu’un d’autre.' : p.n === 1 ? 'Les résultats sont un peu justes.' : 'La direction te fait confiance.';
  return panneau('Ton poste', `<p class="solidite n${p.n}"><b>${p.nom}</b><span>${texte}</span></p>${u ? `<div class="ultim-j">${jauge(u.pts, u.but, 0)}<span>${Emp.resume(u)}</span></div>` : ''}<div class="mesures"><div>Direction ${jauge(g.confiance)}</div><div>Supporters ${jauge(g.supporters)}</div></div><p>Objectif de la saison : <b>${G.but(etat, monClub())}</b>.${p.joues ? ` Aujourd’hui, tu es <b>${rg(p.place)}</b>.` : ''}</p>
  <div class="quiparle ligne-q"><b>La direction peut te renvoyer</b><div class="choix" role="group" aria-label="La direction peut te renvoyer"><button data-renvois="1" aria-pressed="${!non}">Oui</button><button data-renvois="0" aria-pressed="${non}">Non</button></div></div>`);
}
// Un club à choisir, avec ce qu'il propose.
function carteClub(k, attrs, mot = '', de = '') {
  const f = Emp.fiche(etat, k), c = M.club(k), F = (n, v) => `<span>${n} <b>${v}</b></span>`;
  return `<button class="club-c" ${attrs} style="${couleursDe(k)}">${maillot(c, 36)}<span class="qui-c"><b>${h(c.nom)}</b><small>${mot || nomLigue(k)}${de && Der.entre(de, k) ? `, rival ${flammes(Der.forceDe(de, k))}` : ''}</small></span>${rond(f.force)}<span class="faits-c">${etat.termine ? F('Fini', rg(f.place)) : F('Place', rg(f.place)) + F('Objectif', butTexte(f.but, k))}${F('Transferts', eur(f.budget))}${f.europe ? F('Europe', h(NOMS_COUPES[f.europe].replace('Ligue ', '').replace('des champions', 'Champions'))) : ''}</span></button>`;
}
function ouvrirOffre(refus = '') {
  const e = coach(), q = monG().courtise; if (!q) { if (fen.open) fen.close(); return dire('Cette offre n’est plus valable.'); }
  const A = Emp.fiche(etat, e.club), B = Emp.fiche(etat, q.club), a = M.club(e.club), b = M.club(q.club), D = Der.entre(e.club, q.club), L = (n, f, mieux) => { const x = f(A), y = f(B); return `<tr><td>${x}</td><th scope="row">${n}</th><td class="${mieux > 0 ? 'plus-c' : ''}">${y}</td></tr>`; };
  montrer(`<div class="emploi" tabindex="-1"><header><h2>${h(majus(Med.nomme(q.club)))} te veut</h2><span class="petit doux">${etat.entraineurs.length > 1 ? h(e.nom) + ', réponse' : 'Réponse'} avant le ${jourMois(q.fin)}</span></header>
  <div class="face-c"><table><thead><tr><th scope="col">${maillot(a, 34)}<span>${h(a.nom)}<small>Ton club</small></span></th><td></td><th scope="col">${maillot(b, 34)}<span>${h(b.nom)}<small>${nomLigue(q.club)}</small></span></th></tr></thead><tbody>${L('Niveau', f => f.force, B.force - A.force)}${L('Classement', f => rg(f.place), 0)}${L('Objectif', f => butTexte(f.but, f.club), 0)}${L('Transferts', f => eur(f.budget), B.budget - A.budget)}${L('Europe', f => f.europe ? h(NOMS_COUPES[f.europe]) : 'Non', !A.europe && B.europe ? 1 : 0)}</tbody></table>
  <p>${refus ? `<b>${h(refus)}</b>` : `${D ? etiqRival({ ...D, titre: 'C’est un rival de ton club.' }) + ' Ses supporters t’accueilleront froidement. ' : ''}${h(Emp.pourquoi(etat, q.club))} Si tu pars, ton effectif et tes installations restent ${h(Med.au(e.club))}.`}</p></div>
  <footer><button data-offrenon>Rester ici</button>${e.geste === etat.saison ? '' : '<button data-geste>Demander plus à mon club</button>'}<button class="fort" data-signer="${h(q.club)}">Partir</button></footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
// Renvoi : la fenêtre reste ouverte tant qu'un nouveau club n'est pas choisi.
function renvois() {
  if (!etat || direct || course || gala || parole || conf || fen.open) return; const i = EL?.actif() ? etat.entraineurs[moi].renvoi ? moi : -1 : etat.entraineurs.findIndex(e => e.renvoi); if (i < 0) return;
  if (moi !== i) { moi = i; return dessiner(); } vue.futur = etat.entraineurs[i].renvoi.offres[0]; dessinerRenvoi();
}
function dessinerRenvoi() {
  const e = coach(), r = e.renvoi, k = vue.futur;
  montrer(`<div class="emploi" tabindex="-1"><header><h2>Tu quittes ${h(Med.nomme(e.club))}</h2><span class="petit doux">${etat.entraineurs.length > 1 ? h(e.nom) + ', ' : ''}${dateLe(etat.jour)}</span></header>
  <div><p>${r.but ? `Il fallait ${r.but} points, tu en as pris ${r.pts}. ` : ''}La direction met fin à ton contrat. <b>Choisis ton nouveau club :</b></p><div class="clubs-c">${r.offres.map(x => carteClub(x, `data-futurclub="${h(x)}" aria-pressed="${x === k}"`, '', e.club)).join('')}</div></div>
  <footer><span class="petit doux">Tu peux aussi <button class="lien" data-grace>garder ton poste</button>. La direction ne pourra plus te renvoyer.</span><button class="fort" data-signer="${h(k)}">Signer ${h(Med.au(k))}</button></footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
function signer(vers) {
  const e = coach(), r = Emp.changer(etat, e, vers); if (r) return dire(r); K.suivre(etat); vue.comp = vue.club = vue.journee = vue.tour = vue.msg = vue.eq = null; vue.typeMsg = ''; passe.length = 0; page = 'accueil'; sauver(); fen.close(); scrollTo(0, 0); dessiner(); dire('Bienvenue ' + Med.au(vers) + '.');
}
// Fin de saison : rester, prendre une offre, ou choisir n'importe quel club dans la liste.
const optionsClubs = (v, sauf) => LIGUES.map(c => `<optgroup label="${h(c.nom)}">${options(M.membres(etat, c.id).filter(k => k !== sauf).map(k => [k, M.club(k).nom]), v)}</optgroup>`).join('');
const futurDe = i => { const e = etat.entraineurs[i], v = EL?.actif() && i === moi && EL.futur() || (vue.futurs ||= {})[i]; return v && v !== e.limoge ? v : e.limoge ? Emp.offresEte(etat, e)[0] : e.club; };
function choixEte(e, i) {
  const v = futurDe(i), l = Emp.offresEte(etat, e), C = [...(e.limoge ? [] : [e.club]), ...l], seul = etat.entraineurs.length < 2;
  return `<div class="ete">${e.limoge ? `<p class="alerte">${seul ? '' : h(e.nom) + ' : '}${h(majus(Med.nomme(e.limoge)))} met fin à ton contrat. Choisis un autre club.</p>` : `<p>${seul ? 'Tu peux' : h(e.nom) + ', tu peux'} rester${l.length ? ` ou partir. ${l.length} club${l.length > 1 ? 's te veulent' : ' te veut'}` : ''}. Réputation ${renomme(e)}</p>`}
  <div class="clubs-c">${C.map(k => carteClub(k, `data-choisir="${i}:${h(k)}" aria-pressed="${k === v}"`, k === e.club && !e.limoge ? 'Rester ici' : '', e.limoge || e.club)).join('')}</div>
  <details ${C.includes(v) ? '' : 'open'}><summary>Choisir un autre club</summary><label>${seul ? 'Tous les clubs' : h(e.nom)}<select id="futur${i}" data-futur>${optionsClubs(v, e.limoge)}</select></label></details></div>`;
}

/* ----- Conférences de presse : autour des grands matchs, trois questions au plus ----- */
const Pr = G.presse; let conf = null; // { p : conférence en cours, fin : ce qui suit }
const DEUX = [['moi', 'Moi'], ['adjoint', 'Mon adjoint']], quiParle = (titre, cle, mode, choix = [...DEUX, ['non', 'Personne']]) => `<div class="quiparle"><b>${titre}</b><div class="choix" role="group" aria-label="${titre}">${choix.map(([k, n]) => `<button data-${cle}="${k}" aria-pressed="${mode === k}">${n}</button>`).join('')}</div></div>`;
const bandeConf = V => !V ? '' : V.fait ? `<p class="press-b fait">${icone('micro')}<span><b>Conférence terminée.</b> ${citer(V.fait.une)}</span></p>` : Pr.mode(etat, monClub()) === 'moi' ? `<div class="press-b">${icone('micro')}<span><b>Conférence de presse.</b> ${h(V.raison)}, les journalistes t’attendent.</span><button class="fort" data-conf>Répondre</button><button data-confenvoi>Envoyer l’adjoint</button></div>` : '';
const micro = (x, c, a) => `<g transform="translate(${x} 118) rotate(${a})"><path d="M0 0v-24" stroke="#33445e" stroke-width="3"/><rect x="-4.500" y="-43" width="9" height="16" rx="4.500" fill="#0a0f18" stroke="#4a5d7a"/><rect x="-7" y="-29" width="14" height="10" rx="1.500" fill="${c}"/></g>`;
const sallePresse = k => `<div class="salle" aria-hidden="true"><div class="mur-p">${maillot(k, 30).repeat(20)}</div><svg class="pup" viewBox="0 0 240 150"><use href="#silhouette" x="58" y="0" width="124" height="124"/><path d="M-400 116h1040v40H-400z" fill="#0b1424"/><path d="M-400 116h1040v4H-400z" fill="var(--c2)"/>${micro(82, '#7d3b41', -12)}${micro(101, '#35557f', -6)}${micro(120, '#8d7237', 0)}${micro(139, '#35685a', 6)}${micro(158, '#56497f', 12)}<text x="120" y="141" text-anchor="middle">${h(k.court || k.nom)}</text></svg></div>`;
const pucesEffets = l => `<span class="eff-p">${l.map(([s, t]) => `<i class="${s > 0 ? 'oui' : s < 0 ? 'non' : ''}">${'▼•▲'[s + 1]} ${h(t)}</i>`).join('')}</span>`;
function ouvrirConf(p, fin) { conf = { p, fin }; dessinerConf(); }
function dessinerConf() {
  const { p } = conf, k = M.club(p.cid), n = p.questions.length, q = p.questions[p.i], d = p.dits[p.dits.length - 1], f = p.fini, e = etat.entraineurs.find(x => x.club === p.cid);
  const corps = f ? `<div class="une"><small>À la une, ${h(f.qui.nom)}</small><b>${citer(f.une)}</b></div><p><b>${f.par ? h(f.par) + ' a répondu à ta place.' : 'Ce que ça change :'}</b></p>${pucesEffets(f.effets)}${f.promesse ? '<p class="avis-a">Tu as promis la victoire. Les supporters et la direction s’en souviendront après le match.</p>' : ''}`
    : `${d ? `<p class="dit-p"><span>${citer(d.t)}</span>${pucesEffets(d.effets)}</p>` : ''}<div class="q-p">${avatar({ ...q.qui, media: 1 })}<div><small><b>${h(q.qui.nom)}</b> Question ${p.i + 1} sur ${n}</small><p>${insec(q.t)}</p></div></div><div class="phrases deux-p">${q.choix.map((c, i) => `<button data-repconf="${i}" class="${classeTon(c.sens)}"><b>${citer(c.t)}</b><small>${c.nom}${i === q.avis ? '<em>Conseillé</em>' : ''}${c.x.p && p.moment === 'avant' ? '<em class="promis">Promesse</em>' : ''}</small></button>`).join('')}</div>`;
  montrer(`<div class="parole conf" tabindex="-1" style="--c1:${h(sombre(k.couleurs))};--c2:${h(k.couleurs[1])}"><header><h2>Conférence de presse</h2><span class="petit doux">${etat.entraineurs.length > 1 ? h(e.nom) + ', ' : ''}${h(p.raison)}, ${p.moment === 'avant' ? 'avant' : 'après'} le match contre ${h(Med.nomme(p.adv))}</span></header>${sallePresse(k)}<div class="dire">${corps}</div><footer>${f ? '<button class="fort" data-confquitter>Continuer</button>' : `<button data-confquitter>${d ? 'Arrêter là' : 'Passer'}</button><button data-confadjoint>Envoyer l’adjoint</button>`}</footer></div>`, true); $('.parole', fen).focus({ preventScroll: true });
}
function fermerConf() { const { p, fin } = conf; Pr.arreter(etat, p); conf = null; fen.close(); fin(); }
// Avant un match, l'adjoint répond seul si on le lui a confié.
function confsAdjoint(x) { for (const c of x.ligne.slice(0, 2)) { const V = mienne(c) && Pr.mode(etat, c) === 'adjoint' && Pr.avant(etat, c, x); if (V && !V.fait) Pr.deleguer(etat, Pr.preparer(etat, V)); } }
// Après un match : une fenêtre par entraîneur, à la suite. Sans fin (jeu rapide), seul l'adjoint répond.
function confsApres(m, fin) {
  const file = []; for (const c of cotesHumains(m)) { const V = Pr.apres(etat, m, c); if (!V) continue; const p = Pr.preparer(etat, V, M.notesMatch(etat, m)); if (Pr.mode(etat, m[c].club) === 'adjoint') Pr.deleguer(etat, p); else if (fin) file.push(p); }
  const suivante = () => { const p = file.shift(); if (p) ouvrirConf(p, suivante); else fin?.(); }; suivante();
}

/* Interview obligatoire, seulement après un match entre deux entraîneurs humains : chacun écrit sa réponse et la dit. Rien contre l'ordinateur. */
Interview.scene = () => image3d(); Interview.club = id => M.club(id);
const infosMatch = (m, c) => { const a = m[c], b = m[c === 'dom' ? 'ext' : 'dom'], r = Math.sign(a.buts - b.buts) || (m.tab ? Math.sign(m.tab[0] - m.tab[1]) * (c === 'dom' ? 1 : -1) : 0), k = M.club(b.club); return { club: a.club, resultat: { r, score: `${a.buts} - ${b.buts}`, adv: Sel.code(b.club) ? Sel.le(Sel.code(b.club)) : Med.nomme(b.club) || k.nom }, cle: [etat.saison, etat.jour].join() }; };
function interviews(m, fin, cotes = cotesHumains(m)) {
  const jeu = direct, file = cotes.slice(), infos = c => infosMatch(m, c);
  if (cotes.length < 2) return fin();
  const suivant = () => {
    if (direct !== jeu) return; const c = file.shift(); if (!c) return fin();
    const o = { ...infos(c), nom: (etat.entraineurs.find(e => e.club === m[c].club) || coach()).nom }; Interview.ecrire(o, texte => { if (direct !== jeu) return; if (!direct.x.amical && !direct.x.selection) Med.interview?.(etat, m[c].club, texte, o.resultat); Interview.jouer({ ...o, texte }, suivant); });
  }; suivant();
}

/* ----- Match en direct ----- */
const OCCASIONS = { '': ['frappe juste à côté', 'voit son tir repoussé par le gardien', 'trouve le poteau', 'tire au-dessus'], pen: ['manque son penalty, juste à côté', 'voit son penalty arrêté par le gardien', 'tire son penalty sur le poteau', 'tire son penalty au-dessus'], cf: ['tire son coup franc juste à côté', 'voit son coup franc repoussé par le gardien', 'trouve le poteau sur coup franc', 'tire son coup franc au-dessus'] };
/* Actions en 3D : une seule image 3D pour tout le jeu, préparée au premier match. Le bouton « 3D » les montre ou les cache. */
let trois = null; const veut3d = () => { const v = lire('actions3d'); return v ? v === '1' : !immobile(); };
const image3d = () => { if (!trois) { trois = new Scene3D(); trois.toile.addEventListener('click', () => direct?.t2d?.passer3d()); } return trois; };
function mettre3d() {
  const d = direct; if (!d?.t2d) return; const T = d.t2d; T.genre = e => M.actionDe(etat, d.m, e).g; T.metres = e => { const x = M.actionDe(etat, d.m, e).d; return x && Math.min(x, 32); };
  if (!veut3d()) { T.trois = null; if (trois) trois.montrer(null); etiquette3d(); return; }
  T.trois = image3d(); $('.ecran').insertBefore(trois.toile, $('#derniere')); trois.toile.hidden = true; if (!$('#titre3d')) trois.toile.insertAdjacentHTML('afterend', '<p id="titre3d" hidden></p>');
  // La préparation occupe l'appareil un court instant : elle attend la fin de l'affiche d'un derby.
  new Promise(r => setTimeout(r, !trois.r && d.m.derby && !d.m.minute ? 2000 : 0)).then(() => trois.preparer()).then(ok => { if (!ok && direct === d) { T.trois = null; if (!d.dit3d) { d.dit3d = 1; dire('Les actions en 3D ne marchent pas sur cet appareil. Elles restent vues du dessus.'); } } });
}
const RATES3D = ['À côté', 'Arrêt du gardien', 'Poteau', 'Au-dessus'];
// Nom de l'action, en haut de l'image. Le résultat n'apparaît que quand le ballon a fini sa course.
function etiquette3d() {
  const z = $('#titre3d'); if (!z) return; const T = direct.t2d, x = T.scene?.plan ? T.scene : T.fete?.plan ? T.fete : null, vu = x && trois && !trois.toile.hidden; if (z.hidden !== !vu) z.hidden = !vu; if (!vu) { z.dataset.e = ''; return; }
  const P = x.plan, fin = x === T.fete, e = P.cle + fin; if (z.dataset.e === e) return; z.dataset.e = e; const k = M.club(direct.m[x.cote].club), quoi = P.seance ? 'Tir au but' : P.genre === 'pen' ? 'Penalty' : P.genre === 'cf' ? `Coup franc, ${P.metres} m` : 'Occasion';
  z.innerHTML = `<b>${fin ? P.but ? P.seance ? 'Marqué' : 'But !' : RATES3D[P.v] : quoi}</b><span>${h(x.e.joueur ? P.nom : k.court || k.nom)}${x.e.joueur ? `, ${h(k.court || k.nom)}` : ''}</span>${!fin && (direct.nb3d = (direct.nb3d || 0) + 1) < 3 ? '<small>Touche l’image pour passer</small>' : ''}`; z.className = fin ? P.but ? 'oui' : 'non' : '';
}
function dessinerMatch() {
  const T = direct.t2d, x = T.scene?.plan ? T.scene : T.fete?.plan ? T.fete : null;
  const vu = !!T.trois && T.trois.montrer(x?.plan, x?.t3, () => { const a = x.cote, b = T.autre(a), num = (c, f) => T.equipe(c).filter(f).map(p => p.num); return { att: T.tenues[a], def: T.tenues[b], ga: b === 'dom' ? '#f59e0b' : '#22b8cf', tireur: x.tireur, numA: num(a, p => p.i > 4 && p !== x.tireur), numD: num(b, p => p.i) }; });
  etiquette3d(); if (!vu) T.dessiner();
}
function phrase(e) {
  const k = direct.m[e.cote]?.club, maj = t => t[0].toUpperCase() + t.slice(1);
  if (e.type === 'but') return `But pour ${Sel.code(k) ? h(Sel.le(Sel.code(k))) : nomClub(k)}&nbsp;! ${maj(nomJoueur(e.joueur))}${e.pen ? ', sur penalty' : M.actionDe(etat, direct.m, e).g === 'cf' ? ', sur coup franc' : e.passe ? ', sur une passe de ' + nomJoueur(e.passe) : ''}`;
  if (e.type === 'occasion') return `${maj(nomJoueur(e.joueur))} (${h(M.club(k).court)}) ${OCCASIONS[M.actionDe(etat, direct.m, e).g][e.v]}`;
  if (e.type === 'jaune') return `Carton jaune : ${nomJoueur(e.joueur)} (${h(M.club(k).court)})`;
  if (e.type === 'rouge') return `Carton rouge : ${nomJoueur(e.joueur)} (${h(M.club(k).court)}) est expulsé`;
  if (e.type === 'changement') return `${h(M.club(k).court)} : ${nomJoueur(e.joueur)} remplace ${nomJoueur(e.sort)}`;
  if (e.type === 'texte') return h(e.texte);
  return 'Égalité : on joue la prolongation';
}
const TEMPO = { 1: 1, 2: 2, 3: 5 };
function equipes2d(m) {
  const o = {}; for (const c of ['dom', 'ext']) { const k = M.club(m[c].club), par = new Map(M.effectif(etat, k.id).map(j => [j.id, j])), D = Moteur.DISPOSITIONS[m[c].formation]; o[c] = { couleurs: G.maillots.couleurs(etat, k.id, c === 'dom'), joueurs: D.map(([x, y], i) => { if (k.exterieur) return { id: k.id + i, num: i + 1, nom: k.court, x, y }; const j = par.get(m[c].onze[i]); return j ? { id: j.id, num: j.num ?? i + 1, nom: j.nom.split(' ').slice(-1)[0], x, y } : null; }) }; } return o;
}
function lancerDirect(duel) {
  const x = M.aJouer(etat).find(x => x.ligne.includes(monClub())); if (!x) return;
  confsAdjoint(x); const m = M.commencer(etat, x); direct = { x, m, vue: 'match', autres: EL?.actif() ? EL.autres(x) : M.jouerAutres(etat, x), vitesse: 1, mode: lire('mode2d') || 'forts', pause: true, mi: false, acc: 0, file: [], vus: [], score: [0, 0], stats: null, dit: {} }; if (duel) { direct.duel = duel.ouvrir(m, voirDuel); if (direct.mode !== 'texte') direct.mode = 'forts'; }
  $('#info').textContent = ''; scrollTo(0, 0); dessinerDirect(); direct.t2d = new Match2D($('#pelouse'), equipes2d(m), !!m.derby); mettre3d(); direct.t2d.possession(m.possession); photoStats(); direct.avant = performance.now(); direct.image = requestAnimationFrame(image2d);
  afficheDerby(m, () => causeries(m, 'avant', () => { direct.pause = false; majDirect(); Gui.regarder(); }));
}
const coupEnvoi = m => `Coup d’envoi${m.derby ? ' ' + h(m.derby.du) : ''}.`;
// Derby : une affiche aux couleurs des deux clubs, moins de deux secondes avant le vestiaire. Un geste la ferme.
function afficheDerby(m, fin) {
  if (!m.derby || immobile()) return fin(); const D = m.derby, d = document.createElement('div'), C = [m.dom, m.ext].map(c => M.club(c.club)), coul = couleursMatch(m); let t = 0;
  d.id = 'affiche'; d.setAttribute('role', 'img'); d.setAttribute('aria-label', `${D.titre} : ${C[0].nom} contre ${C[1].nom}`);
  d.innerHTML = `${C.map((k, i) => `<div class="camp-a c${i}" style="--c:${h(coul[i])};--t:${clarte(coul[i]) > 150 ? '#0b1420' : '#fff'}"><span>${maillot(k, 130)}<b>${h(k.nom)}</b></span></div>`).join('')}<div class="titre-a">${flammes(D.f)}<h1>${h(D.titre)}</h1><p>${h(direct.x.titre)}</p></div>`;
  const fermer = () => { if (!d.isConnected) return; clearTimeout(t); d.remove(); if (direct?.m === m) fin(); }; d.addEventListener('click', ev => { ev.stopPropagation(); fermer(); }); document.body.append(d); t = setTimeout(fermer, 1900);
}
/* Préparer un derby : un seul choix, avec l'avis de l'adjoint. r : ce que le choix a changé. */
function ouvrirDerby(r) {
  const cid = monClub(), P = r ? r.P : Der.possible(etat, cid); if (!P) return dire('Ce match n’est plus à préparer.'); const C = P.x.ligne.slice(0, 2).map(k => M.club(k)), a = r ? null : Der.avis(etat, cid, P);
  montrer(`<div class="emploi derby-f" tabindex="-1"><header><h2>${flammes(P.f)} ${h(P.titre)}</h2><span class="petit doux">${etat.entraineurs.length > 1 ? h(coach().nom) + ', ' : ''}${majus(Der.dans(P.q))}, ${h(P.x.titre)}</span></header>
  <div><div class="face-r"><b>${maillot(C[0], 30)}${h(C[0].nom)}</b><span>contre</span><b>${maillot(C[1], 30)}${h(C[1].nom)}</b>${bilanRival(Der.bilan(etat, cid, P.adv))}</div>${r ? `<p class="bulle moi">${h(r.nom)}</p>${listeEffets(r.ef)}` : `<p class="avis-a"><b>${h(a.nom)}</b> ${h(a.t)}</p><div class="phrases">${Object.entries(Der.PREPAS).map(([k, p]) => `<button data-prepa="${k}" class="${classeTon(p.s)}"><b>${h(p.nom)}</b><small>${h(p.aide)}${k === a.k ? '<em>Conseillé</em>' : ''}</small></button>`).join('')}</div>`}</div>
  <footer>${r ? '<button class="fort" data-fermer>Continuer</button>' : '<button data-fermer>Plus tard</button>'}</footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
/* ----- Primes promises : avant un grand match, ou pour un objectif de la saison ----- */
const Prm = G.primes;
// Sur la ligne d'infos du match : la prime déjà promise, ou le bouton pour en promettre une.
function ligneePrime(cid) {
  const p = Prm.promise(etat, cid); if (p) return `<span class="prime-ok">${icone('argent')}Prime promise : ${eurN(p.k)}</span>`;
  return Prm.mode(etat, cid) !== 'non' && Prm.possible(etat, cid) ? `<button class="changer" data-prime>${icone('argent')}Promettre une prime</button>` : '';
}
const finPrime = cid => { const q = etat.gestion[cid]?.pbut; return q?.fin ? ` Prime d’objectif : ${q.fin > 0 ? eurN(q.m) + ' versés aux joueurs' : 'rien à payer'}.` : ''; };
// r : ce que la promesse a changé.
function ouvrirPrime(r) {
  const cid = monClub(), P = r ? r.P : Prm.possible(etat, cid); if (!P) return dire('Aucune prime à promettre pour le moment.'); const C = P.x.ligne.slice(0, 2).map(k => M.club(k)), a = r ? null : Prm.conseil(etat, cid, P), E = Prm.enveloppe(etat, cid);
  montrer(`<div class="emploi derby-f prime-f" tabindex="-1"><header><h2>${icone('argent')}${r ? 'Prime promise' : 'Promettre une prime'}</h2><span class="petit doux">${etat.entraineurs.length > 1 ? h(coach().nom) + ', ' : ''}${majus(Prm.dans(P.q))}, ${h(P.x.titre)}</span></header>
  <div><div class="face-r"><b>${maillot(C[0], 30)}${h(C[0].nom)}</b><span>contre</span><b>${maillot(C[1], 30)}${h(C[1].nom)}</b><span class="raison-p">${h(P.raison)}</span></div>
  ${r ? `<p class="bulle moi">${h(r.nom)} de ${eurN(r.k)} si on gagne ce match.</p>${listeEffets(r.ef)}` : `<p class="avis-a"><b>${h(a.nom)}</b> ${h(a.t)}</p><div class="phrases">${Prm.choix(etat, cid).map(x => `<button data-prime="${x.n}" class="ton-oui n${x.n}" ${x.refus ? 'disabled' : ''}><b><span>${h(x.nom)}</span><span>${eurN(x.k)}</span></b><small>${x.refus ? h(x.refus) : `Environ ${eurN(x.parJoueur)} par joueur. L’équipe sera ${Prm.direForce(x.force)}.${x.n === a.n ? '<em>Conseillé</em>' : ''}`}</small></button>`).join('')}</div><p class="petit doux">Payée seulement en cas de victoire. Budget des primes de match : il reste ${eurN(E.reste)} sur ${eurN(E.total)}.</p>`}</div>
  <footer>${r ? '<button class="fort" data-fermer>Continuer</button>' : '<button data-fermer>Plus tard</button>'}</footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
// Un tableau : un objectif par ligne, une somme par colonne. Une touche suffit.
function ouvrirPrimeBut(r) {
  const cid = monClub(), non = !r && Prm.empeche(etat, cid), l = r || non ? [] : Prm.buts(etat, cid); if (non) return dire(non); if (!r && !l.length) return dire('Aucun objectif possible en ce moment.'); const a = r ? null : Prm.conseilBut(etat, cid, l);
  montrer(`<div class="emploi derby-f prime-f" tabindex="-1"><header><h2>${icone('argent')}Prime d’objectif</h2><span class="petit doux">Payée seulement si l’objectif est atteint</span></header>
  <div>${r ? `<p class="bulle moi">${eurN(r.k)} de prime pour cet objectif : ${h(r.nom[0].toLowerCase() + r.nom.slice(1))}.</p>${listeEffets(r.ef)}` : `<p class="avis-a"><b>${h(a.nom)}</b> ${h(a.t)}</p><table class="primes-t"><thead><tr><th scope="col">Objectif</th><th scope="col">Petite</th><th scope="col">Bonne</th><th scope="col">Grosse</th></tr></thead><tbody>${l.map(b => `<tr><th scope="row"><b>${h(b.nom)}</b><small>${h(b.ou)}${b.k === a.k ? '<em>Conseillé</em>' : ''}</small></th>${b.niveaux.map(x => `<td><button data-primebut="${b.k}:${x.n}" aria-label="${h(b.nom)}, ${['petite', 'bonne', 'grosse'][x.n - 1]} prime de ${eurN(x.k)}">${eurN(x.k)}</button></td>`).join('')}</tr>`).join('')}</tbody></table><p class="petit doux">Plus la prime est grosse, plus l’équipe est motivée dans cette compétition. Une seule prime d’objectif à la fois.</p>`}</div>
  <footer>${r ? '<button class="fort" data-fermer>Continuer</button>' : '<button data-fermer>Plus tard</button>'}</footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
function panneauPrimes() {
  const cid = monClub(), g = monG(), p = Prm.promise(etat, cid), P = Prm.possible(etat, cid), q = g.pbut, E = Prm.enveloppe(etat, cid), non = Prm.empeche(etat, cid), ligne = (t, d, b) => `<div><span><b>${t}</b><small>${d}</small></span>${b}</div>`, retirer = k => `<button data-primeretirer="${k}">Retirer</button>`;
  return panneau('Primes des joueurs', `<label class="prime-s">À chaque victoire<select id="prime">${options([['0', 'Aucune'], ['1', 'Normale'], ['2', 'Élevée']], String(g.prime || 0))}</select></label><p class="petit doux">Environ ${eur(Math.round(G.masse(etat, cid) * .0016))} par niveau et par victoire. Elle améliore le moral.</p>
  <div class="primes-l">${ligne('Grand match', p ? `${eurN(p.k)} promis si on gagne le prochain match` : P ? `${h(P.raison)}, ${Prm.dans(P.q)}` : 'Tu pourras en promettre une 6 jours avant', p ? retirer('match') : P ? '<button class="fort" data-prime>Promettre</button>' : '')}
  ${ligne('Objectif de la saison', q ? `${h(Prm.nomBut(etat, cid, q.k))} : ${q.fin ? q.fin > 0 ? eurN(q.m) + ' versés' : 'rien à payer' : eurN(q.m) + ' promis'}` : 'Un titre, une coupe, l’Europe ou le maintien', q && !q.fin ? retirer('but') : non ? '' : '<button class="fort" data-primebut>Promettre</button>')}</div>
  <p class="petit doux">Une prime promise n’est payée que si elle est gagnée. Budget des primes de match : il reste ${eurN(E.reste)} sur ${eurN(E.total)}.</p>`);
}
const photoStats = () => { const s = c => ({ tirs: c.tirs, cadres: c.cadres, xg: c.xg, corners: c.corners, fautes: c.fautes, jaunes: c.jaunes.length, exclus: c.exclus.length }); direct.stats = { dom: s(direct.m.dom), ext: s(direct.m.ext), pos: direct.m.possession }; };
// Match en direct contre un autre joueur (table, dans en-ligne.js). Les gestes partent au serveur et reviennent datés, dans le même ordre pour les deux.
function voirDuel(quoi, cote, r) {
  if (['mot', 'geste', 'issue'].includes(quoi)) { if (quoi === 'mot' && r) direct.vus.push({ min: direct.m.minute, type: 'texte', texte: r.de + ' : « ' + r.t + ' »' }); direct.sale = true; EL.voirTension(quoi, cote, r); if (quoi === 'issue') { $('#commandes').dataset.e = ''; majDirect(); } return; }
  const d = direct, m = d?.m; if (!d) return; const mien = cote && m[cote].club === monClub();
  if (quoi === 'pause') { d.vue = 'apercu'; photoStats(); majDirect(); const c = m.dom.club === monClub() ? 'dom' : 'ext'; if (Ves.mode(etat, monClub()) === 'moi' && !d.duel?.vieux(46)) { parole = { m, moment: 'mi', file: [c], fin: v => { d.vue = v === 'banc' ? 'tactique' : 'apercu'; majDirect(); banc(); } }; dessinerParole(); } return; }
  if (quoi === 'reprise') { if (parole) { parole = null; fen.close(); } if (d.vue === 'apercu') d.vue = 'match'; majDirect(); banc(); return; }
  if (quoi === 'mi' || quoi === 'cri') { if (!r || !mien) return; const t = `« ${r.phrase} » ${r.texte}`; if (quoi === 'cri') d.dit[periode(m) + cote] = t; else d.dit['mi' + cote] = 1; reveler({ min: m.minute, type: 'texte', texte: (r.par ? r.par + ' parle au vestiaire : ' : '') + t }); dire(r.effets[0][1]); return banc(); }
  if (['formation', 'echanger', 'remplacer'].includes(quoi) && r) d.t2d.placer(equipes2d(m));
  if (!mien) return; d['sort' + cote] = d['entre' + cote] = null; const nom = id => M.joueur(etat, id).nom;
  if (!r) dire(quoi === 'echanger' ? 'Le gardien ne peut pas changer de place.' : quoi === 'tactique' || quoi === 'formation' ? '' : 'Ce changement n’est pas possible.');
  else if (quoi === 'remplacer') dire(`${nom(r.entre)} remplace ${nom(r.sort)}.`); else if (quoi === 'echanger') dire('Ils échangent leurs places.'); else if (quoi === 'formation') dire('Nouvelle formation : ' + r.f + '.');
  banc();
}
function agirDuel(a) { const d = direct; if (d.finVu || d.m.fin) return; d.duel.agir(a); if (d.t2d.occupe || d.file.length) dire('C’est noté, à la fin de l’action.'); }
function avancerDuel(dt) {
  const d = direct, T = d.t2d, X = d.duel, H = $('#el-horloge'); EL.battre(); if (d.finVu) { X.pas(); return; } if (H && !d.finVu) { const t = X.montre(); if (H.textContent !== t) H.textContent = t; }
  if (T.occupe) { if (T.en3d && X.maintenant() - X.heure(d.m.minute) > 30000) T.passer3d(); T.avancer(dt); if (d.sale) majDirect(); return; }
  if (d.file.length) { const e = d.file.shift(); if (['but', 'occasion'].includes(e.type) && d.mode !== 'texte' && !X.vieux(e.min, e.type === 'but')) T.jouer(e, x => reveler(x)); else reveler(e); if (d.sale) majDirect(); return; }
  if (d.sale) { photoStats(); majDirect(); }
  if (d.m.fin) { d.finVu = true; d.vue = 'apercu'; if (parole) { parole = null; fen.close(); } photoStats(); majDirect(); return EL.ouvrirFace(); }
  d.acc += dt; if (!X.pause() && X.maintenant() > 0) T.avancer(dt * 1.5);
  if (d.acc < (X.maintenant() - X.heure(d.m.minute + 1) > 1500 ? .08 : .2) && !X.vieux(d.m.minute + 1)) return; const l = X.pas(); if (!l) return;
  d.acc = 0; d.file.push(...l); T.possession(d.m.possession); if (!l.some(e => e.type === 'but')) photoStats(); majDirect();
}
function image2d(t) {
  const d = direct; if (!d) return; d.image = requestAnimationFrame(image2d); const dt = Math.min(.2, (t - d.avant) / 1000); d.avant = t; if (!d.t2d) return;
  if (!d.pause && (!d.finVu || d.duel && !d.duel.tension.issue)) d.duel ? avancerDuel(dt) : avancerDirect(dt * TEMPO[d.vitesse]);
  if (d.mode !== 'texte') dessinerMatch();
}
function reveler(e) { const d = direct; d.vus.push(e); if (e.type === 'but') d.score[e.cote === 'dom' ? 0 : 1]++; if (['changement', 'rouge'].includes(e.type)) d.t2d.placer(equipes2d(d.m)); d.sale = true; }
function avancerDirect(dt) {
  const d = direct, T = d.t2d;
  if (T.occupe) { T.avancer(T.en3d ? dt / TEMPO[d.vitesse] * [1, 1.4, 2.2][d.vitesse - 1] : dt); if (d.sale) majDirect(); return; }
  if (d.file.length) { const e = d.file.shift(); if (['but', 'occasion'].includes(e.type) && d.mode !== 'texte' && (e.type === 'but' || d.mode === 'entier' || T.trois || e.v === 1 || e.v === 2)) T.jouer(e, x => reveler(x)); else reveler(e); if (d.sale) majDirect(); return; }
  if (d.sale) { photoStats(); majDirect(); }
  if (d.m.fin && d.m.tab && T.trois?.pret && d.mode !== 'texte') { // tirs au but : un par un
    d.seance ??= { l: M.seanceDe(etat, d.m), s: [0, 0] }; const e = d.seance.l.shift(); if (e) { T.jouer(e, () => { if (e.type === 'but') d.seance.s[+(e.cote === 'ext')]++; d.sale = true; }); return majDirect(); }
  }
  if (d.m.fin) { d.finVu = true; d.vue = 'apercu'; photoStats(); return majDirect(); }
  if (d.m.minute === 45 && !d.mi) { d.mi = d.pause = true; d.vue = 'apercu'; Ves.mitemps(etat, d.m); photoStats(); majDirect(); return causeries(d.m, 'mi', reprise); }
  T.avancer(d.mode === 'entier' ? dt : dt * 1.5); d.acc += dt; const duree = d.mode === 'entier' ? 2.2 : d.mode === 'forts' ? .22 : .5;
  if (d.acc >= duree) { d.acc = 0; d.file.push(...M.minute(etat, d.m)); T.possession(d.m.possession); if (!d.file.some(e => e.type === 'but')) photoStats(); majDirect(); }
}
// Montre ou cache les scènes 3D, à tout moment du match.
const bouton3d = () => direct.mode === 'texte' ? '' : `<button data-actions3d aria-pressed="${veut3d()}" aria-label="Voir les actions en 3D">${veut3d() ? '3D : oui' : '3D : non'}</button>`;
function dessinerDirect() {
  const m = direct.m, k = [M.club(m.dom.club), M.club(m.ext.club)];
  app.innerHTML = `<main class="jour" data-vue="${direct.vue}"><header class="bandeau"><b id="temps"></b><i class="trait" style="background:${k[0].couleurs[0]}"></i><b>${h(k[0].court || k[0].nom)}</b><span class="score" id="score"></span><b>${h(k[1].court || k[1].nom)}</b><i class="trait" style="background:${k[1].couleurs[0]}"></i><span class="petit doux titre">${m.derby ? etiqRival(m.derby) : ''}${h(direct.x.titre)}</span><div id="tetecmd"></div></header>
    <div class="direct"><div class="pan"><div class="ecran"><canvas id="pelouse" role="img" aria-label="Match vu du dessus"></canvas><p id="derniere" role="status"></p><div class="rang centre" id="commandes"></div>${direct.duel ? EL.blocBanc() : ''}</div>
    <section class="panneau" id="apercu"></section><section id="banc"></section><section class="panneau" id="notes"></section><section class="panneau" id="stats"></section><section class="panneau" id="ailleurs"></section></div>
    <nav class="outils" aria-label="Vues du match">${[['match', 'Match', 'stade'], ['tactique', 'Changements', 'echange'], ['apercu', 'Aperçu', 'joueur'], ['notes', 'Notes', 'etoile'], ['stats', 'Stats', 'stats'], ['scores', 'Autres scores', 'coupe']].map(([v, n, i]) => `<button data-vue="${v}" aria-pressed="${direct.vue === v}">${icone(i)}<span>${n}</span></button>`).join('')}</nav></div></main>`;
  majDirect(); caleFond();
}
const anneauStat = (n, a, b, c, f = x => x) => { const p = a + b ? a / (a + b) * 100 : 50; return `<div class="anstat"><span>${n}</span><div><b>${f(a)}</b><i style="background:conic-gradient(from 180deg,${c[0]} 0 ${p}%,${c[1]} ${p}% 100%)"></i><b>${f(b)}</b></div></div>`; };
// Deux couleurs assez différentes pour les barres et les anneaux.
function couleursMatch(m) { const a = M.club(m.dom.club).couleurs, b = M.club(m.ext.club).couleurs, rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), d = (x, y) => rgb(x).reduce((t, v, i) => t + Math.abs(v - rgb(y)[i]), 0), v = c => clarte(c) < 45 ? '#5d6b80' : c, x = v(a[0]); return [x, [b[0], b[1], '#e8eef7', '#19c795'].map(v).find(c => d(c, x) > 150)]; }
function majDirect() {
  const d = direct, m = d.m; d.sale = false; if (!$('#score')) return; $('#score').textContent = d.score.join(' - ');
  $('#temps').textContent = d.finVu ? (m.tab ? 'Tirs au but ' + m.tab.join(' - ') : 'Terminé') : d.seance ? 'Tirs au but ' + d.seance.s.join(' - ') : (d.pause || d.duel?.pause()) && m.minute === 45 ? 'Mi-temps' : (m.minute || 1) + "'";
  $('.jour').dataset.vue = d.vue; for (const b of document.querySelectorAll('.outils button')) b.setAttribute('aria-pressed', b.dataset.vue === d.vue);
  const s = d.stats, c = d.couleurs ??= couleursMatch(m), v2 = n => n.toFixed(2).replace('.', ',');
  if (s && d.vue === 'stats') { const v = (n, a, b, f = x => x) => `<div class="stat"><b>${f(a)}</b><span>${n}</span><b>${f(b)}</b><div class="duelbarre" style="background:${c[1]}"><i style="width:${a + b ? a / (a + b) * 100 : 50}%;background:${c[0]}"></i></div></div>`; $('#stats').innerHTML = `<h2>Statistiques</h2>` + v('Possession', s.pos, 100 - s.pos, n => n + ' %') + v('Tirs', s.dom.tirs, s.ext.tirs) + v('Tirs cadrés', s.dom.cadres, s.ext.cadres) + v('Buts attendus', s.dom.xg, s.ext.xg, v2) + v('Corners', s.dom.corners, s.ext.corners) + v('Fautes', s.dom.fautes, s.ext.fautes) + v('Cartons jaunes', s.dom.jaunes, s.ext.jaunes) + v('Cartons rouges', s.dom.exclus, s.ext.exclus); }
  if (s && d.vue === 'apercu') {
    const buts = q => d.vus.filter(e => e.type === 'but' && e.cote === q).map(e => `<span>${e.joueur ? h(M.joueur(etat, e.joueur).nom.split(' ').slice(-1)[0]) : 'But'} ${e.min}'${e.pen ? ' (pen.)' : ''}</span>`).join('');
    $('#apercu').innerHTML = `<div class="resume"><div>${maillot(M.club(m.dom.club), 54)}</div><b class="score">${d.score.join(' - ')}</b><div>${maillot(M.club(m.ext.club), 54)}</div><div class="buteurs">${buts('dom')}</div><span></span><div class="buteurs">${buts('ext')}</div></div>
      <div class="posses"><b>${s.pos} %</b><div><span>Possession</span><div class="duelbarre" style="background:${c[1]}"><i style="width:${s.pos}%;background:${c[0]}"></i></div></div><b>${100 - s.pos} %</b></div>
      <div class="anneaux">${anneauStat('Tirs', s.dom.tirs, s.ext.tirs, c)}${anneauStat('Tirs cadrés', s.dom.cadres, s.ext.cadres, c)}${anneauStat('Fautes', s.dom.fautes, s.ext.fautes, c)}${anneauStat('Cartons jaunes', s.dom.jaunes, s.ext.jaunes, c)}${anneauStat('Cartons rouges', s.dom.exclus, s.ext.exclus, c)}${anneauStat('Corners', s.dom.corners, s.ext.corners, c)}</div>
      <div class="fil" id="fil" role="log">${d.vus.slice().reverse().map(e => `<p class="${e.type}"><span>${e.min}'</span><span>${phrase(e)}</span></p>`).join('') || `<p><span></span><span>${coupEnvoi(m)}</span></p>`}</div>`;
  }
  if (d.vue === 'notes') { const N = M.notesMatch(etat, m); $('#notes').innerHTML = `<h2>Notes des joueurs</h2><div class="deux">${['dom', 'ext'].filter(q => !M.club(m[q].club).exterieur).map(q => { const l = M.effectif(etat, m[q].club).filter(j => N[j.id]); return l.length ? `<div><h3>${nomClub(m[q].club)}</h3><div class="liste">${l.sort((a, b) => N[b.id] - N[a.id]).map(j => `<div><span class="corps"><span class="poste p${j.poste}">${j.poste}</span> <b>${h(j.nom)}</b></span><b class="${N[j.id] >= 7 ? 'bien' : N[j.id] < 5.8 ? 'mal' : ''}">${N[j.id].toFixed(1).replace('.', ',')}</b></div>`).join('')}</div></div>` : ''; }).join('')}</div>`; }
  if (d.vue === 'scores') { const min = d.finVu ? 200 : m.minute, sc = d.autres.map(a => [0, 1].map(i => a.buts.filter(b => b[1] === i && b[0] <= min).length)); $('#ailleurs').innerHTML = `<h2>Autres scores</h2>${d.autres.map((a, i) => `<div class="${a.buts.some(b => b[0] <= min && b[0] > min - 4) ? 'chaud' : ''}"><span>${nomClub(a.clubs[0])}</span><b>${sc[i].join(' - ')}</b><span>${nomClub(a.clubs[1])}</span></div>`).join('') || '<p class="doux">Pas d’autre match de cette compétition en ce moment.</p>'}`; }
  const der = d.vus[d.vus.length - 1]; $('#derniere').innerHTML = der ? `<b>${der.min}'</b> ${phrase(der)}` : coupEnvoi(m); $('#derniere').className = der?.type || '';
  const e = [d.finVu, d.pause, d.vitesse, d.mode, d.vue, veut3d()].join(); if ($('#commandes').dataset.e !== e) { $('#commandes').dataset.e = e; $('.ecran').classList.toggle('sansimage', d.mode === 'texte');
    $('#tetecmd').innerHTML = d.finVu ? d.duel && !d.interviews ? '' : '<button class="fort" data-fini>Continuer</button>' : d.duel ? `<b id="el-horloge" role="timer" aria-label="Vitesse et temps">${d.duel.montre()}</b>` : `<button class="fort" data-pause aria-label="${d.pause ? 'Reprendre' : 'Pause'}">${icone(d.pause ? 'lecture' : 'pause')}<span>${d.pause ? 'Reprendre' : 'Pause'}</span></button>`;
    $('#commandes').innerHTML = d.finVu ? '' : d.duel ? `<div class="choix" role="group" aria-label="Affichage">${[['forts', 'Temps forts'], ['texte', 'Texte seul']].map(([k, n]) => `<button data-mode="${k}" aria-pressed="${d.mode === k}">${n}</button>`).join('')}</div>${bouton3d()}` : `<div class="choix" role="group" aria-label="Vitesse">${[1, 2, 3].map(v => `<button data-vitesse="${v}" aria-pressed="${d.vitesse === v}">x${TEMPO[v]}</button>`).join('')}</div><div class="choix" role="group" aria-label="Affichage">${[['forts', 'Temps forts'], ['entier', 'Match entier'], ['texte', 'Texte seul']].map(([k, n]) => `<button data-mode="${k}" aria-pressed="${d.mode === k}">${n}</button>`).join('')}</div>${bouton3d()}<button class="son" data-musique aria-label="Musique">${icone('note')}</button><button data-boutfin>Aller à la fin</button>`;
    banc(); }
}
// Changements pendant le match : on touche le joueur qui sort et celui qui entre, dans l'ordre qu'on veut, ou on glisse une carte sur l'autre.
function banc() {
  const m = direct.m, z = $('#banc'), haut = z.querySelector('.defilant')?.scrollTop; if (direct.vue !== 'tactique') { z.innerHTML = ''; return; }
  const nation = direct.x.selection; z.innerHTML = ['dom', 'ext'].filter(c => nation ? m[c].club === Sel.id(nation) : EL?.actif() ? m[c].club === monClub() : mienne(m[c].club)).map(cote => {
    const c = m[cote], D = Moteur.DISPOSITIONS[c.formation], ps = Moteur.postes(c.formation), par = new Map(M.effectif(etat, c.club).map(j => [j.id, j])), rempl = M.groupe(etat, c.club).filter(j => !c.onze.includes(j.id) && !c.sortis.includes(j.id) && !c.exclus.includes(j.id) && !M.blesse(etat, j.id)), so = direct['sort' + cote], en = direct['entre' + cote], js = so && par.get(so), je = en && par.get(en), pp = so && ps[c.onze.indexOf(so)], reste = 5 - c.entres.length, onglet = direct.onglet || 'joueurs';
    rempl.sort((a, b) => pp ? M.valeur(etat, b, pp) - M.valeur(etat, a, pp) : b.note - a.note);
    const O = {
      joueurs: () => `${direct.duel ? `<div class="ligne-q"><b>Mon adjoint fait les changements</b><div class="choix" role="group" aria-label="Mon adjoint fait les changements"><button data-adjointduel="1" aria-pressed="${direct.duel.adjoint[cote]}">Oui</button><button data-adjointduel="0" aria-pressed="${!direct.duel.adjoint[cote]}">Non</button></div></div>` : ''}<div class="consigne"><b>${js ? h(js.nom) + ' sort' : je ? h(je.nom) + ' entre' : `${reste} changement${reste > 1 ? 's' : ''} possible${reste > 1 ? 's' : ''}`}</b><span class="petit">${js ? reste ? 'Touche celui qui entre, ou un autre joueur du terrain pour échanger leurs places.' : 'Touche un autre joueur du terrain pour échanger leurs places.' : je ? 'Touche sur le terrain le joueur qui sort.' : reste ? 'Touche un joueur du terrain puis son remplaçant, ou fais glisser une carte sur l’autre.' : 'Tu peux encore échanger deux joueurs du terrain.'}</span></div><div class="cjs">${rempl.map(j => carteJ(j, `data-entrer="${h(j.id)}" data-cote="${cote}" ${reste ? '' : 'disabled'}`, { ...(pp ? { p: pp } : {}), id: j.id, cls: j.id === en ? 'choisi' : '' })).join('')}</div>`,
      plan: () => `<label>Formation<select data-formdirect="${cote}">${options(Object.keys(FORMATIONS).map(f => [f, f]), c.formation)}</select></label><label>Style<select data-tactique="${cote}">${options(Object.entries(TACTIQUES).map(([k, t]) => [k, t.nom]), c.tactique)}</select></label>${Object.values(reglettes(c.consignes, `data-cote="${cote}" data-consignedirect`)).flat().join('')}`,
      discours: () => m.minute === 45 && (direct.pause || direct.duel?.pause()) && !direct.dit['mi' + cote] ? `<p>C’est la mi-temps. Les joueurs t’écoutent.</p><button class="fort" data-parlermi="${cote}">Parler au vestiaire</button>` : direct.dit[periode(m) + cote] ? `<p>${h(direct.dit[periode(m) + cote])}</p><p class="petit doux">Tu pourras les encourager de nouveau à la période suivante.</p>` : `<p class="petit doux">Une fois par période, depuis le bord du terrain.</p><div class="phrases">${Ves.preparerCauserie(etat, m, cote, 'cri').choix.map(x => `<button data-ton="${x.ton}" data-cote="${cote}" class="${classeTon(x.sens)}"><b>${h(x.t)}</b><small>${x.nom}</small></button>`).join('')}</div>`,
    };
    return `<div class="compo"><div><div class="terrain3">${LIGNES}${D.map(([x, y, s], i) => { const j = par.get(c.onze[i]); return j ? carteJ(j, `data-sortir="${h(j.id)}" data-cote="${cote}" ${direct.finVu ? 'disabled' : ''}`, { id: j.id, p: ps[i], sigle: s, cls: j.id === so ? 'choisi' : c.jaunes.includes(j.id) ? 'averti' : '', style: placeSur(x, y) }) : ''; }).join('')}</div></div><div class="cotedroit">
    ${direct.finVu ? panneau('Changements', '<p class="doux">Le match est terminé.</p>') : `<div class="onglets">${[['joueurs', 'Joueurs'], ['plan', 'Tactique'], ...(nation || direct.x.amical ? [] : [['discours', 'Parler']])].map(([k, n]) => `<button data-ongletdirect="${k}" ${k === onglet ? 'aria-current="true"' : ''}>${n}</button>`).join('')}</div><div class="panneau defilant">${O[onglet]()}</div>`}</div></div>`; }).join('');
  if (haut && z.querySelector('.defilant')) z.querySelector('.defilant').scrollTop = haut;
}
/* Causeries : avant le match, à la pause et après. Chacune se passe d'un geste ou se confie à l'adjoint. */
const insec = t => h(t).replace(/ (?=[!?:;»])/g, '\u00a0'), citer = t => `«\u00a0${insec(t)}\u00a0»`;
let parole = null; // { m, moment, file : côtés à qui parler, fin, p : situation, r : réaction }
const periode = m => m.minute <= 45 ? 'p1' : m.minute <= 90 ? 'p2' : 'p3';
const cotesHumains = m => direct?.duel ? ['dom', 'ext'] : ['dom', 'ext'].filter(c => EL?.actif() ? m[c].club === monClub() : mienne(m[c].club)).sort((a, b) => (m[b].club === monClub()) - (m[a].club === monClub()));
const raconter = (m, r) => { if (direct?.m === m) { direct.vus.push({ min: m.minute, type: 'texte', texte: `${r.par ? r.par + ' parle' : 'Tu parles'} au vestiaire : « ${r.phrase} » ${r.texte}` }); direct.sale = true; } };
// fin(v) : v dit comment la dernière fenêtre s'est fermée (suite, passe ou banc), rien si aucune ne s'est ouverte.
function causeries(m, moment, fin) {
  const file = []; for (const c of cotesHumains(m)) { const v = Ves.mode(etat, m[c].club), q = direct?.duel && v !== 'non' ? 'adjoint' : v; if (q === 'adjoint') { raconter(m, Ves.parler(etat, m, c, moment, '', true)); if (direct) direct.dit[moment + c] = 1; } else if (q === 'moi') file.push(c); }
  if (!file.length) return fin(); parole = { m, moment, file, fin }; dessinerParole();
}
const TITRES_P = { avant: 'Avant le match', mi: 'À la mi-temps', apres: 'Après le match' }, SUITES_P = { avant: 'Au match', mi: 'Reprendre le match', apres: 'Continuer' };
function dessinerParole() {
  const { m, moment, r } = parole, cote = parole.file[0], cid = m[cote].club, adv = m[cote === 'dom' ? 'ext' : 'dom'].club, p = parole.p ??= Ves.preparerCauserie(etat, m, cote, moment), e = etat.entraineurs.find(x => x.club === cid), mo = p.moral;
  const fini = moment === 'apres', papier = p.fav > 3 ? fini ? 'Vous étiez favoris' : 'Vous êtes favoris' : p.fav > 1 ? fini ? 'Vous partiez devant' : 'Vous partez devant' : p.fav >= -1 ? 'Équipes proches' : p.fav >= -3 ? fini ? 'Ils partaient devant' : 'Ils partent devant' : fini ? 'Ils étaient favoris' : 'Ils sont favoris', score = `${Math.max(m.dom.buts, m.ext.buts)}-${Math.min(m.dom.buts, m.ext.buts)}`, etatM = moment === 'avant' ? papier : p.ecart > 0 ? (moment === 'mi' ? 'Vous menez ' : 'Victoire ') + score : p.ecart ? (moment === 'mi' ? 'Vous êtes menés ' : 'Défaite ') + score : 'Égalité ' + score + (moment === 'apres' && m.tab ? p.res > 0 ? ', gagné aux tirs au but' : ', perdu aux tirs au but' : '');
  const faits = [`<span>${etatM}</span>`, moment !== 'avant' ? `<span>${papier}</span><span>Tirs ${m[cote].tirs} à ${m[cote === 'dom' ? 'ext' : 'dom'].tirs}</span>` : '', `<span class="${clHumeur(mo)}">${visage(mo)} Moral ${humeur(mo).toLowerCase()}</span>`, p.serie.length ? pastillesForme(p.serie.map(x => x > 0 ? 'g' : x ? 'p' : 'n')) : '', p.enjeu === 3 ? '<span class="or">Finale</span>' : p.enjeu === 2 ? '<span class="or">Élimination directe</span>' : '', p.cap > 0 ? '<span class="or">Priorité du groupe</span>' : ''].filter(Boolean).slice(0, 5).join('');
  const casiers = p.joueurs.map(j => { const s = r ? r.tetes[j.id] : 0; return `<div class="casier ${r ? ['non', '', 'oui'][s + 1] : ''}"><span>${image(j)}</span><b>${h(j.nom.split(' ').slice(-1)[0])}</b>${r ? `<i aria-label="${['Pas convaincu', 'Sans réaction', 'Convaincu'][s + 1]}">${'▼•▲'[s + 1]}</i>` : ''}</div>`; }).join('');
  const corps = r ? `<p class="bulle moi">${r.par ? `<b>${h(r.par)}</b>` : ''}${citer(r.phrase)}</p><p class="reac ${r.s > 0 ? 'bien' : r.s < 0 ? 'mal' : ''}">${h(r.texte)}</p><ul class="gestes">${r.lignes.map(x => `<li class="${x.s > 0 ? 'bien' : x.s < 0 ? 'mal' : 'doux'}"><b>${h(x.nom)}</b> ${h(x.t)}</li>`).join('')}</ul>${listeEffets(r.effets)}`
    : `<div class="faits-p">${faits}</div><p class="avis-a"><b>${h(p.adjoint.nom)}</b> ${h(p.adjoint.t)}</p><div class="phrases deux-p">${p.choix.map(x => `<button data-dire="${x.ton}" class="${classeTon(x.sens)}"><b>${citer(x.t)}</b><small>${x.nom}${x.ton === p.adjoint.ton ? '<em>Conseillé</em>' : ''}</small></button>`).join('')}</div>`;
  montrer(`<div class="parole" tabindex="-1" style="--c1:${h(sombre(M.club(cid).couleurs))};--c2:${h(M.club(cid).couleurs[1])}"><header><h2>${TITRES_P[moment]}</h2><span class="petit doux">${etat.entraineurs.length > 1 ? h(e.nom) + ', ' : ''}${nomClub(cid)} contre ${nomClub(adv)}</span></header><div class="casiers n${p.joueurs.length > 12 ? 16 : 12}">${casiers}</div><div class="dire">${corps}</div><footer>${r ? `${r.par && Ves.mode(etat, cid) !== 'adjoint' ? '<button data-direlaisser>Le laisser faire à chaque match</button>' : ''}${moment === 'mi' && parole.file.length < 2 ? '<button data-direbanc>Faire des changements</button>' : ''}<button class="fort" data-diresuite>${parole.file.length > 1 ? 'Continuer' : SUITES_P[moment]}</button>` : `<button data-direpasser>Passer</button><button data-direadjoint>Confier à l’adjoint</button>`}</footer></div>`, true); $('.parole', fen).focus({ preventScroll: true });
}
// À la pause, on reste sur l'aperçu tant que tu n'as pas demandé la reprise.
function reprise(v) { if (v === 'suite') { direct.pause = false; direct.vue = 'match'; } if (v === 'banc') direct.vue = 'tactique'; majDirect(); banc(); }
function direAuVestiaire(ton, adjoint) { if (direct?.duel) { direct.dit['mi' + parole.file[0]] = 1; agirDuel({ a: 'mi', ton, par: adjoint ? 1 : 0 }); return suiteParole('suite'); } const { m, moment, file } = parole, r = Ves.parler(etat, m, file[0], moment, ton, adjoint); parole.r = r; if (direct) direct.dit[moment + file[0]] = 1; raconter(m, r); dessinerParole(); }
function suiteParole(v = 'passe') { const p = parole; p.file.shift(); p.p = p.r = null; if (p.file.length) return dessinerParole(); parole = null; fen.close(); p.fin(v); }
fen.addEventListener('cancel', ev => { if (parole || conf) { ev.preventDefault(); parole ? suiteParole() : fermerConf(); } else if (etat?.entraineurs.some(e => e.renvoi) && $('[data-grace]', fen)) ev.preventDefault(); });
fen.addEventListener('close', () => renvois());
// Le reste du match d'un coup : à la pause, l'adjoint parle à ta place.
function menerAuBout(m) {
  const dit = k => { for (const c of cotesHumains(m)) if (Ves.mode(etat, m[c].club) !== 'non' && !direct?.dit[k + c]) Ves.parler(etat, m, c, k, '', true); }; if (m.minute < 45) { while (!m.fin && m.minute < 45) M.minute(etat, m); Ves.mitemps(etat, m); dit('mi'); } M.jouerVite(etat, m); return dit;
}
function changerDirect(cote, sort, entre) {
  if (direct.duel) { agirDuel({ a: 'remplacer', sort, entre }); direct['sort' + cote] = direct['entre' + cote] = null; return banc(); }
  const m = direct.m; direct['sort' + cote] = direct['entre' + cote] = null;
  if (M.remplacer(etat, m, cote, sort, entre)) { const e = m.evenements[m.evenements.length - 1]; reveler(e); majDirect(); dire(`${M.joueur(etat, entre).nom} remplace ${M.joueur(etat, sort).nom}.`); } else dire('Ce changement n’est pas possible.');
  banc();
}
function echangerDirect(cote, a, b) { if (direct.duel) { agirDuel({ a: 'echanger', x: a, y: b }); direct['sort' + cote] = direct['entre' + cote] = null; return banc(); } direct['sort' + cote] = direct['entre' + cote] = null; if (M.echanger(etat, direct.m, cote, a, b)) { direct.t2d.placer(equipes2d(direct.m)); dire('Ils échangent leurs places.'); } else dire('Le gardien ne peut pas changer de place.'); banc(); }
function finDirect(m, x) { const p = Prm.promise(etat, monClub()); M.terminer(etat, x, m); if (p && monG().pderniere?.r > 0) dire(`Prime de victoire payée : ${eurN(p.k)}.`); if (direct) cancelAnimationFrame(direct.image); direct = null; suite(); }

/* ----- Effectif ----- */
const COLONNES = {
  poste: ['Poste', j => 'GDMA'.indexOf(j.poste) * 1000 - j.note, j => `<span class="poste p${j.poste}">${j.poste}</span>`], nom: ['Joueur', j => Moteur.slug(j.nom), null], age: ['Âge', j => j.age, j => j.age], note: ['Niveau', j => -j.note, j => `<b class="niv">${j.note}</b>`],
  pot: ['Potentiel', j => -G.fourchette(etat, monClub(), j)[1], j => potTexte(j)], forme: ['Condition', j => M.forme(etat, j.id), j => `${barre(M.forme(etat, j.id))}<span class="petit">${M.forme(etat, j.id)} %</span>`], moral: ['Moral', j => M.moral(etat, j.id), j => `<span class="${clHumeur(M.moral(etat, j.id))}">${humeur(M.moral(etat, j.id))}</span>`],
  moy: ['Note moy.', j => { const n = etat.notes[j.id]; return n ? -n[0] / n[1] : 0; }, j => noteMoy(j.id)], buts: ['Buts / passes', j => { const s = etat.stats[j.id] || [0, 0]; return -s[0] * 100 - s[1]; }, j => (etat.stats[j.id] || [0, 0]).join(' / ')], valeur: ['Valeur', j => -G.valeur(j), j => eur(G.valeur(j))], salaire: ['Salaire / mois', j => -G.contrat(etat, j).salaire, j => eur(G.contrat(etat, j).salaire / 12)], fin: ['Contrat', j => G.contrat(etat, j).fin, j => { const f = G.contrat(etat, j).fin; return `<span class="${f <= etat.saison ? 'mal' : ''}">${finContrat(f - 1) + 1}</span>`; }], statut: ['Statut', j => -j.note, j => G.etatClub(etat, j.club)?.reserve?.[j.id] ? 'Réserve' : etat.prets[j.id] ? 'En prêt ici' : G.statut(etat, j)],
};
function tableJoueurs(l, cols, tri, extra) {
  const k = COLONNES[tri] ? tri : 'poste', f = COLONNES[k][1]; l = l.slice().sort((a, b) => { const x = f(a), y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * (vue.sens || 1) || b.note - a.note; });
  return `<div class="defile"><table class="dense"><thead><tr>${cols.map(c => `<th class="${c === 'nom' ? 'nom' : ''}"><button data-tri="${c}" ${c === k ? 'aria-current="true"' : ''}>${COLONNES[c][0]}</button></th>`).join('')}${extra ? `<th>${extra[0]}</th>` : ''}</tr></thead><tbody>${l.map(j => `<tr data-ligne="${h(j.id)}">${cols.map(c => c === 'nom' ? `<td class="nom"><button class="joueur" data-fiche="${h(j.id)}"><span class="mini">${image(j)}</span><span><b>${h(j.nom)}</b>${M.suspendu(etat, j.id) ? ' <span class="mal petit">suspendu</span>' : M.blesse(etat, j.id) ? ' <span class="mal petit">blessé</span>' : ''}<br><span class="petit doux">${j.nat ? h(j.nat) : ''}${j.club !== monClub() ? ' ' + nomClub(j.club) : j.num ? ' n° ' + j.num : ''}</span></span></button></td>` : `<td>${COLONNES[c][2](j)}</td>`).join('')}${extra ? `<td>${extra[1](j)}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}
function pageReserve() {
  const g = monG(), l = monEffectif().filter(j => g.reserve?.[j.id]);
  return panneau(`Équipe réserve (${l.length})`, `${l.length ? tableJoueurs(l, ['poste', 'nom', 'age', 'note', 'pot', 'forme', 'moral', 'statut', 'valeur', 'salaire', 'fin'], vue.tri) : '<p>Personne n’est en équipe réserve.</p>'}<p class="petit doux">Un joueur de la réserve n’est pas appelé pour les matchs de l’équipe première. Pour en déplacer un, ouvre sa fiche, touche « Actions », puis « Déplacer en équipe réserve » ou « Rappeler en équipe première ».</p>`, lien('effectif', 'Équipe première'));
}
function pageParcours() {
  const e = coach(), c = K.niveau(etat, e).c, t = etat.palmares.length;
  return `<div class="grille">${panneau('Mon parcours', parcours(e))}${panneau('Mon bilan', `<div class="chiffres">${chiffre('Victoires', c.g)}${chiffre('Nuls', c.n)}${chiffre('Défaites', c.p)}${chiffre('Saisons finies', t)}</div>`, lien('trophees', 'Trophées'))}</div>`;
}
function pageEffectif() {
  const res = monG().reserve || {}, l = monEffectif(), g = monG();
  return panneau(`Équipe première (${l.filter(j => !res[j.id]).length})`, `<div class="chiffres">${chiffre('Niveau du onze', Math.round(M.force(etat, monClub())))}${chiffre('Âge moyen', moyenneGroupe(l, j => j.age).toFixed(1).replace('.', ','))}${chiffre('Valeur totale', eur(l.reduce((t, j) => t + G.valeur(j), 0)))}${chiffre('Salaires par mois', eur(G.masse(etat, monClub()) / 12))}</div>${tableJoueurs(l.filter(j => !res[j.id]), ['poste', 'nom', 'age', 'note', 'pot', 'forme', 'moral', 'moy', 'buts', 'statut', 'valeur', 'salaire', 'fin'], vue.tri)}<p class="petit doux">Touche un joueur puis « Actions » pour le vendre, le prêter ou le changer d’équipe. Touche un titre de colonne pour trier. Niveaux, potentiels, valeurs et salaires sont des estimations faites pour ce jeu.</p>`);
}
/* ----- Vestiaire : le capitaine, les trois clans et ce qu'on peut demander à leurs leaders ----- */
const Cla = G.clans, bras = '<i class="bras" role="img" aria-label="Capitaine">C</i>', nomC = j => h(Cla.famille(j.nom)), pl = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`, leadDe = j => M.attributs(etat, j).leadership;
const busteC = (j, plus = '') => `<span class="buste" style="--c1:${h(sombre(M.club(j.club).couleurs))}">${image(j)}${plus}</span>`, estCap = j => j.id === monG().capitaine;
const soutienC = c => `<span class="soutien"><b class="${c.ton > 0 ? 'bien' : c.ton < 0 ? 'mal' : 'moy'}">${c.mot}</b><span class="barre large"><i class="${c.ton > 0 ? '' : c.ton < 0 ? 'faible' : 'moyen'}" style="width:${Math.max(3, Math.round(c.soutien))}%"></i></span></span>`;
// La place d'un joueur dans le vestiaire, en quelques mots.
function placeVestiaire(j) { const p = j.club === monClub() && Cla.place(etat, j.club, j.id); return !p ? '' : (p.capitaine ? 'Capitaine' : p.leader ? 'Leader de son clan' : p.chef ? 'Clan ' + Cla.de(Cla.famille(p.chef.nom)) : 'Pas encore de clan') + (p.parrain ? ', apprend avec lui' : ''); }
function panneauClans() {
  const cid = monClub(), L = Cla.clans(etat, cid), N = Cla.nouveaux(etat, cid);
  return panneau('Les clans du vestiaire', L.length ? `<div class="clans">${L.map(c => `<button data-clan="${h(c.chef.id)}">${busteC(c.chef, estCap(c.chef) ? bras : '')}<span class="clan-t"><b>${h(c.nom)}</b><small>${pl(c.l.length, 'joueur')}, ${c.genre}</small>${soutienC(c)}</span><span class="tetes" aria-hidden="true">${c.l.slice(1, 7).map(j => `<i>${image(j)}</i>`).join('')}${c.l.length > 7 ? `<b>+${c.l.length - 7}</b>` : ''}</span></button>`).join('')}</div>${N.length ? `<p class="petit"><b>Sans clan pour l’instant :</b> ${N.map(nomC).join(', ')}. Un leader peut ${N.length > 1 ? 'les ' : 'l’'}accueillir.</p>` : ''}<p class="petit doux">Quand un leader va bien, son clan va bien. Touche un clan pour demander un service à son leader. Un vestiaire qui te suit joue un peu mieux.</p>` : '<p class="doux">Il faut plus de joueurs pour que des clans se forment.</p>', '', 'large3');
}
function panneauCapitaine() {
  const cid = monClub(), g = monG(), j = M.joueur(etat, g.capitaine), m = M.moral(etat, j.id), onze = M.composition(etat, cid).onze.filter(Boolean), r = Cla.porteur(etat, cid, onze.filter(id => id !== j.id)), R = r && nomC(M.joueur(etat, r));
  return panneau('Capitaine', `<div class="capit"><button class="nu" data-fiche="${h(j.id)}" aria-label="Fiche de ${h(j.nom)}">${busteC(j, bras)}</button><div><b>${h(j.nom)}</b><span>Leadership <b>${leadDe(j)}</b> sur 20</span><span class="${clHumeur(m)}">${visage(m)} Moral ${humeur(m).toLowerCase()}</span></div></div>
  ${R ? `<p class="petit doux">${onze.includes(j.id) ? `S’il ne joue pas, ${R} porte le brassard.` : `Il n’est pas dans l’équipe : ${R} porte le brassard.`}</p>` : ''}<button class="fort" data-capitaine>Changer de capitaine</button><label class="case"><input type="checkbox" id="vieclans" ${g.vieclans === 'capitaine' ? 'checked' : ''}><span>Il règle les soucis du vestiaire à ma place</span></label>`);
}
function pageDynamique() {
  const g = monG(), cid = monClub(), l = monEffectif(), t = l.slice().sort((a, b) => M.moral(etat, a.id) - M.moral(etat, b.id));
  const ligne = j => `<button data-fiche="${h(j.id)}"><span class="mini">${image(j)}</span><span class="corps"><b>${h(j.nom)}</b><br><span class="petit doux">${G.statut(etat, j)}</span></span><span class="${clHumeur(M.moral(etat, j.id))}">${humeur(M.moral(etat, j.id))}</span></button>`;
  return `<div class="grille">${panneauClans()}
  ${panneauCapitaine()}
  ${panneau('Ambiance', `<div class="mesures"><div>Moral du groupe ${jauge(moyenneGroupe(l, j => M.moral(etat, j.id)))}</div><div>Cohésion ${jauge(g.cohesion)}</div><div>Soutien du vestiaire ${jauge(Cla.total(etat, cid))}</div><div>Supporters ${jauge(g.supporters)}</div></div><div class="rang serre"><button class="fort" data-reunion>Réunir le groupe</button><button data-page="equipe">Écrire à l’équipe</button></div><p class="petit doux">Une réunion marche mieux avec un capitaine écouté. Laisse passer environ six semaines entre deux réunions.</p>`)}
  ${panneau('À surveiller', `<div class="liste">${t.slice(0, 7).map(ligne).join('')}</div>`)}
  ${panneau('En pleine confiance', `<div class="liste">${t.slice(-7).reverse().map(ligne).join('')}</div>`)}</div>`;
}
const enTete = (j, plus = '') => { const m = M.moral(etat, j.id); return `<div class="capit"><button class="nu" data-fiche="${h(j.id)}" aria-label="Fiche de ${h(j.nom)}">${busteC(j, estCap(j) ? bras : '')}</button><div><b>${h(j.nom)}</b><span>Leadership <b>${leadDe(j)}</b> sur 20</span><span class="${clHumeur(m)}">${visage(m)} Moral ${humeur(m).toLowerCase()}</span>${plus}</div></div>`; };
/* Un clan : ses joueurs à gauche, ce que tu peux demander à son leader à droite. r : ce qu'il vient de faire. */
function ouvrirClan(id, r) {
  const cid = monClub(), c = Cla.clans(etat, cid).find(c => c.chef.id === id); if (!c) { if (fen.open) fen.close(); return dire('Ce clan a changé de leader.'); }
  const j = c.chef, N = nomC(j), nv = Cla.nouveaux(etat, cid).length, cons = Cla.conseil(etat, cid, c), libres = c.jeunes.length < 2 ? Cla.confiables(etat, cid) : [];
  const sens = c.sens > 0 ? 'Son moral est meilleur que celui de ses proches : il les tire vers le haut.' : c.sens < 0 ? 'Son moral est plus bas que celui de ses proches : il les tire vers le bas.' : 'Son moral et celui de ses proches vont ensemble.';
  const services = Object.entries(Cla.DEMANDES).map(([k, D]) => { const non = k === 'accueillir' && !nv; return `<button data-service="${k}" data-chef="${h(id)}" class="${classeTon(D.s)}" ${c.attente || non ? 'disabled' : ''}><b>${D.nom}</b><small>${non ? 'Aucun nouveau en ce moment.' : D.aide}${!c.attente && k === cons ? '<em>Conseillé</em>' : ''}</small></button>`; }).join('');
  montrer(`<div class="emploi clan-f" tabindex="-1"><header><h2>${h(c.nom)}</h2>${soutienC(c)}</header>
  <div class="clan-g"><div class="pile serre">${enTete(j, `<span class="doux">${G.statut(etat, j)}</span>`)}<p class="petit">${sens}</p><h3>Avec lui</h3><div class="membres">${c.l.slice(1).map(x => `<button data-fiche="${h(x.id)}"><i>${image(x)}</i><span>${nomC(x)}</span>${visage(M.moral(etat, x.id))}</button>`).join('')}</div></div>
  <div class="pile serre">${r ? `<div class="suite">${r.textes.map(t => `<p>${h(t)}</p>`).join('')}${listeEffets(r.ef)}</div>` : `<h3>Demander un service à ${N}</h3><div class="phrases">${services}</div>${c.attente ? '<p class="petit doux">Tu lui en as déjà demandé un. Attends encore un peu.</p>' : ''}`}
  <h3>Lui confier un joueur</h3>${c.jeunes.map(x => `<div class="confie"><i>${image(x)}</i><span><b>${h(x.nom)}</b><small>Apprend avec lui, ${x.age} ans</small></span><button data-reprendre="${h(x.id)}" data-chef="${h(id)}">Arrêter</button></div>`).join('')}${libres.length ? `<div class="rang serre bas"><select id="confie" aria-label="Joueur à confier">${options(libres.map(x => [x.id, `${x.nom}, ${x.age} ans`]))}</select><button data-confier="${h(id)}">Confier</button></div><p class="petit doux">Un jeune ou un nouveau progresse plus vite avec un bon exemple. Deux joueurs par leader au maximum.</p>` : c.jeunes.length ? '' : '<p class="petit doux">Aucun jeune ni nouveau à confier.</p>'}</div></div>
  <footer><button data-causer="${h(id)}">${icone('bulle')}Lui parler</button>${r ? `<button data-clan="${h(id)}">Retour au clan</button>` : ''}<button class="fort" data-fermer>Fermer</button></footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
/* Choisir le capitaine, ou laisser le groupe voter. r : le résultat. */
function ouvrirCapitaine(r) {
  const cid = monClub(), V = r?.V || Cla.voix(etat, cid), L = V.map(x => x.j), v = vue.cand && M.joueur(etat, vue.cand)?.club === cid ? vue.cand : null; if (v && !L.some(j => j.id === v)) L.push(M.joueur(etat, v));
  if (r) { const m = Math.max(...V.map(x => x.n), 1); vue.cand = null; montrer(`<div class="emploi cap-f" tabindex="-1"><header><h2>${r.neuf.id === r.vieux.id ? 'Il garde le brassard' : 'Ton nouveau capitaine'}</h2></header><div class="clan-g"><div class="pile serre">${enTete(r.neuf, `<span class="doux">${placeVestiaire(r.neuf) === 'Capitaine' ? G.statut(etat, r.neuf) : ''}</span>`)}</div><div class="pile serre">${r.V ? `<h3>Le vote du groupe</h3><div class="votes">${V.map(x => `<div class="${x.j.id === r.neuf.id ? 'elu' : ''}"><i>${image(x.j)}</i><span>${nomC(x.j)}</span><u><s style="width:${x.n / m * 100}%"></s></u><b>${x.n}</b></div>`).join('')}</div>` : ''}${listeEffets(r.ef)}</div></div><footer><button class="fort" data-fermer>Continuer</button></footer></div>`, true); return $('.emploi', fen).focus({ preventScroll: true }); }
  const cap = monG().capitaine, autres = monEffectif().filter(j => !L.some(x => x.id === j.id)).sort((a, b) => leadDe(b) - leadDe(a)), vote = Cla.aVote(etat, cid), P = v && v !== cap && M.joueur(etat, v);
  montrer(`<div class="emploi cap-f" tabindex="-1"><header><h2>Qui portera le brassard ?</h2><span class="petit doux">${etat.entraineurs.length > 1 ? h(coach().nom) : ''}</span></header>
  <div class="clan-g"><div class="candidats">${L.map(j => `<button data-candidat="${h(j.id)}" ${j.id === (v || cap) ? 'aria-pressed="true"' : ''}><i>${image(j)}</i><span><b>${h(j.nom)}</b><small>Leadership ${leadDe(j)}${j.id === cap ? ', capitaine' : Cla.estLeader(etat, cid, j.id) ? ', a son clan' : ''}</small></span>${j.id === cap ? bras : visage(M.moral(etat, j.id))}</button>`).join('')}<select id="autrecap" aria-label="Un autre joueur"><option value="">Un autre joueur</option>${options(autres.map(j => [j.id, `${j.nom} (leadership ${leadDe(j)})`]))}</select></div>
  <div class="pile serre">${P ? `<h3>Si tu choisis ${nomC(P)}</h3>${listeEffets(Cla.apercu(etat, cid, P.id))}<button class="fort" data-brassard="${h(P.id)}">Lui donner le brassard</button>` : `<h3>Ton capitaine</h3><p>${h(M.joueur(etat, cap).nom)} porte le brassard. Choisis un autre joueur pour voir ce que le groupe en penserait.</p>`}
  <div class="vote-c"><p class="petit">${vote ? 'Le groupe a déjà voté cette saison.' : 'Tu peux aussi laisser le groupe voter. Le résultat s’impose à toi, mais tout le monde l’accepte mieux.'}</p>${vote ? '' : '<button data-voter>Laisser le groupe voter</button>'}</div></div></div>
  <footer><button data-fermer>Fermer</button></footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
/* Confier un joueur, depuis sa fiche : à quel leader ? */
function ouvrirParrain(id) {
  const cid = monClub(), j = M.joueur(etat, id), L = Cla.clans(etat, cid), pr = L.filter(c => c.jeunes.length < 2).sort((a, b) => Cla.affinite(b.chef, j) + leadDe(b.chef) * .12 - Cla.affinite(a.chef, j) - leadDe(a.chef) * .12)[0];
  montrer(`<div class="emploi clan-f" tabindex="-1"><header><h2>Qui peut aider ${nomC(j)} ?</h2></header><div class="pile serre"><p class="doux">Il apprendra à ses côtés : il progresse plus vite et gagne en caractère.</p><div class="phrases leaders">${L.map(c => `<button data-confier="${h(c.chef.id)}" data-j="${h(id)}" ${c.jeunes.length < 2 ? '' : 'disabled'}><i>${image(c.chef)}</i><span><b>${h(c.chef.nom)}</b><small>Leadership ${leadDe(c.chef)}, moral ${humeur(M.moral(etat, c.chef.id)).toLowerCase()}${c.jeunes.length ? `, s’occupe déjà de ${pl(c.jeunes.length, 'joueur')}` : ''}${c === pr ? '<em>Conseillé</em>' : ''}</small></span></button>`).join('')}</div></div><footer><button data-fiche="${h(id)}">Retour à sa fiche</button></footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
function pageJeunes() {
  const g = monG(), b = g.jeunesBilan, flou = Math.max(1, 6 - g.staff.formateur.niv - Math.floor(g.infra.jeunes / 2)), pot = y => { const d = Math.round((Moteur.fixe('j' + y.n) - .5) * flou * 2); return `${Math.max(Math.round(y.r), y.pot + d - flou)}-${Math.min(95, Math.max(Math.round(y.r), y.pot + d + flou))}`; };
  return `<div class="grille">${panneau('Équipe de jeunes', `<div class="defile"><table class="dense"><thead><tr><th>Poste</th><th class="nom">Joueur</th><th>Âge</th><th>Niveau</th><th>Potentiel</th><th>Buts</th><th>Décision</th></tr></thead><tbody>${g.jeunes.slice().sort((x, y) => y.r - x.r).map(y => `<tr><td><span class="poste p${y.p}">${y.p}</span></td><td class="nom"><b>${h(y.nom)}</b></td><td>${G.ageJeune(etat, y)}</td><td><b class="niv">${Math.round(y.r)}</b></td><td>${pot(y)}</td><td>${y.b}</td><td><div class="rang serre centre"><button data-promouvoir="${y.n}">Passer pro</button><button data-liberer="${y.n}">Libérer</button></div></td></tr>`).join('')}</tbody></table></div><p class="petit doux">Ces jeunes sont des personnages inventés par le jeu. À 20 ans, ceux qui n’ont pas signé pro quittent le centre. Une nouvelle promotion arrive chaque hiver.</p>`, lien('infra', 'Centre de formation'), 'large2')}
  ${panneau('Saison des jeunes', `<div class="chiffres">${chiffre('Matchs', b.j)}${chiffre('Bilan', `${b.g} V, ${b.n} N, ${b.p} D`)}${chiffre('Buts', b.bp + ' - ' + b.bc)}</div>${b.l.map(m => `<div class="res"><span>Jeunes</span><b>${m.a} - ${m.b}</b><span>${nomClub(m.adv)}</span>${m.m.length ? `<small>${m.m.map(h).join(', ')}</small>` : ''}</div>`).join('') || '<p class="doux">Les jeunes jouent en même temps que l’équipe première.</p>'}`)}</div>`;
}

/* ----- Tactique : terrain à gauche, onglets à droite ----- */
function reglettes(cons, attr) { return Object.entries(Moteur.CONSIGNES).reduce((o, [k, v]) => { (o[v.phase] ??= []).push(`<div class="reglage"><span>${v.nom}</span><div class="choix">${v.choix.map((c, i) => `<button ${attr}="${k}" data-v="${i}" aria-pressed="${(cons[k] ?? 1) === i}">${c[0]}</button>`).join('')}</div></div>`); return o; }, {}); }
const schema = f => `<svg viewBox="0 0 60 74" aria-hidden="true"><rect x="1" y="1" width="58" height="72" rx="3"/><path d="M1 37h58"/>${Moteur.DISPOSITIONS[f].map(([x, y]) => `<circle cx="${4 + x * .52}" cy="${69 - y * .74}" r="3.200"/>`).join('')}</svg>`;
function pageTactique() {
  const cid = monClub(), co = M.composition(etat, cid), g = monG(), L = M.lignes(etat, cid, co), D = Moteur.DISPOSITIONS[co.formation], ps = Moteur.postes(co.formation), l = monEffectif(), par = new Map(l.map(j => [j.id, j])), t = vue.tac || 'equipe', i = vue.choix, j0 = i != null && par.get(co.onze[i]), pi = i != null ? ps[i] : null;
  const grp = new Set(M.groupe(etat, cid).map(j => j.id)), res = l.filter(j => !grp.has(j.id) && !co.onze.includes(j.id)), dispo = l.filter(j => grp.has(j.id) && !co.onze.includes(j.id)).sort((a, b) => (pi ? M.valeur(etat, b, pi) - M.valeur(etat, a, pi) : b.note - a.note) || 0), gb = pi ? null : dispo.find(j => j.poste === 'G' && !absent(j)), ok = [...(gb ? [gb] : []), ...dispo.filter(j => j !== gb && !absent(j))], r1 = ok.slice(0, 9), r2 = dispo.filter(j => !r1.includes(j));
  const cartes = x => `<div class="cjs">${x.map(j => carteJ(j, i != null ? `data-mettre="${h(j.id)}" data-i="${i}" ${absent(j) ? 'disabled' : ''}` : `data-fiche="${h(j.id)}"`, { ...(pi ? { p: pi } : {}), id: absent(j) ? '' : j.id })).join('')}</div>`, titulaires = co.onze.map(id => par.get(id)).filter(Boolean), eff = Math.round(co.onze.reduce((s, id, n) => s + (par.get(id) ? effective(par.get(id), ps[n]) : 35), 0) / 11), mor = moyenneGroupe(titulaires, j => M.moral(etat, j.id));
  const T = {
    equipe: () => `${i != null ? `<div class="consigne"><b>${D[i][2]} : ${j0 ? h(j0.nom) : 'place vide'}</b><span class="petit">Touche son remplaçant, ou un autre joueur du terrain pour les échanger.</span><div class="rang serre">${j0 ? `<button data-fiche="${h(j0.id)}">Voir sa fiche</button>` : ''}<button data-annuler>Annuler</button></div></div>` : '<p class="petit aidechange">Touche un joueur du terrain puis son remplaçant, ou fais glisser une carte sur l’autre.</p>'}<h3>Remplaçants</h3>${cartes(r1)}<h3>Reste de l’équipe</h3>${r2.length ? cartes(r2) : '<p class="doux">Personne d’autre.</p>'}${res.length ? `<h3>Équipe réserve</h3><p class="petit doux">Si tu en alignes un, il revient en équipe première.</p>${cartes(res)}` : ''}${g.jeunes.length ? `<h3>Jeunes du centre</h3><p class="petit doux">${pi ? 'Celui que tu touches signe pro et prend cette place.' : 'Choisis d’abord une place sur le terrain pour en aligner un.'}</p><div class="rang serre">${g.jeunes.slice().sort((a, b) => (pi ? (b.p === pi) - (a.p === pi) : 0) || b.r - a.r).map(y => `<button data-aligner="${y.n}" data-i="${i ?? ''}" ${pi ? '' : 'disabled'}><span class="poste p${y.p}">${y.p}</span> ${h(y.nom)}, ${Math.round(y.r)}</button>`).join('')}</div>` : ''}`,
    formation: () => `<div class="formations">${Object.keys(FORMATIONS).map(f => `<button data-formation="${f}" aria-pressed="${f === co.formation}">${schema(f)}<b>${f}</b></button>`).join('')}</div><p class="petit doux">Maîtrise du plan de jeu : ${Math.round(G.familiarite(etat, cid, co))} %. Elle monte avec les matchs et baisse si tu changes de formation.</p>`,
    instructions: () => `${!etat.termine && M.prochainMatch(etat, cid) ? blocPlan(M.prochainMatch(etat, cid).ligne.slice(0, 2).find(k => k !== cid)) : ''}<label>Style de jeu<select id="tactique">${options(Object.entries(TACTIQUES).map(([k, t]) => [k, t.nom]), co.tactique)}</select></label><div class="chiffres">${chiffre('Attaque', Math.round(L.att))}${chiffre('Milieu', Math.round(L.mil))}${chiffre('Défense', Math.round(L.def))}</div>${Object.entries(reglettes(co.consignes, 'data-consigne')).map(([p, x]) => `<h3>${p}</h3>${x.join('')}`).join('')}<p class="petit doux">Au-delà de trois consignes particulières, le plan devient plus difficile à appliquer (${Math.round(G.complexite(co))} en ce moment).</p>`,
    roles: () => `<div class="rolesl">${co.onze.map((id, n) => { const j = par.get(id); return `<label><span><i class="p${ps[n]}">${D[n][2]}</i> <b>${j ? h(j.nom) : 'Vide'}</b></span><select data-roleposte="${n}">${options([['', 'Libre'], ...Object.entries(Moteur.ROLES[ps[n]]).map(([k, r]) => { const a = j ? M.aisance(etat, j, ps[n], k) : 0; return [k, r.nom + (a > .6 ? ' (lui convient)' : a < -.6 ? ' (peu adapté)' : '')]; })], co.roles[n] || '')}</select></label>`; }).join('')}</div><h3>Responsabilités</h3><div class="deux"><div class="resp"><span>Capitaine</span><button data-capitaine>${bras}<b>${h(M.joueur(etat, g.capitaine)?.nom || 'À choisir')}</b></button></div><label>Penaltys<select id="tireur">${options(l.filter(j => j.poste !== 'G').sort((a, b) => M.attributs(etat, b).finition - M.attributs(etat, a).finition).map(j => [j.id, `${j.nom} (finition ${M.attributs(etat, j).finition})`]), g.tireur)}</select></label></div>`,
  };
  return `<div class="compo"><div><div class="terrain3">${LIGNES}${co.onze.map((id, n) => { const j = par.get(id), [x, y, s] = D[n]; return j ? carteJ(j, `data-place="${n}"`, { id: j.id, p: ps[n], sigle: s, cls: n === i ? 'choisi' : '', style: placeSur(x, y) }) : `<button class="cj vide ${n === i ? 'choisi' : ''}" data-place="${n}" style="${placeSur(x, y)}"><span class="cj-n">${s} : vide</span></button>`; }).join('')}</div>
  <div class="bilanequipe"><button data-auto ${co.auto ? 'disabled' : ''}>${icone('baguette')}<span>${co.auto ? 'Auto' : 'Choisir pour moi'}</span></button><span>Équipe ${hexa(eff, Math.round(moyenneGroupe(titulaires, j => j.note)), 'grand')}</span><span>Cohésion <i class="coh grand">${Math.round(g.cohesion)}</i></span><span>Moral ${visage(mor, 'grand')}</span><span>Formation <b class="bien">${co.formation}</b></span></div></div>
  <div class="cotedroit"><div class="onglets">${[['equipe', 'Équipe'], ['formation', 'Formation'], ['instructions', 'Instructions'], ['roles', 'Rôles']].map(([k, n]) => `<button data-tac="${k}" ${t === k ? 'aria-current="true"' : ''}>${n}</button>`).join('')}</div><div class="panneau defilant">${T[t]()}</div></div></div>`;
}
function ligneJoueur(j, extra = '', attr = `data-fiche="${h(j.id)}"`) {
  return `<button ${attr}><span class="mini">${image(j)}</span><span class="corps"><span class="poste p${j.poste}">${j.poste}</span> <b>${h(j.nom)}</b><br><span class="petit doux">${j.age} ans, moral ${humeur(M.moral(etat, j.id)).toLowerCase()}${extra ? ', ' + extra : ''}${absent(j) ? `, <span class="mal">${absent(j)}</span>` : ''}</span></span>${mienne(j.club) ? barre(M.forme(etat, j.id)) : ''}${rond(j.note)}</button>`;
}
function changerCompo(f) { const cid = monClub(), co = M.composition(etat, cid), n = { formation: co.formation, tactique: co.tactique, onze: co.auto ? null : co.onze, consignes: { ...co.consignes }, roles: co.roles.slice() }; f(n, co); etat.compos[cid] = n; const res = monG().reserve; if (res && n.onze) for (const id of n.onze) if (id && res[id] && !co.onze.includes(id)) delete res[id]; sauver(); redessiner(); }
const redessiner = () => { const y = scrollY, d = $('.defilant')?.scrollTop, b = $('.boite')?.scrollTop; dessiner(); scrollTo(0, y); if (d && $('.defilant')) $('.defilant').scrollTop = d; if (b && $('.boite')) $('.boite').scrollTop = b; };

/* ----- Entraînement ----- */
function pageEntrainement() {
  const g = monG(), S = Gestion.SEANCES, ch = G.charge(g), rec = Math.round(G.recuperation(etat, monClub()) * 100), risque = Math.round(G.risqueBlessure(etat, monClub()) * 100);
  return `<div class="grille">${panneau('Programme de la semaine', `<div class="rang serre">${Object.entries(Gestion.PROGRAMMES).map(([k, p]) => `<button data-programme="${k}" aria-pressed="${p[1].join() === g.semaine.join()}">${p[0]}</button>`).join('')}</div><div class="semaine">${g.semaine.map((k, i) => `<label>${JOURS[i]}<select data-jour="${i}">${options(Object.entries(S).map(([x, s]) => [x, s.nom]), k)}</select><span class="petit doux">${S[k].aide}</span></label>`).join('')}</div>`, '', 'large3')}
  ${panneau('Charge de travail', `<div class="mesures"><div>Charge ${`<span class="barre large"><i class="${ch > 5.8 ? 'faible' : ch > 5 ? 'moyen' : ''}" style="width:${Math.min(100, ch / 7.7 * 100)}%"></i></span>`}</div></div><div class="chiffres">${chiffre('Récupération', rec + ' %', '100 % = normale')}${chiffre('Risque de blessure', risque + ' %', '100 % = normal')}</div><p class="petit doux">Plus de séances physiques et techniques font progresser, mais fatiguent. Avec deux matchs par semaine, garde du repos.</p>`)}
  ${panneau('Effets', `<ul class="puces"><li>Plan de jeu : ${G.compte(g, 'tactique')} séance${G.compte(g, 'tactique') > 1 ? 's' : ''}, maîtrise de la formation actuelle ${Math.round(G.familiarite(etat, monClub(), M.composition(etat, monClub())))} %</li><li>Attaque : ${['−0,4', 'normale', '+0,4', '+0,8', '+1,2'][Math.min(4, G.compte(g, 'attaque'))]}</li><li>Défense : ${['−0,4', 'normale', '+0,4', '+0,8', '+1,2'][Math.min(4, G.compte(g, 'defense'))]}</li><li>Entraîneur technique : ${etoiles(g.staff.technique.niv)}</li><li>Préparateur physique : ${etoiles(g.staff.physique.niv)}</li></ul>`, lien('staff', 'Staff'))}
  ${panneau('Travail individuel', `<div class="defile"><table class="dense"><thead><tr><th>Poste</th><th class="nom">Joueur</th><th>Séances</th><th>Discussion</th><th>Âge</th><th>Niveau</th><th>Potentiel</th><th>Cette saison</th><th>Axe de travail</th></tr></thead><tbody>${monEffectif().slice().sort((a, b) => a.age - b.age).map(j => `<tr><td><span class="poste p${j.poste}">${j.poste}</span></td><td class="nom"><button class="joueur" data-fiche="${h(j.id)}"><b>${h(j.nom)}</b></button></td><td class="seance">${M.blesse(etat, j.id) ? '<span class="doux">–</span>' : seanceTexte(G.discussions.seance(etat, monClub(), j), G.discussions.elan(etat, monClub(), j.id))}</td><td><button class="mince" data-causer="${h(j.id)}" data-sujet="entrainement">${icone('bulle')}Parler</button></td><td>${j.age}</td><td><b class="niv">${j.note}</b></td><td>${potTexte(j)}</td><td>${progres(j)}</td><td><select data-axe="${h(j.id)}" aria-label="Axe de travail de ${h(j.nom)}">${options(Object.entries(Gestion.AXES).filter(([k]) => (k === 'gardien') === (j.poste === 'G') || !k).map(([k, a]) => [k, a[0]]), g.indiv[j.id] || '')}</select></td></tr>`).join('')}</tbody></table></div><p class="petit doux">Séances : la note de ton staff sur 10. Parle à un joueur de son entraînement : s’il réagit bien, il travaille plus dur et progresse plus vite pendant environ quatre semaines. S’il le prend mal, il lève le pied.</p>`, '', 'large3')}</div>`;
}
const progres = j => { const m = (j.pot - j.note) <= 0 ? 'Au sommet' : j.age <= 23 ? 'Progresse vite' : j.age <= 27 ? 'Progresse' : 'Stable'; return `<span class="petit ${m.startsWith('Prog') ? 'bien' : 'doux'}">${m}</span>`; };

/* ----- Agents : la table de négociation, la carte d'un agent et le carnet d'adresses ----- */
const Agt = G.agents, eurN = k => Math.abs(k) >= 1000 ? (k / 1000).toLocaleString('fr-FR', { maximumFractionDigits: k < 1e4 ? 2 : k < 1e5 ? 1 : 0 }) + ' M€' : k && Math.abs(k) < 10 ? (Math.round(k * 10) * 100).toLocaleString('fr-FR') + ' €' : Math.round(k) + ' k€', styleDe = id => Agt.agentDe({ id }).style, primeDe = j => 'GD'.includes(j.poste) ? 'Prime par match sans encaisser' : 'Prime par but';
const clLien = v => v >= 60 ? 'bien' : v >= 42 ? 'doux' : 'mal';
function carteAgent(a, plus = '') { const S = Agt.STYLES[a.style], r = Agt.relation(etat, monClub(), a.i); return `<div class="agent-t"><i class="ini s-${a.style}" aria-hidden="true">${a.nom.split(/[ -]/).map(m => m[0]).slice(0, 2).join('')}</i><span><b>${h(a.nom)}</b><small>${S.nom}</small></span><span class="rel ${clLien(r)}">Relation ${Agt.motRelation(r).toLowerCase()}</span>${plus}</div>`; }
// Les termes d'un contrat, en lignes.
function termes(j, x, fin) { return [`${eurN(x.sal / 12)} par mois jusqu’en ${finContrat(fin)}`, x.sig && `Prime à la signature : ${eurN(x.sig)}`, x.per && `${primeDe(j)} : ${eurN(x.per)}`, x.cla && `Clause de départ : ${eurN(x.cla)}`, x.tps && 'Promesse : trois matchs joués sur les six prochains'].filter(Boolean); }
// adj : l'adjoint négocie à ta place. On revient à la table là où on l'avait laissée.
function ouvrirNego(id, adj) {
  const cid = monClub(), r = Agt.ouvrir(etat, cid, id); if (r.erreur) return dire(r.erreur);
  if (r.neuf) sauver(); if (vue.nego?.id !== id || r.neuf) vue.nego = { id, x: r.n.o || Agt.premiere(r.n, styleDe(id)) }; vue.nego.adj = null;
  if (adj) { const q = Agt.deleguer(etat, cid, id); if (q.erreur) dire('Ton adjoint ne trouve pas d’accord. ' + q.erreur); else vue.nego.adj = q.x; }
  dessinerNego();
}
function dessinerNego() {
  const { id, x, adj } = vue.nego, cid = monClub(), j = M.joueur(etat, id), a = Agt.agentDe(j), n = Agt.table(etat, cid, id), S = Agt.STYLES[a.style], d = Agt.demande(n, a.style), y = adj || x, c = Agt.cout(etat, cid, id, y), cd = Agt.cout(etat, cid, id, d), av = Agt.avis(etat, cid, id, y), P = titre => `<header><h2>${titre}</h2><span class="essais" role="img" aria-label="${n.n} essai${n.n > 1 ? 's' : ''} avant qu’il parte">${Array.from({ length: n.N }, (_, i) => `<i class="${i < n.n ? 'on' : ''}"></i>`).join('')}<small>${n.n > 1 ? n.n + ' essais' : 'Dernier essai'}</small></span></header>`;
  const ligne = (k, nom, v, veut, dit, off = 0) => `<div class="nl ${n.dit?.manque === k ? 'vise' : ''}"><span><b>${nom}</b><small>${veut}</small></span><span class="pasapas"><button data-pas="${k}:-1" aria-label="${nom} : moins" ${off & 1 ? 'disabled' : ''}>−</button><b>${v}${dit ? `<small>${dit}</small>` : ''}</b><button data-pas="${k}:1" aria-label="${nom} : plus" ${off & 2 ? 'disabled' : ''}>+</button></span></div>`, veut = t => `Demande : ${t}`;
  const adjN = h(monG().staff.adjoint.nom), payer = `<div class="paye-n"><div><span>À payer maintenant</span><b class="${c.prix + c.tout > monG().solde ? 'mal' : ''}">${eurN(c.prix + c.tout)}</b></div><small>${[c.prix && `transfert ${eurN(c.prix)}`, y.sig && `prime ${eurN(y.sig)}`, `agent ${eurN(c.com)}`].filter(Boolean).join(', ')}</small><div><span>Salaires du club avec lui</span><b>${eurN(c.apres / 12)} par mois</b></div></div>`;
  const parole = adj ? `<p class="bulle lui"><b>${adjN}, ton adjoint</b>J’ai trouvé un accord avec l’agent. Pas de clause ni de promesse. Tu signes ?</p>` : `<p class="bulle lui"><b>${h(a.nom)}, son agent</b>${h(n.dit?.texte || Agt.entree(etat, cid, id))}</p>`;
  montrer(`<div class="emploi nego-f" tabindex="-1">${P(h(n.k === 'achat' ? 'Le contrat ' + Cla.de(j.nom) : (n.k === 'retenir' ? 'Retenir ' : 'Prolonger ') + j.nom))}
  <div class="nego-g"><div class="pile serre">${carteAgent(a)}${parole}${adj ? '' : `<div class="avis-n n${av}"><span class="cinq" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<i class="${i <= av ? 'on' : ''}"></i>`).join('')}</span><b>${Agt.AVIS[av]}</b><small>Avis de ton adjoint. ${Agt.conseil(n, a.style)}</small></div>`}${payer}</div>
  <div class="pile serre">${adj ? `<h3>Le contrat</h3><ul class="signe-l">${termes(j, adj, c.fin).map(t => `<li>${t}</li>`).join('')}</ul>` : `${ligne('sal', 'Salaire par mois', eurN(x.sal / 12), veut(eurN(d.sal / 12)))}${ligne('dur', 'Durée', pl(x.dur, 'saison'), veut(pl(d.dur, 'saison')), 'jusqu’en ' + finContrat(c.fin), (x.dur <= n.a) | (x.dur >= n.b) * 2)}${ligne('sig', 'Prime à la signature', x.sig ? eurN(x.sig) : 'Aucune', d.sig ? veut(eurN(d.sig)) : 'Il n’en demande pas', '', !x.sig | 0)}${ligne('per', primeDe(j), x.per ? eurN(x.per) : 'Aucune', d.per ? veut(eurN(d.per)) : 'Il n’en demande pas', '', !x.per | 0)}${ligne('cla', 'Clause de départ', x.cla ? eurN(x.cla) : 'Aucune', d.cla ? veut(eurN(d.cla)) : x.cla ? 'Un club qui la paie prend le joueur' : 'Il n’en demande pas', '', (x.cla ? 0 : 2))}${n.u ? `<div class="nl ${n.dit?.manque === 'tps' ? 'vise' : ''}"><span><b>Temps de jeu</b><small>${d.tps ? 'Demande : jouer souvent' : 'Trois des six prochains matchs'}</small></span><button data-pas="tps:1" aria-pressed="${!!x.tps}">${x.tps ? 'Promis' : 'Promettre'}</button></div>` : ''}`}</div></div>
  <footer>${adj ? `<button data-negomoi>Je m’en occupe</button><button class="fort" data-negosigner>Signer</button>` : `<button data-negofin>Plus tard</button><button data-negoadj="${h(id)}">Mon adjoint négocie</button><button data-negoaccepter ${cd.erreur ? `disabled title="${h(cd.erreur)}"` : ''}>Accepter sa demande</button><button class="fort" data-negosigner ${c.erreur ? 'disabled' : ''}>Proposer</button>`}${c.erreur && !adj ? `<p class="alerte petit" role="status">${c.erreur}</p>` : ''}</footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
// Fin de la négociation : signé, ou l'agent s'en va.
function finNego(r) {
  const { id } = vue.nego, j = M.joueur(etat, id), a = Agt.agentDe(j); vue.nego = null; sauver(); redessiner();
  montrer(`<div class="emploi nego-f" tabindex="-1"><header><h2>${r.signe ? 'Contrat signé' : 'L’agent quitte la table'}</h2></header><div class="nego-g fini"><div class="pile serre"><div class="capit">${busteC(j)}<div><b>${h(j.nom)}</b><span class="doux">${r.signe && r.k === 'achat' ? `${majus(Med.nomme(r.de))} vers ${h(Med.nomme(monClub()))}` : nomClub(j.club)}</span></div></div>${carteAgent(a)}<p class="bulle lui"><b>${h(a.nom)}</b>${h(r.texte)}</p></div>
  <div class="pile serre">${r.signe ? `<h3>Le contrat</h3><ul class="signe-l">${termes(j, r.x, r.fin).map(t => `<li>${t}</li>`).join('')}</ul><p class="petit doux">Payé aujourd’hui : ${eurN(r.prix + r.tout)}${r.prix ? `, dont ${eurN(r.prix)} pour son club` : ''}.</p>${listeEffets([[1, r.k === 'achat' ? 'Il arrive motivé.' : 'Son moral monte.'], [1, 'L’agent se souviendra de cet accord.']])}` : `${listeEffets([...(r.chez ? [[-1, 'Son moral baisse un peu.']] : []), [-1, 'Ta relation avec l’agent se dégrade.'], [0, 'Tu pourras lui reparler dans environ deux semaines.']])}<p>${r.k === 'achat' ? 'L’accord avec son club tient encore quelques semaines.' : r.k === 'retenir' ? 'Il va rejoindre le club qui a payé sa clause.' : `Son contrat actuel va jusqu’en ${finContrat(G.contrat(etat, j).fin)}.`}</p>`}</div></div>
  <footer>${j.club === monClub() ? `<button data-fiche="${h(id)}">Voir sa fiche</button>` : ''}<button class="fort" data-fermer>Continuer</button></footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
// Acheter : le prix avec le club, puis le contrat avec l'agent.
const prixVu = id => vue.offre?.id === id ? vue.offre.prix : G.prixDemande(etat, M.joueur(etat, id), monClub());
const tableAgent = (j, texte) => `<div class="rang serre"><button class="fort" data-nego="${h(j.id)}">${texte}</button><button data-negoadj="${h(j.id)}">Mon adjoint négocie</button></div>`;
function achat(j) {
  const cid = monClub(), g = monG(), ferme = !G.mercato(etat), ac = Agt.accord(etat, cid, j.id), cla = Agt.clause(etat, j), dit = vue.offre?.id === j.id && vue.offre.dit;
  if (ac) return `<p>${h(M.club(j.club).nom)} accepte <b>${eurN(ac.prix)}</b>. Il reste à trouver un accord avec l’agent.</p>${carteAgent(Agt.agentDe(j))}${tableAgent(j, 'Négocier son contrat')}`;
  return `<div class="nl"><span><b>Ton offre ${h(Med.au(j.club))}</b><small>Prix demandé : ${eurN(G.prixDemande(etat, j, cid))}</small></span><span class="pasapas"><button data-prix="-1" aria-label="Baisser l’offre">−</button><b>${eurN(prixVu(j.id))}</b><button data-prix="1" aria-label="Monter l’offre">+</button></span></div>${dit ? `<p id="reponse" class="alerte" role="status">${h(dit)}</p>` : ''}<div class="rang serre"><button class="fort" data-offrir="${h(j.id)}" ${ferme ? 'disabled' : ''}>Faire une offre</button>${cla ? `<button data-offrir="${h(j.id)}" data-clause ${ferme ? 'disabled' : ''}>Payer sa clause : ${eurN(cla)}</button>` : ''}</div>${cla ? '<p class="petit doux">Avec la clause de départ, son club ne peut pas refuser.</p>' : ''}<p class="petit doux">Budget : ${eurN(g.transferts)}. Tu négocies ensuite son contrat avec son agent.</p>`;
}
// Ce que l'onglet Contrat montre sur l'agent : la négociation, ou la raison d'attendre.
function panneauAgent(j) {
  const cid = monClub(), k = Agt.sorte(etat, cid, j.id), ac = k === 'achat' && Agt.accord(etat, cid, j.id), non = k === 'achat' && !ac ? '' : Agt.empeche(etat, cid, j.id, k);
  return `<section class="panneau"><h3>Son agent</h3>${carteAgent(Agt.agentDe(j))}${ac ? `<p>${h(M.club(j.club).nom)} accepte ${eurN(ac.prix)}. Il reste à trouver un accord avec l’agent.</p>` : ''}${k === 'achat' && !ac ? `<p class="petit doux">Pour l’acheter, trouve d’abord un accord avec son club.</p><div class="rang serre"><button data-onglet="actions">Faire une offre au club</button></div>` : non ? `<p class="doux">${h(non)}</p>` : tableAgent(j, k === 'achat' ? 'Négocier son contrat' : k === 'retenir' ? 'Le retenir' : 'Négocier un nouveau contrat')}</section>`;
}
function pageAgents() {
  const L = Agt.carnet(etat, monClub()), moiA = L.filter(a => a.l.length), autres = L.filter(a => !a.l.length);
  return `<div class="pile">${panneau('Les agents de tes joueurs', `<div class="agents">${moiA.map(a => `<article>${carteAgent(a)}<p class="petit doux">${Agt.STYLES[a.style].aide}</p><div class="siens">${a.l.map(j => `<button data-fiche="${h(j.id)}"><i>${image(j)}</i><span>${nomC(j)}</span></button>`).join('')}</div></article>`).join('')}</div><p class="petit doux">Un accord juste améliore la relation : l’agent demande un peu moins et reste plus longtemps à la table. S’il quitte la table, elle se dégrade. Les agents sont des personnages inventés.</p>`)}${autres.length ? panneau('Les autres agents', `<div class="agents">${autres.map(a => `<article>${carteAgent(a)}<p class="petit doux">${Agt.STYLES[a.style].aide}</p></article>`).join('')}</div>`) : ''}</div>`;
}

/* ----- Fiche joueur ----- */
function carteId(j) {
  const k = M.club(j.club), ct = G.contrat(etat, j), an = ct.fin - etat.saison + 1, r = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`;
  return `<div class="cid"><div class="cid-h"><span class="buste" style="--c1:${h(sombre(k.couleurs))}">${image(j)}</span><div><b>${court(j)}</b><span class="club">${maillot(k, 18)}${h(k.nom)}</span><div class="trio"><span>Âge<b>${j.age}</b></span>${rond(j.note)}<span>Poste<b class="p${j.poste}">${posteDe(j)}</b></span></div></div></div><p class="centre p${j.poste}">${NOMS_POSTES[posteDe(j)]}</p>
  <div class="cid-l">${r('Valeur', eur(G.valeur(j)))}${r('Salaire', eur(ct.salaire / 12) + ' par mois')}${r('Contrat', an <= 1 ? 'Dernière saison' : an + ' saisons')}${j.nat ? r('Nationalité', h(j.nat)) : ''}${j.num ? r('Numéro', j.num) : ''}${r('Potentiel', potTexte(j))}</div></div>`;
}
// Menu du bouton « Actions », posé sur la carte d'identité. Chaque ligne agit tout de suite sur la partie.
function menuActions(j) {
  const g = monG(), id = h(j.id), b = (attr, texte, on, cls = '') => `<button ${attr} class="${cls}" ${on ? 'aria-pressed="true"' : ''}>${texte}</button>`, bas = (k, non, oui) => b(`data-basculer="${k}" data-id="${id}"`, g[k]?.[j.id] ? oui : non, g[k]?.[j.id]);
  if (j.club !== monClub()) { const o = g.observes[j.id], m = g.missions.some(m => m.id === j.id); return b('data-onglet="actions"', 'Faire une offre') + b('data-onglet="actions"', 'Emprunter le joueur') + b(`data-observer="${id}" ${o || m ? 'disabled' : ''}`, o ? 'Déjà observé' : m ? 'Observation en cours' : 'Envoyer un recruteur') + b(`data-suivre="${id}"`, g.suivis.includes(j.id) ? 'Ne plus suivre' : 'Ajouter à ma liste', g.suivis.includes(j.id)); }
  const reserve = bas('reserve', 'Déplacer en équipe réserve', 'Rappeler en équipe première');
  const aide = Cla.confiables(etat, monClub()).some(x => x.id === j.id) ? b(`data-parrain="${id}"`, 'Le confier à un leader') : '';
  if (etat.prets[j.id]) return reserve + aide + b('data-onglet="contrat"', 'Lever l’option d’achat');
  return reserve + aide + bas('bloque', 'Bloquer les offres', 'Débloquer les offres') + b(`data-vendre="${id}"`, g.vente[j.id] ? 'Retirer de la liste des transferts' : 'Ajouter à la liste des transferts', g.vente[j.id]) + bas('listePret', 'Ajouter à la liste des prêts', 'Retirer de la liste des prêts') + b(`data-nego="${id}"`, 'Négocier un nouveau contrat') + b('data-onglet="liberer"', 'Libérer joueur', 0, 'danger');
}
const ONGLETS_FICHE = [['profil', 'Profil'], ['attributs', 'Attributs'], ['stats', 'Stats'], ['contrat', 'Contrat'], ['comparer', 'Comparer']];
function fiche(id, onglet = 'profil') {
  const j = M.joueur(etat, id); if (!j) return; const k = M.club(j.club), a = M.attributs(etat, j), amoi = j.club === monClub(), g = monG(), ct = G.contrat(etat, j), pret = etat.prets[id], s = etat.stats[id] || [0, 0], perso = mesPhotos.has(id), mer = G.mercato(etat), A = Moteur.ATTRIBUTS, n = detailNote(j), mor = M.moral(etat, id), f = M.forme(etat, id);
  if (!fen.open || vue.fiche !== id) { vue.contre = null; vue.menu = false; } if (!onglet) onglet = 'profil'; vue.fiche = id; vue.onglet = onglet;
  const r = (x, y) => `<div><span>${x}</span><b>${y}</b></div>`, off = g.offres.filter(o => o.id === id), fiches = etat.fiches?.[id] || {}, tot = Object.values(fiches).reduce((t, x) => t.map((v, i) => v + x[i]), [0, 0, 0, 0]);
  const corps = {
    profil: () => `<div class="fdeux"><section class="panneau"><div class="passage"><span>${rond(j.note, 'grand')}<small>Note de base</small></span>${icone('chevrons')}<span>${hexa(n.v, j.note, 'grand')}<small>Note du jour</small></span></div>
      <div class="effet"><h3>Moral</h3>${visage(mor, 'grand')}<span>${humeur(mor)}</span>${ecart(n.m)}</div><div class="effet"><h3>Condition physique</h3><i class="tour ${f < 60 ? 'mal' : f < 80 ? 'moy' : ''}" style="--p:${f}">${f}</i><span>${f >= 90 ? 'En pleine forme' : f >= 75 ? 'Prêt à jouer' : f >= 60 ? 'Un peu fatigué' : 'Fatigué'}</span>${ecart(n.c)}</div>${amoi && n.e ? `<div class="effet"><h3>Entraînement</h3><i class="tour" style="--p:${G.discussions.seance(etat, j.club, j) * 10}">${G.discussions.seance(etat, j.club, j).toFixed(1).replace('.', ',')}</i><span>${n.e > 0 ? 'Il s’entraîne plus dur' : 'Il lève le pied'}</span>${ecart(n.e)}</div>` : ''}
      ${G.etatClub(etat, j.club) ? `<div class="effet"><h3>Cohésion</h3><i class="coh grand">${Math.round(G.etatClub(etat, j.club).cohesion)}</i><span>Du groupe</span>${ecart(n.k)}</div>` : ''}<div class="effet"><h3>Disponibilité</h3><i class="carton ${absent(j) ? 'rouge' : ''}"></i><span>${absent(j) ? absent(j)[0].toUpperCase() + absent(j).slice(1) : 'Disponible'}</span></div></section>
      <div class="pile"><section class="panneau lignes">${r('Buts', s[0])}${r('Passes décisives', s[1])}${r('Note moyenne', noteMoy(id))}${etat.recents?.[id]?.length ? `<div><span>Derniers matchs</span>${recents(etat.recents[id])}</div>` : ''}${amoi ? r('Matchs', tot[0] || etat.notes[id]?.[1] || 0) : ''}</section><section class="panneau lignes">${r('Statut', pret ? 'En prêt' : G.statut(etat, j))}${amoi ? r('Équipe', g.reserve?.[id] ? 'Réserve' : 'Première') + r('Vestiaire', h(placeVestiaire(j)) || '–') + r('Confiance en toi', G.discussions.confiance(etat, j.club, id)) + r('Marché', g.bloque?.[id] ? 'Offres bloquées' : [g.vente[id] && 'À vendre', g.listePret?.[id] && 'À prêter'].filter(Boolean).join(', ') || 'Aucune liste') : ''}${amoi ? r('Clubs intéressés', off.length ? off.map(o => nomClub(o.club)).join(', ') : 'Aucun') : r('Prix demandé', eur(G.prixDemande(etat, j, monClub())))}</section>${amoi ? `<section class="panneau numero"><h3>Numéro de maillot</h3><span class="dossard">${maillot(k, 54)}<b style="color:${clarte(k.couleurs[0]) > 150 ? '#0b1420' : '#fff'}">${j.num || '–'}</b></span><button class="bouton-rond" data-onglet="numero" aria-label="Changer le numéro">${icone('crayon')}</button></section>` : ''}</div></div>`,
    attributs: () => { const b = (t, o) => `<section class="panneau"><h3>${t}</h3><div class="ronds">${Object.entries(o).map(([x, nom]) => `<div><i class="tour ${a[x] >= 16 ? 'a4' : a[x] >= 13 ? 'a3' : a[x] >= 9 ? 'a2' : 'a1'}" style="--p:${a[x] * 5}">${a[x]}</i><span>${nom}</span></div>`).join('')}</div></section>`; return `<section class="panneau"><div class="passage"><span>${rond(j.note, 'grand')}<small>Note de base</small></span>${icone('chevrons')}<span>${hexa(n.v, j.note, 'grand')}<small>Note du jour</small></span><span><b class="gros2">${potTexte(j)}</b><small>Potentiel</small></span><span><b class="${j.pot > j.note + 1 && j.age < 27 ? 'bien' : 'doux'}">${j.pot > j.note + 1 && j.age < 27 ? 'En progression' : j.age >= 32 ? 'Sur le déclin' : 'À maturité'}</b></span></div></section><div class="attrs">${b(j.poste === 'G' ? 'Gardien' : 'Technique', j.poste === 'G' ? A.Gardien : A.Technique)}${b('Physique', A.Physique)}${b('Mental', A.Mental)}</div><p class="petit doux">Qualités sur 20, estimées pour ce jeu.</p>`; },
    stats: () => `<section class="panneau">${Object.keys(fiches).length ? `<div class="defile"><table><thead><tr><th class="nom">Compétition</th><th>Matchs</th><th>Buts</th><th>Passes</th><th>Note</th></tr></thead><tbody>${Object.entries(fiches).map(([c, x]) => `<tr><td class="nom">${h(nomComp(c))}</td><td>${x[0]}</td><td>${x[1]}</td><td>${x[2]}</td><td>${(x[3] / x[0]).toFixed(1).replace('.', ',')}</td></tr>`).join('')}<tr class="moi"><td class="nom">Total</td><td>${tot[0]}</td><td>${tot[1]}</td><td>${tot[2]}</td><td>${(tot[3] / tot[0]).toFixed(1).replace('.', ',')}</td></tr></tbody></table></div>` : `<div class="lignes">${r('Buts cette saison', s[0])}${r('Passes décisives', s[1])}${r('Note moyenne', noteMoy(id))}</div><p class="petit doux">${amoi ? 'Le détail par compétition se remplit à partir de son prochain match.' : 'Le détail par compétition est tenu pour les joueurs de ton club.'}</p>`}</section>`,
    contrat: () => { const plusC = etat.contrats[id]?.[2] || {}; return `<section class="panneau"><p>${h(j.nom)} ${pret ? `est prêté par ${nomClub(pret)} jusqu’à la fin de la saison` : `est sous contrat avec ${nomClub(j.club)} jusqu’en <b>${finContrat(ct.fin)}</b>`}.</p><p>Son salaire est de <b>${eur(ct.salaire / 12)} par mois</b>, soit ${eur(ct.salaire)} par an. Sa valeur est estimée à <b>${eur(G.valeur(j))}</b>.</p><div class="lignes">${r('Clause de départ', Agt.clause(etat, j) ? eurN(Agt.clause(etat, j)) : 'Aucune')}${amoi && plusC.per ? r(primeDe(j), eurN(plusC.per) + (plusC.vu ? `, ${eurN(plusC.vu)} déjà versés` : '')) : ''}${amoi && plusC.sig ? r('Prime à la signature', eurN(plusC.sig)) : ''}</div></section>
      ${amoi && pret ? `<section class="panneau"><h3>Option d’achat</h3><button class="fort" data-option="${h(id)}">Lever l’option (${eur(G.prixOption(j))})</button></section>` : panneauAgent(j)}`; },
    comparer: () => { const o = vue.contre && M.joueur(etat, vue.contre); if (o) { const b = M.attributs(etat, o), T = j.poste === 'G' || o.poste === 'G' ? { ...A.Gardien, ...A.Physique, ...A.Mental } : { ...A.Technique, ...A.Physique, ...A.Mental }, l = (nom, x, y, m = 20) => `<div class="duelattr"><b class="${x > y ? 'bien' : ''}">${x}</b><i class="g"><u style="width:${x / m * 100}%"></u></i><span>${nom}</span><i><u style="width:${y / m * 100}%"></u></i><b class="${y > x ? 'bien' : ''}">${y}</b></div>`; return `<section class="panneau"><header><h2>${court(j)} et ${court(o)}</h2><button data-contre="">Changer</button></header>${l('Note', j.note, o.note, 100)}${l('Âge', j.age, o.age, 45)}${Object.entries(T).map(([k, nom]) => l(nom, a[k], b[k])).join('')}</section>`; }
      const l = monEffectif().filter(x => x.id !== id).sort((x, y) => (y.poste === j.poste) - (x.poste === j.poste) || y.note - x.note); return `<section class="panneau defilant"><table class="dense comparer"><thead><tr><th>Poste</th><th class="nom">Nom</th><th>Note</th><th>Âge</th><th>Valeur</th><th></th></tr></thead><tbody>${l.map(x => `<tr><td class="p${x.poste}"><b>${posteDe(x)}</b></td><td class="nom">${h(x.nom)}</td><td>${rond(x.note)}</td><td>${x.age}</td><td>${eur(G.valeur(x))}</td><td><button data-contre="${h(x.id)}">Comparer</button></td></tr>`).join('')}</tbody></table></section>`; },
    numero: () => { const pris = new Map(M.effectif(etat, j.club).filter(x => x.num && x.id !== id).map(x => [x.num, x])); return `<section class="panneau"><h3>Numéro de maillot</h3><div class="numeros">${Array.from({ length: 99 }, (_, i) => i + 1).map(n => `<button data-numero="${n}" ${n === j.num ? 'aria-pressed="true"' : ''} ${pris.has(n) ? `disabled title="${h(pris.get(n).nom)}"` : ''}>${n}</button>`).join('')}</div></section>`; },
    liberer: () => `<section class="panneau"><h3>Libérer ${h(j.nom)} ?</h3><p>Son contrat est rompu et il quitte le club tout de suite, sans indemnité de transfert. Tu lui verses <b>${eur(G.indemnite(etat, j))}</b>. Ta caisse contient ${eur(g.solde)}.</p><p class="alerte">Tu ne pourras pas revenir en arrière.</p><div class="rang serre"><button class="danger" data-libererjoueur="${h(id)}">Libérer définitivement</button><button data-onglet="profil">Annuler</button></div></section>`,
    actions: () => amoi ? ''
      : (() => { const non = G.empruntable(etat, monClub(), j); return `<section class="panneau achat"><h3>Transfert</h3>${mer ? '' : '<p class="moy">Le marché est fermé. Il ouvre en été et en janvier.</p>'}${Der.forceDe(monClub(), j.club) ? `<p class="petit">${flammes(Der.forceDe(monClub(), j.club))} ${h(majus(Med.nomme(j.club)))} est ton rival et demande plus cher.</p>` : ''}${achat(j)}</section>
      <section class="panneau"><h3>Prêt</h3>${non ? `<p class="doux">${h(non)}</p>` : `<div class="rang bas"><label>Part du salaire payée<select id="e-part">${options([['50', '50 %'], ['75', '75 %'], ['100', '100 %']], '75')}</select></label><button data-emprunter="${h(id)}">Emprunter (${eur(G.fraisPret(j))})</button></div>`}</section>
      <section class="panneau"><h3>Recruteurs</h3><div class="rang serre"><button data-observer="${h(id)}" ${g.observes[id] || g.missions.some(m => m.id === id) ? 'disabled' : ''}>${g.observes[id] ? 'Déjà observé' : g.missions.some(m => m.id === id) ? 'Observation en cours' : 'Envoyer un recruteur'}</button><button data-suivre="${h(id)}">${g.suivis.includes(id) ? 'Ne plus suivre' : 'Ajouter à ma liste'}</button></div></section>`; })(),
  };
  montrer(`<div class="fiche"><header class="fichetete"><h2>${h(j.nom)}</h2><span>${maillot(k, 26)}${h(k.nom)}</span><button class="bouton-rond" data-fermer aria-label="Fermer">${icone('croix')}</button></header><nav class="onglets">${ONGLETS_FICHE.map(([k, n]) => `<button data-onglet="${k}" ${k === onglet ? 'aria-current="true"' : ''}>${n}</button>`).join('')}</nav>
  <div class="fichecorps"><aside><div class="idmenu ${vue.menu ? 'ouvert' : ''}">${carteId(j)}${vue.menu ? `<div class="menuactions" role="group" aria-label="Actions sur ${h(j.nom)}">${menuActions(j)}</div>` : ''}</div><div class="duo"><button class="fort" data-actions aria-expanded="${!!vue.menu}">Actions</button>${amoi ? `<button data-causer="${h(id)}">${icone('bulle')}Parler</button>` : ''}</div><p class="credit">${credit(j)}</p>${j.espoir ? '' : `<details><summary>${perso ? 'Changer ta photo' : 'Ajouter une photo'}</summary><div class="pile"><label>Image<input type="file" id="photo" accept="image/*"></label><label>Auteur (facultatif)<input id="auteur" maxlength="80" value="${h(perso ? mesPhotos.get(id).auteur : '')}"></label><label>Licence (facultatif)<input id="licence" maxlength="40" value="${h(perso ? mesPhotos.get(id).licence : '')}"></label><button class="fort" data-photo="${h(id)}">Enregistrer la photo</button>${perso ? `<button data-sansphoto="${h(id)}">Retirer ma photo</button>` : ''}<p class="petit doux">Ta photo reste dans ce navigateur.</p></div></details>`}</aside><div class="pile" id="fichepan">${corps[onglet]()}</div></div></div>`, true);
}

/* ----- Recrutement ----- */
const bandeauMarche = () => { const m = G.mercato(etat), g = monG(); return `<div class="chiffres">${chiffre('Marché', m ? `<span class="bien">Ouvert</span>` : 'Fermé', m === 'été' ? 'jusqu’à début septembre' : m ? 'jusqu’à fin janvier' : 'été et janvier')}${chiffre('Budget transferts', eur(g.transferts))}${chiffre('Caisse du club', eur(g.solde))}${chiffre('Effectif', monEffectif().length + ' / 45')}</div>`; };
// Recherche de joueurs : chaque critère est libre. Une case vide ne filtre rien.
const FILTRE_VIDE = { nom: '', champ: '', poste: '', agemin: '', age: '', note: '', pot: '', prix: '', salaire: '', fin: '', pret: '' };
function chercherJoueurs(f) {
  const q = Moteur.slug(f.nom), N = k => { const v = parseFloat(String(f[k]).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(v) ? v : null; }, [a1, a2, note, pot, prix, sal] = ['agemin', 'age', 'note', 'pot', 'prix', 'salaire'].map(N), cid = monClub(), cout = j => f.pret ? G.fraisPret(j) : G.prixDemande(etat, j, cid);
  return LIGUES.filter(c => !f.champ || c.id === f.champ).flatMap(c => M.membres(etat, c.id).flatMap(k => k === cid ? [] : M.effectif(etat, k))).filter(j => (!q || Moteur.slug(j.nom).includes(q)) && (!f.poste || j.poste === f.poste) && (a1 === null || j.age >= a1) && (a2 === null || j.age <= a2) && (note === null || j.note >= note) && (pot === null || G.fourchette(etat, cid, j)[1] >= pot) && (sal === null || G.contrat(etat, j).salaire / 12 <= sal) && (!f.fin || G.contrat(etat, j).fin <= etat.saison) && (prix === null || cout(j) <= prix * 1000) && (!f.pret || !G.empruntable(etat, cid, j)));
}
function pageMarche() {
  const f = vue.filtre ??= { ...FILTRE_VIDE }, g = monG(), l = chercherJoueurs(f), n = l.length, TRI = { note: j => -j.note, pot: j => -G.fourchette(etat, monClub(), j)[1], age: j => j.age, valeur: j => -G.valeur(j), salaire: j => -G.contrat(etat, j).salaire }, t = TRI[vue.triMarche] || TRI.note, sens = vue.sens || 1, actifs = Object.values(f).filter(Boolean).length;
  const montres = l.sort((a, b) => (t(a) - t(b)) * sens || b.note - a.note || a.age - b.age).slice(0, 50), nombre = (k, nom, ex, u) => `<label>${nom}<span class="avec-u"><input id="f-${k}" data-libre="${k}" type="text" inputmode="decimal" autocomplete="off" maxlength="7" placeholder="${ex}" value="${h(f[k])}"><i>${u}</i></span></label>`, choix = (k, nom, o) => `<label>${nom}<select data-filtre="${k}">${options(o, f[k])}</select></label>`, budget = String(Math.floor(g.transferts / 100) / 10).replace('.', ',');
  return `<div class="pile">${bandeauMarche()}${panneau('Chercher un joueur', `<div class="filtres"><label>Nom<input id="f-nom" data-libre="nom" type="search" value="${h(f.nom)}"></label>${choix('poste', 'Poste', [['', 'Tous'], ...Object.entries(POSTES)])}${nombre('prix', 'Budget maximum', 'Libre', 'M€')}${nombre('agemin', 'Âge minimum', 'Libre', 'ans')}${nombre('age', 'Âge maximum', 'Libre', 'ans')}${nombre('note', 'Niveau minimum', 'Libre', 'sur 99')}${nombre('pot', 'Potentiel minimum', 'Libre', 'sur 99')}${nombre('salaire', 'Salaire maximum', 'Libre', 'k€ / mois')}${choix('champ', 'Championnat', [['', 'Tous'], ...LIGUES.map(c => [c.id, c.nom])])}${choix('pret', 'Type', [['', 'Achat'], ['1', 'Prêt']])}${choix('fin', 'Contrat', [['', 'Tous'], ['1', 'Finit cette saison']])}</div>
  <div class="rang serre"><button data-monbudget="${budget}" aria-pressed="${f.prix === budget}">Dans mon budget : ${budget} M€</button><button data-jeunesespoirs>Jeunes à fort potentiel</button>${actifs ? '<button data-effacefiltre>Tout effacer</button>' : ''}</div>
  <p class="petit doux">${n ? `${n} joueur${n > 1 ? 's' : ''}${n > 50 ? ', les 50 premiers sont affichés' : ''}. Touche un titre de colonne pour trier.` : 'Aucun joueur ne correspond. Élargis un critère.'}</p>${n ? tableJoueurs(montres, ['poste', 'nom', 'age', 'note', 'pot', 'valeur', 'salaire', 'fin'], vue.triMarche || 'note', f.pret ? ['Prix du prêt', j => eur(G.fraisPret(j))] : ['Prix demandé', j => eur(G.prixDemande(etat, j, monClub()))]) : ''}`)}</div>`;
}
// Une offre d'un rival : ce que la vente coûterait chez les supporters.
const alerteRival = (o, j) => { const D = j && Der.entre(monClub(), o.club), v = D && !o.pret ? Math.round(Der.colere(monClub(), o.club, G.statut(etat, j))) : 0; return D ? `<p class="petit rival-l">${flammes(D.f)}<span>C’est un rival.${v ? ` Si tu vends, soutien des supporters : −${v} %.` : ''}</span></p>` : ''; };
function pageOffres() {
  const g = monG(), l = monEffectif(), v = l.filter(j => g.vente[j.id]), lp = l.filter(j => g.listePret?.[j.id]), ici = l.filter(j => etat.prets[j.id]), loin = Object.keys(etat.prets).filter(id => etat.prets[id] === monClub()).map(id => M.joueur(etat, id)).filter(Boolean);
  return `<div class="pile">${bandeauMarche()}<div class="grille">${panneau('Offres reçues', g.offres.length ? `<div class="pile serre">${g.offres.map((o, i) => { const j = M.joueur(etat, o.id); return j ? `<div class="offre"><div><b>${h(j.nom)}</b> (${j.note}, ${j.age} ans)<br><span class="doux">${nomClub(o.club)} ${o.pret ? `veut l’emprunter jusqu’à la fin de la saison et verse <b>${eur(o.prix)}</b>.` : `propose <b>${eur(o.prix)}</b>. Valeur estimée : ${eur(G.valeur(j))}`}</span>${alerteRival(o, j)}</div><div class="rang serre"><button class="fort" data-accepter="${i}">Accepter</button><button data-negocier="${i}">Demander plus</button><button data-refuser="${i}">Refuser</button></div></div>` : ''; }).join('')}</div>` : '<p class="doux">Aucune offre. Dans la fiche d’un joueur, touche « Actions » pour le mettre sur une liste.</p>', '', 'large2')}
  ${panneau('Liste des transferts', v.length ? `<div class="liste">${v.map(j => ligneJoueur(j, eur(G.valeur(j)))).join('')}</div>` : '<p class="doux">Personne n’est à vendre.</p>', lien('effectif', 'Effectif'))}
  ${panneau('Liste des prêts', lp.length ? `<div class="liste">${lp.map(j => ligneJoueur(j)).join('')}</div>` : '<p class="doux">Personne n’est à prêter.</p>')}
  ${panneau('Joueurs empruntés', ici.length ? `<div class="liste">${ici.map(j => ligneJoueur(j, 'prêté par ' + nomClub(etat.prets[j.id]))).join('')}</div>` : '<p class="doux">Aucun. Dans le marché, choisis « Disponible en prêt ».</p>', lien('marche', 'Marché'))}
  ${panneau('Joueurs prêtés', loin.length ? `<div class="liste">${loin.map(j => ligneJoueur(j, 'à ' + nomClub(j.club))).join('')}</div>` : '<p class="doux">Aucun. Un jeune prêté joue plus et progresse.</p>')}</div></div>`;
}
function pageSuivis() {
  const g = monG(), sv = g.suivis.map(id => M.joueur(etat, id)).filter(Boolean), ob = Object.keys(g.observes).map(id => M.joueur(etat, id)).filter(Boolean);
  return `<div class="grille">${panneau('Observations en cours', g.missions.length ? `<div class="liste">${g.missions.map(m => { const j = M.joueur(etat, m.id); return j ? ligneJoueur(j, `rapport dans ${Math.max(1, m.t - G.maintenant(etat))} date${m.t - G.maintenant(etat) > 1 ? 's' : ''}`) : ''; }).join('')}</div>` : '<p class="doux">Aucun recruteur en mission. Ouvre la fiche d’un joueur pour en envoyer un.</p>', `<span class="petit doux">${g.missions.length} / ${2 + g.infra.recrutement}</span>`)}
  ${panneau('Ma liste', sv.length ? tableJoueurs(sv, ['poste', 'nom', 'age', 'note', 'pot', 'valeur'], 'note') : '<p class="doux">Ajoute un joueur à ta liste depuis sa fiche.</p>', '', 'large2')}${panneau('Joueurs observés', ob.length ? tableJoueurs(ob, ['poste', 'nom', 'age', 'note', 'pot', 'valeur'], 'note') : '<p class="doux">Les rapports terminés apparaissent ici, avec un potentiel plus précis.</p>', '', 'large2')}</div>`;
}
function pageMouvements() {
  const p = vue.portee || 'tous', s = vue.sensMvt || 'arrivees', cid = monClub(), tous = etat.mouvements, du = tous.filter(m => m.de === cid || m.vers === cid), prets = m => typeof m.prix !== 'number' || /prêt/i.test(m.prix), l = p === 'tous' ? tous.slice(0, 60) : du.filter(m => s === 'prets' ? prets(m) : !prets(m) && (s === 'arrivees' ? m.vers === cid : m.de === cid));
  return `<div class="pile">${bandeauMarche()}<section class="panneau"><div class="onglets">${[['tous', 'Tous les clubs'], ['club', 'Mon club']].map(([k, n]) => `<button data-portee="${k}" ${p === k ? 'aria-current="true"' : ''}>${n}</button>`).join('')}</div>${p === 'club' ? `<div class="choix">${[['arrivees', 'Arrivées'], ['departs', 'Départs'], ['prets', 'Prêts']].map(([k, n]) => `<button data-sensmvt="${k}" aria-pressed="${s === k}">${n}</button>`).join('')}</div>` : ''}${l.length ? listeFlux(l) : '<p class="doux">Aucun mouvement pour le moment.</p>'}</section></div>`;
}

/* ----- Club ----- */
function panneauObjectifs() {
  const cid = monClub(), l = K.objectifs(etat, cid), id = K.IDENTITES[monG().objectifs.id];
  return panneau(id[0], `<p>${id[1]}</p><div class="buts">${l.map(o => `<div class="${o.fait === 1 ? 'fait' : o.fait < 0 ? 'rate' : ''}"><b>${o.texte}</b><span class="petit">${o.fait === 1 ? 'Atteint' : o.fait < 0 ? 'Manqué' : o.k === 'caisse' ? `${eur(o.v)} aujourd’hui` : o.k === 'defense' ? `${o.v} encaissés, ${o.enBonneVoie ? 'dans les temps' : 'trop pour le moment'}` : o.k === 'promotion' || o.k === 'europe' ? 'Pas encore' : `${o.v} sur ${o.but}`}</span>${['promotion', 'europe', 'defense', 'caisse'].includes(o.k) ? '' : jauge(Math.min(o.v, o.but), o.but, 0)}</div>`).join('')}</div><p class="petit doux">Chaque objectif atteint augmente le budget des transferts, la confiance et ton expérience. L’identité est déduite de l’effectif du jeu.</p>`);
}
function pageCarriere() {
  const e = coach(), k = K.niveau(etat, e), n = K.points(etat, e), g = monG(), C = g.confiance;
  return `<div class="manager"><section class="panneau"><header><h2>Mes qualités</h2><span class="${n ? 'bien' : 'doux'}">${n ? `${n} point${n > 1 ? 's' : ''} à placer` : 'Aucun point à placer'}</span></header><div class="arbre"><div class="racine"><b class="anneau">${k.niv}</b></div><div class="branches">${Object.entries(K.TRAITS).map(([q, [nom, aide]]) => { const v = e.traits?.[q] || 0; return `<div class="branche"><div class="noeuds">${[1, 2, 3, 4, 5].map(i => i === v + 1 ? `<button data-trait="${q}" ${n ? '' : 'disabled'} class="noeud ${n ? 'pret' : ''}" aria-label="Améliorer ${nom}, niveau ${i}">+</button>` : `<i class="noeud ${i <= v ? 'plein' : ''}">${i <= v ? i : ''}</i>`).join('')}</div><div><b>${nom}</b><span class="petit doux">${aide}</span></div></div>`; }).join('')}</div></div><p class="petit doux">Les victoires, les objectifs et les trophées font monter ton niveau. Chaque niveau donne un point. Tes qualités te suivent si tu changes de club.</p></section>
  <div class="pile">${panneau(h(e.nom), `<div class="grade"><b class="anneau">${k.niv}</b><div><b>${k.nom}</b><span class="barre large"><i style="width:${k.reste / 40 * 100}%"></i></span></div></div><p class="rang entre">Réputation ${renomme(e)}</p><p class="petit">${k.c.g} victoire${k.c.g > 1 ? 's' : ''}, ${k.c.n} nul${k.c.n > 1 ? 's' : ''}, ${k.c.p} défaite${k.c.p > 1 ? 's' : ''}${k.titres ? `, ${k.titres} titre${k.titres > 1 ? 's' : ''}` : ''}</p>`)}
  ${g.courtise ? panneau('Un club te veut', `<button class="offre-b" data-voiroffre>${maillot(M.club(g.courtise.club), 34)}<span><b>${nomClub(g.courtise.club)}</b><small>Réponse avant le ${dateLe(g.courtise.fin, { day: 'numeric', month: 'long' })}</small></span>${icone('fleche')}</button>`) : ''}
  ${panneau('Confiance de la direction', `<div class="centre">${cadran(C / 100, Math.round(C))}<p><b>${C >= 75 ? 'Très satisfaite' : C >= 50 ? 'Satisfaite' : C >= 30 ? 'Inquiète' : 'Ta place est en danger'}</b></p></div><p class="petit doux">Objectif : ${G.but(etat, monClub())}.</p>`, lien('direction', 'Direction'))}
  ${panneau('Mon parcours', parcours(e))}</div></div>`;
}
function pageTrophees() {
  const n = K.nommes(etat), passes = etat.palmares.filter(p => p.trophees).slice().reverse(), fini = etat.termine && passes[0]?.saison === etat.saison;
  const rang = (x, i, k) => `<div class="${mienne(x.club) ? 'moi' : ''}"><b class="place">${i + 1}</b>${maillot(M.club(x.club), 24)}<span>${x.id ? `<button class="lien" data-fiche="${h(x.id)}">${h(x.nom)}</button>` : `<b>${h(x.nom)}</b>`}<span class="petit doux">${x.id ? nomClub(x.club) + (k === 'but' ? '. ' : ', ') : ''}${h(x.info)}</span></span>${k === 'but' ? `<button class="voirbut" data-voirbut="${fini ? etat.saison : 0}:${i}" aria-label="Voir le but de ${h(x.nom)}">Voir</button>` : ''}</div>`;
  return `<div class="pile"><div class="rang entre plaque"><p>${fini ? 'Les trophées de la saison sont remis.' : 'Les favoris du moment. Les trophées sont remis à la fin de la saison.'} <span class="doux">Ils comptent le niveau, les buts, les passes et les résultats du club.</span></p>${fini ? `<button class="fort" data-gala="${etat.saison}">Revoir la cérémonie</button>` : etat.creneau ? '<button data-essai>Voir un aperçu de la soirée</button>' : ''}</div><div class="grille">${Object.entries(K.TROPHEES).map(([k, t]) => { const l = (fini ? passes[0].trophees[k] : n[k]) || []; return `<section class="panneau trophee-p"><header><h2>${t}</h2><img src="trophees/${IMAGE_TROPHEE[k]}.webp" alt="" loading="lazy"></header>${l.length ? `<div class="podium">${l.map((x, i) => rang(x, i, k)).join('')}</div>` : `<p class="doux">${k === 'but' ? 'Les plus beaux buts apparaîtront ici, et tu pourras les revoir.' : 'Pas encore de favori.'}</p>`}</section>`; }).join('')}</div>
  ${passes.length > (fini ? 1 : 0) ? panneau('Saisons passées', `<div class="defile"><table class="dense"><thead><tr><th>Saison</th>${Object.values(K.TROPHEES).map(t => `<th>${t}</th>`).join('')}<th></th></tr></thead><tbody>${passes.slice(fini ? 1 : 0).map(p => `<tr><td>${saisonTexte(p.saison)}</td>${Object.keys(K.TROPHEES).map(k => `<td>${h(p.trophees[k]?.[0]?.nom || '–')}</td>`).join('')}<td><button data-gala="${p.saison}">Revoir</button></td></tr>`).join('')}</tbody></table></div>`) : ''}</div>`;
}

/* ----- Cérémonies : trophées de la saison, titres du club, plus beaux buts rejoués ----- */
const IMAGE_TROPHEE = { joueur: 'ballon', gardien: 'gardien', buteur: 'buteur', jeune: 'jeune', but: 'but', entraineur: 'entraineur', club: 'club' }, ORDRE_GALA = ['jeune', 'gardien', 'but', 'buteur', 'entraineur', 'club', 'joueur'];
const { RejeuBut, Confettis } = globalThis.Ceremonie, immobile = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let gala = null; // { d : fenêtre, l : étapes, i : étape, s : moment de l'étape, conf, rejeu, t : minuteries }
const imageTrophee = (k, cls = '') => `<span class="gt ${cls}"><i class="rayons"></i><img src="trophees/${k}.webp" alt=""><i class="balayage" style="-webkit-mask-image:url(trophees/${k}.webp);mask-image:url(trophees/${k}.webp)"></i></span>`;
// Tête du nommé : photo libre si elle existe, silhouette sinon. L'auteur et la licence restent visibles sous la photo.
const joueurDe = x => x.id ? M.joueur(etat, x.id) || { id: x.id } : null, creditDe = x => { const j = joueurDe(x); return j && photoDe(j) ? `<small class="credit">${credit(j)}</small>` : ''; };
const teteDe = x => { const j = joueurDe(x); return j || x.chef ? image(j || {}) : maillot(M.club(x.club), 84); };
const couleursDe = cid => { const c = M.club(cid).couleurs; return `--c1:${h(sombre(c))};--c2:${h(c[1])}`; };
const creditsPhotos = l => { const ph = [...new Map(l.filter(j => j && photoDe(j)).map(j => [j.id, j])).values()]; return ph.length ? `<details><summary>Crédits des photos</summary>${ph.map(j => `<p class="credit">${h(j.nom)}. ${credit(j)}</p>`).join('')}</details>` : ''; };
function carteNomme(x, k, i) {
  return `<article class="nomme ${mienne(x.club) ? 'mien' : ''}" style="${couleursDe(x.club)};--i:${i}"><div class="tete">${teteDe({ ...x, chef: k === 'entraineur' })}</div><div class="qui"><b>${h(x.nom)}</b>${k === 'club' ? '' : `<span>${maillot(M.club(x.club), 18)}${nomClub(x.club)}</span>`}<span class="info">${h(x.info)}</span>${creditDe(x)}</div></article>`;
}
const etapesGala = p => { const T = ORDRE_GALA.filter(k => p.trophees[k]?.length); return [{ type: 'ouverture', p, T }, ...T.map((k, n) => ({ type: 'trophee', p, k, n, sur: T.length, l: p.trophees[k].slice(0, 3) })), { type: 'recap', p, T }]; };
function ouvrirGala(l) {
  if (gala || !l.length) return; const d = document.createElement('dialog'); d.id = 'gala'; d.setAttribute('aria-label', 'Cérémonie');
  d.innerHTML = '<i class="faisceau"></i><i class="faisceau deux"></i><canvas class="film"></canvas><header></header><main aria-live="polite"></main><canvas class="pluie"></canvas><footer></footer>'; document.body.append(d);
  d.addEventListener('cancel', ev => { ev.preventDefault(); fermerGala(); }); d.addEventListener('click', ev => { if (gala && !['recap', 'rejeu'].includes(gala.l[gala.i].type) && !ev.target.closest('button,a,details')) $('[data-galasuite]', d)?.click(); });
  gala = { d, l, i: 0, s: 0, t: [], conf: new Confettis($('.pluie', d)) }; d.showModal(); dessinerGala();
}
function fermerGala() { if (!gala) return; for (const t of gala.t) clearTimeout(t); gala.rejeu?.arreter(); gala.conf.arreter(); gala.d.close(); gala.d.remove(); gala = null; renvois(); }
const plusTard = (f, ms) => gala.t.push(setTimeout(() => gala && f(), immobile() ? Math.min(ms, 60) : ms));
function filmer(b, voulu) { // voulu : lecture demandée, même quand les animations sont réduites
  const d = gala.d, a = M.club(b.club), e = M.club(b.adv); gala.rejeu?.arreter(); d.classList.add('cinema');
  const r = gala.rejeu = new RejeuBut($('.film', d), { geste: b.t, d: b.d, cle: b.club + b.id + b.jour + b.min }, { att: a.couleurs, def: e.couleurs }, b.num, b.nom.split(' ').slice(1).join(' ') || b.nom, veut3d() ? image3d : null); if (immobile() && !voulu) r.figer(r.entree + .3); else r.demarrer(() => gala?.finFilm?.(), !gala.finFilm && !immobile());
}
function legendeBut(b, n, sur) { return `<div class="legende-b" style="${couleursDe(b.club)}"><div class="tete">${image(joueurDe(b))}</div><div>${sur ? `<small>But ${n + 1} sur ${sur}</small>` : ''}<b>${h(b.nom)}</b><span>${h(K.geste(b))}</span><span class="info">${nomClub(b.club)} contre ${nomClub(b.adv)}, ${b.min}e minute, ${h(nomComp(b.comp))}</span>${creditDe(b)}</div></div>`; }
const suspense = k => ({ but: 'Et le plus beau but est…', club: 'Et le club de la saison est…', entraineur: 'Et l’entraîneur de la saison est…' })[k] || 'Et le vainqueur est…';
function dessinerGala() {
  const g = gala, x = g.l[g.i], d = g.d, tete = $('header', d), scene = $('main', d), pied = $('footer', d), fin = g.i === g.l.length - 1, bouton = (t, cls = 'fort') => `<button class="${cls}" data-galasuite>${t}</button>`;
  for (const t of g.t) clearTimeout(t); g.t = []; g.rejeu?.arreter(); g.rejeu = g.finFilm = null; g.conf.balayer(); d.classList.remove('cinema', 'noir', 'fete'); d.dataset.type = x.type; d.style.cssText = '';
  const titre = (a, b = '') => tete.innerHTML = `<div><b>${a}</b>${b}</div>${x.type === 'recap' || g.l.length === 1 ? '<span></span>' : '<button data-galapasser>Passer</button>'}`; let or = 26;
  if (x.type === 'ouverture') {
    titre(`Saison ${saisonTexte(x.p.saison)}`); scene.className = 'ouverture'; scene.innerHTML = `<h1>La soirée des trophées</h1>${x.p.essai ? '<p>Aperçu avec les favoris du moment. La vraie soirée a lieu à la fin de la saison.</p>' : ''}<div class="vitrine">${x.T.map((k, i) => `<div style="--i:${i}">${imageTrophee(IMAGE_TROPHEE[k])}<span>${K.TROPHEES[k]}</span></div>`).join('')}</div>`; pied.innerHTML = bouton('Commencer');
  } else if (x.type === 'rejeu') {
    titre('Plus beaux buts'); scene.className = 'film-s'; scene.innerHTML = legendeBut(x.but); pied.innerHTML = `<button data-galarevoir>Revoir</button>${bouton('Fermer')}`; or = 0; filmer(x.but);
  } else if (x.type === 'fete') {
    const c = M.club(x.club), G0 = G.etatClub(etat, x.club), l = M.meilleurOnze(etat, x.club, M.composition(etat, x.club).formation).map(id => id && M.joueur(etat, id)).filter(Boolean), cap = M.joueur(etat, G0.capitaine) || l[0], eq = l.filter(j => j.id !== cap.id).slice(0, 10), europe = x.comp === 'ucl', bas = M.champ(x.comp.replace(Moteur.BARRAGE, '')), haut = bas?.monte && G.divisions.ouvert(etat) && nomComp(bas.monte), montee = x.genre === 'montee';
    d.classList.add('fete'); d.style.cssText = couleursDe(x.club); titre(`Saison ${saisonTexte(x.s)}`); scene.className = 'sacre';
    scene.innerHTML = `${imageTrophee(montee ? 'montee' : x.genre === 'championnat' ? 'championnat' : NOMS_COUPES[x.comp] ? x.comp : 'coupe', 'leve')}<div class="texte"><p class="sur">${h(montee && x.comp === bas.id ? `Deuxième de ${bas.nom}` : nomComp(x.comp))}</p><h1>${montee ? `Montée en ${h(haut)} !` : europe ? 'Champions d’Europe !' : x.genre === 'championnat' ? 'Champions !' : 'Vainqueurs !'}</h1><p class="club">${maillot(c, 26)}${h(c.nom)}</p><p>${montee ? `${h(cap.nom)}, le capitaine, fête la montée avec toute l’équipe.` : `${h(cap.nom)}, le capitaine, soulève le trophée.${haut ? ` <b>Le club monte en ${h(haut)} !</b>` : ''}`}</p><div class="equipe-g">${[cap, ...eq].map((j, i) => `<span class="${i ? '' : 'cap'}" style="--i:${i}" title="${h(j.nom)}">${image(j)}</span>`).join('')}</div>${creditsPhotos([cap, ...eq])}</div>`;
    pied.innerHTML = bouton('Continuer'); or = 20; if (!immobile()) { plusTard(() => g.conf.lancer([...c.couleurs, '#ffd60a', '#ffffff'], 170), 750); plusTard(() => g.conf.lancer([...c.couleurs, '#ffd60a'], 110), 2300); }
  } else if (x.type === 'recap') {
    titre(`Saison ${saisonTexte(x.p.saison)}`); scene.className = 'recap-g'; scene.innerHTML = `<h1>Tous les vainqueurs</h1><div class="gagnants">${ORDRE_GALA.slice().reverse().filter(k => x.T.includes(k)).map(k => { const y = x.p.trophees[k][0]; return `<div class="${mienne(y.club) ? 'mien' : ''}" style="${couleursDe(y.club)}"><img src="trophees/${IMAGE_TROPHEE[k]}.webp" alt=""><span class="tete">${teteDe({ ...y, chef: k === 'entraineur' })}</span><span><small>${K.TROPHEES[k]}</small><b>${h(y.nom)}</b><small>${k === 'club' ? h(y.info) : nomClub(y.club)}</small></span></div>`; }).join('')}</div>${creditsPhotos(x.T.map(k => joueurDe(x.p.trophees[k][0])))}`; pied.innerHTML = bouton('Fermer');
  } else {
    const k = x.k, img = IMAGE_TROPHEE[k], nom = K.TROPHEES[k], v = x.l[0]; titre(nom, `<span class="etapes-g">${Array.from({ length: x.sur }, (_, i) => `<i class="${i < x.n ? 'fait' : i === x.n ? 'ici' : ''}"></i>`).join('')}</span>`);
    // Moments : 0, les nommés ; 1, le suspense ; 2, le vainqueur. Pour le plus beau but, x.b compte les buts déjà montrés.
    if (g.s === 0 && k === 'but' && (x.b ??= 0) < x.l.length) {
      const l = x.ordre ??= x.l.map((_, i) => i).sort((a, b) => Ceremonie.hachage(x.l[a].nom + x.p.saison) - Ceremonie.hachage(x.l[b].nom + x.p.saison)), b = x.l[l[x.b]], der = x.b === l.length - 1; scene.className = 'film-s'; scene.innerHTML = legendeBut(b, x.b, l.length); or = 0;
      pied.innerHTML = `<button data-galarevoir>Revoir</button>${bouton(der ? 'Voir les nommés' : 'But suivant')}`; g.finFilm = () => plusTard(() => $('#gala [data-galasuite]')?.click(), 900); filmer(b);
    } else if (g.s < 2) {
      const l = x.ordre ??= x.l.map((_, i) => i).sort((a, b) => Ceremonie.hachage(x.l[a].nom + k + x.p.saison) - Ceremonie.hachage(x.l[b].nom + k + x.p.saison));
      if (g.s === 0) { scene.className = 'nommes'; scene.innerHTML = `<div class="prix">${imageTrophee(img)}<h1>${nom}</h1></div><div class="trois n${l.length}">${l.map((i, n) => carteNomme(x.l[i], k, n)).join('')}</div>`; pied.innerHTML = bouton(suspense(k)); }
      else {
        d.classList.add('noir'); pied.innerHTML = `<p class="roulement">${suspense(k)}</p>`; const c = [...scene.querySelectorAll('.nomme')], but = l.indexOf(0), tours = c.length * 3 + but; let t = 0;
        if (immobile() || c.length < 2) plusTard(() => { g.s = 2; dessinerGala(); }, 700);
        else { for (let n = 0; n <= tours; n++) { plusTard(() => c.forEach((y, i) => y.classList.toggle('vise', i === n % c.length)), t); t += 85 + 330 * (n / tours) ** 3; } plusTard(() => { g.s = 2; dessinerGala(); }, t + 380); } or = 14;
      }
    } else {
      const j = joueurDe(v), mien = mienne(v.club), saison = x.p.saison === etat.saison, un = (n, a, b = a + 's') => n === undefined ? '' : `<span><b>${n}</b>${n > 1 ? b : a}</span>`, faits = k === 'gardien' ? un(v.zero, 'match sans encaisser', 'matchs sans encaisser') + un(v.bc, 'but encaissé', 'buts encaissés') : ['joueur', 'jeune', 'buteur'].includes(k) ? un(v.buts, 'but') + un(v.passes, 'passe décisive', 'passes décisives') : '', niveau = saison && j?.note && k !== 'but' ? `<span><b>${j.note}</b>niveau</span>` : '';
      scene.className = 'gagnant'; scene.innerHTML = `<article class="nomme grand" style="${couleursDe(v.club)}"><div class="tete">${teteDe({ ...v, chef: k === 'entraineur' })}</div>${creditDe(v)}</article><div class="texte"><p class="sur">${nom} ${saisonTexte(x.p.saison)}</p><h1>${h(v.nom)}</h1>${k === 'club' ? '' : `<p class="club">${maillot(M.club(v.club), 26)}${nomClub(v.club)}</p>`}${faits ? `<div class="faits-g">${faits}${niveau}</div>` : `<p>${h(v.info)}</p>`}${mien ? `<p class="fier">${k === 'club' ? 'C’est ton club ! Bravo.' : k === 'entraineur' ? 'C’est toi ! Bravo, coach.' : x.p.essai ? 'C’est ton joueur ! Il est favori pour l’instant.' : 'C’est ton joueur ! Son moral monte.'}</p>` : ''}${x.l.length > 1 ? `<p class="devant">Devant ${x.l.slice(1).map(y => h(y.nom)).join(' et ')}</p>` : ''}</div>${imageTrophee(img, 'leve')}`;
      pied.innerHTML = `${k === 'but' ? '<button data-galarevoir>Revoir le but</button>' : ''}${bouton(g.l[g.i + 1]?.type === 'trophee' ? 'Trophée suivant' : 'Voir tous les vainqueurs')}`; const c = M.club(v.club).couleurs; if (!immobile()) { g.conf.lancer(['#ffd60a', '#ffefb0', ...c, '#ffffff'], mien ? 190 : 120); if (mien || k === 'joueur') plusTard(() => g.conf.lancer(['#ffd60a', ...c], 100), 1500); }
    }
  }
  if (immobile() || !or) g.conf.or = []; else if (g.conf.or.length !== or) g.conf.scintiller(or); scene.scrollTop = 0; if (!d.classList.contains('noir')) plusTard(caler, 1300); $('footer .fort', d)?.focus({ preventScroll: true });
}
// Sur un très petit écran, la scène défile. Les rayons du trophée, eux, dépassent sans compter.
function caler() { const m = $('#gala main'); m.classList.toggle('defile', [...m.querySelectorAll('.texte,.trois,.nomme,.gagnants,.vitrine,.legende-b')].some(x => x.getBoundingClientRect().height > m.clientHeight + 2 || !x.matches('.vitrine') && x.scrollHeight > x.clientHeight + (x.matches('.nomme') ? 2 : 26))); }
function avancerGala() {
  const g = gala, x = g.l[g.i]; if (x.type === 'trophee') { if (g.s === 1) return; if (g.s === 0) { if (x.k === 'but' && x.b < x.l.length) { x.b++; return dessinerGala(); } g.s = 1; return dessinerGala(); } }
  if (g.i >= g.l.length - 1) return fermerGala(); g.i++; g.s = 0; dessinerGala();
}
function passerGala() { const g = gala, i = g.l.findIndex((x, i) => i > g.i && x.type !== 'trophee'); if (i < 0) return fermerGala(); g.i = i; g.s = 0; dessinerGala(); }
function revoirBut() { const g = gala, x = g.l[g.i], b = x.but || (g.s === 2 ? x.l[0] : x.l[x.ordre[x.b]]); if (g.s === 2) { $('main', g.d).className = 'film-s'; $('main', g.d).innerHTML = legendeBut(b); g.conf.l = []; } filmer(b, true); }
// Ouvre ce qui n'a pas encore été fêté : titres du club, puis trophées de fin de saison.
function feter() {
  if (!etat || gala || direct) return; const L = EL?.actif() ? EL.vus() : null, f = L ? K.titres(etat, monClub()).filter(t => etat.fetes?.[t.cle] === 2 && !L[t.cle]) : K.aFeter(etat), p = etat.termine && etat.palmares[etat.palmares.length - 1], soir = p?.trophees && p.saison === etat.saison && (L ? !L['gala' + etat.saison] : etat.gala !== etat.saison); if (!f.length && !soir) return;
  if (L) EL.voir([...f.map(x => x.cle), ...(soir ? ['gala' + etat.saison] : [])]); else { for (const x of f) etat.fetes[x.cle] = 1; if (soir) etat.gala = etat.saison; sauver(); } ouvrirGala([...f.map(x => ({ ...x, type: 'fete', genre: x.type })), ...(soir ? etapesGala(p) : [])]);
}
function montrerTirage(id, tour) {
  if (!etat.coupes?.[id]) return; const cid = monClub(), l = K.affiches(etat, id, tour).filter(d => tour || d[0] === cid || d[1] === cid), miens = l.filter(d => d[0] === cid || d[1] === cid), f = k => Math.round(M.force(etat, k));
  montrer(`<h2>${h(NOMS_COUPES[id])}</h2><p class="gros">${tour ? TOURS[tour] : 'Phase de ligue'}</p><div class="tirage">${l.map(([a, b, n], i) => `<div class="${a === cid || b === cid ? 'moi' : ''}" style="animation-delay:${(tour ? .35 : .45) * i + .2}s"><span>${nomClub(a)}${maillot(M.club(a), 26)}</span><b>${f(a)} - ${f(b)}</b><span>${maillot(M.club(b), 26)}${nomClub(b)}</span>${n ? `<small>Journée ${n}, ${a === cid ? 'à domicile' : 'à l’extérieur'}</small>` : ''}</div>`).join('')}</div>${miens.length ? `<p style="animation-delay:${.45 * l.length + .3}s" class="apres">${K.reaction(etat, cid, miens)}</p>` : ''}<p class="petit doux">Les nombres indiquent le niveau de chaque équipe.</p>`);
}
function pagePlan() {
  const cid = monClub(), g = monG(), pl = K.plan(etat, cid), D = Moteur.DISPOSITIONS[pl.f], ps = Moteur.postes(pl.f), i = Math.min(vue.place ?? 0, 10), par = new Map(monEffectif().map(j => [j.id, j])), J = id => par.get(id), utilises = new Set(pl.p.flat().filter(Boolean)), NIV = ['Titulaire', 'Doublure', 'Relève'], tri = vue.triPlan || 'note';
  const alerte = c => { const a = J(c[0]), b = J(c[1]); return !a ? 'Poste vide' : !b ? 'Sans doublure' : a.age >= 31 && !(J(c[2]) || b.age < 27) ? 'À rajeunir' : G.contrat(etat, a).fin <= etat.saison ? 'Contrat bientôt fini' : a.note - b.note > 9 ? 'Doublure trop juste' : ''; };
  const ordre = { note: (a, b) => b.note - a.note, age: (a, b) => a.age - b.age, pot: (a, b) => G.fourchette(etat, cid, b)[1] - G.fourchette(etat, cid, a)[1], valeur: (a, b) => G.valeur(b) - G.valeur(a) }[tri], choix = monEffectif().filter(j => j.poste === ps[i]).sort(ordre), t = J(pl.p[i][0]), pistes = K.pistes(etat, cid, ps[i], t ? t.note - 3 : Math.round(M.force(etat, cid)) - 6), trous = pl.p.map(alerte).filter(Boolean).length;
  return `<div class="tactique"><div class="pile"><div class="rang entre"><label class="cote">Formation<select id="fplan">${options(Object.keys(FORMATIONS).map(f => [f, f]), pl.f)}</select></label><button data-remplirplan>Remplir tout seul</button></div>
  <div class="terrain plan"><svg viewBox="0 0 100 125" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#ffffff70" stroke-width=".6"><rect x="3" y="3" width="94" height="119"/><path d="M3 62.500h94M25 3v18h50V3M25 122v-18h50v18"/></g></svg>${D.map(([x, y, n], k) => `<button class="case-plan ${k === i ? 'ici' : ''} ${alerte(pl.p[k]) ? 'trou' : ''}" style="left:${x}%;top:${94 - y}%" data-place-plan="${k}"><i>${n}</i>${pl.p[k].map((id, q) => `<span class="q${q}">${J(id) ? h(J(id).nom.split(' ').slice(-1)[0]) + ' ' + J(id).note : q === 2 ? '' : '–'}</span>`).join('')}</button>`).join('')}</div>
  <p class="petit doux">${trous ? `${trous} poste${trous > 1 ? 's' : ''} à surveiller, en orange.` : 'Tous les postes sont couverts.'} Ce plan ne change pas ta tactique.</p></div>
  <div class="pile">${panneau(`${D[i][2]}, ${POSTES[ps[i]].toLowerCase()}`, `${alerte(pl.p[i]) ? `<p class="moy"><b>${alerte(pl.p[i])}</b></p>` : ''}${NIV.map((n, q) => `<label>${n}<select data-plan="${q}">${options([['', 'Personne'], ...choix.map(j => [j.id, `${j.nom}, ${j.note}, ${j.age} ans${utilises.has(j.id) && pl.p[i][q] !== j.id ? ' (déjà placé)' : ''}`])], pl.p[i][q] || '')}</select></label>`).join('')}`)}
  ${panneau('Mes joueurs à ce poste', `<div class="defile"><table class="dense"><thead><tr><th class="nom">Joueur</th>${[['age', 'Âge'], ['note', 'Niveau'], ['pot', 'Potentiel'], ['valeur', 'Valeur']].map(([k, n]) => `<th><button data-triplan="${k}" ${tri === k ? 'aria-current="true"' : ''}>${n}</button></th>`).join('')}<th>Contrat</th></tr></thead><tbody>${choix.map(j => `<tr><td class="nom"><button class="joueur" data-fiche="${h(j.id)}">${h(j.nom)}</button></td><td>${j.age}</td><td><b class="niv">${j.note}</b></td><td>${potTexte(j)}</td><td>${eur(G.valeur(j))}</td><td class="${G.contrat(etat, j).fin <= etat.saison ? 'mal' : ''}">${finContrat(G.contrat(etat, j).fin)}</td></tr>`).join('')}</tbody></table></div>`)}
  ${panneau('Pistes de recrutement', pistes.length ? `<div class="liste">${pistes.map(x => `<button data-fiche="${h(x.j.id)}"><span class="mini">${image(x.j)}</span><span class="corps"><b>${h(x.j.nom)}</b><br><span class="petit doux">${nomClub(x.j.club)}, ${x.j.age} ans, autour de ${eur(x.prix)}</span></span><b class="note">${x.j.note}</b></button>`).join('')}</div>` : '<p class="doux">Aucun joueur abordable ne ferait mieux à ce poste.</p>')}</div></div>`;
}
// Les rivaux du club, le bilan de l'entraîneur contre chacun et le prochain rendez-vous.
function panneauRivaux() {
  const cid = monClub(), l = Der.rivaux(cid), A = [...agendaMoi(cid).values()].filter(x => x.ligne[2] === null).sort((a, b) => a.jour - b.jour), suite = k => A.find(x => x.ligne.includes(k)), gros = l.filter(D => !D.adv.startsWith('n-') || suite(D.adv)), petits = l.filter(D => !gros.includes(D));
  return panneau('Tes rivaux', gros.length ? `<div class="rivaux">${gros.map(D => { const x = suite(D.adv), b = Der.bilan(etat, cid, D.adv); return `<div>${maillot(M.club(D.adv), 30)}<span class="corps"><b>${nomClub(D.adv)}</b> ${flammes(D.f)}<br><span class="petit doux">${D.nom ? h(D.nom) + (x ? ', ' : '') : ''}${x ? `${dateLe(x.jour, { day: 'numeric', month: 'long' })}, ${x.ligne[0] === cid ? 'domicile' : 'extérieur'}` : D.nom ? '' : Der.FORCES[D.f]}</span></span>${bilanRival(b)}</div>`; }).join('')}</div>${petits.length ? `<p class="petit doux">En coupe aussi : ${petits.map(D => nomClub(D.adv)).join(', ')}.</p>` : ''}<p class="petit doux">Ces matchs comptent plus pour les supporters et la direction.</p>` : `<p class="doux">Aucun rival connu.${petits.length ? ` En coupe : ${petits.map(D => nomClub(D.adv)).join(', ')}.` : ''}</p>`);
}
function pageDirection() {
  const g = monG();
  return `<div class="grille">${panneauPoste()}
  ${panneauObjectifs()}
  ${panneauRivaux()}
  ${panneau('Budgets', `<div class="chiffres">${chiffre('Transferts', eur(g.transferts))}${chiffre('Salaires par an', eur(G.masse(etat, monClub())))}</div><button data-budgets>Demander plus de budget</button>`)}
  ${panneauPrimes()}
  ${panneau('Délégation', `<label class="case"><input type="checkbox" id="delegue" ${g.delegue?.contrats ? 'checked' : ''}> Mon adjoint prolonge les contrats importants en fin de saison</label>${quiParle('Qui parle au vestiaire ?', 'causeries', Ves.mode(etat, monClub()))}${quiParle('Qui répond aux journalistes ?', 'conferences', Pr.mode(etat, monClub()))}${quiParle('Qui répond aux messages des Médias ?', 'repmedias', Med.mode(etat, monClub()), DEUX)}${quiParle('Qui promet une prime avant un grand match ?', 'modeprimes', Prm.mode(etat, monClub()))}<label class="case"><input type="checkbox" id="stageadj" ${G.stages.adjoint(etat, monClub()) ? 'checked' : ''}> Mon adjoint prépare les stages et dirige les matchs amicaux</label>`)}
  ${panneau('Mon parcours', parcours(coach()))}</div>`;
}
function pageFinances() {
  const g = monG(), cid = monClub(), rec = G.recettes(etat, cid), dep = G.charges(etat, cid), S = Gestion.FORMULES_SPONSOR, ligne = ([k, v]) => `<tr><td class="nom">${h(k)}</td><td class="${v < 0 ? 'mal' : 'bien'}">${v > 0 ? '+' : '−'}${eur(Math.abs(v))}</td></tr>`, C = Object.entries(g.comptes).sort((a, b) => b[1] - a[1]), tot = C.reduce((t, x) => t + x[1], 0), H = g.histoSolde;
  let courbe = '<p class="doux">La courbe apparaîtra après quelques matchs.</p>';
  if (H.length > 3) { const a = Math.min(0, ...H), b = Math.max(...H, 1), X = i => i / (H.length - 1) * 300, Y = v => 90 - (v - a) / (b - a) * 80; courbe = `<svg class="courbe" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="Caisse du club, de ${H[0]} à ${H[H.length - 1]} millions d’euros"><path d="M0 ${Y(0)}H300" class="axe"/><path d="${H.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('')}" class="trait"/></svg><div class="rang entre petit doux"><span>${eur(H[0] * 1000)}</span><span>Aujourd’hui : ${eur(g.solde)}</span></div>`; }
  const v = vue.fin || (g.offresSponsor.length ? 'revenus' : 'ensemble'), masse = G.masse(etat, cid), l = monEffectif(), haut = l.slice().sort((x, y) => G.contrat(etat, y).salaire - G.contrat(etat, x).salaire)[0], achats = Math.max(0, -(C.filter(x => x[1] < 0 && /^(Achats|Ventes|Prêts)/.test(x[0])).reduce((t, x) => t + x[1], 0))), ventes = C.filter(x => x[1] > 0 && /^(Achats|Ventes|Prêts)/.test(x[0])).reduce((t, x) => t + x[1], 0), annee = [...Object.values(rec), ...Object.values(dep)].reduce((x, y) => x + y, 0), part = masse / Object.values(rec).reduce((x, y) => x + y, 0) * 100;
  const etatF = g.solde < 0 ? ['mal', 'Nos finances sont dans le rouge', 'Le club dépense plus qu’il ne gagne. Vends un joueur ou réduis les salaires.'] : part > 90 || annee < -g.solde ? ['moy', 'Nos finances sont fragiles', 'Les salaires pèsent lourd. Reste prudent sur les prochains contrats.'] : g.solde > G.budgetType(etat, cid) * .35 && tot >= 0 ? ['bien', 'Nos finances se portent bien', 'La caisse grandit. Tu peux investir dans l’équipe ou les installations.'] : ['moy', 'Nos finances sont à l’équilibre', 'Les recettes couvrent les dépenses, sans grande marge.'];
  const T = (x, y, c = '') => `<div><span>${x}</span><b class="${c}">${y}</b></div>`;
  const V = {
    ensemble: () => `<section class="panneau"><p class="bandeau-f ${etatF[0]}">${etatF[1]}</p><p>${etatF[2]}</p><div class="deuxcol"><div class="lignes">${T('Salaires des joueurs', eur(masse) + ' par an')}${T('Plus haut salaire', `${eur(G.contrat(etat, haut).salaire)}, ${court(haut)}`)}${T('Salaires dans les recettes', Math.round(part) + ' %', part > 90 ? 'mal' : part > 70 ? 'moy' : 'bien')}${T('Caisse du club', eur(g.solde), g.solde < 0 ? 'mal' : '')}</div><div class="lignes">${T('Budget des transferts', eur(g.transferts))}${T('Dépensé en transferts', eur(achats))}${T('Reçu des transferts', eur(ventes))}${T('Bilan des transferts', (ventes < achats ? '−' : '') + eur(Math.abs(ventes - achats)), ventes < achats ? 'mal' : '')}${T('Résultat de la saison', (tot < 0 ? '−' : '+') + eur(Math.abs(tot)), tot < 0 ? 'mal' : 'bien')}${T('Confiance de la direction', Math.round(g.confiance) + ' %')}</div></div><div class="rang serre droite"><button class="fort" data-budgets>Demander plus de budget</button></div></section>`,
    comptes: () => `<div class="grille">${panneau('Caisse du club', `<div class="chiffres">${chiffre('Aujourd’hui', `<span class="${g.solde < 0 ? 'mal' : ''}">${eur(g.solde)}</span>`)}${chiffre('Cette saison', `<span class="${tot < 0 ? 'mal' : 'bien'}">${tot < 0 ? '−' : '+'}${eur(Math.abs(tot))}</span>`)}</div>${courbe}`, '', 'large2')}
  ${panneau('Paie du mois', `<div class="chiffres">${chiffre('Joueurs', eur(masse / 12))}${chiffre('Staff', eur(G.coutStaff(g) / 12))}</div><p class="petit doux">Les salaires sont payés au fil de la saison. Le détail de chaque joueur est dans Effectif.</p>`, lien('effectif', 'Effectif'))}
  ${panneau('Prévision sur une saison', `<table><tbody>${[...Object.entries(rec), ...Object.entries(dep)].map(ligne).join('')}</tbody></table><p class="petit doux">Billetterie, primes, coupes d’Europe et transferts en plus.</p>`)}
  ${panneau('Comptes de la saison', C.length ? `<table><tbody>${C.map(ligne).join('')}</tbody></table>` : '<p class="doux">Rien pour le moment.</p>')}
  ${panneau('Dernières opérations', g.journal?.length ? `<table><tbody>${g.journal.slice(0, 12).map(o => `<tr><td class="nom">${h(o.texte)}<br><span class="petit doux">saison ${saisonTexte(o.s)}</span></td><td class="${o.m < 0 ? 'mal' : 'bien'}">${o.m < 0 ? '−' : '+'}${eur(Math.abs(o.m))}</td></tr>`).join('')}</tbody></table>` : '<p class="doux">Rien pour le moment.</p>')}</div>`,
    revenus: () => `<div class="grille">${g.offresSponsor.length ? panneau('Choisis ton partenaire principal', `<div class="pile serre">${g.offresSponsor.map(o => `<div class="offre"><div><b>${G.maillots.marque(etat, cid, o.k).nom}, ${S[o.k][0].toLowerCase()}</b><br><span class="doux">${eur(o.montant * S[o.k][1])} garantis par saison${S[o.k][2] ? `, plus ${eur(o.montant * S[o.k][2] / 32)} par victoire` : ''}</span></div><button class="fort" data-sponsor="${o.k}">Signer</button></div>`).join('')}</div>`, '', 'large2') : panneau('Partenaire principal', g.sponsor ? `<div class="lignes">${T('Marque', G.maillots.marque(etat, cid, g.sponsor.k).nom)}${T('Formule', S[g.sponsor.k][0])}${T('Garanti par saison', eur(g.sponsor.montant * S[g.sponsor.k][1]))}${S[g.sponsor.k][2] ? T('Par victoire', eur(g.sponsor.montant * S[g.sponsor.k][2] / 32)) : ''}</div><p class="petit doux">Tu choisis un nouveau partenaire à chaque début de saison.</p>` : '<p class="doux">Aucun partenaire cette saison.</p>')}
  ${panneau('Billetterie', `<label>Prix moyen du billet : <b id="prixbillet">${g.billet} €</b><input type="range" id="billet" min="5" max="120" value="${g.billet}"></label><p id="rempli">Stade rempli à ${Math.round(G.remplissage(etat, cid) * 100)} %, environ ${eur(g.capacite * G.remplissage(etat, cid) * g.billet / 1000 * 1.15)} par match.</p>${g.affluence ? `<p class="petit doux">Dernière affluence : ${g.affluence.toLocaleString('fr-FR')} spectateurs.</p>` : ''}`)}</div>`,
  };
  return `${onglets('fin', [['ensemble', 'Vue d’ensemble'], ['comptes', 'Comptes'], ['revenus', 'Billets et partenaire']], v)}<div class="volet">${V[v]()}</div>`;
}
// Fenêtre « Budget des transferts » : les salaires n'ont pas de limite, ils sortent de la caisse du club.
function budgets() {
  const g = monG(), cid = monClub(), dit = g.budgetDemande === etat.saison;
  montrer(`<h2>Budget des transferts</h2><div class="chiffres">${chiffre('Transferts', eur(g.transferts))}${chiffre('Caisse du club', eur(g.solde))}${chiffre('Salaires par an', eur(G.masse(etat, cid)))}</div><p>Les salaires n’ont pas de limite : ils sont payés par la caisse du club. Tu peux demander plus d’argent pour les transferts une fois par saison.</p><button class="fort" data-budget ${dit ? 'disabled' : ''}>${dit ? 'La direction a déjà répondu' : 'Demander plus'}</button>`);
}
function pageStaff() {
  const g = monG();
  return `<div class="pile"><p class="doux">Coût du staff : <b>${eur(G.coutStaff(g))}</b> par an. Remplacer quelqu’un coûte la moitié de son salaire annuel. Ces personnes sont inventées par le jeu.</p><div class="grille">${Object.entries(Gestion.POSTES_STAFF).map(([k, [n, aide]]) => { const s = g.staff[k]; return panneau(n, `<p class="petit doux">${aide}</p><div class="offre"><div><b>${h(s.nom)}</b> ${etoiles(s.niv)}<br><span class="doux">${eur(s.sal)} par an</span></div></div><details><summary>Candidats (${g.candidats[k].length})</summary><div class="pile serre">${g.candidats[k].map((x, i) => `<div class="offre"><div><b>${h(x.nom)}</b> ${etoiles(x.niv)}<br><span class="doux">${eur(x.sal)} par an</span></div><button data-engager="${k}" data-i="${i}">Engager</button></div>`).join('') || '<p class="doux">De nouveaux candidats arrivent chaque été.</p>'}</div></details>`); }).join('')}</div></div>`;
}
/* Plan des installations, dessiné pour ce jeu : chaque bâtiment grandit avec son niveau. */
const PLAN = { entrainement: [2.200, 7.600], medical: [8.700, 8.200], jeunes: [1, 2.200], recrutement: [5.200, .6], boutique: [9.300, 3.700] };
function vueIso(g, coul) {
  const P = (x, y, z = 0) => [(300 + (x - y) * 25).toFixed(1), (36 + (x + y) * 13 - z * 16).toFixed(1)].join(' '), poly = (l, f, plus = '') => `<path d="M${l.join('L')}Z" fill="${f}" ${plus}/>`;
  const bloc = (x, y, w, d, z, c, z0 = 0) => poly([P(x, y + d, z0), P(x + w, y + d, z0), P(x + w, y + d, z0 + z), P(x, y + d, z0 + z)], c[1]) + poly([P(x + w, y, z0), P(x + w, y + d, z0), P(x + w, y + d, z0 + z), P(x + w, y, z0 + z)], c[2]) + poly([P(x, y, z0 + z), P(x + w, y, z0 + z), P(x + w, y + d, z0 + z), P(x, y + d, z0 + z)], c[0]);
  const vitres = (x, y, w, z, n) => Array.from({ length: n }, (_, i) => { const a = x + w * (i + .2) / n, b = x + w * (i + .8) / n; return poly([P(a, y, z * .35), P(b, y, z * .35), P(b, y, z * .72), P(a, y, z * .72)], '#8fe9ff', 'opacity=".75"'); }).join('');
  const terrain = (x, y, w, d) => poly([P(x, y), P(x + w, y), P(x + w, y + d), P(x, y + d)], '#2f8a45', 'stroke="#d8f5dc" stroke-width="1"') + `<path d="M${P(x + w / 2, y)}L${P(x + w / 2, y + d)}" stroke="#d8f5dc"/>`, arbre = (x, y) => { const [a, b] = P(x, y).split(' ').map(Number); return `<ellipse cx="${a}" cy="${b}" rx="7" ry="3" fill="#0004"/><path d="M${a - 6} ${b - 3}L${a} ${b - 21}L${a + 6} ${b - 3}Z" fill="#1d6b45"/>`; };
  const G1 = ['#e6edf6', '#9fb1c7', '#7187a3'], B = ['#3f6fb5', '#23457c', '#19335f'], V = ['#1ed6a1', '#0f8f6c', '#0a6b50'], h1 = n => .55 + n * .32, s = Math.min(1, g.capacite / 85000), zs = 1.1 + 1.6 * s;
  // Stade : tribunes autour de la pelouse, de l'arrière vers l'avant.
  const X = 4, Y = 3.400, W = 4.200, H = 3.600, t = .75, stade = bloc(X, Y, W, t, zs, [coul, '#8294ab', '#66788f']) + bloc(X, Y + t, t, H - 2 * t, zs, [coul, '#8294ab', '#66788f']) + terrain(X + t, Y + t, W - 2 * t, H - 2 * t) + bloc(X + W - t, Y + t, t, H - 2 * t, zs, [coul, '#8294ab', '#66788f']) + bloc(X, Y + H - t, W, t, zs, [coul, '#93a5bb', '#66788f']) + vitres(X, Y + H, W, zs, 9);
  const i = g.infra, L = [];
  L.push(poly([P(-.6, -.6), P(12, -.6), P(12, 11.400), P(-.6, 11.400)], '#1d5a3a'), poly([P(-.6, 11.400), P(12, 11.400), P(12, 11.400, -.8), P(-.6, 11.400, -.8)], '#123a27'), poly([P(12, -.6), P(12, 11.400), P(12, 11.400, -.8), P(12, -.6, -.8)], '#0e2e1f'));
  for (const [x, y, w, d] of [[-.6, 7.200, 12.600, .5], [8.450, -.6, .5, 12], [3.300, -.6, .4, 7.800]]) L.push(poly([P(x, y), P(x + w, y), P(x + w, y + d), P(x, y + d)], '#44546a'));
  L.push(bloc(5, .3, 1.900, 1.300, h1(i.recrutement), G1), vitres(5, 1.600, 1.900, h1(i.recrutement), 4), arbre(7.600, .6), arbre(7.700, 2.200), arbre(4.300, 1.500));
  L.push(terrain(.1, 3.700, 2.600, 1.700), bloc(.4, 1.300, 2.100, 1.400, h1(i.jeunes), V), vitres(.4, 2.700, 2.100, h1(i.jeunes), 4), arbre(.2, 6.300), arbre(2.500, 6.400), arbre(.4, .2));
  L.push(bloc(9.500, 3, 1.900, 1.700, h1(i.boutique), V), vitres(9.500, 4.700, 1.900, h1(i.boutique), 4), arbre(9.600, 1), arbre(11.200, 1.500), stade, arbre(9.500, 6.200), arbre(11.200, 6.100));
  L.push(bloc(9.300, 8.100, 2, 1.500, h1(i.medical), G1), poly([P(10, 8.500, h1(i.medical)), P(10.600, 8.500, h1(i.medical)), P(10.600, 9.200, h1(i.medical)), P(10, 9.200, h1(i.medical))], '#e2435a'), vitres(9.300, 9.600, 2, h1(i.medical), 4));
  L.push(bloc(.2, 8.100, 1.700, 1.900, h1(i.entrainement), B), vitres(.2, 10, 1.700, h1(i.entrainement), 3), terrain(2.500, 8.100, 2.500, 2), terrain(5.400, 8.100, 2.500, 2), arbre(8, 10.700), arbre(2.200, 11), arbre(5.200, 11));
  return `<svg viewBox="-30 0 660 385" role="img" aria-label="Plan des installations du club">${L.join('')}</svg>`;
}
const ETIQ = { stade: [47, 32], entrainement: [24, 66], jeunes: [36, 14], recrutement: [66, 9], boutique: [84, 47], medical: [54, 85] };
function pageInfra() {
  const g = monG(), t = G.maintenant(etat), k = vue.lieu, I = Gestion.INFRAS;
  const detail = k === 'stade' ? panneau(h(M.club(monClub()).stade), `<div class="chiffres">${chiffre('Capacité', g.capacite.toLocaleString('fr-FR'), 'valeur approximative')}${g.affluence ? chiffre('Dernière affluence', g.affluence.toLocaleString('fr-FR')) : ''}</div><div class="pile serre">${[2000, 5000, 10000].map(n => `<button data-construire="stade" data-n="${n}" ${g.travaux.some(x => x.k === 'stade') ? 'disabled' : ''}>${n.toLocaleString('fr-FR')} places de plus (${eur(G.coutTravaux(g, 'stade', n))})</button>`).join('')}</div>`)
    : I[k] ? panneau(I[k][0], `<p class="doux">${I[k][1]}</p><p>Niveau ${g.infra[k]} ${etoiles(g.infra[k])}</p>${g.travaux.some(x => x.k === k) ? '<p class="bien">Travaux en cours</p>' : g.infra[k] >= 5 ? '<p class="doux">Niveau maximal</p>' : `<button class="fort" data-construire="${k}">Améliorer pour ${eur(G.coutTravaux(g, k))}</button><p class="petit doux">Durée : ${Gestion.DUREES[g.infra[k]]} dates de match.</p>`}`) : panneau('Installations', '<p>Touche un bâtiment pour voir son rôle et l’améliorer. Il grandit avec son niveau.</p>');
  return `<div class="deuxtiers"><section class="panneau plansite"><div class="site">${vueIso(g, M.club(monClub()).couleurs[0])}${Object.entries(ETIQ).map(([q, [x, y]]) => `<button data-lieu="${q}" style="left:${x}%;top:${y}%" aria-pressed="${k === q}"><b>${q === 'stade' ? 'Stade' : I[q][0]}</b><span>${g.travaux.some(x => x.k === q) ? 'En travaux' : q === 'stade' ? g.capacite.toLocaleString('fr-FR') + ' places' : 'Niveau ' + g.infra[q]}</span></button>`).join('')}</div></section><div class="pile">${detail}${g.travaux.length ? panneau('Chantiers en cours', `<ul class="puces">${g.travaux.map(x => `<li>${x.k === 'stade' ? 'Stade, ' + x.n.toLocaleString('fr-FR') + ' places de plus' : I[x.k][0]} : encore ${x.t - t} date${x.t - t > 1 ? 's' : ''} de match</li>`).join('')}</ul>`) : ''}${panneau('Caisse', `<p class="gros2">${eur(g.solde)}</p>`, lien('finances', 'Finances'))}</div></div>`;
}

/* ----- Championnats ----- */
// Les places qui changent de division, ou la zone rouge d'un championnat sans deuxième division dans le jeu.
function zonesDe(id) { const c = M.champ(id), n = M.membres(etat, id).length, Z = G.divisions?.zones(etat, id) || []; return Z.length || c.monte ? Z : [{ de: n - c.relegables + 1, a: n, k: 'bas', nom: 'Zone rouge' }]; }
function clesDe(id) {
  const pl = globalThis.EUROPE?.places[id], d = G.divisions, t = d?.regle(etat, id) || (d ? 'Dans ce championnat, personne ne descend pour le moment : sa deuxième division n’est pas encore dans le jeu.' : '');
  return cles([...(pl ? [[LEG[0], 'Ligue des champions'], [LEG[1], 'Ligue Europa'], [LEG[2], 'Ligue Conférence']] : []), ...zonesDe(id).map(z => [{ monte: LEG[2], barrage: LEG[4], bas: LEG[3] }[z.k], z.nom])]) + (t ? `<p class="petit doux">${h(t)}</p>` : '');
}
function tableau(id, centre) {
  let l = M.classement(etat, id).map((x, i) => ({ ...x, r: i + 1 })); const c = M.champ(id), n = l.length, pl = globalThis.EUROPE?.places[id];
  if (centre) { const i = l.findIndex(x => x.club === centre), d = Math.max(0, Math.min(n - 5, i - 2)); l = l.slice(d, d + 5); }
  const Z = zonesDe(id), z = r => pl && r <= pl.ucl ? 'ucl' : pl && r <= pl.ucl + pl.uel ? 'uel' : pl && r <= pl.ucl + pl.uel + (pl.uecl || 0) ? 'uecl' : Z.find(x => r >= x.de && r <= x.a)?.k || '';
  return `<div><table><thead><tr><th><span class="petit">#</span></th><th class="nom">${centre ? h(c.nom) : 'Club'}</th><th>J</th><th class="cache">G</th><th class="cache">N</th><th class="cache">P</th><th>Diff</th><th>Pts</th></tr></thead><tbody>${l.map(x => `<tr class="${mienne(x.club) ? 'moi' : ''}"><td class="z ${z(x.r)}">${x.r}</td><td class="nom"><span>${maillot(M.club(x.club), 22)}${nomClub(x.club)}</span></td><td>${x.j}</td><td class="cache">${x.g}</td><td class="cache">${x.n}</td><td class="cache">${x.p}</td><td>${x.diff > 0 ? '+' : ''}${x.diff}</td><td><b>${x.pts}</b></td></tr>`).join('')}</tbody></table></div>`;
}
const listeButeurs = (f, comp) => {
  const B = etat.butsC?.[comp], l = etat.butsC ? Object.entries(B || {}).map(([id, n]) => ({ id, buts: n, j: M.joueur(etat, id) })).filter(b => b.j).sort((a, b) => b.buts - a.buts).slice(0, 15).map(b => ({ ...b, club: b.j.club })) : f ? M.buteurs(etat, f, 15) : [];
  return l.length ? `<table><thead><tr><th>#</th><th class="nom">Joueur</th><th>Buts</th></tr></thead><tbody>${l.map((b, i) => `<tr class="${mienne(b.club) ? 'moi' : ''}"><td>${i + 1}</td><td class="nom"><button class="lien" data-fiche="${h(b.id)}">${nomJoueur(b.id)}</button><br><span class="petit doux">${nomClub(b.club)}</span></td><td><b>${b.buts}</b></td></tr>`).join('')}</tbody></table>${etat.butsC ? '' : '<p class="petit doux">Toutes compétitions confondues pour cette saison.</p>'}` : '<p class="doux">Aucun but enregistré pour le moment.</p>'; };
/* ----- Compétitions : la liste, puis un écran par compétition ----- */
const toutesComps = () => [...LIGUES.flatMap(c => c.monte ? [c.id, Moteur.BARRAGE + c.id] : [c.id]), ...M.nationales.map(c => c.id), ...Object.keys(NOMS_COUPES)];
function pageComps() {
  const mes = mesComps(), carte = id => { const c = M.champ(id), l = c ? M.classement(etat, id)[0] : null; return `<button class="carteccomp" data-comp="${id}">${icone(c ? 'liste' : 'coupe')}<span><b>${h(nomComp(id))}</b><span class="petit doux">${c && !mes.includes(id) ? l.j ? 'En tête : ' + nomClub(l.club) : 'Pas encore commencé' : statutComp(id)}</span></span></button>`; };
  const autres = toutesComps().filter(id => !mes.includes(id)), bloc = (t, l) => l.length ? `<section class="pile serre"><h2>${t}</h2><div class="comptes">${l.map(carte).join('')}</div></section>` : '';
  return `<div class="pile">${bloc('Mes compétitions', mes)}${bloc('Autres championnats', autres.filter(id => M.champ(id) || estBarrage(id)))}${bloc('Coupes nationales', autres.filter(id => M.defCoupe(id)))}${bloc('Coupes d’Europe', autres.filter(id => NOMS_COUPES[id]))}</div>`;
}
// Un duel : les deux clubs, leur score match par match et les tirs au but. Un nom à la place d'un club tant qu'il n'est pas connu.
function duel(l, v, inconnu) {
  const [a, b] = l[0], fin = l[l.length - 1], q = fin[4], s = k => l.map(x => x[2] === null ? '–' : x[0] === k ? x[2] : x[3]).join(' / '), nom = k => M.club(k) ? nomClub(k) : `<em>${h(inconnu || k)}</em>`;
  return `<div class="duel ${mienne(a) || mienne(b) ? 'mien' : ''}">${[a, b].map(k => `<div class="${v === k ? 'ok' : ''}"><span>${nom(k)}</span><span>${s(k)}</span></div>`).join('')}${Array.isArray(q) ? `<span class="petit doux">Tirs au but : ${q[0]} - ${q[1]} (${nomClub(fin[0])} d’abord)</span>` : ''}</div>`;
}
// Les barrages, tour par tour. Avant la fin du championnat : ceux qui les joueraient aujourd'hui.
function tableauBarrages(id) {
  const D = G.divisions, bas = M.champ(id.slice(Moteur.BARRAGE.length)), haut = M.champ(bas.monte), b = etat.barrages?.[id], J = Moteur.JOURS_BARRAGES, B = M.classement(etat, bas.id), H = M.classement(etat, haut.id).map(x => x.club), n = H.length - 2, g1 = 'Vainqueur du premier tour', g2 = 'Vainqueur du deuxième tour', enHaut = `${n}e de ${haut.nom}`;
  const regle = `<p>Le 4e de ${bas.nom} reçoit le 5e. Le vainqueur va chez le 3e. Le dernier joue ensuite sa montée en deux matchs contre le ${n}e de ${haut.nom}.</p><p class="petit doux">Deux premiers tours : match unique, tirs au but en cas d’égalité. Finale : aller et retour, prolongation puis tirs au but.</p>`;
  if (!D.ouvert(etat)) return `<p>Les barrages commencent la saison prochaine.</p>${regle}`;
  if (!b && !B[0].j) return regle;
  const t = B.map(x => x.club), v = [null, null, null, null], l = b ? b.l : [[t[3], t[4], v[0], v[0]]], un = [l[0]], deux = [l[1] || [b ? b.trois : t[2], g1, null, null]], fin = l[2] ? l.slice(2) : [[b?.bas || g2, b?.haut || (b ? enHaut : H[n - 1]), null, null], [b?.haut || (b ? enHaut : H[n - 1]), b?.bas || g2, null, null]];
  const gagne = m => m[2] === null ? null : issue(m, m[0]) === 'g' ? m[0] : m[1], tour = (nom, quand, m, w) => `<section><h3>${nom}</h3><p class="petit doux">${quand}</p>${duel(m, w)}</section>`;
  return `${b ? b.gagnant ? `<p class="gros vainqueur">${maillot(M.club(b.gagnant), 40)}${nomClub(b.gagnant)} ${b.gagnant === b.haut ? 'reste' : 'monte'} en ${h(haut.nom)}</p>` : '' : '<p><b>Si le championnat s’arrêtait aujourd’hui :</b></p>'}<div class="tableau barrages">${tour('Premier tour', jourMois(J[0]), un, gagne(un[0]))}${tour('Deuxième tour', jourMois(J[1]), deux, gagne(deux[0]))}${tour('Finale', `Aller le ${jourMois(J[2])}, retour le ${jourMois(J[3])}`, fin, b?.gagnant)}</div>${regle}`;
}
const DIVISIONS = { 2: 'Ligue 2', 3: 'Ligue 3', 4: 'National 1', 5: 'National 2', 6: 'Régional 1', 7: 'Régional 2', 8: 'Régional 3' };
const cles = l => `<div class="legende">${l.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>`, LEG = ['#2f6fe4', '#e9762b', '#1fae7a', '#d23c4b', '#e8b923'];
const pasAPas = (attr, i, n, t) => `<div class="rang entre"><button data-${attr}="${i - 1}" ${i > 0 ? '' : 'disabled'}>Avant</button><h2>${t}</h2><button data-${attr}="${i + 1}" ${i < n - 1 ? '' : 'disabled'}>Après</button></div>`;
function pageComp() {
  let id = page === 'europe' ? NOMS_COUPES[vue.comp] ? vue.comp : mesComps().find(k => NOMS_COUPES[k]) || 'ucl' : vue.comp || M.ligueDe(etat, monClub()); vue.comp = id;
  const c = M.champ(id), nat = M.defCoupe(id), n = etat.nationales?.[id], e = etat.coupes?.[id], cid = monClub(), bar = estBarrage(id), O = c ? [['classement', 'Classement'], ['calendrier', 'Résultats'], ['buteurs', 'Buteurs'], ['palmares', 'Palmarès']] : bar ? [['tableau', 'Matchs']] : nat ? [['tableau', 'Tableau'], ['buteurs', 'Buteurs'], ['palmares', 'Palmarès']] : [['classement', 'Classement'], ['tableau', 'Tableau final'], ['calendrier', 'Résultats'], ['buteurs', 'Buteurs'], ['palmares', 'Palmarès']], o = O.some(x => x[0] === vue.ctab) ? vue.ctab : O[0][0];
  const absente = !c && !n && !e && !bar ? `<p>Cette compétition n’est pas dans la saison en cours : la partie a commencé avant son arrivée dans le jeu, ou son premier tour est déjà passé. Elle commencera la saison prochaine.</p>` : '';
  const T = {
    classement: () => c ? `${tableau(id)}${clesDe(id)}` : `<table><thead><tr><th>#</th><th class="nom">Club</th><th>J</th><th>Diff</th><th>Pts</th></tr></thead><tbody>${M.classementCoupe(e).map((x, i) => `<tr class="${mienne(x.club) ? 'moi' : ''}"><td class="z ${i < 8 ? 'ucl' : i < 24 ? 'uel' : 'bas'}">${i + 1}</td><td class="nom"><span>${maillot(M.club(x.club), 22)}${nomClub(x.club)} <span class="doux petit">${h(M.club(x.club).pays)}</span></span></td><td>${x.j}</td><td>${x.diff > 0 ? '+' : ''}${x.diff}</td><td><b>${x.pts}</b></td></tr>`).join('')}</tbody></table>${cles([[LEG[0], 'Huitièmes'], [LEG[1], 'Barrages'], [LEG[3], 'Éliminé']])}`,
    calendrier: () => { const js = c ? etat.champs[id].journees : e.ligue, f = js.filter(j => j[0][2] !== null).length, j = Math.min(js.length - 1, vue.journee ?? Math.max(0, f - 1)); return `${pasAPas('j', j, js.length, 'Journée ' + (j + 1))}<div class="matchs">${js[j].map(m => resultat(m)).join('')}</div>`; },
    tableau: () => {
      if (bar) return tableauBarrages(id);
      if (nat) { const k = n.tours.length - 1, i = Math.max(0, Math.min(k, vue.tour ?? k)), t = n.tours[i], r = nat.debut + i, div = x => { const v = M.division(etat, x); return v > 1 ? nat.id === 'cdf' ? DIVISIONS[v] : 'Division ' + v : ''; };
        return `${n.vainqueur ? `<p class="gros vainqueur">${maillot(M.club(n.vainqueur), 40)}${nomClub(n.vainqueur)} remporte la compétition</p>` : ''}<div class="etapes2">${Moteur.TOURS_COUPE.slice(nat.debut).map((x, q) => `<button data-tour="${q}" ${q > k ? 'disabled' : ''} ${q === i ? 'aria-current="true"' : ''}>${x}</button>`).join('')}</div><p class="doux">${dateLe(Moteur.JOURS_COUPE[r])}. ${id === 'cdf' && r < 5 ? 'Match unique, tirs au but en cas d’égalité. Le petit club reçoit s’il joue au moins deux divisions plus bas.' : r === 5 ? 'Finale sur terrain neutre.' : 'Match unique, avec prolongation si nécessaire.'}</p><div class="matchs">${t.map(m => resultat(m, [0, 1].map(q => div(m[q]) ? `${nomClub(m[q])} : ${div(m[q])}` : '').filter(Boolean).join(', '))).join('')}</div>`; }
      if (!e.tours.length) return '<p class="doux">Le tableau final apparaît après la phase de ligue : huit clubs directement en huitièmes, seize en barrages.</p>';
      return `<div class="tableau">${e.tours.map((t, i) => `<section><h3>${TOURS[i + 1]}</h3>${t.map(d => duel(d.m, d.m.every(x => x[2] !== null) && M.vainqueurDuel(d))).join('')}</section>`).join('')}</div>`; },
    buteurs: () => listeButeurs(c ? b => M.ligueDe(etat, b.club) === id : null, id),
    palmares: () => { const l = etat.palmares.map(p => [p.saison, (c ? p.champions : nat ? p.nationales || {} : p.coupes)?.[id]]).filter(x => x[1]).reverse(); return l.length ? `<ul class="puces">${l.map(([s, k]) => `<li>${saisonTexte(s)} : <b>${nomClub(k)}</b></li>`).join('')}</ul>` : '<p class="doux">Il se remplira à la fin de la première saison.</p>'; },
  };
  return `<section class="panneau competition"><header><div><h2 class="gros">${h(nomComp(id))}</h2><p class="doux">${statutComp(id)}</p></div><div class="rang serre">${e?.clubs.includes(cid) ? `<button data-tirage="${id},0">Mes adversaires</button>` : ''}<label class="cote"><span class="cachee">Changer de compétition</span><select id="vcomp">${[['Mes compétitions', mesComps()], ['Autres', toutesComps().filter(k => !mesComps().includes(k))]].map(([t, l]) => `<optgroup label="${t}">${options(l.map(k => [k, nomComp(k)]), id)}</optgroup>`).join('')}</select></label></div></header>
  ${O.length > 1 ? `<nav class="onglets">${O.map(([k, t]) => `<button data-ctab="${k}" ${k === o ? 'aria-current="true"' : ''}>${t}</button>`).join('')}</nav>` : ''}${absente || T[o]()}</section>`;
}

/* ----- Clubs et joueurs ----- */
function pageJoueurs() {
  const id = vue.club ??= monClub(), c = M.club(id), q = Moteur.slug(vue.recherche);
  let l = q.length > 1 ? M.champs.flatMap(x => x.clubs.flatMap(k => M.effectif(etat, k.id))).filter(j => Moteur.slug(j.nom).includes(q)).slice(0, 60) : M.effectif(etat, id);
  l = l.slice().sort((a, b) => 'GDMA'.indexOf(a.poste) - 'GDMA'.indexOf(b.poste) || b.note - a.note);
  return `<section class="bande"><div class="pile"><div class="rang bas"><label>Club<select id="vclub">${optionsClubs(id)}</select></label><label>Chercher un joueur<input id="cherche" type="search" value="${h(vue.recherche)}" placeholder="Nom"></label></div>
  ${q.length > 1 ? `<h2>${l.length} résultat${l.length > 1 ? 's' : ''}</h2>` : `<div class="rang">${maillot(c, 56)}<div><h2>${h(c.nom)}</h2><p class="doux">${h(c.stade)}, ${h(c.ville)}. ${/^https:\/\//.test(c.source) ? `<a href="${h(c.source)}" target="_blank" rel="noopener">Source de l'effectif</a>` : ''}</p>${c.verifie ? '' : `<p class="alerte">${h(c.remarque)}</p>`}</div></div>${palmaresCourt(etat, id)}`}
  <div class="cartes">${l.map(j => { const k = M.club(j.club); return `<div class="carte" style="--c1:${h(sombre(k.couleurs))}"><button data-fiche="${h(j.id)}" class="portrait" style="border:0;border-radius:0;padding:0;width:100%" aria-label="Fiche de ${h(j.nom)}">${image(j)}<span class="note">${j.note}</span></button><div class="bas"><b>${h(j.nom)}</b><span class="petit">${POSTES[j.poste]}, ${j.age} ans${j.num ? ', n° ' + j.num : ''}</span><span class="credit">${credit(j)}</span></div></div>`; }).join('')}</div></div></section>`;
}
const clarte = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; };
const sombre = ([a, b]) => clarte(a) < 190 ? a : clarte(b) < 190 ? b : '#333';
function montrer(html, large) { fen.className = large ? 'large' : ''; fen.innerHTML = large ? html : `<div class="pile">${html}<button data-fermer>Fermer</button></div>`; if (!fen.open) fen.showModal(); fen.scrollTop = 0; Gui.regarder(); }

/* ----- Parties ----- */
const avecPhoto = () => M.champs.flatMap(c => c.clubs.flatMap(k => k.joueurs.filter(j => j.photo).map(j => ({ ...j, k }))));
const pageCredits = () => { const par = new Map(); for (const j of avecPhoto()) par.set(j.k, [...(par.get(j.k) || []), j]); return `<h2>Auteurs et licences des photos</h2><p class="doux">Toutes viennent de Wikimedia Commons et sont sous licence libre. Elles ont été recadrées pour le jeu.</p>${[...par].map(([k, l]) => `<h3>${h(k.nom)}</h3>${l.map(j => `<p class="credit"><b>${h(j.nom)} :</b> ${h(j.photo.auteur)}, ${h(j.photo.licence)} · <a href="${h(j.photo.lien)}" target="_blank" rel="noopener">Voir l’original</a></p>`).join('')}`).join('')}`; };
function pageParties() {
  const nv = M.champs.flatMap(c => c.clubs.filter(k => !k.verifie).map(k => ({ ...k, c })));
  return `<section class="bande"><div class="deux"><div class="pile">${EL?.actif() ? EL.pageLigne() : ''}<div class="pile" ${EL?.actif() ? 'hidden' : ''}><h2>Cette partie</h2><p>Elle est enregistrée toute seule dans ce navigateur (partie ${emplacement}). Exporte-la pour la garder ailleurs ou la continuer sur un autre appareil.</p><div class="rang"><button class="fort" data-exporter>Exporter la partie</button><button data-accueil>Revenir à l'accueil</button><button data-supprimer>Supprimer cette partie</button></div></div><div class="rang"><button data-musique>Musique</button><button data-theme>${lire('fond') ? 'Passer en fond sombre' : 'Passer en fond clair'}</button><button data-defile>${lire('jours') === '0' ? 'Montrer les jours qui défilent' : 'Avancer sans montrer les jours'}</button></div>
  <h2>Palmarès</h2>${etat.palmares.length ? etat.palmares.slice().reverse().map(p => `<div><h3>Saison ${saisonTexte(p.saison)}</h3>${ligneePalmares(p)}</div>`).join('') : '<p class="doux">Il se remplira à la fin de la première saison.</p>'}</div>
  <div class="pile"><h2>Données du jeu</h2><p>${LIGUES.map(c => `${h(c.nom)} : ${c.clubs.length} clubs, ${c.clubs.reduce((t, k) => t + k.joueurs.length, 0)} joueurs`).join('<br>')}</p><h3>Photos des joueurs</h3><p>${avecPhoto().length} photos libres de Wikimedia Commons. Les autres joueurs ont une silhouette, et tu peux ajouter ton image depuis leur fiche.</p><div class="rang"><button data-credits>Auteurs et licences des photos</button></div><h3>À vérifier</h3>${nv.length ? `<ul style="margin:0;padding-left:20px">${nv.map(k => `<li><b>${h(k.nom)}</b> (${h(k.c.nom)}) : ${h(k.remarque)}</li>`).join('')}</ul>` : '<p>Tous les effectifs ont une source consultée.</p>'}${globalThis.EUROPE?.remarque ? `<p>${h(EUROPE.remarque)}</p>` : ''}</div></div></section>`;
}

/* ----- Musée du club : vitrine, records, légendes, meilleurs onze ----- */
const Mus = G.musee, SALLES = [['vitrine', 'Vitrine'], ['records', 'Records'], ['legendes', 'Légendes'], ['onze', 'Meilleur onze']], note1 = n => n.toFixed(1).replace('.', ','), combien = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
// Un joueur du musée a pu quitter le jeu : son nom et sa photo viennent alors des données d'origine.
const auMusee = x => M.joueur(etat, x.id) || M.origine(x.id) || { id: x.id, nom: x.nom }, nomMusee = x => M.joueur(etat, x.id) ? `<button class="lien" data-fiche="${h(x.id)}">${h(x.nom)}</button>` : `<b>${h(x.nom)}</b>`;
const anneesDe = x => saisonTexte(x.de).slice(0, 5) + saisonTexte(x.a).slice(5), imageTitre = k => `<img src="trophees/${k}.webp" alt="" loading="lazy">`;
// Les titres d'un club en quelques étiquettes : écran des clubs, et choix du club avant une nouvelle partie.
const palmaresCourt = (e, cid) => { const l = Mus.vitrine(e, cid).filter(x => x.n); return l.length ? `<ul class="palm-c">${l.map(x => `<li>${imageTitre(x.img)}<b>${x.n}</b><span>${h(x.nom)}<small>${x.n > 1 ? 'Le dernier en' : 'En'} ${x.an}</small></span></li>`).join('')}</ul>` : '<p class="doux">Pas encore de grand titre.</p>'; };
function salleVitrine() {
  const cid = monClub(), V = Mus.vitrine(etat, cid, K.titres(etat, cid)), total = V.filter(x => x.grand).reduce((t, x) => t + x.n, 0), toi = V.reduce((t, x) => t + x.toi, 0), P = Mus.persos(etat, cid), ici = V.find(x => x.k === vue.mutitre) || V.find(x => x.toi) || V.reduce((a, b) => b.n > a.n ? b : a);
  // Plus il y a de titres, plus l'étagère est garnie.
  const niche = x => { const q = Math.max(1, [1, 2, 5, 10, 20].filter(p => x.n >= p).length); return `<button class="niche ${x.n ? '' : 'jamais'}" data-mutitre="${x.k}" aria-pressed="${x === ici}" aria-label="${h(x.nom)} : ${x.n ? combien(x.n, 'titre') : 'jamais gagné'}"><span class="expo" style="--q:${q}">${Array.from({ length: q }, (_, i) => `<img src="trophees/${x.img}.webp" alt="" style="--i:${q - 1 - i}">`).join('')}</span><b>${x.n}</b><span class="nom-n">${h(x.nom)}</span>${x.toi ? `<i class="toi">${x.toi} avec toi</i>` : `<small>${!x.n ? 'Jamais gagné' : x.k === 'cdc' ? 'Coupe disparue' : `${x.n > 1 ? 'Le dernier en' : 'En'} ${x.an}`}</small>`}</button>`; };
  const detail = ici.n ? `${ici.avant ? `<p>Avant ta partie : <b>${combien(ici.avant, 'titre')}</b>${ici.k === 'cdc' || ici.k === 'autre' ? `, en ${ici.vieux}.` : ici.avant > 1 ? `, le dernier en ${ici.vieux}.` : `, en ${ici.vieux}.`}</p>` : ''}${ici.jeu.length ? `<p>Dans ta partie : ${ici.jeu.map(t => `<b>${saisonTexte(t.s)}</b>${t.toi ? ' avec toi' : ''}`).join(', ')}.</p>` : ici.k === 'cdc' ? '<p class="doux">Cette coupe n’existe plus depuis 1999.</p>' : ici.k === 'autre' ? '' : '<p class="doux">Rien de plus depuis le début de ta partie. À toi de jouer.</p>'}` : `<p>${majus(Med.nomme(cid))} n’a encore jamais gagné ce titre. Ce serait une grande première.</p>`;
  return `<section class="vitrine-m" aria-label="Vitrine des trophées">${V.map(niche).join('')}</section>
  <div class="grille musee-b">${panneau(h(ici.nom), detail)}
  ${panneau('Le palmarès', `<div class="chiffres">${chiffre('Grands trophées', total)}${chiffre('Gagnés avec toi', toi)}</div>${total ? '' : '<p class="doux">La vitrine attend son premier grand trophée.</p>'}`)}
  ${panneau('Trophées des joueurs', P.length ? `<div class="persos">${P.map(x => `<div>${imageTitre(IMAGE_TROPHEE[x.k])}<span><b>${K.TROPHEES[x.k]}</b>${x.l.slice(0, 4).map(t => `<small>${h(t.nom)}, ${saisonTexte(t.s)}</small>`).join('')}</span></div>`).join('')}</div>` : '<p class="doux">Ballon d’or, meilleur buteur, plus beau but : les trophées de tes joueurs arrivent ici après la soirée de fin de saison.</p>', lien('trophees', 'Favoris'))}</div>`;
}
function salleRecords() {
  const R = Mus.records(etat, monClub()), vus = []; if (!R.length) return panneau('Records du club', '<p>Les premiers records arrivent avec ton premier match : plus large victoire, plus longue série, meilleur buteur.</p>');
  const tuile = r => {
    const adv = r.adv && M.club(r.adv), j = r.id && auMusee({ id: r.id, nom: r.qui }), neuf = r.s === etat.saison && r.j !== undefined && etat.jour - r.j < 22; if (j) vus.push(j);
    const quand = r.j !== undefined ? M.dateJour({ saison: r.s }, r.j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : saisonTexte(r.s), contre = adv ? { achat: 'Acheté ' + h(Med.au(adv.id)), vente: 'Vendu ' + h(Med.au(adv.id)) }[r.k] || 'Contre ' + h(Med.nomme(adv.id)) : '';
    return `<article class="rec-m">${j ? `<span class="mini">${image(j)}</span>` : adv ? maillot(adv, 34) : icone(r.k === 'rang' || r.k === 'pts' ? 'liste' : 'coupe')}<div><span class="nom-r">${h(r.nom)}${neuf ? '<i>Nouveau</i>' : ''}</span><b class="val">${h(String(r.v))}</b>${r.qui ? nomMusee({ id: r.id, nom: r.qui }) : ''}<small>${[contre, r.c && !adv ? h(nomComp(r.c)) : '', r.enCours ? '<b class="bien">Série en cours</b>' : quand].filter(Boolean).join(', ')}</small></div></article>`;
  };
  return `<div class="pile">${R.map(([t, l]) => panneau(t, `<div class="recs">${l.map(tuile).join('')}</div>`)).join('')}<div class="petit doux plaque">Ces records commencent avec ta partie.${creditsPhotos(vus)}</div></div>`;
}
function salleLegendes() {
  const cid = monClub(), C = Mus.carrieres(etat, cid), mur = Mus.legendes(etat, cid).map(l => C.find(x => x.id === l.id)).filter(Boolean).reverse(), L = Mus.candidats(etat, cid, C), tri = vue.mutri || 'points', l = C.slice().sort((a, b) => b[tri] - a[tri] || b.points - a.points).slice(0, 25), libre = Mus.place(etat, cid) && L.length, proches = libre ? [] : Mus.presque(etat, cid, C);
  const cadre = x => `<figure class="cadre-l"><span class="photo-l">${image(auMusee(x))}</span><figcaption>${nomMusee(x)}<small>${combien(x.m, 'match')}, ${combien(x.b, 'but')}</small><small>${anneesDe(x)}</small></figcaption></figure>`;
  const chemin = !L.length && proches.length ? `<p class="petit doux">Il faut ${Mus.SEUIL} matchs avec le club pour entrer ici. Les plus proches :</p><div class="chemin-l">${proches.map(x => `<div><span class="mini">${image(auMusee(x))}</span><span>${nomMusee(x)}${jauge(x.m, Mus.SEUIL, 0)}</span><b>${x.m}/${Mus.SEUIL}</b></div>`).join('')}</div>` : !libre && L.length ? '<p class="petit doux">La prochaine place s’ouvre la saison prochaine.</p>' : '';
  return `<div class="deux-l">${panneau('Mur des légendes', `${mur.length || libre ? `<div class="mur-l">${libre ? `<button class="cadre-l attend" data-legende><span class="photo-l">${icone('etoile')}</span><b>Choisir une légende</b><small>Une place par saison</small></button>` : ''}${mur.map(cadre).join('')}</div>` : '<p>Les plus grands joueurs de ton club auront leur portrait ici. Tu en choisis un par saison.</p>'}${chemin}`)}
  ${panneau('Les carrières au club', l.length ? `<div class="defile"><table class="dense carr"><thead><tr><th class="nom">Joueur</th>${[['m', 'Matchs'], ['b', 'Buts'], ['p', 'Passes'], ['note', 'Note'], ['titres', 'Titres']].map(([k, n]) => `<th><button class="lien" data-mutri="${k}" aria-pressed="${tri === k}">${n}</button></th>`).join('')}</tr></thead><tbody>${l.map(x => `<tr><td class="nom"><span class="joueur"><span class="mini">${image(auMusee(x))}</span><span>${nomMusee(x)}<small>${POSTES[x.poste]}, ${anneesDe(x)}${x.ici ? '' : ', parti'}${x.mur ? ', <b class="or-t">légende</b>' : ''}</small></span></span></td><td>${x.m}</td><td>${x.b}</td><td>${x.p}</td><td>${note1(x.note)}</td><td>${x.titres}</td></tr>`).join('')}</tbody></table></div>` : '<p class="doux">Les carrières se remplissent dès ton premier match.</p>')}</div><div class="petit doux plaque">Les carrières comptent les matchs joués depuis le début de ta partie.${creditsPhotos([...mur, ...l, ...proches].map(auMusee))}</div>`;
}
function salleOnze() {
  const cid = monClub(), S = Mus.saisons(etat, cid), s = vue.muonze === 0 || S.includes(vue.muonze) ? vue.muonze : S[0] || 0, o = Mus.onze(etat, cid, s), l = o.l.map((x, i) => x && { ...x, i, lieu: Moteur.DISPOSITIONS[o.f][i][2] }), la = l.filter(Boolean), roi = la.reduce((a, b) => b.v > (a?.v || 0) ? b : a, null);
  if (la.length < 11) return panneau('Meilleur onze', '<p>Joue quelques matchs : le meilleur onze de ta saison apparaîtra ici.</p>');
  return `<div class="onze-g"><section class="panneau"><header><h2>Meilleur onze</h2><label class="cote"><span class="cachee">Période</span><select id="muonze">${options([...S.map(n => [String(n), 'Saison ' + saisonTexte(n)]), ['0', 'Toute ta partie']], String(s))}</select></label></header>
  <div class="terrain3 petitt onze-m">${LIGNES}${l.map(x => `<button class="pj ${x === roi ? 'neuf' : ''}" ${M.joueur(etat, x.id) ? `data-fiche="${h(x.id)}"` : 'disabled'} style="${placeSur(...Moteur.DISPOSITIONS[o.f][x.i])}"><span class="pj-h"><span class="cj-p">${image(auMusee(x))}</span><b class="note-m">${note1(x.note)}</b></span><span class="pj-n">${h(x.nom.split(' ').slice(-1)[0])}</span></button>`).join('')}</div></section>
  <section class="panneau"><header><h2>${s ? 'Joueur de la saison' : 'Joueur de ta partie'}</h2></header><div class="roi-m"><span class="mini">${image(auMusee(roi))}</span><span>${nomMusee(roi)}<small>${combien(roi.m, 'match')}, ${combien(roi.b, 'but')}, ${combien(roi.p, 'passe')}, note ${note1(roi.note)}</small></span></div>
  <div class="defile"><table class="dense onze-t"><thead><tr><th></th><th class="nom">Joueur</th><th>Matchs</th><th>Buts</th><th>Passes</th><th>Note</th></tr></thead><tbody>${l.map(x => `<tr><td>${x.lieu}</td><td class="nom">${nomMusee(x)}</td><td>${x.m}</td><td>${x.b}</td><td>${x.p}</td><td><b>${note1(x.note)}</b></td></tr>`).join('')}</tbody></table></div>${creditsPhotos(la.map(auMusee))}</section></div>`;
}
function pageMusee() {
  const o = SALLES.some(x => x[0] === vue.musee) ? vue.musee : 'vitrine';
  return `<div class="pile musee"><nav class="onglets" aria-label="Salles du musée">${SALLES.map(([k, t]) => `<button data-musee="${k}" ${k === o ? 'aria-current="true"' : ''}>${t}</button>`).join('')}</nav>${{ vitrine: salleVitrine, records: salleRecords, legendes: salleLegendes, onze: salleOnze }[o]()}</div>`;
}
// Choisir la légende de la saison, puis voir ce que ça change. r : le résultat, une fois le choix fait.
function ouvrirLegende(r) {
  const cid = monClub(), L = r ? [] : Mus.candidats(etat, cid).slice(0, 6); if (!r && (!L.length || !Mus.place(etat, cid))) return dire('Aucune place libre au mur des légendes pour le moment.');
  montrer(`<div class="emploi leg-f" tabindex="-1"><header><h2>${icone('etoile')}${r ? h(r.x.nom) + ' entre au musée' : 'Qui entre au musée ?'}</h2><span class="petit doux">${etat.entraineurs.length > 1 ? h(coach().nom) + ', ' : ''}Une légende par saison</span></header>
  <div>${r ? `<div class="sacre-l"><span class="photo-l">${image(auMusee(r.x))}</span><div class="pile serre"><p class="gros">${combien(r.x.m, 'match')}, ${combien(r.x.b, 'but')}, ${combien(r.x.p, 'passe')}</p>${listeEffets(r.ef)}</div></div>` : `<div class="choix-l">${L.map((x, i) => `<button data-introniser="${h(x.id)}"><span class="mini">${image(auMusee(x))}</span><span><b>${h(x.nom)}</b><small>${combien(x.m, 'match')}, ${combien(x.b, 'but')}, note ${note1(x.note)}${x.titres ? ', ' + combien(x.titres, 'titre') : ''}</small>${i ? '' : '<em>Réclamé par les supporters</em>'}${x.ici ? '' : '<em class="doux">A quitté le club</em>'}</span></button>`).join('')}</div>`}${creditsPhotos((r ? [r.x] : L).map(auMusee))}</div>
  <footer>${r ? '<button class="fort" data-fermer>Continuer</button>' : '<button data-fermer>Plus tard</button>'}</footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
/* ----- Sélections nationales : joueurs appelés, résultats, et poste de sélectionneur ----- */
const Sel = G.selections, SALLES_S = [['joueurs', 'Mes joueurs'], ['resultats', 'Résultats'], ['equipe', 'Ma sélection'], ['poste', 'Le poste']], fanion = (p, t = 22) => maillot(M.club(Sel.id(p)), t), rangE = n => n + (n === 1 ? 'er' : 'e');
const nomPays = p => `<span class="pays">${fanion(p, 20)}<b>${h(Sel.nom(p))}</b></span>`, scoreS = m => m.x === null ? '<b class="score-s doux">à jouer</b>' : `<b class="score-s">${m.x} - ${m.y}${m.tab ? `<small>tab ${m.tab.join(' - ')}</small>` : ''}</b>`;
// Une ligne de résultat. moi : mis en avant quand ma sélection joue.
const ligneS = m => { const p = coach().pays; return `<div class="match-s ${m.a === p || m.b === p ? 'moi' : ''}">${nomPays(m.a)}${scoreS(m)}${nomPays(m.b)}</div>`; };
const joueurS = (j, info) => `<span class="mini">${image(j)}</span><span class="qui-s">${j.hors ? `<b>${h(j.nom)}</b>` : `<button class="lien" data-fiche="${h(j.id)}">${h(j.nom)}</button>`}<small>${info}</small></span>`;
function pageSelections() {
  if (!etat.sel) return '<p class="panneau">Les sélections arrivent au prochain jour de jeu.</p>'; const p = coach().pays, l = SALLES_S.filter(x => x[0] !== 'equipe' || p), o = l.some(x => x[0] === vue.sel) ? vue.sel : p && (Sel.aJouer(etat, coach()) || Sel.monEte(etat, coach())) ? 'equipe' : 'joueurs';
  return `<div class="pile selections"><nav class="onglets" aria-label="Sélections">${l.map(([k, t]) => `<button data-sel="${k}" ${k === o ? 'aria-current="true"' : ''}>${k === 'equipe' ? h(Sel.nom(p)) : k === 'poste' && !p ? 'Devenir sélectionneur' : t}</button>`).join('')}</nav>${{ joueurs: selJoueurs, resultats: selResultats, equipe: selEquipe, poste: selPoste }[o]()}</div>`;
}
const dansJours = j => { const n = j - etat.jour; return n < 1 ? 'ce soir' : n === 1 ? 'demain' : `dans ${n} jours`; };
function selJoueurs() {
  const cid = monClub(), q = Sel.prochaine(etat), ete = etat.sel.ete, L = q ? Sel.convoques(etat, cid) : [], bilan = monEffectif().map(j => ({ j, c: Sel.capsDe(etat, j.id) })).filter(x => x.c).sort((a, b) => b.c[0] - a.c[0] || b.c[1] - a.c[1]).slice(0, 12);
  const ligne = ({ j, p }) => { const m = Sel.prochainDe(etat, p), f = M.forme(etat, j.id), dem = etat.sel.dem?.[q.n + ':' + j.id]; return `<div>${joueurS(j, `${h(Sel.nom(p))}, ${m ? 'contre ' + h(Sel.le(m.a === p ? m.b : m.a)) : 'pas de match'}`)}<span class="forme-s">${barre(f)}<small>${f} %</small></span>${dem ? '<small class="doux">Refusé</small>' : `<button data-repos="${h(j.id)}">Laisser au repos</button>`}</div>`; };
  const repos = q ? monEffectif().filter(j => Sel.repos(etat, j.id)) : [], dehors = ete ? ete.map(T => [T, monEffectif().filter(j => Sel.paysEte(T).has(Sel.paysDe(j)) && Sel.appeles(etat, Sel.paysDe(j)).some(x => x.id === j.id))]).filter(x => x[1].length) : [];
  return `<div class="deux-s">${ete ? panneau('Cet été', dehors.map(([T, l]) => `<h3>${h(Sel.COMPS[T.id].nom)} ${T.an}</h3><div class="liste-s">${l.map(j => { const p = Sel.paysDe(j); return `<div>${joueurS(j, h(Sel.nom(p)))}<span class="petit ${Sel.enLice(T, p) ? 'bien' : 'doux'}">${T.v === p ? 'Vainqueur' : Sel.enLice(T, p) ? 'En course' : 'Éliminé'}</span></div>`; }).join('')}</div>`).join('') || '<p>Aucun de tes joueurs ne dispute une grande compétition cet été.</p>', '<button class="lien" data-sel="resultats">Voir les matchs</button>')
    : panneau(L.length ? combien(L.length, 'joueur') + ' en sélection' : 'Joueurs en sélection', q ? `<p class="petit doux">Prochaine soirée internationale : ${dateLe(q.jour, { weekday: 'long', day: 'numeric', month: 'long' })}. Un match fatigue. Une fédération accepte plus facilement le repos d’un joueur fatigué, ou avant un match amical.</p>${L.length ? `<div class="liste-s">${L.map(ligne).join('')}</div>` : '<p>Aucun joueur de ton club n’est appelé.</p>'}${repos.length ? `<p class="petit">Au repos cette fois : ${repos.map(j => h(j.nom)).join(', ')}.</p>` : ''}` : '<p>Les huit soirées internationales de la saison sont jouées. Rendez-vous cet été.</p>')}
  ${panneau('Leurs matchs en sélection', bilan.length ? `<table class="onze-t"><thead><tr><th class="nom">Joueur</th><th>Matchs</th><th>Buts</th></tr></thead><tbody>${bilan.map(({ j, c }) => `<tr><td class="nom"><button class="lien" data-fiche="${h(j.id)}">${h(j.nom)}</button></td><td>${c[0]}</td><td>${c[1]}</td></tr>`).join('')}</tbody></table><p class="petit doux">Depuis le début de ta partie, pas dans la réalité.</p>` : '<p class="doux">Le compte commence avec le prochain match international.</p>')}</div>`;
}
const tableS = (l, n, titre, p = coach().pays) => `<section class="groupe-s ${p && l.some(x => x.p === p) ? 'moi' : ''}"><h3>${titre}</h3><table><thead><tr><th class="nom">Pays</th><th title="Matchs joués">J</th><th title="Différence de buts">Diff.</th><th>Pts</th></tr></thead><tbody>${l.map((x, i) => `<tr class="${i < n ? 'monte' : ''} ${x.p === p ? 'ici' : ''}"><td class="nom">${nomPays(x.p)}</td><td>${x.j}</td><td>${x.bp - x.bc > 0 ? '+' : ''}${x.bp - x.bc}</td><td><b>${x.pts}</b></td></tr>`).join('')}</tbody></table></section>`;
const REGLES_S = { ndlA: 'Les deux premiers de chaque groupe jouent les quarts de finale. Le dernier descend en ligue B.', ndlB: 'Le premier de chaque groupe monte en ligue A.', qeuro: 'Les deux premiers de chaque groupe vont à l’Euro.', qcan: 'Les deux premiers de chaque groupe vont à la CAN.', qcmE: 'Le premier de chaque groupe et les quatre meilleurs deuxièmes vont à la Coupe du monde.', qcmF: 'Le premier de chaque groupe va à la Coupe du monde.', qcmS: 'Les six premiers vont à la Coupe du monde.' };
const QUALIF_S = { ndlA: 2, ndlB: 1, qeuro: 2, qcan: 2, qcmE: 1, qcmF: 1, qcmS: 6 };
function selResultats() {
  const s = etat.sel, p = coach().pays, L = [...(s.ete || []).map(T => [T.id, `${Sel.COMPS[T.id].nom} ${T.an}`]), ...s.g.map(P => [P.id, Sel.COMPS[P.id].nom]), ...(etat.selPal?.length ? [['palmares', 'Palmarès de ta partie']] : [])], defaut = (s.ete || []).find(T => p && Sel.paysEte(T).has(p))?.id || s.ete?.find(T => T.id !== 'copa')?.id || s.g.find(P => p && P.g.some(g => g.includes(p)))?.id || L[0][0], k = L.some(x => x[0] === vue.selcomp) ? vue.selcomp : defaut, P = s.g.find(P => P.id === k), T = s.ete?.find(T => T.id === k);
  const choix = `<label class="cote"><span class="cachee">Compétition</span><select id="selcomp">${options(L, k)}</select></label>`;
  if (k === 'palmares') return `<section class="panneau"><header><h2>Palmarès de ta partie</h2>${choix}</header><div class="liste-s pal-s">${etat.selPal.slice().reverse().map(x => `<div>${fanion(x.v, 30)}<span class="qui-s"><b>${h(Sel.nom(x.v))}</b><small>${h(Sel.COMPS[x.id].nom)} ${x.an}, contre ${h(Sel.le(x.f))}</small></span>${x.b ? `<small>Meilleur buteur : ${h(x.b[0])}, ${combien(x.b[1], 'but')}</small>` : ''}</div>`).join('')}</div></section>`;
  if (T) return selEte(T, choix);
  const n = Math.min(s.n, P.r.length) - 1, grp = P.g.map((_, i) => i).sort((a, b) => P.g[b].includes(p) - P.g[a].includes(p)), quarts = k === 'ndlA' && s.q;
  return `<section class="panneau"><header><h2>${h(Sel.COMPS[k].nom)}</h2>${choix}</header><p class="petit doux">${REGLES_S[k]}${s.s === 1 && k.startsWith('ndl') ? ' Ce sont les vrais groupes de la saison 2026-2027.' : ' Groupes tirés par le jeu.'}</p>
  ${quarts ? `<h3>Quarts de finale</h3><div class="duels-s">${s.q.m.map(([a, b], i) => { const A = s.q.r[0][i], R = s.q.r[1][i]; return `<div class="duel-s"><span>${nomPays(a)}</span><span class="petit">${A ? A[0] + ' - ' + A[1] : 'aller'}<br>${R ? R[1] + ' - ' + R[0] + (R.length > 2 ? ` (tab ${R[3]} - ${R[2]})` : '') : 'retour'}</span><span>${nomPays(b)}</span></div>`; }).join('')}</div>` : ''}
  <div class="groupes-s">${grp.map(i => tableS(Sel.tableG(P, i), QUALIF_S[k], P.g.length > 1 ? 'Groupe ' + (i + 1) : 'Classement')).join('')}</div></section>
  ${n >= 0 ? panneau('Derniers résultats', `<div class="soiree-s">${Sel.matchsG(P, n).map(ligneS).join('')}</div>`) : ''}`;
}
// Une compétition d'été : le tour en cours, les groupes, puis le tableau final.
function selEte(T, choix) {
  const E = Sel.etape(etat, T), x = Sel.aJouer(etat, coach()), mien = x && x.m.T === T, nom = `${h(Sel.COMPS[T.id].nom)} ${T.an}`, B = Object.entries(T.b).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([i, n]) => [Sel.nomDe(etat, i), n]).filter(y => y[0]);
  return `<section class="panneau"><header><h2>${nom}</h2>${choix}</header>${T.v ? `<div class="sacre-s">${fanion(T.v, 64)}<div><h1>${h(Sel.nom(T.v))}</h1><p>${T.id === 'fndl' ? 'remporte la Ligue des nations' : 'remporte ' + h(Sel.COMPS[T.id].la)} ${T.an}.</p></div></div>` : `<div class="tour-s"><b>${E.titre}</b><div class="rang">${mien ? `<button class="fort" data-seljouer>Jouer ${h(Sel.nom(x.m.a))} contre ${h(Sel.nom(x.m.b))}</button><button data-seladjoint>Laisser mon adjoint</button>` : `<button class="fort" data-seltour="${T.id}">Jouer ce tour</button><button data-seltout="${T.id}">Aller à la fin</button>`}</div></div><div class="soiree-s">${E.l.map(ligneS).join('')}</div>`}</section>
  ${T.t.length ? panneau('Phase finale', `<div class="tours-s">${T.t.slice().reverse().map(t => `<div><h3>${Sel.TOURS[t.length * 2]}</h3>${t.map(m => ligneS({ a: m[0], b: m[1], x: m[2], y: m[3], tab: m[4] !== undefined ? m.slice(4) : null })).join('')}</div>`).join('')}</div>`) : ''}
  ${B.length ? panneau('Meilleurs buteurs', `<ol class="but-s">${B.map(([n, b]) => `<li><b>${h(n)}</b> <span>${combien(b, 'but')}</span></li>`).join('')}</ol>`) : ''}
  ${T.g ? panneau('Groupes', `<div class="groupes-s">${T.g.map((_, i) => tableS(Sel.tableG(T, i), 2, 'Groupe ' + String.fromCharCode(65 + i))).join('')}</div>`) : ''}`;
}
function selEquipe() {
  const e = coach(), p = e.pays, id = Sel.id(p), x = Sel.aJouer(etat, e), q = Sel.prochainDe(etat, p), T = Sel.monEte(etat, e), co = M.composition(etat, id), D = Moteur.DISPOSITIONS[co.formation], ps = Moteur.postes(co.formation), l = M.effectif(etat, id), par = new Map(l.map(j => [j.id, j])), banc = l.filter(j => !co.onze.includes(j.id)), so = vue.selj, m = x?.m || q;
  const tete = m ? `<section class="panneau affiche-s"><div class="duel-s">${nomPays(m.a)}<span class="petit">${x ? 'maintenant' : dansJours(q.jour)}</span>${nomPays(m.b)}</div><span class="petit doux">${h(x ? x.titre : q.titre)}</span><div class="rang">${x ? '<button class="fort" data-seljouer>Jouer le match</button><button data-seladjoint>Laisser mon adjoint</button>' : ''}</div></section>`
    : T ? `<section class="panneau affiche-s"><p>${h(Sel.COMPS[T.id].nom)} ${T.an} : ton match est joué, le tour continue.</p><button class="fort" data-seltour="${T.id}">Suite du tour</button></section>` : `<section class="panneau"><p>${etat.sel.ete ? 'Ta saison avec la sélection est terminée.' : 'Plus de match prévu avant l’été.'}</p></section>`;
  return `${tete}<div class="compo"><div><div class="terrain3">${LIGNES}${D.map(([a, b, s], i) => { const j = par.get(co.onze[i]); return j ? carteJ(j, `data-selj="${h(j.id)}"`, { p: ps[i], sigle: s, cls: j.id === so ? 'choisi' : '', style: placeSur(a, b) }) : ''; }).join('')}</div></div>
  <div class="cotedroit"><section class="panneau"><div class="rang choix-s"><label>Formation<select id="selforme">${options(Object.keys(FORMATIONS).map(f => [f, f]), co.formation)}</select></label><label>Style<select id="selstyle">${options(Object.entries(TACTIQUES).map(([k, t]) => [k, t.nom]), co.tactique)}</select></label></div>
  <p class="petit">${so && par.get(so) ? `<b>${h(par.get(so).nom)}</b> est choisi. Touche un autre joueur pour échanger leurs places.` : 'Touche deux joueurs pour échanger leurs places.'}</p><div class="rang">${so && par.get(so) ? '<button class="fort" data-sellister>Appeler un autre joueur à sa place</button>' : ''}<button data-selauto>Tout confier à l’adjoint</button></div></section>
  ${panneau('Remplaçants', `<div class="cjs">${banc.map(j => carteJ(j, `data-selj="${h(j.id)}"`, { cls: j.id === so ? 'choisi' : '' })).join('')}</div>${l.some(j => j.hors) ? `<p class="petit doux">Hors des championnats du jeu, niveau estimé : ${l.filter(j => j.hors).map(j => `${h(j.nom)} (${h(j.hors)})`).join(', ')}.</p>` : ''}${creditsPhotos(l)}`)}</div></div>`;
}
// Choisir qui remplace un joueur dans la liste des 23.
function ouvrirListeS(i) {
  const e = coach(), l = M.effectif(etat, Sel.id(e.pays)), j = l.find(x => x.id === i); if (!j) return; const la = new Set(l.map(x => x.id)), C = Sel.candidats(etat, e.pays).map(x => x.j).filter(x => !la.has(x.id) && x.poste === j.poste && !Sel.indispo(etat, x)).slice(0, 12);
  montrer(`<div class="emploi leg-f" tabindex="-1"><header><h2>${fanion(e.pays, 26)}Qui remplace ${h(j.nom)} ?</h2><span class="petit doux">Même poste, les meilleurs d’abord</span></header><div>${C.length ? `<div class="choix-l">${C.map(x => `<button data-selappeler="${h(x.id)}"><span class="mini">${image(x)}</span><span><b>${h(x.nom)}</b><small>${x.hors ? h(x.hors) : nomClub(x.club)}${x.age ? `, ${x.age} ans` : ''}</small></span>${rond(x.note)}</button>`).join('')}</div>${creditsPhotos(C)}` : '<p>Aucun autre joueur disponible à ce poste.</p>'}</div><footer><button data-fermer>Annuler</button></footer></div>`, true); $('.emploi', fen).focus({ preventScroll: true });
}
function selPoste() {
  const e = coach(), p = e.pays; if (p) {
    const O = Sel.objectif(etat, e), b = e.sel.b.slice().reverse(), t = e.sel.t || [0, 0, 0];
    return `<div class="deux-s">${panneau(`${fanion(p, 26)} ${h(Sel.nom(p))}`, `<p>${h(O.texte)}</p><div class="mesures"><div>Confiance de la fédération ${jauge(Math.round(e.sel.c))}</div></div><div class="chiffres">${chiffre('Victoires', t[0])}${chiffre('Nuls', t[1])}${chiffre('Défaites', t[2])}</div><p class="petit doux">Si la confiance tombe trop bas, la fédération change de sélectionneur à la fin de l’été.</p><button data-selquitter>Quitter la sélection</button>`)}
    ${panneau('Tes résultats', b.length ? `<div class="liste-s">${b.map(x => `<div>${fanion(x.p, 26)}<span class="qui-s"><b>${h(Sel.COMPS[x.id].nom)}</b><small>${saisonTexte(x.s)}</small></span><span class="petit ${x.ok ? 'bien' : 'mal'}">${h(x.res)}</span></div>`).join('')}</div>` : '<p class="doux">Ton premier bilan arrive à la fin des groupes.</p>')}</div>`;
  }
  const niv = K.niveau(etat, e).niv, L = Object.keys(SELECTIONS.listes).sort((a, b) => Sel.exige(etat, a) - Sel.exige(etat, b) || Sel.F(etat, b) - Sel.F(etat, a));
  return panneau('Devenir sélectionneur', `<p>Tu gardes ton club et tu diriges aussi un pays : huit soirées dans la saison, puis les grandes compétitions l’été. Tu es entraîneur de niveau ${Math.max(niv, e.nivMax || 1)}.</p><div class="postes-s">${L.map(p => { const non = Sel.postuler(etat, e, p, true); return `<div class="${non ? 'ferme-s' : ''}">${fanion(p, 34)}<span class="qui-s"><b>${h(Sel.nom(p))}</b>${non ? `<small>${h(non)}</small>` : ''}</span>${rond(Math.round(Sel.F(etat, p)))}${non ? '' : `<button class="fort" data-selprendre="${p}">Diriger</button>`}</div>`; }).join('')}</div>
  <p class="petit doux">Listes de départ : les vraies, relevées le 28 décembre 2026. Le niveau des joueurs qui évoluent hors des championnats du jeu est une estimation. Les formats sont simplifiés pour tenir dans le calendrier du jeu.</p>`);
}
function lancerSelection() { lancerSimple(Sel.aJouer(etat, coach())); }
// Un match sans causerie ni conférence : sélection ou match amical.
function lancerSimple(x) {
  if (!x) return dire('Ce match est déjà joué.'); const m = M.commencer(etat, x); direct = { x, m, vue: 'match', autres: [], vitesse: 1, mode: lire('mode2d') || 'forts', pause: false, mi: false, acc: 0, file: [], vus: [], score: [0, 0], stats: null, dit: {} };
  $('#info').textContent = ''; scrollTo(0, 0); dessinerDirect(); direct.t2d = new Match2D($('#pelouse'), equipes2d(m), false); mettre3d(); direct.t2d.possession(m.possession); photoStats(); direct.avant = performance.now(); direct.image = requestAnimationFrame(image2d); majDirect();
}
function finSelection(m, x) { M.terminer(etat, x, m); if (direct) cancelAnimationFrame(direct.image); direct = null; vue.sel = etat.termine ? 'resultats' : 'equipe'; if (x.m.T) vue.selcomp = x.m.T.id; aller('selections', true); sauver(); dessiner(); }
// Échange deux joueurs de la liste : deux titulaires, ou un titulaire et un remplaçant.
function toucherS(i) {
  const id = Sel.id(coach().pays), a = vue.selj; if (!a || a === i) { vue.selj = a === i ? null : i; return redessiner(); } vue.selj = null; const co = M.composition(etat, id), o = co.onze.slice(), x = o.indexOf(a), y = o.indexOf(i), G1 = [a, i].map(k => M.effectif(etat, id).find(j => j.id === k)?.poste === 'G'); if (x < 0 && y < 0) { vue.selj = i; return redessiner(); }
  if (G1[0] !== G1[1]) { vue.selj = a; return dire('Un gardien ne peut changer de place qu’avec un autre gardien.'); } if (x >= 0) o[x] = i; if (y >= 0) o[y] = a; etat.compos[id] = { ...(etat.compos[id] || {}), formation: co.formation, tactique: co.tactique, onze: o }; delete etat.compos[id].auto; agir('Équipe modifiée.');
}
// Boutons des sélections. Renvoie vrai si le bouton a été traité.
function boutonSelection(d) {
  const e = coach(); if (d.sel) { vue.sel = d.sel; vue.selj = null; if (!d.page) { scrollTo(0, 0); dessiner(); return true; } return false; }
  if (d.repos) { const r = Sel.menager(etat, monClub(), d.repos); agir(r.erreur || r.texte); } else if (d.selj) toucherS(d.selj); else if ('seljouer' in d) lancerSelection();
  else if ('seladjoint' in d) { const x = Sel.aJouer(etat, e); if (x) { const T = x.m.T, m = Sel.parAdjoint(etat, x.m, e); if (T) Sel.jouerEte(etat, T); agir(`Ton adjoint a dirigé le match : ${Sel.nom(x.m.a)} ${m.dom.buts} - ${m.ext.buts} ${Sel.nom(x.m.b)}.`); } }
  else if (d.seltour) { Sel.jouerEte(etat, etat.sel.ete.find(T => T.id === d.seltour)); vue.selcomp = d.seltour; vue.sel = 'resultats'; agir(); } else if (d.seltout) { const T = etat.sel.ete.find(T => T.id === d.seltout); for (let i = 0; i < 12 && !T.v; i++) Sel.jouerEte(etat, T, true); agir(); }
  else if ('selauto' in d) { delete etat.compos[Sel.id(e.pays)]; Sel.listeAuto(etat, e); vue.selj = null; agir('Ton adjoint choisit la liste et l’équipe.'); } else if ('sellister' in d) ouvrirListeS(vue.selj);
  else if (d.selappeler) { const r = Sel.changerListe(etat, e, vue.selj, d.selappeler); if (!r) { const c = etat.compos[Sel.id(e.pays)], i = c?.onze?.indexOf(vue.selj); if (i >= 0) c.onze[i] = d.selappeler; vue.selj = null; } fen.close(); agir(r, 'Liste modifiée.'); }
  else if (d.selprendre) { const r = Sel.postuler(etat, e, d.selprendre); if (!r) vue.sel = 'equipe'; agir(r, `Tu diriges maintenant ${Sel.le(d.selprendre)}.`); scrollTo(0, 0); } else if ('selquitter' in d) montrer(`<h2>Quitter ${h(Sel.le(e.pays))} ?</h2><p>Tu garderas ton club. Un autre sélectionneur prendra ta place.</p><button class="fort" data-selpartir>Quitter la sélection</button>`); else if ('selpartir' in d) { Sel.quitter(etat, e); vue.sel = 'poste'; fen.close(); agir('Tu as quitté la sélection.'); } else return false;
  return true;
}

/* ----- Stages de préparation et matchs amicaux ----- */
const Sta = G.stages, SAISON_ST = { ete: 'Stage d’été', hiv: 'Stage d’hiver' }, PHOTO_ST = { maison: 'stade', montagne: 'chrono', mer: 'groupe', tournee: 'valise' };
// Le brouillon du stage : le conseil de l'adjoint tant que rien n'est touché.
function brouillonStage(p, D) { const k = [etat.saison, p, monClub(), D.length].join(); if (vue.stage?.cle !== k) vue.stage = { cle: k, k: Sta.conseil(etat, monClub(), p).k, n: D.map((_, i) => i || p === 'hiv' ? 'egal' : 'facile') }; return vue.stage; }
function choisirStage(p) {
  const cid = monClub(), D = Sta.dates(etat, cid, p), B = brouillonStage(p, D), av = Sta.conseil(etat, cid, p), non = Sta.refus(etat, cid, B.k, p), prix = Sta.cout(etat, cid, B.k, p), recu = D.reduce((s, d, i) => s + (B.n[i] ? Sta.gain(etat, cid, B.k, B.k !== 'tournee' && d.chez) : 0), 0);
  return `<section class="panneau"><header><h2>${SAISON_ST[p]} : le programme</h2></header><div class="programmes-t">${Object.entries(Sta.PROGRAMMES).map(([k, P]) => { const c = Sta.cout(etat, cid, k, p); return `<button data-stprog="${k}" aria-pressed="${k === B.k}">${icone(PHOTO_ST[k])}<span><b>${P.but}</b><small>${P.nom}, ${c ? eurN(c).replace(' ', '\u00a0') : 'gratuit'}</small></span></button>`; }).join('')}</div>
  <p>${Sta.PROGRAMMES[B.k].texte}</p><p class="petit doux">${h(av.nom)}, ton adjoint, ${h(av.t)} Il choisirait « ${Sta.PROGRAMMES[av.k].but} ».</p></section>
  <section class="panneau"><header><h2>${D.length > 1 ? 'Les matchs amicaux' : 'Le match amical'}</h2></header><div class="liste-s amis-t">${D.map((d, i) => { const x = d.l.find(x => x.n === B.n[i]); return `<div>${x ? maillot(M.club(x.adv), 30) : '<i class="vide-t"></i>'}<span class="qui-s"><b>${dateLe(d.j, { weekday: 'long', day: 'numeric', month: 'long' })}</b><small>${x ? B.k === 'tournee' ? 'À l’étranger' : d.chez ? 'À domicile' : 'À l’extérieur' : 'Repos'}${x ? `, niveau ${x.f}` : ''}</small></span><select data-stadv="${i}" aria-label="Adversaire du ${dateLe(d.j, { day: 'numeric', month: 'long' })}">${options([['', 'Pas de match'], ...d.l.map(x => [x.n, `${M.club(x.adv).nom}, ${Sta.NIVEAUX[x.n][0].toLowerCase()}`])], B.n[i] || '')}</select></div>`; }).join('')}</div>
  <p class="petit doux">Un match amical ne compte pas dans les statistiques. Il aide les jeunes à progresser et l’équipe à apprendre ta tactique, avec un petit risque de blessure.</p>
  <div class="total-t"><span>Coût du stage <b>${prix ? eurN(prix) : 'gratuit'}</b></span><span>Recettes des matchs <b>${eurN(recu)}</b></span></div>${non ? `<p class="mal">${non}</p>` : ''}
  <div class="rang"><button class="fort" data-stvalider ${non ? 'disabled' : ''}>Organiser le stage</button><button data-stadjoint>Laisser faire l’adjoint</button></div></section>`;
}
function bilanStage(p, S) {
  const cid = monClub(), P = Sta.PROGRAMMES[S.k], x = Sta.aJouer(etat, cid), ligne = m => { const a = M.club(m.adv), fait = m.x !== undefined, jour = x?.m === m; return `<div>${maillot(a, 30)}<span class="qui-s"><b>${h(a.nom)}</b><small>${jour ? 'Aujourd’hui' : majus(dateLe(m.j, { weekday: 'long', day: 'numeric', month: 'long' }))}, ${Sta.NIVEAUX[m.n][0].toLowerCase()}</small>${m.b?.length ? `<small>${m.b.map(([n, k]) => h(n) + (k > 1 ? ` (${k})` : '')).join(', ')}</small>` : ''}</span>${fait ? `<span class="res-t ${m.x > m.y ? 'bien' : m.x < m.y ? 'mal' : ''}"><b>${Sta.score(m)}</b><small>${Sta.issue(m)}</small></span>` : jour ? '<span class="rang serre"><button class="fort" data-stjouer>Jouer</button><button data-stdeleguer>L’adjoint</button></span>' : `<span class="petit doux">${majus(dansJours(m.j))}</span>`}</div>`; };
  return panneau(SAISON_ST[p], `<div class="tete-t">${icone(PHOTO_ST[S.k])}<span><b>${P.but}</b><small>${P.nom}</small></span><span class="petit ${S.f ? 'bien' : 'doux'}">${S.f ? 'Terminé' : 'En cours'}</span></div>${S.m.length ? `<div class="liste-s amis-t">${S.m.map(ligne).join('')}</div>` : '<p class="doux">Aucun match amical.</p>'}${S.f && S.r ? `<p class="petit doux">Recettes des matchs amicaux : ${eurN(S.r)}.</p>` : ''}`);
}
function pageStages() {
  const cid = monClub(), p = Sta.ouverte(etat, cid), s = Sta.lire(etat, cid), J = Sta.jourHiver(etat, cid), forme = Sta.enForme(etat, cid), adj = Sta.adjoint(etat, cid);
  const attente = !p && !etat.termine && etat.jour < J - 12 ? `Le stage d’hiver se prépare à partir du ${jourMois(J - 12)}.` : !p && !s?.hiv ? 'Le prochain stage se prépare au début de la saison prochaine.' : '';
  return `<div class="pile stages">${p ? `<div class="deux-t">${choisirStage(p)}</div>` : ''}${s ? `<div class="deux-t">${['hiv', 'ete'].filter(q => s[q]).map(q => bilanStage(q, s[q])).join('')}</div>` : ''}
  ${attente || forme ? `<section class="panneau">${forme ? `<p class="bien">Le travail physique du stage aide encore l’équipe jusqu’au ${jourMois(monG().prepa.fin)} : meilleure récupération et moins de blessures.</p>` : ''}${attente ? `<p>${attente}</p>` : ''}</section>` : ''}
  <section class="panneau"><label class="case"><input type="checkbox" id="stageadj" ${adj ? 'checked' : ''}> Mon adjoint prépare les stages et dirige les matchs amicaux</label></section></div>`;
}
function finAmical(m, x) { M.terminer(etat, x, m); if (direct) cancelAnimationFrame(direct.image); direct = null; aller('stages', true); sauver(); dessiner(); }
function boutonStage(d) {
  const cid = monClub();
  if (d.stprog) { vue.stage.k = d.stprog; redessiner(); } else if ('stvalider' in d) { const r = Sta.organiser(etat, cid, vue.stage.k, vue.stage.n); vue.stage = null; agir(r.erreur, 'Le stage est organisé.'); scrollTo(0, 0); }
  else if ('stadjoint' in d) { const r = Sta.parDefaut(etat, cid); vue.stage = null; agir(r.erreur, r.k && `Ton adjoint a choisi : ${Sta.PROGRAMMES[r.k].but.toLowerCase()}.`); scrollTo(0, 0); }
  else if ('stjouer' in d) lancerSimple(Sta.aJouer(etat, cid)); else if ('stdeleguer' in d) { const x = Sta.aJouer(etat, cid); if (x) { Sta.parAdjoint(etat, cid, x.m, x.k); agir('', `${Sta.issue(x.m)} ${Sta.score(x.m)} contre ${M.club(x.m.adv).nom}.`); } } else return false;
  return true;
}

/* ----- Règlement du vestiaire et amendes ----- */
const Amd = G.amendes, COURTE_R = ['Rien', 'Avertissement', 'Petite', 'Grosse'];
function pageReglement() {
  const cid = monClub(), g = monG(), r = Amd.regles(etat, cid), mo = Amd.modele(etat, cid), a = Amd.autorite(etat, cid), f = Amd.lire(etat, cid), k = Amd.caisse(etat, cid), p = Amd.prix(etat, cid), att = g.messages.filter(m => m.regle && aRepondre(m)), qui = Amd.mode(etat, cid);
  const compte = Object.entries(f.n).filter(([id]) => M.joueur(etat, id)?.club === cid).sort((x, y) => y[1] - x[1]).slice(0, 5);
  return `<div class="pile reglement">${att.length ? `<section class="panneau">${att.map(m => `<div class="affaire-r"><span>${h(m.titre)}</span><button class="fort" data-message="${m.n}">Décider</button></div>`).join('')}</section>` : ''}
  <div class="deux-t">${panneau('Les règles', `<div class="choix modeles-r" role="group" aria-label="Modèle de règlement">${Object.entries(Amd.MODELES).map(([x, y]) => `<button data-regmodele="${x}" aria-pressed="${x === mo}">${y.nom}</button>`).join('')}</div><div class="regles-r">${Amd.CLES.map(x => `<label><span>${Amd.FAUTES[x].nom}</span><select data-regle="${x}">${options(Amd.SANCTIONS.map((s, i) => [i, s]), r[x])}</select></label>`).join('')}</div><p class="petit doux">Une petite amende vaut 2 % du salaire d’un mois, une grosse 6 %. Une règle qu’on applique renforce ton autorité. Une faute pardonnée l’affaiblit.</p>`)}
  ${panneau('Ton autorité', `<div class="grade-r"><b>${a}</b><div><span class="barre large"><i class="${a < 35 ? 'faible' : a < 50 ? 'moyen' : ''}" style="width:${a}%"></i></span><span>${Amd.mot(a)}</span></div></div><p class="petit doux">Plus elle est haute, moins il y a de retards.</p>
  <h3>Caisse du vestiaire : ${k ? Amd.argent(k) : 'vide'}</h3><p class="petit doux">Les amendes y vont directement. À ${Amd.argent(p)}, elle peut servir.</p><div class="rang serre">${Object.entries(Amd.USAGES).map(([x, [t, e]]) => `<button data-caisse="${x}" title="${e}" ${k < p || Amd.attente(etat, cid) ? 'disabled' : ''}>${t}</button>`).join('')}</div>${k >= p && Amd.attente(etat, cid) ? `<p class="petit doux">Prochain geste possible dans ${Amd.attente(etat, cid)} jours.</p>` : ''}`)}
  ${panneau('Dernières fautes', f.l.length ? `<div class="liste-s">${f.l.slice(0, 6).map(x => { const j = M.joueur(etat, x.x); return `<div>${j ? `<button class="mini" data-fiche="${h(j.id)}" aria-label="Fiche de ${h(j.nom)}">${image(j)}</button>` : ''}<span class="qui-s"><b>${h(x.nom)}</b><small>${Amd.FAUTES[x.k].nom}, ${dateLe(x.j, { day: 'numeric', month: 'long' })}</small></span><span class="petit ${x.r === undefined ? 'doux' : ''}">${x.r === undefined ? att.some(m => m.regle.x === x.x && m.regle.k === x.k) ? 'À décider' : 'Sans suite' : x.p ? 'Pardon' : x.mt ? Amd.argent(x.mt) : Amd.SANCTIONS[x.r]}</span></div>`; }).join('')}</div>` : '<p class="doux">Aucune faute cette saison.</p>')}
  ${panneau('Qui fait respecter les règles ?', `${quiParle('Quand un joueur fait une faute', 'moderegles', qui)}<p class="petit doux">${{ moi: 'Tu reçois un message et tu décides.', adjoint: 'Ton adjoint applique les règles que tu as choisies.', non: 'Les petites fautes ne sont plus signalées.' }[qui]}</p>${compte.length ? `<h3>Cette saison</h3><p>${compte.map(([id, n]) => `${h(M.joueur(etat, id).nom)} (${n})`).join(', ')}</p>` : ''}`)}</div></div>`;
}
function boutonRegle(d) {
  const cid = monClub(), g = monG();
  if (d.regmodele) { Amd.changer(etat, cid, d.regmodele); agir('', `Règlement ${Amd.MODELES[d.regmodele].nom.toLowerCase()}.`); } else if (d.caisse) { const r = Amd.depenser(etat, cid, d.caisse); agir(r.erreur || r.texte); }
  else if (d.moderegles) { if (d.moderegles === 'moi') delete g.modeRegles; else g.modeRegles = d.moderegles; agir(''); } else return false; return true;
}

/* ----- Partenaires et maillots ----- */
const Mai = G.maillots, PARTIES_M = ['Principale', 'Seconde', 'Détails'];
function brouillonKit() { const cid = monClub(), k = [etat.saison, cid, etat.debut || ''].join(); if (vue.kit?.cle !== k) { const x = Mai.kit(etat, cid), copie = d => ({ m: d.m, c: d.c.slice() }); vue.kit = { cle: k, dom: copie(x.dom), ext: copie(x.ext), part: 0 }; } return vue.kit; }
function ongletPartenaires() {
  const cid = monClub(), g = monG(), S = Gestion.FORMULES_SPONSOR, s = g.sponsor, m = Mai.manche(etat, cid), O = Mai.offresManche(etat, cid);
  const carte = (k, M, texte, signer) => { const v = Mai.suivi(etat, cid, k); return `<div class="offre-m"><i style="--c:${M.couleur}">${M.nom[0]}</i><span class="qui-s"><b>${M.nom}</b><small>${majus(M.metier)}</small></span><span class="mt-m">${texte}</span><div class="rang serre">${v.n < 2 ? `<span class="petit doux">Demander</span>${Object.keys(Mai.HAUSSES).map(p => `<button data-spplus="${p}" data-offre="${k}">+${p} %</button>`).join('')}` : '<span class="petit doux">Dernière offre</span>'}<button class="fort" ${signer}>Signer</button></div></div>`; };
  const signe = (M, l) => `<div class="tete-t signe-m"><i style="--c:${M.couleur}">${M.nom[0]}</i><span><b>${M.nom}</b><small>${majus(M.metier)}</small></span></div><div class="lignes">${l.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;
  return `<div class="deux-t">${panneau('Partenaire principal', g.offresSponsor.length ? `<p class="petit doux">Son nom sera sur la poitrine. Plus tu demandes, plus la marque risque de partir.</p>${g.offresSponsor.map(o => carte(o.k, Mai.marque(etat, cid, o.k), `<b>${eurN(o.montant * S[o.k][1])}</b><small>${S[o.k][2] ? `plus ${eurN(o.montant * S[o.k][2] / 32)} par victoire` : 'garantis'}</small>`, `data-sponsor="${o.k}"`)).join('')}` : s ? signe(Mai.marque(etat, cid, s.k), [['Garanti par saison', eurN(s.montant * S[s.k][1])], ...(S[s.k][2] ? [['Par victoire', eurN(s.montant * S[s.k][2] / 32)]] : [])]) + '<p class="petit doux">Le contrat dure une saison.</p>' : '<p class="doux">Aucun partenaire cette saison.</p>')}
  ${panneau('Partenaire de manche', m ? signe(m.marque, [['Montant de la saison', eurN(m.mt)]]) + '<p class="petit doux">L’argent arrive jour après jour jusqu’à la fin de la saison.</p>' : O.length ? `<p class="petit doux">Un petit contrat en plus. Signe tôt : l’argent arrive jour après jour.</p>${O.map(o => carte(o.k, o.marque, `<b>${eurN(o.mt)}</b><small>par saison</small>`, `data-spmanche="${o.i}"`)).join('')}` : '<p class="doux">Les offres reviennent la saison prochaine.</p>')}</div><p class="petit doux note-m">Toutes ces marques sont inventées.</p>`;
}
function ongletMaillot(o) {
  const cid = monClub(), g = monG(), ext = o === 'ext', fait = Mai.presente(etat, cid), B = fait ? { ...Mai.kit(etat, cid), part: 0 } : brouillonKit(), d = B[o], A = Mai.avis(etat, cid, B.dom), marque = g.sponsor ? Mai.marque(etat, cid, g.sponsor.k).nom : '', trop = Mai.tropProches(B);
  const vueM = `<section class="panneau apercu-k"><div class="grand-k">${tenue(d, 176, marque)}</div><div class="petits-k">${['dom', 'ext'].map(k => `<button data-maionglet="${k}" aria-pressed="${k === o}">${tenue(B[k], 40)}<small>${k === 'dom' ? 'Domicile' : 'Extérieur'}</small></button>`).join('')}</div>${ext ? `<p class="petit ${trop ? 'mal' : 'doux'}">${trop ? 'Trop proche du maillot domicile : change la couleur principale.' : 'Il se distingue bien du maillot domicile.'}</p>` : `<p class="${fait ? '' : A.s > 0 ? 'bien' : A.s < 0 ? 'mal' : ''}"><b>${fait ? `Note des supporters : ${g.kit.note} sur 100` : A.mot}</b></p>${fait ? '' : listeEffets(A.l)}`}${fait ? '<p class="petit doux">Les maillots de la saison sont présentés. Tu pourras en dessiner d’autres la saison prochaine.</p>' : `<button class="fort" data-kitpresenter ${trop ? 'disabled' : ''}>Présenter les deux maillots</button><p class="petit doux">Une seule présentation par saison.</p>`}</section>`;
  if (fait) return `<div class="deux-t atelier-k">${vueM}</div>`;
  return `<div class="deux-t atelier-k">${vueM}<div class="pile"><section class="panneau"><header><h2>Idées toutes prêtes</h2></header><div class="idees-k">${Mai.idees(etat, cid, ext).map((x, i) => `<button data-kitidee="${i}" aria-label="Idée ${i + 1} : ${Mai.MOTIFS[x.m].toLowerCase()}" aria-pressed="${x.m === d.m && x.c.join() === d.c.join()}">${tenue(x, 48)}</button>`).join('')}</div></section>
  <section class="panneau"><header><h2>Motif</h2></header><div class="motifs-k">${Object.entries(Mai.MOTIFS).map(([m, n]) => `<button data-kitmotif="${m}" aria-pressed="${m === d.m}">${tenue({ m, c: d.c }, 34)}<small>${n}</small></button>`).join('')}</div><p class="petit doux">À la mode cette saison : ${Mai.mode(etat, cid).map(m => Mai.MOTIFS[m].toLowerCase()).join(' et ')}.</p></section>
  <section class="panneau"><header><h2>Couleurs</h2></header><div class="choix parts-k" role="group" aria-label="Partie à colorer">${PARTIES_M.map((n, i) => `<button data-kitpart="${i}" aria-pressed="${i === B.part}"><i style="background:${h(d.c[i])}"></i>${n}</button>`).join('')}</div><div class="palette-k">${[...new Set([...M.club(cid).couleurs.map(c => c.toLowerCase()), ...Mai.PALETTE])].map(c => `<button data-kitcouleur="${h(c)}" style="background:${h(c)}" aria-label="Couleur ${h(c)}" aria-pressed="${d.c[B.part].toLowerCase() === c}"></button>`).join('')}</div></section></div></div>`;
}
function pageMaillots() {
  const g = monG(), o = ['dom', 'ext', 'part'].includes(vue.mai) ? vue.mai : g.offresSponsor.length ? 'part' : 'dom';
  return `<div class="pile maillots"><nav class="onglets" aria-label="Maillots et sponsors">${[['dom', 'Domicile'], ['ext', 'Extérieur'], ['part', 'Sponsors']].map(([k, n]) => `<button data-maionglet="${k}" ${k === o ? 'aria-current="true"' : ''}>${n}</button>`).join('')}</nav>${o === 'part' ? ongletPartenaires() : ongletMaillot(o)}</div>`;
}
function boutonMaillot(d) {
  const cid = monClub(), o = vue.mai === 'ext' ? 'ext' : 'dom';
  if (d.maionglet) { vue.mai = d.maionglet; dessiner(); } else if (d.spplus) { const r = Mai.negocier(etat, cid, d.offre, +d.spplus); vue.mai = 'part'; agir(r.erreur || r.texte); } else if (d.spmanche) { vue.mai = 'part'; const r = Mai.signerManche(etat, cid, +d.spmanche); agir(r, 'Partenaire de manche signé pour la saison.'); }
  else if (d.kitidee) { const x = Mai.idees(etat, cid, o === 'ext')[+d.kitidee]; brouillonKit()[o] = { m: x.m, c: x.c.slice() }; redessiner(); } else if (d.kitmotif) { brouillonKit()[o].m = d.kitmotif; redessiner(); } else if (d.kitpart) { brouillonKit().part = +d.kitpart; redessiner(); } else if (d.kitcouleur) { const B = brouillonKit(); B[o].c[B.part] = d.kitcouleur; redessiner(); }
  else if ('kitpresenter' in d) { const r = Mai.presenter(etat, cid, brouillonKit()); if (r.erreur) agir(r.erreur); else { vue.mai = 'dom'; agir(''); montrer(`<h2>Les nouveaux maillots</h2><div class="sortie-k">${tenue(monG().kit.dom, 96)}${tenue(monG().kit.ext, 96)}</div><p><b>${r.note} sur 100.</b> ${r.note >= 60 ? 'La présentation est réussie.' : r.note >= 40 ? 'Les réactions sont partagées.' : 'La présentation déçoit.'}</p>${listeEffets(r.ef)}`); } } else return false;
  return true;
}
const PAGES = { reserve: pageReserve, parcours: pageParcours, maillots: pageMaillots, reglement: pageReglement, stages: pageStages, selections: pageSelections, musee: pageMusee, agents: pageAgents, equipe: pageEquipe, medias: pageMedias, rumeurs: pageRumeurs, avant: pageAvant, rapport: pageRapport, medical: pageMedical, vacances: pageVacances, accueil: pageAccueil, messages: pageMessages, match: pageMatch, effectif: pageEffectif, dynamique: pageDynamique, jeunes: pageJeunes, tactique: pageTactique, entrainement: pageEntrainement, marche: pageMarche, offres: pageOffres, suivis: pageSuivis, mouvements: pageMouvements, direction: pageDirection, finances: pageFinances, staff: pageStaff, infra: pageInfra, calendrier: pageCalendrier, champ: pageComps, comp: pageComp, europe: pageComp, joueurs: pageJoueurs, parties: pageParties, plan: pagePlan, trophees: pageTrophees, carriere: pageCarriere };

/* ----- Actions ----- */
// Applique une action de gestion : enregistre, redessine, puis affiche la réponse.
function agir(texte, bon = '') { vue.triche = null; sauver(); redessiner(); if (texte || bon) dire(texte || bon); }
document.addEventListener('click', async ev => {
  const t = ev.target.closest('button,.voile') || (ev.target.closest('select,input,label,a,summary') ? null : ev.target.closest('tbody tr')?.querySelector('.joueur[data-fiche]')); if (!t || t.disabled) return; const d = t.dataset;
  if (EL?.clic(t)) return;
  if (!etat) return clicAccueil(t);
  const cid = monClub(), g = monG();
  if (d.main) { moi = +d.main; vue.comp = vue.club = vue.journee = null; scrollTo(0, 0); return dessiner(); }
  if ('plusvite' in d) { course.pas = 60; return; }
  if ('stopjours' in d) { if (course) arriver(''); return; }
  if (course) return;
  if (boutonSelection(d) || boutonStage(d) || boutonRegle(d) || boutonMaillot(d)) return;
  if (d.musee) { vue.musee = d.musee; if (!d.page) { scrollTo(0, 0); return dessiner(); } }
  if (d.mutitre) { vue.mutitre = d.mutitre; return redessiner(); }
  if (d.mutri) { vue.mutri = d.mutri; return redessiner(); }
  if ('legende' in d) return ouvrirLegende();
  if (d.introniser) { const r = Mus.introniser(etat, cid, d.introniser); if (r.erreur) return dire(r.erreur); sauver(); redessiner(); return ouvrirLegende(r); }
  if (d.page) { if (fen.open) fen.close(); if (d.vers) { const [k, v] = d.vers.split(':'); vue[k] = v; } aller(d.page); vue.sens = 1; dessiner(); return d.page === 'match' && etat.termine ? feter() : undefined; }
  if (d.section) { if (fen.open) fen.close(); if (menuOuvert === d.section) menuOuvert = false; else if (d.section === 'accueil' && page !== 'accueil') aller('accueil'); else menuOuvert = d.section; return dessiner(); }
  if ('pager' in d) { const z = t.getBoundingClientRect(); return changerEcran(ev.clientX && ev.clientX < z.left + z.width / 2 ? -1 : 1); }
  if ('menu' in d) { menuOuvert = menuOuvert ? false : rubrique()?.[0] || 'accueil'; dessiner(); if (menuOuvert) $('.volet-menu .choisi button').focus({ preventScroll: true }); return; }
  if (d.monbudget) { vue.filtre.prix = vue.filtre.prix === d.monbudget ? '' : d.monbudget; return redessiner(); }
  if ('jeunesespoirs' in d) { Object.assign(vue.filtre, { agemin: '', age: '21', note: '', pot: '82' }); vue.triMarche = 'pot'; vue.sens = 1; return redessiner(); }
  if ('effacefiltre' in d) { vue.filtre = { ...FILTRE_VIDE }; return redessiner(); }
  if (d.volet) { const [k, v] = d.volet.split(':'); vue[k] = v; return redessiner(); }
  if (d.viser) { const [k, v] = d.viser.split(':'); changerCompo(n => { n.consignes[k] = +v; }); return dire(`${Moteur.CONSIGNES[k].nom} : ${Moteur.CONSIGNES[k].choix[v][0].toLowerCase()}.`); }
  if (d.plan) { const p = M.rapport.planConseille(etat, cid, d.plan); changerCompo(n => { n.tactique = p.tactique; n.consignes = { ...p.consignes }; }); return dire(`Plan de l’adjoint : ${TACTIQUES[p.tactique].nom.toLowerCase()}${Object.keys(p.consignes).length ? ', ' + Object.entries(p.consignes).map(([k, v]) => `${Moteur.CONSIGNES[k].nom.toLowerCase()} ${Moteur.CONSIGNES[k].choix[v][0].toLowerCase()}`).join(', ') : ''}.`); }
  if ('prendreonze' in d) { const o = M.meilleurOnze(etat, cid, M.composition(etat, cid).formation); changerCompo(n => { n.onze = o; }); return dire('Ton équipe suit l’avis de l’adjoint.'); }
  if (d.revenir) { vue.retour = d.revenir; return redessiner(); }
  if ('partir' in d) return EL?.actif() ? dire('En ligne, les vacances ne marchent pas. La partie t’attend.') : partir();
  if ('budgets' in d) return budgets();
  if (d.causer) return causer(d.causer, d.sujet || null, null, t.closest('.fiche') ? 'fiche' : t.closest('.clan-f') ? 'clan' : t.closest('.causerie') ? undefined : '');
  if (d.sujet) return causer(vue.causer.id, d.sujet);
  if (d.tonalite) { const v = vue.causer, r = G.discussions.parler(etat, cid, v.id, v.sujet, d.tonalite); if (r.erreur) return dire(r.erreur); sauver(); redessiner(); return causer(v.id, v.sujet, r); }
  if ('causefin' in d) { const v = vue.causer; vue.causer = null; return d.causefin && v?.retour === 'fiche' ? fiche(v.id) : d.causefin && v?.retour === 'clan' ? ouvrirClan(v.id) : fen.close(); }
  if (d.lirepost) { const p = Med.espace(etat, cid).l.find(p => p.n === +d.lirepost); vue.reseau = 'fil'; vue.filmed = ''; vue.plusfil = 45; vue.rep = p && Med.ouvert(etat, p) ? String(p.n) : ''; aller('medias'); dessiner(); $('#post-' + d.lirepost)?.scrollIntoView({ block: 'center' }); return; }
  if (d.mediadjoint) { const r = Med.confier(etat, cid, +d.mediadjoint); vue.rep = ''; return agir(r.erreur || ''); }
  if ('mediatout' in d) { const n = Med.confierTout(etat, cid); vue.rep = ''; return agir(n > 1 ? `Ton adjoint a répondu à ${n} messages.` : 'Ton adjoint a répondu.'); }
  if (d.repmedias) { vue.rep = ''; if (d.repmedias === 'moi') { delete g.repmedias; return agir('Tu reprends la main sur les messages.'); } g.repmedias = 'adjoint'; Med.confierTout(etat, cid); return agir('Ton adjoint répond maintenant aux messages.'); }
  if (d.media) { const r = Med.repondre(etat, cid, +d.media, d.cle); vue.rep = ''; return agir(r.erreur || ''); }
  if (d.aimer) { const r = Med.aimer(etat, cid, +d.aimer); return agir(r); }
  if (d.equipe) { vue.eq = { cid, k: d.equipe }; return redessiner(); }
  if ('eqretour' in d) { vue.eq = vue.eq?.c ? { cid, k: 'priorite' } : null; return redessiner(); }
  if (d.capcomp) { vue.eq = { cid, k: 'priorite', c: d.capcomp }; return redessiner(); }
  if (d.envoyer || d.capfixer) { const r = d.envoyer ? Ves.ecrire(etat, cid, vue.eq.k, d.envoyer) : Ves.fixerCap(etat, cid, +d.capfixer ? vue.eq.c : '', +d.capfixer); if (r.erreur) return dire(r.erreur); vue.eq = null; vue.anim = r.n; agir(''); if (innerWidth <= 680) scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (d.repondre) { const n = +d.repondre, mes = g.messages.find(m => m.n === n); if (mes?.agent) { const q = Agt.repondre(etat, cid, n, d.cle); agir(q.erreur || ''); return q.ouvre && ouvrirNego(q.ouvre); } const r = mes?.clan ? Cla.regler(etat, cid, n, d.cle) : mes?.regle ? Amd.regler(etat, cid, n, d.cle) : G.discussions.repondre(etat, cid, n, d.cle); return agir(r.erreur || ''); }
  if (d.clan) return ouvrirClan(d.clan);
  if (d.service) { const r = Cla.demander(etat, cid, d.chef, d.service); if (r.erreur) return dire(r.erreur); sauver(); redessiner(); return ouvrirClan(d.chef, r); }
  if (d.confier) { const j = d.j || $('#confie').value, r = Cla.confier(etat, cid, j, d.confier); if (r.erreur) return dire(r.erreur); agir('', r.texte); return d.j ? fiche(j) : ouvrirClan(d.confier); }
  if (d.reprendre) { Cla.reprendre(etat, cid, d.reprendre); agir(''); return ouvrirClan(d.chef); }
  if (d.parrain) return ouvrirParrain(d.parrain);
  if ('capitaine' in d) { vue.cand = null; return ouvrirCapitaine(); }
  if (d.candidat) { vue.cand = d.candidat; return ouvrirCapitaine(); }
  if (d.brassard || 'voter' in d) { const r = d.brassard ? Cla.nommer(etat, cid, d.brassard) : Cla.elire(etat, cid); if (r.erreur) return dire(r.erreur); sauver(); redessiner(); return ouvrirCapitaine(r); }
  if ('retour' in d) { aller(passe.pop() || 'accueil', true); return dessiner(); }
  if ('aide' in d) return montrer(Gui.sommaire(page, EL?.actif() ? EL.aide(AIDE) : AIDE));
  if (Gui.clic(d)) return;
  if ('credits' in d) return montrer(pageCredits());
  if (d.comp) { if (fen.open) fen.close(); vue.comp = d.comp; vue.journee = vue.tour = vue.ctab = null; aller('comp'); return dessiner(); }
  if (d.ctab) { vue.ctab = d.ctab; return redessiner(); }
  if (d.tour) { vue.tour = +d.tour; return redessiner(); }
  if (d.mois) { vue.mois = +d.mois; return redessiner(); }
  if (d.tac) { vue.tac = d.tac; vue.choix = null; return redessiner(); }
  if ('annuler' in d) { vue.choix = null; return redessiner(); }
  if (d.formation) { vue.choix = null; return changerCompo((n, co) => { const a = FORMATIONS[co.formation].join(), b = FORMATIONS[d.formation].join(); n.formation = d.formation; if (a !== b) { n.onze = null; n.roles = []; } }); }
  if (d.lieu) { vue.lieu = d.lieu; return redessiner(); }
  if (d.portee) { vue.portee = d.portee; return redessiner(); }
  if (d.sensmvt) { vue.sensMvt = d.sensmvt; return redessiner(); }
  if ('actions' in d) { vue.menu = !vue.menu; return fiche(vue.fiche, vue.onglet); }
  if (d.onglet) { if (t.closest('.menuactions')) vue.menu = false; fiche(vue.fiche, d.onglet); if (innerWidth <= 680 && !t.closest('.onglets')) $('#fichepan').scrollIntoView(); return; }
  if (d.basculer) { agir(G.basculer(etat, cid, d.id, d.basculer)); return fiche(d.id, vue.onglet); }
  if (d.numero) { const r = G.numeroter(etat, cid, vue.fiche, +d.numero); agir(r, `${M.joueur(etat, vue.fiche).nom} portera le ${d.numero}.`); return fiche(vue.fiche, r ? 'numero' : 'profil'); }
  if (d.libererjoueur) { const n = M.joueur(etat, d.libererjoueur).nom, r = G.liberer(etat, cid, d.libererjoueur); if (r) return dire(r); fen.close(); return agir('', n + ' a quitté le club.'); }
  if (d.contre !== undefined) { vue.contre = d.contre || null; return fiche(vue.fiche, 'comparer'); }
  if (d.jeter) { g.messages = g.messages.filter(m => m.n !== +d.jeter); vue.msg = null; return agir(); }
  if ('defile' in d) { poser('jours', lire('jours') === '0' ? null : '0'); return redessiner(); }
  if (d.vedette) { vue.vedette = +d.vedette; return redessiner(); }
  if ('galasuite' in d) return gala && avancerGala();
  if ('galapasser' in d) return gala && passerGala();
  if ('galarevoir' in d) return gala && revoirBut();
  if ('essai' in d) return ouvrirGala(etapesGala({ saison: etat.saison, essai: 1, trophees: K.nommes(etat) }));
  if (d.gala) { const p = etat.palmares.find(p => p.saison === +d.gala); return p?.trophees && ouvrirGala(etapesGala(p)); }
  if (d.voirbut) { const [s, i] = d.voirbut.split(':').map(Number), but = (s ? etat.palmares.find(p => p.saison === s)?.trophees.but : K.nommes(etat).but)?.[i]; return but && ouvrirGala([{ type: 'rejeu', but }]); }
  if (d.tirage) { const [c, n] = d.tirage.split(','); return montrerTirage(c, +n); }
  if (d.trait) { if (K.ameliorer(etat, coach(), d.trait)) agir('', K.TRAITS[d.trait][0] + ' : une qualité de plus.'); return; }
  if (d.placePlan) { vue.place = +d.placePlan; return redessiner(); }
  if (d.triplan) { vue.triPlan = d.triplan; return redessiner(); }
  if ('remplirplan' in d) { K.remplirPlan(etat, cid, g.plan.f); return agir(); }
  if ('theme' in d) { const v = document.documentElement.dataset.fond === 'clair' ? null : 'clair'; poser('fond', v); fond(); return redessiner(); }
  if (d.message) { lireMessage(+d.message); sauver(); if (page !== 'messages') { vue.typeMsg = ''; aller('messages'); return dessiner(); } redessiner(); if (innerWidth <= 680) $('.lecture').scrollIntoView(); return; }
  if ('toutlu' in d) { for (const m of g.messages) m.lu = 1; return agir(); }
  if (parole) { if (d.dire) return direAuVestiaire(d.dire); if ('direadjoint' in d) return direAuVestiaire('', true); if ('direlaisser' in d) { G.etatClub(etat, parole.m[parole.file[0]].club).causeries = 'adjoint'; return suiteParole('suite'); } if ('direpasser' in d) return suiteParole(); if ('direbanc' in d) return suiteParole('banc'); if ('diresuite' in d) return suiteParole('suite'); return; }
  if ('voiroffre' in d) return ouvrirOffre();
  if ('derby' in d) return ouvrirDerby();
  if ('prime' in d) { if (!d.prime) return ouvrirPrime(); const r = Prm.promettre(etat, cid, +d.prime); if (r.erreur) { fen.close(); return dire(r.erreur); } sauver(); redessiner(); return ouvrirPrime(r); }
  if ('primebut' in d) { if (!d.primebut) return ouvrirPrimeBut(); const [k, n] = d.primebut.split(':'), r = Prm.promettreBut(etat, cid, k, +n); if (r.erreur) { fen.close(); return dire(r.erreur); } sauver(); redessiner(); return ouvrirPrimeBut(r); }
  if (d.primeretirer) { if (!d.sur) { t.dataset.sur = 1; t.textContent = 'Confirmer'; return; } return agir(Prm.retirer(etat, cid, d.primeretirer)); }
  if (d.modeprimes) { if (d.modeprimes === 'moi') delete g.modePrimes; else g.modePrimes = d.modeprimes; return agir(''); }
  if (d.prepa) { const r = Der.preparer(etat, cid, d.prepa); if (r.erreur) { fen.close(); return dire(r.erreur); } sauver(); redessiner(); return ouvrirDerby(r); }
  if ('offrenon' in d) { const r = Emp.refuser(etat, coach()); fen.close(); return agir(r); }
  if ('geste' in d) { const r = Emp.negocier(etat, coach()); if (r.ok) { fen.close(); return agir(r.texte); } sauver(); redessiner(); return ouvrirOffre(r.texte); }
  if (d.futurclub) { vue.futur = d.futurclub; return dessinerRenvoi(); }
  if ('grace' in d) { Emp.gracier(etat, coach()); fen.close(); return agir('Tu gardes ton poste.'); }
  if (d.signer) { if (!coach().renvoi && !d.sur) { t.dataset.sur = 1; t.textContent = 'Confirmer le départ'; return; } return signer(d.signer); }
  if (d.renvois) { Emp.autoriser(etat, d.renvois === '1'); return agir(d.renvois === '1' ? '' : 'La direction ne peut plus te renvoyer.'); }
  if (d.choisir) { const [i, k] = d.choisir.split(':'); (vue.futurs ||= {})[i] = k; if (EL?.actif()) EL.choix(k); return redessiner(); }
  if (conf) { if (d.repconf) { Pr.repondre(etat, conf.p, +d.repconf); return dessinerConf(); } if ('confadjoint' in d) { Pr.deleguer(etat, conf.p); return dessinerConf(); } if ('confquitter' in d) fermerConf(); return; }
  if ('conf' in d || 'confenvoi' in d) { const p = Pr.preparer(etat, Pr.avant(etat, cid, M.aJouer(etat).find(x => x.ligne.includes(cid)))); if ('conf' in d) return ouvrirConf(p, () => agir('')); return agir(`${Pr.deleguer(etat, p).par} a répondu aux journalistes.`); }
  if (d.conferences) { if (d.conferences === 'moi') delete g.conferences; else g.conferences = d.conferences; return agir(''); }
  if (d.causeries) { if (d.causeries === 'moi') delete g.causeries; else g.causeries = d.causeries; return agir(); }
  if ('jouer' in d) return lancerDirect();
  if ('vite' in d) { const x = M.aJouer(etat).find(x => x.ligne.includes(cid)); confsAdjoint(x); const m = M.commencer(etat, x); for (const c of cotesHumains(m)) if (Ves.mode(etat, m[c].club) !== 'non') Ves.parler(etat, m, c, 'avant', '', true); menerAuBout(m)('apres'); confsApres(m); const s = `${M.club(x.ligne[0]).nom} ${m.dom.buts} - ${m.ext.buts} ${M.club(x.ligne[1]).nom}`, p = Prm.promise(etat, cid); finDirect(m, x); return dire(s + (p && g.pderniere?.r > 0 ? `. Prime payée : ${eurN(p.k)}.` : '')); }
  if ('suite' in d) return lancerJours();
  if ('saison' in d) { const n = etat.entraineurs.map((_, i) => futurDe(i)); if (new Set(n).size !== n.length) return dire('Deux entraîneurs ne peuvent pas prendre le même club.'); const l = etat.entraineurs.find((e, i) => e.limoge && n[i] === e.limoge); if (l) return dire(l.nom + ' doit choisir un autre club.'); M.saisonSuivante(etat, n); derniers = null; page = 'accueil'; vue.comp = vue.club = vue.journee = vue.tour = vue.futurs = null; sauver(); scrollTo(0, 0); return dessiner(); }
  if (direct) {
    const m = direct.m;
    if (d.vue) { direct.vue = d.vue; if (d.vue === 'tactique' && !direct.finVu && !direct.duel) direct.pause = true; majDirect(); }
    if ('pause' in d) { direct.pause = !direct.pause; if (!direct.pause) direct.vue = 'match'; majDirect(); }
    if (d.vitesse) { direct.vitesse = +d.vitesse; majDirect(); }
    if ('actions3d' in d) { poser('actions3d', veut3d() ? '0' : '1'); mettre3d(); majDirect(); dire(veut3d() ? 'Les occasions, coups francs et penaltys passent en 3D.' : 'Les actions restent vues du dessus.'); }
    if (d.mode) { direct.mode = d.mode; if (!direct.duel) poser('mode2d', d.mode); majDirect(); }
    if ('boutfin' in d) { menerAuBout(m); direct.t2d.scene = direct.t2d.fete = null; direct.file = []; direct.vus = [...direct.vus.filter(e => e.type === 'texte'), ...m.evenements].sort((a, b) => a.min - b.min); direct.score = [m.dom.buts, m.ext.buts]; direct.pause = false; direct.finVu = true; direct.vue = 'apercu'; photoStats(); majDirect(); }
    if ('fini' in d && direct.x.selection) return finSelection(m, direct.x);
    if ('fini' in d && direct.x.amical) return interviews(m, () => finAmical(m, direct.x));
    if ('fini' in d && direct.duel) return causeries(m, 'apres', () => { EL.noterInterviews(); M.terminer(etat, direct.x, m); direct.duel.tension.appliquer(); cancelAnimationFrame(direct.image); direct = null; aller('accueil', true); dessiner(); EL.finDuel(); });
    if ('fini' in d) return causeries(m, 'apres', () => interviews(m, () => confsApres(m, () => finDirect(m, direct.x))));
    if (d.parlermi) { parole = { m, moment: 'mi', file: [d.parlermi], fin: direct.duel ? v => { direct.vue = v === 'banc' ? 'tactique' : 'apercu'; majDirect(); banc(); } : reprise }; return dessinerParole(); }
    if (d.ongletdirect) { direct.onglet = d.ongletdirect; banc(); }
    if (d.sortir) { const k = 'sort' + d.cote, a = direct[k], e = direct['entre' + d.cote]; if (e) return changerDirect(d.cote, d.sortir, e); if (a && a !== d.sortir) return echangerDirect(d.cote, a, d.sortir); direct[k] = a ? null : d.sortir; if (!a) direct.onglet = 'joueurs'; banc(); }
    if (d.entrer) { const so = direct['sort' + d.cote], k = 'entre' + d.cote; if (so) return changerDirect(d.cote, so, d.entrer); direct[k] = direct[k] === d.entrer ? null : d.entrer; banc(); }
    if (d.ton && direct.duel) { direct.dit[periode(m) + d.cote] = 'Ton message part vers les joueurs.'; agirDuel({ a: 'cri', ton: d.ton }); return banc(); }
    if (d.ton) { const r = Ves.parler(etat, m, d.cote, 'cri', d.ton), t = `« ${r.phrase} » ${r.texte}`; direct.dit[periode(m) + d.cote] = t; reveler({ min: m.minute, type: 'texte', texte: t }); majDirect(); banc(); dire(r.effets[0][1]); }
    if (d.consignedirect && direct.duel) return agirDuel({ a: 'consigne', k: d.consignedirect, v: +d.v });
    if (d.adjointduel) { agirDuel({ a: 'adjoint', v: +d.adjointduel }); return; }
    if (d.consignedirect) { M.changerConsigne(etat, m, d.cote, d.consignedirect, +d.v); banc(); }
    return;
  }
  if ('fermer' in d) return fen.close();
  if (d.place) { const i = +d.place, a = vue.choix; vue.tac = 'equipe'; if (a == null || a === i) { vue.choix = a === i ? null : i; redessiner(); if (innerWidth <= 900 && innerHeight > innerWidth && vue.choix != null) $('.cotedroit').scrollIntoView(); return; } vue.choix = null; return changerCompo((n, co) => { const o = co.onze.slice(); [o[a], o[i]] = [o[i], o[a]]; n.onze = o; }); }
  if (d.mettre) { vue.choix = null; return changerCompo((n, co) => { const o = co.onze.slice(); o[+d.i] = d.mettre; n.onze = o; }); }
  if (d.consigne) return changerCompo(n => { n.consignes[d.consigne] = +d.v; });
  if ('auto' in d) return changerCompo(n => { n.onze = null; });
  if (d.tri) { const c = page === 'marche' ? 'triMarche' : 'tri'; if (vue[c] === d.tri) vue.sens = -(vue.sens || 1); else { vue[c] = d.tri; vue.sens = 1; } return redessiner(); }
  if (d.fiche) return fiche(d.fiche);
  // Gestion
  if ('reunion' in d) return agir(G.reunion(etat, cid));
  if (d.programme) { g.semaine = Gestion.PROGRAMMES[d.programme][1].slice(); return agir(); }
  if (d.aligner) { const y = g.jeunes.find(y => y.n === +d.aligner), r = G.promouvoir(etat, cid, +d.aligner); if (r) return dire(r); vue.choix = null; changerCompo((n, co) => { const o = co.onze.slice(); o[+d.i] = cid + '/espoir-' + d.aligner; n.onze = o; }); return dire(`${y.nom} signe pro et entre dans l’équipe.`); }
  if (d.promouvoir) return agir(G.promouvoir(etat, cid, +d.promouvoir), 'Il rejoint l’équipe première.');
  if (d.liberer) { if (!d.sur) { t.dataset.sur = 1; t.textContent = 'Confirmer'; return; } g.jeunes = g.jeunes.filter(y => y.n !== +d.liberer); return agir('', 'Il quitte le centre de formation.'); }
  if (d.engager) return agir(G.engager(etat, cid, d.engager, +d.i), 'Nouveau membre du staff engagé.');
  if (d.construire) return agir(G.construire(etat, cid, d.construire, +(d.n || 0)), 'Les travaux commencent.');
  if ('budget' in d) { agir(G.demanderBudget(etat, cid)); return fen.open && budgets(); }
  if (d.sponsor) { g.sponsor = g.offresSponsor.find(o => o.k === d.sponsor); g.offresSponsor = []; return agir('', 'Partenaire signé pour la saison.'); }
  if (d.accepter) { const o = g.offres[+d.accepter]; return agir(G.accepterOffre(etat, cid, o.id, o.club, !!o.pret), o.pret ? 'Prêt conclu.' : 'Transfert conclu.'); }
  if (d.refuser) { g.offres.splice(+d.refuser, 1); return agir('', 'Offre refusée.'); }
  if (d.negocier) return agir(G.negocier(etat, cid, +d.negocier));
  if (d.offrir) { const r = G.accordClub(etat, cid, d.offrir, prixVu(d.offrir), 'clause' in d); if (r.ok) { vue.offre = null; agir(r.texte); return ouvrirNego(d.offrir); } vue.offre = { id: d.offrir, prix: r.contre || prixVu(d.offrir), dit: r.texte }; return fiche(d.offrir, 'actions'); }
  if (d.prix) { const j = M.joueur(etat, vue.fiche), p = prixVu(j.id); vue.offre = { id: j.id, prix: Math.max(0, p + d.prix * Agt.palier(G.valeur(j) * .04)) }; return fiche(j.id, 'actions'); }
  if (d.nego || d.negoadj) return ouvrirNego(d.nego || d.negoadj, !!d.negoadj);
  if (d.pas) { const [k, s] = d.pas.split(':'), y = $('.nego-g').scrollTop; vue.nego.x = Agt.pas(Agt.table(etat, cid, vue.nego.id), vue.nego.x, k, +s); dessinerNego(); $('.nego-g').scrollTop = y; return $(`[data-pas="${d.pas}"]`)?.focus({ preventScroll: true }); }
  if ('negomoi' in d) { vue.nego.adj = null; return dessinerNego(); }
  if ('negofin' in d) { const { id } = vue.nego, j = M.joueur(etat, id); vue.nego = null; return j ? fiche(id, 'contrat') : fen.close(); }
  if ('negosigner' in d || 'negoaccepter' in d) { const { id, x, adj } = vue.nego, r = 'negoaccepter' in d ? Agt.accepter(etat, cid, id) : Agt.proposer(etat, cid, id, adj || x); if (r.erreur) return dire(r.erreur); if (r.signe || r.rompu) return finNego(r); sauver(); return dessinerNego(); }
  if ('clausepartir' in d) { agir(Agt.laisser(etat, cid), 'Il quitte le club.'); return; }
  const simple = { emprunter: () => G.emprunter(etat, cid, d.emprunter, +$('#e-part').value), option: () => G.leverOption(etat, cid, d.option), observer: () => G.observer(etat, cid, d.observer) };
  const bons = { emprunter: 'Il arrive en prêt.', option: 'Il reste au club.', observer: 'Un recruteur part l’observer.' };
  for (const k in simple) if (d[k]) { const r = simple[k](); if (r) return dire(r); agir('', bons[k]); fiche(d[k], k === 'observer' ? vue.onglet : 'contrat'); return; }
  if (d.vendre) { const r = G.mettreEnVente(etat, cid, d.vendre, !g.vente[d.vendre]); agir(r, 'Il n’est plus sur la liste des transferts.'); return fiche(d.vendre, vue.onglet); }
  if (d.suivre) { const i = g.suivis.indexOf(d.suivre); i < 0 ? g.suivis.push(d.suivre) : g.suivis.splice(i, 1); agir('', i < 0 ? 'Ajouté à ta liste.' : 'Retiré de ta liste.'); return fiche(d.suivre, vue.onglet); }
  if (d.photo) { const f = $('#photo').files[0], a = mesPhotos.get(d.photo); if (!f && !a) return dire('Choisis d’abord une image.'); try { garderPhoto(d.photo, { fichier: f ? await reduire(f) : a.fichier, auteur: $('#auteur').value.trim(), licence: $('#licence').value.trim() }); fen.close(); redessiner(); } catch { dire('Cette image ne peut pas être lue. Essaie un fichier JPEG ou PNG.'); } return; }
  if (d.sansphoto) { garderPhoto(d.sansphoto, null); fen.close(); return redessiner(); }
  if (d.j) { vue.journee = +d.j; return redessiner(); }
  if ('exporter' in d) return exporter();
  if ('accueil' in d) { if (EL?.actif()) EL.quitter(); poser('active', null); return accueil(); }
  if ('supprimer' in d) { if (d.sur) { poser('partie-' + emplacement, null); poser('active', null); return accueil(); } t.dataset.sur = 1; t.textContent = 'Toucher encore pour supprimer'; }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (!etat) { if (t.id === 'champ') { brouillon.champ = t.value; accueil('nouvelle'); } return; }
  if (direct?.duel) { if (t.dataset.formdirect) agirDuel({ a: 'formation', f: t.value }); if (t.dataset.tactique) agirDuel({ a: 'tactique', v: t.value }); return; }
  if (direct) { const c = t.dataset.formdirect; if (c) { M.changerFormation(etat, direct.m, c, t.value); direct['sort' + c] = null; direct.t2d.placer(equipes2d(direct.m)); banc(); dire('Nouvelle formation : ' + t.value + '.'); } if (t.dataset.tactique) M.changerTactique(etat, direct.m, t.dataset.tactique, t.value); return; }
  const g = monG(), d = t.dataset;
  if ('futur' in d) { (vue.futurs ||= {})[t.id.slice(5)] = t.value; if (EL?.actif()) EL.choix(t.value); return redessiner(); }
  if (t.id === 'moi') { moi = +t.value; vue.comp = vue.club = vue.journee = null; return dessiner(); }
  if (t.id === 'vcomp') { vue.comp = t.value; vue.journee = vue.tour = null; page = 'comp'; return dessiner(); }
  if (t.id === 'selcomp') { vue.selcomp = t.value; return redessiner(); }
  if (t.dataset.regle) { Amd.changer(etat, monClub(), { [t.dataset.regle]: +t.value }); return agir(''); }
  if (t.dataset.stadv) { vue.stage.n[+t.dataset.stadv] = t.value || null; return redessiner(); }
  if (t.id === 'stageadj') { const r = Sta.deleguer(etat, monClub(), t.checked); return agir(r.erreur, t.checked ? 'Ton adjoint s’occupe des stages.' : 'Tu prépares les stages toi-même.'); }
  if (t.id === 'selforme' || t.id === 'selstyle') { const id = Sel.id(coach().pays), co = M.composition(etat, id), c = etat.compos[id] = { formation: co.formation, tactique: co.tactique, ...(etat.compos[id] || {}) }; if (t.id === 'selstyle') c.tactique = t.value; else { c.formation = t.value; c.onze = null; vue.selj = null; } return agir('Tactique modifiée.'); }
  if (t.id === 'muonze') { vue.muonze = +t.value; return redessiner(); }
  if (t.id === 'typemsg') { vue.typeMsg = t.value; vue.msg = null; return dessiner(); }
  if (d.roleposte) return changerCompo(n => { n.roles[+d.roleposte] = t.value || null; });
  if (t.id === 'tactique') return changerCompo(n => { n.tactique = t.value; });
  if (t.id === 'vclub') { vue.club = t.value; vue.recherche = ''; return dessiner(); }
  if (t.id === 'tireur') { g.tireur = t.value; return agir(); }
  if (t.id === 'autrecap') { vue.cand = t.value || null; return ouvrirCapitaine(); }
  if (t.id === 'vieclans') { if (t.checked) g.vieclans = 'capitaine'; else delete g.vieclans; return agir('', t.checked ? 'Ton capitaine s’en occupe.' : 'Tu décides de tout.'); }
  if (t.id === 'fplan') { K.remplirPlan(etat, monClub(), t.value); vue.place = 0; return agir(); }
  if (t.dataset.plan) { const p = g.plan.p, q = +t.dataset.plan, i = Math.min(vue.place ?? 0, 10); if (t.value) for (const c of p) c.forEach((x, n) => { if (x === t.value) c[n] = null; }); p[i][q] = t.value || null; return agir(); }
  if (t.dataset.conge) { K.conges(etat, monClub())[t.dataset.conge] = t.checked ? 1 : 0; return agir(); }
  if (t.id === 'delegue') { g.delegue = { contrats: t.checked }; return agir(); }
  if (t.id === 'prime') { g.prime = +t.value; return agir(); }
  if (t.id === 'billet') { g.billet = +t.value; return agir(); }
  if (d.jour) { g.semaine[+d.jour] = t.value; return agir(); }
  if (d.axe) { if (t.value) g.indiv[d.axe] = t.value; else delete g.indiv[d.axe]; return agir(); }
  if (d.filtre) { vue.filtre[d.filtre] = t.value; redessiner(); $(`[data-filtre="${d.filtre}"]`)?.focus({ preventScroll: true }); }
});
/* ----- Glisser le doigt sur le côté : écran suivant ou précédent de la rubrique ----- */
const COUCHE = '(max-height:500px) and (min-width:560px)'; let doigt = null;
const defileCote = e => { for (; e && e !== app; e = e.parentElement) if (e.scrollWidth > e.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true; return false; };
document.addEventListener('touchstart', ev => { const t = ev.touches[0], e = ev.target; doigt = ev.touches.length === 1 && etat && !direct && !course && !fen.open && !menuOuvert && !e.closest('.compo,.rail,input,select') && e.closest('.jeu') && !defileCote(e) ? { x: t.clientX, y: t.clientY, t: ev.timeStamp } : null; }, { passive: true });
document.addEventListener('touchend', ev => { const d = doigt, t = ev.changedTouches[0]; doigt = null; if (!d) return; const x = t.clientX - d.x, y = t.clientY - d.y; if (Math.abs(x) > 70 && Math.abs(y) < Math.abs(x) * .4 && ev.timeStamp - d.t < 700) { finGlisse = performance.now(); changerEcran(x < 0 ? 1 : -1); } }, { passive: true });
/* ----- Glisser une carte de joueur sur une autre ----- */
let glisse = null, finGlisse = 0;
const cible = (x, y) => { const c = document.elementFromPoint(x, y)?.closest('.compo .cj'); return c && c !== glisse?.t ? c : null; };
document.addEventListener('pointerdown', ev => { const t = ev.target.closest?.('.compo [data-glisse]'); if (glisse || !t || t.disabled || ev.button) return; glisse = { t, id: ev.pointerId, x: ev.clientX, y: ev.clientY }; });
document.addEventListener('pointermove', ev => {
  const G0 = glisse; if (!G0 || ev.pointerId !== G0.id) return; const dx = ev.clientX - G0.x, dy = ev.clientY - G0.y;
  if (!G0.f) { if (Math.hypot(dx, dy) < 9) return; const r = G0.t.getBoundingClientRect(); G0.f = G0.t.cloneNode(true); G0.f.className = 'cj fantome'; G0.f.removeAttribute('data-glisse'); G0.f.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; document.body.append(G0.f); G0.t.classList.add('part'); }
  G0.f.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`; const c = cible(ev.clientX, ev.clientY); if (c !== G0.c) { G0.c?.classList.remove('survol'); c?.classList.add('survol'); G0.c = c; }
});
const lacher = (ev, ok) => {
  const g = glisse; if (!g || ev.pointerId !== g.id) return; if (g.f) { g.c?.classList.remove('survol'); g.c = ok ? cible(ev.clientX, ev.clientY) : null; } glisse = null; if (!g.f) return; g.f.remove(); g.t.classList.remove('part'); finGlisse = performance.now(); if (!g.c || !g.t.isConnected) return;
  const a = g.t.dataset, b = g.c.dataset;
  if (direct) { if (a.cote !== b.cote) return; if (a.sortir && b.sortir) echangerDirect(a.cote, a.sortir, b.sortir); else if (a.sortir && b.entrer || a.entrer && b.sortir) changerDirect(a.cote, a.sortir || b.sortir, a.entrer || b.entrer); return; }
  if (a.place === undefined && b.place === undefined) return; vue.choix = null;
  if (a.place !== undefined && b.place !== undefined) return changerCompo((n, co) => { const o = co.onze.slice(), i = +a.place, k = +b.place; [o[i], o[k]] = [o[k], o[i]]; n.onze = o; });
  const place = +(a.place ?? b.place), id = a.place === undefined ? a.glisse : b.glisse; if (!id) return dire('Ce joueur n’est pas disponible.'); changerCompo((n, co) => { const o = co.onze.slice(); o[place] = id; n.onze = o; }); dire(`${M.joueur(etat, id).nom} entre dans l’équipe.`);
};
document.addEventListener('pointerup', ev => lacher(ev, true)); document.addEventListener('pointercancel', ev => lacher(ev, false));
document.addEventListener('click', ev => { if (performance.now() - finGlisse < 80) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
let attente; document.addEventListener('input', ev => {
  const t = ev.target; if (t.dataset.nom) brouillon.noms[+t.dataset.nom] = t.value;
  if (t.id === 'billet') { $('#prixbillet').textContent = t.value + ' €'; }
  const champ = t.id === 'cherche' ? v => vue.recherche = v : t.dataset.libre ? v => vue.filtre[t.dataset.libre] = v : null;
  if (champ) { champ(t.value); clearTimeout(attente); attente = setTimeout(() => { redessiner(); const c = $('#' + t.id); if (c) { c.focus({ preventScroll: true }); c.setSelectionRange(c.value.length, c.value.length); } }, 250); }
});
const fond = () => { lire('fond') ? document.documentElement.dataset.fond = 'clair' : delete document.documentElement.dataset.fond; };
fond();
// Ce que la carrière en ligne utilise de cet écran.
EL = globalThis.EnLigne?.brancher({ M, K, h, app, fen, LIGUES, lire, poser, dire, icone, maillot, montrer, dessiner, caleFond, monClub, Ves, duelEnCours: () => direct?.duel, direct: () => direct, etat: () => etat, futur: () => futurDe(moi),
  occupe: () => !!(direct || gala || parole || conf || course || fen.open && !$('.el-f', fen)), enMatch: () => !!(direct || parole || conf), duel: (x, canal) => { Gui.fermer(); if (fen.open) fen.close(); lancerDirect(canal); },
  aller: p => { aller(p); dessiner(); }, accueil: () => { poser('active', null); accueil(); }, fermer: () => { if (fen.open) fen.close(); if (direct) cancelAnimationFrame(direct.image); direct = null; etat = null; emplacement = null; },
  emplacement: () => etat ? emplacement : null, rouvrir: n => { const p = page; ouvrir(n, lire('partie-' + n), true); if (etat) { page = p === 'match' ? 'accueil' : p; dessiner(); dire('Partie remise à jour depuis ton autre appareil.'); } }, depart: () => { if (!etat && !fen.open && $('.ecran-t.titre,.ecran-t [data-nouvelle],.ecran-t [data-effacer]')) accueil(depart); },
  jouer: () => { Gui.fermer(); if (fen.open) fen.close(); lancerDirect(); }, infosMatch, media: (cid, t, R) => Med.interview?.(etat, cid, t, R), rafraichir: () => { $('#commandes').dataset.e = ''; majDirect(); },
  quitterMatch: () => { if ($('#interview[open]')) Interview.fermer(); if (direct) cancelAnimationFrame(direct.image); direct = parole = conf = null; if (fen.open) fen.close(); },
  remplacer: (e, i, neuf) => { etat = e; emplacement = null; moi = i; if (neuf) { vue.comp = vue.club = vue.journee = vue.tour = vue.futurs = null; passe.length = 0; const r = etat.resultats; derniers = r ? { titre: 'Résultats du ' + dateLe(r.j, { day: 'numeric', month: 'long' }), blocs: r.blocs.slice().sort((a, b) => b.l.some(m => m.includes(monClub())) - a.l.some(m => m.includes(monClub()))) } : null; } else redessiner(); },
  arriver: () => { if (fen.open) fen.close(); page = etat.termine || mesMatchs().some(x => x.ligne.includes(monClub())) ? 'match' : 'accueil'; menuOuvert = false; scrollTo(0, 0); dessiner(); if (page !== 'match' || etat.termine) feter(); } }) || null;
photosPretes.then(() => { if (EL?.invitation() || EL?.retour()) return; accueil(); });
}
