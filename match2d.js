/* Match vu du dessus, dessiné dans un canvas.
   Le moteur décide du résultat. Ce fichier met en scène : jeu courant, puis action complète pour chaque but ou occasion.
   Repère en mètres : 105 x 68. L'équipe à domicile attaque vers la droite. */
(function (racine) {
'use strict';
const L = 105, H = 68, borne = (x, a, b) => Math.max(a, Math.min(b, x)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), hasard = (a, b) => a + Math.random() * (b - a);
const lum = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; };
const ecart = (a, b) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); return Math.abs((x >> 16) - (y >> 16)) + Math.abs((x >> 8 & 255) - (y >> 8 & 255)) + Math.abs((x & 255) - (y & 255)); };

class Match2D {
  // equipes : { dom:{couleurs, joueurs:[{id,num,nom,x,y}|null]}, ext:{...} } avec x et y entre 0 et 100, comme sur le tableau tactique.
  // derby : vrai pour dessiner des tribunes pleines aux couleurs des deux camps.
  constructor(toile, equipes, derby = false) {
    this.derby = derby; this.calme = !!racine.matchMedia?.('(prefers-reduced-motion: reduce)').matches; this.toile = toile; this.ctx = toile.getContext('2d'); this.temps = 0; this.balle = { x: L / 2, y: H / 2, z: 0 }; this.porteur = null; this.vol = null; this.scene = null; this.pos = 'dom'; this.attente = 0; this.fete = null;
    const [a, b] = equipes.dom.couleurs; let [c, d] = equipes.ext.couleurs; if (ecart(a, c) < 150) [c, d] = ecart(a, d) >= 150 ? [d, c] : [lum(a) > 128 ? '#1b2430' : '#f4f4f4', c];
    this.tenues = { dom: [a, b], ext: [c, d] }; this.joueurs = []; this.placer(equipes, true); this.engager('dom');
  }
  placer(equipes, debut) {
    for (const cote of ['dom', 'ext']) equipes[cote].joueurs.forEach((j, i) => {
      let p = this.joueurs.find(p => p.cote === cote && p.i === i);
      if (!p) this.joueurs.push(p = { cote, i, x: 0, y: 0, vx: 0, vy: 0, phase: Math.random() * 9, vite: hasard(6.4, 7.6) });
      const entre = j && p.id && p.id !== j.id; Object.assign(p, j ? { id: j.id, num: j.num, nom: j.nom, prof: j.y, larg: j.x, actif: true } : { actif: false });
      if (entre) { p.x = L / 2; p.y = cote === 'dom' ? 0 : H; }
      if (debut) { const t = this.cible(p, { u: 50, v: 34 }, false); p.x = t.x; p.y = t.y; }
      if (!p.actif && this.porteur === p) this.porteur = null;
    });
  }
  // Repère propre à chaque équipe : u avance vers le but adverse.
  versU(cote, x) { return cote === 'dom' ? x : L - x; } versV(cote, y) { return cote === 'dom' ? H - y : y; }
  monde(cote, u, v) { return cote === 'dom' ? { x: u, y: H - v } : { x: L - u, y: v }; }
  equipe(cote) { return this.joueurs.filter(p => p.cote === cote && p.actif); }
  autre(c) { return c === 'dom' ? 'ext' : 'dom'; }
  cible(p, b, attaque) {
    const v0 = p.larg / 100 * H; let u, v;
    if (p.i === 0) { u = 3.5 + b.u * .09; v = 34 + (b.v - 34) * .22; }
    else if (attaque) { u = p.prof * .6 + b.u * .46 + 3; v = 34 + (v0 - 34) * 1.02 + (b.v - 34) * .14; }
    else { u = p.prof * .5 + b.u * .38; v = 34 + (v0 - 34) * .74 + (b.v - 34) * .32; }
    if (p.i) { u += Math.sin(this.temps * .7 + p.phase) * 1.8; v += Math.cos(this.temps * .55 + p.phase * 2) * 1.8; }
    return this.monde(p.cote, borne(u, 2, L - 5), borne(v, 2, H - 2));
  }
  engager(cote) { this.pos = cote; this.porteur = this.equipe(cote).filter(p => p.prof > 40).sort((a, b) => Math.abs(a.larg - 50) - Math.abs(b.larg - 50))[0] || this.equipe(cote)[1]; this.vol = null; this.balle = { x: L / 2, y: H / 2, z: 0 }; this.porteur.x = L / 2; this.porteur.y = H / 2; this.attente = 1; }

  /* Met en scène un but ou une occasion. fini(evenement) est appelé quand le ballon finit sa course. */
  jouer(e, fini) {
    const eq = this.equipe(e.cote), tireur = eq.find(p => p.id === e.joueur) || eq.filter(p => p.i)[eq.length - 2], passeur = e.passe ? eq.find(p => p.id === e.passe && p !== tireur) : null;
    if (!tireur) return fini(e);
    const genre = e.pen ? 'pen' : this.genre?.(e) || '', arret = genre === 'pen' ? { u: 94, v: 34 } : genre ? { u: 81 + Math.random() * 3, v: hasard(24, 44) } : null;
    const lateral = hasard(-1, 1), s = this.scene = { e, fini, tireur, cote: e.cote, t: 0, etape: 0, ordre: [], finU: hasard(86, 97), finV: borne(34 + lateral * 11, 20, 48) };
    s.genre = genre; if (arret) { s.pen = arret; this.pos = e.cote; this.vol = null; this.porteur = tireur; const m = this.monde(e.cote, arret.u, arret.v); this.balle = { ...m, z: 0 }; s.finU = arret.u - 1; s.finV = arret.v; this.attente = this.trois?.pret ? .9 : 2.1; return; }
    const libres = eq.filter(p => p.i && p !== tireur && p !== passeur).sort((a, b) => dist(a, this.balle) - dist(b, this.balle));
    s.ordre = [...(passeur && Math.random() < .5 ? [libres[Math.floor(Math.random() * 3)]] : libres.slice(1, 2 + Math.floor(Math.random() * 2))), passeur, tireur].filter(Boolean);
    if (this.pos !== e.cote || !this.porteur || !eq.includes(this.porteur)) { const r = libres[0] || tireur; this.pos = e.cote; this.passer(r, 20); }
    if (this.trois?.pret && s.ordre.length > 2) s.ordre = s.ordre.slice(-2); // la suite se voit en 3D : construction plus courte
    if (this.porteur) this.attente = Math.min(this.attente, .5);
  }
  get en3d() { return !!(this.scene?.plan || this.fete?.plan); }
  // Touche l'écran pendant une scène 3D : on passe directement à la suite.
  passer3d() { const x = this.scene?.plan ? this.scene : this.fete?.plan ? this.fete : null; if (x) x.t3 = x.plan.fin; }
  get occupe() { return !!(this.scene || this.fete); }
  passer(p, v = 17, haut = 0) { const d = Math.max(.12, dist(this.balle, p) / v); this.vol = { dx: this.balle.x, dy: this.balle.y, vers: p, t: 0, d, haut: haut || (dist(this.balle, p) > 26 ? 1 : .1) }; this.porteur = null; }
  tirer() {
    if (this.trois?.pret) { const s = this.scene, e = s.e, g = this.equipe(this.autre(s.cote)); s.plan = racine.Scene3D.plan({ cle: [e.min, e.cote, e.joueur, e.type, e.v, e.n].join('|'), genre: s.genre, but: e.type === 'but', v: e.v, metres: this.metres?.(e), passe: e.passe, seance: e.seance }); s.t3 = 0; s.tir = true; s.plan.nom = s.tireur.nom; s.plan.num = s.tireur.num; return; }
    const s = this.scene, e = s.e, cote = s.cote, sens = Math.random() < .5 ? 1 : -1; let u = L + 1.2, v = 34 + sens * hasard(1.2, 3.2), haut = .25;
    if (e.type === 'occasion') { if (e.v === 0) { v = 34 + sens * hasard(5, 7.5); u = L + 2; } if (e.v === 1) { u = L - 3.4; v = 34 + sens * hasard(.6, 2.6); } if (e.v === 2) { u = L - .2; v = 34 + sens * 3.66; } if (e.v === 3) { u = L + 3; haut = 1.3; } }
    const m = this.monde(cote, u, v), d = dist(this.balle, m) / 27; this.vol = { dx: this.balle.x, dy: this.balle.y, point: m, t: 0, d, haut, tir: true }; this.porteur = null; s.tir = true;
    const g = this.equipe(this.autre(cote)).find(p => p.i === 0); if (g) { const but = this.monde(cote, L - 2.6, 34 + (e.v === 1 && e.type === 'occasion' ? 1 : .55) * (v - 34)); g.plonge = { ...but, t: .9 }; }
  }
  conclure() {
    const s = this.scene, e = s.e, cote = s.cote; this.scene = null; s.fini(e);
    if (s.plan) { this.fete = { t: 0, plan: s.plan, t3: s.t3, e, tireur: s.tireur, qui: s.tireur, cote }; return; }
    this.suites(e, s.tireur, cote);
  }
  // Après l'action : la joie du buteur, ou la relance de l'adversaire.
  suites(e, tireur, cote) {
    const adv = this.autre(cote);
    if (e.type === 'but') { this.fete = { t: 2.6, qui: tireur, cote }; this.eclat = 1; return; }
    const g = this.equipe(adv).find(p => p.i === 0); this.pos = adv; this.attente = 1.2;
    if (e.v === 2) { const d = this.equipe(adv).filter(p => p.i).sort((a, b) => dist(a, this.balle) - dist(b, this.balle))[0]; if (d) this.passer(d, 12); }
    else if (g) { this.porteur = g; this.balle.z = 0; }
  }
  avancer(dt) { while (dt > 0) { const p = Math.min(dt, .04); this.pas(p); dt -= p; } }
  pas(dt) {
    // Scène 3D : le terrain vu du dessus attend, seul le temps de la scène avance.
    if (this.scene?.plan) { const s = this.scene; s.t3 += dt; if (s.t3 >= s.plan.T1) this.conclure(); return; }
    if (this.fete?.plan) { const f = this.fete; f.t3 += dt; if (f.t3 < f.plan.fin) return; this.fete = null; if (f.e.seance) return; if (f.e.type === 'but') this.fete = { t: 0, qui: f.qui, cote: f.cote }; else { const m = this.monde(f.cote, L - 3, 34); this.balle = { ...m, z: 0 }; this.vol = null; this.suites(f.e, f.tireur, f.cote); } }
    this.temps += dt; if (this.eclat) this.eclat = Math.max(0, this.eclat - dt * .8);
    if (this.fete) { this.fete.t -= dt; if (this.fete.t <= 0) { const c = this.autre(this.fete.cote); this.fete = null; this.engager(c); for (const p of this.joueurs) { if (p === this.porteur) continue; const t = this.cible(p, { u: 45, v: 34 }, false); p.x = t.x; p.y = t.y; p.vx = p.vy = 0; } } }
    const s = this.scene, B = this.balle, att = this.pos;
    // Ballon
    if (this.vol) {
      const v = this.vol; v.t += dt; const k = Math.min(1, v.t / v.d), but = v.point || v.vers; B.x = v.dx + (but.x - v.dx) * k; B.y = v.dy + (but.y - v.dy) * k; B.z = Math.sin(k * Math.PI * (v.point ? .55 : 1)) * v.haut * 4;
      if (k >= 1) { this.vol = null; if (v.point) this.conclure(); else { this.porteur = v.vers; this.pos = v.vers.cote; B.z = 0; this.attente = s ? hasard(.45, .95) : hasard(.5, 1.7); } }
    } else if (this.porteur) {
      const p = this.porteur, sens = p.cote === 'dom' ? 1 : -1; if (!s?.pen) { B.x += (p.x + sens * .9 - B.x) * Math.min(1, dt * 14); B.y += (p.y - B.y) * Math.min(1, dt * 14); } this.attente -= dt;
      if (this.attente <= 0 && !this.fete) s ? this.suiteScene(p) : this.jeuCourant(p);
    }
    // Déplacements
    const parCote = {}; for (const c of ['dom', 'ext']) { parCote[c] = this.equipe(c); }
    const def = this.autre(att), presse = new Set(parCote[def].filter(p => p.i).sort((a, b) => dist(a, B) - dist(b, B)).slice(0, 2));
    const reculs = parCote[def].filter(p => p.i).map(p => this.versU(att, p.x)).sort((a, b) => b - a), ligne = Math.max(reculs[0] ?? 90, this.versU(att, B.x)) + .3;
    for (const p of this.joueurs) {
      if (!p.actif) continue; const b = { u: this.versU(p.cote, B.x), v: this.versV(p.cote, B.y) }, att_ = p.cote === att; let t, vmax = p.vite * .72;
      if (p.plonge) { t = p.plonge; vmax = 9; p.plonge.t -= dt; if (p.plonge.t <= 0) p.plonge = null; }
      else if (this.fete) { t = p.cote === this.fete.cote && p.i && dist(p, this.fete.qui) < 45 ? (p === this.fete.qui ? { x: p.cote === 'dom' ? L - 6 : 6, y: p.y > H / 2 ? H - 5 : 5 } : { x: this.fete.qui.x + Math.cos(p.phase) * 2.4, y: this.fete.qui.y + Math.sin(p.phase) * 2.4 }) : this.cible(p, { u: 45, v: 34 }, false); }
      else if (s?.genre === 'cf') { const a = s.pen; if (p === s.tireur) t = this.monde(s.cote, a.u - (this.attente > .4 ? 3 : .6), a.v); else if (p.i === 0 && !att_) t = this.monde(s.cote, L - .8, 34); else if (!att_ && p.i < 5) { const d = Math.hypot(L - a.u, 34 - a.v), x = (L - a.u) / d, y = (34 - a.v) / d, k = (p.i - 2.5) * 1.7; t = this.monde(s.cote, a.u + x * 9.15 - y * k, a.v + y * 9.15 + x * k); } else t = this.monde(s.cote, 88 + (p.i % 4) * 1.5, 18 + (p.i + (att_ ? .5 : 0)) * 3); }
      else if (s?.pen) { t = p === s.tireur ? this.monde(s.cote, this.attente > .4 ? 91 : 93.4, 34) : p.i === 0 && !att_ ? this.monde(s.cote, L - .6, 34) : this.monde(s.cote, 84 - (p.i % 4) * 1.6, 12 + (p.i + (att_ ? .5 : 0)) * 4.4); }
      else if (p === this.porteur) { const g = this.monde(p.cote, L, s && p === s.tireur ? s.finV : 34 + (this.versV(p.cote, p.y) - 34) * .8), d = Math.max(1, dist(p, g)); t = p.i === 0 ? { x: p.x, y: p.y } : { x: p.x + (g.x - p.x) / d * 6, y: p.y + (g.y - p.y) / d * 6 + Math.sin(this.temps * 2 + p.phase) * 2 }; vmax = s ? 6.2 : 4.4; }
      else if (this.vol && this.vol.vers === p) { t = this.vol; t = { x: p.x + (p.cote === 'dom' ? 2 : -2), y: p.y }; vmax = 5; }
      else if (s && p === s.tireur) { t = this.monde(p.cote, Math.min(s.finU, Math.max(ligne, b.u + 6)), s.finV); vmax = 8.4; }
      else if (s && att_ && s.ordre.includes(p)) { const k = this.cible(p, b, true); t = this.monde(p.cote, borne(Math.max(this.versU(p.cote, k.x), b.u + 5), 10, 93), borne(this.versV(p.cote, k.y), 5, 63)); vmax = 7.6; }
      else {
        t = this.cible(p, b, att_);
        if (att_ && p.i) { const u = this.versU(p.cote, t.x); if (u > ligne) t = this.monde(p.cote, ligne - .4, this.versV(p.cote, t.y)); }
        if (!att_ && presse.has(p)) { t = { x: B.x + (p.cote === 'dom' ? -1.3 : 1.3), y: B.y }; vmax = s ? 5.6 : 6.4; }
        else if (!att_ && p.i) { let m = null, dm = 11; for (const a of parCote[att]) { const d = dist(a, t); if (a.i && d < dm) { dm = d; m = a; } } if (m) t = { x: t.x + (m.x - t.x) * .35, y: t.y + (m.y - t.y) * .35 }; }
      }
      const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy), v = Math.min(vmax, d * 1.9), k = Math.min(1, dt * 5); p.vx += ((d ? dx / d : 0) * v - p.vx) * k; p.vy += ((d ? dy / d : 0) * v - p.vy) * k; p.x = borne(p.x + p.vx * dt, .5, L - .5); p.y = borne(p.y + p.vy * dt, .5, H - .5);
    }
    // Deux joueurs ne se superposent pas.
    const J = this.joueurs; for (let i = 0; i < J.length; i++) for (let j = i + 1; j < J.length; j++) { const a = J[i], b = J[j]; if (!a.actif || !b.actif) continue; const d = dist(a, b); if (d < 1.7 && d > .01) { const k = (1.7 - d) / d * .25, x = (a.x - b.x) * k, y = (a.y - b.y) * k; a.x += x; a.y += y; b.x -= x; b.y -= y; } }
    if (s) { s.t += dt; if (s.t > (this.trois?.pret ? 4 : 14) && !s.tir) { s.ordre = []; this.porteur = s.tireur; this.vol = null; this.tirer(); } }
  }
  suiteScene(p) {
    const s = this.scene; if (s.tir) return;
    if (p === s.tireur && !s.ordre.some(o => o !== s.tireur)) { if (s.pen || this.versU(p.cote, p.x) > (this.trois?.pret ? 74 : 80) || s.t > (this.trois?.pret ? 3 : 9)) return this.tirer(); this.attente = .12; return; }
    const n = s.ordre.shift(); if (!n) { if (p !== s.tireur) return this.passer(s.tireur, 19); this.attente = .1; return; }
    if (n === p) { this.attente = .1; return; }
    this.passer(n, n === s.tireur ? 21 : 18, n === s.tireur && Math.abs(this.versV(p.cote, p.y) - 34) > 18 ? .9 : 0);
  }
  jeuCourant(p) {
    const adv = this.equipe(this.autre(p.cote)).filter(q => q.i), u = this.versU(p.cote, p.x); let l = [];
    for (const q of this.equipe(p.cote)) { if (q === p || q.i === 0 && Math.random() < .93) continue; const d = dist(p, q); if (d < 4 || d > 38) continue; const libre = Math.min(9, ...adv.map(a => dist(a, q))), av = this.versU(p.cote, q.x) - u; l.push([q, 1 + libre * .35 + av * .05 - d * .05 + Math.random() * 2.4 - (this.versU(p.cote, q.x) > 90 ? 3 : 0)]); }
    l.sort((a, b) => b[1] - a[1]); const pertes = this.perte?.[p.cote] ?? .16;
    if (!l.length || Math.random() < pertes + (u > 78 ? .3 : 0)) { const v = adv.sort((a, b) => dist(a, p) - dist(b, p))[0]; if (v) return this.passer(v, 14); }
    if (l.length) this.passer(l[0][0], 16); else this.attente = .5;
  }
  // La part de possession du moteur règle le taux de perte de balle à l'image.
  possession(pct) { this.perte = { dom: borne(.16 * (100 - pct) / 50, .05, .32), ext: borne(.16 * pct / 50, .05, .32) }; }

  /* Tribunes d'un derby : dessinées une seule fois par taille, en deux poses que l'on alterne. Les visiteurs ont leur coin, en bas à droite. */
  tribunes(W, Ht, dpr, dehors) {
    const cle = W + 'x' + Ht; if (this.gradins?.cle === cle) return this.gradins; const pas = Math.max(4.2 * dpr, W / 150), poses = [0, 1].map(() => { const t = racine.document.createElement('canvas'); t.width = W; t.height = Ht; return t; }), C = poses.map(t => t.getContext('2d'));
    const alea = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, { dom, ext } = this.tenues;
    for (let j = 0, n = 0; j * pas < Ht + pas; j++) for (let i = 0; i * pas < W + pas; i++, n++) {
      const x = (i + (j % 2) * .5) * pas, y = j * pas; if (!dehors(x, y) || alea(n) < .1) continue; const T = x > W * .8 && y > Ht * .5 ? ext : dom, saut = alea(n + .37) < .45 ? pas * .22 : 0;
      C.forEach((c, k) => { const v = y - (k ? saut : 0); c.fillStyle = '#d9a77f'; c.fillRect(x - pas * .16, v - pas * .46, pas * .32, pas * .3); c.fillStyle = T[Math.floor(i / 5) % 2 ? 1 : 0]; c.globalAlpha = .72 + .28 * alea(n + .71); c.fillRect(x - pas * .34, v - pas * .2, pas * .68, pas * .62); c.globalAlpha = 1; });
    }
    return this.gradins = { cle, poses };
  }
  dessiner() {
    const t = this.toile, r = t.getBoundingClientRect(), dpr = Math.min(2, racine.devicePixelRatio || 1), W = Math.round(r.width * dpr), Ht = Math.round(r.height * dpr); if (!W) return; if (t.width !== W || t.height !== Ht) { t.width = W; t.height = Ht; }
    const c = this.ctx, M = this.derby ? 5.4 : 3.5, e = Math.min(W / (L + 2 * M), Ht / (H + 2 * M)), ox = (W - L * e) / 2, oy = (Ht - H * e) / 2, X = x => ox + x * e, Y = y => oy + y * e;
    c.fillStyle = '#12603a'; c.fillRect(0, 0, W, Ht);
    if (this.derby) { const b = [X(-2.7), Y(-1.5), X(L + 2.7), Y(H + 1.5)], g = this.tribunes(W, Ht, dpr, (x, y) => x < b[0] - 2 * dpr || x > b[2] + 2 * dpr || y < b[1] - 2 * dpr || y > b[3] + 2 * dpr); c.fillStyle = '#0a1220'; c.fillRect(0, 0, W, Ht); c.drawImage(g.poses[this.calme ? 0 : Math.floor(this.temps * (this.fete ? 6 : 1.8)) % 2], 0, 0); c.fillStyle = '#12603a'; c.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); c.strokeStyle = '#e8eef7'; c.lineWidth = Math.max(1, .3 * e); c.strokeRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); }
    for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#1a7646' : '#1f7f4d'; c.fillRect(X(i * 7.5), Y(0), 7.5 * e + 1, H * e); }
    c.strokeStyle = '#ffffffb0'; c.lineWidth = Math.max(1, .14 * e); c.beginPath(); c.rect(X(0), Y(0), L * e, H * e); c.moveTo(X(52.5), Y(0)); c.lineTo(X(52.5), Y(H)); c.moveTo(X(61.65), Y(34)); c.arc(X(52.5), Y(34), 9.15 * e, 0, 7);
    for (const g of [0, 1]) { const k = g ? L : 0, d = g ? -1 : 1; c.rect(X(k), Y(13.84), d * 16.5 * e, 40.32 * e); c.rect(X(k), Y(24.84), d * 5.5 * e, 18.32 * e); c.rect(X(k), Y(30.34), -d * 2 * e, 7.32 * e); const a = .925; c.moveTo(X(k + d * 11) + (g ? -1 : 1) * 9.15 * e * Math.cos(a), Y(34) - 9.15 * e * Math.sin(a)); g ? c.arc(X(k - 11), Y(34), 9.15 * e, Math.PI + a, Math.PI - a, true) : c.arc(X(11), Y(34), 9.15 * e, -a, a); } c.stroke();
    c.fillStyle = '#ffffffb0'; for (const x of [11, 52.5, 94]) { c.beginPath(); c.arc(X(x), Y(34), .3 * e, 0, 7); c.fill(); }
    if (this.eclat) { c.fillStyle = `rgba(255,214,10,${this.eclat * .22})`; c.fillRect(0, 0, W, Ht); }
    const R = Math.max(1.35 * e, 7 * dpr), noms = r.width > 620;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const p of this.joueurs) { if (!p.actif) continue; const [a, b] = this.tenues[p.cote], x = X(p.x), y = Y(p.y), fond = p.i === 0 ? (p.cote === 'dom' ? '#f59e0b' : '#22d3ee') : a;
      c.fillStyle = '#0004'; c.beginPath(); c.ellipse(x + R * .2, y + R * .35, R, R * .8, 0, 0, 7); c.fill(); c.fillStyle = fond; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.lineWidth = Math.max(1.5, R * .22); c.strokeStyle = p === this.porteur ? '#ffd60a' : ecart(b, fond) > 90 ? b : '#ffffff'; c.stroke();
      if (p.num != null) { c.fillStyle = lum(fond) > 140 ? '#111' : '#fff'; c.font = `700 ${R * 1.12}px "Barlow Condensed",sans-serif`; c.fillText(p.num, x, y + R * .06); }
      if (noms && (p === this.porteur || this.scene?.tireur === p || this.fete?.qui === p)) { c.font = `600 ${11.5 * dpr}px Barlow,sans-serif`; const w = c.measureText(p.nom).width + 8 * dpr; c.fillStyle = '#06231acc'; c.fillRect(x - w / 2, y + R * 1.35, w, 15 * dpr); c.fillStyle = '#fff'; c.fillText(p.nom, x, y + R * 1.35 + 8 * dpr); } }
    const B = this.balle, bx = X(B.x), by = Y(B.y), br = Math.max(.62 * e, 3 * dpr) * (1 + B.z * .09); c.fillStyle = '#0005'; c.beginPath(); c.arc(bx + B.z * e * .3, by + B.z * e * .4 + br * .3, br, 0, 7); c.fill(); c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = Math.max(1, dpr * .8); c.beginPath(); c.arc(bx, by - B.z * e * .35, br, 0, 7); c.fill(); c.stroke();
  }
}
racine.Match2D = Match2D;
})(globalThis);
