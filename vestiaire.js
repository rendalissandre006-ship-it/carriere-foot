/* Vestiaire : messages à toute l'équipe, priorité de la saison, causeries d'avant-match, de mi-temps et d'après-match.
   Aucun affichage ici : les textes sont renvoyés à l'interface. Tout ce que disent les joueurs est inventé pour le jeu.
   Rangé dans la gestion du club (g.groupe, g.cap, g.causeries), en champs facultatifs : une ancienne partie s'ouvre sans eux.
   Les réactions viennent d'un calcul fixe : recommencer le même jour donne la même réponse. */
(function (racine) {
'use strict';
/* ----- Messages à l'équipe ----- */
// clé : [nom, icône, jours à attendre avant d'écrire de nouveau la même chose]
const TYPES = {
  priorite: ['Fixer une priorité', 'cible', 28], feliciter: ['Féliciter', 'pouce', 7], effort: ['Demander plus d’efforts', 'chrono', 10],
  calmer: ['Calmer la pression', 'coeur', 7], souder: ['Souder le groupe', 'groupe', 30], repos: ['Donner du repos', 'maison', 12],
};
// [clé, texte envoyé, ton : 1 chaleureux, 0 neutre, -1 ferme]
const MESSAGES = {
  feliciter: [['fier', 'Bravo à tous. Quelle fierté de vous entraîner !', 1], ['continuer', 'Bon travail. On continue comme ça.', 0], ['encore', 'C’est bien, mais vous pouvez faire encore mieux.', -1]],
  effort: [['croire', 'Je sais que vous pouvez faire mieux. On s’y met tous ?', 1], ['seances', 'Cette semaine, on monte le rythme à l’entraînement.', 0], ['colere', 'Ce n’est pas assez. J’attends une réaction.', -1]],
  calmer: [['moi', 'La pression, c’est pour moi. Vous, jouez.', 1], ['match', 'Un match à la fois. On ne regarde pas plus loin.', 0], ['plaisir', 'Oubliez le classement et faites-vous plaisir.', 1]],
  souder: [['repas', 'Repas d’équipe ce soir, c’est le club qui invite !', 1], ['vert', 'On part deux jours au vert, tous ensemble.', 0]],
  repos: [['tous', 'Demain, repos pour tout le monde.', 1], ['fatigues', 'Demain, repos pour ceux qui ont le plus joué.', 0]],
};
/* Réponses des joueurs : bien, moyen, mal. Un second élément limite la phrase à une situation. */
const perdu = S => S.perdu, gagne = S => S.m > 0, use = S => S.forme < 82;
const REPONSES = {
  feliciter: { bien: ['Merci coach !', 'On fait ça ensemble.', 'Ça fait plaisir à lire.', 'Et ce n’est que le début.', 'Beau message, coach. On remet ça au prochain match.', 'On ne va pas s’arrêter là.'], moyen: ['Merci. On reste concentrés.', 'Bien reçu, coach.', 'Merci coach. Au travail maintenant.', 'On peut encore progresser.'], mal: [['Merci, mais on vient de perdre…', perdu], 'Je préfère attendre la prochaine victoire pour fêter ça.', 'Merci, mais on n’a pas encore mérité ça.', 'On doit faire bien mieux, coach.', ['On enchaîne les victoires, et il en faut encore plus ?', S => S.m > 0 && S.c === 'encore']] },
  effort: { bien: ['Compris coach. On va répondre.', 'Tu as raison, il faut réagir.', 'Demain, je serai le premier sur le terrain.', 'On va en faire plus, promis.', 'Message reçu. Au travail !', 'Allez les gars, on s’y met.'], moyen: ['D’accord, coach.', 'Bien reçu.', 'On fait déjà beaucoup, mais d’accord.', 'OK pour moi.'], mal: ['On donne déjà tout, coach.', ['Les jambes sont lourdes en ce moment…', use], ['On gagne nos matchs, je ne comprends pas ce message.', gagne], 'C’est dur à entendre.', 'Un peu de soutien ferait du bien aussi.'] },
  calmer: { bien: ['Merci coach, ça enlève un poids.', 'On avait besoin de l’entendre.', 'Ça fait du bien à lire.', 'On va jouer notre jeu.', 'Merci de nous protéger, coach.'], moyen: ['Bien reçu.', 'D’accord, un match à la fois.', 'OK coach.', 'Ça marche.'], mal: ['Quelle pression, coach ? Tout va bien.', 'On est déjà tranquilles.', 'Moi, j’aime bien la pression.', 'Attention à ne pas s’endormir.'] },
  repas: { bien: ['J’apporte le dessert !', 'Présent, et j’ai déjà faim.', 'Je choisis la musique.', 'Très bonne idée, coach.', 'Enfin une séance que j’aime.'], moyen: ['OK, je serai là.', 'Bien noté.', 'D’accord, mais pas trop tard.'], mal: ['J’avais prévu de me reposer…', 'Encore un repas ? On en sort.', 'Je préfère rester concentré sur le match.'] },
  vert: { bien: ['Parfait, on en avait besoin.', 'Je prends les cartes.', 'Deux jours entre nous, ça va faire du bien.', 'Qui partage ma chambre ? Je ne ronfle pas.', 'Bonne idée, on va se retrouver.'], moyen: ['OK, je prépare mon sac.', 'Bien noté.', 'D’accord, coach.'], mal: ['J’aurais préféré rentrer chez moi.', 'Encore un départ ? On en sort.', 'Deux jours, c’est long…'] },
  repos: { bien: [['Merci coach, mes jambes te disent merci.', use], 'Je vais dormir toute la journée.', ['On en avait besoin.', use], 'Journée canapé. Merci coach !', 'Ça va nous faire du bien.'], moyen: ['OK, merci.', 'Je ferai quand même un peu de vélo.', 'Bien reçu.'], mal: ['Moi, je préfère m’entraîner.', 'Je suis en forme, je viendrai quand même.', 'On a déjà eu du repos, non ?'] },
  champ: { bien: ['Le championnat d’abord. On y va !', 'D’accord avec toi, chaque point compte.', 'On vise le plus haut possible.', 'C’est là qu’on voit les grandes équipes.'], moyen: ['Bien reçu. On suit.', 'D’accord, mais on ne lâche rien ailleurs.', 'Compris, coach.'], mal: ['Dommage, je pensais qu’on viserait une coupe.', 'Et les coupes, coach ? On peut y croire aussi.', 'J’espère qu’on ne va pas laisser filer un trophée.'] },
  coupe: { bien: ['Une coupe, ça se gagne. J’en suis !', 'J’ai toujours rêvé de soulever ce trophée.', 'Jouer une finale, il n’y a rien de mieux.', 'On va aller la chercher.'], moyen: ['Bien reçu. On suit.', 'D’accord, mais on ne lâche rien ailleurs.', 'Compris, coach.'], mal: ['Attention au classement, coach.', 'Le championnat devrait passer avant.', 'Tout miser sur une coupe, c’est risqué.'] },
  europe: { bien: ['Les soirées européennes, c’est pour ça qu’on joue.', 'On peut aller loin, j’y crois.', 'Toute l’Europe va nous regarder.', 'Des matchs comme ça, on en rêve depuis petits.'], moyen: ['Bien reçu. On suit.', 'D’accord, mais on ne lâche rien ailleurs.', 'Compris, coach.'], mal: ['Le niveau est très haut là-bas…', 'Attention au championnat, coach.', 'On risque d’y laisser beaucoup de forces.'] },
  tout: { bien: ['On joue tout à fond, ça me va.', 'Chaque match compte. D’accord.', 'Pas de calcul, j’aime ça.'], moyen: ['Bien reçu.', 'Compris, coach.', 'D’accord.'], mal: ['Tout jouer à fond, ça va être long…', 'Il faudra faire tourner, alors.'] },
};
// Messages que les joueurs postent d'eux-mêmes : [celui qui parle, un autre qui répond].
const VIE = {
  bienvenue: [['Bienvenue dans le groupe, coach. Ici, tout le monde te lit.'], []],
  large: [['Quel match, les gars !', 'On s’est régalés ce soir.', 'Une soirée comme ça, on la garde.'], ['On remet ça au prochain match.', 'Quel plaisir de jouer comme ça.', 'Et on n’a pas fini.']],
  serie: [['Quatre victoires de suite. On ne s’arrête plus !', 'Quatre de suite. Restons sérieux, les gars.'], ['La cinquième arrive.', 'Quel groupe !', 'On continue.']],
  chute: [['Trois défaites, ça suffit. On se parle demain, une heure avant la séance.', 'Il faut qu’on se dise les choses, les gars. Demain, au vestiaire.'], ['Je serai là.', 'D’accord avec toi.', 'On va s’en sortir ensemble.']],
  lourde: [['On oublie ce match. Demain, tout le monde au travail.', 'Mauvaise soirée. On relève la tête dès demain.'], ['Présent.', 'On va réagir.', 'Tous ensemble.']],
  arrive: [['Salut à tous ! Content d’être là.', 'Bonjour les gars, hâte de commencer.'], ['Bienvenue chez nous !', 'Bienvenue ! Ta place au vestiaire est prête.']],
  part: [['Merci pour tout, les gars. Je n’oublierai pas ces moments.', 'Bonne chance pour la suite. Vous allez me manquer.'], ['Bonne route !', 'Merci pour tout. On se reverra sur un terrain.']],
  promu: [['Merci pour la confiance. Je vais tout donner.', 'Je n’y crois pas encore. Merci à tous !'], ['Bienvenue avec les grands !', 'Tu l’as mérité.']],
  capitaine: [['Merci de me faire confiance pour le brassard. On le porte tous ensemble.', 'Je suis fier de porter ce brassard. On a du travail, les gars.', 'Capitaine ou pas, je reste le même. Au travail !'], ['Bravo. Tu peux compter sur moi.', 'Félicitations, capitaine.', 'Le brassard est entre de bonnes mains.']],
  derbyav: [['Ce match-là, on ne le joue pas comme les autres.', 'Les supporters ne parlent que de ce match. On va leur faire plaisir.', 'Un très grand match nous attend. Soyez prêts, les gars.'], ['On sera prêts.', 'Je n’attends que ça.', 'Tous ensemble.']],
  primeav: [['Une prime si on gagne. On sait ce qu’il nous reste à faire, les gars.', 'Le coach a pensé à nous. À nous de répondre sur le terrain.', 'Message reçu. On va aller la chercher, cette prime.'], ['Je suis déjà prêt.', 'On ne la laissera pas passer.', 'Merci coach !']],
  primebut: [['Une belle prime nous attend au bout. On a la saison pour aller la chercher.', 'Le coach croit en nous pour cet objectif. On ne lâche rien.', 'Un objectif, une prime : maintenant, tout le monde pousse dans le même sens.'], ['Ensemble, on peut le faire.', 'Merci coach, on va tout donner.', 'On s’en souviendra à la fin de la saison.']],
  derbyg: [['Quelle ambiance ! On l’a gagné, ce match !', 'Cette victoire-là, on va en parler longtemps.', 'Les supporters chantent encore dehors. Merci les gars !'], ['Je ne vais pas dormir de la nuit.', 'Quelle équipe !', 'On l’a fait pour eux.']],
  derbyp: [['Celui-là fait très mal. On se rattrapera.', 'Pas ce match-là… On relève la tête, les gars.'], ['On doit une victoire aux supporters.', 'On va se relever.', 'On reste ensemble.']],
  tour: [['Un tour de plus ! On y croit.', 'Qualifiés ! On continue notre route.'], ['On va au bout.', 'Encore un, les gars.']],
  dehors: [['C’est dur. On avait tout mis là-dessus.', 'Je suis déçu, on y croyait vraiment.'], ['On va se relever.', 'Il reste des matchs à gagner.']],
  coupe: [['LA COUPE EST À NOUS !', 'On l’a fait ! Quelle équipe !'], ['Je n’ai plus de voix.', 'Personne ne dort ce soir.']],
  monte: [['ON MONTE ! On l’a fait, les gars !', 'La montée ! Merci à tous, quelle saison.'], ['Je n’ai plus de voix.', 'On l’a mérité, jusqu’au dernier match.']],
  descend: [['On descend. Ça fait mal ce soir, mais on va se relever.', 'C’est dur, les gars. On doit remonter tout de suite.'], ['Pardon aux supporters.', 'On repart au travail, tous ensemble.']],
  sauve: [['On reste ! Quelle peur, les gars.', 'Sauvés ! On a tenu bon.'], ['Plus jamais une fin de saison comme ça.', 'Merci à tous, on a été solides.']],
  titre: [['CHAMPIONS ! Merci à tous.', 'Champions ! Quelle saison, les gars.'], ['On a écrit l’histoire.', 'Le trophée dort chez moi ce soir.']],
};
// Priorité : force ajoutée dans la compétition choisie, puis force perdue ailleurs. Une coupe a peu de matchs, l'effet y est plus fort.
const CAPS = { champ: [.45, -.7], coupe: [1.3, -.3], europe: [1, -.4] };

/* ----- Causeries ----- */
const NOMS_TONS = { motiver: 'Motiver', calmer: 'Rassurer', exiger: 'Exiger plus', feliciter: 'Montrer ta confiance' }, SENS = { motiver: 1, calmer: 0, exiger: -1, feliciter: 1 }, ORDRE = ['motiver', 'feliciter', 'calmer', 'exiger'];
const PHRASES = {
  avant: { motiver: ['Battez-vous sur chaque ballon. Donnez tout !', 'Ce match, on va le gagner ensemble. Allez !'], calmer: ['Pas de pression. Jouez votre jeu.', 'Jouez libérés. Le reste viendra tout seul.'], exiger: ['On est là pour gagner. Rien d’autre.', 'Pas d’excuse aujourd’hui. Je veux un grand match.'], feliciter: ['Je vous fais confiance. Restez vous-mêmes.', 'J’aime ce que je vois. Continuez comme ça.'] },
  finale: { motiver: ['Une finale, ça se gagne. Allez chercher cette coupe !'], calmer: ['Oubliez le décor. C’est un match comme les autres.'], exiger: ['On n’est pas venus pour visiter. Je veux ce trophée.'], feliciter: ['Vous méritez d’être ici. Je crois en vous.'] },
  derby: { motiver: ['{Derby}, ça se gagne avec le cœur. Allez-y !', 'Les supporters attendent ce match depuis des semaines. On y va !'], calmer: ['Oubliez le bruit autour. Jouez votre jeu.', 'Gardez la tête froide. Le reste, c’est pour les tribunes.'], exiger: ['{Derby} ne se perd pas. Je veux tout voir.'], feliciter: ['Je n’échangerais ce groupe contre aucun autre. Montrez-le.'] },
  devant: { motiver: ['On ne s’arrête pas là. Allez en mettre un autre !'], calmer: ['Gardez le ballon et restez calmes.'], exiger: ['Ne vous relâchez surtout pas.'], feliciter: ['C’est très bien. On continue comme ça.'] },
  egal: { motiver: ['Il y a un match à gagner. On pousse !'], calmer: ['Soyez patients, les espaces vont s’ouvrir.'], exiger: ['C’est trop timide. Je veux beaucoup plus.'], feliciter: ['Vous jouez bien. Le but va venir.'] },
  derriere: { motiver: ['Rien n’est perdu. On peut retourner ce match !'], calmer: ['On ne panique pas. Un but et tout change.'], exiger: ['Ce n’est pas acceptable. Réveillez-vous !'], feliciter: ['Le score est dur. Votre jeu est bon, continuez.'] },
  cri: { motiver: ['Allez, plus haut ! On y croit !'], calmer: ['On se calme, on garde le ballon !'], exiger: ['Plus vite ! Réveillez-vous !'], feliciter: ['Très bien ! Continuez !'] },
  victoire: { motiver: ['On tient quelque chose. On enchaîne !'], calmer: ['C’est bien. Demain, on se remet au travail.'], exiger: ['On a gagné, mais j’attends mieux.'], feliciter: ['Bravo à tous. Quel match !'] },
  nul: { motiver: ['On méritait mieux. Le prochain, on le gagne !'], calmer: ['On prend ce point et on avance.'], exiger: ['Un nul, ce n’est pas assez.'], feliciter: ['Ce point, vous êtes allés le chercher.'] },
  defaite: { motiver: ['On relève la tête. On se rattrape au prochain match !'], calmer: ['Ça arrive. On reste soudés.'], exiger: ['Ce n’était pas votre niveau. J’attends une réaction.'], feliciter: ['Malgré le score, vous m’avez plu.'] },
};
// Ce que chaque caractère aime entendre.
const GOUTS = {
  motiver: { meneur: .5, ambitieux: .3, fier: .2, sensible: .15, normal: .1, professionnel: .05, calme: -.05 }, calmer: { sensible: .5, calme: .35, professionnel: .1, normal: .1, fier: 0, meneur: -.1, ambitieux: -.35 },
  exiger: { ambitieux: .5, professionnel: .3, meneur: .2, normal: 0, calme: -.1, fier: -.45, sensible: -.6 }, feliciter: { fier: .45, sensible: .35, normal: .15, meneur: .1, calme: .1, professionnel: -.05, ambitieux: -.05 },
};
const GESTES = {
  bien: { '': ['hoche la tête, déterminé.', 'serre les poings.', 'tape dans ses mains.', 'ne te quitte pas des yeux.', 'encourage ses coéquipiers.', 'se lève d’un bond.'], ambitieux: ['n’attendait que ça.'], meneur: ['se lève et lance tout le groupe.'], sensible: ['a l’air soulagé.'], calme: ['sourit et lace ses chaussures.'], fier: ['bombe le torse.'], professionnel: ['est déjà concentré.'] },
  moyen: { '': ['t’écoute sans rien dire.', 'lace ses chaussures en silence.', 'boit une gorgée d’eau.', 'attend la suite.', 'regarde ses crampons.'] },
  mal: { '': ['baisse les yeux.', 'soupire discrètement.', 'semble tendu.', 'regarde ailleurs.', 'secoue la tête.'], sensible: ['sent encore plus la pression.'], fier: ['n’aime pas ton ton.'], ambitieux: ['aurait voulu plus d’ambition.'] },
};
const APRES = { bien: { '': ['sourit et tape dans les mains de tout le monde.', 'te remercie d’un signe de tête.', 'relève la tête.', 'est d’accord avec toi.', 'prend ses coéquipiers par les épaules.'], ambitieux: ['pense déjà au prochain match.'], meneur: ['reprend tes mots devant le groupe.'], sensible: ['avait besoin de l’entendre.'] }, moyen: { '': ['t’écoute, une serviette sur la tête.', 'range ses affaires en silence.', 'boit une gorgée d’eau.', 'attend de rentrer chez lui.'] }, mal: { '': ['regarde le sol.', 'file sous la douche sans un mot.', 'secoue la tête.', 'soupire et range ses affaires.'], fier: ['prend tes mots pour lui.'], sensible: ['a du mal à cacher sa déception.'] } };
// Avis de l'adjoint. Quand il y a plusieurs phrases, MOTIF choisit celle qui colle à la situation.
const CONSEILS = {
  avant: { motiver: ['s’attend à un match serré. Donne-leur de l’énergie.', 'veut un départ fort. Donne-leur de l’énergie.', 'croit à l’exploit. Donne-leur de l’énergie.', 'sait ce que {derby} représente. Donne-leur de l’énergie.'], calmer: ['sent le groupe tendu. Il faut les détendre.', 'trouve le groupe inquiet. Il faut les rassurer.', 'les sent impressionnés par l’adversaire. Il faut les détendre.'], exiger: ['craint qu’ils prennent ce match à la légère. Il faut être ferme.', 'attend plus que les derniers matchs. Il faut être ferme.'], feliciter: ['trouve le groupe lancé. Dis-leur que tu crois en eux.', 'veut leur donner confiance. Dis-leur que tu crois en eux.'] },
  mi: { motiver: ['pense qu’il faut les pousser pour la suite.'], calmer: ['les trouve nerveux. Il faut faire redescendre la pression.', 'les trouve trop pressés. Il faut garder ce résultat.'], exiger: ['pense qu’ils peuvent faire beaucoup mieux. Secoue-les.'], feliciter: ['trouve qu’ils jouent bien. Encourage-les à continuer.', 'trouve qu’ils jouent bien malgré le score. Encourage-les.'] },
  apres: { motiver: ['pense qu’il faut déjà les tourner vers le prochain match.'], calmer: ['conseille un message simple et mesuré.'], exiger: ['attendait mieux. Il faut le leur dire.'], feliciter: ['pense qu’ils méritent tes félicitations.', 'trouve qu’ils ont bien résisté. Il faut le leur dire.'] },
};
const MOTIF = {
  avant: { motiver: C => C.duel ? 3 : C.fav > 3 ? 1 : C.fav < -3 ? 2 : 0, calmer: C => C.moral < 58 ? 1 : C.fav < -1 ? 2 : 0, exiger: C => C.fav > 1 ? 0 : 1, feliciter: C => C.points > .5 ? 0 : 1 },
  mi: { calmer: C => C.ecart > 0 ? 1 : 0, feliciter: C => C.ecart < 0 ? 1 : 0 }, apres: { feliciter: C => C.res > 0 ? 0 : 1 },
};
const borne = (x, a, b) => Math.max(a, Math.min(b, x)), un = x => Math.round(x * 10) / 10;
const famille = n => { const l = n.split(' '); if (l.length > 1 && /^(J[uú]nior|Jr\.?)$/.test(l[l.length - 1])) l.pop(); return l.length > 1 ? l.slice(1).join(' ') : l[0]; };
const sorte = r => r > .28 ? 'bien' : r < -.28 ? 'mal' : 'moyen', signe = r => r > .28 ? 1 : r < -.28 ? -1 : 0;

racine.Vestiaire = function (c, o) {
  const { club, champ, champs, ligueDe, effectif, joueur, moral, forme, blesse, force, fixe } = c, { G, bouger, statut, compter, noter, montant, dire, dis, med, nomComp } = o;
  const moyenne = (l, f) => l.length ? l.reduce((t, x) => t + f(x), 0) / l.length : 0, quand = etat => etat.saison * 1000 + etat.jour;
  const maj = t => t[0].toUpperCase() + t.slice(1), adjoint = (etat, cid) => G(etat, cid).staff.adjoint, ERREURS = [.3, .2, .12, .06, .02];

  /* ----- Groupe de l'équipe ----- */
  // l : messages, du plus ancien au plus récent. d : dernier envoi de chaque sorte. n : numéro du dernier message, vu : dernier lu.
  const espace = (etat, cid) => G(etat, cid).groupe ??= { n: 0, vu: 0, l: [], d: {} };
  const nouveaux = (etat, cid) => { const g = G(etat, cid)?.groupe; return g ? g.l.filter(m => m.n > g.vu).length : 0; };
  function ajouter(etat, cid, m) { const e = espace(etat, cid); m = { n: ++e.n, s: etat.saison, j: etat.jour, ...m }; e.l.push(m); if (e.l.length > 30) e.l.splice(0, e.l.length - 30); return m; }
  const chef = (etat, cid, sauf) => { const g = G(etat, cid), k = g.capitaine && g.capitaine !== sauf && joueur(etat, g.capitaine); return k && k.club === cid ? k : joueur(etat, dis().ordre(etat, cid).find(id => id !== sauf)); };
  // Un joueur écrit de lui-même, un autre lui répond.
  function poster(etat, cid, sujet, j, k) {
    const e = espace(etat, cid), x = fixe('vie' + sujet + cid + quand(etat) + e.n), [A, B] = VIE[sujet]; j ||= chef(etat, cid); if (!j) return; k ||= chef(etat, cid, j.id);
    const dits = new Set(e.l.slice(-8).flatMap(m => m.r.map(q => q[2]))), prendre = (L, y) => { const l = L.filter(t => !dits.has(t)), q = l.length ? l : L; return q[Math.floor(y * q.length)]; };
    const r = [[j.id, j.nom, prendre(A, x), 1]]; if (B.length && k) r.push([k.id, k.nom, prendre(B, x * 97 % 1), 1]); ajouter(etat, cid, { r }); e.vie = quand(etat);
  }
  const preparer = (etat, cid) => { if (G(etat, cid) && !G(etat, cid).groupe) poster(etat, cid, 'bienvenue'); };

  // Où en est l'équipe : m va de -2 (mauvaise période) à 2 (excellente période).
  function etatDuGroupe(etat, cid) {
    const S = dis().situation(etat, cid), l = effectif(etat, cid), n = S.l.length, tete = l.filter(j => !blesse(etat, j.id)).sort((a, b) => b.note - a.note).slice(0, 16), d = S.joues >= 6 ? borne(S.objectif - S.place, -6, 6) : 0, x = o.prochain(etat, cid), adv = x && (x.ligne[0] === cid ? x.ligne[1] : x.ligne[0]), mo = moyenne(l, j => moral(etat, j.id));
    const m = n < 3 ? 0 : Math.round(borne((S.points / (3 * n) - .5) * 4.2 + d * .15, -2, 2)), dur = x && x.jour - etat.jour <= 7 && (x.options?.eliminatoire || force(etat, adv) > force(etat, cid) + 2);
    return { ...S, n, m, moral: mo, forme: moyenne(tete, j => forme(etat, j.id)), cohesion: G(etat, cid).cohesion, perdu: S.l[n - 1] === -1, retard: S.joues >= 6 ? Math.max(0, S.place - S.objectif) : 0, pression: borne((m < 0 ? -m * .32 : 0) + (mo < 60 ? .35 : mo < 66 ? .15 : 0) + (dur ? .3 : 0), 0, 1) };
  }
  const las = S => S.forme < 72 ? .5 : S.forme < 80 ? .25 : 0, rep = S => S.forme < 72 ? .9 : S.forme < 80 ? .65 : S.forme < 88 ? .3 : -.25;
  // Accueil moyen de chaque message, avant les goûts de chacun : [valeur, ton, poids du ton].
  const ACCUEIL = {
    fier: S => [[-.9, -.45, .1, .6, .9][S.m + 2], 'feliciter', .5], continuer: S => [[-.45, -.1, .3, .5, .45][S.m + 2], 'feliciter', .15], encore: S => [[.3, .25, .05, -.15, -.3][S.m + 2], 'exiger', .4],
    croire: S => [[.6, .55, .25, -.05, -.25][S.m + 2] - las(S) * .5, 'motiver', .5], seances: S => [[.4, .35, .15, -.1, -.3][S.m + 2] - las(S), 'exiger', .4], colere: S => [[.4, .3, -.25, -.6, -.9][S.m + 2] - las(S) * .5, 'exiger', .7],
    moi: S => [-.25 + S.pression * 1.2, 'calmer', .5], match: S => [.05 + S.pression * .6, 'calmer', .3], plaisir: S => [-.1 + S.pression * .9, 'calmer', .5],
    repas: S => [.5, 'feliciter', .2], vert: S => [.35 + (S.m < 0 ? .25 : 0), 'motiver', .2], tous: S => [rep(S), 'calmer', .3], fatigues: S => [rep(S) - .05, 'calmer', .3],
  };
  const perso = j => dis().personnalite(j), gout = (j, ton, poids) => (GOUTS[ton][perso(j)] || 0) * poids;
  const reaction = (etat, cid, j, S, cle, graine) => { const [v, ton, p] = ACCUEIL[cle](S); return v + gout(j, ton, p) + (G(etat, cid).lien?.[j.id] || 0) * .04 + (fixe(graine + j.id) - .5) * .5; };

  /* ----- Ce qu'on peut écrire aujourd'hui ----- */
  const attente = (etat, cid, k) => { const d = espace(etat, cid).d[k]; return d === undefined ? 0 : Math.max(0, TYPES[k][2] - (quand(etat) - d)); };
  function types(etat, cid) {
    const e = espace(etat, cid), jour = e.d.jour === quand(etat);
    return Object.entries(TYPES).map(([k, [nom, icone]]) => { const n = attente(etat, cid, k); return { k, nom, icone, ok: !n && (k === 'priorite' || !jour), raison: n ? `Dans ${n} jour${n > 1 ? 's' : ''}` : k !== 'priorite' && jour ? 'Demain' : '' }; });
  }
  const PRIX = { repas: (etat, cid) => Math.max(3, Math.round(o.budgetType(etat, cid) * .00008)), vert: (etat, cid) => Math.max(15, Math.round(o.budgetType(etat, cid) * .0006 / 5) * 5) };
  const choix = (etat, cid, k) => MESSAGES[k].map(([cle, t, s]) => ({ cle, t, s, prix: PRIX[cle] ? PRIX[cle](etat, cid) : 0 }));

  /* ----- Avis de l'adjoint : plus il est bon, moins il se trompe ----- */
  const seTrompe = (etat, cid, x) => fixe('erreur' + x + quand(etat) + cid) < ERREURS[adjoint(etat, cid).niv - 1];
  function avis(etat, cid, k) {
    const S = etatDuGroupe(etat, cid), a = adjoint(etat, cid), f = Math.round(S.forme);
    const t = {
      feliciter: () => S.n < 3 ? 'conseille d’attendre les premiers résultats.' : S.m > 0 ? `pense que ${S.serie}, ça mérite un mot.` : S.m ? 'conseille d’attendre de meilleurs résultats.' : 'trouve l’équipe correcte. Un mot simple suffit.',
      effort: () => S.forme < 78 ? `trouve le groupe fatigué : ${f} % de condition en moyenne. C’est risqué maintenant.` : S.m < 0 ? 'pense que le groupe peut réagir, et qu’il l’attend même un peu.' : S.m ? 'rappelle que les résultats sont bons. N’en demande pas trop.' : 'pense qu’un peu plus d’intensité peut rapporter des points.',
      calmer: () => S.pression > .5 ? 'sent le groupe tendu. Tes mots peuvent le libérer.' : S.pression > .2 ? 'sent un peu de nervosité.' : 'trouve le groupe détendu. Ce message ne changera pas grand-chose.',
      souder: () => S.cohesion < 50 ? 'trouve que le groupe manque de liens. C’est le bon moment.' : S.cohesion < 66 ? 'pense qu’un moment ensemble fait toujours du bien.' : 'trouve le groupe déjà bien soudé.',
      repos: () => S.forme < 78 ? `voit des jambes lourdes : ${f} % de condition en moyenne.` : S.forme < 88 ? 'pense qu’un jour de repos peut aider avant le prochain match.' : 'trouve le groupe en forme. Ce repos n’est pas nécessaire.',
    }[k]();
    const l = MESSAGES[k].map(x => x[0]).sort((x, y) => ACCUEIL[y](S)[0] - ACCUEIL[x](S)[0]); return { nom: a.nom, t, cle: l[seTrompe(etat, cid, k) ? 1 : 0] };
  }
  function conseil(etat, cid) {
    const S = etatDuGroupe(etat, cid), a = adjoint(etat, cid), ok = new Set(types(etat, cid).filter(x => x.ok).map(x => x.k)), l = [];
    if (S.forme < 78) l.push(['repos', `Les jambes sont lourdes : ${Math.round(S.forme)} % de condition en moyenne. Un jour de repos ferait du bien.`]);
    if (S.pression > .5) l.push(['calmer', 'Le groupe est tendu. Quelques mots calmes l’aideraient.']);
    if (S.m < 0 && S.moral >= 60) l.push(['effort', `On reste sur ${S.serie}. Il faut demander une réaction.`]);
    if (S.m > 0) l.push(['feliciter', `On reste sur ${S.serie}. Les joueurs attendent un mot de toi.`]);
    if (S.cohesion < 52) l.push(['souder', 'Le groupe manque de liens. Un moment ensemble serait utile.']);
    if (!G(etat, cid).cap && priorites(etat, cid).length > 1) l.push(['priorite', 'On joue plusieurs compétitions. Dis au groupe ce qui compte le plus.']);
    const x = l.find(x => ok.has(x[0])); return { nom: a.nom, t: x ? x[1] : 'Rien d’urgent à dire au groupe aujourd’hui.', k: x?.[0] || '' };
  }

  /* ----- Envoyer un message ----- */
  // Phrase jamais dite dans ce message, et si possible absente des derniers. null : il ne reste rien à dire.
  function choisirReponse(l, x, S, avant, ici) { const ok = l.filter(t => typeof t === 'string' || t[1](S)).map(t => typeof t === 'string' ? t : t[0]).filter(t => !ici.has(t)), f = ok.filter(t => !avant.has(t)), q = f.length ? f : ok; return q.length ? q[Math.floor(x * q.length)] : null; }
  // Qui répond : un cadre d'abord, puis deux ou trois autres, avec au moins une voix différente s'il y en a.
  function voix(etat, cid, R, graine, textes, S) {
    const l = effectif(etat, cid).filter(j => R[j.id] !== undefined), h = j => fixe('voix' + graine + j.id), cadres = dis().ordre(etat, cid).slice(0, 7), un1 = l.filter(j => cadres.includes(j.id)).sort((a, b) => h(b) - h(a))[0] || l[0], reste = l.filter(j => j !== un1).sort((a, b) => h(b) - h(a)), n = 3 + (fixe('nb' + graine) < .5 ? 1 : 0), q = [un1, ...reste.slice(0, n - 1)];
    for (const s of ['mal', 'bien']) if (l.filter(j => sorte(R[j.id]) === s).length >= l.length * .15 && !q.some(j => sorte(R[j.id]) === s)) q[q.length - 1] = reste.slice(n - 1).find(j => sorte(R[j.id]) === s) || q[q.length - 1];
    const avant = new Set(espace(etat, cid).l.slice(-3).flatMap(m => m.r.map(x => x[2]))), ici = new Set(); return q.map(j => { const t = choisirReponse(textes[sorte(R[j.id])], h(j) * 53 % 1, S, avant, ici); ici.add(t); return [j.id, j.nom, t, signe(R[j.id])]; }).filter(x => x[2]);
  }
  const direMoral = d => [d > .5 ? 1 : d < -.5 ? -1 : 0, `Le moral du groupe ${d >= 2 ? 'monte nettement' : d > .5 ? 'monte un peu' : d >= -.5 ? 'ne bouge pas' : d > -2 ? 'baisse un peu' : 'baisse nettement'}.`];
  // Applique une variation de moral à chacun et renvoie la moyenne.
  function remuer(etat, cid, R, k, l = effectif(etat, cid)) { let t = 0; for (const j of l) { const d = (R[j.id] || 0) * k; if (d) bouger(etat, j.id, d); t += d; } return t / (l.length || 1); }
  function ecrire(etat, cid, k, cle) {
    const T = MESSAGES[k]?.find(x => x[0] === cle), ty = types(etat, cid).find(x => x.k === k); if (!T || !ty?.ok) return { erreur: 'Attends un peu avant d’envoyer ce message.' };
    const g = G(etat, cid), e = espace(etat, cid), S = { ...etatDuGroupe(etat, cid), c: cle }, prix = PRIX[cle] ? PRIX[cle](etat, cid) : 0; if (prix > g.solde) return { erreur: `Il faut ${montant(prix)} dans les caisses du club.` };
    // Le même message répété perd de son effet.
    const deja = e.l.filter(m => m.k === k && quand(etat) - (m.s * 1000 + m.j) < 45).length, f = [1, .6, .35, .2][Math.min(3, deja)], graine = k + cle + quand(etat) + cid, R = {}, l = effectif(etat, cid), ef = [];
    for (const j of l) R[j.id] = reaction(etat, cid, j, S, cle, graine) - (deja ? .12 * deja : 0);
    const r = moyenne(l, j => R[j.id]), d = remuer(etat, cid, R, ({ feliciter: 3.2, effort: r < 0 ? 2.5 : 1, calmer: 3, souder: 2, repos: 1.5 })[k] * f), coh = v => { const a = Math.round(g.cohesion); g.cohesion = borne(g.cohesion + v, 10, 100); const b = Math.round(g.cohesion); if (a !== b) ef.push([Math.sign(b - a), `Cohésion du groupe : ${a} → ${b} %.`]); };
    ef.push(direMoral(d)); if (deja) ef.push([0, 'Tu as déjà écrit la même chose il y a peu : l’effet est plus faible.']);
    if (k === 'effort') {
      const v = { croire: .11, seances: .18, colere: .15 }[cle] * f; let oui = 0; const t = o.maintenant(etat) + 6, E = g.elan ??= {};
      for (const j of l) { const x = R[j.id] > -.1 ? v * borne(.6 + R[j.id] * .7, .3, 1.2) : -.06; if (x > 0) oui++; E[j.id] = [Math.round(x * 100) / 100, t]; }
      ef.push([oui > l.length / 2 ? 1 : -1, oui > l.length / 2 ? `${oui} joueurs sur ${l.length} s’entraînent plus dur pendant environ quatre semaines.` : `Seulement ${oui} joueurs sur ${l.length} te suivent à l’entraînement.`]);
      if (cle === 'seances') { for (const j of l) etat.forme[j.id] = Math.max(25, forme(etat, j.id) - 4); ef.push([-1, 'Condition : −4 % pour tout le monde.']); }
    } else if (k === 'calmer' && cle === 'moi') { g.confiance = borne(g.confiance - 1, 0, 100); const L = g.lien ??= {}; for (const j of l) if (R[j.id] > .2) L[j.id] = un(borne((L[j.id] || 0) + .3, -10, 10)); if (r > .15) ef.push([1, 'Les joueurs te font un peu plus confiance.']); }
    else if (k === 'souder') { compter(etat, cid, 'Vie du groupe', -prix); noter(etat, cid, cle === 'repas' ? 'Repas d’équipe' : 'Deux jours au vert', -prix); coh((cle === 'repas' ? 4 : 7) * f * borne(.7 + r * .6, .4, 1.2)); ef.push([0, `Le club paie ${montant(prix)}.`]); }
    else if (k === 'repos') {
      const q = cle === 'tous' ? l : l.slice().sort((a, b) => forme(etat, a.id) - forme(etat, b.id)).slice(0, 11), v = cle === 'tous' ? 7 : 12; for (const j of q) { const n = forme(etat, j.id) + v; if (n >= 100) delete etat.forme[j.id]; else etat.forme[j.id] = n; }
      ef.push([1, cle === 'tous' ? `Condition : +${v} % pour tout le monde.` : `Condition : +${v} % pour les onze plus fatigués.`]); const F = etat.compos[cid]?.formation || '4-3-3'; if (cle === 'tous' && g.fam[F]) { g.fam[F] = Math.max(5, un(g.fam[F] - 1.5)); ef.push([-1, 'Une séance en moins : le plan de jeu avance un peu moins vite.']); }
    }
    e.d[k] = e.d.jour = quand(etat); const m = ajouter(etat, cid, { k, t: T[1], r: voix(etat, cid, R, graine, REPONSES[k === 'souder' ? cle : k], S), e: ef }); e.vu = e.n; return m;
  }

  /* ----- Priorité de la saison ----- */
  const estBarrage = k => String(k || '').startsWith(racine.Moteur.BARRAGE), genre = k => champ(k) || estBarrage(k) ? 'champ' : c.defCoupe(k) ? 'coupe' : 'europe', la = k => 'la ' + nomComp(k);
  // 1 : encore en course, 2 : gagnée, 0 : éliminé ou pas engagé.
  function enCourse(etat, cid, k) {
    if (champ(k)) return ligueDe(etat, cid) === k && !etat.termine ? 1 : 0;
    const n = etat.nationales?.[k], e = etat.coupes?.[k], x = n || e; if (!x) return 0; if (x.vainqueur) return x.vainqueur === cid ? 2 : 0; const t = x.tours[x.tours.length - 1];
    if (n) return t.some(m => (m[0] === cid || m[1] === cid) && (m[2] === null || gagnant(m) === cid)) ? 1 : 0;
    if (!e.clubs.includes(cid)) return 0; if (!t) return 1; return t.some(d => d.m[0].slice(0, 2).includes(cid)) || x.tours.length === 1 && c.classementCoupe(e).findIndex(y => y.club === cid) < 8 ? 1 : 0;
  }
  const gagnant = ([a, b, x, y, t]) => x > y || x === y && t && t[0] > t[1] ? a : b;
  const priorites = (etat, cid) => [ligueDe(etat, cid), ...Object.keys(etat.nationales || {}), ...Object.keys(etat.coupes || {})].filter(k => enCourse(etat, cid, k) === 1).map(k => ({ k, nom: nomComp(k), genre: genre(k), avis: avisCap(etat, cid, k) }));
  function avisCap(etat, cid, k) {
    const S = dis().situation(etat, cid), q = genre(k);
    if (q === 'champ') return S.joues < 4 ? 'La saison est longue. C’est la voie la plus sûre pour tenir l’objectif.' : S.place > S.objectif ? `On est ${S.rang} et la direction attend ${S.but}. Il nous faut des points.` : S.place <= 2 && S.joues > 9 ? 'Le titre est possible. Chaque match compte.' : `On est ${S.rang}, dans les temps. On peut aussi viser une coupe.`;
    if (q === 'coupe') { const n = etat.nationales[k], r = 6 - (c.defCoupe(k).debut + n.tours.length - 1); return r === 1 ? 'On est en finale : il faut y aller à fond.' : r === 2 ? 'On est en demi-finale. Le trophée est tout près.' : `Encore ${r} matchs à gagner. C’est le chemin le plus court vers un trophée.`; }
    const l = etat.coupes[k].clubs, i = l.filter(x => force(etat, x) > force(etat, cid)).length; return i < 6 ? 'On fait partie des favoris. On peut aller au bout.' : i < 16 ? 'On a le niveau pour passer la phase de ligue.' : 'Le niveau est très haut pour nous. Ce serait un exploit.';
  }
  const phraseCap = (k, f) => !k ? 'On joue toutes les compétitions à fond.' : f === 2 ? `On met tout sur ${la(k)} !` : `${maj(la(k))} d’abord, sans lâcher le reste.`;
  // Force ajoutée ou retirée pour un match de la compétition comp.
  // Un barrage prolonge le championnat : la priorité donnée au championnat y compte aussi.
  const effetCap = (k, f, comp) => { const e = CAPS[genre(k)]; return (k === comp || estBarrage(comp) && genre(k) === 'champ' ? e[0] : e[1]) * (f === 2 ? 1 : .5); };
  // Sans autre compétition en cours, la priorité ne change plus rien : tout le monde est déjà concentré sur la même chose.
  const bonus = (etat, cid, comp) => { const p = comp && G(etat, cid)?.cap; return p && (p.k !== ligueDe(etat, cid) || priorites(etat, cid).length > 1) ? effetCap(p.k, p.f, comp) : 0; };
  // Ce que change une priorité, dit simplement.
  function resumeCap(k, f) { const mot = v => Math.abs(v) >= .9 ? 'beaucoup plus' : Math.abs(v) >= .4 ? 'plus' : 'un peu plus', x = effetCap(k, f, k), y = effetCap(k, f, ''); return [[1, `En ${nomComp(k)}, l’équipe est ${mot(x)} motivée.`], [-1, `Ailleurs, elle l’est ${Math.abs(y) >= .5 ? 'moins' : 'un peu moins'}.`]]; }
  function fixerCap(etat, cid, k, f) {
    const g = G(etat, cid), e = espace(etat, cid); if (attente(etat, cid, 'priorite')) return { erreur: `Le groupe vient de recevoir ta priorité. Attends encore ${attente(etat, cid, 'priorite')} jours.` }; if (k && enCourse(etat, cid, k) !== 1 || !k && !g.cap) return { erreur: 'Cette compétition n’est plus possible.' }; if (k && priorites(etat, cid).length < 2) return { erreur: 'Il ne reste qu’une compétition : tout le groupe est déjà concentré dessus.' };
    const S = etatDuGroupe(etat, cid), q = k ? genre(k) : 'tout', p = f === 2 ? 1 : .5, l = effectif(etat, cid), R = {}, graine = 'cap' + k + quand(etat) + cid, ef = [], n = c.membres(etat, ligueDe(etat, cid)).length, danger = S.joues >= 8 && S.place >= n - 3, faible = q === 'europe' && etat.coupes[k].clubs.filter(x => force(etat, x) > force(etat, cid)).length >= 16;
    for (const j of l) { const s = statut(etat, j), a = perso(j); R[j.id] = ({ champ: .2 + (S.retard ? .3 : 0) + ({ professionnel: .3, meneur: .2, ambitieux: -.15 }[a] || 0), coupe: .3 - (S.retard > 2 ? .4 : 0) + (['Rotation', 'Remplaçant', 'Espoir'].includes(s) ? .2 : 0) + ({ ambitieux: .15, professionnel: -.2 }[a] || 0), europe: .3 - (S.retard > 2 ? .35 : 0) - (faible ? .3 : 0) + ({ ambitieux: .45, fier: .3, professionnel: -.15 }[a] || 0), tout: .2 })[q] + (fixe(graine + j.id) - .5) * .6; }
    if (k) { ef.push(...resumeCap(k, f)); g.cap = { k, f: f === 2 ? 2 : 1, n: etat.coupes?.[k]?.tours.length || 0 }; } else { delete g.cap; ef.push([0, 'L’équipe a la même motivation dans toutes les compétitions.']); }
    ef.push(direMoral(remuer(etat, cid, R, 1.6)));
    const dir = q === 'champ' ? S.retard ? [2, 'La direction approuve : le classement passe avant tout.'] : [.5, 'La direction est d’accord avec ce choix.'] : q === 'tout' ? [.5, 'La direction préfère ce choix équilibré.'] : S.retard > 2 ? [-4, 'La direction s’inquiète : le championnat ne va pas assez bien pour ça.'] : q === 'coupe' ? [0, 'La direction accepte, si l’objectif du championnat est tenu.'] : [1.5, 'La direction pense déjà aux primes européennes.'];
    const sup = q === 'champ' ? S.retard ? [1, 'Les supporters sont d’accord : il faut remonter.'] : priorites(etat, cid).some(x => x.k !== k) ? [-.8, 'Certains supporters auraient préféré viser une coupe.'] : [0, ''] : q === 'tout' ? [0, ''] : danger ? [-3, 'Les supporters ont peur pour le championnat.'] : [2, q === 'coupe' ? 'Les supporters rêvent déjà d’une finale.' : 'Les supporters rêvent de grandes soirées européennes.'];
    g.confiance = borne(g.confiance + dir[0] * p, 0, 100); g.supporters = borne(g.supporters + sup[0] * p, 0, 100); ef.push([dir[0] > .5 ? 1 : Math.sign(Math.min(0, dir[0])), dir[1]]); if (sup[1]) ef.push([Math.sign(sup[0]), sup[1]]);
    e.d.priorite = quand(etat); const m = ajouter(etat, cid, { k: 'priorite', c: k, t: phraseCap(k, f), r: voix(etat, cid, R, graine, REPONSES[q], S), e: ef }); e.vu = e.n;
    if (k && med()) { med().publier(etat, cid, sup[0] < 0 ? 'capmal' : 'capbon', { c: la(k) }); if (dir[0] < 0 && sup[0] >= 0) med().publier(etat, cid, 'capmal', { c: la(k) }); }
    return m;
  }
  // Fin d'un tour dans une coupe : le groupe réagit plus fort si c'était la priorité.
  function tour(etat, cid, k, ok, finale) {
    const g = G(etat, cid), cap = g.cap?.k === k, l = effectif(etat, cid);
    if (ok && finale) { if (cap) { for (const j of l) bouger(etat, j.id, 6); delete g.cap; } return poster(etat, cid, 'coupe'); }
    if (!cap) return; if (ok) { for (const j of l) bouger(etat, j.id, 1.5); return poster(etat, cid, 'tour'); }
    for (const j of l) bouger(etat, j.id, -3.5 * (g.cap.f === 2 ? 1 : .6)); g.confiance = borne(g.confiance - (g.cap.f === 2 ? 2 : 1), 0, 100); delete g.cap; delete espace(etat, cid).d.priorite; poster(etat, cid, 'dehors');
    dire(etat, cid, 'vestiaire', 'Éliminés de votre priorité', `Le groupe avait mis ses forces sur ${la(k)}. Le moral baisse. Tu peux donner une nouvelle priorité à l’équipe.`, { page: 'equipe' });
  }

  /* ----- Vie du groupe ----- */
  // Le lendemain des matchs : suite de la priorité européenne (les coupes nationales passent par tour), puis titre de champion.
  function evenements(etat, cid) {
    const g = G(etat, cid), k = g.cap?.k; if (etat.termine && c.classement(etat, ligueDe(etat, cid))[0].club === cid) poster(etat, cid, 'titre');
    for (const x of Object.keys(etat.coupes || {})) if (x !== k && etat.termine && etat.coupes[x].vainqueur === cid) poster(etat, cid, 'coupe');
    if (!k || champ(k) || c.defCoupe(k)) return; const s = enCourse(etat, cid, k), n = etat.coupes[k].tours.length; if (s !== 1) return tour(etat, cid, k, s === 2, s === 2); if (n > g.cap.n) { g.cap.n = n; tour(etat, cid, k, true); }
  }
  function apresMatch(etat, cid, m, cp, notes) {
    const g = G(etat, cid), adv = cp === m.dom ? m.ext : m.dom, e = cp.buts - adv.buts, S = g.serie || [], suite = (v, n) => S.length >= n && S.slice(-n).every(x => x === v) && S[S.length - n - 1] !== v, vie = espace(etat, cid).vie ?? -999, haut = [...cp.onze, ...cp.sortis].filter(id => notes[id]).sort((a, b) => notes[b] - notes[a])[0], duel = o.rivalite?.(cid, adv.club), r = Math.sign(e) || (m.tab ? Math.sign(m.tab[0] - m.tab[1]) * (cp === m.dom ? 1 : -1) : 0);
    if (duel?.f > 1 && r) return poster(etat, cid, r > 0 ? 'derbyg' : 'derbyp');
    if (suite(1, 4)) return poster(etat, cid, 'serie'); if (suite(-1, 3)) return poster(etat, cid, 'chute');
    if (quand(etat) - vie < 5) return; if (e >= 4) poster(etat, cid, 'large', haut && joueur(etat, haut)); else if (e <= -4) poster(etat, cid, 'lourde');
  }
  const arrivee = (etat, cid, id) => { const j = joueur(etat, id); if (j && G(etat, cid)?.groupe) poster(etat, cid, 'arrive', j); };
  const depart = (etat, cid, j) => { if (G(etat, cid)?.groupe) poster(etat, cid, 'part', j); };
  const promu = (etat, cid, j) => { if (G(etat, cid)?.groupe) poster(etat, cid, 'promu', j); };
  function nouvelleSaison(etat, cid) { const g = G(etat, cid); delete g.cap; if (g.groupe) g.groupe.d = {}; preparer(etat, cid); }

  /* ----- Causeries ----- */
  const SEUIL = { avant: .45, mi: .45, cri: .45, apres: .4 };
  // Tout ce qui compte au moment de parler. s : intérêt de chaque ton, de 0 à 1.
  function contexte(etat, m, cote, moment) {
    const cp = m[cote], adv = m[cote === 'dom' ? 'ext' : 'dom'], cid = cp.club, g = G(etat, cid), chez = m.neutre ? 0 : cote === 'dom' ? 1 : -1, fav = force(etat, cid) + chez - force(etat, adv.club), ecart = cp.buts - adv.buts, S = g.serie || [], points = S.length >= 3 ? S.reduce((t, r) => t + (r > 0 ? 3 : r ? 0 : 1), 0) / (3 * S.length) : .5, onze = cp.onze.filter(Boolean), mo = moyenne(onze, id => moral(etat, id)), enjeu = m.neutre ? 3 : m.eliminatoire ? 2 : 0, cap = bonus(etat, cid, cp.comp), jeu = cp.xg - adv.xg, tab = m.tab ? Math.sign(m.tab[0] - m.tab[1]) * (cote === 'dom' ? 1 : -1) : 0, res = Math.sign(ecart) || tab, chute = S.length >= 3 && S.slice(-3).every(r => r < 0);
    let s;
    if (moment === 'avant') s = { motiver: .55 + (Math.abs(fav) <= 3 ? .35 : 0) + (cap < 0 ? .15 : 0) - (enjeu > 1 ? .1 : 0), calmer: .2 + (fav < -3 ? .6 : fav < -1 ? .25 : 0) + (mo < 58 ? .45 : 0) + (enjeu > 1 ? .3 : 0) - (fav > 3 ? .45 : 0), exiger: .2 + (fav > 3 ? .62 : fav > 1 ? .3 : 0) + (points < .34 && mo >= 58 ? .3 : 0) - (mo < 55 ? .5 : 0) - (fav < -3 ? .5 : 0), feliciter: .25 + (points > .66 ? .68 : points > .5 ? .25 : -.2) + (mo < 58 ? .1 : 0) - (fav > 6 ? .3 : 0) };
    else if (moment !== 'apres') s = ecart >= 2 ? { calmer: .82, feliciter: .75, motiver: .45, exiger: .35 } : ecart === 1 ? fav < -2 ? { calmer: .88, feliciter: .7, motiver: .55, exiger: 0 } : { feliciter: .8, motiver: .65, calmer: .55, exiger: .25 } : ecart === 0 ? fav > 2 ? { exiger: .8, motiver: .7, calmer: .5, feliciter: jeu > .4 ? .45 : 0 } : fav < -2 ? { feliciter: .85, calmer: .6, motiver: .6, exiger: -.1 } : { motiver: .85, calmer: .5, exiger: .3, feliciter: .3 + (jeu > .3 ? .3 : 0) } : ecart === -1 ? fav > 0 ? { exiger: .85, motiver: .7, calmer: .35, feliciter: jeu > .4 ? .3 : -.3 } : { motiver: .85, calmer: .6, exiger: .15, feliciter: jeu > .2 ? .5 : 0 } : { motiver: .75, calmer: mo < 62 ? .85 : .6, exiger: fav > 0 ? .65 : .25, feliciter: -.6 };
    else s = res > 0 ? { feliciter: fav > 4 && ecart < 2 ? .5 : .9, calmer: fav > 4 && ecart < 2 ? .7 : .5, motiver: .55, exiger: fav > 4 && ecart < 2 ? .25 : -.4 } : res === 0 ? fav > 2 ? { exiger: .6, motiver: .7, calmer: .45, feliciter: -.15 } : { feliciter: fav < -2 ? .9 : .4, calmer: .6, motiver: .6, exiger: fav < -2 ? -.3 : .15 } : { motiver: .75, calmer: chute ? .85 : .6, exiger: fav > 1 && !chute ? .75 : -.15, feliciter: fav < -4 && ecart > -2 ? .6 : -.5 };
    const duel = o.rivalite?.(cid, adv.club) || null; if (duel && moment === 'avant') { s.motiver += .06 * duel.f; s.calmer += .04 * duel.f; }
    return { cid, adv: adv.club, duel, fav, ecart, res, moral: mo, points, serie: S, enjeu, cap, s, moment };
  }
  const presents = (etat, m, cote, moment) => { const cp = m[cote], l = moment === 'apres' ? [...cp.onze, ...cp.sortis, ...cp.exclus] : cp.onze; return [...new Set(l.filter(Boolean))].map(id => joueur(etat, id)).filter(Boolean); };
  const grain = (etat, m, cote, moment) => moment + quand(etat) + m[cote].club + (moment === 'cri' ? m.minute : '');
  const avisDe = (etat, C, j, ton, g) => (C.s[ton] - SEUIL[C.moment]) * 1.25 + gout(j, ton, .6) + (G(etat, C.cid).lien?.[j.id] || 0) * .04 + (fixe(ton + g + j.id) - .5) * .6;
  const nommer = (t, C) => C.duel ? t.replace('{derby}', C.duel.le).replace('{Derby}', C.duel.Le) : t;
  const phrase = (C, ton, g) => { const cle = C.moment === 'avant' ? C.enjeu === 3 ? 'finale' : C.duel ? 'derby' : 'avant' : C.moment === 'cri' ? 'cri' : C.moment === 'mi' ? C.ecart > 0 ? 'devant' : C.ecart ? 'derriere' : 'egal' : C.res > 0 ? 'victoire' : C.res ? 'defaite' : 'nul', l = PHRASES[cle][ton]; return nommer(l[Math.floor(fixe('mots' + ton + g) * l.length)], C); };
  // Ce que l'interface montre avant de parler : les joueurs, les phrases possibles et l'avis de l'adjoint.
  function preparerCauserie(etat, m, cote, moment) {
    const q = moment === 'cri' ? 'mi' : moment, C = contexte(etat, m, cote, moment), g = grain(etat, m, cote, moment), P = presents(etat, m, cote, moment), a = adjoint(etat, C.cid), note = t => moyenne(P, j => avisDe(etat, C, j, t, g)), l = ORDRE.slice().sort((x, y) => note(y) - note(x)), t = l[fixe('erreur' + g) < ERREURS[a.niv - 1] ? 1 : 0];
    return { ...C, joueurs: P, adjoint: { nom: a.nom, t: nommer(CONSEILS[q][t][MOTIF[q][t]?.(C) || 0], C), ton: t }, choix: ORDRE.map(k => ({ ton: k, nom: NOMS_TONS[k], sens: SENS[k], t: phrase(C, k, g) })) };
  }
  // ton : le tien, ou celui de l'adjoint s'il parle à ta place, avec un effet plus faible.
  function parler(etat, m, cote, moment, ton, parAdjoint) {
    const p = preparerCauserie(etat, m, cote, moment), C = p, g = grain(etat, m, cote, moment), k = parAdjoint ? p.adjoint.ton : ton; if (!GOUTS[k]) return null;
    const R = {}; for (const j of p.joueurs) R[j.id] = avisDe(etat, C, j, k, g) * (parAdjoint ? .6 : 1); const r = moyenne(p.joueurs, j => R[j.id]), gc = G(etat, C.cid), ef = [];
    if (moment === 'apres') {
      const l = effectif(etat, C.cid), banc = l.filter(j => R[j.id] === undefined), d = remuer(etat, C.cid, R, .9, p.joueurs); for (const j of banc) bouger(etat, j.id, r * .3); gc.cohesion = borne(gc.cohesion + r * .8, 10, 100);
      ef.push([d > .15 ? 1 : d < -.15 ? -1 : 0, d > .45 ? 'Le moral des joueurs monte.' : d > .15 ? 'Le moral des joueurs monte un peu.' : d >= -.15 ? 'Le moral des joueurs ne bouge pas.' : d > -.45 ? 'Le moral des joueurs baisse un peu.' : 'Le moral des joueurs baisse.']);
    } else {
      const b = borne(r * 1.5 * (moment === 'cri' ? .6 : 1) + .05, -1, 1.5), cp = m[cote]; c.regler(etat, m, cote, borne((moment === 'avant' ? 0 : cp.bonus) + b, -1.3, 1.8)); const ou = moment === 'avant' ? 'au coup d’envoi' : moment === 'mi' ? 'en seconde période' : 'pour la suite';
      ef.push(b > .7 ? [1, `L’équipe est plus forte ${ou}.`] : b > .2 ? [1, `L’équipe est un peu plus forte ${ou}.`] : b > -.25 ? [0, 'Aucun effet sur le match.'] : [-1, `L’équipe est moins sûre d’elle ${ou}.`]);
    }
    // Trois joueurs sont décrits : le plus touché, le moins convaincu et un cadre.
    const tri = p.joueurs.slice().sort((a, b) => R[b.id] - R[a.id]), cadre = chef(etat, C.cid)?.id, a = tri[0], z = tri[tri.length - 1], milieu = tri.filter(j => j !== a && j !== z), l = [a, z, milieu.find(j => j.id === cadre) || milieu[Math.floor(milieu.length / 2)]].filter((j, i, t) => j && t.indexOf(j) === i), D = moment === 'apres' ? APRES : GESTES, pris = new Set();
    const lignes = l.map(j => { const s = sorte(R[j.id]), q = D[s], c0 = q[perso(j)] || [], tous = [...c0, ...q['']].filter(t => !pris.has(t)), t = c0.length && fixe('geste' + g + j.id) < .6 && !pris.has(c0[0]) ? c0[0] : tous[Math.floor(fixe('g' + g + j.id) * tous.length)]; pris.add(t); return { id: j.id, nom: famille(j.nom), t, s: signe(R[j.id]) }; });
    return { ton: k, phrase: phrase(C, k, g), par: parAdjoint ? p.adjoint.nom : '', texte: r > .42 ? 'Le groupe réagit très bien.' : r > .12 ? 'Le message passe bien.' : r > -.2 ? 'Peu de réactions dans le vestiaire.' : 'Le message passe mal.', s: r > .12 ? 1 : r > -.2 ? 0 : -1, tetes: Object.fromEntries(p.joueurs.map(j => [j.id, signe(R[j.id])])), lignes, effets: ef };
  }
  // L'effet du discours d'avant-match retombe de moitié à la pause.
  function mitemps(etat, m) { for (const cote of ['dom', 'ext']) { const cp = m[cote]; if (G(etat, cp.club) && cp.bonus && !cp.demi) { cp.demi = 1; c.regler(etat, m, cote, cp.bonus * .5); } } }
  // Qui parle à l'équipe : moi (par défaut), adjoint ou non.
  const mode = (etat, cid) => G(etat, cid).causeries || 'moi';

  return { TYPES, espace, poster, nouveaux, preparer, types, choix, avis, conseil, ecrire, priorites, enCourse, phraseCap, resumeCap, effetCap, bonus, fixerCap, attente, tour, evenements, apresMatch, arrivee, depart, promu, nouvelleSaison, mitemps, preparerCauserie, parler, mode, etatDuGroupe };
};
Object.assign(racine.Vestiaire, { TYPES, MESSAGES, REPONSES, VIE, PHRASES, GESTES, APRES, CONSEILS, NOMS_TONS, CAPS });
})(typeof globalThis !== 'undefined' ? globalThis : window);
