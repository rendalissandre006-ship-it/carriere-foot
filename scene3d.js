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

let lib = null; // chargement unique de three.js, seulement quand un match commence
const charger = () => lib ||= new Promise((ok, non) => { if (racine.Trois) return ok(); const s = document.createElement('script'); s.src = 'trois.js'; s.onload = () => racine.Trois ? ok() : non(new Error('trois')); s.onerror = () => { lib = null; s.remove(); non(new Error('trois')); }; document.head.append(s); });

class Scene3D {
  constructor() { this.pret = false; this.plan = null; this.toile = document.createElement('canvas'); this.toile.id = 'trois'; this.toile.hidden = true; this.toile.setAttribute('role', 'img'); this.toile.setAttribute('aria-label', 'Action du match en 3D'); }
  async preparer() {
    if (this.pret || this.rate) return this.pret; try { if (!this.r && !document.createElement('canvas').getContext('webgl2')) throw this.rate = new Error('webgl'); await charger(); if (!this.r) this.batir(racine.Trois); this.pret = true; } catch (e) { this.rate ||= !!racine.Trois; this.pret = false; } return this.pret;
  }
  batir(T) {
    const r = this.r = new T.WebGLRenderer({ canvas: this.toile, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    this.toile.addEventListener('webglcontextlost', e => { e.preventDefault(); this.pret = false; }); this.toile.addEventListener('webglcontextrestored', () => { this.pret = true; });
    this.T = T; const S = this.s = new T.Scene(), C = c => new T.Color(c); S.background = C('#0a1424'); S.fog = new T.Fog('#0a1424', 45, 120); this.cam = new T.PerspectiveCamera(40, 1.49, .1, 200);
    S.add(new T.HemisphereLight('#dbe8ff', '#2f5a35', 1.5)); const L = this.lampe = new T.DirectionalLight('#fff6e4', 2.6); L.position.set(-14, 26, 16); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); Object.assign(L.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 5, far: 70 }); L.shadow.bias = -.002; L.shadow.normalBias = .03; S.add(L, L.target);
    const dessin = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }, pose = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); S.add(o); return o; }, h = suite('stade');
    // Pelouse et lignes
    const herbe = dessin(256, 256, (c, w, H) => { for (let i = 0; i < 2; i++) { c.fillStyle = i ? '#3a6b3c' : '#457846'; c.fillRect(0, i * H / 2, w, H / 2); } for (let i = 0; i < 9000; i++) { c.fillStyle = h() < .5 ? 'rgba(20,45,20,.16)' : 'rgba(205,225,160,.08)'; c.fillRect(h() * w, h() * H, 1, 3); } }); herbe.wrapS = herbe.wrapT = T.RepeatWrapping; herbe.repeat.set(12, 7);
    const sol = pose(new T.PlaneGeometry(120, 77), new T.MeshLambertMaterial({ map: herbe }), 0, 0, 27.5); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true;
    const blanc = new T.MeshBasicMaterial({ color: '#e8efe9' }), trait = (x, z, w, d) => { const o = pose(new T.PlaneGeometry(w, d), blanc, x, .012, z); o.rotation.x = -Math.PI / 2; }; trait(0, 0, 68, .12);
    for (const [l, p] of [[9.16, 5.5], [20.16, 16.5]]) { trait(-l, p / 2, .12, p); trait(l, p / 2, .12, p); trait(0, p, l * 2 + .12, .12); } trait(-34, 26, .12, 52); trait(34, 26, .12, 52);
    const point = pose(new T.CircleGeometry(.13, 16), blanc, 0, .013, 11); point.rotation.x = -Math.PI / 2; const a = Math.acos(5.5 / 9.15), arc = pose(new T.RingGeometry(9.09, 9.21, 40, 1, -Math.PI / 2 - a, a * 2), blanc, 0, .012, 11); arc.rotation.x = -Math.PI / 2;
    // But et filet
    const acier = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .45 }), tube = (x, y, z, l, axe, e = .06) => { const o = pose(new T.CylinderGeometry(e, e, l, 12), acier, x, y, z); if (axe === 'x') o.rotation.z = Math.PI / 2; if (axe === 'z') o.rotation.x = Math.PI / 2; o.castShadow = true; };
    tube(-POTEAU - .06, BARRE / 2, 0, BARRE, 'y'); tube(POTEAU + .06, BARRE / 2, 0, BARRE, 'y'); tube(0, BARRE + .06, 0, POTEAU * 2 + .24, 'x'); tube(0, .03, -2, POTEAU * 2 + .1, 'x', .03);
    const N = [], seg = [], pas = .19, nx = Math.round(POTEAU * 2 / pas), prof = [[BARRE, 0], [BARRE, -.45], [BARRE, -.9], [2, -1.13], [1.5, -1.38], [1, -1.62], [.5, -1.84], [0, -2]], fin = []; // toit puis fond incliné
    for (let i = 0; i < prof.length - 1; i++) { const n = Math.max(1, Math.round(Math.hypot(prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1]) / pas)); for (let j = 0; j < n; j++) fin.push([mix(prof[i][0], prof[i + 1][0], j / n), mix(prof[i][1], prof[i + 1][1], j / n)]); } fin.push([0, -2]);
    fin.forEach(([y, z], j) => { for (let i = 0; i <= nx; i++) { N.push([-POTEAU + i / nx * POTEAU * 2, y, z]); const k = j * (nx + 1) + i; if (i < nx) seg.push(k, k + 1); if (j < fin.length - 1) seg.push(k, k + nx + 1); } });
    const profondeur = y => y > 2 ? .9 + (BARRE - y) * .52 : 2 - y * .435;
    for (const x of [-POTEAU, POTEAU]) for (let y = 0; y <= BARRE; y += pas) { const p = profondeur(y); seg.push(N.length, N.length + 1); N.push([x, y, 0], [x, y, -p]); }
    for (const x of [-POTEAU, POTEAU]) for (let z = pas; z < 2; z += pas) { let y = BARRE; while (y > 0 && profondeur(y) < z) y -= .02; seg.push(N.length, N.length + 1); N.push([x, 0, -z], [x, y, -z]); }
    const fils = seg.flatMap(k => N[k]), gf = new T.BufferGeometry(); gf.setAttribute('position', new T.Float32BufferAttribute(fils, 3)); this.repos = fils; this.filet = new T.LineSegments(gf, new T.LineBasicMaterial({ color: '#eef3f8', transparent: true, opacity: .55 })); this.filet.frustumCulled = false; S.add(this.filet);
    // Panneaux au bord du terrain, sans aucune marque
    this.panneaux = []; for (let i = -9; i <= 9; i++) { const o = pose(new T.BoxGeometry(3.9, .9, .12), new T.MeshLambertMaterial({ color: '#1c3658' }), i * 4, .45, -6.5); this.panneaux.push(o); }
    for (const c of [-1, 1]) for (let i = 0; i < 13; i++) { const o = pose(new T.BoxGeometry(.12, .9, 3.9), this.panneaux[(i + 1) % 19].material, c * 38, .45, -4 + i * 4); }
    // Tribunes : trois groupes de supporters qui sautent chacun à leur rythme
    const gris = new T.MeshLambertMaterial({ color: '#27364a' }), rangs = 30, G3 = [[], [], []]; const gradin = (x, z, ry, l) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; const o = new T.Mesh(new T.PlaneGeometry(l, rangs * 1.0), gris); o.rotation.x = -Math.PI / 2 + Math.atan(.56); o.position.set(0, 1 + rangs * .235, -rangs * .42); g.add(o); const m = new T.Mesh(new T.BoxGeometry(l, 1.4, .3), gris); m.position.set(0, .7, .2); g.add(m); const t = new T.Mesh(new T.BoxGeometry(l, .7, 9), new T.MeshLambertMaterial({ color: '#101b2b' })); t.position.set(0, 21, -23); g.add(t); S.add(g); g.updateMatrixWorld();
      for (let r = 0; r < rangs; r++) for (let i = 0, n = Math.floor(l / .62); i < n; i++) { if (h() < .06 || i % 24 < 2) continue; const v = new T.Vector3((i + .5) / n * l - l / 2 + (h() - .5) * .16, 1.35 + r * .47 + h() * .14, -r * .84); g.localToWorld(v); G3[Math.floor(h() * 3)].push([v, ry, r]); } }; gradin(0, -9, 0, 84); gradin(-42, 22, Math.PI / 2, 60); gradin(42, 22, -Math.PI / 2, 60); gradin(0, 66, Math.PI, 84);
    const gens = dessin(64, 96, (c, w, H) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, 20, 14, 0, 7); c.fill(); c.beginPath(); c.roundRect ? c.roundRect(8, 36, 48, 70, 16) : c.rect(8, 36, 48, 70); c.fill(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(200,140,105,1)'; c.fillRect(0, 0, w, 35); c.fillStyle = 'rgba(40,26,18,1)'; c.fillRect(0, 0, w, 14); });
    const carre = new T.PlaneGeometry(.6, .9), mat = new T.MeshLambertMaterial({ map: gens, alphaTest: .5 }), o = new T.Object3D(); this.foule = G3.map(l => { const m = new T.InstancedMesh(carre, mat, l.length); m.frustumCulled = false; l.forEach(([v, ry], i) => { o.position.copy(v); o.rotation.set(0, ry, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.userData.l = l; S.add(m); return m; });
    const halo = dessin(64, 64, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(230,240,255,.75)'); g.addColorStop(1, 'rgba(160,190,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); }), feu = new T.SpriteMaterial({ map: halo, blending: T.AdditiveBlending, depthWrite: false, fog: false }); for (let i = -5; i <= 5; i++) { const s = new T.Sprite(feu); s.position.set(i * 7, 20.4, -27); s.scale.set(5, 5, 1); S.add(s); }
    // Ballon
    const cuir = dessin(128, 64, (c, w, H) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, H); c.fillStyle = '#1b2531'; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { c.beginPath(); c.arc((i + (j % 2) / 2) * w / 6 + 6, (j + .5) * H / 3, 6, 0, 7); c.fill(); } }); this.balle = pose(new T.SphereGeometry(.125, 20, 14), new T.MeshStandardMaterial({ map: cuir, roughness: .5 })); this.balle.castShadow = true;
    // Joueurs : des silhouettes toutes pareilles, sans visage. Seuls la tenue et le numéro changent.
    const g = this.g = { torse: new T.CylinderGeometry(.205, .165, .5, 14), epaule: new T.CapsuleGeometry(.085, .27, 4, 10), bassin: new T.CylinderGeometry(.17, .185, .2, 14), cou: new T.CylinderGeometry(.052, .06, .12, 8), tete: new T.SphereGeometry(.112, 16, 12), cheveux: new T.SphereGeometry(.12, 16, 10, 0, Math.PI * 2, 0, Math.PI * .5), manche: new T.CapsuleGeometry(.062, .17, 4, 8), bras: new T.CapsuleGeometry(.042, .24, 4, 8), main: new T.SphereGeometry(.052, 8, 6), short: new T.CylinderGeometry(.098, .112, .3, 10), cuisse: new T.CapsuleGeometry(.07, .28, 4, 8), mollet: new T.CapsuleGeometry(.055, .32, 4, 8), pied: new T.BoxGeometry(.09, .075, .25), dos: new T.PlaneGeometry(.27, .27), oeil: new T.SphereGeometry(.0095, 8, 6), sourcil: new T.BoxGeometry(.036, .007, .01), nez: new T.SphereGeometry(.017, 8, 6), bouche: new T.BoxGeometry(.045, .008, .01) }; g.epaule.rotateZ(Math.PI / 2); g.pied.translate(0, 0, .055);
    this.commun = { peau: new T.MeshLambertMaterial({ color: '#b07f5f' }), cheveux: new T.MeshLambertMaterial({ color: '#2a1d17' }), levre: new T.MeshLambertMaterial({ color: '#7d4a3c' }), pied: new T.MeshLambertMaterial({ color: '#14181f' }) }; this.corps = Array.from({ length: 13 }, () => this.corpsNeuf(T)); this.numeros = {};
    this.regler(plan({ cle: 'essai', genre: 'cf', but: true }), { att: ['#224488', '#ffffff'], def: ['#aa2233', '#ffffff'], ga: '#f59e0b', tireur: { num: 9 } }); this.taille(320, 214); this.pose(1.9); r.render(S, this.cam); this.plan = null;
  }
  corpsNeuf(T) {
    const g = this.g, k = this.commun, m = { a: new T.MeshLambertMaterial(), b: new T.MeshLambertMaterial(), c: new T.MeshLambertMaterial(), n: new T.MeshBasicMaterial({ transparent: true, depthWrite: false }) }, tout = new T.Group(), axe = new T.Group(), haut = new T.Group(), P = (p, geo, mat, x, y, z) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = mat !== m.n; p.add(o); return o; };
    axe.position.y = .93; tout.add(axe); axe.add(haut); P(axe, g.bassin, m.b, 0, 0, 0).scale.z = .72; P(haut, g.torse, m.a, 0, .31, 0).scale.z = .6; P(haut, g.epaule, m.a, 0, .54, 0); P(haut, g.cou, k.peau, 0, .65, 0); const tete = new T.Group(); tete.position.y = .79; haut.add(tete); P(tete, g.tete, k.peau, 0, 0, 0).scale.set(.92, 1.14, 1); const ch = P(tete, g.cheveux, k.cheveux, 0, .022, -.012); ch.rotation.x = -.28;
    for (const x of [-1, 1]) { P(tete, g.oeil, k.cheveux, x * .04, .012, .1); const so = P(tete, g.sourcil, k.cheveux, x * .042, .042, .101); so.rotation.z = -x * .1; } P(tete, g.nez, k.peau, 0, -.012, .112); const bouche = P(tete, g.bouche, k.levre, 0, -.062, .096); [...tete.children].slice(2).forEach(o => { o.castShadow = false; });
    const dos = P(haut, g.dos, m.n, 0, .36, -.128); dos.rotation.y = Math.PI; dos.rotation.x = .04;
    const bras = [-1, 1].map(c => { const e = new T.Group(); e.position.set(c * .235, .54, 0); haut.add(e); P(e, g.manche, m.a, 0, -.1, 0); const co = new T.Group(); co.position.y = -.27; e.add(co); P(co, g.bras, k.peau, 0, -.12, 0); const mn = P(co, g.main, k.peau, 0, -.28, 0); return { e, co, mn }; });
    const jambes = [-1, 1].map(c => { const e = new T.Group(); e.position.set(c * .095, -.05, 0); axe.add(e); P(e, g.short, m.b, 0, -.13, 0); P(e, g.cuisse, k.peau, 0, -.24, 0); const ge = new T.Group(); ge.position.y = -.43; e.add(ge); P(ge, g.mollet, m.c, 0, -.2, 0); P(ge, g.pied, k.pied, 0, -.41, 0); return { e, ge }; });
    this.s.add(tout); return { tout, axe, haut, tete, bouche, bras, jambes, m };
  }
  // Remet un corps droit, puis applique la pose demandée. ph : phase de course, v : ampleur de la foulée.
  tenir(c, x, z, ry, { v = 0, ph = 0, saut = 0, penche = 0, repos = 0 } = {}) {
    c.tout.visible = true; c.tout.position.set(x, 0, z); c.tout.rotation.set(0, ry, 0); c.axe.rotation.set(penche + v * .16, 0, 0); c.axe.position.y = .93 + saut + Math.abs(Math.sin(ph)) * .05 * v - .03 * v; c.haut.rotation.set(0, Math.sin(ph) * .12 * v, 0); c.tete.rotation.set(-penche * .6, 0, 0);
    c.jambes.forEach((j, i) => { const s = Math.sin(ph + i * Math.PI); j.e.rotation.set(-s * .85 * v, 0, (i ? 1 : -1) * .05); j.ge.rotation.set((v ? Math.max(0, Math.cos(ph + i * Math.PI)) * 1.25 * v + .12 : .04), 0, 0); });
    c.bras.forEach((b, i) => { const s = Math.sin(ph + i * Math.PI); b.e.rotation.set(s * .8 * v + Math.sin(repos + i) * .03, 0, (i ? 1 : -1) * (.14 + .06 * v)); b.co.rotation.set(-.2 - 1.1 * v, 0, 0); });
  }
  regler(P, E) {
    const T = this.T; this.plan = P; this.gonfle = true; this.eq = E; const C = this.corps; for (const c of C) { c.tout.visible = false; c.dernier = null; }
    const habille = (c, [a, b], num) => { c.m.a.color.set(a); c.m.b.color.set(b); c.m.c.color.set(a); const enc = lum(a) > 140 ? '#141a22' : '#ffffff', k = (num ?? '') + enc; c.m.n.map = this.numeros[k] ||= (() => { const t = document.createElement('canvas'); t.width = t.height = 128; const x = t.getContext('2d'); x.fillStyle = enc; x.font = '800 92px system-ui,Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num ?? '', 64, 70); const q = new T.CanvasTexture(t); q.colorSpace = T.SRGBColorSpace; return q; })(); c.m.n.needsUpdate = true; };
    habille(C[0], E.att, E.tireur.num); habille(C[1], [E.ga, E.ga], 1); C[1].m.b.color.set('#1a2230'); const na = E.numA || [8, 10, 11, 7], nd = E.numD || [4, 5, 3, 2, 6, 8];
    for (let i = 0; i < 4; i++) habille(C[2 + i], E.att, na[i]); for (let i = 0; i < 6; i++) habille(C[6 + i], E.def, nd[i]); habille(C[12], E.def, 20);
    const c = new T.Color(), h = suite('foule'), sombre = ['#1a2230', '#2b3646', '#525f72', '#d5dbe3', '#7a4a3a', '#33506f'], K = E.att, D = E.def; for (const m of this.foule) { m.userData.l.forEach(([, ry, r], i) => { const x = h(), q = ry < 0 ? D : K; c.set(x < .42 ? q[0] : x < .58 ? q[1] : sombre[Math.floor(h() * 6)]); c.multiplyScalar(.75 + h() * .35 - r * .008); m.setColorAt(i, c); }); m.instanceColor.needsUpdate = true; }
    this.panneaux.forEach((p, i) => p.material.color.set(i % 4 === 0 ? K[0] : i % 4 === 2 ? K[1] : '#152a45').multiplyScalar(.6));
  }
  pose(t) {
    const P = this.plan, C = this.corps, b = ballon(P, t), ux = P.x / P.d, uz = P.z / P.d, vers = Math.atan2(-ux, -uz), apres = t - P.T1, joie = P.but && apres > 0, F = P.fin3, cot = P.cote; this.b = b; this.balle.position.set(b.x, b.y, b.z); this.balle.rotation.set(-b.r, b.r * .3, 0);
    const regarde = (x, z) => Math.atan2(b.x - x, b.z - z), pasc = (c, x, z, ry, plus = {}) => { const d = c.dernier; let v = 0; if (d && t > d.t) v = borne(Math.hypot(x - d.x, z - d.z) / (t - d.t) / 6, 0, 1); else if (d && t === d.t) v = d.v; const w = d ? mix(d.v, v, .35) : v, ph = (d ? d.ph : 0) + (d ? Math.max(0, t - d.t) : 0) * (5 + 7 * w); c.dernier = { x, z, t, v: w, ph }; this.tenir(c, x, z, ry, { v: w, ph, repos: t * 2 + x, ...plus }); };
    // Le tireur : il prend son élan, frappe, puis fête ou se prend la tête.
    const S = C[0], lat = { x: uz, z: -ux }, pied = .24, ax = P.x + ux * .5 - lat.x * pied, az = P.z + uz * .5 - lat.z * pied, elan = P.genre === 'pen' ? 3.6 : P.genre === 'cf' ? 4.2 : 4.8, dep = P.genre ? P.T0 - .95 : 0, k = P.genre ? borne((t - dep) / (P.T0 - dep), 0, 1) : t / P.T0, r = elan * (1 - Math.min(1, P.genre ? k * k * .35 + k * .65 : k)), ecart = P.genre ? r * .42 : 0;
    let sx = ax + ux * r - lat.x * ecart, sz = az + uz * r - lat.z * ecart, ry = Math.atan2(P.x - sx - ux * .8, P.z - sz - uz * .8); if (t > P.T0) { const q = Math.min(.5, t - P.T0); sx -= ux * q * 1.5; sz -= uz * q * 1.5; ry = vers; }
    if (joie) { const q = Math.max(0, apres - .55), rr = q * 4.6; sx = ax - ux * .75 + cot * rr * .55; sz = az - uz * .75 + rr * .5 * (P.z < 13 ? 1 : -.2); ry = mix(vers, vers > 0 ? .5 * cot : -.5 * cot, 0); ry = q > 0 ? cot * .9 : vers; }
    pasc(S, sx, sz, ry); const f = t - P.T0; if (f > -.24 && f < .42) { const j = S.jambes[1], a = f < 0 ? mix(0, 1.05, doux((f + .24) / .15)) : mix(1.05, -1.35, doux(f / .13)); const s = f > .13 ? mix(-1.35, 0, doux((f - .13) / .29)) : f < -.09 ? a : f < .0 ? mix(1.05, .5, doux((f + .09) / .09)) : mix(.5, -1.35, doux(f / .13)); j.e.rotation.x = s; j.ge.rotation.x = f < 0 ? 1.3 * doux((f + .24) / .14) * (1 - doux((f + .07) / .1) * .7) : .15; S.jambes[0].e.rotation.x = f < 0 ? -.35 : .1; S.jambes[0].ge.rotation.x = .3; S.axe.rotation.x = .12; S.bras[0].e.rotation.set(-.9, 0, -.9); S.bras[1].e.rotation.set(.8, 0, .5); }
    if (joie && apres > .3) { const m = doux((apres - .3) / .3); S.bras.forEach((q, i) => { q.e.rotation.set(-.35 * m, 0, (i ? 1 : -1) * mix(.2, 2.45, m)); q.co.rotation.set(-.15, 0, 0); }); S.tete.rotation.x = -.25 * m; }
    if (!P.but && apres > .25) { const m = doux((apres - .25) / .35); S.bras.forEach((q, i) => { q.e.rotation.set(-2.5 * m, 0, (i ? -1 : 1) * .35 * m); q.co.rotation.set(-2.1 * m, 0, 0); }); S.tete.rotation.x = .35 * m; }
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
    const g = this.filet.geometry.attributes.position, fond = -1.55 + F.y * .28, i0 = P.but ? t - P.T1 - fond / ((F.z - P.z) / P.vol) : -1, fx = borne(F.x, -3.4, 3.4); if (i0 > 0 || this.gonfle) { const a = i0 > 0 ? .62 * Math.exp(-2.1 * i0) * Math.cos(Math.max(0, i0 - .1) * 7) * Math.min(1, i0 * 12) : 0, R = this.repos, B = g.array; for (let i = 0; i < R.length; i += 3) { const d2 = ((R[i] - fx) ** 2 + (R[i + 1] - F.y) ** 2) / 1.5, w = R[i + 2] < -.3 && Math.abs(R[i]) < POTEAU - .01 && R[i + 1] > .05 ? Math.exp(-d2) * a : 0; B[i + 2] = R[i + 2] - w; B[i + 1] = R[i + 1] + w * .15; } g.needsUpdate = true; this.gonfle = i0 > 0; }
    // Public
    this.foule.forEach((m, i) => { m.position.y = joie ? Math.abs(Math.sin(apres * 7 + i * 1.1)) * .42 * Math.min(1, apres * 3) : Math.sin(t * 2 + i * 2) * .03; });
    // Caméra : derrière le tireur, elle suit le ballon. Après un but, elle vient sur la joie du buteur.
    const cam = this.cam, cf = P.genre === 'cf', av = doux((t - P.T0 - .04) / (P.vol * 1.05)), cs = Math.sign(F.x) || 1, l0 = lat.x > 0 ? cs : -cs, pres = P.seance ? 9.5 : 8.6, rec = P.genre === 'pen' ? 5.6 : cf ? 6.4 : 6.2;
    let cx = mix(P.x + ux * rec + lat.x * l0 * 1.5, F.x * .45 + ux * 3, av), cz = mix(P.z + uz * rec + lat.z * l0 * 1.5, pres, av), cy = mix(cf ? 2.7 : 2.2, 1.75, av) + (cf ? Math.sin(av * Math.PI) * 1.5 : 0), vx = mix(P.x * .4, F.x * .42, av), vy = mix(cf ? .55 : .7, 1.15, av), vz = 0, fo = mix(cf ? 38 : 42, 44, av);
    if (apres > 0) cz -= Math.min(1.2, apres * .8);
    const gros = P.but ? apres > .95 : apres > .95; this.gros = gros && !P.seance; if (this.gros) { const q = apres - .95; cx = sx + cot * 2.4 - cot * q * .3; cz = sz + (P.but ? 4.4 - q * .4 : -3.4 + q * .25); if (!P.but) cx = sx + cot * (.7 + q * .2); cy = P.but ? 1.25 : 1.6; vx = sx - cot * .4 * +P.but; vy = P.but ? 1.35 : 1.45; vz = sz; fo = 40; }
    cam.position.set(cx, cy, cz); cam.fov = fo; cam.updateProjectionMatrix(); cam.lookAt(vx, vy, vz); const lx = this.gros ? sx : P.x * .5, lz = this.gros ? sz : P.z * .5; this.lampe.position.set(lx - 14, 26, lz + (this.gros && !P.but ? -18 : 16)); this.lampe.target.position.set(lx, 0, lz);
  }
  taille(w, h) { const d = Math.min(this.leger ? 1 : 2, racine.devicePixelRatio || 1); if (this.w === w && this.h === h && this.dp === d) return; this.w = w; this.h = h; this.dp = d; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.cam.aspect = w / h; }
  // Appelée à chaque image du match. P : plan en cours ou rien.
  montrer(P, t, equipes) {
    if (this.emprunt) return true; // la salle d'interview se sert de l'image
    const c = this.toile; if (!P || !this.pret) { if (!c.hidden) c.hidden = true; if (!P) this.plan = null; this.avant = 0; return false; }
    if (c.hidden) c.hidden = false; const w = c.clientWidth, h = c.clientHeight; if (!w || !h) return true; if (this.plan !== P) this.regler(P, equipes()); this.taille(w, h);
    // Appareil lent : ombres et finesse en moins.
    const n = performance.now(), d = n - this.avant; if (this.avant && d < 500) { this.lent = (this.lent || 16) * .92 + d * .08; if (this.lent > 45 && !this.leger) { this.leger = true; this.r.shadowMap.autoUpdate = false; this.lampe.castShadow = false; } } this.avant = n;
    this.pose(t); this.r.render(this.s, this.cam); return true;
  }
}
racine.Scene3D = Object.assign(Scene3D, { plan, ballon, suite });
})(typeof window === 'undefined' ? globalThis : window);
