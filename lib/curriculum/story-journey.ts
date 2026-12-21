import type { CefrLevel } from "@/lib/types";

export type StoryIconKey =
  | "plane"
  | "coffee"
  | "clock"
  | "sun"
  | "users"
  | "map"
  | "shopping-bag"
  | "music"
  | "calendar"
  | "home"
  | "train"
  | "compass"
  | "camera"
  | "sparkles"
  | "heart"
  | "utensils"
  | "briefcase"
  | "building"
  | "rocket"
  | "wrench"
  | "message"
  | "hourglass"
  | "history"
  | "repeat"
  | "zap"
  | "lightbulb"
  | "flame"
  | "film"
  | "laptop"
  | "globe"
  | "cloud"
  | "git-branch"
  | "layers"
  | "newspaper"
  | "book"
  | "handshake"
  | "feather"
  | "smile"
  | "leaf"
  | "award";

export interface ChapterStoryMeta {
  level: CefrLevel;
  chapterTitle: string;
  destination: string;
  subtitle: string;
  gradientClass: string;
  accentBadgeClass: string;
}

export interface ModuleStoryEpisode {
  moduleId: string;
  unitNumber: number;
  location: string;
  tagline: string;
  icon: StoryIconKey;
}

export const CHAPTER_STORIES: Record<CefrLevel, ChapterStoryMeta> = {
  A1: {
    level: "A1",
    chapterTitle: "Poglavlje 1: Rim i prvi koraci",
    destination: "Rim · Piazza Navona & Trastevere",
    subtitle:
      "Slijećeš u Rim, naručuješ svoj prvi espresso za šankom, snalaziš se metroom i upoznaješ nove prijatelje.",
    gradientClass:
      "from-[#C86D51]/14 via-[#F8F5F0]/80 to-[#2D5A43]/12 border-[#C86D51]/25 dark:from-[#C86D51]/18 dark:via-[#1C1B1A]/90 dark:to-[#3E7B5B]/16 dark:border-[#C86D51]/30",
    accentBadgeClass:
      "bg-[#A94E35] text-white dark:bg-[#C86D51] dark:text-[#181615]",
  },
  A2: {
    level: "A2",
    chapterTitle: "Poglavlje 2: Toskana i svakodnevica",
    destination: "Firenca, Siena & toskanski brežuljci",
    subtitle:
      "Sjedaš na brzi vlak za Firencu, unajmljuješ stan, kupuješ na lokalnim tržnicama i planiraš vikend-izlete.",
    gradientClass:
      "from-[#6B7A4A]/15 via-[#F8F6F0]/80 to-[#C8963E]/14 border-[#7C8B56]/25 dark:from-[#6B7A4A]/18 dark:via-[#1C1B1A]/90 dark:to-[#C8963E]/16 dark:border-[#8C9B66]/30",
    accentBadgeClass:
      "bg-[#657444] text-white dark:bg-[#8A9A62] dark:text-[#161813]",
  },
  B1: {
    level: "B1",
    chapterTitle: "Poglavlje 3: Život i ritam Milana",
    destination: "Milano · Brera & Navigli",
    subtitle:
      "Ulaziš u dinamičan poslovni i društveni život Milana, dijeliš mišljenja, ideš u kino i rješavaš neočekivane zaplete.",
    gradientClass:
      "from-[#3B6978]/15 via-[#F4F7F7]/80 to-[#2D7A5E]/14 border-[#3B6978]/25 dark:from-[#3B6978]/20 dark:via-[#1B1D1D]/90 dark:to-[#3A9473]/16 dark:border-[#538B9D]/30",
    accentBadgeClass:
      "bg-[#335C6A] text-white dark:bg-[#4B8596] dark:text-[#11181B]",
  },
  B2: {
    level: "B2",
    chapterTitle: "Poglavlje 4: Italija bez filtera",
    destination: "Venecija, Napulj & kulturna tečnost",
    subtitle:
      "Od venecijanskih razgovora do napuljskih idioma i javnih debata — govoriš talijanski s lakoćom i stilom.",
    gradientClass:
      "from-[#1B4D5C]/15 via-[#F5F6F5]/80 to-[#B5924C]/14 border-[#1B4D5C]/25 dark:from-[#1B4D5C]/22 dark:via-[#1A1C1D]/90 dark:to-[#C9A45A]/16 dark:border-[#2F7286]/35",
    accentBadgeClass:
      "bg-[#1B4D5C] text-white dark:bg-[#2F7286] dark:text-[#F4F7F8]",
  },
  C1: {
    level: "C1",
    chapterTitle: "Poglavlje 5 · Italija iznutra",
    destination: "Bologna & Napulj · Majstorstvo nijansi",
    subtitle:
      "Bologna, Napulj i majstorstvo nijansi — autentični talijanski na razini C1.",
    gradientClass:
      "from-[#7A2E3A]/15 via-[#F8F4F1]/85 to-[#1E4638]/14 border-[#7A2E3A]/25 dark:from-[#7A2E3A]/22 dark:via-[#1C1918]/90 dark:to-[#2B634F]/18 dark:border-[#A84A58]/35",
    accentBadgeClass:
      "bg-[#7A2E3A] text-white dark:bg-[#B25260] dark:text-[#181312]",
  },
};

export const MODULE_STORY_EPISODES: Record<string, ModuleStoryEpisode> = {
  // A1
  "A1.01": { moduleId: "A1.01", unitNumber: 1, location: "Zračna luka Fiumicino", tagline: "Slijećeš u Rim, probijaš led na recepciji i upoznaješ prvog domaćina.", icon: "plane" },
  "A1.02": { moduleId: "A1.02", unitNumber: 2, location: "Bar Sant'Eustachio", tagline: "Jutarnja gužva za šankom: naručuješ espresso, cornetto i tražiš račun.", icon: "coffee" },
  "A1.03": { moduleId: "A1.03", unitNumber: 3, location: "Stazione Termini", tagline: "Usklađuješ satnicu vlakova, datume i prve dogovore u gradu.", icon: "clock" },
  "A1.04": { moduleId: "A1.04", unitNumber: 4, location: "Kvart Monti", tagline: "Pratiš tipičan rimski dan od jutarnje kave do večernje šetnje.", icon: "sun" },
  "A1.05": { moduleId: "A1.05", unitNumber: 5, location: "Nedjeljni ručak u Rimu", tagline: "Upoznaješ talijansku obitelj, opisuješ ljude i razmjenjuješ priče.", icon: "users" },
  "A1.06": { moduleId: "A1.06", unitNumber: 6, location: "Piazza Navona & Metro", tagline: "Snalaziš se po rimskim uličicama i pitaš prolaznike za najbližu stanicu.", icon: "map" },
  "A1.07": { moduleId: "A1.07", unitNumber: 7, location: "Tržnica Campo de' Fiori", tagline: "Biraš svježe namirnice, boje, veličine i pitaš za cijenu.", icon: "shopping-bag" },
  "A1.08": { moduleId: "A1.08", unitNumber: 8, location: "Večer u Trastevereu", tagline: "Razgovaraš o glazbi, filmovima i onome što voliš u slobodno vrijeme.", icon: "music" },
  "A1.09": { moduleId: "A1.09", unitNumber: 9, location: "Terasa iznad Tibera", tagline: "Dogovaraš vikend-planove, prihvaćaš pozive i ljubazno odgađaš obaveze.", icon: "calendar" },
  "A1.10": { moduleId: "A1.10", unitNumber: 10, location: "Tvoj rimski apartman", tagline: "Jutarnja rutina kod kuće i komentiranje rimskog sunca ili iznenadnog pljuska.", icon: "home" },

  // A2
  "A2.01": { moduleId: "A2.01", unitNumber: 1, location: "Frecciarossa za Firencu", tagline: "Prepričavaš što si sve doživio prošlog vikenda na putu prema sjeveru.", icon: "train" },
  "A2.02": { moduleId: "A2.02", unitNumber: 2, location: "Siena & San Gimignano", tagline: "Pratiš svoje rute vlakom i pričaš kamo si sve stigao u Toskani.", icon: "compass" },
  "A2.03": { moduleId: "A2.03", unitNumber: 3, location: "Stari album u Firenci", tagline: "Prisjećaš se djetinjstva, ljetnih navika i nekadašnjih putovanja.", icon: "camera" },
  "A2.04": { moduleId: "A2.04", unitNumber: 4, location: "Ponte Vecchio", tagline: "Pripovijedaš napetu priču s putovanja spajajući pozadinu i iznenadni obrat.", icon: "sparkles" },
  "A2.05": { moduleId: "A2.05", unitNumber: 5, location: "Ljekarna Santa Maria Novella", tagline: "Opisuješ kako se osjećaš i što se upravo događa u gradu.", icon: "heart" },
  "A2.06": { moduleId: "A2.06", unitNumber: 6, location: "Mercato Centrale", tagline: "Kupuješ sastojke za pravu toskansku večeru i slažeš brze recepte.", icon: "utensils" },
  "A2.07": { moduleId: "A2.07", unitNumber: 7, location: "Coworking u Firenci", tagline: "Šalješ poslovne poruke, dogovaraš sastanke i odgovaraš kolegama.", icon: "briefcase" },
  "A2.08": { moduleId: "A2.08", unitNumber: 8, location: "Oltrarno", tagline: "Uspoređuješ stanove za najam, kvartove i biraš najbolju ponudu.", icon: "building" },
  "A2.09": { moduleId: "A2.09", unitNumber: 9, location: "Vidikovac Piazzale Michelangelo", tagline: "Planiraš sljedeće mjesece, karijeru i nagađaš što nosi budućnost.", icon: "rocket" },
  "A2.10": { moduleId: "A2.10", unitNumber: 10, location: "Radionica kod prijatelja", tagline: "Daješ jasne upute, savjete korak po korak i rješavaš sitne kvarove.", icon: "wrench" },

  // B1
  "B1.01": { moduleId: "B1.01", unitNumber: 1, location: "Boutique hotel u Milanu", tagline: "Izražavaš želje i postavljaš diplomatske zahtjeve s puno stila.", icon: "message" },
  "B1.02": { moduleId: "B1.02", unitNumber: 2, location: "Milano Centrale", tagline: "Analiziraš propuštene vlakove, promjene planova i prošla obećanja.", icon: "hourglass" },
  "B1.03": { moduleId: "B1.03", unitNumber: 3, location: "Kvart Isola", tagline: "Povezuješ događaje koji su se dogodili prije drugih ključnih trenutaka.", icon: "history" },
  "B1.04": { moduleId: "B1.04", unitNumber: 4, location: "Ured u Porta Nuovi", tagline: "Ubrzavaš razgovor prirodnim spajanjem zamjenica u jednoj rečenici.", icon: "repeat" },
  "B1.05": { moduleId: "B1.05", unitNumber: 5, location: "Metro M2 za Navigli", tagline: "Zvučiš kao lokalac koristeći kratke čestice 'ci' i 'ne' bez razmišljanja.", icon: "zap" },
  "B1.06": { moduleId: "B1.06", unitNumber: 6, location: "Aperitivo u Breri", tagline: "Iznosiš svoje stavove o poslu i gradu uz prve oblike konjunktiva.", icon: "lightbulb" },
  "B1.07": { moduleId: "B1.07", unitNumber: 7, location: "Vijesti uz jutarnju kavu", tagline: "Reagiraš na iznenađenja, sumnje i hitne situacije s nijansom.", icon: "flame" },
  "B1.08": { moduleId: "B1.08", unitNumber: 8, location: "Kino Anteo", tagline: "Raspravljaš o talijanskim filmovima, knjigama i izložbama.", icon: "film" },
  "B1.09": { moduleId: "B1.09", unitNumber: 9, location: "Tech hub Milano", tagline: "Daješ formalne upute i objašnjavaš uzroke i posljedice na poslu.", icon: "laptop" },
  "B1.10": { moduleId: "B1.10", unitNumber: 10, location: "Gradska tribina", tagline: "Povezuješ argumente i prepričavaš tuđe stavove o modernom društvu.", icon: "globe" },

  // B2
  "B2.01": { moduleId: "B2.01", unitNumber: 1, location: "Jutro na laguni, Venecija", tagline: "Razmišljaš o neostvarenim željama i prošlim scenarijima s 'magari'.", icon: "cloud" },
  "B2.02": { moduleId: "B2.02", unitNumber: 2, location: "Trg sv. Marka", tagline: "Vagaš odluke i alternativne ishode kroz sva tri tipa pogodbenih rečenica.", icon: "git-branch" },
  "B2.03": { moduleId: "B2.03", unitNumber: 3, location: "Redakcija u Veneciji", tagline: "Precizno slažeš vremena u složenim rečenicama za intervjue i članke.", icon: "layers" },
  "B2.04": { moduleId: "B2.04", unitNumber: 4, location: "Dnevni tisak", tagline: "Čitaš i pišeš formalne obavijesti i vijesti uz pasiv i 'si passivante'.", icon: "newspaper" },
  "B2.05": { moduleId: "B2.05", unitNumber: 5, location: "Stara knjižnica", tagline: "Otključavaš tajne književnog passato remota u talijanskim romanima.", icon: "book" },
  "B2.06": { moduleId: "B2.06", unitNumber: 6, location: "Poslovni summit", tagline: "Pregovaraš o rokovima i ugovorima s diplomatskom elegancijom.", icon: "handshake" },
  "B2.07": { moduleId: "B2.07", unitNumber: 7, location: "Brzi vlak prema jugu", tagline: "Sažimaš složene misli u elegantne gerunde i apsolutne participe.", icon: "feather" },
  "B2.08": { moduleId: "B2.08", unitNumber: 8, location: "Šetnica u Napulju", tagline: "Ubacuješ prave kolokvijalne idiome poput 'farcela' i 'cavarsela'.", icon: "smile" },
  "B2.09": { moduleId: "B2.09", unitNumber: 9, location: "Napuljski zaljev", tagline: "Braniš stavove o ekologiji i društvu naprednim veznicima konjunktiva.", icon: "leaf" },
  "B2.10": { moduleId: "B2.10", unitNumber: 10, location: "Veliko finale u Italiji", tagline: "Vladaš suptilnim humorom, česticama i neupravnim govorom u prošlosti.", icon: "award" },

  // C1
  "C1.01": { moduleId: "C1.01", unitNumber: 1, location: "Sveučilišna knjižnica, Bologna", tagline: "Pripovijedaš književne i povijesne događaje uz autentični passato remoto.", icon: "book" },
  "C1.02": { moduleId: "C1.02", unitNumber: 2, location: "Portici di San Luca, Bologna", tagline: "Izražavaš suptilna žaljenja i mješovite hipoteze uz congiuntivo trapassato.", icon: "git-branch" },
  "C1.03": { moduleId: "C1.03", unitNumber: 3, location: "Redakcija u Bologni", tagline: "Sažimaš složene rečenice kao izvorni govornik uz gerund, particip i infinitiv.", icon: "feather" },
  "C1.04": { moduleId: "C1.04", unitNumber: 4, location: "Poslovna komora, Emilia-Romagna", tagline: "Vladaš nominalizacijom i visokim javnim, pravnim i poslovnim stilom.", icon: "briefcase" },
  "C1.05": { moduleId: "C1.05", unitNumber: 5, location: "Piazza Maggiore, Bologna", tagline: "Naglašavaš fokus rečenice dislokacijama, rascjepima i preciznim konektorima.", icon: "layers" },
  "C1.06": { moduleId: "C1.06", unitNumber: 6, location: "Quartieri Spagnoli, Napulj", tagline: "Prebacuješ se iz formalnog u duhoviti, živi kolokvijalni registar i idiome.", icon: "smile" },
  "C1.07": { moduleId: "C1.07", unitNumber: 7, location: "Kulturni salon u Napulju", tagline: "Argumentiraš uz finu ironiju, ublažavanje i diplomatsko neslaganje.", icon: "handshake" },
  "C1.08": { moduleId: "C1.08", unitNumber: 8, location: "Kino i galerija, Napulj", tagline: "Komentiraš talijanski tisak, recenzije i društvene teme bez zadrške.", icon: "newspaper" },
  "C1.09": { moduleId: "C1.09", unitNumber: 9, location: "Sveučilišni seminar", tagline: "Izbjegavaš suptilne zamke, kolokacije i lažne prijatelje visokog registra.", icon: "lightbulb" },
  "C1.10": { moduleId: "C1.10", unitNumber: 10, location: "Napuljski zaljev & Bologna", tagline: "Sintetiziraš sve registre u potpunoj slobodi izražavanja i C1 majstorstvu.", icon: "award" },
};

export function getModuleStoryEpisode(
  moduleId: string,
  fallbackOrderIndex = 1
): ModuleStoryEpisode {
  const key = moduleId.trim().toUpperCase();
  const found = MODULE_STORY_EPISODES[key];
  if (found) return found;

  return {
    moduleId: key,
    unitNumber: ((fallbackOrderIndex - 1) % 10) + 1,
    location: "Italija",
    tagline: "Praktične situacije iz svakodnevnog talijanskog života.",
    icon: "compass",
  };
}

export interface UnitBadgeInput {
  id: string;
  cefrLevel: CefrLevel;
  orderIndex: number;
  title: string;
  totalLessons: number;
  completedLessons: number;
}

export interface EarnedUnitBadge {
  moduleId: string;
  cefrLevel: CefrLevel;
  unitNumber: number;
  title: string;
  location: string;
  icon: StoryIconKey;
  earned: boolean;
  totalLessons: number;
  completedLessons: number;
}

export interface EarnedBadgesSummary {
  badges: EarnedUnitBadge[];
  earnedBadges: EarnedUnitBadge[];
  earnedCount: number;
  totalCount: number;
  byLevel: Record<CefrLevel, { earned: number; total: number }>;
}

/**
 * Computes unit completion badges (`Značke cjelina`) from unit/module progress.
 * Shared by `/path` and `/progress` so badge criteria stay identical.
 */
export function computeEarnedBadges(
  units: readonly UnitBadgeInput[]
): EarnedBadgesSummary {
  const byLevel: Record<CefrLevel, { earned: number; total: number }> = {
    A1: { earned: 0, total: 0 },
    A2: { earned: 0, total: 0 },
    B1: { earned: 0, total: 0 },
    B2: { earned: 0, total: 0 },
    C1: { earned: 0, total: 0 },
  };

  const badges: EarnedUnitBadge[] = units.map((unit) => {
    const episode = getModuleStoryEpisode(unit.id, unit.orderIndex);
    const earned =
      unit.totalLessons > 0 && unit.completedLessons >= unit.totalLessons;

    byLevel[unit.cefrLevel].total += 1;
    if (earned) {
      byLevel[unit.cefrLevel].earned += 1;
    }

    return {
      moduleId: unit.id,
      cefrLevel: unit.cefrLevel,
      unitNumber: episode.unitNumber,
      title: unit.title,
      location: episode.location,
      icon: episode.icon,
      earned,
      totalLessons: unit.totalLessons,
      completedLessons: unit.completedLessons,
    };
  });

  const earnedBadges = badges.filter((b) => b.earned);

  return {
    badges,
    earnedBadges,
    earnedCount: earnedBadges.length,
    totalCount: badges.length,
    byLevel,
  };
}
