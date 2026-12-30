/* Interview après le match : l'entraîneur répond face aux micros, en 3D, avec la voix de l'appareil.
   Interview.ecrire({ nom, club, resultat }, texte => …) : la personne écrit sa réponse, ou part d'une phrase toute prête.
   Interview.jouer({ nom, club, texte, resultat }, fini) : l'entraîneur dit le texte. fini() est appelé une seule fois, à la fin ou si on passe.
   club : identifiant ou { nom, couleurs }. resultat : { r: 1, 0 ou -1, score, adv }. Rien n'est lu ni écrit dans la partie. */
(function (racine) {
'use strict';
const MAX = 200, h = t => String(t ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), propre = t => String(t ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX), insec = t => h(t).replace(/ (?=[!?:;»])/g, '\u00a0');
const QUESTIONS = {
  1: ['Vous gagnez {score}. Que retenez-vous de ce match ?', 'Belle victoire contre {adv}. Quel est votre premier mot ?', 'Vos supporters chantent encore. Que leur dites-vous ?', 'Quelle a été la clé de cette victoire ?', 'Cette victoire donne confiance. Et maintenant ?'],
  0: ['Match nul, {score}. Un bon ou un mauvais résultat ?', 'Que vous a-t-il manqué pour gagner contre {adv} ?', 'Ce match nul, vous l’acceptez ?', 'Que dites-vous à vos joueurs après ce match nul ?'],
  '-1': ['Vous perdez {score}. Que s’est-il passé ?', 'Que dites-vous à vos supporters ce soir ?', 'Comment allez-vous relever l’équipe après cette défaite ?', '{adv} vous a battus. Qu’est-ce qui a fait la différence ?'],
};
const PRETES = {
  1: ['Bravo aux joueurs, ils ont tout donné. On savoure ce soir, et demain on travaille.', 'On a respecté notre plan du début à la fin. Ce groupe mérite cette victoire.', 'Merci aux supporters, cette victoire est pour vous !', 'C’est bien, mais on peut faire mieux. Je veux voir la même envie au prochain match.'],
  0: ['On prend ce résultat et on avance. Le prochain match sera différent.', 'On méritait mieux. Il faut marquer quand on a les occasions.', 'Les deux équipes se sont bien battues. C’est un résultat logique.', 'Le jeu ne me suffit pas. On va corriger ça à l’entraînement.'],
  '-1': ['C’est ma responsabilité, pas celle des joueurs. On va réagir.', 'On n’a pas joué avec assez d’envie. Je veux une réponse au prochain match.', 'Bravo à l’adversaire. On va analyser nos erreurs et revenir plus forts.', 'Je demande pardon aux supporters. Restez derrière nous.'],
};
const ADVERSES = {
  1: ['Mes joueurs ont été courageux. On rentre avec la victoire, c’est l’essentiel.', 'On a bien préparé ce match, et ça s’est vu.', 'C’était difficile, mais on a su faire la différence.'],
  0: ['On ne perd pas, c’est déjà bien. On repart la tête haute.', 'Les deux équipes pouvaient gagner. Le match nul est juste.', 'On aurait aimé gagner, mais l’adversaire a bien défendu.'],
  '-1': ['Félicitations à l’adversaire. Nous, on doit vite se remettre au travail.', 'On a fait trop d’erreurs ce soir. Il n’y a pas d’excuse.', 'Le résultat fait mal, mais l’état d’esprit était bon.'],
};
const lire = () => { try { return localStorage.getItem('carriere-foot:voix') || '1'; } catch { return '1'; } }, poser = v => { try { localStorage.setItem('carriere-foot:voix', v); } catch { } };
const suite = cle => racine.Scene3D.suite(cle), prendre = (l, d) => l[Math.floor(d() * l.length)], bilan = o => { const x = o.resultat, r = typeof x === 'object' && x ? x : { r: x }; return { r: Math.sign(+r.r) || 0, score: r.score || '', adv: r.adv || 'l’adversaire' }; };
const question = (o, d) => { const R = bilan(o); return prendre(QUESTIONS[R.r].filter(q => R.score || !q.includes('{score}')), d).replace('{score}', R.score).replace(/^\{adv\}/, R.adv[0].toUpperCase() + R.adv.slice(1)).replace('{adv}', R.adv); };

/* ----- Voix de l'appareil ----- */
const synth = racine.speechSynthesis; let enCours = null; try { synth?.getVoices(); } catch { }
function voix(n) { let l = []; try { l = synth.getVoices().filter(v => /^fr/i.test(v.lang)); } catch { } l.sort((a, b) => /FR/.test(b.lang) - /FR/.test(a.lang) || b.localService - a.localService); return { v: l[(n - 1) % Math.max(1, l.length)] || null, seule: l.length < 2 }; }
// Rend une fonction d'arrêt. mot(i) suit la lecture, fin(ok) est appelée quand la voix a terminé ou n'existe pas.
function dire(texte, autre, mot, fin) {
  const n = +lire(); if (!n || !synth || !racine.SpeechSynthesisUtterance) { fin(false); return () => {}; } let fini = false; const clore = ok => { if (!fini) { fini = true; fin(ok); } };
  try { synth.cancel(); const { v, seule } = voix(autre ? 3 - n : n), u = enCours = new SpeechSynthesisUtterance(texte); u.lang = v?.lang || 'fr-FR'; if (v) u.voice = v; u.rate = 1; u.pitch = seule && (n === 2) !== !!autre ? .75 : 1; u.onboundary = e => mot(e.charIndex || 0); u.onstart = () => mot(0, true); u.onend = () => clore(true); u.onerror = () => clore(false); synth.speak(u); } catch { clore(false); }
  return () => { fini = true; try { synth.cancel(); } catch { } };
}
// Un iPhone n'autorise la voix qu'après un geste : ce mot vide, lancé dans le geste, l'autorise pour la suite.
const debloquer = () => { try { if (synth && +lire()) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } } catch { } };

/* ----- Fenêtre ----- */
let cadre = null, S = null, salle = null, boucle = 0, etat = null; // etat : { t, parle, texte, i0, t0 }
const $ = s => cadre.querySelector(s), voyelle = c => /[aeiouyàâäéèêëîïôöùûü]/i.test(c);
function ouvrir(o, classe) {
  if (!cadre) { cadre = document.createElement('dialog'); cadre.id = 'interview'; document.body.append(cadre); cadre.addEventListener('cancel', e => { e.preventDefault(); if (etat?.passer) etat.passer(); }); cadre.addEventListener('click', e => { const b = e.target.closest('button'); if (b && etat?.clic) etat.clic(b.dataset, b); }); cadre.addEventListener('input', () => etat?.saisie?.()); cadre.addEventListener('change', e => { if (e.target.id === 'iv-voix') poser(e.target.value); }); }
  const k = typeof o.club === 'object' ? o.club : Interview.club(o.club); cadre.className = classe; if (!$('.iv-s')) cadre.innerHTML = '<div class="iv-s" aria-hidden="true"></div><div class="iv-b"></div>'; if (!cadre.open) cadre.showModal();
  etat = { t: 0, parle: false, texte: '', k, o, humeur: bilan(o).r }; const e = etat; if (!boucle) { let av = performance.now(); const tour = t => { boucle = requestAnimationFrame(tour); const dt = Math.min(.1, (t - av) / 1000); av = t; image(dt); }; boucle = requestAnimationFrame(tour); }
  S ??= Interview.scene(); S.emprunt = true; S.preparer().then(async ok => { if (ok) await racine.Scene3D.fichier('interview3d.js?v=1f789b8b', 'Salle3D'); if (!cadre.open || etat.k !== k) return; if (!ok) return cadre.classList.add('sans3d'); salle ??= new racine.Salle3D(S); salle.habiller(k, !!e.o.autre); S.toile.hidden = false; $('.iv-s').append(S.toile); }).catch(() => cadre.classList.add('sans3d')); return k;
}
function image(dt) {
  const e = etat; if (!e) return; e.t += dt; let o = 0, rond = 0; if (e.parle) { const i = Math.floor(e.i0 + (e.t - e.t0) * 14.5), c = e.texte[Math.min(i, e.texte.length - 1)] || ' '; o = i >= e.texte.length ? 0 : voyelle(c) ? .65 + .35 * Math.abs(Math.sin(i * 2.4)) : /[bmp]/i.test(c) ? .04 : /[\s.,!?;:]/.test(c) ? .1 : .32; rond = /[ouôûù]/i.test(c) ? 1 : /[wqvf]/i.test(c) ? .4 : 0; }
  if (salle && S.toile.parentNode?.classList.contains('iv-s') && S.pret) salle.image(e.t, dt, o, e.parle, e.humeur, rond);
}
function fermer() { cancelAnimationFrame(boucle); boucle = 0; etat = null; if (S) { S.emprunt = false; S.toile.hidden = true; S.toile.remove(); S.w = 0; Interview.rendre?.(); } if (salle) salle.w = 0; if (cadre?.open) cadre.close(); }
const choixVoix = () => synth ? `<label class="iv-v">Voix <select id="iv-voix">${[['1', 'Voix 1'], ['2', 'Voix 2'], ['0', 'Sans voix']].map(([v, n]) => `<option value="${v}" ${v === lire() ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : '';

function ecrire(o, donner) {
  ouvrir(o, 'ecrit'); const e = etat, R = bilan(o), d = suite([o.nom, R.score, R.adv, R.r, o.cle].join('|')), q = o.question || question(o, d), l = PRETES[R.r].map(t => [d(), t]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(x => x[1]); let fait = false;
  $('.iv-b').innerHTML = `<header><h2>Interview</h2><span>${h(o.nom)}, ${h(e.k.court || e.k.nom)}${R.score ? ` <b>${h(R.score)}</b>` : ''}</span></header><p class="iv-q"><b>Journaliste</b> ${insec(q)}</p><div class="iv-t"><textarea id="iv-texte" maxlength="${MAX}" rows="2" aria-label="Ta réponse" placeholder="Écris ce que tu veux dire, ou touche une phrase."></textarea><span id="iv-n">0 / ${MAX}</span></div><div class="iv-p">${l.map((t, i) => `<button data-prete="${i}">${insec(t)}</button>`).join('')}</div><footer>${choixVoix()}<button class="fort" data-parler disabled>Répondre au micro</button></footer>`;
  const z = $('#iv-texte'); e.saisie = () => { $('#iv-n').textContent = `${z.value.length} / ${MAX}`; $('[data-parler]').disabled = !propre(z.value); }; e.clic = x => { if (x.prete) { z.value = l[+x.prete]; e.saisie(); } if ('parler' in x && !fait) { const t = propre(z.value); if (!t) return; fait = true; z.blur(); debloquer(); donner(t); if (etat === e) fermer(); } };
}
function jouer(o, fini) {
  const e = (ouvrir(o, 'parle'), etat), texte = propre(o.texte); let clos = false, arret = () => {}, garde = 0; const finir = () => { if (clos) return; clos = true; clearTimeout(garde); arret(); racine.Musique?.baisser(false); try { fini?.(); } finally { if (etat === e) fermer(); } };
  e.passer = finir; e.clic = x => { if ('passer' in x) finir(); }; $('.iv-b').innerHTML = `<div class="iv-c"><b>${h(o.nom)}</b><span>${h(e.k.court || e.k.nom)}</span><p aria-live="polite">${insec(texte) || '…'}</p></div><button data-passer>Passer</button>`;
  racine.Musique?.baisser(true); e.texte = texte; e.i0 = 0; e.t0 = 0; e.parle = true; const lecture = texte.length / 14.5 + .4, silence = attente => { clearTimeout(garde); garde = setTimeout(finir, attente * 1000); };
  garde = setTimeout(finir, (lecture * 2.4 + 6) * 1000); arret = dire(texte, !!o.autre, i => { if (etat === e) { e.i0 = i; e.t0 = e.t; } }, ok => { if (clos) return; if (ok && e.t > 1) { e.parle = false; silence(.9); } else { const reste = Math.max(1.4, lecture - e.t); silence(reste + .9); setTimeout(() => { if (etat === e) e.parle = false; }, reste * 1000); } });
}
// Une phrase simple pour l'entraîneur d'en face.
const adverse = (o, cle) => prendre(ADVERSES[bilan(o).r], suite(cle));
const Interview = racine.Interview = { ecrire, jouer, adverse, MAX, propre, QUESTIONS, PRETES, ADVERSES, fermer, scene: () => new racine.Scene3D(), club: () => ({ nom: 'Club', couleurs: ['#1c3658', '#ffffff'] }) };
})(typeof window === 'undefined' ? globalThis : window);
