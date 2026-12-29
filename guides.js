/* Aide pas à pas : à la première visite d'un écran, elle montre les bons boutons et explique comment faire.
   Une étape = [élément à montrer (sélecteurs, le premier trouvé), titre, texte, onglet à ouvrir avant]. Rien n'est rangé dans la partie. */
(function (racine) {
const GUIDES = {
  accueil: ['Débuter', [
    ['.continuer', 'Avance dans le temps', 'Touche ce bouton pour faire passer les jours. Le jeu s’arrête tout seul quand tu as un match ou un message.'],
    ['.b-match', 'Ton prochain match', 'Tu vois ici ton adversaire. Avant-match t’aide à le connaître, Tactique te laisse choisir ton équipe.'],
    ['.taches', 'Ce que tu peux faire', 'Ces boutons sont des idées pour aujourd’hui. Rien n’est obligatoire, ton adjoint s’occupe du reste.'],
    ['.rail', 'Le menu', 'Touche une icône : tous les écrans du sujet s’affichent avec leur nom.'],
    ['[data-aide]', 'Besoin d’aide ?', 'Ce bouton explique l’écran où tu es. Tu peux le toucher quand tu veux.'],
  ]],
  tactique: ['Tactique', [
    ['.terrain3', 'Ton équipe', 'Voici tes onze joueurs. Touche un joueur, puis celui qui doit le remplacer. Tu peux aussi faire glisser une carte sur une autre.', '[data-tac=equipe]'],
    ['.cj[data-place="6"]|.cj', 'Lis une carte', 'Le nombre est le niveau du joueur à ce poste. La barre montre sa condition physique et le visage son moral. Évite de faire jouer un joueur fatigué.'],
    ['[data-auto]', 'Pas envie de choisir ?', 'Ce bouton met les meilleurs joueurs disponibles à ta place.'],
    ['.cotedroit', 'La formation', 'Choisis comment les joueurs sont placés. Garde la même assez longtemps : l’équipe la maîtrise de mieux en mieux.', '[data-tac=formation]'],
    ['.planv|.cotedroit', 'Le plan contre l’adversaire', 'Le jeu te dit si ton plan est bon contre ton prochain adversaire. Tu peux prendre celui de ton adjoint d’un seul geste.', '[data-tac=instructions]'],
    ['#tactique', 'Le style de jeu', 'Offensif donne plus de buts mais défend moins. Le pressing fatigue beaucoup. Plus bas, tu règles les détails.', '[data-tac=instructions]'],
    ['.cotedroit', 'Les rôles', 'Donne un rôle à chaque joueur, en cherchant « lui convient ». Choisis aussi ton capitaine et ton tireur de penaltys.', '[data-tac=roles]'],
  ]],
  marche: ['Acheter un joueur', [
    ['.chiffres', 'Regarde ton budget', 'Tu ne peux acheter que si le marché est ouvert, en été et en janvier. Le budget paie le transfert. Le salaire n’a pas de limite, mais il sort de la caisse du club.'],
    ['.filtres', 'Dis ce que tu cherches', 'Choisis un poste, un prix maximum, un âge ou un niveau. Une case vide ne filtre rien.'],
    ['[data-monbudget]', 'Le plus rapide', 'Ce bouton garde seulement les joueurs que tu peux payer. À côté, tu trouves les jeunes à fort potentiel.'],
    ['.page table .joueur|table .joueur', 'Ouvre un joueur', 'Touche son nom pour voir sa fiche. Tu pourras alors faire une offre à son club, l’emprunter ou envoyer un recruteur.'],
    ['', 'La suite', 'D’abord, tu te mets d’accord avec son club sur le prix. Ensuite, tu règles son contrat avec son agent. Après ces deux accords, il est à toi.'],
  ]],
  achat: ['La fiche d’un joueur à acheter', [
    ['.fichecorps aside', 'Le joueur', 'Son niveau et son potentiel sont ici. Si le potentiel est une fourchette, envoie un recruteur pour être plus sûr.'],
    ['[data-actions]', 'Fais une offre', 'Touche Actions, puis Faire une offre. Tu règles le prix avec les boutons moins et plus. Si son club refuse, monte un peu.'],
    ['[data-onglet=contrat]', 'Son contrat', 'Tu y vois son salaire et la fin de son contrat. Un contrat bientôt fini fait souvent baisser le prix.'],
  ]],
  nego: ['Négocier un contrat', [
    ['.essais', 'Quelques essais', 'L’agent accepte de discuter un nombre de fois limité. Quand il n’en reste plus, il s’en va pour quelques semaines.'],
    ['.nego-g .nl', 'Règle ton offre', 'Sous chaque ligne, tu vois ce que l’agent demande. Change la valeur avec moins et plus.'],
    ['.avis-n', 'L’avis de ton adjoint', 'Plus il y a de cases allumées, plus l’agent a de chances de dire oui.'],
    ['.nego-f footer', 'Termine', 'Propose ton offre, accepte sa demande, ou laisse ton adjoint négocier à ta place.'],
  ]],
  fiche: ['La fiche d’un de tes joueurs', [
    ['.fichecorps aside', 'Ton joueur', 'Tu vois son niveau, son moral et sa condition physique. Un joueur heureux et reposé joue mieux.'],
    ['[data-actions]', 'Ce que tu peux faire', 'Touche Actions pour le vendre, le prêter, l’envoyer en réserve ou prolonger son contrat.'],
    ['[data-causer]', 'Parle-lui', 'Félicite-le, demande plus ou règle un problème. Ton adjoint te conseille le bon ton.'],
  ]],
  offres: ['Vendre et prêter', [
    ['.grille .panneau', 'Les offres reçues', 'Quand un club veut un de tes joueurs, son offre arrive ici. Tu peux accepter, demander plus ou refuser.'],
    ['[data-page=effectif].lien|.grille .panneau:nth-child(2)', 'Mettre un joueur en vente', 'Ouvre la fiche du joueur, touche Actions, puis choisis la liste des transferts ou la liste des prêts. Les offres viendront plus vite.'],
    ['.chiffres', 'L’argent', 'Une vente augmente ton budget de transferts et libère un salaire.'],
  ]],
  suivis: ['Les recruteurs', [
    ['.grille .panneau', 'Observer un joueur', 'Depuis la fiche d’un joueur, touche Actions, puis Envoyer un recruteur. Au retour, tu connais son vrai potentiel.'],
    ['.grille .panneau:nth-child(2)', 'Ta liste', 'Garde ici les joueurs qui t’intéressent, pour les retrouver au prochain marché.'],
  ]],
  agents: ['Les agents', [
    ['.agents', 'Qui sont les agents ?', 'Chaque joueur a un agent, qui discute son contrat. Si tu t’entends bien avec lui, les prochains accords seront plus faciles.'],
  ]],
  entrainement: ['Entraînement', [
    ['[data-programme]', 'Choisis un programme', 'Le plus simple est de prendre un programme tout prêt. Équilibré convient presque toujours.', ''],
    ['.semaine', 'Ou décide jour par jour', 'Les séances physiques et techniques font progresser. Les séances de plan de jeu, d’attaque et de défense aident pour le prochain match.'],
    ['.grille .panneau:nth-child(2)', 'Attention à la fatigue', 'Si la charge est trop forte, les blessures arrivent. Avec deux matchs dans la semaine, garde du repos.'],
    ['.grille .panneau:nth-child(4) header', 'Le travail de chacun', 'Plus bas, choisis ce que chaque joueur doit travailler, et parle à celui qui s’entraîne mal.'],
  ]],
  avant: ['Préparer un match', [
    ['.carte-m', 'Le match', 'Voici la date, le lieu et la compétition.'],
    ['.planv', 'Ton plan', 'Le jeu te dit ce qui marche ou non contre cette équipe. Prends le plan de l’adjoint si tu hésites.'],
    ['.pf', 'Leurs points forts et faibles', 'Sers-t’en pour choisir ton style : attaque là où ils défendent mal.'],
  ]],
  match: ['Le jour du match', [
    ['[data-jouer]', 'Regarde le match', 'Tu vois les actions et tu peux changer l’équipe pendant le jeu.'],
    ['[data-vite]', 'Ou va plus vite', 'Jeu rapide donne tout de suite le résultat. Ton adjoint gère les changements.'],
    ['.faceaface', 'Vérifie ton équipe', 'Compare les deux équipes avant de commencer. Tu peux encore changer tes titulaires.'],
  ]],
  direct: ['Pendant le match', [
    ['#tetecmd', 'Lance et arrête', 'Touche ici pour commencer, puis pour mettre le match en pause.'],
    ['.outils [data-vue=tactique]', 'Fais des changements', 'Fais entrer un joueur reposé ou change de tactique. Le match se met en pause pendant que tu choisis.'],
    ['#commandes', 'Choisis la vitesse', 'Tu peux accélérer, voir seulement les temps forts, ou aller directement à la fin.'],
    ['#commandes [data-actions3d]', 'Les actions en 3D', 'Les occasions, coups francs et penaltys se voient en 3D. Touche ce bouton pour rester vu du dessus.'],
  ]],
  effectif: ['Ton équipe', [
    ['.page table .joueur|table .joueur', 'Tes joueurs', 'Touche un nom pour ouvrir sa fiche : tu peux lui parler, prolonger son contrat ou le vendre.'],
    ['table thead', 'Trier', 'Touche un titre de colonne pour classer l’équipe, par exemple par niveau ou par âge.'],
  ]],
  jeunes: ['Les jeunes', [
    ['.grille .panneau', 'Prépare l’avenir', 'Regarde le potentiel de chaque jeune. Quand son niveau est bon, fais-le monter en équipe première pour qu’il joue.'],
    ['[data-page=infra].lien', 'Le centre de formation', 'Un meilleur centre donne de meilleurs jeunes chaque saison.'],
  ]],
  rapport: ['Le rapport d’équipe', [
    ['.volet', 'Tes forces et tes manques', 'Ton adjoint dit où l’équipe est forte et où il faudrait recruter.'],
    ['[data-volet="rap:fond"]', 'Deux joueurs par poste', 'Profondeur montre les postes où il te manque un remplaçant.'],
  ]],
  medical: ['Le centre médical', [
    ['.volet', 'Blessés et fatigue', 'Tu vois qui est absent et jusqu’à quand. Laisse souffler les joueurs fatigués pour éviter d’autres blessures.'],
    ['[data-volet="med:risques"]', 'Qui risque de se blesser ?', 'Évaluation montre les joueurs à reposer en premier.'],
  ]],
  dynamique: ['Le vestiaire', [
    ['.clans', 'Les clans', 'Trois leaders ont chacun leurs amis. Garde les leaders contents, et les autres suivront.'],
    ['[data-capitaine]', 'Le capitaine', 'Choisis un joueur respecté. Il aide à calmer les problèmes.'],
    ['[data-reunion]', 'Réunis le groupe', 'Si l’ambiance baisse, parle à tout le monde.'],
  ]],
  plan: ['Le plan à long terme', [
    ['[data-remplirplan]', 'Pense à la suite', 'Pour chaque poste, choisis un titulaire, une doublure et un jeune. Ce bouton remplit tout seul.'],
    ['.terrain', 'Les cases à problème', 'Elles montrent où il faudra recruter.'],
  ]],
  staff: ['Le staff', [
    ['.grille .panneau', 'Les personnes qui t’aident', 'Chaque étoile compte : un bon adjoint donne de meilleurs conseils, un bon préparateur limite la fatigue.'],
    ['.grille details', 'Remplacer quelqu’un', 'Ouvre les candidats et compare les étoiles et le salaire. Remplacer coûte la moitié d’un salaire annuel.'],
  ]],
  infra: ['Les installations', [
    ['.site', 'Fais grandir le club', 'Touche un bâtiment pour voir ce qu’il apporte et le prix des travaux. Un grand stade rapporte plus, un bon centre fait mieux progresser.'],
    ['.deuxtiers>.pile', 'Avant de payer', 'Les travaux coûtent cher et durent plusieurs semaines. Garde de l’argent pour les salaires.'],
  ]],
  finances: ['Les finances', [
    ['.bandeau-f|.volet', 'La santé du club', 'Cette ligne te dit si tout va bien. Dans le rouge trop longtemps, la direction se fâche.'],
    ['[data-budgets]', 'Plus de budget', 'Une fois par saison, tu peux demander à la direction plus d’argent pour les transferts.'],
    ['[data-volet="fin:revenus"]', 'Gagner plus', 'Choisis ton partenaire et le prix des places. Trop cher, le stade se vide.'],
  ]],
  maillots: ['Maillots et sponsors', [
    ['.apercu-k', 'Dessine ton maillot', 'Change le dessin et les couleurs, puis présente les deux maillots aux supporters.'],
    ['[data-maionglet=part]', 'Les sponsors', 'Négocie avec une marque pour gagner plus d’argent.'],
  ]],
  carriere: ['Ton profil', [
    ['.arbre', 'Progresse', 'Quand tu gagnes de l’expérience, tu reçois des points. Place-les ici pour aider ton équipe.'],
  ]],
  direction: ['Confiance et délégation', [
    ['.grille .panneau', 'Ton poste', 'Si la confiance tombe trop bas, le club peut se séparer de toi. Atteins l’objectif de la saison pour rester.'],
    ['.grille .panneau:nth-child(6)', 'Laisse faire ton adjoint', 'Choisis ce que tu veux gérer toi-même. Ton adjoint peut s’occuper du reste.'],
  ]],
  messages: ['Les messages', [
    ['.boite', 'Ta boîte', 'Les joueurs, la direction et le staff t’écrivent ici. « À répondre » veut dire qu’on attend ta réponse.'],
    ['.lecture', 'Réponds', 'Touche une réponse : elle change le moral du joueur et sa confiance en toi.'],
  ]],
  equipe: ['Parler à l’équipe', [
    ['[data-equipe=priorite]', 'Fixe une priorité', 'Dis au groupe s’il doit tout donner en championnat, en coupe ou en Europe.'],
    ['.types-m', 'Trouve les bons mots', 'Félicite, calme ou demande plus. Le bouton marqué « Conseillé » est le choix de ton adjoint.'],
  ]],
  medias: ['Les médias', [
    ['.mur', 'Les supporters', 'Ils parlent de tes matchs et de tes joueurs. Touche Répondre et choisis une phrase.'],
    ['.qui-m', 'Pas envie de répondre ?', 'Choisis Mon adjoint : il répond à ta place. Tu reprends la main quand tu veux.'],
  ]],
  champ: ['Les compétitions', [
    ['.comptes', 'Tes compétitions', 'Touche une carte pour voir le classement, les résultats et les buteurs.'],
  ]],
  reglement: ['Le règlement', [
    ['.modeles-r', 'Les règles du groupe', 'Choisis un modèle, du plus souple au plus strict. Trop d’amendes font baisser le moral.'],
  ]],
  selections: ['Les sélections', [
    ['.page', 'Les équipes nationales', 'Suis tes joueurs appelés en sélection. Avec assez d’expérience, tu peux aussi diriger un pays.'],
  ]],
  vacances: ['Les vacances', [
    ['.options', 'Laisse les clés', 'Dis à ton adjoint ce qu’il peut faire sans toi.'],
    ['.retours', 'Choisis ton retour', 'Puis touche Partir en vacances. Les jours passent vite et ton adjoint dirige les matchs.'],
  ]],
};
// Les sujets du bouton « ? », dans l'ordre où on en a besoin. La fiche, le contrat et le match s'expliquent quand on y est.
const SUJETS = ['accueil', 'tactique', 'avant', 'marche', 'offres', 'entrainement', 'effectif', 'messages', 'medias', 'finances', 'staff', 'infra', 'jeunes', 'dynamique', 'direction'];

racine.Guides = { GUIDES, SUJETS, brancher(o) {
  const { h, lire, poser, contexte, ouvrirPage, fen } = o; let actif = null, prevu = 0;
  const vus = () => { try { return new Set(JSON.parse(lire('guides') || '[]')); } catch { return new Set(); } }, voulu = () => lire('guidesauto') !== '0';
  const trouver = s => { for (const x of s ? s.split('|') : []) for (const e of (fen.open ? fen : document).querySelectorAll(x)) if (!e.closest('.pas-a-pas') && e.getClientRects().length) return e; return null; };
  function fermer() {
    if (!actif) return; const a = actif; actif = null; a.n.remove(); if (a.repart) o.reprendre(); removeEventListener('resize', placer); removeEventListener('scroll', placer, true);
    poser('guides', JSON.stringify([...vus().add(a.k)])); if (a.y !== null && contexte() === a.k) scrollTo(0, a.y); if (a.avant?.isConnected) a.avant.focus({ preventScroll: true });
  }
  // Le cadre entoure l'élément, la bulle se met là où elle le cache le moins.
  function placer() {
    if (!actif) return; const { n, cible } = actif, c = n.querySelector('.pas-c'), b = n.querySelector('.pas-b'), L = innerWidth, H = innerHeight, m = 10, w = b.offsetWidth, t = b.offsetHeight, r = cible?.isConnected ? cible.getBoundingClientRect() : null;
    n.classList.toggle('seul', !r); if (!r) { b.style.left = (L - w) / 2 + 'px'; b.style.top = Math.max(m, (H - t) / 2) + 'px'; return; }
    const g = Math.max(3, r.left - 5), y = Math.max(3, r.top - 5), d = Math.min(L - 3, r.right + 5), f = Math.min(H - 3, r.bottom + 5); c.style.cssText = `left:${g}px;top:${y}px;width:${Math.max(0, d - g)}px;height:${Math.max(0, f - y)}px`;
    const X = v => Math.max(m, Math.min(L - w - m, v)), Y = v => Math.max(m, Math.min(H - t - m, v)), cx = X((g + d - w) / 2), cy = Y((y + f - t) / 2);
    const places = [[cx, Y(f + m)], [cx, Y(y - t - m)], [X(d + m), cy], [X(g - w - m), cy], [m, H - t - m], [L - w - m, H - t - m]], cache = ([a, e]) => Math.max(0, Math.min(a + w, d) - Math.max(a, g)) * Math.max(0, Math.min(e + t, f) - Math.max(e, y));
    const [a, e] = places.reduce((x, z) => cache(z) < cache(x) - 1 ? z : x); b.style.left = a + 'px'; b.style.top = e + 'px';
  }
  function montrerEtape() {
    const a = actif, [s, titre, texte, onglet] = a.l[a.i], fin = a.i === a.l.length - 1; if (onglet) { const x = trouver(onglet); if (x && x.getAttribute('aria-current') !== 'true') x.click(); if (actif !== a) return; }
    a.cible = trouver(s);
    a.n.querySelector('.pas-b').innerHTML = `<header><b>${h(titre)}</b><small>${a.i + 1} sur ${a.l.length}</small></header><p>${h(texte)}</p><footer>${fin ? '' : '<button data-pas-passer>Passer</button>'}${a.i ? '<button data-pas-avant>Retour</button>' : ''}<button class="fort" data-pas-suite>${fin ? 'J’ai compris' : 'Suivant'}</button></footer>`;
    if (a.cible) { const r = a.cible.getBoundingClientRect(), haut = document.querySelector('.haut')?.offsetHeight || 0, fixe = a.cible.closest('.haut,.rail,.bandeau,.outils'); if (!fixe && (r.top < haut + 8 || r.bottom > innerHeight - 8 || r.height > innerHeight * .5)) { a.cible.scrollIntoView({ block: r.height > innerHeight * .5 ? 'start' : 'center', inline: 'nearest' }); if (r.height > innerHeight * .5 && !fen.open) scrollBy(0, -haut - 12); } }
    placer(); a.n.querySelector('[data-pas-suite]').focus({ preventScroll: true });
  }
  const suite = p => { if (!actif) return; actif.i += p; if (actif.i >= actif.l.length) return fermer(); actif.i = Math.max(0, actif.i); montrerEtape(); };
  function lancer(k) {
    fermer(); const l = GUIDES[k]?.[1].filter(e => !e[0] || e[3] || trouver(e[0])); if (!l?.length) return false;
    const n = document.createElement('div'); n.className = 'pas-a-pas'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-label', 'Aide : ' + GUIDES[k][0]); n.innerHTML = '<i class="pas-c" aria-hidden="true"></i><section class="pas-b" aria-live="polite"></section>';
    n.addEventListener('click', ev => { ev.stopPropagation(); const d = ev.target.closest('button')?.dataset; if (!d) return; if ('pasPasser' in d) fermer(); else suite('pasAvant' in d ? -1 : 1); });
    n.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Escape') { ev.preventDefault(); fermer(); } else if (ev.key === 'Tab') { const B = [...n.querySelectorAll('button')], i = B.indexOf(document.activeElement); ev.preventDefault(); B[(i + (ev.shiftKey ? -1 : 1) + B.length) % B.length].focus(); } });
    for (const x of ['touchstart', 'touchend', 'pointerdown']) n.addEventListener(x, ev => ev.stopPropagation(), { passive: true });
    const avant = document.activeElement; (fen.open ? fen : document.body).append(n); actif = { k, l, i: 0, n, y: fen.open ? null : scrollY, avant, repart: o.arreter(k) }; addEventListener('resize', placer); addEventListener('scroll', placer, true); montrerEtape(); return true;
  }
  // Appelé après chaque dessin : ferme l'aide d'un écran quitté, ouvre celle d'un écran jamais vu.
  function regarder() {
    cancelAnimationFrame(prevu); prevu = requestAnimationFrame(() => {
      const k = contexte(); if (actif) { if (actif.k === k && actif.n.isConnected) { const a = actif; if (a.cible && !a.cible.isConnected) a.cible = trouver(a.l[a.i][0]); return placer(); } fermer(); }
      if (k && GUIDES[k] && voulu() && !vus().has(k)) lancer(k);
    });
  }
  fen.addEventListener('close', regarder);
  const sommaire = (page, reste) => `<h2>Aide</h2>${GUIDES[page] ? `<button class="fort" data-guide="${page}">Explique-moi cet écran</button>` : ''}<h3>Choisis un sujet</h3><div class="sujets-a">${SUJETS.filter(k => k !== page).map(k => `<button data-guide="${k}">${h(GUIDES[k][0])}</button>`).join('')}</div><div class="rang serre"><button data-guideauto>${voulu() ? 'Ne plus montrer l’aide toute seule' : 'Montrer l’aide à la première visite'}</button><button data-guidetout>Revoir toutes les aides</button></div>${reste}`;
  return { regarder, lancer, fermer, sommaire, actif: () => actif?.k || null,
    clic(d) {
      if (d.guide) { ouvrirPage(d.guide); lancer(d.guide); return true; }
      if ('guideauto' in d) { poser('guidesauto', voulu() ? '0' : null); o.dire(voulu() ? 'L’aide s’affichera à la première visite de chaque écran.' : 'L’aide ne s’affichera plus toute seule. Touche ? pour la revoir.'); o.redire(); return true; }
      if ('guidetout' in d) { poser('guides', null); poser('guidesauto', null); if (fen.open) fen.close(); regarder(); return true; }
      return false;
    } };
} };
})(globalThis);
