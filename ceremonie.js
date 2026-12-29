/* Cérémonies : le but rejoué en 3D simple dans un canvas, et les confettis.
   Aucune donnée ici : le jeu dit qui marque, comment, et avec quelles couleurs. */
(function (racine) {
'use strict';
const melange = (a, b, k) => a + (b - a) * k, doux = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k), lum = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000; }, ecart = (a, b) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); return Math.abs((x >> 16) - (y >> 16)) + Math.abs((x >> 8 & 255) - (y >> 8 & 255)) + Math.abs((x & 255) - (y & 255)); };
const hachage = t => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

/* ----- Le but rejoué. Repère en mètres : x le long de la ligne de but, y distance à cette ligne, z hauteur. ----- */
class RejeuBut {
  // but : { geste, d (distance), cle } ; tenues : { att: [couleur, couleur2], def: [couleur, couleur2] } ; num : numéro du buteur
  // scene : rend la scène 3D du match, ou rien. Sans 3D, le but est dessiné à plat.
  constructor(toile, but, tenues, num, nom, scene) {
    this.toile = toile; this.c = toile.getContext('2d'); this.but = but; const [a, b] = tenues.att; let [c, d] = tenues.def; if (ecart(a, c) < 150) [c, d] = ecart(a, d) >= 150 ? [d, c] : [lum(a) > 128 ? '#1b2430' : '#f4f4f4', c];
    this.t = { a: [a, b], d: [c, d], g: ['#f59e0b', '#1b2430'] }; this.num = num; this.nom = nom; this.scene = scene; const h = k => hachage(but.cle + k); this.s = h('s') < .5 ? -1 : 1; this.h = h; this.creer(); this.horloge = 0;
  }
  creer() {
    const s = this.s, h = this.h, coin = [(h('c') < .5 ? -1 : 1) * 3.15, 0, 2.02 + h('z') * .14], D = this.but.d || 20, A = [], B = [], act = (eq, cles, o = {}) => (A.push({ eq, cles, ...o }), A[A.length - 1]), vol = (t0, t1, de, a, arc = 0, courbe = 0) => B.push({ t0, t1, de, a, arc, courbe }), tenu = (t0, t1, qui, dx = .45, dy = -.55) => B.push({ t0, t1, qui, dx, dy });
    const defense = (l, vers = .35) => l.forEach(([x, y], i) => act('d', [[0, x * s, y], [2.4, melange(x * s, 0, vers) + (h('d' + i) - .5) * 2, Math.max(3, y - 4)]]));
    let tir, vole, G = [[0, 0, 1.1], [9, 0, 1.1]], fin = coin.slice(), saut = null;
    const frappe = (de, d, arc, courbe) => { vole = d; vol(tir, tir + d, de, fin, arc, courbe); };
    const g = this.but.geste;
    if (g === 'coupfranc') {
      const x = 5.5 * s; tir = 1.7; B.push({ t0: 0, t1: tir, de: [x, D, .12], a: [x, D, .12] }); this.buteur = act('a', [[0, x + 2.6 * s, D + 4.6], [.7, x + 2.6 * s, D + 4.6], [tir, x + .35 * s, D + .35], [tir + 1.4, x - .6 * s, D - 1.6]]); act('a', [[0, x - 1.6 * s, D + 2.4], [2.6, x - 2.4 * s, D + 1]]);
      const L = Math.hypot(x, D), ux = -x / L, uy = -D / L; for (let i = 0; i < 5; i++) { const k = i - 1.4, X = x + ux * 9.15 - uy * k * .62 * s, Y = D + uy * 9.15 + ux * k * .62 * s; act('d', [[0, X, Y], [9, X, Y]], { bond: [tir + .05, tir + .75, .5] }); }
      defense([[-7, 10], [9, 9]], .1); act('a', [[0, -5 * s, 13], [2.6, -3 * s, 6]]); frappe([x, D, .15], .55 + D / 38, 1.35, 1.5 * -s);
    } else if (g === 'retourne' || g === 'volee' || g === 'tete') {
      const T = { retourne: [1.4 * s, 9.6, 2.05], volee: [-3.2 * s, 15.5, .95], tete: [-1.8 * s, 9.4, 1.05] }[g], ailier = g === 'volee' ? [20 * s, 23] : [24 * s, 9]; tir = 2.05; act('a', [[0, ailier[0] + 1.5 * s, ailier[1] + 7], [.75, ailier[0], ailier[1]], [2.4, ailier[0] - 1.4 * s, ailier[1] - 1.8]]); tenu(0, .8, 0); vol(.8, tir, [ailier[0], ailier[1] - .5, .15], T, 2.7);
      this.buteur = act('a', [[0, T[0] - 4.5 * s, T[1] + 9], [tir - .32, T[0], T[1] + .35], [tir + .5, T[0] + (g === 'tete' ? .5 * s : 0), T[1] - (g === 'tete' ? 1.8 : .2)], [tir + 1.4, T[0] + .4 * s, T[1] - 1.9]], g === 'volee' ? { bond: [tir - .2, tir + .25, .22], pivot: [tir - .25, tir, tir + .45, -.5 * s] } : g === 'tete' ? { bond: [tir - .3, tir + .4, .55], pivot: [tir - .3, tir - .02, tir + 1.1, 1.25 * s], reste: 1 } : { bond: [tir - .36, tir + .42, 1.05], pivot: [tir - .36, tir + .02, tir + .55, -2.35 * s] });
      defense([[3, 11], [-5, 7.5], [8, 13], [-9, 15]]); act('a', [[0, -9 * s, 22], [2.4, -6 * s, 12]]); frappe(T, .26 + T[1] / 32, g === 'retourne' ? .5 : .28, 0);
    } else if (g === 'solo') {
      const P = [[0, -15 * s, 42], [.75, -8 * s, 35], [1.3, -11 * s, 29], [1.95, -2.5 * s, 23.5], [2.5, -5.5 * s, 17], [3.1, 1.2 * s, 10.5], [4.3, 2 * s, 7.5]]; tir = 3.2; this.buteur = act('a', P); tenu(0, tir, 0, .35, -.7);
      [[1, .55, -1], [2, .5, 1], [3, .5, -1], [4, .45, 1]].forEach(([i, r, q]) => { const [t, x, y] = P[i]; act('d', [[0, x + 1.5 * s, y - 9], [t - .12, x + r, y - 1.1], [t + .5, x + r * 2 * q, y + 1.1], [4.5, x + r * 3 * q, y - .5]], { pivot: [t - .05, t + .28, t + 1.3, 1.15 * q], reste: 1 }); }); act('a', [[0, 9 * s, 36], [3.2, 7 * s, 13]]);
      G = [[0, 0, 1.1], [2.2, 0, 2], [3.1, .6 * s, 5.2], [9, .6 * s, 5.2]]; fin = [-2.7 * s, 0, 1.15]; frappe([1.4 * s, 9.9, .12], .5, .35, 0);
    } else if (g === 'lob') {
      const x = 4 * s; tir = 1.5; act('a', [[0, -12 * s, D + 9], [2.4, -9 * s, D + 5]]); tenu(0, .35, 0); vol(.35, 1.05, [-11.5 * s, D + 8, .12], [x - .3 * s, D + .6, .12]); this.buteur = act('a', [[0, x + 1.5 * s, D + 6], [1.05, x, D + 1], [tir, x - .25 * s, D + .15], [tir + 1.8, x - 1 * s, D - 4]]); tenu(1.05, tir, 1, -.25 * s, -.5);
      defense([[-2, D - 7], [8, D - 6]], .3); fin = [coin[0] * .5, 0, 1.5]; frappe([x - .25 * s, D - .3, .15], 1.05 + D / 48, 3.4 + D / 9, 0); G = [[0, 0, 13], [tir, .4 * s, 14.5], [tir + vole * .66, melange(x, fin[0], .72), 11], [tir + vole, melange(x, fin[0], .8), 7.5], [9, melange(x, fin[0], .8), 6.5]]; saut = [tir + vole * .5, tir + vole * .84, .95];
    } else if (g === 'collectif') {
      const P = [[-12, 39], [-3, 33], [-13, 27], [-2, 22.5], [9, 17], [1.5, 9.5]].map(([x, y]) => [x * s, y]), R = [0, 1, 2, 1, 3, 4], dep = [[-14, 43], [-4, 37], [-14, 33], [10, 27], [-3, 22]].map(([x, y]) => [x * s, y]); let t = .3;
      for (let i = 0; i < 5; i++) { const q = act('a', [[0, ...dep[i]]]); if (i === 4) this.buteur = q; } const pass = .4, garde = .16; A[0].cles.push([.3, ...P[0]]); for (let i = 0; i < 5; i++) { const de = P[i], a = P[i + 1]; vol(t, t + pass, [de[0], de[1] - .5, .12], [a[0], a[1] - .3, .12]); A[R[i + 1]].cles.push([t + pass, ...a]); t += pass; tenu(t, t + garde, R[i + 1], .2, -.45); t += garde; } B.unshift({ t0: 0, t1: .3, de: [P[0][0], P[0][1] - .5, .12], a: [P[0][0], P[0][1] - .5, .12] });
      A.forEach((x, i) => { const z = x.cles.at(-1); x.cles.push([z[0] + 1.6, z[1] * .9, Math.max(6, z[2] - (i === 4 ? 1.8 : 5))]); }); tir = t; defense([[-7, 30], [2, 25], [-6, 19], [5, 13], [-2, 8]], .2); fin = [coin[0], 0, .7]; frappe([P[5][0] + .2, P[5][1] - .75, .12], .5, .2, 0);
    } else if (g === 'talon') {
      const T = [2.6 * s, 4.4, .3]; tir = 1.75; act('a', [[0, 21 * s, 15], [.95, 16.5 * s, 5], [2.4, 14 * s, 3.5]]); tenu(0, 1, 0); vol(1, tir, [16 * s, 4.6, .12], T, .25); this.buteur = act('a', [[0, -4 * s, 15], [tir - .06, T[0] - .2 * s, T[1] + .1], [tir + .7, T[0] + .9 * s, T[1] - .5]], { pivot: [tir - .15, tir + .04, tir + .5, -.4 * s] }); defense([[1, 6.5], [-3, 9], [8, 10]], .1); fin = [-2.8 * s, 0, .75]; frappe(T, .34, .12, 0); G = [[0, 1.6 * s, .9], [9, 1.9 * s, .9]];
    } else { // frappe lointaine
      const x = 4.5 * -s; tir = 1.75; act('a', [[0, -15 * -s, D + 5], [2.6, -12 * -s, D]]); tenu(0, .35, 0); vol(.35, 1.1, [-14.5 * -s, D + 4.2, .12], [x + .2, D + 2.3, .12]); this.buteur = act('a', [[0, x + 2.5 * -s, D + 9], [1.1, x, D + 2.9], [tir, x + .3 * s, D + .35], [tir + 1.4, x + .5 * s, D - 1.5]]); tenu(1.1, tir, 1, .15, -.6);
      defense([[-2, D - 6], [5, D - 7], [-7, 13], [3, 11]], .2); act('a', [[0, 6 * -s, 21], [3, 5 * -s, 12]]); frappe([x + .3 * s, D - .3, .15], .42 + D / 40, .75, 1.5 * s);
    }
    if (!saut) saut = [tir + vole * .45, tir + vole + .5, .75]; const loin = Math.abs(fin[0]) > 2, gx = G.at(-1)[1]; if (g !== 'lob') { const k = Math.sign(fin[0]); G = G.filter(p => p[0] < tir); G.push([tir + vole * .4, ...(G.length ? G.at(-1).slice(1) : [0, 1.1])], [tir + vole + .15, melange(gx, fin[0], loin ? .52 : .4), .9], [9, melange(gx, fin[0], .56), .9]); }
    act('g', G, { bond: saut, pivot: g === 'lob' ? [saut[0], saut[0] + .3, 99, .35 * -Math.sign(fin[0])] : [saut[0], tir + vole, tir + vole + 1.6, 1.25 * -Math.sign(fin[0] - gx || 1)], reste: 1 });
    const filet = [fin[0] * 1.02, -1.55, fin[2] * .8], sol = [fin[0] * .98, -1.3, .12]; vol(tir + vole, tir + vole + .09, fin, filet); vol(tir + vole + .09, tir + vole + .8, filet, sol, 0); B.push({ t0: tir + vole + .8, t1: 99, de: sol, a: sol });
    Object.assign(this, { A, B, tir, vole, fin, filet, entree: tir + vole, D }); this.duree = this.entree + 1.55; this.cam = g === 'lob' ? [24, 5.2] : [18, 3.7];
  }
  place(a, t) { const K = a.cles; let i = 0; while (i < K.length - 1 && K[i + 1][0] <= t) i++; const p = K[i], q = K[i + 1]; if (!q) return [p[1], p[2], 0]; const k = Math.max(0, Math.min(1, (t - p[0]) / (q[0] - p[0]))), v = Math.hypot(q[1] - p[1], q[2] - p[2]) / (q[0] - p[0]); return [melange(p[1], q[1], k), melange(p[2], q[2], k), v]; }
  ballon(t) {
    const b = this.B.find(b => t >= b.t0 && t < b.t1) || this.B[this.B.length - 1]; if (b.qui !== undefined) { const [x, y] = this.place(this.A[b.qui], t); return [x + b.dx, y + b.dy + Math.sin(t * 9) * .12, .12]; }
    const k = Math.min(1, (t - b.t0) / (b.t1 - b.t0)), c = 4 * k * (1 - k); return [melange(b.de[0], b.a[0], k) + (b.courbe || 0) * c, melange(b.de[1], b.a[1], k), Math.max(.12, melange(b.de[2], b.a[2], k) + (b.arc || 0) * c)];
  }
  // Position lissée du ballon : la caméra la suit sans à-coups.
  suivi(t) { let x = 0, y = 0; for (let i = -4; i <= 4; i++) { const b = this.ballon(Math.max(0, Math.min(this.tir, t + i * .16))); x += b[0]; y += b[1]; } return [x / 9, y / 9]; }
  // Ralenti pendant le tir.
  temps(h) { const a = this.tir - .22, b = this.entree + .1; if (h < a) return h; const r = .36, dr = (b - a) / r; return h < a + dr ? a + (h - a) * r : b + (h - a - dr); }
  get total() { const a = this.tir - .22, b = this.entree + .1; return a + (b - a) / .36 + this.duree - b; }
  // Attend la scène 3D, quatre secondes au plus.
  async preparer3d() {
    const S = this.scene?.(); if (!S || this.trois) return; const essai = this.essai = {}; let ok = false; try { ok = await Promise.race([S.preparer(), new Promise(r => setTimeout(r, 4000))]); } catch { } if (!ok || this.essai !== essai || !this.toile.isConnected) return; this.trois = S; S.emprunt = true; S.toile.hidden = false; this.toile.after(S.toile);
  }
  demarrer(fini, boucle) {
    this.arreter(); this.horloge = 0; if (this.scene) { this.dessiner(0); const e = this.preparer3d(), q = this.essai; e.then(() => { if (this.essai === q && q) this.lancer(fini, boucle); }); if (!q) this.lancer(fini, boucle); } else this.lancer(fini, boucle);
  }
  async figer(t) { this.arreter(); this.dessiner(t); await this.preparer3d(); if (this.trois) this.dessiner(t); }
  lancer(fini, boucle) {
    let av = 0; const pas = ms => { const dt = av ? Math.min(.05, (ms - av) / 1000) : 0; av = ms; this.horloge += dt; this.dessiner(this.temps(this.horloge)); if (this.horloge >= this.total) { fini?.(); fini = null; if (!boucle) { this.image = 0; return; } this.horloge = 0; } this.image = requestAnimationFrame(pas); }; this.image = requestAnimationFrame(pas);
  }
  arreter() { if (this.image) cancelAnimationFrame(this.image); this.image = 0; this.essai = null; if (this.trois) { this.trois.rendre(); this.trois = null; } }
  // Caméra : derrière l'attaque, puis elle se rapproche du but pendant le tir. bas : plus près du terrain, pour la 3D.
  camera(t, W, H, bas) {
    const s = this.s, k = doux((t - this.tir + .5) / (this.vole + .7)), S = this.suivi(Math.min(t, this.tir));
    return [[melange(-s * 4 + S[0] * .32, this.fin[0] * -.7, k), melange(Math.max(S[1], 14) + (bas ? 15.5 : 19.5), this.cam[0] - (bas ? 5 : 0), k), melange(bas ? 5.2 : 8.8, this.cam[1] - (bas ? 1.1 : 0), k)], [melange(S[0] * (bas ? .85 : .62), this.fin[0] * .55, k), melange(Math.max(5, S[1] * (bas ? .72 : .6)), 0, k), melange(.8, 1.5, k)], Math.min(H * 2.05, Math.max(W * 1.02, Math.min(W * 1.45, H * .95))) * melange(1, 1.14, k)];
  }
  sauter(a, t) { return a.bond && t > a.bond[0] && t < a.bond[1] ? Math.sin((t - a.bond[0]) / (a.bond[1] - a.bond[0]) * Math.PI) * a.bond[2] : 0; }
  pivoter(a, t) { let ang = 0; if (a.pivot) { const [t0, t1, t2, A] = a.pivot; ang = t < t0 ? 0 : t < t1 ? A * doux((t - t0) / (t1 - t0)) : t < t2 ? A : a.reste ? A * (1 - doux((t - t2) / .8)) : A * (1 - doux((t - t2) / .4)); if (!a.reste && t >= t1 && t < t2) ang = A * (1 - doux((t - t1) / (t2 - t1))); } return ang; }
  dessiner(t) {
    if (this.trois) { if (this.trois.rejouer(this, t)) return; this.trois.rendre(); this.trois = null; }
    const T = this.toile, r = T.getBoundingClientRect(), dpr = Math.min(2, racine.devicePixelRatio || 1), W = Math.round(r.width * dpr) || T.width, H = Math.round(r.height * dpr) || T.height; if (T.width !== W || T.height !== H) { T.width = W; T.height = H; } const c = this.c, s = this.s;
    const B = this.ballon(t), [P, Q, f] = this.camera(t, W, H);
    const n = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, d = n([Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]]), u0 = n([d[1], -d[0], 0]), u1 = [u0[1] * d[2] - u0[2] * d[1], u0[2] * d[0] - u0[0] * d[2], u0[0] * d[1] - u0[1] * d[0]];
    const pr = (x, y, z = 0) => { const v = [x - P[0], y - P[1], z - P[2]], q = Math.max(.6, v[0] * d[0] + v[1] * d[1] + v[2] * d[2]); return [W / 2 + f * (v[0] * u0[0] + v[1] * u0[1] + v[2] * u0[2]) / q, H / 2 - f * (v[0] * u1[0] + v[1] * u1[1] + v[2] * u1[2]) / q, f / q]; };
    const poly = (l, col) => { c.fillStyle = col; c.beginPath(); l.forEach((p, i) => { const q = pr(...p); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.fill(); }, trait = (l, e, col) => { c.strokeStyle = col; for (let i = 1; i < l.length; i++) { const a = pr(...l[i - 1]), b = pr(...l[i]); if (a[2] > f / 1.5 || b[2] > f / 1.5) continue; c.lineWidth = Math.max(.7 * dpr, e * (a[2] + b[2]) / 2); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } };
    // Tribune, panneaux, pelouse
    const hz = pr(0, -7, 0)[1], g = c.createLinearGradient(0, 0, 0, Math.max(1, hz)); g.addColorStop(0, '#050a14'); g.addColorStop(1, '#14233c'); c.fillStyle = g; c.fillRect(0, 0, W, H); const eclair = t > this.entree ? Math.max(0, 1 - (t - this.entree) * .8) : 0;
    poly([[-60, -8, 0], [60, -8, 0], [60, -8, 1.7], [-60, -8, 1.7]], '#0a1424'); poly([[-60, -8, 1.7], [60, -8, 1.7], [60, -20, 11], [-60, -20, 11]], '#101d33');
    this.foule ||= Array.from({ length: 11 * 84 }, (_, i) => { const x = i % 84, j = i / 84 | 0, h = hachage('f' + i); return h < .1 ? null : { x: (x - 41.5) * 1.12 + (h - .5) * .5, j, p: h * 40, c: h < .28 ? 0 : h < .4 ? 1 : h < .7 ? 2 : 3 }; }).filter(Boolean); const tas = [[], [], [], []];
    for (const f of this.foule) { const q = pr(f.x, -8.4 - f.j * 1.08, 2.15 + f.j * .84); if (q[0] < -20 || q[0] > W + 20 || q[1] < -20) continue; const e = q[2] * .27; tas[f.c].push([q[0], q[1] - (eclair ? Math.abs(Math.sin(t * 8 + f.p)) * e * 1.6 : 0), e, f.p]); }
    [this.t.a[0], this.t.a[1], '#46597a', '#2a3a56'].forEach((col, i) => { c.fillStyle = col; c.globalAlpha = i < 2 ? .8 : .9; c.beginPath(); for (const [x, y, e] of tas[i]) { c.moveTo(x + e, y); c.arc(x, y, e, 0, 7); c.rect(x - e * 1.15, y + e * .9, e * 2.3, e * 1.5); } c.fill(); }); c.globalAlpha = 1;
    if (eclair) for (const [x, y, e, p] of tas[2]) if (hachage(p + '|' + Math.floor(t * 9)) < .035) { const r = c.createRadialGradient(x, y, 0, x, y, e * 4); r.addColorStop(0, `rgba(255,255,255,${eclair})`); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(x - e * 4, y - e * 4, e * 8, e * 8); }
    for (let i = -6; i < 6; i++) poly([[i * 8, -6, 0], [i * 8 + 7.9, -6, 0], [i * 8 + 7.9, -6, .95], [i * 8, -6, .95]], i % 2 ? this.t.a[0] : '#0d1b30');
    for (let i = -1; i < 11; i++) poly([[-48, i * 5.5 - .5, 0], [48, i * 5.5 - .5, 0], [48, i * 5.5 + 5.1, 0], [-48, i * 5.5 + 5.1, 0]], i % 2 ? '#1c7445' : '#22824f'); 
    const L = '#eef6efd0', arc = []; for (let i = 0; i <= 14; i++) { const a = -.925 + i / 14 * 1.85; arc.push([Math.sin(a) * 9.15, 11 + Math.cos(a) * 9.15]); } trait([[-34, 0], [34, 0]], .12, L); trait([[-20.16, 0], [-20.16, 16.5], [20.16, 16.5], [20.16, 0]], .12, L); trait([[-9.16, 0], [-9.16, 5.5], [9.16, 5.5], [9.16, 0]], .12, L); trait(arc, .12, L); for (const x of [-34, 34]) trait(Array.from({ length: 21 }, (_, i) => [x, i * 3]), .12, L);
    // Filet, poussé par le ballon
    const choc = t > this.entree ? Math.exp(-(t - this.entree) * 2.6) * Math.cos((t - this.entree) * 13) : 0, F = this.filet, fil = (x, z) => { const e = Math.exp(-((x - F[0]) ** 2 + (z - F[2]) ** 2) * 1.3) * (t > this.entree ? .55 + choc * .5 : 0); return [x, -.7 - (2.44 - z) * .55 - e, z]; };
    c.globalAlpha = .55; for (let i = 0; i <= 18; i++) { const x = -3.66 + i * .4067, l = []; for (let j = 0; j <= 8; j++) l.push(fil(x, j * .305)); l.push([x, 0, 2.44]); trait(l, .018, '#ffffff'); } for (let j = 0; j <= 8; j++) { const l = []; for (let i = 0; i <= 18; i++) l.push(fil(-3.66 + i * .4067, j * .305)); trait(l, .018, '#ffffff'); for (const x of [-3.66, 3.66]) trait([[x, 0, j * .305], fil(x, j * .305)], .018, '#ffffff'); } c.globalAlpha = 1;
    // Acteurs, du plus loin au plus près
    const L2 = [[0, () => { const b = '#ffffff'; trait([[-3.66, 0, 0], [-3.66, 0, 2.44]], .13, b); trait([[3.66, 0, 0], [3.66, 0, 2.44]], .13, b); trait([[-3.72, 0, 2.44], [3.72, 0, 2.44]], .13, b); }]]; for (const a of this.A) { const [x, y, v] = this.place(a, t); L2.push([y, () => this.figure(a, pr, x, y, v, t)]); }
    L2.push([B[1] - .02, () => { const o = pr(B[0], B[1], 0), q = pr(...B), e = Math.max(2.3 * dpr, q[2] * .18); c.fillStyle = '#0006'; c.beginPath(); c.ellipse(o[0], o[1], e * 1.1, e * .45, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.strokeStyle = '#101826'; c.lineWidth = Math.max(1, e * .16); c.beginPath(); c.arc(q[0], q[1], e, 0, 7); c.fill(); c.stroke(); const a = t * 14; c.fillStyle = '#101826'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(q[0] + Math.cos(a + i * 2.094) * e * .5, q[1] + Math.sin(a + i * 2.094) * e * .5, e * .2, 0, 7); c.fill(); } }]);
    if (t > this.tir) { const e = Math.min(t, this.entree), N = 26; L2.push([Math.min(B[1], this.D) + .01, () => { for (let i = 1; i <= N; i++) { const a = this.tir + (e - this.tir) * (i - 1) / N, b = this.tir + (e - this.tir) * i / N; c.globalAlpha = .15 + .75 * i / N; trait([this.ballon(a), this.ballon(b)], .05 + .07 * i / N, '#ffd60a'); } c.globalAlpha = 1; }]); }
    L2.sort((a, b) => a[0] - b[0]).forEach(x => x[1]());
    const v = c.createRadialGradient(W / 2, H * .55, H * .35, W / 2, H * .55, Math.max(W, H) * .75); v.addColorStop(0, '#0000'); v.addColorStop(1, '#000a'); c.fillStyle = v; c.fillRect(0, 0, W, H); if (eclair > .75) { c.fillStyle = `rgba(255,255,255,${(eclair - .75) * 1.2})`; c.fillRect(0, 0, W, H); }
  }
  // Un joueur : silhouette stylisée aux couleurs du club, sans visage.
  figure(a, pr, x, y, v, t) {
    const c = this.c, [px, py, m] = pr(x, y, 0), [c1, c2] = this.t[a.eq], b = this.sauter(a, t), ang = this.pivoter(a, t);
    c.save(); c.fillStyle = '#0005'; c.beginPath(); c.ellipse(px, py, m * .48, m * .16, 0, 0, 7); c.fill(); if (a === this.buteur) { c.strokeStyle = '#ffd60a'; c.lineWidth = Math.max(1.5, m * .06); c.beginPath(); c.ellipse(px, py, m * .62, m * .22, 0, 0, 7); c.stroke(); }
    c.translate(px, py - (b + .92) * m); c.rotate(ang); c.scale(m, m); const ph = t * (3 + v * 1.3) + x, j = Math.min(.42, v * .07), al = Math.abs(ang) > .6 ? .5 : 0; c.lineCap = c.lineJoin = 'round';
    for (const q of [1, -1]) { const w = Math.sin(ph) * j * q + al * q * .6, pli = Math.max(0, Math.cos(ph) * q) * j * .6; c.strokeStyle = lum(c2) > 60 ? c2 : c1; c.lineWidth = .15; c.beginPath(); c.moveTo(q * .09, 0); c.lineTo(q * .1 + w * .5, .42); c.lineTo(q * .1 + w, .84 - pli); c.stroke(); c.strokeStyle = '#0b1220'; c.lineWidth = .12; c.beginPath(); c.moveTo(q * .1 + w, .86 - pli); c.lineTo(q * .1 + w + .03 * q, .9 - pli); c.stroke(); }
    c.fillStyle = ecart(c1, c2) > 60 ? c2 : '#101826'; c.beginPath(); c.roundRect(-.2, -.1, .4, .3, .06); c.fill(); for (const q of [1, -1]) { const w = -Math.sin(ph) * j * q * .8, haut = a.eq === 'g' && b > .1 ? -1 : a === this.buteur && t > this.entree ? -.9 : .3, M = [q * .3 + w * .25, -.52 + haut * (haut < 0 ? .22 : .5)], F = [q * .34 + w * .8, -.52 + haut * (haut < 0 ? .78 : 1.25)]; c.strokeStyle = a.eq === 'g' ? c1 : '#d3dae5'; c.lineWidth = .1; c.beginPath(); c.moveTo(...M); c.lineTo(...F); c.stroke(); if (a.eq === 'g') { c.strokeStyle = '#ffffff'; c.lineWidth = .15; c.beginPath(); c.moveTo(...F); c.lineTo(F[0], F[1] + .01); c.stroke(); } c.strokeStyle = c1; c.lineWidth = .14; c.beginPath(); c.moveTo(q * .21, -.54); c.lineTo(...M); c.stroke(); }
    c.fillStyle = c1; c.beginPath(); c.roundRect(-.25, -.64, .5, .6, .13); c.fill(); if (a.eq !== 'g') { c.fillStyle = c2; c.fillRect(-.06, -.62, .12, .56); } if (a === this.buteur && this.num != null) { c.fillStyle = c1; c.fillRect(-.17, -.5, .34, .34); c.fillStyle = lum(c1) > 140 ? '#111' : '#fff'; c.font = '700 .34px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(this.num, 0, -.32); }
    c.fillStyle = '#d3dae5'; c.beginPath(); c.arc(0, -.8, .145, 0, 7); c.fill(); c.fillStyle = '#26303f'; c.beginPath(); c.arc(0, -.84, .145, Math.PI, 0); c.fill(); c.restore();
  }
}

/* ----- Confettis et paillettes d'or ----- */
class Confettis {
  constructor(toile) { this.toile = toile; this.c = toile.getContext('2d'); this.l = []; this.or = []; this.av = 0; }
  taille() { const r = this.toile.getBoundingClientRect(), d = Math.min(2, racine.devicePixelRatio || 1), W = Math.round(r.width * d), H = Math.round(r.height * d); if (W && (this.toile.width !== W || this.toile.height !== H)) { this.toile.width = W; this.toile.height = H; } this.d = d; return [this.toile.width, this.toile.height]; }
  tourner() { if (this.image) return; this.av = 0; const pas = ms => { const dt = this.av ? Math.min(.05, (ms - this.av) / 1000) : 0; this.av = ms; this.pas(dt); this.image = this.l.length || this.or.length ? requestAnimationFrame(pas) : 0; }; this.image = requestAnimationFrame(pas); }
  lancer(couleurs, n = 130) { const [W, H] = this.taille(), d = this.d; for (let i = 0; i < n; i++) { const g = i % 2, v = (380 + Math.random() * 520) * d * Math.min(1.2, H / d / 420 + .35), a = (g ? Math.PI * 1.3 : Math.PI * 1.7) + (Math.random() - .5) * .9; this.l.push({ x: g ? W * 1.01 : -W * .01, y: H * (.55 + Math.random() * .3), vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * 7, va: (Math.random() - .5) * 13, r: (3 + Math.random() * 4) * d, c: couleurs[i % couleurs.length], t: 3 + Math.random() * 2.2 }); } this.tourner(); }
  // Les confettis encore en l'air disparaissent vite quand on passe à la suite.
  balayer() { for (const p of this.l) p.t = Math.min(p.t, .45); }
  scintiller(n = 34) { const [W, H] = this.taille(); this.or = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, v: (6 + Math.random() * 16) * this.d, r: (.6 + Math.random() * 1.5) * this.d, p: Math.random() * 7 })); this.tourner(); }
  pas(dt) {
    const [W, H] = this.taille(), c = this.c; c.clearRect(0, 0, W, H); for (const p of this.or) { p.y -= p.v * dt; p.p += dt * 2; if (p.y < -5) { p.y = H + 5; p.x = Math.random() * W; } c.globalAlpha = .25 + .45 * Math.abs(Math.sin(p.p)); c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(p.x + Math.sin(p.p) * 6, p.y, p.r, 0, 7); c.fill(); }
    for (const p of this.l) { p.t -= dt; p.vx *= 1 - 1.3 * dt; p.vy += 420 * this.d * dt; if (p.vy > 95 * this.d) p.vy += (95 * this.d - p.vy) * Math.min(1, 4 * dt); p.x += (p.vx + Math.sin(p.a) * 30 * this.d) * dt; p.y += p.vy * dt; p.a += p.va * dt; c.globalAlpha = Math.min(1, p.t); c.save(); c.translate(p.x, p.y); c.rotate(p.a * .5); c.scale(1, Math.max(.12, Math.abs(Math.cos(p.a)))); c.fillStyle = p.c; c.fillRect(-p.r, -p.r * .6, p.r * 2, p.r * 1.2); c.restore(); } c.globalAlpha = 1; this.l = this.l.filter(p => p.t > 0 && p.y < H + 20);
  }
  arreter() { if (this.image) cancelAnimationFrame(this.image); this.image = 0; this.l = []; this.or = []; }
}
racine.Ceremonie = { RejeuBut, Confettis, hachage };
})(globalThis);
