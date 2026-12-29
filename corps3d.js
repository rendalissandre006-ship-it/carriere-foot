/* Les joueurs en 3D : un corps souple d'un seul tenant, habillé d'une tenue dessinée aux couleurs du club.
   Tous les joueurs ont le même visage inventé et la même peau : on n'imite aucune vraie personne.
   Les tenues n'ont ni marque ni blason. Tout est calculé ici, sans image à télécharger. */
(function (racine) {
'use strict';
const mix = (a, b, k) => a + (b - a) * k, pas = (x, a, b) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, bosse = (v, c, l) => Math.exp(-(((v - c) / l) ** 2));
// Os : 0 bassin, 1 buste, 2 tête, 3 et 4 bras gauche, 5 et 6 bras droit, 7 et 8 jambe gauche, 9 et 10 jambe droite.
const HANCHE = .93, EPAULE = [.198, 1.452], COUDE = .27, CUISSE = [.095, .88], GENOU = .43, TETE = 1.715;
// Zones de l'image de la tenue : u0, v0, u1, v1.
const Z = { maillot: [0, .5, 1, 1], manche: [0, .25, .5, .5], short: [.5, .25, 1, .5], bas: [0, 0, .25, .25], peau: [.255, .07, .37, .245], cheveux: [.255, .005, .37, .055], pied: [.38, .005, .495, .245], tete: [.5, 0, 1, .25] };
// Profil du maillot : hauteur, demi-largeur, demi-profondeur, avancée, angle (2 = ovale, plus = plus carré).
const TORSE = [[.612, .062, .064, -.012, 2], [.598, .074, .074, -.01, 2], [.575, .122, .088, -.008, 2.1], [.548, .168, .1, -.004, 2.3], [.505, .196, .113, 0, 2.5], [.44, .204, .123, .004, 2.6], [.36, .198, .125, .006, 2.6], [.27, .184, .118, .004, 2.5], [.17, .173, .112, 0, 2.4], [.07, .176, .12, -.002, 2.4], [-.02, .194, .136, -.003, 2.5], [-.07, .207, .149, -.003, 2.6], [-.105, .211, .152, -.003, 2.6]];
const torse = y => { let i = 0; while (i < TORSE.length - 2 && y < TORSE[i + 1][0]) i++; const a = TORSE[i], b = TORSE[i + 1], k = (a[0] - y) / (a[0] - b[0]); return a.map((v, q) => mix(v, b[q], k)); };
const bord = (a, rx, rz, p) => { const s = Math.sin(a), c = -Math.cos(a), f = v => Math.sign(v) * Math.pow(Math.abs(v), 2 / p); return [rx * f(s), rz * f(c)]; }; // a = 0 : dans le dos, a = π : devant

function geometrie(T) {
  const pos = [], uv = [], idx = [], os = [], poids = [], coutures = [];
  const poser = (x, y, z, u, v, [a, b = 0, k = 0]) => { pos.push(x, y, z); uv.push(u, v); os.push(a, b, 0, 0); poids.push(1 - k, k, 0, 0); return pos.length / 3 - 1; };
  // Une peau tendue sur des anneaux. anneaux : [x, y, z, rx, rz, forme, os], relief : petit pli ajouté au rayon.
  const tendre = (anneaux, n, [u0, v0, u1, v1], { relief = () => 0, debout = true } = {}) => {
    let l = 0; const L = anneaux.map((a, i) => i ? l += Math.hypot(a[1] - anneaux[i - 1][1], a[2] - anneaux[i - 1][2], (a[3] - anneaux[i - 1][3]) * .7) : 0), d = pos.length / 3;
    anneaux.forEach((a, i) => { for (let j = 0; j <= n; j++) { const an = j / n * Math.PI * 2, [x, z] = bord(an, a[3], a[4], a[5]), r = 1 + relief(an, L[i] / l); if (debout) poser(a[0] + x * r, a[1], a[2] + z * r, mix(u0, u1, j / n), mix(v1, v0, L[i] / l), a[6]); else poser(a[0] + x, a[1] + z, a[2], mix(u0, u1, j / n), mix(v1, v0, L[i] / l), a[6]); } coutures.push([d + i * (n + 1), d + i * (n + 1) + n]); });
    // Sens des triangles : vers l'extérieur.
    const m = Math.floor(anneaux.length / 2), v = k => pos.slice(k * 3, k * 3 + 3), k0 = d + (m - 1) * (n + 1) + 2, A = v(k0), B = v(k0 + n + 1), C = v(k0 + 1), e = [0, 1, 2].map(q => B[q] - A[q]), f = [0, 1, 2].map(q => C[q] - A[q]), N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], c = anneaux[m - 1], ok = N[0] * (A[0] - c[0]) + N[1] * (A[1] - c[1]) + (debout ? N[2] * (A[2] - c[2]) : 0) > 0;
    for (let i = 0; i < anneaux.length - 1; i++) for (let j = 0; j < n; j++) { const a = d + i * (n + 1) + j, b = a + n + 1; ok ? idx.push(a, b, a + 1, b, b + 1, a + 1) : idx.push(a, a + 1, b, b, a + 1, b + 1); }
  };
  const plis = (f, k) => (a, v) => k * (Math.sin(a * f + v * 9) * .5 + Math.sin(a * (f + 2) - v * 14 + 1) * .5) * pas(v, .35, 1);
  // Maillot, puis ourlet rentré
  tendre([...TORSE.flatMap((r, i) => { const q = TORSE[i + 1]; return q && r[0] - q[0] > .06 ? [r, r.map((v, k) => (v + q[k]) / 2)] : [r]; }).map(r => [0, HANCHE + r[0], r[3], r[1], r[2], r[4], [1, 0, r[0] < .06 ? pas(-r[0], -.06, .12) * .7 : 0]]), [0, HANCHE - .1, -.003, .185, .13, 2.5, [1, 0, .7]]], 32, Z.maillot, { relief: plis(5, .035) });
  // Short : le haut autour du bassin, puis deux jambes amples
  tendre([[0, .99, 0, .15, .1, 2.3, [0]], [0, .93, 0, .172, .118, 2.3, [0]], [0, .86, 0, .176, .124, 2.3, [0]], [0, .81, 0, .135, .11, 2.2, [0]], [0, .785, 0, .05, .08, 2, [0]]], 20, Z.short);
  for (const c of [-1, 1]) {
    const i = c < 0 ? 0 : 1, E = 3 + i * 2, J = 7 + i * 2, ex = c * EPAULE[0], ey = EPAULE[1], jx = c * CUISSE[0], jy = CUISSE[1];
    tendre([[ex - c * .07, ey + .056, -.006, .015, .03, 2, [1, E, .08]], [ex - c * .045, ey + .05, -.006, .04, .055, 2, [1, E, .18]], [ex - c * .024, ey + .03, -.004, .054, .066, 2, [1, E, .4]], [ex - c * .01, ey - .01, -.002, .061, .071, 2.1, [1, E, .65]], [ex + c * .002, ey - .06, 0, .063, .071, 2.1, [1, E, .92]], [ex + c * .005, ey - .11, 0, .062, .069, 2.1, [E]], [ex + c * .007, ey - .16, 0, .064, .07, 2.1, [E]], [ex + c * .008, ey - .205, .001, .067, .073, 2.1, [E]], [ex + c * .008, ey - .2, .001, .05, .054, 2, [E]]], 18, Z.manche, { relief: plis(3, .04) });
    // Bras et main
    const b = ex + c * .006; tendre([[b, ey - .15, 0, .045, .05, 2, [E]], [b, ey - .2, .001, .044, .047, 2, [E]], [b, ey - .245, .001, .04, .042, 2, [E, E + 1, .3]], [b, ey - .28, .002, .04, .043, 2, [E, E + 1, .7]], [b, ey - .32, .003, .042, .047, 2, [E + 1]], [b, ey - .37, .004, .038, .043, 2, [E + 1]], [b, ey - .44, .005, .029, .034, 2, [E + 1]], [b, ey - .49, .006, .023, .029, 2, [E + 1]], [b, ey - .51, .007, .022, .033, 2.2, [E + 1]], [b, ey - .54, .01, .021, .042, 2.5, [E + 1]], [b - c * .003, ey - .575, .012, .02, .043, 2.6, [E + 1]], [b - c * .009, ey - .61, .013, .017, .038, 2.6, [E + 1]], [b - c * .018, ey - .64, .013, .014, .032, 2.5, [E + 1]], [b - c * .026, ey - .655, .012, .005, .014, 2, [E + 1]]], 14, Z.peau);
    tendre([[b, ey - .515, .03, .012, .014, 2, [E + 1]], [b - c * .004, ey - .54, .05, .0115, .0125, 2, [E + 1]], [b - c * .01, ey - .57, .06, .01, .011, 2, [E + 1]], [b - c * .013, ey - .59, .062, .003, .004, 2, [E + 1]]], 8, Z.peau);
    // Jambe du short
    tendre([[jx * .85, jy + .05, -.002, .07, .09, 2.2, [0]], [jx * .9, jy + .01, -.002, .083, .108, 2.3, [0, J, .25]], [jx * .97, jy - .035, -.002, .094, .118, 2.3, [0, J, .55]], [jx + c * .004, jy - .08, 0, .099, .124, 2.3, [0, J, .85]], [jx + c * .006, jy - .15, .002, .101, .123, 2.3, [J]], [jx + c * .008, jy - .22, .003, .104, .124, 2.3, [J]], [jx + c * .009, jy - .285, .004, .107, .126, 2.3, [J]], [jx + c * .009, jy - .28, .004, .08, .092, 2.1, [J]]], 20, Z.short, { relief: plis(3, .045) });
    // Cuisse et genou
    tendre([[jx, jy - .16, 0, .08, .09, 2.1, [J]], [jx, jy - .25, .002, .076, .086, 2.1, [J]], [jx, jy - .33, .006, .064, .073, 2.1, [J]], [jx, jy - .385, .01, .055, .062, 2.1, [J, J + 1, .25]], [jx, jy - .43, .014, .051, .058, 2.2, [J, J + 1, .5]], [jx, jy - .475, .008, .05, .054, 2.1, [J, J + 1, .8]], [jx, jy - .54, -.004, .05, .056, 2, [J + 1]]], 16, Z.peau);
    // Chaussette
    tendre([[jx, jy - .492, .003, .052, .056, 2, [J + 1]], [jx, jy - .497, .003, .057, .061, 2, [J + 1]], [jx, jy - .53, -.002, .056, .062, 2, [J + 1]], [jx, jy - .585, -.012, .058, .068, 2, [J + 1]], [jx, jy - .64, -.014, .054, .065, 2, [J + 1]], [jx, jy - .7, -.01, .044, .053, 2, [J + 1]], [jx, jy - .76, -.006, .036, .043, 2, [J + 1]], [jx, jy - .8, -.004, .035, .043, 2, [J + 1]], [jx, jy - .84, 0, .036, .046, 2, [J + 1]]], 16, Z.bas);
    // Chaussure, du talon à la pointe
    const s = jy - .872; tendre([[-.075, .012, .022], [-.068, .028, .042], [-.045, .036, .05], [-.01, .038, .05], [.03, .039, .046], [.07, .043, .037], [.11, .046, .031], [.15, .043, .026], [.178, .034, .02], [.195, .012, .01]].map(([z, w, h]) => [jx + c * .004 * (z > .05), s - .002 + h - .046, z, w, h, 2.6, [J + 1]]), 16, Z.pied, { debout: false });
  }
  // Cou
  tendre([[0, 1.66, -.006, .05, .054, 2, [2]], [0, 1.61, -.008, .051, .055, 2, [1, 2, .6]], [0, 1.565, -.01, .054, .058, 2, [1, 2, .15]], [0, 1.52, -.01, .054, .056, 2, [1]]], 16, Z.peau);
  // Tête sculptée à partir d'une boule, puis les cheveux par-dessus. Même visage inventé que celui des interviews.
  const forme = (x, y, z, e = 0) => { const av = pas(z, .1, .7), ax = Math.abs(x), bas = pas(-y, .1, 1), l = (1 - .1 * bas) * (1 + .27 * bosse(y, -.66, .27) - .05 * bosse(y, .75, .3)); let X = x * .0785 * l, Y = y * .114, q = z * (z > 0 ? .092 : .1) * (1 - .06 * bas); q += av * (.028 * bosse(x, 0, .13 + .05 * pas(-y, 0, .2)) * pas(-y, -.2, .16) * (1 - pas(-y, .2, .32)) - .01 * bosse(ax, .42, .2) * bosse(y, .13, .12) + .006 * bosse(y, .3, .1) * bosse(ax, .35, .4) + .0045 * bosse(ax, .5, .2) * bosse(y, -.2, .2) + .007 * bosse(y, -.5, .12) * bosse(x, 0, .35) + .014 * bosse(y, -.84, .2) * bosse(x, 0, .42)); const n = 1 + e / .1; return [X * n, Y * n, q * n]; };
  const boule = (n, m, [u0, v0, u1, v1], f, garde = () => true) => { const d = pos.length / 3; for (let i = 0; i <= m; i++) { const th = i / m * Math.PI; for (let j = 0; j <= n; j++) { const a = j / n * Math.PI * 2, x = Math.sin(th) * Math.sin(a), z = -Math.sin(th) * Math.cos(a), y = Math.cos(th), p = f(x, y, z); poser(p[0], TETE + p[1], p[2] + .008, mix(u0, u1, j / n), mix(v1, v0, i / m), [2]); } coutures.push([d + i * (n + 1), d + i * (n + 1) + n]); } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = d + i * (n + 1) + j, b = a + n + 1; if (garde(i / m, j / n)) idx.push(a, a + 1, b, b, a + 1, b + 1); } };
  boule(44, 36, Z.tete, (x, y, z) => forme(x, y, z));
  boule(40, 26, Z.cheveux, (x, y, z) => { const cote = pas(Math.abs(x), .55, .9), ligne = z > 0 ? .62 + (.02 - .62) * cote * (1 - z * .4) : .02 - .5 * pas(-z, .05, .7), k = pas(y - ligne, -.03, .12); return forme(x, y, z, k ? -.004 + k * (.012 + .008 * pas(y, .5, 1)) : -.01); }, i => i < .75);
  for (const c of [-1, 1]) tendre([[-.012, .001, .004], [-.008, .006, .017], [0, .009, .024], [.008, .007, .018], [.013, .001, .004]].map(([z, w, h]) => [c * .0775, TETE + .004, z - .002, w, h, 2, [2]]), 10, Z.peau, { debout: false });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(os, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(poids, 4)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (const [a, b] of coutures) { const v = [0, 1, 2].map(q => N.array[a * 3 + q] + N.array[b * 3 + q]), l = Math.hypot(...v) || 1; for (const k of [a, b]) N.setXYZ(k, v[0] / l, v[1] / l, v[2] / l); }
  return g;
}
// Le flocage : un morceau courbé, posé juste au-dessus du tissu, dans le dos.
function flocage(T) {
  const g = new T.PlaneGeometry(1, 1, 12, 10), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const y = mix(.2, .53, uv.getY(i)), r = torse(y), [x, z] = bord((uv.getX(i) - .5) * -1.9, r[1] * 1.03, r[2] * 1.03, r[4]); p.setXYZ(i, x, y, z + r[3] - .004); } g.computeVertexNormals(); return g;
}

/* ----- Les images de la tenue ----- */
const lum = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; };
const TAILLE = 1024, cadre = ([u0, v0, u1, v1]) => [u0 * TAILLE, (1 - v1) * TAILLE, (u1 - u0) * TAILLE, (v1 - v0) * TAILLE], peau = '#b98662', noir = 'rgba(0,0,0,';
function tenue(T, { haut, bas, chaussettes, bord: b, gants }, h) {
  const c = document.createElement('canvas'); c.width = c.height = TAILLE; const x = c.getContext('2d'), R = (z, col) => { const [X, Y, W, H] = cadre(z); x.fillStyle = col; x.fillRect(X - 3, Y - 3, W + 6, H + 6); return [X, Y, W, H]; }, dans = ([X, Y, W, H], f) => { x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); f(X, Y, W, H); x.restore(); };
  x.fillStyle = peau; x.fillRect(0, 0, TAILLE, TAILLE); const pres = Math.abs(lum(b) - lum(haut)) < 26 ? (lum(haut) > 130 ? '#1b2431' : '#eef2f7') : b;
  const fil = (X, Y, W, H) => { x.fillStyle = 'rgba(255,255,255,.022)'; for (let i = 0; i < H; i += 4) x.fillRect(X, Y + i, W, 2); }, ombre = (X, Y, W, H, a, d) => { const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, noir + a + ')'); g.addColorStop(1, noir + d + ')'); x.fillStyle = g; x.fillRect(X, Y, W, H); };
  dans(R(Z.maillot, haut), (X, Y, W, H) => {
    // Fines rayures ton sur ton, empiècements sur les côtés, col et ourlet
    x.fillStyle = lum(haut) > 130 ? 'rgba(0,0,0,.035)' : 'rgba(255,255,255,.04)'; for (let i = 0; i < 16; i++) x.fillRect(X + (i + .25) * W / 16, Y, W / 32, H); fil(X, Y, W, H);
    for (const u of [.25, .75]) { x.fillStyle = pres; x.beginPath(); x.moveTo(X + (u - .012) * W, Y + H * .42); x.lineTo(X + (u + .012) * W, Y + H * .42); x.quadraticCurveTo(X + (u + .02) * W, Y + H * .7, X + (u + .05) * W, Y + H); x.lineTo(X + (u - .05) * W, Y + H); x.quadraticCurveTo(X + (u - .02) * W, Y + H * .7, X + (u - .012) * W, Y + H * .42); x.fill(); }
    x.fillStyle = pres; x.fillRect(X, Y, W, H * .055); ombre(X, Y + H * .055, W, H * .05, .22, 0); ombre(X, Y + H * .55, W, H * .45, 0, .16); });
  dans(R(Z.manche, haut), (X, Y, W, H) => { fil(X, Y, W, H); x.fillStyle = pres; x.fillRect(X, Y + H * .76, W, H * .1); ombre(X, Y + H * .86, W, H * .14, .1, .6); });
  dans(R(Z.short, bas), (X, Y, W, H) => { fil(X, Y, W, H); const q = Math.abs(lum(bas) - lum(haut)) < 26 ? pres : haut; x.fillStyle = q; for (const u of [.25, .75]) x.fillRect(X + (u - .02) * W, Y, W * .04, H * .84); ombre(X, Y, W, H * .4, .16, 0); ombre(X, Y + H * .84, W, H * .16, .15, .6); });
  dans(R(Z.bas, chaussettes), (X, Y, W, H) => { x.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 32; i++) x.fillRect(X + i * W / 32, Y, W / 64, H); const q = Math.abs(lum(b) - lum(chaussettes)) < 26 ? pres : b; x.fillStyle = q; x.fillRect(X, Y + H * .07, W, H * .045); x.fillRect(X, Y + H * .145, W, H * .045); ombre(X, Y + H * .7, W, H * .3, 0, .3); });
  dans(R(Z.peau, peau), (X, Y, W, H) => { ombre(X, Y, W, H * .35, .3, 0); if (gants) { x.fillStyle = gants; x.fillRect(X, Y + H * .66, W, H * .34); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(X, Y + H * .66, W, H * .03); } });
  dans(R(Z.cheveux, '#2a1c14'), (X, Y, W, H) => { for (let i = 0; i < 220; i++) { x.fillStyle = h() < .5 ? 'rgba(90,62,44,.35)' : 'rgba(10,6,4,.4)'; x.fillRect(X + h() * W, Y + h() * H, 1.5, H * .3); } });
  dans(R(Z.pied, '#e9edf2'), (X, Y, W, H) => { x.fillStyle = '#12161d'; x.fillRect(X, Y, W, H * .42); x.fillRect(X, Y, W * .16, H); x.fillRect(X + W * .84, Y, W * .16, H); x.fillStyle = '#c9ced6'; for (let i = 0; i < 5; i++) x.fillRect(X + W * .42, Y + H * (.42 + i * .07), W * .16, H * .022); });
  // Visage : u = .5 devant. Les yeux, les sourcils, la bouche et une barbe très courte.
  dans(R(Z.tete, peau), (X, Y, W, H) => {
    const px = u => X + (.5 + u) * W, py = v => Y + v * H, rond = (u, v, a, d, col, fl = 0) => { x.save(); x.translate(px(u), py(v)); x.scale(a * W, d * H); if (fl) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1.35); g.addColorStop(0, col); g.addColorStop(.45, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; } else x.fillStyle = col; x.beginPath(); x.arc(0, 0, fl ? 1.35 : 1, 0, 7); x.fill(); x.restore(); };
    ombre(X, Y + H * .86, W, H * .14, 0, .3); rond(0, .68, .1, .075, 'rgba(60,38,28,.1)', 7); rond(-.19, .62, .05, .13, 'rgba(60,38,28,.06)', 8); rond(.19, .62, .05, .13, 'rgba(60,38,28,.06)', 8); rond(0, .6, .055, .012, 'rgba(60,38,28,.12)', 3); rond(-.11, .56, .035, .04, 'rgba(200,95,70,.13)', 6); rond(.11, .56, .035, .04, 'rgba(200,95,70,.13)', 6);
    for (const s of [-1, 1]) { rond(s * .069, .455, .036, .034, 'rgba(70,38,25,.4)', 4); rond(s * .069, .457, .021, .0165, '#efece6'); rond(s * .067, .457, .0092, .0165, '#2c1c12'); rond(s * .064, .451, .0024, .004, '#fff'); x.strokeStyle = 'rgba(40,22,14,.85)'; x.lineWidth = 2.4; x.beginPath(); x.ellipse(px(s * .069), py(.459), .0225 * W, .02 * H, 0, Math.PI * 1.08, Math.PI * 1.92); x.stroke(); x.strokeStyle = 'rgba(38,24,16,.9)'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(px(s * .038), py(.405)); x.quadraticCurveTo(px(s * .075), py(.38), px(s * .108), py(.412)); x.stroke(); rond(s * .017, .575, .007, .008, 'rgba(60,30,20,.4)', 1.5); }
    rond(0, .662, .04, .013, '#9c5b4b'); x.strokeStyle = 'rgba(70,30,24,.9)'; x.lineWidth = 1.8; x.beginPath(); x.moveTo(px(-.04), py(.662)); x.quadraticCurveTo(px(0), py(.667), px(.04), py(.662)); x.stroke(); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Relief du tissu : des plis dessinés en gris, transformés en pentes. Une seule image pour toutes les tenues.
function relief(T, h) {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, n, n); x.lineCap = 'round';
  const pli = (z, k, f) => { const [X, Y, W, H] = cadre(z).map(v => v * n / TAILLE); x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); for (let i = 0; i < k; i++) f(X, Y, W, H, i / k); x.restore(); }, trait = (a, b, d, e, l, s) => { for (const [o, col] of [[0, 'rgba(255,255,255,'], [l * .9, 'rgba(0,0,0,']]) { const p = (a + d) / 2 + (h() - .5) * 26, q = (b + e) / 2 + o + (h() - .5) * 18; x.strokeStyle = col + s / 4 + ')'; for (const k of [2, 1.5, 1, .5]) { x.lineWidth = l * k; x.beginPath(); x.moveTo(a, b + o); x.quadraticCurveTo(p, q, d, e + o); x.stroke(); } } };
  pli(Z.maillot, 46, (X, Y, W, H) => { const s = h() < .5 ? .25 : .75, u = s + (h() - .5) * .16, v = .28 + h() * .7, d = (h() < .5 ? -1 : 1) * (.05 + h() * .12); trait(X + u * W, Y + v * H, X + (u + d) * W, Y + (v + .1 + h() * .14) * H, 3 + h() * 5, .16 + h() * .2); });
  pli(Z.maillot, 16, (X, Y, W, H) => { const u = h(), v = .72 + h() * .24; trait(X + u * W, Y + v * H, X + (u + (h() - .5) * .16) * W, Y + (v + .05) * H, 4, .25); });
  pli(Z.manche, 16, (X, Y, W, H) => { const u = h(), v = .25 + h() * .5; trait(X + u * W, Y + v * H, X + (u + .25) * W, Y + (v + (h() - .5) * .3) * H, 3 + h() * 3, .3); });
  pli(Z.short, 24, (X, Y, W, H) => { const u = h(), v = h() * .6; trait(X + u * W, Y + v * H, X + (u + (h() - .5) * .16) * W, Y + (v + .3) * H, 3 + h() * 4, .3); });
  const s = x.getImageData(0, 0, n, n).data, o = x.createImageData(n, n), H = (i, j) => s[(((j + n) % n) * n + (i + n) % n) * 4]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (H(i - 1, j) - H(i + 1, j)) / 26, b = (H(i, j + 1) - H(i, j - 1)) / 26, l = Math.hypot(a, b, 1), k = (j * n + i) * 4; o.data[k] = (a / l * .5 + .5) * 255; o.data[k + 1] = (b / l * .5 + .5) * 255; o.data[k + 2] = (1 / l * .5 + .5) * 255; o.data[k + 3] = 255; } x.putImageData(o, 0, 0);
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}
// Le numéro et le nom, dessinés une fois par joueur montré.
function numero(T, num, nom, enc) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = enc; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; if (nom) { x.font = '700 34px system-ui,Arial,sans-serif'; x.fillText(nom.toUpperCase(), 128, 46, 236); } x.font = '800 176px system-ui,Arial,sans-serif'; x.fillText(num ?? '', 128, 200, 200); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

class Corps3D {
  constructor(T, h) { this.T = T; this.h = h; this.g = geometrie(T); this.gf = flocage(T); this.plis = relief(T, h); this.tenues = {}; this.numeros = {}; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), d = x.createRadialGradient(32, 32, 2, 32, 32, 32); d.addColorStop(0, 'rgba(0,0,0,.62)'); d.addColorStop(.5, 'rgba(0,0,0,.24)'); d.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = d; x.fillRect(0, 0, 64, 64); this.tache = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }); this.sol = new T.PlaneGeometry(1.05, .8); this.sol.rotateX(-Math.PI / 2); }
  neuf(parent) {
    const T = this.T, os = Array.from({ length: 11 }, () => new T.Bone()), [axe, haut, tete] = os, tout = new T.Group(); axe.position.y = HANCHE; axe.add(haut); tete.position.y = TETE - HANCHE; haut.add(tete);
    const bras = [-1, 1].map((c, i) => { const e = os[3 + i * 2], co = os[4 + i * 2]; e.position.set(c * EPAULE[0], EPAULE[1] - HANCHE, 0); co.position.y = -COUDE; haut.add(e); e.add(co); return { e, co }; }), jambes = [-1, 1].map((c, i) => { const e = os[7 + i * 2], ge = os[8 + i * 2]; e.position.set(c * CUISSE[0], CUISSE[1] - HANCHE, 0); ge.position.y = -GENOU; axe.add(e); e.add(ge); return { e, ge }; });
    const m = new T.MeshStandardMaterial({ roughness: .78, metalness: 0, normalMap: this.plis, normalScale: new T.Vector2(.9, .9), envMapIntensity: .6 }), n = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }), corps = new T.SkinnedMesh(this.g, m); tout.add(axe); tout.add(corps); tout.updateMatrixWorld(true); corps.bind(new T.Skeleton(os)); corps.castShadow = corps.receiveShadow = true; corps.frustumCulled = false; haut.add(new T.Mesh(this.gf, n)); const o = new T.Mesh(this.sol, this.tache); o.position.y = .018; tout.add(o); parent.add(tout); return { tout, axe, haut, tete, bras, jambes, m, n };
  }
  habiller(c, k, num, nom) { const cle = Object.values(k).join(), enc = lum(k.haut) > 140 ? '#141a22' : '#ffffff', q = [num, nom, enc].join(); c.m.map = this.tenues[cle] ||= tenue(this.T, k, this.h); c.n.map = this.numeros[q] ||= numero(this.T, num, nom, enc); if (!c.pret) c.pret = c.m.needsUpdate = c.n.needsUpdate = true; }
  // Garde la mémoire légère : les images des équipes d'avant sont rendues.
  trier() { for (const [l, garder] of [[this.tenues, 6], [this.numeros, 44]]) for (const k in l) if (Object.keys(l).length > garder) { l[k].dispose(); delete l[k]; } }
}
racine.Corps3D = Corps3D;
})(typeof window === 'undefined' ? globalThis : window);
