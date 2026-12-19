import assert from "node:assert/strict";
import {
  gradeItalianAnswer,
  numberToItalianWords,
  type GradeOptions,
} from "../lib/italian/answer-grader";

interface TestCase {
  name: string;
  user: string;
  expected: string;
  options?: GradeOptions;
  shouldPass: boolean;
}

const CASES: TestCase[] = [
  // Numbers & elision
  {
    name: "25 digits vs venticinque",
    user: "Ho 25 anni",
    expected: "Ho venticinque anni",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "21 digits vs ventuno (elision)",
    user: "Ho 21 anni",
    expected: "Ho ventuno anni",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "28 digits vs ventotto (elision)",
    user: "Ho 28 anni",
    expected: "Ho ventotto anni",
    options: { mode: "typing" },
    shouldPass: true,
  },
  {
    name: "1995 year digits vs words",
    user: "Sono nato nel 1995",
    expected: "Sono nato nel millenovecentonovantacinque",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "2026 year digits vs words",
    user: "Nel 2026 vado a Roma",
    expected: "Nel duemilaventisei vado a Roma",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "180 elided vs unelided",
    user: "Costa 180 euro",
    expected: "Costa centottanta euro",
    options: { mode: "typing" },
    shouldPass: true,
  },
  {
    name: "1 before noun (un caffè) + compound per favore",
    user: "Vorrei 1 caffè, per favore",
    expected: "Vorrei un caffè perfavore",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "1 before vowel noun (un'ora)",
    user: "Arrivo tra 1 ora",
    expected: "Arrivo tra un'ora",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "Ordinals 1° -> primo",
    user: "Abito al 1° piano",
    expected: "Abito al primo piano",
    options: { mode: "typing" },
    shouldPass: true,
  },
  {
    name: "Ordinals 2ª -> seconda",
    user: "È la 2ª porta",
    expected: "È la seconda porta",
    options: { mode: "typing" },
    shouldPass: true,
  },

  // Currency & Symbols
  {
    name: "Currency 5 € -> cinque euro",
    user: "Costa 5 €",
    expected: "Costa cinque euro",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "Decimal price 2,50 € -> due euro e cinquanta",
    user: "Costa 2,50 €",
    expected: "Costa due euro e cinquanta",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "Percentage symbol % -> per cento",
    user: "Sconto del 20%",
    expected: "Sconto del venti per cento",
    options: { mode: "typing" },
    shouldPass: true,
  },

  // Clock & Time
  {
    name: "Clock 8:30 -> otto e mezza",
    user: "Sono le 8:30",
    expected: "Sono le otto e mezza",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "Clock 8:15 -> otto e un quarto",
    user: "Partiamo alle 8:15",
    expected: "Partiamo alle otto e un quarto",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "Clock 8:45 -> nove meno un quarto",
    user: "Sono le 8:45",
    expected: "Sono le nove meno un quarto",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "Clock 15:00 -> 12h tre",
    user: "Ci vediamo alle 15:00",
    expected: "Ci vediamo alle tre",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "Clock 13:00 -> una",
    user: "Pranziamo alle 13:00",
    expected: "Pranziamo alle una",
    options: { mode: "speech" },
    shouldPass: true,
  },

  // Abbreviations & Compounds
  {
    name: "Abbreviation sig. + compound buon giorno",
    user: "Buon giorno sig. Rossi",
    expected: "Buongiorno signor Rossi",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "Abbreviation dott.ssa -> dottoressa",
    user: "Buonasera dott.ssa Bianchi",
    expected: "Buona sera dottoressa Bianchi",
    options: { mode: "typing" },
    shouldPass: true,
  },
  {
    name: "Apostrophe spacing & curly quote",
    user: "C’ è l' acqua sul tavolo",
    expected: "C'è l'acqua sul tavolo",
    options: { mode: "typing" },
    shouldPass: true,
  },

  // Speech mode silent h & optional pronoun
  {
    name: "Speech mode silent h (O -> Ho)",
    user: "O venticinque anni",
    expected: "Ho venticinque anni",
    options: { mode: "speech" },
    shouldPass: true,
  },
  {
    name: "Speech mode optional subject pronoun",
    user: "Parlo italiano",
    expected: "Io parlo italiano",
    options: { mode: "speech" },
    shouldPass: true,
  },

  // Target variants & parentheticals
  {
    name: "Slash gender variant Sono stanco/stanca",
    user: "Sono stanca",
    expected: "Sono stanco/stanca",
    options: { mode: "typing" },
    shouldPass: true,
  },
  {
    name: "Slash short suffix pronto/a",
    user: "Sono pronta",
    expected: "Sono pronto/a",
    options: { mode: "typing" },
    shouldPass: true,
  },
  {
    name: "Parenthetical hint stripped Ciao! (informale)",
    user: "Ciao",
    expected: "Ciao! (informale)",
    options: { mode: "typing" },
    shouldPass: true,
  },

  // Negative tests (must FAIL)
  {
    name: "Negative: wrong number trenta vs venticinque",
    user: "Ho trenta anni",
    expected: "Ho venticinque anni",
    options: { mode: "speech" },
    shouldPass: false,
  },
  {
    name: "Negative: wrong verb mangio vs bevo",
    user: "Io mangio",
    expected: "Io bevo",
    options: { mode: "speech" },
    shouldPass: false,
  },
  {
    name: "Negative: wrong person/pronoun Io vado vs Tu vai",
    user: "Io vado",
    expected: "Tu vai",
    options: { mode: "speech" },
    shouldPass: false,
  },
  {
    name: "Negative: wrong time 8:30 vs nove",
    user: "Sono le 8:30",
    expected: "Sono le nove",
    options: { mode: "speech" },
    shouldPass: false,
  },
];

// Verify numberToItalianWords spot checks
assert.equal(numberToItalianWords(0), "zero");
assert.equal(numberToItalianWords(21), "ventuno");
assert.equal(numberToItalianWords(28), "ventotto");
assert.equal(numberToItalianWords(1995), "millenovecentonovantacinque");
assert.equal(numberToItalianWords(2026), "duemilaventisei");

let passedCount = 0;
for (const tc of CASES) {
  const res = gradeItalianAnswer(tc.user, tc.expected, tc.options);
  assert.equal(
    res.isCorrect,
    tc.shouldPass,
    `FAILED [${tc.name}]: expected ${tc.shouldPass}, got ${res.isCorrect} (score=${res.score}, u="${res.normalizedUser}", e="${res.normalizedExpected}")`
  );
  passedCount += 1;
}

console.log(`All ${passedCount} answer-grader test cases + number spot checks PASSED!`);
