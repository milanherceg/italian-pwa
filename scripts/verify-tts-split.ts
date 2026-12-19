import assert from "node:assert/strict";
import {
  splitItalianSegments,
  splitItalianSentences,
} from "../lib/audio/italian-tts";

interface SplitTestCase {
  name: string;
  input: string;
  expected: string[];
}

const CASES: SplitTestCase[] = [
  {
    name: "Two basic sentences with ! and ?",
    input: "Ciao! Come stai?",
    expected: ["Ciao!", "Come stai?"],
  },
  {
    name: "Italian abbreviation sig.",
    input: "Buongiorno, sig. Rossi. Vorrei un caffè.",
    expected: ["Buongiorno, sig. Rossi.", "Vorrei un caffè."],
  },
  {
    name: "Time and decimal number",
    input: "Sono le 8:30. Costa 2.50 euro!",
    expected: ["Sono le 8:30.", "Costa 2.50 euro!"],
  },
  {
    name: "Ellipsis and multiple sentences",
    input: "Scusa... dov'è la stazione? È lontana.",
    expected: ["Scusa...", "dov'è la stazione?", "È lontana."],
  },
  {
    name: "Multi-line dialogue turns",
    input: "A: Ciao Marco!\nB: Ciao, come va?",
    expected: ["A: Ciao Marco!", "B: Ciao, come va?"],
  },
  {
    name: "Abbreviations sig.ra, dott.ssa, prof., ecc.",
    input: "La dott.ssa Bianchi e la sig.ra Neri parlano con il prof. Conti. Tutto bene!",
    expected: [
      "La dott.ssa Bianchi e la sig.ra Neri parlano con il prof. Conti.",
      "Tutto bene!",
    ],
  },
  {
    name: "Thousands separator and single-letter initial",
    input: "G. Verdi visse 1.000 giorni qui. Che storia!",
    expected: ["G. Verdi visse 1.000 giorni qui.", "Che storia!"],
  },
  {
    name: "Closing quotes attached to sentence",
    input: 'Ha chiesto: "Come stai?" Poi è andato via.',
    expected: ['Ha chiesto: "Come stai?"', "Poi è andato via."],
  },
  {
    name: "Unicode ellipsis and whitespace trimming",
    input: "   Allora…   andiamo al bar.   ",
    expected: ["Allora…", "andiamo al bar."],
  },
  {
    name: "Empty and whitespace-only input",
    input: "   \n  \t  ",
    expected: [],
  },
];

for (const tc of CASES) {
  const actual = splitItalianSentences(tc.input);
  assert.deepEqual(
    actual,
    tc.expected,
    `Failed "${tc.name}": expected ${JSON.stringify(tc.expected)}, got ${JSON.stringify(actual)}`
  );
}

// Verify line-break metadata on dialogue turns
const dialogueSegments = splitItalianSegments("A: Ciao Marco!\nB: Ciao, come va?");
assert.equal(dialogueSegments.length, 2);
assert.equal(dialogueSegments[0]?.isLineBreakAfter, true);
assert.equal(dialogueSegments[1]?.isLineBreakAfter, false);

console.log(`All ${CASES.length} Italian TTS sentence-split checks passed.`);
