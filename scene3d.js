/* Les grandes actions du match en 3D : occasions, penaltys, coups francs.
   Le moteur a déjà décidé du résultat. Un « plan » décrit l'action, et l'image ne dépend que du plan et du temps écoulé.
   Aucun hasard ici : la même action donne la même scène sur tous les appareils.
   Repère en mètres : le but est centré en (0, 0, 0), le terrain part vers les z positifs. La bibliothèque three.js (licence MIT) est dans trois.js. */
(function (racine) {
'use strict';
const borne = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, doux = k => { k = borne(k, 0, 1); return k * k * (3 - 2 * k); }, lum = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; };
const suite = cle => { let h = 2166136261; for (const c of String(cle)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const POTEAU = 3.66, BARRE = 2.44, G = 7.5;

/* o : { cle, genre: '' | 'pen' | 'cf', but, v, metres, passe, seance }. v : 0 à côté, 1 arrêté, 2 poteau, 3 au-dessus. */
function plan(o) {
  const h = suite(o.cle), entre = (a, b) => a + h() * (b - a), cote = h() < .5 ? -1 : 1, P = { ...o, cote };
  if (o.genre === 'pen') { P.x = 0; P.z = 11; }
  else { const d = o.metres || (o.genre === 'cf' ? entre(19, 26) : entre(10, 19)), a = entre(-.55, .55); P.x = Math.sin(a) * d; P.z = Math.cos(a) * d; }
  P.d = Math.hypot(P.x, P.z); P.metres = Math.round(P.d);
  // Où le ballon arrive
  const pres = P.genre === 'cf' ? (P.x > 0 ? -1 : 1) * (h() < .7 ? 1 : -1) : cote; let x, y, z = 0;
  if (o.but) { x = pres * entre(1.5, 3.2); y = h() < .45 ? entre(.25, .8) : entre(1.2, 2.1); }
  else if (o.v === 0) { x = pres * entre(4.3, 5.4); y = entre(.3, 1.9); }
  else if (o.v === 1) { x = pres * entre(.9, 2.7); y = entre(.5, 1.9); z = .45; }
  else if (o.v === 2) { if (h() < .35) { P.barre = 1; x = pres * entre(.4, 2.6); y = BARRE + .02; } else { x = pres * POTEAU; y = entre(.5, 1.9); } z = .12; }
  else { x = pres * entre(.2, 2.6); y = entre(3.1, 4); }
  P.fin3 = { x, y, z }; P.T0 = o.seance ? 1.15 : o.genre === 'pen' ? 1.7 : o.genre === 'cf' ? 1.8 : 1.35;
  P.vol = Math.max(.55, P.d / 21); P.T1 = P.T0 + P.vol; P.fin = P.T1 + (o.seance ? 1.15 : o.but ? 2.8 : 2);
  P.courbe = o.genre === 'cf' ? -Math.sign(x - P.x * .55 || 1) * entre(.5, 1.3) : o.genre === 'pen' ? 0 : entre(-.35, .35);
  const s = Math.min(.5, 9.15 / P.d), droite = mix(.11, y, s); P.arc = o.genre === 'cf' ? Math.max(.4, (2.75 - droite) / (4 * s * (1 - s))) : o.genre === 'pen' ? .12 : y > 1.5 ? .5 : .15;
  // Le gardien : sur le ballon s'il l'arrête, sinon trop court ou du mauvais côté.
  P.gx = o.genre === 'cf' ? borne(P.x * -.08, -1, 1) : borne(P.x * .07, -.9, .9); const contre = o.but && h() < (o.genre === 'pen' ? .5 : .15);
  P.gar = o.v === 1 && !o.but ? { x, y } : contre ? { x: -x * .8, y: entre(.5, 1.2) } : { x: borne(x * (o.but ? .62 : .8), -3, 3), y: borne(y * .8, .4, 2) };
  P.passeur = o.passe && !o.genre ? { x: P.x + (P.x > 0 ? -1 : 1) * entre(8, 11), z: P.z + entre(-3, 3) } : null;
  P.autres = Array.from({ length: 7 }, () => [h(), h(), h()]); return P;
}
// Le ballon à l'instant t.
function ballon(P, t) {
  const F = P.fin3;
  if (t < P.T0) {
    if (P.genre) return { x: P.x, y: .11, z: P.z, r: 0 };
    const k = t / P.T0; if (P.passeur) { const e = 1 - Math.pow(1 - k, 1.4); return { x: mix(P.passeur.x, P.x, e), y: .11, z: mix(P.passeur.z, P.z, e), r: e * 40 }; }
    const u = { x: P.x / P.d, z: P.z / P.d }, r = (1 - k) * 4.8; return { x: P.x + u.x * r, y: .11, z: P.z + u.z * r, r: k * 32 };
  }
  const s = (t - P.T0) / P.vol; if (s <= 1) { const a = 4 * s * (1 - s); return { x: mix(P.x, F.x, s) + P.courbe * a, y: mix(.11, F.y, s) + P.arc * a, z: mix(P.z, F.z, s), r: s * 60 }; }
  const q = t - P.T1, vx = (F.x - P.x - 4 * P.courbe) / P.vol, vz = (F.z - P.z) / P.vol, sens = Math.sign(F.x) || 1; let x, y, z;
  const tombe = (y0, v, q) => { let t = q, h = y0, w = v; for (let i = 0; i < 5; i++) { const f = (w + Math.sqrt(w * w + 2 * G * (h - .11))) / G; if (t < f) return h + w * t - G * t * t / 2; t -= f; w = (G * f - w) * .5; h = .11; if (w < .4) break; } return .11; }, frein = (v, q, k = 1.1) => v * (1 - Math.exp(-k * q)) / k;
  if (P.but) { const fond = -1.55 + F.y * .28, a = -vz, tq = -fond / a; if (q < tq) { x = F.x + vx * q * .6; y = F.y; z = -a * q; } else { const r = q - tq; x = borne(F.x + vx * tq * .6, -3.45, 3.45); y = tombe(F.y, -.2, r); z = fond - .4 * Math.sin(Math.min(1, r * 3.4) * Math.PI) + .5 * (1 - Math.exp(-2 * r)); } }
  else if (P.v === 1) { x = F.x + sens * frein(5.5, q); y = tombe(F.y, 1.6, q); z = F.z + frein(3.6, q); }
  else if (P.v === 2) { x = F.x + (P.barre ? frein(vx * .3, q) : -sens * frein(3.4, q)); y = tombe(F.y, P.barre ? 2 : .6, q); z = F.z + frein(7.5, q); }
  else { const w = P.v === 3 ? 1.2 : -.4, mur = 6.4, a = -vz, tq = mur / a; x = F.x + vx * Math.min(q, tq); if (q < tq) { z = -a * q; y = tombe(F.y, w, q); } else { z = -mur + frein(2, q - tq); y = tombe(F.y, w, q); } }
  return { x, y, z, r: 60 + q * 14 };
}

// Chargement unique, seulement quand un match commence : la bibliothèque, puis les joueurs et le stade.
let lib = null; const fichier = (nom, la) => new Promise((ok, non) => { if (racine[la]) return ok(); const s = document.createElement('script'); s.src = nom; s.onload = () => racine[la] ? ok() : non(new Error(nom)); s.onerror = () => { lib = null; s.remove(); non(new Error(nom)); }; document.head.append(s); });
const charger = () => lib ||= Promise.all([fichier('trois.js?v=0b37a596', 'Trois'), fichier('visage3d.js?v=6d04954b', 'Visage3D'), fichier('corps3d.js?v=b3eb5ac6', 'Corps3D'), fichier('stade3d.js?v=4e7265c7', 'Stade3D')]);

class Scene3D {
  constructor() { this.pret = false; this.plan = null; this.leger = this.vues = 0; this.toile = document.createElement('canvas'); this.toile.id = 'trois'; this.toile.hidden = true; this.toile.setAttribute('role', 'img'); this.toile.setAttribute('aria-label', 'Action du match en 3D'); }
  async preparer() {
    if (this.pret || this.rate) return this.pret; try { if (!this.r && !document.createElement('canvas').getContext('webgl2')) throw this.rate = new Error('webgl'); await charger(); if (!this.r) this.batir(racine.Trois); this.pret = true; } catch (e) { this.rate ||= !!racine.Trois; this.pret = false; } return this.pret;
  }
  batir(T) {
    const r = this.r = new T.WebGLRenderer({ canvas: this.toile, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    this.toile.addEventListener('webglcontextlost', e => { e.preventDefault(); this.pret = false; }); this.toile.addEventListener('webglcontextrestored', () => { this.pret = true; });
    this.T = T; const S = this.s = new T.Scene(), h = suite('stade'); this.cam = new T.PerspectiveCamera(40, 1.49, .1, 400);
    // Lumière : un projecteur principal qui fait les ombres, un autre à l'opposé qui détache les silhouettes, et les reflets du stade.
    S.add(new T.HemisphereLight('#cfe0ff', '#3c6a34', 1.15)); const L = this.lampe = new T.DirectionalLight('#fff4e2', 2.9); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); Object.assign(L.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 5, far: 70 }); L.shadow.bias = -.0006; L.shadow.normalBias = .025; L.shadow.radius = 3; S.add(L, L.target); this.contre = new T.DirectionalLight('#a9c6ff', 1.7); S.add(this.contre, this.contre.target);
    S.environment = racine.Stade3D.reflets(T, r); S.environmentIntensity = .55; this.stade = racine.Stade3D.batir(T, S, h); this.filet = this.stade.filet; this.repos = this.stade.repos;
    // Ballon : des taches sombres réparties comme sur un ballon classique
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, 256, 128); const pts = [[0, 1, 0], [0, -1, 0]]; for (let i = 0; i < 5; i++) for (const q of [-1, 1]) { const a = (i + (q > 0 ? .5 : 0)) / 5 * Math.PI * 2; pts.push([Math.cos(a) * .894, q * .447, Math.sin(a) * .894]); }
    const im = x.getImageData(0, 0, 256, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 256; i++) { const th = (j + .5) / 128 * Math.PI, f = i / 256 * Math.PI * 2, v = [-Math.cos(f) * Math.sin(th), Math.cos(th), Math.sin(f) * Math.sin(th)], d = pts.map(p => p[0] * v[0] + p[1] * v[1] + p[2] * v[2]).sort((a, b) => b - a), k = (j * 256 + i) * 4, col = d[0] > .935 ? [26, 34, 48] : d[0] - d[1] < .035 ? [196, 200, 206] : null; if (col) for (let q = 0; q < 3; q++) im.data[k + q] = col[q]; } x.putImageData(im, 0, 0);
    const cuir = new T.CanvasTexture(c); cuir.colorSpace = T.SRGBColorSpace; cuir.anisotropy = 4; this.balle = new T.Mesh(new T.SphereGeometry(.12, 28, 20), new T.MeshStandardMaterial({ map: cuir, roughness: .38 })); this.balle.castShadow = true; S.add(this.balle);
    // Joueurs : des silhouettes toutes pareilles. Seuls la tenue, le numéro et le nom changent.
    this.vestiaire = new racine.Corps3D(T, h); this.corps = Array.from({ length: 13 }, () => this.vestiaire.neuf(S)); this.tache = new T.Mesh(this.vestiaire.sol, this.vestiaire.tache.clone()); this.tache.scale.setScalar(.42); S.add(this.tache);
    this.regler(plan({ cle: 'essai', genre: 'cf', but: true }), { att: ['#224488', '#ffffff'], def: ['#aa2233', '#ffffff'], ga: '#f59e0b', tireur: { num: 9 } }); this.taille(320, 214); this.pose(1.9); r.render(S, this.cam); this.plan = null;
  }
  // Remet un corps droit, puis applique la pose demandée. ph : phase de course, v : ampleur de la foulée.
  tenir(c, x, z, ry, { v = 0, ph = 0, saut = 0, penche = 0, repos = 0 } = {}) {
    c.tout.visible = true; c.tout.position.set(x, 0, z); c.tout.rotation.set(0, ry, 0); c.axe.rotation.set(penche + v * .16, 0, 0); c.axe.position.y = .93 + saut + Math.abs(Math.sin(ph)) * .05 * v - .03 * v; c.haut.rotation.set(0, Math.sin(ph) * .12 * v, 0); c.tete.rotation.set(-penche * .6, 0, 0);
    c.jambes.forEach((j, i) => { const s = Math.sin(ph + i * Math.PI); j.e.rotation.set(-s * .85 * v, 0, (i ? 1 : -1) * .05); j.ge.rotation.set((v ? Math.max(0, Math.cos(ph + i * Math.PI)) * 1.25 * v + .12 : .04), 0, 0); });
    c.bras.forEach((b, i) => { const s = Math.sin(ph + i * Math.PI); b.e.rotation.set(s * .8 * v + Math.sin(repos + i) * .03, 0, (i ? 1 : -1) * (.14 + .06 * v)); b.co.rotation.set(-.2 - 1.1 * v, 0, 0); });
  }
  regler(P, E) {
    const T = this.T; this.plan = P; this.gonfle = true; this.eq = E; const C = this.corps; for (const c of C) { c.tout.visible = false; c.dernier = null; }
    this.vestiaire.trier(); const habille = (c, [a, b], num, nom) => this.vestiaire.habiller(c, { haut: a, bas: b, chaussettes: a, bord: b }, num, nom), na = E.numA || [8, 10, 11, 7], nd = E.numD || [4, 5, 3, 2, 6, 8];
    habille(C[0], E.att, E.tireur.num, E.tireur.nom); this.vestiaire.habiller(C[1], { haut: E.ga, bas: '#1a2230', chaussettes: E.ga, bord: '#1a2230', gants: '#eef2f6' }, 1);
    for (let i = 0; i < 4; i++) habille(C[2 + i], E.att, na[i]); for (let i = 0; i < 6; i++) habille(C[6 + i], E.def, nd[i]); habille(C[12], E.def, 20); this.stade.couleurs(E.att, E.def, suite);
  }
  // La foulée suit la vraie vitesse du joueur.
  courir(c, t, x, z, ry, plus = {}) { const d = c.dernier && c.dernier.t <= t ? c.dernier : null; let v = 0; if (d && t > d.t) v = borne(Math.hypot(x - d.x, z - d.z) / (t - d.t) / 6, 0, 1); else if (d) v = d.v; const w = d ? mix(d.v, v, .35) : v, ph = (d ? d.ph : 0) + (d ? t - d.t : 0) * (5 + 7 * w); c.dernier = { x, z, t, v: w, ph }; this.tenir(c, x, z, ry, { v: w, ph, repos: t * 2 + x, ...plus }); }
  // Jambe de frappe. f : temps depuis le tir.
  frapper(S, f) { if (f <= -.24 || f >= .42) return; const j = S.jambes[1], a = f < 0 ? mix(0, 1.05, doux((f + .24) / .15)) : 0; j.e.rotation.x = f > .13 ? mix(-1.35, 0, doux((f - .13) / .29)) : f < -.09 ? a : f < 0 ? mix(1.05, .5, doux((f + .09) / .09)) : mix(.5, -1.35, doux(f / .13)); j.ge.rotation.x = f < 0 ? 1.3 * doux((f + .24) / .14) * (1 - doux((f + .07) / .1) * .7) : .15; S.jambes[0].e.rotation.x = f < 0 ? -.35 : .1; S.jambes[0].ge.rotation.x = .3; S.axe.rotation.x = .12; S.bras[0].e.rotation.set(-.9, 0, -.9); S.bras[1].e.rotation.set(.8, 0, .5); }
  brasLeves(S, m) { S.bras.forEach((q, i) => { q.e.rotation.set(-.35 * m, 0, (i ? 1 : -1) * mix(.2, 2.45, m)); q.co.rotation.set(-.15, 0, 0); }); S.tete.rotation.x = -.25 * m; }
  // Le ballon pousse le filet. i0 : temps depuis le contact, négatif avant.
  pousser(i0, fx, fy) { if (i0 <= 0 && !this.gonfle) return; const g = this.filet.geometry.attributes.position, a = i0 > 0 ? .62 * Math.exp(-2.1 * i0) * Math.cos(Math.max(0, i0 - .1) * 7) * Math.min(1, i0 * 12) : 0, R = this.repos, B = g.array; for (let i = 0; i < R.length; i += 3) { const d2 = ((R[i] - fx) ** 2 + (R[i + 1] - fy) ** 2) / 1.5, w = R[i + 2] < -.3 && Math.abs(R[i]) < POTEAU - .01 && R[i + 1] > .05 ? Math.exp(-d2) * a : 0; B[i + 2] = R[i + 2] - w; B[i + 1] = R[i + 1] + w * .15; } g.needsUpdate = true; this.gonfle = i0 > 0; }
  eclairer(lx, lz, cx, cz, dz = 16) { this.lampe.position.set(lx - 14, 26, lz + dz); this.lampe.target.position.set(lx, 0, lz); const e = Math.atan2(cx - lx, cz - lz) + 2.6; this.contre.position.set(lx + Math.sin(e) * 20, 13, lz + Math.cos(e) * 20); this.contre.target.position.set(lx, 1, lz); }
  pose(t) {
    const P = this.plan, C = this.corps, b = ballon(P, t), ux = P.x / P.d, uz = P.z / P.d, vers = Math.atan2(-ux, -uz), apres = t - P.T1, joie = P.but && apres > 0, F = P.fin3, cot = P.cote; this.b = b; this.balle.position.set(b.x, b.y, b.z); this.balle.rotation.set(-b.r, b.r * .3, 0);
    const regarde = (x, z) => Math.atan2(b.x - x, b.z - z), pasc = (c, x, z, ry) => this.courir(c, t, x, z, ry);
    // Le tireur : il prend son élan, frappe, puis fête ou se prend la tête.
    const S = C[0], lat = { x: uz, z: -ux }, pied = .24, ax = P.x + ux * .5 - lat.x * pied, az = P.z + uz * .5 - lat.z * pied, elan = P.genre === 'pen' ? 3.6 : P.genre === 'cf' ? 4.2 : 4.8, dep = P.genre ? P.T0 - .95 : 0, k = P.genre ? borne((t - dep) / (P.T0 - dep), 0, 1) : t / P.T0, r = elan * (1 - Math.min(1, P.genre ? k * k * .35 + k * .65 : k)), ecart = P.genre ? r * .42 : 0;
    let sx = ax + ux * r - lat.x * ecart, sz = az + uz * r - lat.z * ecart, ry = Math.atan2(P.x - sx - ux * .8, P.z - sz - uz * .8); if (t > P.T0) { const q = Math.min(.5, t - P.T0); sx -= ux * q * 1.5; sz -= uz * q * 1.5; ry = vers; }
    if (joie) { const q = Math.max(0, apres - .55), rr = q * 4.6; sx = ax - ux * .75 + cot * rr * .55; sz = az - uz * .75 + rr * .5 * (P.z < 13 ? 1 : -.2); ry = mix(vers, vers > 0 ? .5 * cot : -.5 * cot, 0); ry = q > 0 ? cot * .9 : vers; }
    pasc(S, sx, sz, ry); this.frapper(S, t - P.T0);
    if (joie && apres > .3) this.brasLeves(S, doux((apres - .3) / .3));
    if (!P.but && apres > .25) { const m = doux((apres - .25) / .35); S.bras.forEach((q, i) => { const c = i ? m : -m; q.e.rotation.set(-2.65 * m, 0, .41 * c); q.co.rotation.set(-.78 * m, .38 * c, -1.15 * c); }); S.tete.rotation.x = .35 * m; }
    // Le gardien : petits pas sur sa ligne, puis plongeon.
    const Ga = C[1], q = P.gar, t0 = P.T1 - Math.min(.62, P.vol * .8), dv = borne((t - t0) / (P.T1 - t0), 0, 1), dx = q.x - P.gx, roul = -Math.sign(dx) * borne(Math.abs(dx) / 2.1, 0, 1) * (q.y < 1.1 ? 1.45 : 1.15), kx = Math.sin(roul), ky = Math.cos(roul), e = 1 - Math.pow(1 - dv, 1.6), chute = Math.max(0, t - P.T1), zg = mix(.55, .4, e);
    this.tenir(Ga, 0, zg, 0, { v: dv ? 0 : .16, ph: t * 9, penche: dv ? 0 : .28 }); const an = roul * doux(dv * 1.15), porte = 1.42, hx = q.x + kx * porte, hy = Math.max(.26, q.y - ky * porte); let gx = mix(P.gx, hx, e), gy = mix(.88, hy, e) + Math.sin(dv * Math.PI) * .12; if (chute) { gy = Math.max(Math.abs(roul) > .35 ? .2 : .88, gy - G * .6 * chute * chute); gx += Math.sign(dx) * Math.min(.35, chute * .8); }
    Ga.tout.position.x = gx; Ga.axe.position.y = gy; Ga.axe.rotation.z = an + (chute && Math.abs(roul) > .35 ? (Math.sign(roul) * 1.5 - an) * doux(chute * 2.2) : 0); Ga.bras.forEach((u, i) => { const m = doux(dv * 1.6); u.e.rotation.set(mix(-.75, 0, m), 0, (i ? 1 : -1) * mix(.55, 2.93, m)); u.co.rotation.set(mix(-.7, -.05, m), 0, 0); }); if (dv) Ga.jambes.forEach((u, i) => { const ext = (i ? 1 : -1) === Math.sign(roul); u.e.rotation.set(ext ? -.1 : -.7 * dv, 0, (i ? 1 : -1) * .16); u.ge.rotation.set(ext ? .12 : 1 * dv, 0, 0); });
    // Les autres joueurs
    const A = P.autres, avance = t < P.T1 ? t : P.T1 + Math.min(apres, .8) * .4; if (P.genre === 'cf') {
      const n = 4, vx = -P.x / P.d, vz = -P.z / P.d, mx = P.x + vx * 9.15 + Math.sign(P.x || 1) * .55, mz = P.z + vz * 9.15, st = t - P.T0 - .12, saut = st > 0 && st < .7 ? Math.sin(st / .7 * Math.PI) * .5 : 0;
      for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) * .56, c = C[6 + i]; this.tenir(c, mx - vz * d, mz + vx * d, Math.atan2(-vx, -vz), { saut, repos: t + i }); c.bras.forEach((u, j) => { u.e.rotation.set(-.35, 0, (j ? -1 : 1) * .22); u.co.rotation.set(-.35, 0, 0); }); }
      for (let i = 0; i < 3; i++) { const c = C[2 + i], x = (i % 2 ? -1 : 1) * (5 + i * .6 + A[i][0] * 3.5), z0 = 11 + A[i][1] * 4, z = z0 - Math.max(0, avance - P.T0) * 4.5; pasc(c, x, z, regarde(x, z)); if (i < 2) pasc(C[10 + i], x + .9, z - 1, regarde(x + .9, z - 1)); }
    } else if (P.genre === 'pen') { if (!P.seance) for (let i = 0; i < 6; i++) { const at = i % 2 === 0, c = at ? C[2 + i / 2] : C[6 + (i - 1) / 2], x = (i - 2.5) * 3.1 + (A[i][0] - .5) * 1.4, z = 17.2 + A[i][1] * 1.2 + (Math.abs(x) < 1.6 ? 3.4 : 0) - Math.max(0, avance - P.T0) * 4; pasc(c, x, z, regarde(x, z)); } }
    else {
      const lx = P.x + lat.x * 3.4 * cot, u = 1 - Math.min(1, t / P.T0), suit = [[1.9 * cot, 1.5, C[6]], [-3.2 * cot, -2.8, C[7]]]; for (const [a, d, c] of suit) { const x = P.x + lat.x * a - ux * -d + ux * u * 5.2, z = P.z + lat.z * a + uz * d + uz * u * 5.2 - Math.min(.5, Math.max(0, t - P.T0)) * 2; pasc(c, x, Math.max(1.6, z), regarde(x, z)); }
      for (let i = 0; i < 2; i++) { const x = (i ? -1 : 1) * (5.8 + A[i][0] * 4), z = 9 + A[i][1] * 6 - avance * 1.3; if (Math.hypot(x - P.x, z - P.z) > 3.2) { pasc(C[3 + i], x, z, regarde(x, z)); pasc(C[8 + i], x + .8, z - 1.2, regarde(x, z)); } }
      if (P.passeur) { const p = P.passeur; pasc(C[2], p.x + .4, p.z + .5 - Math.min(t, 1.2) * .8, regarde(p.x, p.z)); }
    }
    if (joie) for (let i = 0; i < 2; i++) { const c = C[3 + i], m = doux((apres - .2) / 1.3), x = mix(sx + (i ? 5 : -5), sx + (i ? 1.1 : -1.1), m), z = mix(sz - 5, sz - .9, m); if (!P.seance) { pasc(c, x, z, Math.atan2(sx - x, sz - z)); if (m > .6) c.bras.forEach((q, j) => q.e.rotation.set(-1.5, 0, (j ? 1 : -1) * .5)); } }
    // Filet
    const fond = -1.55 + F.y * .28; this.pousser(P.but ? t - P.T1 - fond / ((F.z - P.z) / P.vol) : -1, borne(F.x, -3.4, 3.4), F.y);
    // Public
    this.stade.bouger(t, joie, apres); this.tache.position.set(b.x, .016, b.z); this.tache.material.opacity = borne(1 - b.y / 3, 0, 1); this.tache.visible = b.y < 3;
    // Caméra : derrière le tireur, elle suit le ballon. Après un but, elle vient sur la joie du buteur.
    const cam = this.cam, cf = P.genre === 'cf', av = doux((t - P.T0 - .04) / (P.vol * 1.05)), cs = Math.sign(F.x) || 1, l0 = lat.x > 0 ? cs : -cs, pres = P.seance ? 9.5 : 8.6, rec = P.genre === 'pen' ? 5.6 : cf ? 6.4 : 6.2;
    let cx = mix(P.x + ux * rec + lat.x * l0 * 1.5, F.x * .45 + ux * 3, av), cz = mix(P.z + uz * rec + lat.z * l0 * 1.5, pres, av), cy = mix(cf ? 2.7 : 2.2, 1.75, av) + (cf ? Math.sin(av * Math.PI) * 1.5 : 0), vx = mix(P.x * .4, F.x * .42, av), vy = mix(cf ? .55 : .7, 1.15, av), vz = 0, fo = mix(cf ? 38 : 42, 44, av);
    if (apres > 0) cz -= Math.min(1.2, apres * .8);
    const gros = P.but ? apres > .95 : apres > .95; this.gros = gros && !P.seance; if (this.gros) { const q = apres - .95; cx = sx + cot * 2.4 - cot * q * .3; cz = sz + (P.but ? 4.4 - q * .4 : -3.4 + q * .25); if (!P.but) cx = sx + cot * (.7 + q * .2); cy = P.but ? 1.25 : 1.6; vx = sx - cot * .4 * +P.but; vy = P.but ? 1.35 : 1.45; vz = sz; fo = 40; }
    cam.position.set(cx, cy, cz); cam.fov = fo; cam.updateProjectionMatrix(); cam.lookAt(vx, vy, vz); for (const c of C) if (c !== S && Math.hypot(c.tout.position.x - cx, c.tout.position.z - cz) < 1.7) c.tout.visible = false; const lx = this.gros ? sx : P.x * .5, lz = this.gros ? sz : P.z * .5; this.eclairer(lx, lz, cx, cz, this.gros && !P.but ? -18 : 16);
  }
  taille(w, h) { const d = Math.min([2, 1, .6][this.leger], racine.devicePixelRatio || 1); if (this.w === w && this.h === h && this.dp === d) return; this.w = w; this.h = h; this.dp = d; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.cam.aspect = w / h; }
  mesurer(w, h) {
    const n = performance.now(), d = n - this.avant; if (this.avant && d < 2000 && ++this.vues > 4) { this.lent = (this.lent || 16) * .9 + Math.min(d, 200) * .1; if (this.lent > [45, 60, 170][this.leger]) { if (this.leger === 2) { this.pret = false; this.rate = true; this.toile.hidden = true; return false; } this.leger++; this.lent = 30; this.vues = 0; this.r.shadowMap.autoUpdate = false; this.lampe.castShadow = false; for (const m of this.stade.foule) m.count = m.count >> 1; this.taille(w, h); } } this.avant = n; return true;
  }
  /* Les plus beaux buts. R décrit l'action : R.A les joueurs, R.ballon(t), R.camera(t, l, h), repère x, distance au but, hauteur. */
  rejouer(R, t) {
    const c = this.toile, w = c.clientWidth, h = c.clientHeight; if (!this.pret) return false; if (!w || !h) return true; const C = this.corps, T = this.T;
    if (this.film !== R) {
      this.film = R; this.plan = null; this.gonfle = true; this.vues = 0; for (const q of C) { q.tout.visible = false; q.dernier = null; } this.vestiaire.trier(); const porte = (q, [a, b], n, nom) => this.vestiaire.habiller(q, { haut: a, bas: b, chaussettes: a, bord: b }, n, nom); let na = 0, nd = 0; const NA = [8, 11, 7, 6, 3, 2], ND = [4, 5, 3, 2, 6, 8, 14, 15]; let i = 2;
      for (const a of R.A) { if (a === R.buteur) porte(a.corps = C[0], R.t.a, R.num ?? 9, R.nom); else if (a.eq === 'g') this.vestiaire.habiller(a.corps = C[1], { haut: R.t.g[0], bas: R.t.g[1], chaussettes: R.t.g[0], bord: R.t.g[1], gants: '#eef2f6' }, 1); else { a.corps = C[i++]; if (a.corps) porte(a.corps, R.t[a.eq], a.eq === 'a' ? NA[na++ % 6] === R.num ? 10 : NA[(na - 1) % 6] : ND[nd++ % 8]); } } this.stade.couleurs(R.t.a, R.t.d, suite);
      if (!this.rond) { this.rond = new T.Mesh(new T.RingGeometry(.52, .6, 48), new T.MeshBasicMaterial({ color: '#ffd60a', transparent: true, opacity: .8 })); this.rond.rotation.x = -Math.PI / 2; this.s.add(this.rond); }
    }
    this.taille(w, h); if (!this.mesurer(w, h)) return false; const [bx, bz, by] = R.ballon(t), apres = t - R.entree, geste = R.but.geste; this.balle.position.set(bx, by, bz); this.balle.rotation.set(-t * 9, t * 2, 0);
    for (const a of R.A) {
      const q = a.corps; if (!q) continue; const [x, z, v] = R.place(a, t), [x2, z2] = R.place(a, t + .12), marche = Math.hypot(x2 - x, z2 - z) > .12, b = R.sauter(a, t), an = R.pivoter(a, t), but = a === R.buteur, vise = Math.atan2(bx - x, bz - z), f = t - R.tir;
      if (a.eq === 'g') {
        this.tenir(q, x, Math.max(.4, z), 0, { v: an ? 0 : .16 + Math.min(.6, v * .1), ph: t * 9, penche: an ? 0 : .28 }); const m = borne(Math.abs(an) / 1.1, 0, 1), k = Math.max(m, borne(b * 1.6, 0, 1)); q.axe.rotation.z = an; q.axe.position.y = mix(.9, .3, m * +(apres > -.05) * doux((apres + .05) * 3)) + b * .8; q.bras.forEach((u, i) => { u.e.rotation.set(mix(-.75, 0, k), 0, (i ? 1 : -1) * mix(.55, 2.93, k)); u.co.rotation.set(mix(-.7, -.05, k), 0, 0); }); if (m) q.jambes.forEach((u, i) => { u.e.rotation.set(i ? -.6 * m : -.1, 0, (i ? 1 : -1) * .16); u.ge.rotation.set(i ? .9 * m : .12, 0, 0); }); continue;
      }
      let ry = marche ? Math.atan2(x2 - x, z2 - z) : vise; const d = q.dernier; if (d && d.t <= t && d.ry !== undefined) { let e = ry - d.ry; e = Math.atan2(Math.sin(e), Math.cos(e)); ry = d.ry + e * borne((t - d.t) * 9, 0, 1); } if (but && Math.abs(f) < .3 && geste !== 'talon') ry = geste === 'retourne' ? 0 : Math.PI + Math.atan2(R.fin[0] - x, z) * -1;
      this.courir(q, t, x, z, ry, { saut: b }); q.dernier.ry = ry;
      if (but) {
        if (geste === 'retourne' && f > -.4 && f < .6) { const m = f < .04 ? doux((f + .4) / .42) : 1 - doux((f - .12) / .48); q.axe.rotation.x = -1.75 * m; q.axe.position.y = .93 + b * .55 - .25 * m * +(f > .15); q.jambes[1].e.rotation.x = mix(-.3, -1.7, doux((f + .16) / .18)) * m; q.jambes[1].ge.rotation.x = .1; q.jambes[0].e.rotation.x = mix(-1.5, .1, doux((f + .2) / .2)) * m; q.jambes[0].ge.rotation.x = .9 * m; q.bras.forEach((u, i) => { u.e.rotation.set(.5 * m, 0, (i ? 1 : -1) * 1.25 * m); u.co.rotation.set(-.3, 0, 0); }); }
        else if (geste === 'tete' && f > -.35) { const m = f < 0 ? doux((f + .35) / .33) : 1 - doux((f - .75) / .8); q.axe.rotation.x = 1.3 * m; q.axe.position.y = Math.max(mix(.93, .3, m * doux(f * 3)), .93 * (1 - m) + b * 1.1 + .35 * m); q.tete.rotation.x = -.9 * m; q.jambes.forEach((u, i) => { u.e.rotation.x = mix(u.e.rotation.x, .25 + i * .2, m); u.ge.rotation.x = mix(u.ge.rotation.x, .5, m); }); q.bras.forEach((u, i) => { u.e.rotation.set(-.7 * m, 0, (i ? 1 : -1) * mix(.2, 1.1, m)); u.co.rotation.set(-.6, 0, 0); }); }
        else if (geste === 'talon' && Math.abs(f) < .35) { const m = Math.sin(borne((f + .3) / .6, 0, 1) * Math.PI); q.jambes[1].e.rotation.x = .9 * m; q.jambes[1].ge.rotation.x = 1.2 * m; q.axe.rotation.x = .25 * m; }
        else { this.frapper(q, f); if (geste === 'volee' && Math.abs(f) < .4) { q.axe.rotation.z = -.55 * doux(1 - Math.abs(f) / .4); q.jambes[1].e.rotation.z = .9 * doux(1 - Math.abs(f) / .3); } }
        if (apres > .15 && geste !== 'tete') this.brasLeves(q, doux((apres - .15) / .3));
      } else if (an) { const m = Math.min(1, Math.abs(an) / 1.15); q.axe.rotation.x = -1.15 * m; q.axe.position.y = mix(.93, .24, m); q.jambes[0].e.rotation.x = -.45 * m; q.jambes[0].ge.rotation.x = .1; q.jambes[1].e.rotation.x = -.1; q.jambes[1].ge.rotation.x = 1.1 * m; } // tacle glissé
      else if (a.bond) q.bras.forEach((u, j) => { u.e.rotation.set(-.35, 0, (j ? -1 : 1) * .22); u.co.rotation.set(-.35, 0, 0); }); // le mur
      if (a.eq === 'a' && !but && apres > .3) this.brasLeves(q, doux((apres - .3) / .3));
    }
    const S = C[0].tout.position; this.rond.visible = t < R.tir + .1; this.rond.position.set(S.x, .02, S.z); this.pousser(apres, borne(R.fin[0], -3.4, 3.4), R.fin[2]); this.stade.bouger(t, apres > 0, apres); this.tache.position.set(bx, .016, bz); this.tache.material.opacity = borne(1 - by / 3, 0, 1); this.tache.visible = by < 3;
    const [P, Q, f] = R.camera(t, w, h, true), cam = this.cam; cam.position.set(P[0], P[2], P[1]); cam.fov = Math.atan(h / 2 / f) * 360 / Math.PI; cam.updateProjectionMatrix(); cam.lookAt(Q[0], Q[2], Q[1]); for (const q of C) if (q !== C[0] && Math.hypot(q.tout.position.x - P[0], q.tout.position.z - P[1]) < 1.7) q.tout.visible = false; this.eclairer(mix(Q[0], S.x, .5), mix(Q[1], S.z, .5), P[0], P[1]);
    this.r.render(this.s, cam); return true;
  }
  // Rend la scène au match.
  rendre() { this.film = null; this.plan = null; this.emprunt = false; this.avant = 0; this.w = 0; if (this.rond) this.rond.visible = false; this.toile.hidden = true; this.toile.remove(); for (const q of this.corps || []) { q.tout.visible = false; q.dernier = null; } }
  // Appelée à chaque image du match. P : plan en cours ou rien.
  montrer(P, t, equipes) {
    if (this.emprunt) return true; // la salle d'interview se sert de l'image
    const c = this.toile; if (!P || !this.pret) { if (!c.hidden) c.hidden = true; if (!P) this.plan = null; this.avant = 0; return false; }
    if (c.hidden) c.hidden = false; const w = c.clientWidth, h = c.clientHeight; if (!w || !h) return true; if (this.plan !== P) { this.regler(P, equipes()); this.vues = 0; } this.taille(w, h);
    // Appareil lent, par étapes : sans ombres, puis image moins fine et public clairsemé, puis retour à la vue du dessus. Les premières images d'une action ne comptent pas.
    if (!this.mesurer(w, h)) return false;
    this.pose(t); this.r.render(this.s, this.cam); return true;
  }
}
racine.Scene3D = Object.assign(Scene3D, { plan, ballon, suite, fichier });
})(typeof window === 'undefined' ? globalThis : window);
