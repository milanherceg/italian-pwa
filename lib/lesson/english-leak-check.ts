/**
 * Shared English leak detection and local gloss normalization helpers.
 * Used by both `scripts/purge-all-english.ts` and `scripts/generate-lessons.ts`.
 */

export const EXACT_ENGLISH_GLOSS_MAP: Record<string, string> = {
  "bill / check": "račun",
  "bill/check": "račun",
  "the bill": "račun",
  "the check": "račun",
  "cash register / checkout": "blagajna",
  "cash register/checkout": "blagajna",
  "cash register": "blagajna",
  "checkout": "blagajna",
  "table": "stol",
  "croissant": "kroasan",
  "cappuccino": "kapučino",
  "coffee": "kava",
  "water": "voda",
  "waiter": "konobar",
  "waitress": "konobarica",
  "ticket": "karta",
  "bread": "kruh",
  "morning": "jutro",
  "good morning": "dobro jutro",
  "good afternoon": "dobar dan",
  "good evening": "dobra večer",
  "good night": "laku noć",
  "hello": "bok, dobar dan",
  "goodbye": "doviđenja",
  "please": "molim",
  "thank you": "hvala",
  "thanks": "hvala",
  "excuse me": "oprostite",
  "sorry": "žao mi je",
  "also, too": "također, i",
  "but": "ali",
  "very, a lot": "jako, puno",
  "mister, gentleman": "gospodin",
  "madam, mrs.": "gospođa",
  "you're welcome, please": "molim, izvolite",
  "always": "uvijek",
  "mirror": "ogledalo",
  "free time": "slobodno vrijeme",
  "hobby, pastime": "hobi, razonoda",
  "espresso coffee": "espresso kava",
  "bar counter": "šank u kafiću",
  "fitting room": "kabina za presvlačenje",
  "to try (on)": "isprobati",
  "to clean (the house)": "čistiti (kuću)",
  "to take a walk / go for a spin": "prošetati se",
  "maybe / if only / i wish": "možda / kad bi barem",
  "maybe, i'd love to (interjection)": "možda, rado bih (uzvik)",
  "adverb": "prilog",
  "conjunction": "veznik",
  "masculine noun": "imenica m. r.",
  "feminine noun": "imenica ž. r.",
  "interjection": "uzvik",
  "verb": "glagol",
  "noun": "imenica",
  "adjective": "pridjev",
  "preposition": "prijedlog",
  "pronoun": "zamjenica",
  "article": "član",
  "definite article": "određeni član",
  "indefinite article": "neodređeni član",
  "prepositional phrase": "prijedložni izraz",
  "verb (1st sg. conditional)": "glagol (1. l. jd. kondicionala)",
  "verb (1st sg. present)": "glagol (1. l. jd. prezenta)",
  "verb (2nd sg. present)": "glagol (2. l. jd. prezenta)",
  "verb (1st pl. present)": "glagol (1. l. mn. prezenta)",
  "monday": "ponedjeljak",
  "tuesday": "utorak",
  "wednesday": "srijeda",
  "thursday": "četvrtak",
  "friday": "petak",
  "saturday": "subota",
  "sunday": "nedjelja",
  "january": "siječanj",
  "february": "veljača",
  "march": "ožujak",
  "april": "travanj",
  "may": "svibanj",
  "june": "lipanj",
  "july": "srpanj",
  "august": "kolovoz",
  "september": "rujan",
  "october": "listopad",
  "november": "studeni",
  "december": "prosinac",
  "appointment / date": "sastanak / dogovor",
  "schedule / timetable": "raspored / vozni red",
  "appointment": "sastanak",
  "schedule": "raspored",
  "timetable": "vozni red",
  "tomorrow": "sutra",
  "week": "tjedan",
  "month": "mjesec",
};

/**
 * 250+ frequent English words (excluding Croatian/Italian homographs like
 * `bar`, `park`, `hotel`, `put`, `red`, `sin`, `dan`, `on`, `do`, `to`, `no`,
 * `espresso`, `pizza`, `sport`, `film`, `radio`).
 */
export const COMMON_ENGLISH_WORDS: readonly string[] = [
  "the", "and", "but", "bill", "check", "table", "cash", "register", "checkout",
  "croissant", "coffee", "water", "house", "room", "street", "train", "ticket",
  "waiter", "waitress", "morning", "evening", "afternoon", "night", "please",
  "thank", "thanks", "excuse", "sorry", "where", "when", "what", "who", "whom",
  "whose", "which", "how", "why", "with", "without", "from", "into", "onto",
  "about", "above", "below", "under", "over", "between", "through", "during",
  "before", "after", "since", "until", "while", "very", "also", "too",
  "because", "however", "therefore", "although", "though", "unless", "whether",
  "either", "neither", "both", "each", "every", "many", "much", "more", "most",
  "some", "any", "none", "nothing", "something", "someone", "anyone",
  "everyone", "everything", "anything", "always", "never", "often", "sometimes",
  "usually", "already", "still", "yet", "soon", "today", "tomorrow",
  "yesterday", "tonight", "week", "month", "year", "hour", "minute", "second",
  "time", "day", "place", "work", "home", "office", "school", "shop", "store",
  "market", "restaurant", "station", "airport", "city", "town", "village",
  "country", "world", "people", "person", "man", "woman", "child", "children",
  "friend", "family", "mother", "father", "brother", "sister", "husband",
  "wife", "boy", "girl", "mister", "gentleman", "madam", "mrs", "sir", "lady",
  "good", "bad", "big", "small", "large", "little", "long", "short", "high",
  "low", "new", "old", "young", "first", "last", "next", "other", "another",
  "same", "different", "right", "wrong", "true", "false", "easy", "hard",
  "difficult", "important", "possible", "necessary", "available", "free",
  "open", "closed", "ready", "hungry", "thirsty", "tired", "happy", "sad",
  "angry", "afraid", "sure", "certain", "clear", "natural", "polite",
  "direct", "have", "has", "had", "having", "does", "did", "done", "doing",
  "make", "made", "making", "take", "took", "taken", "taking", "give", "gave",
  "given", "giving", "goes", "went", "gone", "going", "come", "came",
  "coming", "see", "saw", "seen", "look", "looking", "want", "wanted", "need",
  "needed", "know", "knew", "known", "think", "thought", "say", "said", "tell",
  "told", "ask", "asked", "speak", "spoke", "talk", "talked", "read", "write",
  "wrote", "written", "listen", "hear", "heard", "eat", "ate", "drink",
  "drank", "buy", "bought", "pay", "paid", "cost", "wait", "walk", "run",
  "stay", "leave", "left", "arrive", "arrived", "start", "begin", "stop",
  "finish", "try", "tried", "use", "used", "worked", "live", "lived", "love",
  "like", "prefer", "order", "ordered", "reserve", "booked", "would", "could",
  "should", "will", "shall", "must", "might", "may", "can", "cannot", "don't",
  "doesn't", "didn't", "won't", "wouldn't", "couldn't", "shouldn't", "can't",
  "isn't", "aren't", "wasn't", "weren't", "haven't", "hasn't", "i'm", "you're",
  "he's", "she's", "it's", "we're", "they're", "there", "here", "this", "that",
  "these", "those", "my", "your", "his", "her", "its", "our", "their", "him",
  "them", "you", "she", "they", "is", "are", "was", "were", "been", "being",
  "am", "not", "only", "just", "even", "well", "really", "actually",
  "probably", "maybe", "perhaps", "bread", "cheese", "milk", "wine", "beer",
  "tea", "juice", "sugar", "salt", "meat", "fish", "chicken", "fruit", "apple",
  "orange", "salad", "soup", "cake", "ice", "cream", "breakfast", "lunch",
  "dinner", "glass", "cup", "bottle", "plate", "fork", "knife", "spoon",
  "napkin", "chair", "window", "door", "bed", "bathroom", "kitchen", "bag",
  "suitcase", "key", "money", "card", "price", "change", "receipt", "seat",
  "platform", "bus", "car", "bicycle", "square", "bridge", "museum", "church",
  "beach", "sea", "mountain", "weather", "rain", "sun", "cold", "hot", "warm",
  "cool", "noun", "verb", "adjective", "adverb", "pronoun", "preposition",
  "conjunction", "interjection", "singular", "plural", "masculine", "feminine",
  "tense", "present", "past", "future", "subjunctive", "imperative",
  "infinitive", "participle", "example", "sentence", "meaning", "translation",
  "explanation", "answer", "question", "correct", "incorrect", "option",
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
  "january", "february", "march", "april", "june", "july", "august",
  "september", "october", "november", "december",
  "appointment", "schedule", "timetable", "conditional", "phrase",
];

const STRICT_ENGLISH_PHRASE_REGEX =
  /\b(mister|gentleman|madam|mrs|however|because|therefore|although|something|someone|correct answer|you should|it is|this is|free time|fitting room|espresso coffee|bar counter|cash register|bill \/ check|masculine noun|feminine noun|adverb|conjunction|interjection|preposition|pronoun|you're welcome|thank you|good morning|good evening|good afternoon|excuse me|croissant)\b/i;

const COMMON_ENGLISH_WORD_SET = new Set(COMMON_ENGLISH_WORDS);

/**
 * Strips quoted Italian examples and `-are/-ere/-ire` verb suffixes so
 * Italian citations inside Croatian explanations don't trigger false positives.
 */
export function stripQuotedAndItalianSuffixes(text: string): string {
  return text
    .replace(/`[^`]*`/g, " ")
    .replace(/«[^»]*»/g, " ")
    .replace(/„[^“"]*“|„[^"]*”|"[^"]*"/g, " ")
    .replace(/(^|[\s(])'[^'\n]{2,}'(?=[\s).,!?;:]|$)/g, "$1 ")
    .replace(/-(?:are|ere|ire|ato|uto|ito|ando|endo|isco|isci)\b/gi, " ")
    .replace(/(^|\s)-[a-zA-Z]+/g, "$1 ");
}

/**
 * Applies fast local exact-gloss normalization. Returns the Croatian replacement
 * if matched, or `null` if unchanged.
 */
export function applyLocalEnglishPrepass(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const exact = EXACT_ENGLISH_GLOSS_MAP[trimmed.toLowerCase()];
  if (exact && exact !== trimmed) {
    return exact;
  }
  return null;
}

/**
 * Detects likely English words/phrases in a string that should be in Croatian.
 * Returns the matched token(s) or `null` if the string looks clean.
 */
export function detectLeakedEnglish(text: string): string | null {
  if (!text || !text.trim()) return null;
  const trimmed = text.trim();
  if (EXACT_ENGLISH_GLOSS_MAP[trimmed.toLowerCase()]) {
    return trimmed;
  }

  const cleaned = stripQuotedAndItalianSuffixes(trimmed);
  if (/[\u0400-\u04FF]/.test(cleaned)) {
    return "non-latin-script";
  }
  const strictHit = cleaned.match(STRICT_ENGLISH_PHRASE_REGEX);
  if (strictHit) {
    return strictHit[0];
  }

  const tokens = cleaned
    .toLowerCase()
    .split(/[^a-zA-ZčćđšžČĆĐŠŽ'’]+/)
    .filter(Boolean);

  const hits: string[] = [];
  for (const tok of tokens) {
    if (COMMON_ENGLISH_WORD_SET.has(tok) && !hits.includes(tok)) {
      hits.push(tok);
    }
  }

  // Single short glosses like "table" or "ticket" or 2+ English words in a sentence
  if (tokens.length <= 3 && hits.length >= 1) {
    return hits.join(", ");
  }
  if (hits.length >= 2) {
    return hits.slice(0, 4).join(", ");
  }

  return null;
}
