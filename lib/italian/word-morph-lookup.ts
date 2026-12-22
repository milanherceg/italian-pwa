import {
  DEFINITE_ARTICLES,
  PREPOSITION_BASES,
  PREPOSITION_MATRIX,
  type DefiniteArticle,
  type PrepositionBase,
} from "@/lib/curriculum/italian-alchemy";
import {
  ITALIAN_VERBS,
  VERB_TENSES,
  type ItalianVerbEntry,
  type VerbTenseKey,
} from "@/lib/verbs/italian-verbs";

export const WORD_PARTS_OF_SPEECH = [
  "Imenica",
  "Glagol",
  "Pridjev",
  "Zamjenica",
  "Član",
  "Prijedlog",
  "Spojeni prijedlog",
  "Prilog",
  "Veznik",
  "Broj",
  "Uzvik",
  "Izraz",
] as const;

export type WordPartOfSpeech = (typeof WORD_PARTS_OF_SPEECH)[number];

export const WORD_GENDERS = ["Muški rod", "Ženski rod", "Oba roda"] as const;
export type WordGender = (typeof WORD_GENDERS)[number];

export const WORD_NUMBERS = ["Jednina", "Množina", "Nepromjenjivo"] as const;
export type WordNumber = (typeof WORD_NUMBERS)[number];

export const WORD_PERSONS = [
  "1. lice jd.",
  "2. lice jd.",
  "3. lice jd.",
  "1. lice mn.",
  "2. lice mn.",
  "3. lice mn.",
] as const;
export type WordPerson = (typeof WORD_PERSONS)[number];

export interface WordInspectionResult {
  word: string;
  lemma: string;
  translationHr: string;
  otherMeaningsHr?: string[] | null;
  partOfSpeech: WordPartOfSpeech;
  gender?: WordGender | null;
  number?: WordNumber | null;
  person?: WordPerson | null;
  tenseOrMood?: string | null;
  grammarNoteHr?: string | null;
  source: "local" | "cache" | "ai";
}

export interface WordVocabHint {
  lemma?: string;
  translationHr?: string;
  partOfSpeech?: string;
  grammarNoteHr?: string;
  gender?: WordGender | null;
  number?: WordNumber | null;
  person?: WordPerson | null;
  tenseOrMood?: string | null;
}

const CACHE_STORAGE_KEY = "parla_word_morph_cache_v1";
const CACHE_MAX_ENTRIES = 500;
const AI_TIMEOUT_MS = 12_000;

interface CachedWordEntry {
  result: WordInspectionResult;
  lastUsedAt: number;
}

interface ClosedClassSpec {
  lemma: string;
  translationHr: string;
  otherMeaningsHr?: string[];
  partOfSpeech: WordPartOfSpeech;
  gender?: WordGender | null;
  number?: WordNumber | null;
  person?: WordPerson | null;
  grammarNoteHr?: string | null;
}

function normalizeTokenKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/^[«"'(¿¡[\s]+|[»"').,!?;:\]\s]+$/g, "");
}

function normalizeSentenceFingerprint(sentence: string): string {
  return sentence
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^\p{L}\p{N}'\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 96);
}

const ARTICLE_META: Record<
  DefiniteArticle,
  { gender: WordGender; number: WordNumber; meaningHr: string }
> = {
  il: {
    gender: "Muški rod",
    number: "Jednina",
    meaningHr: "određeni član (m. jd.)",
  },
  lo: {
    gender: "Muški rod",
    number: "Jednina",
    meaningHr: "određeni član (m. jd., ispred s+suglasnik, z, gn, ps)",
  },
  "l'": {
    gender: "Oba roda",
    number: "Jednina",
    meaningHr: "određeni član (jd., ispred samoglasnika)",
  },
  la: {
    gender: "Ženski rod",
    number: "Jednina",
    meaningHr: "određeni član (ž. jd.)",
  },
  i: {
    gender: "Muški rod",
    number: "Množina",
    meaningHr: "određeni član (m. mn.)",
  },
  gli: {
    gender: "Muški rod",
    number: "Množina",
    meaningHr: "određeni član (m. mn., ispred samoglasnika, s+sugl., z)",
  },
  le: {
    gender: "Ženski rod",
    number: "Množina",
    meaningHr: "određeni član (ž. mn.)",
  },
};

const PREP_GLOSS_HR: Record<PrepositionBase, string> = {
  a: "u / na / k",
  da: "od / iz / kod",
  di: "od / (genitiv)",
  in: "u",
  su: "na / o",
};

function buildClosedClassMap(): Map<string, ClosedClassSpec> {
  const map = new Map<string, ClosedClassSpec>();

  // 1. Definite articles
  for (const art of DEFINITE_ARTICLES) {
    const meta = ARTICLE_META[art];
    const extraPronoun =
      art === "lo"
        ? {
            otherMeaningsHr: ["ga (zamjenica)"],
            grammarNoteHr: "Određeni član (ili zamjenica 'ga' ispred glagola).",
          }
        : art === "la"
          ? {
              otherMeaningsHr: ["ju / je (zamjenica)"],
              grammarNoteHr: "Određeni član (ili zamjenica 'ju/je' ispred glagola).",
            }
          : art === "le"
              ? {
                  otherMeaningsHr: ["joj / ih (zamjenica)"],
                  grammarNoteHr: "Određeni član (ili zamjenica ispred glagola).",
                }
              : art === "gli"
                ? {
                    otherMeaningsHr: ["mu (zamjenica)"],
                    grammarNoteHr: "Određeni član (ili zamjenica 'mu' ispred glagola).",
                  }
                : undefined;

    map.set(art, {
      lemma: art,
      translationHr: meta.meaningHr,
      partOfSpeech: "Član",
      gender: meta.gender,
      number: meta.number,
      ...extraPronoun,
    });
  }

  // 2. Indefinite articles
  const indef: Array<[string, ClosedClassSpec]> = [
    [
      "un",
      {
        lemma: "uno",
        translationHr: "neodređeni član (jedan / neki)",
        partOfSpeech: "Član",
        gender: "Muški rod",
        number: "Jednina",
      },
    ],
    [
      "uno",
      {
        lemma: "uno",
        translationHr: "neodređeni član (jedan / neki)",
        partOfSpeech: "Član",
        gender: "Muški rod",
        number: "Jednina",
        grammarNoteHr: "Koristi se ispred s+suglasnik, z, gn, ps, x, y.",
      },
    ],
    [
      "una",
      {
        lemma: "uno",
        translationHr: "neodređeni član (jedna / neka)",
        partOfSpeech: "Član",
        gender: "Ženski rod",
        number: "Jednina",
      },
    ],
    [
      "un'",
      {
        lemma: "uno",
        translationHr: "neodređeni član (jedna / neka)",
        partOfSpeech: "Član",
        gender: "Ženski rod",
        number: "Jednina",
        grammarNoteHr: "Elidirani ženski neodređeni član ispred samoglasnika.",
      },
    ],
  ];
  for (const [k, v] of indef) map.set(k, v);

  // 3. Articulated prepositions (reusing PREPOSITION_MATRIX from italian-alchemy.ts)
  for (const prep of PREPOSITION_BASES) {
    for (const art of DEFINITE_ARTICLES) {
      const fused = PREPOSITION_MATRIX[prep][art];
      const artMeta = ARTICLE_META[art];
      const isPartitive = prep === "di";
      map.set(fused, {
        lemma: `${prep} + ${art}`,
        translationHr: isPartitive
          ? `${PREP_GLOSS_HR[prep]} · neki / malo`
          : PREP_GLOSS_HR[prep],
        partOfSpeech: "Spojeni prijedlog",
        gender: artMeta.gender,
        number: artMeta.number,
        grammarNoteHr: isPartitive
          ? `Spojeni prijedlog: ${prep} + ${art} (često i partitivni član).`
          : `Spojeni prijedlog: ${prep} + ${art}.`,
      });
    }
  }

  // 4. Subject, object, reflexive & combined pronouns
  const pronouns: Array<[string, ClosedClassSpec]> = [
    [
      "io",
      {
        lemma: "io",
        translationHr: "ja",
        partOfSpeech: "Zamjenica",
        person: "1. lice jd.",
        number: "Jednina",
      },
    ],
    [
      "tu",
      {
        lemma: "tu",
        translationHr: "ti",
        partOfSpeech: "Zamjenica",
        person: "2. lice jd.",
        number: "Jednina",
      },
    ],
    [
      "lui",
      {
        lemma: "lui",
        translationHr: "on",
        partOfSpeech: "Zamjenica",
        gender: "Muški rod",
        person: "3. lice jd.",
        number: "Jednina",
      },
    ],
    [
      "lei",
      {
        lemma: "lei",
        translationHr: "ona / Vi (persiranje)",
        partOfSpeech: "Zamjenica",
        gender: "Ženski rod",
        person: "3. lice jd.",
        number: "Jednina",
        grammarNoteHr: "Veliko slovo 'Lei' označava učtivo oslovljavanje (Vi).",
      },
    ],
    [
      "noi",
      {
        lemma: "noi",
        translationHr: "mi",
        partOfSpeech: "Zamjenica",
        person: "1. lice mn.",
        number: "Množina",
      },
    ],
    [
      "voi",
      {
        lemma: "voi",
        translationHr: "vi",
        partOfSpeech: "Zamjenica",
        person: "2. lice mn.",
        number: "Množina",
      },
    ],
    [
      "loro",
      {
        lemma: "loro",
        translationHr: "oni / one",
        partOfSpeech: "Zamjenica",
        person: "3. lice mn.",
        number: "Množina",
      },
    ],
    [
      "mi",
      {
        lemma: "mi",
        translationHr: "me / mi / se",
        partOfSpeech: "Zamjenica",
        person: "1. lice jd.",
        number: "Jednina",
        grammarNoteHr: "Nenaglašena povratna ili osobna zamjenica (1. lice jd.).",
      },
    ],
    [
      "ti",
      {
        lemma: "ti",
        translationHr: "te / ti / se",
        partOfSpeech: "Zamjenica",
        person: "2. lice jd.",
        number: "Jednina",
        grammarNoteHr: "Nenaglašena povratna ili osobna zamjenica (2. lice jd.).",
      },
    ],
    [
      "si",
      {
        lemma: "si",
        translationHr: "se / sebi",
        partOfSpeech: "Zamjenica",
        person: "3. lice jd.",
        grammarNoteHr: "Povratna zamjenica (3. lice jd./mn.) ili bezlični 'si'.",
      },
    ],
    [
      "ci",
      {
        lemma: "ci",
        translationHr: "nas / nam / tamo",
        partOfSpeech: "Zamjenica",
        person: "1. lice mn.",
        number: "Množina",
        grammarNoteHr: "Zamjenica za 1. lice mn. ili mjesna čestica ('tamo', 'u tome').",
      },
    ],
    [
      "vi",
      {
        lemma: "vi",
        translationHr: "vas / vam / se",
        partOfSpeech: "Zamjenica",
        person: "2. lice mn.",
        number: "Množina",
      },
    ],
    [
      "li",
      {
        lemma: "li",
        translationHr: "ih (m. mn.)",
        partOfSpeech: "Zamjenica",
        gender: "Muški rod",
        number: "Množina",
      },
    ],
    [
      "ne",
      {
        lemma: "ne",
        translationHr: "toga / o tome / ih (partitivno)",
        partOfSpeech: "Zamjenica",
        number: "Nepromjenjivo",
        grammarNoteHr: "Zamjenjuje 'di + imenica' (količina ili tema).",
      },
    ],
    [
      "glielo",
      {
        lemma: "gli + lo",
        translationHr: "mu/joj/im ga",
        partOfSpeech: "Zamjenica",
        gender: "Muški rod",
        number: "Jednina",
        grammarNoteHr: "Spojena zamjenica: gli + lo.",
      },
    ],
    [
      "gliela",
      {
        lemma: "gli + la",
        translationHr: "mu/joj/im ju",
        partOfSpeech: "Zamjenica",
        gender: "Ženski rod",
        number: "Jednina",
        grammarNoteHr: "Spojena zamjenica: gli + la.",
      },
    ],
    [
      "glieli",
      {
        lemma: "gli + li",
        translationHr: "mu/joj/im ih (m.)",
        partOfSpeech: "Zamjenica",
        gender: "Muški rod",
        number: "Množina",
        grammarNoteHr: "Spojena zamjenica: gli + li.",
      },
    ],
    [
      "gliele",
      {
        lemma: "gli + le",
        translationHr: "mu/joj/im ih (ž.)",
        partOfSpeech: "Zamjenica",
        gender: "Ženski rod",
        number: "Množina",
        grammarNoteHr: "Spojena zamjenica: gli + le.",
      },
    ],
    [
      "gliene",
      {
        lemma: "gli + ne",
        translationHr: "mu/joj/im toga",
        partOfSpeech: "Zamjenica",
        number: "Nepromjenjivo",
        grammarNoteHr: "Spojena zamjenica: gli + ne.",
      },
    ],
    [
      "me ne",
      {
        lemma: "mi + ne",
        translationHr: "toga (za mene) / odavde",
        partOfSpeech: "Zamjenica",
        number: "Nepromjenjivo",
        grammarNoteHr: "Spojena zamjenica: mi + ne.",
      },
    ],
    [
      "te ne",
      {
        lemma: "ti + ne",
        translationHr: "toga (za tebe)",
        partOfSpeech: "Zamjenica",
        number: "Nepromjenjivo",
        grammarNoteHr: "Spojena zamjenica: ti + ne.",
      },
    ],
    [
      "ce ne",
      {
        lemma: "ci + ne",
        translationHr: "toga (za nas)",
        partOfSpeech: "Zamjenica",
        number: "Nepromjenjivo",
        grammarNoteHr: "Spojena zamjenica: ci + ne.",
      },
    ],
    [
      "me",
      {
        lemma: "me",
        translationHr: "mene / meni",
        partOfSpeech: "Zamjenica",
        person: "1. lice jd.",
        number: "Jednina",
      },
    ],
    [
      "te",
      {
        lemma: "te",
        translationHr: "tebe / tebi",
        partOfSpeech: "Zamjenica",
        person: "2. lice jd.",
        number: "Jednina",
      },
    ],
    [
      "se",
      {
        lemma: "se",
        translationHr: "ako (veznik) / sebe",
        partOfSpeech: "Veznik",
        number: "Nepromjenjivo",
        otherMeaningsHr: ["sebe (zamjenica)"],
      },
    ],
  ];
  for (const [k, v] of pronouns) map.set(k, v);

  // 5. High-frequency prepositions, conjunctions, adverbs, question words
  const invariables: Array<[string, ClosedClassSpec]> = [
    ["di", { lemma: "di", translationHr: "od / (genitiv)", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["a", { lemma: "a", translationHr: "u / na / k", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["da", { lemma: "da", translationHr: "od / iz / kod", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["in", { lemma: "in", translationHr: "u", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["con", { lemma: "con", translationHr: "s / sa", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["su", { lemma: "su", translationHr: "na / o", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["per", { lemma: "per", translationHr: "za / kroz / po", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["tra", { lemma: "tra", translationHr: "između / za (vrijeme)", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["fra", { lemma: "fra", translationHr: "između / za (vrijeme)", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["senza", { lemma: "senza", translationHr: "bez", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["verso", { lemma: "verso", translationHr: "prema / oko", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["fino", { lemma: "fino", translationHr: "do / sve do", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["contro", { lemma: "contro", translationHr: "protiv", partOfSpeech: "Prijedlog", number: "Nepromjenjivo" }],
    ["sopra", { lemma: "sopra", translationHr: "iznad / na", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["sotto", { lemma: "sotto", translationHr: "ispod", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["dentro", { lemma: "dentro", translationHr: "unutra", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["fuori", { lemma: "fuori", translationHr: "vani", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["e", { lemma: "e", translationHr: "i", partOfSpeech: "Veznik", number: "Nepromjenjivo" }],
    ["ed", { lemma: "e", translationHr: "i", partOfSpeech: "Veznik", number: "Nepromjenjivo", grammarNoteHr: "Oblik veznika 'e' ispred riječi na 'e-'." }],
    ["ma", { lemma: "ma", translationHr: "ali", partOfSpeech: "Veznik", number: "Nepromjenjivo" }],
    ["però", { lemma: "però", translationHr: "međutim / ali", partOfSpeech: "Veznik", number: "Nepromjenjivo" }],
    ["o", { lemma: "o", translationHr: "ili", partOfSpeech: "Veznik", number: "Nepromjenjivo" }],
    ["oppure", { lemma: "oppure", translationHr: "ili / odnosno", partOfSpeech: "Veznik", number: "Nepromjenjivo" }],
    ["mentre", { lemma: "mentre", translationHr: "dok", partOfSpeech: "Veznik", number: "Nepromjenjivo" }],
    ["quindi", { lemma: "quindi", translationHr: "dakle / stoga", partOfSpeech: "Veznik", number: "Nepromjenjivo" }],
    ["allora", { lemma: "allora", translationHr: "onda / dakle", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["che", { lemma: "che", translationHr: "što / koji / da", partOfSpeech: "Veznik", number: "Nepromjenjivo", grammarNoteHr: "Može biti odnosna zamjenica ('koji'), upitna riječ ('što') ili veznik ('da')." }],
    ["chi", { lemma: "chi", translationHr: "tko", partOfSpeech: "Zamjenica", number: "Nepromjenjivo" }],
    ["dove", { lemma: "dove", translationHr: "gdje / kamo", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["quando", { lemma: "quando", translationHr: "kada", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["come", { lemma: "come", translationHr: "kako / kao", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["perché", { lemma: "perché", translationHr: "zašto / zato što", partOfSpeech: "Veznik", number: "Nepromjenjivo" }],
    ["quanto", { lemma: "quanto", translationHr: "koliko", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["quale", { lemma: "quale", translationHr: "koji / kakav", partOfSpeech: "Zamjenica", gender: "Oba roda", number: "Jednina" }],
    ["quali", { lemma: "quale", translationHr: "koji / kakvi", partOfSpeech: "Zamjenica", gender: "Oba roda", number: "Množina" }],
    ["non", { lemma: "non", translationHr: "ne", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["più", { lemma: "più", translationHr: "više", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["molto", { lemma: "molto", translationHr: "jako / mnogo", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["poco", { lemma: "poco", translationHr: "malo", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["troppo", { lemma: "troppo", translationHr: "previše", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["abbastanza", { lemma: "abbastanza", translationHr: "dovoljno / prilično", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["anche", { lemma: "anche", translationHr: "također / i", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["sempre", { lemma: "sempre", translationHr: "uvijek", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["mai", { lemma: "mai", translationHr: "nikad / ikad", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["già", { lemma: "già", translationHr: "već", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["ancora", { lemma: "ancora", translationHr: "još / ponovno", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["subito", { lemma: "subito", translationHr: "odmah", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["ora", { lemma: "ora", translationHr: "sada", partOfSpeech: "Prilog", number: "Nepromjenjivo", otherMeaningsHr: ["sat (imenica ž. r.)"] }],
    ["adesso", { lemma: "adesso", translationHr: "sada", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["oggi", { lemma: "oggi", translationHr: "danas", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["domani", { lemma: "domani", translationHr: "sutra", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["ieri", { lemma: "ieri", translationHr: "jučer", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["qui", { lemma: "qui", translationHr: "ovdje", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["qua", { lemma: "qua", translationHr: "ovdje", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["lì", { lemma: "lì", translationHr: "tamo", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["là", { lemma: "là", translationHr: "ondje / tamo", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["bene", { lemma: "bene", translationHr: "dobro", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["male", { lemma: "male", translationHr: "loše", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["sì", { lemma: "sì", translationHr: "da", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["no", { lemma: "no", translationHr: "ne", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["forse", { lemma: "forse", translationHr: "možda", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["poi", { lemma: "poi", translationHr: "zatim / poslije", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["prima", { lemma: "prima", translationHr: "prije / prvo", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["dopo", { lemma: "dopo", translationHr: "poslije / nakon", partOfSpeech: "Prilog", number: "Nepromjenjivo" }],
    ["ciao", { lemma: "ciao", translationHr: "bok / ćao", partOfSpeech: "Uzvik", number: "Nepromjenjivo" }],
    ["grazie", { lemma: "grazie", translationHr: "hvala", partOfSpeech: "Uzvik", number: "Nepromjenjivo" }],
    ["prego", { lemma: "prego", translationHr: "molim / izvolite", partOfSpeech: "Uzvik", number: "Nepromjenjivo" }],
    ["scusa", { lemma: "scusare", translationHr: "oprosti", partOfSpeech: "Uzvik", number: "Nepromjenjivo", grammarNoteHr: "Također 2. lice jd. imperativa glagola 'scusare'." }],
    ["scusi", { lemma: "scusare", translationHr: "oprostite (Vi)", partOfSpeech: "Uzvik", number: "Nepromjenjivo", grammarNoteHr: "Učtivo oslovljavanje (imperativ / konjunktiv od 'scusare')." }],
  ];
  for (const [k, v] of invariables) map.set(k, v);

  return map;
}

let cachedClosedClassMap: Map<string, ClosedClassSpec> | null = null;
function getClosedClassMap(): Map<string, ClosedClassSpec> {
  if (!cachedClosedClassMap) {
    cachedClosedClassMap = buildClosedClassMap();
  }
  return cachedClosedClassMap;
}

interface VerbIndexCandidate {
  entry: ItalianVerbEntry;
  person: WordPerson | null;
  tenseLabel: string;
  isReflexiveBare?: boolean;
  isParticiple?: boolean;
}

const TENSE_LABEL_MAP: Record<VerbTenseKey, string> = Object.fromEntries(
  VERB_TENSES.map((t) => [t.key, t.label])
) as Record<VerbTenseKey, string>;

const INDEX_TO_PERSON: readonly WordPerson[] = [
  "1. lice jd.",
  "2. lice jd.",
  "3. lice jd.",
  "1. lice mn.",
  "2. lice mn.",
  "3. lice mn.",
];

let cachedVerbIndex: Map<string, VerbIndexCandidate[]> | null = null;

function pushVerbCandidate(
  map: Map<string, VerbIndexCandidate[]>,
  form: string,
  candidate: VerbIndexCandidate
) {
  const key = normalizeTokenKey(form);
  if (!key) return;
  const list = map.get(key);
  if (!list) {
    map.set(key, [candidate]);
    return;
  }
  const already = list.some(
    (c) =>
      c.entry.infinitive === candidate.entry.infinitive &&
      c.person === candidate.person &&
      c.tenseLabel === candidate.tenseLabel
  );
  if (!already) {
    list.push(candidate);
  }
}

function getVerbIndex(): Map<string, VerbIndexCandidate[]> {
  if (cachedVerbIndex) return cachedVerbIndex;
  const map = new Map<string, VerbIndexCandidate[]>();

  for (const entry of ITALIAN_VERBS) {
    // 1. Infinitive
    pushVerbCandidate(map, entry.infinitive, {
      entry,
      person: null,
      tenseLabel: "Infinitiv",
    });

    // 2. Conjugations across all defined tenses
    for (const [tenseKey, tuple] of Object.entries(entry.conjugations)) {
      if (!tuple) continue;
      const tenseLabel =
        TENSE_LABEL_MAP[tenseKey as VerbTenseKey] ?? tenseKey;

      for (let i = 0; i < tuple.length; i += 1) {
        const rawForm = tuple[i];
        if (!rawForm) continue;
        const person = INDEX_TO_PERSON[i] ?? null;

        pushVerbCandidate(map, rawForm, {
          entry,
          person,
          tenseLabel,
        });

        // Index bare verb form for reflexive verbs (e.g. "mi sveglio" -> "sveglio")
        const reflMatch = rawForm.match(/^(?:mi|ti|si|ci|vi)\s+(.+)$/i);
        if (reflMatch?.[1]) {
          pushVerbCandidate(map, reflMatch[1], {
            entry,
            person,
            tenseLabel,
            isReflexiveBare: true,
          });
        }

        // Index past participle from passato_prossimo (e.g. "ho mangiato" -> "mangiato")
        if (tenseKey === "passato_prossimo") {
          const parts = rawForm.trim().split(/\s+/);
          const participle = parts[parts.length - 1];
          if (participle && parts.length >= 2) {
            pushVerbCandidate(map, participle, {
              entry,
              person: null,
              tenseLabel: "Passato prossimo (particip)",
              isParticiple: true,
            });
            if (participle.endsWith("o")) {
              const stem = participle.slice(0, -1);
              for (const ending of ["a", "i", "e"]) {
                pushVerbCandidate(map, `${stem}${ending}`, {
                  entry,
                  person: null,
                  tenseLabel: "Passato prossimo (particip)",
                  isParticiple: true,
                });
              }
            }
          }
        }
      }
    }
  }

  cachedVerbIndex = map;
  return map;
}

function pickBestVerbCandidate(
  candidates: VerbIndexCandidate[],
  sentence: string
): { best: VerbIndexCandidate; note?: string } {
  if (candidates.length === 1) {
    const only = candidates[0]!;
    return {
      best: only,
      note: only.isReflexiveBare ? "Povratni glagol" : undefined,
    };
  }

  const lowerSent = ` ${normalizeSentenceFingerprint(sentence)} `;

  // Disambiguate common subject pronouns in sentence
  let preferredPerson: WordPerson | null = null;
  if (/\bio\b/.test(lowerSent)) preferredPerson = "1. lice jd.";
  else if (/\btu\b/.test(lowerSent)) preferredPerson = "2. lice jd.";
  else if (/\b(?:lui|lei|esso|essa)\b/.test(lowerSent))
    preferredPerson = "3. lice jd.";
  else if (/\bnoi\b/.test(lowerSent)) preferredPerson = "1. lice mn.";
  else if (/\bvoi\b/.test(lowerSent)) preferredPerson = "2. lice mn.";
  else if (/\bloro\b/.test(lowerSent)) preferredPerson = "3. lice mn.";

  // Prefer indicative / presente over congiuntivo when ambiguous (e.g. io/tu/lui in congiuntivo)
  const scored = [...candidates].sort((a, b) => {
    const score = (c: VerbIndexCandidate) => {
      let s = 0;
      if (preferredPerson && c.person === preferredPerson) s += 10;
      if (c.tenseLabel === "Prezent") s += 5;
      if (!c.isParticiple) s += 3;
      if (!c.isReflexiveBare) s += 2;
      if (c.tenseLabel === "Infinitiv") s += 1;
      return s;
    };
    return score(b) - score(a);
  });

  const best = scored[0]!;
  const alt = scored.find(
    (c) =>
      c.person !== best.person ||
      c.tenseLabel !== best.tenseLabel ||
      c.entry.infinitive !== best.entry.infinitive
  );

  let note = best.isReflexiveBare ? "Povratni glagol" : undefined;
  if (alt && best.entry.infinitive === alt.entry.infinitive && alt.person && best.person && alt.person !== best.person) {
    note = `Također ${alt.person} (${alt.tenseLabel.toLowerCase()}).`;
  } else if (alt && best.entry.infinitive !== alt.entry.infinitive) {
    note = `Može biti i od glagola '${alt.entry.infinitive}' (${alt.entry.croatian}).`;
  }

  return { best, note };
}

function normalizePosFromHint(raw?: string): WordPartOfSpeech | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v.includes("spojeni")) return "Spojeni prijedlog";
  if (v.includes("imenica") || v.includes("noun")) return "Imenica";
  if (v.includes("glagol") || v.includes("verb")) return "Glagol";
  if (v.includes("pridjev") || v.includes("adj")) return "Pridjev";
  if (v.includes("zamjenica") || v.includes("pron")) return "Zamjenica";
  if (v.includes("član") || v.includes("clan") || v.includes("art")) return "Član";
  if (v.includes("prijedlog") || v.includes("prep")) return "Prijedlog";
  if (v.includes("prilog") || v.includes("adv")) return "Prilog";
  if (v.includes("veznik") || v.includes("conj")) return "Veznik";
  if (v.includes("broj") || v.includes("num")) return "Broj";
  if (v.includes("uzvik") || v.includes("interj")) return "Uzvik";
  if (v.includes("izraz") || v.includes("phrase") || v.includes("expr")) return "Izraz";
  return null;
}

export function resolveWordLocal(params: {
  word: string;
  sentence: string;
  vocabHint?: WordVocabHint;
}): WordInspectionResult | null {
  const cleanWord = params.word.trim();
  const key = normalizeTokenKey(cleanWord);
  if (!key) return null;

  const closedMatch = getClosedClassMap().get(key);
  const verbCandidates = getVerbIndex().get(key);
  const verbMatch = verbCandidates
    ? pickBestVerbCandidate(verbCandidates, params.sentence)
    : null;

  // 1. If caller supplied a rich vocabHint (e.g. Reader StoryToken), honor its contextual
  //    Croatian translation and enrich with local morphology!
  const hintTranslation = params.vocabHint?.translationHr?.trim();
  if (hintTranslation && params.vocabHint) {
    const hint = params.vocabHint;
    const hintPos =
      normalizePosFromHint(hint.partOfSpeech) ??
      normalizePosFromHint(hint.grammarNoteHr);

    if (verbMatch && (!hintPos || hintPos === "Glagol")) {
      return {
        word: cleanWord,
        lemma: hint.lemma?.trim() || verbMatch.best.entry.infinitive,
        translationHr: hintTranslation,
        otherMeaningsHr:
          verbMatch.best.entry.croatian !== hintTranslation
            ? [verbMatch.best.entry.croatian]
            : null,
        partOfSpeech: "Glagol",
        gender: null,
        number: null,
        person: hint.person ?? verbMatch.best.person,
        tenseOrMood: hint.tenseOrMood ?? verbMatch.best.tenseLabel,
        grammarNoteHr: hint.grammarNoteHr?.trim() || verbMatch.note || null,
        source: "local",
      };
    }

    if (closedMatch && (!hintPos || hintPos === closedMatch.partOfSpeech)) {
      return {
        word: cleanWord,
        lemma: hint.lemma?.trim() || closedMatch.lemma,
        translationHr: hintTranslation,
        partOfSpeech: closedMatch.partOfSpeech,
        gender: hint.gender ?? closedMatch.gender ?? null,
        number: hint.number ?? closedMatch.number ?? null,
        person: hint.person ?? closedMatch.person ?? null,
        tenseOrMood: hint.tenseOrMood ?? null,
        grammarNoteHr: hint.grammarNoteHr?.trim() || closedMatch.grammarNoteHr || null,
        source: "local",
      };
    }

    if (hintPos) {
      return {
        word: cleanWord,
        lemma: hint.lemma?.trim() || cleanWord,
        translationHr: hintTranslation,
        partOfSpeech: hintPos,
        gender: hint.gender ?? null,
        number: hint.number ?? null,
        person: hint.person ?? null,
        tenseOrMood: hint.tenseOrMood ?? null,
        grammarNoteHr: hint.grammarNoteHr?.trim() || null,
        source: "local",
      };
    }
  }

  // 2. Closed-class table (articles, articulated prepositions, pronouns, conjunctions, adverbs)
  if (closedMatch) {
    // Disambiguate "sono" etc.: "sono" is NOT in closedClass, it's in verbMatch.
    // "lei" / "Lei" handling:
    const isPoliteLei =
      key === "lei" &&
      cleanWord[0] === "L" &&
      !/^\s*lei\b/i.test(params.sentence.trim().slice(0, 3)) === false;

    return {
      word: cleanWord,
      lemma: closedMatch.lemma,
      translationHr: isPoliteLei ? "Vi (učtivo oslovljavanje)" : closedMatch.translationHr,
      otherMeaningsHr: closedMatch.otherMeaningsHr ?? null,
      partOfSpeech: closedMatch.partOfSpeech,
      gender: closedMatch.gender ?? null,
      number: closedMatch.number ?? null,
      person: closedMatch.person ?? null,
      tenseOrMood: null,
      grammarNoteHr: closedMatch.grammarNoteHr ?? null,
      source: "local",
    };
  }

  // 3. Verb bank reverse-index
  if (verbMatch) {
    const { best, note } = verbMatch;
    return {
      word: cleanWord,
      lemma: best.entry.infinitive,
      translationHr: best.entry.croatian,
      partOfSpeech: "Glagol",
      gender: null,
      number: null,
      person: best.person,
      tenseOrMood: best.tenseLabel,
      grammarNoteHr: note ?? null,
      source: "local",
    };
  }

  return null;
}

function readCacheMap(): Record<string, CachedWordEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, CachedWordEntry>;
  } catch {
    return {};
  }
}

function writeCacheMap(map: Record<string, CachedWordEntry>): void {
  if (typeof window === "undefined") return;
  try {
    const entries = Object.entries(map);
    if (entries.length > CACHE_MAX_ENTRIES) {
      entries.sort(
        (a, b) => (b[1]?.lastUsedAt ?? 0) - (a[1]?.lastUsedAt ?? 0)
      );
      const trimmed = Object.fromEntries(entries.slice(0, CACHE_MAX_ENTRIES));
      window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(trimmed));
      return;
    }
    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function makeCacheKeys(word: string, sentence: string): {
  exactKey: string;
  wordFallbackKey: string;
} {
  const normWord = normalizeTokenKey(word);
  const fp = normalizeSentenceFingerprint(sentence);
  return {
    exactKey: `${normWord}::${fp}`,
    wordFallbackKey: `${normWord}::*`,
  };
}

export function getCachedWordInspection(
  word: string,
  sentence: string
): WordInspectionResult | null {
  const { exactKey, wordFallbackKey } = makeCacheKeys(word, sentence);
  const map = readCacheMap();
  const hit = map[exactKey] ?? (typeof navigator !== "undefined" && !navigator.onLine ? map[wordFallbackKey] : undefined);
  if (!hit?.result) return null;

  hit.lastUsedAt = Date.now();
  writeCacheMap(map);

  return {
    ...hit.result,
    word: word.trim() || hit.result.word,
    source: "cache",
  };
}

export function setCachedWordInspection(
  word: string,
  sentence: string,
  result: WordInspectionResult
): void {
  const { exactKey, wordFallbackKey } = makeCacheKeys(word, sentence);
  const map = readCacheMap();
  const now = Date.now();
  map[exactKey] = { result, lastUsedAt: now };
  map[wordFallbackKey] = { result, lastUsedAt: now };
  writeCacheMap(map);
}

export async function inspectWordMorphology(params: {
  word: string;
  sentence: string;
  vocabHint?: WordVocabHint;
  signal?: AbortSignal;
}): Promise<{
  result: WordInspectionResult | null;
  errorHr?: string;
  offline?: boolean;
}> {
  const local = resolveWordLocal({
    word: params.word,
    sentence: params.sentence,
    vocabHint: params.vocabHint,
  });
  if (local) {
    return { result: local };
  }

  const cached = getCachedWordInspection(params.word, params.sentence);
  if (cached) {
    return { result: cached };
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      result: null,
      offline: true,
      errorHr: "Detaljna analiza za ovu riječ zahtijeva internetsku vezu.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  params.signal?.addEventListener("abort", onExternalAbort, { once: true });

  try {
    const res = await fetch("/api/word-inspect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        word: params.word.trim(),
        sentence: params.sentence.trim(),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      return {
        result: null,
        errorHr:
          errBody?.error ||
          "Analiza riječi trenutno nije dostupna. Pokušaj ponovno.",
      };
    }

    const data = (await res.json()) as WordInspectionResult;
    const normalizedResult: WordInspectionResult = {
      ...data,
      word: params.word.trim(),
      source: "ai",
    };
    setCachedWordInspection(params.word, params.sentence, normalizedResult);
    return { result: normalizedResult };
  } catch (err) {
    if (params.signal?.aborted) {
      return { result: null };
    }
    const isAbort = err instanceof Error && err.name === "AbortError";
    if (isAbort) {
      return {
        result: null,
        errorHr: "Analiza je trajala predugo. Pokušaj ponovno.",
      };
    }
    return {
      result: null,
      offline: true,
      errorHr: "Detaljna analiza za ovu riječ zahtijeva internetsku vezu.",
    };
  } finally {
    clearTimeout(timer);
    params.signal?.removeEventListener("abort", onExternalAbort);
  }
}
