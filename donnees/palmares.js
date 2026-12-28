/* ============================================================
   VRAIS PALMARÈS DES CLUBS, avant le début du jeu
   ============================================================
   Ce fichier se corrige avec un simple éditeur de texte (Bloc-notes).
   Il sert au musée du club. Les titres gagnés pendant une partie s'ajoutent tout seuls.

   Une ligne = un club : son "id", puis ses titres. Pour chaque titre, [nombre, année du dernier],
   jusqu'à la saison 2025-2026 comprise. L'année est celle de la fin de la saison.
     champ : championnat de première division      cn   : coupe nationale
     ucl   : Coupe d'Europe des clubs champions, puis Ligue des champions
     uel   : Coupe de l'UEFA, puis Ligue Europa   uecl : Ligue Conférence
     cdc   : Coupe des Coupes (disparue en 1999)  autre: ["nom du titre", année]
   Un club absent d'ici n'a gagné aucun de ces titres.

   Relevé le 28 décembre 2026. Sources : ligue1.com, fff.fr, laliga.com, rfef.es, rsssf.org,
   et les listes de vainqueurs de en.wikipedia.org pour les coupes d'Europe, l'Angleterre, l'Italie et l'Allemagne.
   Choix faits quand les sources ne comptent pas pareil :
     Montpellier : 1 Coupe de France (la fédération compte à part celle de 1929, gagnée par le SO Montpellier).
     Toulouse : 1 Coupe de France (celle de 1957 appartient à un autre club, disparu en 1967).
     Real Sociedad : 4 Coupes du Roi, avec celle de 1909, comme la Liga espagnole.
     Les titres de Ligue 2 et des autres deuxièmes divisions ne sont pas relevés.
   ============================================================ */
globalThis.PALMARES = {
  // France
  psg: { champ: [14, 2026], cn: [16, 2025], ucl: [2, 2026], cdc: [1, 1996] },
  asse: { champ: [10, 1981], cn: [6, 1977] },
  om: { champ: [9, 2010], cn: [10, 1989], ucl: [1, 1993] },
  asm: { champ: [8, 2017], cn: [5, 1991] },
  fcn: { champ: [8, 2001], cn: [4, 2022] },
  ol: { champ: [7, 2008], cn: [5, 2012] },
  sdr: { champ: [6, 1962], cn: [2, 1958] },
  ogcn: { champ: [4, 1959], cn: [3, 1997] },
  losc: { champ: [4, 2021], cn: [6, 2011] },
  fcsm: { champ: [2, 1938], cn: [2, 2007] },
  mhsc: { champ: [1, 2012], cn: [1, 1990] },
  rcl: { champ: [1, 1998], cn: [1, 2026] },
  rcsa: { champ: [1, 1979], cn: [3, 2001] },
  aja: { champ: [1, 1996], cn: [4, 2005] },
  rsfc: { cn: [5, 1942] },
  srfc: { cn: [3, 2019] },
  fcm: { cn: [2, 1988] },
  eag: { cn: [2, 2014] },
  hac: { cn: [1, 1959] },
  asnl: { cn: [1, 1978] },
  fcl: { cn: [1, 2002] },
  tfc: { cn: [1, 2023] },

  // Angleterre
  mun: { champ: [20, 2013], cn: [13, 2024], ucl: [3, 2008], uel: [1, 2017], cdc: [1, 1991] },
  liv: { champ: [20, 2025], cn: [8, 2022], ucl: [6, 2019], uel: [3, 2001] },
  ars: { champ: [14, 2026], cn: [14, 2020], cdc: [1, 1994] },
  mci: { champ: [10, 2024], cn: [8, 2026], ucl: [1, 2023], cdc: [1, 1970] },
  eve: { champ: [9, 1987], cn: [5, 1995], cdc: [1, 1985] },
  avl: { champ: [7, 1981], cn: [7, 1957], ucl: [1, 1982], uel: [1, 2026] },
  sun: { champ: [6, 1936], cn: [2, 1973] },
  che: { champ: [6, 2017], cn: [8, 2018], ucl: [2, 2021], uel: [2, 2019], uecl: [1, 2025], cdc: [2, 1998] },
  new: { champ: [4, 1927], cn: [6, 1955] },
  lee: { champ: [3, 1992], cn: [1, 1972] },
  tot: { champ: [2, 1961], cn: [8, 1991], uel: [3, 2025], cdc: [1, 1963] },
  ips: { champ: [1, 1962], cn: [1, 1978], uel: [1, 1981] },
  nfo: { champ: [1, 1978], cn: [2, 1959], ucl: [2, 1980] },
  cov: { cn: [1, 1987] },
  cry: { cn: [1, 2025], uecl: [1, 2026] },

  // Espagne
  rma: { champ: [36, 2024], cn: [20, 2023], ucl: [15, 2024], uel: [2, 1986] },
  bar: { champ: [29, 2026], cn: [32, 2025], ucl: [5, 2015], cdc: [4, 1997] },
  atm: { champ: [11, 2021], cn: [10, 2013], uel: [3, 2018], cdc: [1, 1962] },
  ath: { champ: [8, 1984], cn: [24, 2024] },
  val: { champ: [6, 2004], cn: [8, 2019], uel: [1, 2004], cdc: [1, 1980] },
  rso: { champ: [2, 1982], cn: [4, 2026] },
  bet: { champ: [1, 1935], cn: [3, 2022] },
  sev: { champ: [1, 1946], cn: [5, 2010], uel: [7, 2023] },
  dep: { champ: [1, 2000], cn: [2, 2002], autre: ['Concours d’Espagne', 1912] },
  esp: { cn: [4, 2006] },
  vil: { uel: [1, 2021] },
  lev: { autre: ['Coupe de l’Espagne libre', 1937] },

  // Italie
  juv: { champ: [36, 2020], cn: [15, 2024], ucl: [2, 1996], uel: [3, 1993], cdc: [1, 1984] },
  int: { champ: [21, 2026], cn: [10, 2026], ucl: [3, 2010], uel: [3, 1998] },
  mil: { champ: [19, 2022], cn: [5, 2003], ucl: [7, 2007], cdc: [2, 1973] },
  gen: { champ: [9, 1924], cn: [1, 1937] },
  tor: { champ: [7, 1976], cn: [5, 1993] },
  bol: { champ: [7, 1964], cn: [3, 2025] },
  nap: { champ: [4, 2025], cn: [6, 2020], uel: [1, 1989] },
  rom: { champ: [3, 2001], cn: [9, 2008], uecl: [1, 2022] },
  fio: { champ: [2, 1969], cn: [6, 2001], cdc: [1, 1961] },
  laz: { champ: [2, 2000], cn: [7, 2019], cdc: [1, 1999] },
  cag: { champ: [1, 1970] },
  par: { cn: [3, 2002], uel: [2, 1999], cdc: [1, 1993] },
  ata: { cn: [1, 1963], uel: [1, 2024] },
  ven: { cn: [1, 1941] },

  // Allemagne
  fcb: { champ: [35, 2026], cn: [21, 2026], ucl: [6, 2020], uel: [1, 1996], cdc: [1, 1967] },
  bvb: { champ: [8, 2012], cn: [5, 2021], ucl: [1, 1997], cdc: [1, 1966] },
  s04: { champ: [7, 1958], cn: [5, 2011], uel: [1, 1997] },
  hsv: { champ: [6, 1983], cn: [3, 1987], ucl: [1, 1983], cdc: [1, 1977] },
  bmg: { champ: [5, 1977], cn: [3, 1995], uel: [2, 1979] },
  vfb: { champ: [5, 2007], cn: [4, 2025] },
  svw: { champ: [4, 2004], cn: [6, 2009], cdc: [1, 1992] },
  koe: { champ: [3, 1978], cn: [4, 1983] },
  sge: { champ: [1, 1959], cn: [5, 2018], uel: [2, 2022] },
  b04: { champ: [1, 2024], cn: [2, 2024], uel: [1, 1988] },
  rbl: { cn: [2, 2023] },
};
