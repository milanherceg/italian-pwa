# Parla — Local Lesson Authoring Guide (`A1.01` – `C1.10`)

This guide is the self-contained specification for authoring all **50 modules** (`200` lessons) locally in `data/lessons/` with **zero external API calls** and importing them cleanly into Supabase `public.lessons` via `scripts/import-lessons.ts`.

---

## 1. File Naming & Structure

- **Location:** `data/lessons/`
- **File naming:** `<MODULE_ID>.json`, from `data/lessons/A1.01.json` through `data/lessons/C1.10.json`.
- **Template:** See `data/lessons/TEMPLATE.module.json`.
- Each module file contains `{ "moduleId": "A1.01", "lessons": [L1, L2, L3, L4] }`:
  - `L1` (`orderIndex: 1`): `meta.titleHr` MUST start with `"Gramatika: "`
  - `L2` (`orderIndex: 2`): `meta.titleHr` MUST start with `"Rječnik: "`
  - `L3` (`orderIndex: 3`): `meta.titleHr` MUST start with `"Vježba: "`
  - `L4` (`orderIndex: 4`): `meta.titleHr` MUST start with `"Razgovor: "`
- **Canonical IDs (Never Change):** `meta.lessonId` MUST be `<MODULE_ID>.L1` .. `<MODULE_ID>.L4` (e.g. `A1.01.L1`). Upserting preserves existing user progress in `public.lesson_progress`.

---

## 2. Explicit `*Hr` Fields & Automatic Enrichment

All learner-facing Croatian fields use explicit `*Hr` suffixes so English never slips in:
- `meta`: `titleHr`, `objectiveHr`
- `grammarNote`: `headlineHr`, `conciseRuleHr`, `quickHookHr`, `croatianComparison[].{aspectHr, croatianLogicHr, italianLogicHr, takeawayHr}`, `commonTrapsHr[]`, `commonTrapCards[].explanationHr`, `examples[].translationHr`
- `vocabulary[]`: `meaningHr`, `partOfSpeechHr`, `usageNoteHr`, `exampleHr`
- `dialogue`: `settingHr`, `lines[].{translationHr, noteHr}`
- `clozeDrills[]` & `verbDrills[]`: `translationHr`, `explanationHr`, `whyExplanationHr`
- `activeRecallDrills[]`: `cueHr`, `keyGrammarPointHr`
- `speakingPrompts[]`: `promptHr` (komunikacijski zadatak), `sampleAnswerIt` (konkretna talijanska rečenica), `sampleAnswerHr` (točan 1:1 hrvatski prijevod `sampleAnswerIt`), `whyExplanationHr`
- `productionTask` (optional): `promptHr`, `modelResponseItalian`, `modelResponseHr` (točan hrvatski prijevod `modelResponseItalian`)

**Do NOT author `keyTokens` or `matchingPairs` manually.** `scripts/import-lessons.ts` generates both deterministically in TypeScript from `dialogue.lines`, `vocabulary`, and its local Italian function-word map.

---

## 3. CEFR Depth Rules (`A1` – `C1`)

| Level | Vocab Min (Target) | Dialogue Words Min (Target) | Lines | Cloze / Verb / Recall | Style & Pedagogical Depth |
|---|---|---|---|---|---|
| **A1** | **>= 8** (8–10) | **>= 40** (45–80) | 6–8 | 4–5 / 4–5 / 3–4 | Clear present tense, concrete high-frequency survival Italian, short natural turns, friendly Croatian notes. |
| **A2** | **>= 10** (10–14) | **>= 60** (75–115) | 8–10 | 4–5 / 4–5 / 3–4 | Practical everyday Italian (passato prossimo vs. imperfetto, pronouns, travel/work/home) with clear Croatian contrastive hints. |
| **B1** | **>= 14** (14–18) | **>= 100** (120–165) | 8–11 | 5 / 4–5 / 4 | Realistic intermediate Italian with authentic connectors, `tu` vs. `Lei` register shifts, and nuanced Croatian explanations. |
| **B2** | **>= 18** (18–22) | **>= 140** (160–210) | 9–12 | 5–6 / 5 / 4 | Upper-intermediate editorial/debate Italian with idiomatic usage, complex clauses, subjunctive nuances, and collocations. |
| **C1** | **>= 22** (22–28) | **>= 200** (220–300) | 10–14 | 6 / 5–6 / 4–5 | **C1 Mastery:** 22–28 rich collocations, *verbi pronominali* (`farcela`, `andarsene`, `cavarsela`, `prendersela`, `venirne a capo`), discourse markers (`ciononostante`, `bensì`, `tutt'al più`, `laddove`), and formal/informal register pairs. **Zero A1/A2 filler words** (`casa`, `ciao`, `molto`, `buono`). Authentic 220–300 word educated discourse (press opinion, literary prose, sharp negotiation, podcast). Every drill's `whyExplanationHr` must give pragmatic Croatian `"Zašto?"` insight explaining *why* a native chooses that mood, word order, or register instead of a literal Croatian calque. |

---

## 4. Strict Quality Rules

1. **100% Natural Croatian:** Every `*Hr` field must be idiomatic adult Croatian. Never use English words (e.g. write `imenica m. r.`, `glagol`, `prilog`, `račun`, `oprostite`). Quoted Italian examples (`'essere'`, `"buongiorno"`) and `-are/-ere/-ire` suffixes are allowed inside Croatian explanations.
2. **3 WRONG Distractors Only:** `clozeDrills[].distractors` and `verbDrills[].distractors` must contain 3 plausible but **incorrect** Italian options. Never duplicate the answer or repeat options.
3. **Blank Placeholder:** Every `clozeDrills[].sentenceWithBlank` and `verbDrills[].contextSentenceWithBlank` must contain the exact three underscores `___`.
4. **Single-Sentence `word_bank` Candidates & `sampleAnswerHr`:** Every `activeRecallDrills[].targetItalian` + `cueHr`, every `vocabulary[].exampleItalian` + `exampleHr`, and every `speakingPrompts[].sampleAnswerIt` + `sampleAnswerHr` must be a **single sentence** (1 Italian sentence, 1 exact 1:1 Croatian translation) so `buildExerciseQueue.ts` and `noMicMode` fallback never combine multiple sentences or show an open imperative (`"Reci..."`, `"Pitaj..."`) under `"PREVEDI NA TALIJANSKI"`. Every `speakingPrompts[]` item MUST include all three: `promptHr` (speaking task), `sampleAnswerIt` (single-sentence Italian answer), and `sampleAnswerHr` (literal Croatian translation of `sampleAnswerIt`).
5. **Valid UTF-8 JSON:** Preserve Italian accents (`è`, `é`, `à`, `ì`, `ò`, `ù`) and Croatian diacritics (`č`, `ć`, `đ`, `š`, `ž`).

---

## 5. Complete 50-Module Syllabus (`A1.01` – `C1.10`)

Every module has 4 lessons: **L1 (`Gramatika:`)**, **L2 (`Rječnik:`)**, **L3 (`Vježba:`)**, **L4 (`Razgovor:`)**.

### Poglavlje 1: Rim i prvi koraci (A1)

| Module | Croatian Title | City / Story Context | Grammar Focus |
|---|---|---|---|
| `A1.01` | Pozdravi i predstavljanje | Zračna luka Fiumicino — slijetanje, recepcija, upoznavanje domaćina | Prezent `essere` i `avere`; osobne zamjenice; `tu` vs. `Lei` |
| `A1.02` | U kafiću i restoranu | Bar Sant'Eustachio — naručivanje za šankom i stolom, račun | Određeni i neodređeni članovi; rod i množina imenica; `vorrei` |
| `A1.03` | Brojevi, vrijeme i kalendar | Stazione Termini — satnica vlakova, datumi, prvi dogovori | Glavni brojevi (0–1000+); kazivanje vremena; prijedlozi `a`, `in`, `di` |
| `A1.04` | Svakodnevna rutina | Kvart Monti — rimski dan od jutarnje kave do večernje šetnje | Prezent pravilnih glagola `-are`, `-ere`, `-ire` (i `-isc-`); negacija `non` |
| `A1.05` | Obitelj i opisi | Nedjeljni ručak u Rimu — obitelj, izgled, osobine | Opisni pridjevi i slaganje; posvojni pridjevi i izostavljanje člana uz obitelj |
| `A1.06` | Snalaženje u gradu | Piazza Navona & Metro — snalaženje uličicama i traženje stanice | `andare`, `venire`, `fare`; `c'è / ci sono`; prijedlozi mjesta |
| `A1.07` | Kupovina i cijene | Tržnica Campo de' Fiori — namirnice, boje, veličine, cijene | Pokazne zamjenice `questo` / `quello`; slaganje boja; kvantifikatori |
| `A1.08` | Slobodno vrijeme i interesi | Večer u Trastevereu — glazba, filmovi, hobiji | Glagol `piacere`; prilozi učestalosti; nepravilni `uscire`, `bere`, `dire` |
| `A1.09` | Planovi i obaveze | Terasa iznad Tibera — vikend-planovi, pozivi, odbijanje | Modalni glagoli `potere`, `volere`, `dovere`, `sapere` + infinitiv |
| `A1.10` | Dom, vrijeme i godišnja doba | Tvoj rimski apartman — jutarnja rutina i vremenske prilike | Povratni glagoli u prezentu (`alzarsi`, `vestirsi`); bezlični vremenski izrazi |

### Poglavlje 2: Toskana i svakodnevica (A2)

| Module | Croatian Title | City / Story Context | Grammar Focus |
|---|---|---|---|
| `A2.01` | Prošli vikend | Frecciarossa za Firencu — prepričavanje prošlog vikenda | `Passato prossimo` s `avere`; pravilni i nepravilni participi |
| `A2.02` | Prošla putovanja i kretanje | Siena & San Gimignano — rute vlakom po Toskani | `Passato prossimo` s `essere`; slaganje participa u rodu i broju |
| `A2.03` | Djetinjstvo i navike | Stari album u Firenci — uspomene i nekadašnja putovanja | Tvorba `imperfetta`; uobičajene prošle radnje i pozadinska stanja |
| `A2.04` | Pripovijedanje prošlih događaja | Ponte Vecchio — napeta priča s putovanja | `Passato prossimo` vs. `imperfetto`; veznici `mentre`, `quando`, `all'improvviso` |
| `A2.05` | Zdravlje i tijelo | Ljekarna Santa Maria Novella — simptomi i radnje u tijeku | Povratni glagoli u `passato prossimo`; `stare` + gerund (`-ando/-endo`) |
| `A2.06` | Hrana, kupovina i recepti | Mercato Centrale — sastojci za toskansku večeru | Izravne objektne zamjenice (`lo, la, li, le...`) i slaganje; partitivni članovi |
| `A2.07` | Posao i uredska komunikacija | Coworking u Firenci — e-mailovi, sastanci, kolege | Neizravne objektne zamjenice (`mi, ti, gli, le...`); formalno `Lei/Le` |
| `A2.08` | Stanovanje i najam | Oltrarno — usporedba stanova i kvartova | Komparativi (`più/meno... di/che`), superlativi (`-issimo`, `migliore/peggiore`) |
| `A2.09` | Planovi za budućnost i predviđanja | Vidikovac Piazzale Michelangelo — planovi i nagađanja | `Futuro semplice` (pravilni i nepravilni); futur za vjerojatnost |
| `A2.10` | Savjeti, upute i sitni popravci | Radionica kod prijatelja — upute korak po korak | Neformalni imperativ (`tu, noi, voi`, niječni `non` + inf.); neodređene zamjenice |

### Poglavlje 3: Život i ritam Milana (B1)

| Module | Croatian Title | City / Story Context | Grammar Focus |
|---|---|---|---|
| `B1.01` | Želje, uljudnost i savjeti | Boutique hotel u Milanu — želje i diplomatski zahtjevi | `Condizionale presente` (`vorrei, potrei, dovrei...`); ublažavanje zahtjeva |
| `B1.02` | Propuštene prilike | Milano Centrale — propušteni vlakovi i prošla obećanja | `Condizionale passato`; žaljenja i budućnost u prošlosti |
| `B1.03` | Pretprošli događaji | Kvart Isola — događaji koji prethode drugima | `Trapassato prossimo`; vremenski izrazi (`già, appena, prima che`) |
| `B1.04` | Prirodan red zamjenica | Ured u Porta Nuovi — spajanje zamjenica u rečenici | Sastavljene zamjenice (`me lo, glielo, ce li...`) i položaj uz infinitiv/imperativ |
| `B1.05` | Ovladavanje česticama `ci` i `ne` | Metro M2 za Navigli — čestice `ci` i `ne` u praksi | Mjesno/idiomatsko `ci`, partitivno `ne`, `volerci` vs. `metterci`, `andarsene` |
| `B1.06` | Izražavanje mišljenja | Aperitivo u Breri — stavovi o poslu i gradu | Uvod u `congiuntivo presente`; okidači mišljenja (`penso che, credo che`) |
| `B1.07` | Emocije, sumnja i nužnost | Vijesti uz jutarnju kavu — iznenađenja i hitne situacije | `Congiuntivo presente` i `passato`; `bisogna che, spero che`; `di` + infinitiv |
| `B1.08` | Mediji, kino i kultura | Kino Anteo — filmovi, knjige, izložbe | Odnosne zamjenice `che`, `cui`, `il quale`, `chi` |
| `B1.09` | Posao, tehnologija i upute | Tech hub Milano — podrška, procedure, koordinacija | Formalni imperativ (`Lei/Loro`) sa zamjenicama; uzročni/posljedični veznici |
| `B1.10` | Talijansko društvo i rasprava | Gradska tribina — argumenti i prenošenje stavova | Neupravni govor u prezentu; diskursne oznake (`da un lato... dall'altro, tuttavia`) |

### Poglavlje 4: Italija bez filtera (B2)

| Module | Croatian Title | City / Story Context | Grammar Focus |
|---|---|---|---|
| `B2.01` | Prošle sumnje i želje | Jutro na laguni, Venecija — neostvarene želje | `Congiuntivo imperfetto` i `trapassato`; želje s `magari` |
| `B2.02` | Pogodbene rečenice | Trg sv. Marka — vaganje odluka i ishoda | `Periodo ipotetico` 1., 2. i 3. tipa |
| `B2.03` | Slaganje vremena | Redakcija u Veneciji — intervjui i članci | `Concordanza dei tempi` u konjunktivu |
| `B2.04` | Vijesti i formalni talijanski | Dnevni tisak — formalne obavijesti i propisi | Pasiv s `essere`, `venire`, `andare`; `si passivante` i bezlični `si` |
| `B2.05` | Književnost i pripovijedanje | Stara knjižnica — talijanski romani i biografije | Prepoznavanje `passato remoto` i nepravilnih oblika vs. `passato prossimo` |
| `B2.06` | Poslovanje i formalno pregovaranje | Poslovni summit — rokovi i ugovori | `Futuro anteriore` (dovršene radnje i pretpostavke); poslovno ublažavanje |
| `B2.07` | Sažeto izražavanje | Brzi vlak prema jugu — sažimanje misli | Implicitne zavisne rečenice: gerund, apsolutni particip, infinitivne konstrukcije |
| `B2.08` | Idiomi i pronominalni glagoli | Šetnica u Napulju — živi kolokvijalni idiomi | Pronominalni glagoli (`farcela, cavarsela, fregarsene, prendersela`) |
| `B2.09` | Društvo, ekologija i javna rasprava | Napuljski zaljev — ekologija i građanski angažman | Napredni veznici konjunktiva (`benché, nonostante, affinché, purché, senza che`) |
| `B2.10` | Nijansirana rasprava i neupravni govor | Veliko finale u Italiji — humor, čestice, parafraza | Neupravni govor u prošlosti (pomak vremena i deiktika); pragmatične čestice (`mica, pure`) |

### Poglavlje 5: Italija iznutra (C1)

| Module | Croatian Title | City / Story Context | Grammar Focus |
|---|---|---|---|
| `C1.01` | `Passato remoto` i pripovijedanje | Sveučilišna knjižnica, Bologna — književnost i povijest | Aktivno vladanje pravilnim i nepravilnim `passato remoto`; regionalni kontrast |
| `C1.02` | `Congiuntivo trapassato` i mješoviti pogodbeni oblici | Portici di San Luca, Bologna — mješovite hipoteze | `Periodo ipotetico misto`; izostavljanje `se`; retrospektivna procjena |
| `C1.03` | Implicitne rečenice (`gerundio, participio, infinito`) | Redakcija u Bologni — govorna i pisana ekonomija | `Gerundio semplice/composto`, `participio assoluto`, `infinito passato` |
| `C1.04` | Nominalizacija i visoki javni / poslovni stil | Poslovna komora, Emilia-Romagna — ugovori i priopćenja | Nominalizacija, formalni pasiv (`venire/andare`), pravno-administrativna sintaksa |
| `C1.05` | Diskursni markeri, naglašavanje i red riječi | Piazza Maggiore, Bologna — fokus i retorika | `Dislocazione a sinistra/destra`, `frase scissa`, konektori (`bensì, ciononostante`) |
| `C1.06` | Idiomi, metafore i živi kolokvijalni registri | Quartieri Spagnoli, Napulj — prebacivanje registara | Napredni *verbi pronominali*, metaforičke kolokacije, ulična elegancija |
| `C1.07` | Ironija, ublažavanje i diplomatska rasprava | Kulturni salon u Napulju — konstruktivno neslaganje | Epistemički futur, litota, kondicional ograđivanja, fina ironija |
| `C1.08` | Talijanski tisak, kultura i društvene teme | Kino i galerija, Napulj — kritika i komentari | Novinarski kondicional (`avrebbe dichiarato`), `il che, laddove, qualora` |
| `C1.09` | Fine zamke za govornike hrvatskog na C1 razini | Sveučilišni seminar — preciznost bez kalkova | Suptilni sinonimi (`sapere/conoscere`, `ormai/già`), lažni prijatelji, izbjegavanje kalkova |
| `C1.10` | Sloboda izražavanja i majstorstvo | Napuljski zaljev & Bologna — završna sinteza | Svjesno prebacivanje književnog, poslovnog, novinarskog i kolokvijalnog stila |

---

## 6. CLI Commands

```bash
# Check status of all 50 modules (local JSON + Supabase public.lessons)
npx tsx scripts/import-lessons.ts --status

# Validate a single module JSON without touching Supabase
npx tsx scripts/import-lessons.ts --file=data/lessons/A1.01.json --validate-only

# Import a single module into Supabase
npx tsx scripts/import-lessons.ts --module=A1.01

# Import all modules of a specific CEFR level
npx tsx scripts/import-lessons.ts --level=A1

# Import all authored module JSONs in data/lessons/
npx tsx scripts/import-lessons.ts --all
```
