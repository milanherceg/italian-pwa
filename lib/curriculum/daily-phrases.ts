import type { CefrLevel } from "@/lib/types";

export interface DailyPhraseItem {
  id: string;
  cefrLevel: CefrLevel;
  lemma: string;
  italian: string;
  croatian: string;
  usageTip: string;
  example: string;
}

const DAILY_PHRASES_BY_LEVEL: Record<CefrLevel, readonly DailyPhraseItem[]> = {
  A1: [
    {
      id: "a1-p1",
      cefrLevel: "A1",
      lemma: "un caffè al banco",
      italian: "Un caffè al banco, per favore.",
      croatian: "Jedan espresso za šankom, molim.",
      usageTip:
        "U talijanskim kafićima kava za šankom (al banco) često je znatno jeftinija nego za stolom.",
      example: "Buongiorno! Un caffè al banco, per favore.",
    },
    {
      id: "a1-p2",
      cefrLevel: "A1",
      lemma: "mi scusi",
      italian: "Mi scusi, dov'è la stazione?",
      croatian: "Oprostite, gdje je kolodvor?",
      usageTip:
        "Koristi 'Mi scusi' kad se obraćaš nepoznatim osobama s poštovanjem (persiranje).",
      example: "Mi scusi, sa dov'è la fermata della metro?",
    },
    {
      id: "a1-p3",
      cefrLevel: "A1",
      lemma: "il conto",
      italian: "Il conto, per favore.",
      croatian: "Račun, molim.",
      usageTip:
        "U restoranu konobar rijetko donosi račun dok ga sam ne zatražiš ovom rečenicom.",
      example: "Siamo pronti, ci porta il conto, per favore?",
    },
    {
      id: "a1-p4",
      cefrLevel: "A1",
      lemma: "non ho capito",
      italian: "Scusa, non ho capito.",
      croatian: "Oprosti, nisam razumio/la.",
      usageTip:
        "Spasonosna fraza za početnike — Talijani će rado usporiti ili ponoviti jednostavnije.",
      example: "Può ripetere? Scusa, non ho capito bene.",
    },
    {
      id: "a1-p5",
      cefrLevel: "A1",
      lemma: "quanto costa",
      italian: "Quanto costa questo?",
      croatian: "Koliko ovo košta?",
      usageTip:
        "Za množinu koristi 'Quanto costano questi?' (Koliko koštaju ovi?).",
      example: "Scusi, quanto costa questo biglietto?",
    },
    {
      id: "a1-p6",
      cefrLevel: "A1",
      lemma: "va bene così",
      italian: "Va bene così, grazie!",
      croatian: "U redu je ovako, hvala!",
      usageTip:
        "Vrlo prirodan odgovor kad te u pekari ili na tržnici pitaju trebaš li još nešto.",
      example: "Basta un chilo? Sì, va bene così, grazie!",
    },
    {
      id: "a1-p7",
      cefrLevel: "A1",
      lemma: "a presto",
      italian: "Ci vediamo presto!",
      croatian: "Vidimo se uskoro!",
      usageTip:
        "Topao, svakodnevni pozdrav na rastanku s prijateljima i poznanicima.",
      example: "Devo andare adesso, ci vediamo presto!",
    },
    {
      id: "a1-p8",
      cefrLevel: "A1",
      lemma: "con piacere",
      italian: "Sì, con molto piacere!",
      croatian: "Da, s velikim zadovoljstvom!",
      usageTip:
        "Pristojan i srdačan način za prihvaćanje poziva na kavu ili večeru.",
      example: "Prendi un altro caffè? Con molto piacere!",
    },
  ],
  A2: [
    {
      id: "a2-p1",
      cefrLevel: "A2",
      lemma: "che ne dici",
      italian: "Che ne dici se usciamo stasera?",
      croatian: "Što kažeš da izađemo večeras?",
      usageTip:
        "Odličan ležeran način za predlaganje plana prijatelju ili kolegi.",
      example: "Il tempo è bello: che ne dici di fare una passeggiata?",
    },
    {
      id: "a2-p2",
      cefrLevel: "A2",
      lemma: "non vedo l'ora",
      italian: "Non vedo l'ora di partire!",
      croatian: "Jedva čekam krenuti na put!",
      usageTip:
        "Doslovno 'ne vidim sat' — najčešći talijanski izraz za uzbuđenje i iščekivanje.",
      example: "Domani andiamo a Firenze, non vedo l'ora!",
    },
    {
      id: "a2-p3",
      cefrLevel: "A2",
      lemma: "in bocca al lupo",
      italian: "In bocca al lupo per domani!",
      croatian: "Sretno sutra! (Držim fige!)",
      usageTip:
        "Tradicionalni talijanski izraz za sreću prije ispita ili važnog događaja. Odgovor je: 'Crepi!' ili 'Viva il lupo!'.",
      example: "Hai l'esame alle nove? In bocca al lupo!",
    },
    {
      id: "a2-p4",
      cefrLevel: "A2",
      lemma: "dipende da",
      italian: "Dipende dal tempo che abbiamo.",
      croatian: "Ovisi o vremenu koje imamo.",
      usageTip:
        "Glagol 'dipendere' uvijek traži prijedlog 'da' (dipende da te / dal traffico).",
      example: "Andiamo in bici? Dipende dal meteo.",
    },
    {
      id: "a2-p5",
      cefrLevel: "A2",
      lemma: "fare un giro",
      italian: "Andiamo a fare un giro in centro.",
      croatian: "Idemo prošetati centrom.",
      usageTip:
        "Izraz 'fare un giro' znači neobavezno prošetati, razgledati grad ili provozati se.",
      example: "Dopo pranzo facciamo un giro per i vicoli.",
    },
    {
      id: "a2-p6",
      cefrLevel: "A2",
      lemma: "mi sono dimenticato",
      italian: "Oddio, me ne sono completamente dimenticato!",
      croatian: "Joj, potpuno sam zaboravio na to!",
      usageTip:
        "Povratni oblik 'dimenticarsi di' s česticom 'ne' zvuči vrlo prirodno u govoru.",
      example: "Scusa il ritardo, mi sono dimenticato le chiavi.",
    },
    {
      id: "a2-p7",
      cefrLevel: "A2",
      lemma: "a dire la verità",
      italian: "A dire la verità, preferisco il mare.",
      croatian: "Iskreno rečeno, više volim more.",
      usageTip:
        "Korisna poštapalica za ublažavanje suprotnog mišljenja u razgovoru.",
      example: "A dire la verità, sono un po' stanco oggi.",
    },
  ],
  B1: [
    {
      id: "b1-p1",
      cefrLevel: "B1",
      lemma: "vale la pena",
      italian: "Vale davvero la pena visitare questo museo.",
      croatian: "Stvarno se isplati posjetiti ovaj muzej.",
      usageTip:
        "Iza 'vale la pena' u talijanskom dolazi infinitiv bez prijedloga ili 'di' + infinitiv.",
      example: "Anche se c'è fila, ne vale la pena.",
    },
    {
      id: "b1-p2",
      cefrLevel: "B1",
      lemma: "mettersi d'accordo",
      italian: "Cerchiamo di metterci d'accordo sull'orario.",
      croatian: "Pokušajmo se dogovoriti oko termina.",
      usageTip:
        "Koristi se za usklađivanje dogovora na poslu i u društvu.",
      example: "Ci siamo messi d'accordo per vederci alle sette.",
    },
    {
      id: "b1-p3",
      cefrLevel: "B1",
      lemma: "non c'entra niente",
      italian: "Questo non c'entra niente con il discorso!",
      croatian: "To nema nikakve veze s ovom temom!",
      usageTip:
        "Glagol 'entrarci' (c'entrare) svakodnevno se koristi kad želimo reći da nešto (ne) pripada kontekstu.",
      example: "Scusa, ma il prezzo non c'entra con la qualità.",
    },
    {
      id: "b1-p4",
      cefrLevel: "B1",
      lemma: "dare una mano",
      italian: "Se vuoi, ti do volentieri una mano.",
      croatian: "Ako želiš, rado ću ti pomoći.",
      usageTip:
        "Prirodniji i topliji izraz od formalnog 'aiutare' u svakodnevnim situacijama.",
      example: "Mi dai una mano a portare queste scatole?",
    },
    {
      id: "b1-p5",
      cefrLevel: "B1",
      lemma: "tutto sommato",
      italian: "Tutto sommato, è andata molto bene.",
      croatian: "Sve u svemu, prošlo je jako dobro.",
      usageTip:
        "Odlično za sažimanje dojma nakon sastanka, putovanja ili filma.",
      example: "Tutto sommato, l'albergo era proprio comodo.",
    },
    {
      id: "b1-p6",
      cefrLevel: "B1",
      lemma: "per quanto ne so",
      italian: "Per quanto ne so, il treno è in orario.",
      croatian: "Koliko ja znam, vlak ide na vrijeme.",
      usageTip:
        "Siguran i kulturan način da podijeliš informaciju uz malu rezervu.",
      example: "Per quanto ne so, hanno già chiuso l'ufficio.",
    },
  ],
  B2: [
    {
      id: "b2-p1",
      cefrLevel: "B2",
      lemma: "lasciare il tempo che trova",
      italian: "Sono chiacchiere che lasciano il tempo che trovano.",
      croatian: "To su prazne priče koje ne vode nikamo.",
      usageTip:
        "Vrlo elegantan idiom za opisivanje nečega što nema stvarnu težinu ni učinak.",
      example: "Quel commento lascia il tempo che trova, non preoccuparti.",
    },
    {
      id: "b2-p2",
      cefrLevel: "B2",
      lemma: "a colpo d'occhio",
      italian: "A colpo d'occhio si capisce che è fatto a mano.",
      croatian: "Na prvi pogled se vidi da je ručni rad.",
      usageTip:
        "Koristi se kada je nešto očito čim baciš pogled.",
      example: "A colpo d'occhio la sala sembrava piena.",
    },
    {
      id: "b2-p3",
      cefrLevel: "B2",
      lemma: "prendere con le pinze",
      italian: "È una notizia da prendere con le pinze.",
      croatian: "Tu vijest treba uzeti s rezervom.",
      usageTip:
        "Doslovno 'uzeti pincetom' — savršeno za kritičko komentiranje vijesti i glasina.",
      example: "Prendi le sue promesse con le pinze.",
    },
    {
      id: "b2-p4",
      cefrLevel: "B2",
      lemma: "non avere peli sulla lingua",
      italian: "Marco è diretto, non ha peli sulla lingua.",
      croatian: "Marco je izravan, bez dlake na jeziku.",
      usageTip:
        "Gotovo identičan idiom kao u hrvatskom! Označava osobu koja govori otvoreno.",
      example: "Quando qualcosa non va, non ha peli sulla lingua.",
    },
    {
      id: "b2-p5",
      cefrLevel: "B2",
      lemma: "tagliare corto",
      italian: "Per tagliare corto, abbiamo deciso di partire prima.",
      croatian: "Da skratim priču, odlučili smo krenuti ranije.",
      usageTip:
        "Izvrstan konektor kad želiš prijeći ravno na zaključak.",
      example: "Tagliamo corto e passiamo al punto principale.",
    },
    {
      id: "b2-p6",
      cefrLevel: "B2",
      lemma: "venire incontro",
      italian: "Cercheremo di venirvi incontro sulle scadenze.",
      croatian: "Pokušat ćemo vam izaći ususret oko rokova.",
      usageTip:
        "Nezamjenjiv poslovni i pregovarački izraz u talijanskom.",
      example: "Grazie per esserci venuti incontro!",
    },
  ],
  C1: [
    {
      id: "c1-p1",
      cefrLevel: "C1",
      lemma: "ciononostante",
      italian: "Le premesse erano incerte; ciononostante, abbiamo concluso l'accordo.",
      croatian: "Početne pretpostavke bile su neizvjesne; unatoč tome, sklopili smo dogovor.",
      usageTip:
        "Knjigovni i poslovni veznik visokog registra za suprotstavljanje bez grubog prekida.",
      example: "Il margine era stretto; ciononostante, il progetto ha retto.",
    },
    {
      id: "c1-p2",
      cefrLevel: "C1",
      lemma: "tutt'al più",
      italian: "Non è obbligatorio; tutt'al più possiamo rivederlo domani.",
      croatian: "Nije obavezno; u krajnjem slučaju možemo to pregledati sutra.",
      usageTip:
        "Suptilno ublažava zahtjev u raspravi ili pregovorima.",
      example: "Non preoccuparti, tutt'al più rimandiamo di un giorno.",
    },
    {
      id: "c1-p3",
      cefrLevel: "C1",
      lemma: "venire a capo",
      italian: "Dopo ore di analisi, siamo riusciti a venire a capo del problema.",
      croatian: "Nakon sati analize uspjeli smo stati na kraj problemu / dokučiti rješenje.",
      usageTip:
        "Idiomatski izraz za rješavanje složene, zamršene situacije.",
      example: "Non riesco proprio a venire a capo di questa clausola.",
    },
    {
      id: "c1-p4",
      cefrLevel: "C1",
      lemma: "stare a cuore",
      italian: "Questa questione ci sta particolarmente a cuore.",
      croatian: "Ovo nam je pitanje osobito priraslo srcu / iznimno važno.",
      usageTip:
        "Elegantan način za izražavanje osobnog ili profesionalnog prioriteta.",
      example: "Mi sta a cuore che il testo conservi la sua sfumatura.",
    },
    {
      id: "c1-p5",
      cefrLevel: "C1",
      lemma: "prendersela",
      italian: "Non prendertela, era solo una battuta innocua.",
      croatian: "Nemoj se ljutiti / uzeti to k srcu, bila je to samo bezazlena šala.",
      usageTip:
        "Klasični pronominalni glagol (verbo pronominale) u svakodnevnom živom govoru.",
      example: "Se l'è presa per un commento del tutto marginale.",
    },
    {
      id: "c1-p6",
      cefrLevel: "C1",
      lemma: "a ragion veduta",
      italian: "Affermo questo a ragion veduta, dopo aver esaminato tutti i dati.",
      croatian: "Tvrdim to s punim pokrićem / promišljeno, nakon što sam pregledao sve podatke.",
      usageTip:
        "C1 kolokacija koja daje težinu i autoritet argumentu.",
      example: "Ha preso questa decisione a ragion veduta.",
    },
  ],
};

/**
 * Returns 5 curated daily phrases for the given CEFR level,
 * deterministically rotated by the current local date.
 */
export function getDailyPhrasesForLevel(
  level: CefrLevel,
  date: Date = new Date()
): DailyPhraseItem[] {
  const pool = DAILY_PHRASES_BY_LEVEL[level] ?? DAILY_PHRASES_BY_LEVEL.A1;
  const daySeed =
    date.getFullYear() * 372 + date.getMonth() * 31 + date.getDate();
  const offset = daySeed % pool.length;

  const result: DailyPhraseItem[] = [];
  const count = Math.min(5, pool.length);
  for (let i = 0; i < count; i += 1) {
    result.push(pool[(offset + i) % pool.length]!);
  }
  return result;
}

export const ALL_DAILY_PHRASES: readonly DailyPhraseItem[] = [
  ...DAILY_PHRASES_BY_LEVEL.A1,
  ...DAILY_PHRASES_BY_LEVEL.A2,
  ...DAILY_PHRASES_BY_LEVEL.B1,
  ...DAILY_PHRASES_BY_LEVEL.B2,
];
