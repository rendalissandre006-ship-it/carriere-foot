/* Le visage en 3D, partagé par les joueurs et les entraîneurs. Ce sont des visages inventés : on n'imite aucune vraie personne. */
(function (racine) {
'use strict';
const mix = (a, b, k) => a + (b - a) * k, borne = (x, a, b) => Math.max(a, Math.min(b, x)), pas = (x, a, b) => { const k = borne((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, bosse = (v, c, l) => Math.exp(-(((v - c) / l) ** 2)), PI = Math.PI;
const hasard = n => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
// Courbe douce qui passe par toutes les lignes d'un tableau.
const courbe = (L, t) => { const i = borne(Math.floor(t), 0, L.length - 2), f = t - i, a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1], d = L[Math.min(L.length - 1, i + 2)]; return b.map((_, k) => b[k] + .5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + f * (3 * (b[k] - c[k]) + d[k] - a[k])))); };
const ellipse = (a, w, f, b, p) => { const s = Math.sin(a), c = -Math.cos(a), g = v => Math.sign(v) * Math.pow(Math.abs(v), 2 / p); return [w * g(s), (c > 0 ? f : b) * g(c)]; }; // a = 0 : derrière, π : devant

/* ----- La tête ----- */
// Hauteur depuis les yeux, demi-largeur, avant, arrière.
const PROFIL = [[.118, .0005, -.012, .0125], [.1163, .022, .016, .041], [.1095, .041, .04, .065], [.098, .0555, .0595, .083], [.08, .067, .0745, .0945], [.058, .0733, .0835, .1005], [.036, .0752, .0872, .1015], [.018, .075, .0868, .0995], [.002, .0745, .0852, .096], [-.016, .0737, .0848, .091], [-.032, .072, .0843, .084], [-.047, .0693, .0843, .075], [-.061, .0657, .085, .065], [-.075, .061, .0842, .056], [-.089, .0535, .0842, .047], [-.1, .0445, .083, .04], [-.109, .034, .0755, .034], [-.114, .0225, .0605, .028], [-.1145, .011, .038, .018], [-.112, .0005, .009, -.008]];
const BOUCHE = -.0632, LARGE = .0255, rangDe = y => { let a = 0, b = 17; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (courbe(PROFIL, m)[0] > y) a = m; else b = m; } return a; }, RB = rangDe(BOUCHE);
const angle = s => 2 * PI * s + .55 * Math.sin(2 * PI * s), OEIL = [.0318, .0025, .0655];
// Un point du visage. c : { o: bouche ouverte, r: bouche ronde, s: sourire, h: sourcils levés }. cote : 1 au-dessus de la bouche, -1 en dessous. creux : 0 dehors, 1 et 2 vers l'intérieur des lèvres.
function visage(s, q, cote, creux, c, V) {
  const [y0, w, f, b] = courbe(PROFIL, q); let [x, z] = ellipse(angle(s), w, f, b, 2.18), y = y0; const ax = Math.abs(x), dev = pas(z, .012, .06);
  y += pas(.066 - z, 0, .1) * .05 * pas(-y0, .068, .114);
  if (dev > 0) {
    const nez = (y < -.036 ? .0215 * (1 - pas(-y, .031, .0535)) : y < .014 ? mix(.0215, .001, Math.pow(pas(y, -.036, .016), .8)) : 0), larg = mix(.0108, .0068, pas(y, -.031, -.004)); let d = nez * V.nez * Math.exp(-Math.pow(ax / larg, 2.1)) + .003 * bosse(y, -.0335, .007) * bosse(ax, 0, .0085);
    d += .0098 * bosse(ax, .0118, .0052) * bosse(y, -.0385, .0062) - .003 * bosse(ax, .0062, .0032) * bosse(y, -.0462, .0028) - .0024 * bosse(ax, .0185, .003) * bosse(y, -.036, .009); // ailes et narines
    d += -.0078 * bosse(ax, OEIL[0], .0165) * bosse(y, .0035, .0105) - .003 * bosse(ax, .0165, .006) * bosse(y, .004, .009) + .0042 * bosse(ax, .028, .02) * bosse(y, .0225, .0068) * V.arcade - .0012 * bosse(x, 0, .01) * bosse(y, .013, .006); // orbites et arcades
    d += .0036 * bosse(ax, .046, .015) * bosse(y, -.021, .015) - .003 * bosse(ax, .05, .014) * bosse(y, -.058, .017) * V.creux - .0016 * Math.exp(-(((ax - mix(.019, .034, pas(-y, .036, .066))) / .0032) ** 2)) * pas(-y, .034, .042) * (1 - pas(-y, .06, .078)) * V.pli; // pommettes, joues, sillons
    d += .0038 * bosse(x, 0, .019) * bosse(y, -.098, .011) - .0034 * bosse(x, 0, .021) * bosse(y, -.0815, .0052) + .0022 * bosse(x, 0, .034) * bosse(y, -.063, .016) - .0011 * bosse(x, 0, .0028) * bosse(y, -.052, .004) + .0009 * (bosse(ax, .0045, .0024)) * bosse(y, -.052, .004); // menton et philtrum
    const m = Math.sqrt(Math.max(0, 1 - (x / LARGE) ** 2)), dy = Math.abs(y - BOUCHE), hl = (cote > 0 ? .0072 * (1 - .16 * bosse(x, 0, .0035)) * V.levre : .0092 * V.levre) * m + .0004;
    d += (cote > 0 ? .0036 : .0046) * Math.pow(m, .8) * Math.exp(-((Math.max(0, dy - hl * .35) / (hl * .62)) ** 2)) * (1 - .55 * Math.exp(-((dy / .0011) ** 2))) - .0012 * bosse(ax, LARGE, .004) * bosse(y, BOUCHE, .004);
    if (creux) { d -= (creux > 1 ? .0095 : .0032) * m; y += cote * (creux > 1 ? .0025 : .0002) * m; }
    z += d * dev;
    // Expressions
    const R = bosse(x, 0, .034) * bosse(y, BOUCHE, .019); if (c.r) { x *= 1 - .34 * c.r * R; z += .0065 * c.r * R; }
    if (c.s) { const k = bosse(ax, .027, .013) * bosse(y, BOUCHE, .013); y += .0042 * c.s * k; x += Math.sign(x) * .0032 * c.s * k; z -= .0012 * c.s * k; const p = bosse(ax, .042, .014) * bosse(y, -.027, .014); z += .0022 * c.s * p; y += .0016 * c.s * p; }
    if (c.h) y += .0045 * c.h * bosse(ax, .03, .024) * bosse(y, .026, .013);
    if (c.o) { if (cote < 0) { const k = mix(m, pas(.066 - ax, 0, .03), pas(BOUCHE - y0, .001, .02)) * pas(z, -.005, .05); y -= .0165 * c.o * k; z -= .0045 * c.o * k; } else y += .0024 * c.o * m * Math.exp(-dy / .008); }
  } else if (c.o && cote < 0) { const k = pas(.066 - ax, 0, .03) * pas(z, -.005, .05); y -= .0165 * c.o * k; }
  return [x, y, z];
}
const RANGS = (() => { const l = [], n = 5; for (let i = 0; i < 19 * n; i++) { const q = i / n; if (q < RB - .08) l.push([q, 1, 0]); } for (const d of [.05, .02]) l.push([RB - d, 1, 0]); l.push([RB, 1, 0], [RB, 1, 1], [RB, 1, 2], null, [RB, -1, 2], [RB, -1, 1], [RB, -1, 0]); for (const d of [.02, .05]) l.push([RB + d, -1, 0]); for (let i = 0; i <= 19 * n; i++) { const q = i / n; if (q > RB + .08) l.push([q, -1, 0]); } return l; })();
const NU = 144;
function maillage(T, V) {
  const calcul = c => { const p = [], uv = [], idx = []; let r = 0; RANGS.forEach((R, i) => { if (!R) return; for (let j = 0; j <= NU; j++) { p.push(...visage(j / NU, R[0], R[1], R[2], c, V)); uv.push(j / NU, 1 - R[0] / 19); } if (i && RANGS[i - 1]) for (let j = 0; j < NU; j++) { const b = r * (NU + 1) + j, a = b - NU - 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } r++; });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < r; i++) { const a = i * (NU + 1), b = a + NU, v = [0, 1, 2].map(k => N.array[a * 3 + k] + N.array[b * 3 + k]), l = Math.hypot(...v) || 1; for (const k of [a, b]) N.setXYZ(k, v[0] / l, v[1] / l, v[2] / l); } return g; };
  const g = calcul({}), ecart = (k, x) => { const a = g.attributes[k].array, b = x.attributes[k].array; return new T.Float32BufferAttribute(b.map((v, i) => v - a[i]), 3); }, X = [{ o: 1 }, { r: 1 }, { s: 1 }, { h: 1 }].map(calcul); g.morphAttributes.position = X.map(x => ecart('position', x)); g.morphAttributes.normal = X.map(x => ecart('normal', x)); g.morphTargetsRelative = true; for (const x of X) x.dispose(); return g;
}

/* ----- La peau et les cheveux, dessinés ----- */
const LW = 2048, LH = 1024;
// Du point (x, y) du visage au point de l'image.
const surImage = (x, y) => { const q = rangDe(y), [, w] = courbe(PROFIL, q), k = Math.pow(Math.min(1, Math.abs(x) / w), 2.18 / 2), a = PI - Math.sign(x) * Math.asin(k); let s = .5; for (let i = 0; i < 6; i++) s -= (angle(s) - a) / (2 * PI * (1 + .55 * Math.cos(2 * PI * s))); return [s * LW, q / 19 * LH]; };
function peindre(V, toile) {
  const { c, x } = toile(LW, LH), bump = toile(LW, LH), y = bump.x, h = hasard(V.graine), P = surImage, px = LW / 2 / .135; // environ un mètre en pixels, devant
  x.fillStyle = V.peau; x.fillRect(0, 0, LW, LH); y.fillStyle = '#808080'; y.fillRect(0, 0, LW, LH);
  const tache = (X, Y, rx, ry, col, a) => { const [u, v] = P(X, Y); x.save(); x.translate(u, v); x.scale(rx * px, ry * px); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.5, `rgba(${col},${a * .55})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }, deux = (X, ...r) => { tache(X, ...r); tache(-X, ...r); };
  for (let i = 0; i < 900; i++) { const u = h() * LW, v = h() * LH, r = 8 + h() * 34, g = x.createRadialGradient(u, v, 0, u, v, r), t = h() < .5 ? '150,70,50' : '255,225,195'; g.addColorStop(0, `rgba(${t},${.03 + h() * .035})`); g.addColorStop(1, `rgba(${t},0)`); x.fillStyle = g; x.fillRect(u - r, v - r, 2 * r, 2 * r); }
  deux(.043, -.027, .028, .022, '190,70,52', .1); tache(0, -.036, .017, .012, '185,72,55', .24); tache(0, -.1, .025, .014, '180,80,60', .1); tache(0, .06, .06, .03, '255,226,190', .1); deux(.0318, -.012, .021, .008, '105,55,70', .17 * V.cernes); deux(.0318, .012, .024, .009, '125,60,45', .16); deux(.0145, .003, .008, .013, '110,55,40', .22);
  deux(.0066, -.0455, .0042, .0026, '45,14,10', .85); deux(.0195, -.037, .004, .01, '110,48,36', .3); tache(0, -.0495, .014, .003, '110,50,36', .16); tache(0, -.082, .024, .0055, '105,52,38', .26);
  const trait = (L, col, e, X = x) => { X.strokeStyle = col; X.lineWidth = e; X.lineCap = 'round'; X.lineJoin = 'round'; X.beginPath(); L.forEach((p, i) => { const [u, v] = P(...p); i ? X.lineTo(u, v) : X.moveTo(u, v); }); X.stroke(); }, rides = (L, e, a) => { trait(L, `rgba(95,42,28,${a})`, e); trait(L, `rgba(0,0,0,${Math.min(.7, a * 2.4)})`, e * 1.3, y); trait(L.map(([X, Y]) => [X, Y + .0009]), `rgba(255,255,255,${Math.min(.4, a * 1.2)})`, e, y); };
  for (const s of [-1, 1]) { for (const e of [16, 9, 4]) rides([[s * .0195, -.036], [s * .026, -.046], [s * .031, -.056], [s * .0335, -.066]], e, .055 * V.pli); for (const [dy, l] of [[0, .009], [-.004, .008], [.004, .007]]) rides([[s * .0505, .001 + dy], [s * (.0505 + l), .001 + dy * 2.1]], 2.4, .16 * V.rides); rides([[s * .021, -.0125], [s * .032, -.0165], [s * .043, -.0135]], 4, .13 * V.cernes); rides([[s * .0045, .016], [s * .0055, .027]], 3, .2 * V.rides); }
  for (const [Y, l] of [[.047, .036], [.057, .041], [.067, .036]]) { const L = []; for (let i = -10; i <= 10; i++) L.push([i / 10 * l, Y + Math.sin(i * .9 + Y * 300) * .0007 - Math.abs(i) * .00016]); for (const e of [7, 2.5]) rides(L, e, .1 * V.rides); }
  // Pores
  for (let i = 0; i < 26000; i++) { const u = LW * .2 + h() * LW * .6, v = LH * .2 + h() * LH * .7; y.fillStyle = h() < .55 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.1)'; y.fillRect(u, v, 1.6, 1.6); }
  // Lèvres
  const lev = (haut, col, k = 1) => { const L = []; for (let i = 0; i <= 24; i++) { const X = mix(-LARGE, LARGE, i / 24), m = Math.sqrt(Math.max(0, 1 - (X / LARGE) ** 2)); L.push([X, BOUCHE + (haut ? .0072 * (1 - .22 * bosse(X, 0, .0035)) : -.0092) * m * V.levre * k]); } x.fillStyle = col; x.beginPath(); L.forEach((p, i) => { const [u, v] = P(...p); i ? x.lineTo(u, v) : x.moveTo(u, v); }); for (let i = 24; i >= 0; i--) { const [u, v] = P(mix(-LARGE, LARGE, i / 24), BOUCHE); x.lineTo(u, v); } x.fill(); };
  for (const k of [1.14, 1.06, .98]) { lev(true, 'rgba(158,78,66,.22)', k); lev(false, 'rgba(172,88,76,.2)', k); } tache(0, -.069, .012, .003, '240,170,150', .25); for (let i = 0; i < 90; i++) { const X = (h() * 2 - 1) * LARGE * .9, m = Math.sqrt(1 - (X / LARGE) ** 2), b = h() < .6; trait([[X, BOUCHE], [X * 1.03, BOUCHE + (b ? -.008 : .006) * m]], 'rgba(95,35,30,.12)', 1.3); trait([[X, BOUCHE], [X * 1.03, BOUCHE + (b ? -.008 : .006) * m]], 'rgba(0,0,0,.2)', 1.6, y); }
  // Barbe rasée
  for (let i = 0; i < 26000 * V.barbe; i++) { const X = (h() * 2 - 1) * .066, Y = -.03 - h() * .083, a = Math.abs(X), bas = pas(-Y, mix(.05, .022, pas(a, .035, .062)), .08), moust = bosse(Y, -.053, .006) * pas(.03 - a, 0, .008), lv = a < LARGE && Y < BOUCHE + .0085 && Y > BOUCHE - .0105; if (lv || h() > Math.max(bas, moust)) continue; const [u, v] = P(X, Y); x.fillStyle = `rgba(${V.poil},${.16 + h() * .3})`; x.fillRect(u, v, 1.3, 2 + h() * 3); }
  // Sourcils, poil par poil
  for (const s of [-1, 1]) for (let i = 0; i < 520; i++) { const t = Math.pow(h(), .85), X = mix(.0135, .0505, t), ht = mix(.0046, .0014, t * t), Y = .0225 + .0062 * Math.sin(Math.min(1, t * 1.35) * PI * .62) - .0035 * pas(t, .62, 1) + (h() - .5) * 2 * ht, l = .0045 + h() * .003, a = mix(1.15, .05, pas(t, 0, .45)) + (h() - .5) * .4; trait([[s * X, Y], [s * (X + Math.cos(a) * l), Y + Math.sin(a) * l * .7]], `rgba(${V.sourcil},${.35 + h() * .45})`, 1.4 + h() * 1.2); }
  // Racines des cheveux
  const im = x.getImageData(0, 0, LW, LH / 2 + 160 | 0), D = im.data, [r0, g0, b0] = V.cheveu; for (let v = 0; v < im.height; v++) for (let u = 0; u < LW; u++) { const k = V.ligne(u / LW, v / LH * 19) * V.racine; if (k > .01) { const i = (v * LW + u) * 4, g = .82 + h() * .3; D[i] = mix(D[i], r0 * g, k); D[i + 1] = mix(D[i + 1], g0 * g, k); D[i + 2] = mix(D[i + 2], b0 * g, k); } } x.putImageData(im, 0, 0);
  return { map: c, bump: bump.c };
}
// Densité des cheveux, de 0 à 1, au point (s, q) de la tête : front plus ou moins dégagé, tempes, pattes et nuque.
const ligne = (front, golfe, chauve) => (s, q) => { const a = angle(s), y = courbe(PROFIL, borne(q, 0, 18))[0], d = Math.abs(a - PI); let l; if (d < 1.18) l = front + golfe * bosse(d, .62, .26) - .012 * pas(d, .8, 1.18); else if (d < 1.5) l = mix(front - .012, .002, pas(d, 1.12, 1.24)); else if (d < 1.95) l = mix(.002, .032, bosse(d, 1.72, .16)); else l = mix(.02, -.062, pas(d, 1.86, 2.25)); let k = pas(y - l, -.0035, .0055 + .006 * pas(d, 1.2, 1.9)); if (chauve) k *= 1 - chauve * pas(y, .066, .1) * pas(PI * .8 - d, -.5, .6); return k; };
racine.Visage3D = { courbe, ellipse, PROFIL, BOUCHE, LARGE, OEIL, angle, visage, maillage, surImage, peindre, ligne, LW, LH };
})(typeof window === 'undefined' ? globalThis : window);
