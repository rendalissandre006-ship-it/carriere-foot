/* ============================================================
   DERBYS ET RIVALITÉS
   ============================================================
   Ce fichier se corrige avec un simple éditeur de texte (Bloc-notes).
   Une ligne = deux clubs rivaux. L'ordre des deux clubs n'a pas d'importance.

   force  3 = très grand match, 2 = grand match, 1 = petite rivalité.
          C'est un choix fait pour ce jeu, pas un classement officiel.
   genre  "ville" même ville, "region" même région, "pays" rivalité nationale
   nom    nom courant du match, ou null s'il n'en a pas de connu

   Seules des rivalités trouvées en ligne figurent ici. Un club sans rival connu n'en a pas.
   Vérifié le 28 décembre 2026 :
     https://en.wikipedia.org/wiki/Football_rivalries_in_France
     https://en.wikipedia.org/wiki/Choc_des_Olympiques
     https://en.wikipedia.org/wiki/Spanish_football_rivalries
     https://en.wikipedia.org/wiki/Football_derbies_in_Italy
     https://en.wikipedia.org/wiki/German_football_rivalries
     https://www.wikiwand.com/en/articles/List_of_association_football_rivalries_in_the_United_Kingdom
     et le site bundesliga.com pour les derbys du Rhin et du Bade-Wurtemberg
   ============================================================ */
globalThis.RIVAUX = [
  // France
  ["psg", "om", 3, "pays", "Le Classique"],
  ["rcl", "losc", 3, "region", "Derby du Nord"],
  ["ol", "om", 2, "pays", "Choc des Olympiques"],
  ["psg", "pfc", 2, "ville", "Derby de Paris"],
  ["asm", "ogcn", 2, "region", "Derby de la Côte d’Azur"],
  ["srfc", "fcl", 2, "region", "Derby breton"],
  ["srfc", "sb29", 2, "region", "Derby breton"],
  ["fcl", "sb29", 2, "region", "Derby breton"],
  ["aja", "estac", 2, "region", "Derby de la N77"],
  ["om", "ogcn", 1, "region", "Derby de la Méditerranée"],
  // France, Ligue 2 et rivaux des deux divisions
  ["ol", "asse", 3, "region", "Derby rhônalpin"],
  ["asnl", "fcm", 3, "region", "Derby lorrain"],
  ["asse", "fcn", 1, "pays", null],
  ["ol", "gf38", 1, "region", "Derby rhônalpin"],
  ["asse", "gf38", 1, "region", "Derby rhônalpin"],
  ["srfc", "fcn", 2, "region", "Derby breton"],
  ["srfc", "eag", 2, "region", "Derby breton"],
  ["fcl", "fcn", 2, "region", "Derby breton"],
  ["fcl", "eag", 2, "region", "Derby breton"],
  ["sb29", "fcn", 2, "region", "Derby breton"],
  ["sb29", "eag", 2, "region", "Derby breton"],
  ["fcn", "eag", 2, "region", "Derby breton"],
  ["sco", "fcn", 2, "region", "Derby de l’Ouest"],
  ["sco", "slmfc", 1, "region", "Derby de l’Anjou"],
  ["muc", "slmfc", 2, "region", "Derby du Maine"],
  ["estac", "sdr", 2, "region", "Derby de Champagne-Ardenne"],
  ["fcm", "rcsa", 2, "region", "Derby de l’Est"],
  ["usbco", "usld", 2, "region", "Derby de la Côte d’Opale"],
  ["pfc", "rsfc", 2, "ville", "Derby de Paris"],
  ["aja", "dfco", 1, "region", "Derby de Bourgogne"],
  // France, clubs croisés en Coupe de France
  ["ol", "n-fra-saint-etienne", 3, "region", "Derby rhônalpin"],
  ["srfc", "n-fra-fc-nantes", 2, "region", "Derby breton"],
  ["fcl", "n-fra-fc-nantes", 2, "region", "Derby breton"],
  ["sb29", "n-fra-fc-nantes", 2, "region", "Derby breton"],
  ["sco", "n-fra-fc-nantes", 2, "region", "Derby de l’Ouest"],
  ["rcl", "n-fra-valenciennes", 2, "region", "Derby du Nord"],
  ["losc", "n-fra-valenciennes", 2, "region", "Derby du Nord"],
  ["ogcn", "n-fra-as-cannes", 2, "region", "Derby des Alpes-Maritimes"],
  ["estac", "n-fra-stade-de-reims", 2, "region", "Derby de Champagne-Ardenne"],
  ["pfc", "n-fra-red-star", 2, "ville", "Derby de Paris"],
  ["hac", "n-fra-fc-rouen", 1, "region", "Derby normand"],
  ["n-fra-montpellier", "n-fra-nimes-olympique", 3, "region", "Derby du Languedoc"],
  // Angleterre
  ["ars", "tot", 3, "ville", "Derby du nord de Londres"],
  ["mci", "mun", 3, "ville", "Derby de Manchester"],
  ["liv", "eve", 3, "ville", "Derby de la Mersey"],
  ["liv", "mun", 3, "region", "Derby du Nord-Ouest"],
  ["new", "sun", 3, "region", "Derby Tyne-Wear"],
  ["lee", "mun", 2, "region", "Derby des Roses"],
  ["avl", "cov", 2, "region", "Derby des West Midlands"],
  ["bha", "cry", 2, "region", "Derby de la M23"],
  ["che", "ful", 2, "ville", "Derby de l’ouest de Londres"],
  ["bre", "che", 2, "ville", "Derby de l’ouest de Londres"],
  ["bre", "ful", 2, "ville", "Derby de l’ouest de Londres"],
  ["ars", "che", 2, "ville", null],
  ["che", "tot", 2, "ville", null],
  ["che", "lee", 2, "pays", null],
  // Angleterre, clubs croisés en coupe
  ["avl", "n-eng-birmingham-city", 3, "ville", "Second City derby"],
  ["ips", "n-eng-norwich-city", 3, "region", "Derby d’East Anglia"],
  ["sun", "n-eng-middlesbrough", 2, "region", "Derby Tees-Wear"],
  ["new", "n-eng-middlesbrough", 2, "region", "Derby Tyne-Tees"],
  ["bou", "n-eng-southampton", 2, "region", "Derby de la New Forest"],
  ["avl", "n-eng-west-bromwich-albion", 2, "region", null],
  ["avl", "n-eng-wolverhampton", 2, "region", null],
  ["che", "n-eng-west-ham", 2, "ville", null],
  ["tot", "n-eng-west-ham", 2, "ville", null],
  ["bre", "n-eng-watford", 1, "region", null],
  ["cry", "n-eng-watford", 1, "region", null],
  ["n-eng-west-bromwich-albion", "n-eng-wolverhampton", 3, "region", "Black Country derby"],
  // Espagne
  ["bar", "rma", 3, "pays", "Le Clasico"],
  ["rma", "atm", 3, "ville", "Derby de Madrid"],
  ["bet", "sev", 3, "ville", "Derby de Séville"],
  ["rso", "ath", 3, "region", "Derby basque"],
  ["cel", "dep", 3, "region", "Derby galicien"],
  ["bar", "esp", 2, "ville", "Derby de Barcelone"],
  ["lev", "val", 2, "ville", "Derby de Valence"],
  ["ath", "ala", 2, "region", "Derby basque"],
  ["rso", "ala", 2, "region", "Derby basque"],
  ["rac", "ath", 2, "region", "Derby du Cantabrique"],
  ["val", "vil", 2, "region", "Derby de la Communauté valencienne"],
  ["val", "elc", 1, "region", "Derby de la Communauté valencienne"],
  ["ath", "osa", 1, "region", null],
  ["rso", "osa", 1, "region", null],
  // Espagne, clubs croisés en coupe
  ["get", "n-esp-leganes", 2, "region", "Derby du sud de Madrid"],
  ["mal", "n-esp-granada", 2, "region", "Derby d’Andalousie orientale"],
  ["bar", "n-esp-girona", 2, "region", "Derby catalan"],
  ["esp", "n-esp-girona", 2, "region", "Derby catalan"],
  ["mal", "n-esp-almeria", 1, "region", null],
  ["ath", "n-esp-eibar", 1, "region", "Derby basque"],
  ["rso", "n-esp-eibar", 1, "region", "Derby basque"],
  ["ala", "n-esp-eibar", 1, "region", "Derby basque"],
  ["n-esp-real-oviedo", "n-esp-sporting-gijon", 3, "region", "Derby asturien"],
  ["n-esp-las-palmas", "n-esp-tenerife", 3, "region", "Derby des Canaries"],
  // Italie
  ["int", "mil", 3, "ville", "Derby della Madonnina"],
  ["laz", "rom", 3, "ville", "Derby de Rome"],
  ["juv", "tor", 3, "ville", "Derby de Turin"],
  ["int", "juv", 3, "pays", "Derby d’Italie"],
  ["nap", "rom", 2, "pays", "Derby du Soleil"],
  ["bol", "fio", 2, "region", "Derby des Apennins"],
  ["bol", "par", 2, "region", "Derby d’Émilie"],
  ["fio", "juv", 2, "pays", null],
  ["juv", "nap", 2, "pays", null],
  ["com", "mon", 1, "region", null],
  ["ata", "int", 1, "region", null],
  ["ata", "mil", 1, "region", null],
  ["rom", "fro", 1, "region", null],
  ["laz", "fro", 1, "region", null],
  // Italie, clubs croisés en coupe
  ["gen", "n-ita-sampdoria", 3, "ville", "Derby della Lanterna"],
  ["nap", "n-ita-palermo", 2, "region", "Derby des Deux-Siciles"],
  ["bol", "n-ita-cesena", 2, "region", "Derby d’Émilie-Romagne"],
  ["fio", "n-ita-empoli", 2, "region", "Derby de l’Arno"],
  ["sas", "n-ita-modena", 2, "region", null],
  ["bol", "n-ita-modena", 1, "region", null],
  ["cag", "n-ita-palermo", 1, "region", "Derby des Îles"],
  ["nap", "n-ita-avellino", 1, "region", "Derby de Campanie"],
  ["fio", "n-ita-pisa", 1, "region", null],
  ["ven", "n-ita-hellas-verona", 1, "region", "Derby de Vénétie"],
  ["ven", "n-ita-padova", 1, "region", "Derby de Vénétie"],
  ["ven", "n-ita-vicenza", 1, "region", "Derby de Vénétie"],
  // Allemagne
  ["fcb", "bvb", 3, "pays", "Le Klassiker"],
  ["bvb", "s04", 3, "region", "Derby de la Ruhr"],
  ["hsv", "svw", 3, "region", "Derby du Nord"],
  ["koe", "bmg", 3, "region", "Derby du Rhin"],
  ["koe", "b04", 2, "region", "Derby du Rhin"],
  ["bmg", "b04", 2, "region", "Derby du Rhin"],
  ["m05", "sge", 2, "region", "Derby Rhin-Main"],
  ["fcb", "fca", 2, "region", "Derby bavarois"],
  ["tsg", "scf", 2, "region", "Derby du Bade-Wurtemberg"],
  ["scf", "vfb", 2, "region", "Derby du Bade-Wurtemberg"],
  ["tsg", "vfb", 2, "region", "Derby du Bade-Wurtemberg"],
  ["fcu", "rbl", 1, "pays", null],
  // Allemagne, clubs croisés en coupe
  ["hsv", "n-ger-st-pauli", 3, "ville", "Derby de Hambourg"],
  ["fcu", "n-ger-hertha-berlin", 3, "ville", "Derby de Berlin"],
  ["bvb", "n-ger-bochum", 2, "region", "Derby de la Ruhr"],
  ["s04", "n-ger-bochum", 2, "region", "Derby de la Ruhr"],
  ["fcb", "n-ger-nuremberg", 2, "region", "Derby bavarois"],
  ["vfb", "n-ger-karlsruhe", 2, "region", "Derby Bade-Souabe"],
  ["sge", "n-ger-darmstadt", 2, "region", "Derby de Hesse"],
  ["n-ger-hanovre", "n-ger-brunswick", 3, "region", "Derby de Basse-Saxe"],
];
