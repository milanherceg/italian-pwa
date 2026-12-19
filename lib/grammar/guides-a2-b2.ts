import type { ModuleGrammarGuide } from "./types";

export const A2_B2_MODULE_GUIDES: Record<string, ModuleGrammarGuide> = {
  "A2.01": {
    moduleId: "A2.01",
    title: "Passato prossimo s glagolom avere",
    quickHook:
      "Prošlo vrijeme u talijanskom (passato prossimo) slaže se kao i naš perfekt: pomoćni glagol (avere) + particip prošli (-ato, -uto, -ito). Za razliku od hrvatskog, particip uz 'avere' NE mijenja rod ni broj!",
    microRule: {
      title: "Prezent glagola avere + particip na -ato / -uto / -ito",
      formula: "ho / hai / ha / abbiamo / avete / hanno + [particip]",
      examples: [
        { italian: "Ieri ho mangiato una pizza fantastica.", croatian: "Jučer sam pojeo fantastičnu pizzu.", highlight: "ho mangiato" },
        { italian: "Abbiamo visto un bel film al cinema.", croatian: "Pogledali smo dobar film u kinu.", highlight: "Abbiamo visto" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Slaganje participa",
        croatianLogic: "Kažemo 'ja sam pojeo' (m.) ili 'ja sam pojela' (ž.).",
        italianLogic: "Uz pomoćni glagol 'avere' particip je NEPROMJENJIV: i muškarac i žena kažu 'ho mangiato', 'ho visto', 'ho fatto'.",
        takeaway: "S 'avere' particip uvijek završava na -o!",
      },
    ],
    patternTables: [
      {
        title: "Tvorba participa prošlog",
        rows: [
          { label: "-ARE → -ato", stem: "mangi", ending: "ato", example: "Ho mangiato presto.", translation: "Jeo sam rano." },
          { label: "-ERE → -uto", stem: "av", ending: "uto", example: "Ho avuto fortuna.", translation: "Imao sam sreće." },
          { label: "-IRE → -ito", stem: "fin", ending: "ito", example: "Hai finito il lavoro?", translation: "Jesi li završio posao?" },
          { label: "Nepravilni (fare, dire, vedere, prendere)", stem: "fatto / detto / vist", ending: "o", example: "Cosa hai fatto?", translation: "Što si radio?" },
        ],
      },
    ],
    contextExamples: [
      { italian: "Sabato scorso abbiamo fatto un giro a Firenze.", highlight: "abbiamo fatto", croatian: "Prošlu subotu napravili smo đir po Firenci." },
      { italian: "Hai già letto il messaggio?", highlight: "Hai già letto", croatian: "Jesi li već pročitao poruku?" },
      { italian: "Non ho capito cosa ha detto.", highlight: "ho capito", croatian: "Nisam shvatio što je rekao." },
    ],
    commonTraps: [
      { wrong: "Ho mangiata la pasta.", right: "Ho mangiato la pasta.", explanation: "Uz pomoćni glagol 'avere' particip se ne slaže s imenicom (osim kad ispred stoji zamjenica lo/la/li/le)." },
      { wrong: "Ho facciuto / ho veduto.", right: "Ho fatto / ho visto.", explanation: "Fare, vedere, dire, prendere, scrivere i leggere imaju nepravilne participe." },
    ],
  },
  "A2.02": {
    moduleId: "A2.02",
    title: "Passato prossimo s glagolom essere",
    quickHook:
      "Glagoli kretanja i promjene stanja (andare, venire, partire, arrivare, tornare, rimanere, stare) u prošlosti traže pomoćni glagol 'essere'. I ovdje se particip ponaša baš kao hrvatski: mijenja se po rodu i broju (-o, -a, -i, -e)!",
    microRule: {
      title: "Essere + particip koji se slaže sa subjektom",
      formula: "sono / sei / è / siamo / siete / sono + -o / -a / -i / -e",
      examples: [
        { italian: "Marco è partito, ma Giulia è rimasta a casa.", croatian: "Marco je otišao, ali Giulia je ostala kod kuće.", highlight: "è rimasta" },
        { italian: "Siamo arrivati in ritardo.", croatian: "Stigli smo kasno.", highlight: "Siamo arrivati" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Biranje pomoćnog glagola",
        croatianLogic: "U hrvatskom je za sve glagole pomoćni glagol 'biti' (išao sam, jeo sam).",
        italianLogic: "U talijanskom tranzitivni glagoli (jesti, kupiti, vidjeti) idu s 'avere', a glagoli kretanja, mirovanja i povratni glagoli idu s 'essere'.",
        takeaway: "Kod 'essere' particip prati rod i broj subjekta — baš kao u hrvatskom!",
      },
    ],
    patternTables: [
      {
        title: "Slaganje participa uz ESSERE (andare)",
        rows: [
          { label: "Muški jednina", stem: "sono andat", ending: "o", example: "Sono andato a Siena.", translation: "Otišao sam u Sienu." },
          { label: "Ženski jednina", stem: "sono andat", ending: "a", example: "Maria è andata via.", translation: "Maria je otišla." },
          { label: "Muški / mješovita množina", stem: "siamo andat", ending: "i", example: "Siamo partiti presto.", translation: "Krenuli smo rano." },
          { label: "Ženski množina", stem: "sono andat", ending: "e", example: "Le ragazze sono tornate.", translation: "Djevojke su se vratile." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Il treno è arrivato al binario tre.", highlight: "è arrivato", croatian: "Vlak je stigao na treći peron." },
      { italian: "Siamo stati in Toscana per tre giorni.", highlight: "Siamo stati", croatian: "Bili smo u Toskani tri dana.", note: "Stare i essere imaju isti particip 'stato'!" },
    ],
    commonTraps: [
      { wrong: "Ho andato a Firenze.", right: "Sono andato a Firenze.", explanation: "Andare je glagol kretanja i uvijek traži pomoćni glagol 'essere'." },
      { wrong: "Elena è arrivato ieri.", right: "Elena è arrivata ieri.", explanation: "Uz 'essere' particip se uvijek slaže s rodom i brojem subjekta." },
    ],
  },
  "A2.03": {
    moduleId: "A2.03",
    title: "Imperfetto: navike i opisi u prošlosti",
    quickHook:
      "Imperfetto je vrijeme za sve ono što je u prošlosti trajalo, ponavljalo se kao navika ili služilo kao opis pozadine. Za Hrvate je super intuitivan: odgovara našem nesvršenom glagolu u prošlosti ('pio sam', 'išao sam svaki dan')!",
    microRule: {
      title: "Jedan od najpravilnijih oblika u talijanskom",
      formula: "-avo/-evo/-ivo · -avi/-evi/-ivi · -ava/-eva/-iva · -avamo · -avate · -avano",
      examples: [
        { italian: "Da bambino andavo sempre dai nonni.", croatian: "Kao dijete uvijek sam išao baki i djedu.", highlight: "andavo" },
        { italian: "Faceva caldo e il cielo era azzurro.", croatian: "Bilo je toplo i nebo je bilo plavo.", highlight: "Faceva / era" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Nesvršena prošlost",
        croatianLogic: "Razlikujemo nesvršeni ('čitao sam') i svršeni ('pročitao sam') glagol.",
        italianLogic: "Imperfetto pokriva baš taj nesvršeni osjećaj: navike, trajanje, opise vremena, godina i osjećaja u prošlosti.",
        takeaway: "Kad u hrvatskom možeš reći 'obično sam...' ili 'bilo je...', koristi imperfetto.",
      },
    ],
    patternTables: [
      {
        title: "Imperfetto (parlare, prendere, dormire, essere)",
        rows: [
          { label: "io", stem: "parlav / er", ending: "o", example: "Ero molto felice.", translation: "Bio sam jako sretan." },
          { label: "tu", stem: "parlav / er", ending: "i", example: "Prendevi sempre il bus?", translation: "Jesi li uvijek išao busom?" },
          { label: "lui / lei", stem: "parlav / er", ending: "a", example: "Faceva sempre tardi.", translation: "Uvijek je kasnio." },
          { label: "noi", stem: "parlav / erav", ending: "amo", example: "Andavamo al mare.", translation: "Išli smo na more." },
          { label: "loro", stem: "parlav / er", ending: "ano", example: "Vivevano a Lucca.", translation: "Živjeli su u Lucci." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Quando studiavo a Firenze, bevevo tre caffè al giorno.", highlight: "studiavo / bevevo", croatian: "Kad sam studirao u Firenci, pio sam tri kave dnevno." },
      { italian: "Mentre camminavamo, pioveva piano.", highlight: "camminavamo / pioveva", croatian: "Dok smo hodali, lagano je padala kiša." },
    ],
    commonTraps: [
      { wrong: "Quando ero piccolo, sono andato ogni estate.", right: "Quando ero piccolo, andavo ogni estate.", explanation: "Ponavljana navika u prošlosti (svakog ljeta) uvijek traži imperfetto." },
    ],
  },
  "A2.04": {
    moduleId: "A2.04",
    title: "Passato prossimo vs. Imperfetto",
    quickHook:
      "Ovo je najlakše razumjeti hrvatskim glagolskim vidom! Imperfetto je nesvršeni glagol (pozadina, što je bilo u tijeku), a Passato prossimo je svršeni glagol (što se odjednom dogodilo i prekinulo radnju).",
    microRule: {
      title: "Pozadina (Imperfetto) + iznenadni događaj (Passato prossimo)",
      formula: "Mentre + [Imperfetto], [Passato prossimo]",
      examples: [
        { italian: "Mentre dormivo, è suonato il telefono.", croatian: "Dok sam spavao, zazvonio je telefon.", highlight: "dormivo / è suonato" },
        { italian: "Faceva freddo, così ho messo la giacca.", croatian: "Bilo je hladno, pa sam obukao jaknu.", highlight: "Faceva / ho messo" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Glagolski vid (nesvršeni vs. svršeni)",
        croatianLogic: "'Dok sam čekao (nesvrš.), došao je (svrš.) vlak.'",
        italianLogic: "'Mentre aspettavo (imperfetto), è arrivato (passato prossimo) il treno.' Logika je 100% identična!",
        takeaway: "Prevedi rečenicu na hrvatski: nesvršeni glagol → imperfetto, svršeni → passato prossimo.",
      },
    ],
    patternTables: [
      {
        title: "Kontrast u priči",
        rows: [
          { label: "Pozadina / trajanje", stem: "aspettav", ending: "o", example: "Aspettavo l'autobus.", translation: "Čekao sam autobus." },
          { label: "Jednokratni prekid", stem: "è arrivat", ending: "o", example: "All'improvviso è arrivato Marco.", translation: "Odjednom je stigao Marco." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Quando sono uscito di casa, pioveva forte.", highlight: "sono uscito / pioveva", croatian: "Kad sam izašao iz kuće, padala je jaka kiša." },
    ],
    commonTraps: [
      { wrong: "Ieri alle 8 ho dormito quando hai chiamato.", right: "Ieri alle 8 dormivo quando hai chiamato.", explanation: "Radnja koja je bila u tijeku kad ju je druga prekinula ide u imperfetto." },
    ],
  },
  "A2.05": {
    moduleId: "A2.05",
    title: "Povratni glagoli u prošlosti i stare + gerund",
    quickHook:
      "Svi povratni glagoli (sveglio, alzarsi, sentirsi) u prošlosti UVIJEK idu s 'essere' — što znači da se particip slaže s tobom! Za radnju koja se događa upravo sada koristi 'stare + -ando/-endo'.",
    microRule: {
      title: "Povratni u prošlosti = essere · Upravo sada = stare + gerund",
      formula: "mi sono svegliato/a · sto mangiando / sto leggendo",
      examples: [
        { italian: "Stamattina mi sono alzata tardi.", croatian: "Jutros sam se ustala kasno.", highlight: "mi sono alzata" },
        { italian: "Sto andando in farmacia.", croatian: "Upravo idem u ljekarnu.", highlight: "Sto andando" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Radnja u tijeku",
        croatianLogic: "Koristimo samo prezent ('Čitam').",
        italianLogic: "Za naglasak da nešto radiš baš u ovom trenu Talijani kažu 'sto leggendo' (kao englesko I am reading).",
        takeaway: "Stare (sto, stai, sta, stiamo, state, stanno) + -ando/-endo = baš sada.",
      },
    ],
    patternTables: [
      {
        title: "Stare + gerund",
        rows: [
          { label: "-ARE → -ando", stem: "sto parl", ending: "ando", example: "Sto parlando al telefono.", translation: "Pričam na telefon." },
          { label: "-ERE/-IRE → -endo", stem: "stiamo legg", ending: "endo", example: "Stiamo uscendo ora.", translation: "Upravo izlazimo." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Non mi sono sentito bene ieri sera.", highlight: "mi sono sentito", croatian: "Nisam se osjećao dobro sinoć." },
    ],
    commonTraps: [
      { wrong: "Mi ho alzato alle sette.", right: "Mi sono alzato alle sette.", explanation: "Povratni glagoli nikad ne idu s 'avere', uvijek s 'essere'!" },
    ],
  },
  "A2.06": {
    moduleId: "A2.06",
    title: "Izravne objektne zamjenice i partitiv",
    quickHook:
      "Umjesto da ponavljaš 'kupujem kruh, jedem kruh', koristi kratke zamjenice lo, la, li, le ispred glagola. Pazi: u passato prossimo 'lo' i 'la' se skraćuju u l', a particip se slaže s tom zamjenicom!",
    microRule: {
      title: "lo (njega), la (nju), li (njih m.), le (njih ž.) ispred glagola",
      formula: "Lo compro · La mangio · L'ho comprata (ž.r.!) · Li ho presi",
      examples: [
        { italian: "La pasta? L'ho già preparata!", croatian: "Tjesteninu? Već sam je pripremio!", highlight: "L'ho già preparata" },
        { italian: "Prendo del pane e delle mele.", croatian: "Uzimam malo kruha i nekoliko jabuka.", highlight: "del / delle" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Mjesto zamjenice",
        croatianLogic: "'Kupio sam je' — zamjenica stoji iza glagola.",
        italianLogic: "U talijanskom objektna zamjenica stoji ISPRED spregnutog glagola: 'La compro' (Kupujem je).",
        takeaway: "Zamjenica uvijek ide ispred glagola (osim kod infinitiva: 'posso comprarla').",
      },
    ],
    patternTables: [
      {
        title: "Izravne zamjenice (koga/što?)",
        rows: [
          { label: "muški jednina", stem: "l", ending: "o", example: "Il vino? Lo bevo.", translation: "Vino? Pijem ga." },
          { label: "ženski jednina", stem: "l", ending: "a", example: "La pizza? La ordino.", translation: "Pizzu? Naručujem je." },
          { label: "muški množina", stem: "l", ending: "i", example: "I pomodori? Li lavo.", translation: "Rajčice? Perem ih." },
          { label: "ženski množina", stem: "l", ending: "e", example: "Le fragole? Le mangio.", translation: "Jagode? Jedem ih." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Questi formaggi sono ottimi, li prendo subito!", highlight: "li prendo", croatian: "Ovi sirevi su odlični, odmah ih uzimam!" },
    ],
    commonTraps: [
      { wrong: "La pizza? L'ho mangiato.", right: "La pizza? L'ho mangiata.", explanation: "Kad ispred passato prossimo stoji lo/la/li/le, particip se mora složiti s njima!" },
    ],
  },
  "A2.07": {
    moduleId: "A2.07",
    title: "Neizravne objektne zamjenice (dativ)",
    quickHook:
      "Kad nekome nešto kažeš, pošalješ ili odgovoriš (kome/čemu?), koristiš neizravne zamjenice: mi (meni), ti (tebi), gli (njemu), le (njoj), Le (Vama formalno), ci (nama). Ovdje se particip u prošlosti NE slaže!",
    microRule: {
      title: "Gli (njemu) vs. Le (njoj) vs. Le (Vama)",
      formula: "mi / ti / gli / le / ci / vi + glagol (chiedere, dire, mandare)",
      examples: [
        { italian: "Gli ho mandato l'email stamattina.", croatian: "Poslao sam mu e-mail jutros.", highlight: "Gli" },
        { italian: "Le rispondo subito, signora.", croatian: "Odmah Vam odgovaram, gospođo.", highlight: "Le" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Dativ za 'njoj' i 'Vama'",
        croatianLogic: "Razlikujemo 'njoj' i 'Vama'.",
        italianLogic: "U talijanskom se oboje kaže 'le' (malim slovom za njoj, velikim 'Le' za formalno Vama).",
        takeaway: "Gli = njemu (i u razgovornom jeziku 'njima'), Le = njoj / Vama.",
      },
    ],
    patternTables: [
      {
        title: "Neizravne zamjenice (kome?)",
        rows: [
          { label: "meni / tebi", stem: "mi / ", ending: "ti", example: "Mi dici l'ora?", translation: "Kažeš li mi koliko je sati?" },
          { label: "njemu / njima", stem: "gl", ending: "i", example: "Gli chiedo un favore.", translation: "Tražim ga uslugu." },
          { label: "njoj / Vama", stem: "l", ending: "e / Le", example: "Le invio il file.", translation: "Šaljem joj/Vam datoteku." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Ci puoi mandare i dettagli della riunione?", highlight: "Ci puoi mandare", croatian: "Možeš li nam poslati detalje sastanka?" },
    ],
    commonTraps: [
      { wrong: "Ho detto a lui → Lo ho detto.", right: "Gli ho detto.", explanation: "'Dire' traži dativ (kome reći), zato ide 'gli' (njemu), a ne 'lo' (njega)." },
    ],
  },
  "A2.08": {
    moduleId: "A2.08",
    title: "Komparativi i superlativi",
    quickHook:
      "Za usporedbu stanova i cijena koristi 'più... di' (više nego) ili 'meno... di' (manje nego). Za 'najbolji' i 'najgori' imamo posebne riječi: migliore i peggiore — baš kao naše 'bolji/gori'!",
    microRule: {
      title: "più + pridjev + di (usporedba dviju stvari) · il più + pridjev",
      formula: "più grande di · meno caro di · il più bello · bellissimo",
      examples: [
        { italian: "Questo appartamento è più luminoso dell'altro.", croatian: "Ovaj stan je svjetliji od drugog.", highlight: "più luminoso dell'" },
        { italian: "È il quartiere più tranquillo della città.", croatian: "To je najmirniji kvart u gradu.", highlight: "il più tranquillo" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Di vs. Che u usporedbi",
        croatianLogic: "Uvijek kažemo 'od' ili 'nego'.",
        italianLogic: "Kad uspoređuješ dvije imenice ili zamjenice, koristi 'di' (più alto di me). Kad uspoređuješ dva pridjeva ili dva glagola, koristi 'che' (è più bello che pratico).",
        takeaway: "Dvije stvari = di. Dva svojstva iste stvari = che.",
      },
    ],
    patternTables: [
      {
        title: "Stupnjevanje pridjeva",
        rows: [
          { label: "Komparativ", stem: "più / meno ... ", ending: "di", example: "Roma è più grande di Firenze.", translation: "Rim je veći od Firence." },
          { label: "Relativni superlativ", stem: "il più ... ", ending: "di", example: "Il più caro di tutti.", translation: "Najskuplji od svih." },
          { label: "Apsolutni superlativ", stem: "bell", ending: "issimo", example: "Un prezzo bassissimo!", translation: "Jako niska cijena!" },
        ],
      },
    ],
    contextExamples: [
      { italian: "La posizione di questa casa è migliore, ma l'affitto è più alto.", highlight: "migliore", croatian: "Lokacija ove kuće je bolja, ali stanarina je viša." },
    ],
    commonTraps: [
      { wrong: "Più migliore / più buono (u značenju bolji kvalitete).", right: "Migliore.", explanation: "Nikad ne stavljaj 'più' ispred 'migliore' ili 'peggiore'!" },
    ],
  },
  "A2.09": {
    moduleId: "A2.09",
    title: "Futuro semplice: planovi i pretpostavke",
    quickHook:
      "Za razliku od hrvatskog gdje imamo pomoćni glagol 'ću', talijanski futur se lijepi direktno na kraj glagola (-ò, -ai, -à, -emo, -ete, -anno). Osim za budućnost, Talijani ga obožavaju za nagađanje ('Bit će da je kasno' = Sarà tardi)!",
    microRule: {
      title: "Jedinstveni nastavci za sve glagole u futuru",
      formula: "osnova + -ò, -ai, -à, -emo, -ete, -anno",
      examples: [
        { italian: "L'anno prossimo andrò a lavorare a Milano.", croatian: "Sljedeće godine ići ću raditi u Milano.", highlight: "andrò" },
        { italian: "Che ore sono? — Mah, saranno le dieci.", croatian: "Koliko je sati? — A, bit će oko deset.", highlight: "saranno" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Glagoli na -are mijenjaju 'a' u 'e'",
        croatianLogic: "Kod nas ostaje infinitivna osnova.",
        italianLogic: "Kod glagola na -are u futuru 'a' prelazi u 'e': parlare → parlerò, lavorare → lavorerò.",
        takeaway: "Zapamti: parl-er-ò, a ne parl-ar-ò!",
      },
    ],
    patternTables: [
      {
        title: "Futuro semplice (pravilni i nepravilni)",
        rows: [
          { label: "io", stem: "parler / sar / andr", ending: "ò", example: "Sarò puntuale.", translation: "Bit ću točan." },
          { label: "tu", stem: "parler / avr / far", ending: "ai", example: "Avrai successo.", translation: "Imat ćeš uspjeha." },
          { label: "lui / lei", stem: "parler / potr / vorr", ending: "à", example: "Potrà venire domani.", translation: "Moći će doći sutra." },
          { label: "noi", stem: "parler / sarem", ending: "emo / o", example: "Partiremo fra due giorni.", translation: "Krenut ćemo za dva dana." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Domani pioverà tutto il giorno, meglio restare a casa.", highlight: "pioverà", croatian: "Sutra će padati kiša cijeli dan, bolje ostati doma." },
    ],
    commonTraps: [
      { wrong: "Domani parlarò con lui.", right: "Domani parlerò con lui.", explanation: "Kod -are glagola u futuru samoglasnik 'a' uvijek prelazi u 'e' (parlerò, arriverò)." },
    ],
  },
  "A2.10": {
    moduleId: "A2.10",
    title: "Neformalni imperativ (tu, noi, voi)",
    quickHook:
      "Kad daješ upute prijatelju ili recept u kuhinji, pazi na jednu caku: kod glagola na -are u 2. licu (tu) završetak je -a (Parla! Mangia!), a ako nekome braniš nešto ('Ne radi to!'), samo reci non + infinitiv!",
    microRule: {
      title: "Pozitivni imperativ vs. Niječni (non + infinitiv)",
      formula: "tu: -a (-are) / -i (-ere/-ire) · Niječni tu: non + infinitiv!",
      examples: [
        { italian: "Gira a destra e poi vai dritto!", croatian: "Skreni desno i onda idi ravno!", highlight: "Gira / vai" },
        { italian: "Non preoccuparti, non avere fretta!", croatian: "Ne brini se, ne žuri!", highlight: "Non preoccuparti" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Zabrana u 2. licu jednine",
        croatianLogic: "'Ne idi!', 'Ne govori!' — isti oblik kao i pozitivni imperativ.",
        italianLogic: "U talijanskom pozitivni imperativ ('Va'!' = Idi!) i zabrana ('Non andare!' = Ne idi!) koriste različite oblike. Niječni 'tu' uvijek koristi infinitiv!",
        takeaway: "Za 'Nemoj...!' samo stavi 'Non' + cijeli infinitiv.",
      },
    ],
    patternTables: [
      {
        title: "Imperativ za TU",
        rows: [
          { label: "-ARE (ascoltare)", stem: "ascolt", ending: "a!", example: "Ascolta bene!", translation: "Slušaj pažljivo!" },
          { label: "-ERE/-IRE (prendere)", stem: "prend", ending: "i!", example: "Prendi l'ombrello!", translation: "Uzmi kišobran!" },
          { label: "Niječni (svi glagoli)", stem: "non ", ending: "andare!", example: "Non dimenticare le chiavi!", translation: "Ne zaboravi ključeve!" },
        ],
      },
    ],
    contextExamples: [
      { italian: "Fa' attenzione al gradino e dimmi se hai bisogno di aiuto.", highlight: "Fa' / dimmi", croatian: "Pazi na stepenicu i reci mi ako trebaš pomoć." },
    ],
    commonTraps: [
      { wrong: "Non parla così veloce!", right: "Non parlare così veloce!", explanation: "Niječni imperativ za 'tu' uvijek koristi infinitiv (non parlare), nikad oblik na -a!" },
    ],
  },
  "B1.01": {
    moduleId: "B1.01",
    title: "Condizionale presente: želje i uljudnost",
    quickHook:
      "Kondicional je tvoj alat za zvučati kao kulturan odrasli Talijan. Umjesto direktnog 'Voglio', koristi 'Vorrei' (Htio bih), 'Potrei' (Mogao bih) i 'Dovrei' (Trebao bih). Osnove su iste kao u futuru!",
    microRule: {
      title: "Futurska osnova + kondicionalni nastavci (-ei, -esti, -ebbe)",
      formula: "vorrei / potrei / dovrei / sarei / avrei + infinitiv",
      examples: [
        { italian: "Potrebbe mandarmi il documento entro venerdì?", croatian: "Biste li mi mogli poslati dokument do petka?", highlight: "Potrebbe" },
        { italian: "Al posto tuo, accetterei l'offerta.", croatian: "Na tvom mjestu, prihvatio bih ponudu.", highlight: "accetterei" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Tvorba kondicionala",
        croatianLogic: "Koristimo 'bih/bi/bismo' + glagolski pridjev ('htio bih').",
        italianLogic: "Sve je spojeno u jednu riječ na kraju glagola: vorr-ei, vorr-esti, vorr-ebbe, vorr-emmo, vorr-este, vorr-ebbero.",
        takeaway: "Nastavci -ei / -ebbe najčešće se čuju u restoranima, uredima i savjetima.",
      },
    ],
    patternTables: [
      {
        title: "Condizionale presente",
        rows: [
          { label: "io", stem: "parler / vorr", ending: "ei", example: "Vorrei un tavolo.", translation: "Htio bih stol." },
          { label: "tu", stem: "parler / potr", ending: "esti", example: "Potresti aiutarmi?", translation: "Bi li mi mogao pomoći?" },
          { label: "lui / lei / Lei", stem: "parler / dovr", ending: "ebbe", example: "Dovrebbe riposare.", translation: "Trebao/Trebala bi se odmoriti." },
          { label: "noi", stem: "parler / sar", ending: "emmo", example: "Saremmo felici.", translation: "Bili bismo sretni." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Mi piacerebbe lavorare a Milano per qualche anno.", highlight: "Mi piacerebbe", croatian: "Svidjelo bi mi se raditi u Milanu nekoliko godina." },
    ],
    commonTraps: [
      { wrong: "Noi parleremo (u značenju 'bismo govorili').", right: "Noi parleremmo.", explanation: "Kondicional za 'noi' uvijek ima dvostruko 'm' (-emmo), dok futur ima jedno 'm' (-emo)!" },
    ],
  },
  "B1.02": {
    moduleId: "B1.02",
    title: "Condizionale passato: propuštene prilike",
    quickHook:
      "Kad žališ za nečim što se nije dogodilo ('Trebao sam krenuti ranije') ili prepričavaš što je netko obećao u prošlosti ('Rekao je da će doći'), koristiš prošli kondicional: avrei/sarei + particip!",
    microRule: {
      title: "Kondicional od avere/essere + particip prošli",
      formula: "avrei / sarei + particip · Ha detto che sarebbe venuto (budućnost u prošlosti)",
      examples: [
        { italian: "Avrei voluto viaggiare di più l'anno scorso.", croatian: "Htio bih bio više putovati prošle godine.", highlight: "Avrei voluto" },
        { italian: "Pensavo che saresti arrivato prima.", croatian: "Mislio sam da ćeš stići ranije.", highlight: "saresti arrivato" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Budućnost u prošlosti",
        croatianLogic: "Kažemo 'Rekao je da će doći' (futur).",
        italianLogic: "U talijanskom se iza prošlog glagola ('ha detto che') za buduću radnju OBAVEZNO koristi prošli kondicional: 'Ha detto che sarebbe venuto', nikad futur!",
        takeaway: "Rekao je da ĆE → Ha detto che SAREBBE/AVREBBE...",
      },
    ],
    patternTables: [
      {
        title: "Prošli kondicional u praksi",
        rows: [
          { label: "Žaljenje (avere)", stem: "avrei ", ending: "dovuto", example: "Avrei dovuto chiamare.", translation: "Trebao sam nazvati." },
          { label: "Budućnost u prošlosti (essere)", stem: "sarebbe ", ending: "venuto", example: "Sapevo che sarebbe partito.", translation: "Znao sam da će otići." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Senza il tuo aiuto non ce l'avrei mai fatta!", highlight: "l'avrei mai fatta", croatian: "Bez tvoje pomoći nikad ne bih uspio!" },
    ],
    commonTraps: [
      { wrong: "Ha detto che verrà domani (prepričano u prošlosti).", right: "Ha detto che sarebbe venuto il giorno dopo.", explanation: "Talijanski u neupravnom govoru u prošlosti traži condizionale passato umjesto futura." },
    ],
  },
  "B1.03": {
    moduleId: "B1.03",
    title: "Trapassato prossimo: pretprošlo vrijeme",
    quickHook:
      "Kad pričaš o prošlosti i želiš spomenuti nešto što se dogodilo JOŠ RANIJE (npr. 'Kad sam stigao na stanicu, vlak je već bio otišao'), koristiš trapassato prossimo: imperfetto od avere/essere + particip.",
    microRule: {
      title: "Imperfetto od avere/essere + particip prošli",
      formula: "avevo / ero + [particip prošli]",
      examples: [
        { italian: "Quando sono arrivato, il treno era già partito.", croatian: "Kad sam stigao, vlak je već bio otišao.", highlight: "era già partito" },
        { italian: "Non avevo mai visto Milano prima d'ora.", croatian: "Nikad prije nisam vidio Milano.", highlight: "avevo mai visto" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Pluskvamperfekt u razgovoru",
        croatianLogic: "Rijetko koristimo pluskvamperfekt ('bio sam otišao'), češće kažemo samo 'već je otišao'.",
        italianLogic: "Talijani redovito i prirodno koriste trapassato prossimo uz riječi 'già', 'prima', 'mai' kad opisuju radnju prije neke druge prošle radnje.",
        takeaway: "Avevo / Ero + particip = prošlost prije prošlosti.",
      },
    ],
    patternTables: [
      {
        title: "Trapassato prossimo",
        rows: [
          { label: "S avere", stem: "avevo ", ending: "fatto", example: "Avevo già prenotato.", translation: "Već sam bio rezervirao." },
          { label: "S essere", stem: "ero ", ending: "arrivato/a", example: "Ero appena uscito.", translation: "Upravo sam bio izašao." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Mi ha ringraziato per il consiglio che gli avevo dato.", highlight: "avevo dato", croatian: "Zahvalio mi je za savjet koji sam mu bio dao." },
    ],
    commonTraps: [
      { wrong: "Quando sono arrivato, il film ha già iniziato.", right: "Quando sono arrivato, il film era già iniziato.", explanation: "Radnja koja se završila prije tvog dolaska traži trapassato prossimo (era iniziato)." },
    ],
  },
  "B1.04": {
    moduleId: "B1.04",
    title: "Sastavljene (dvostruke) zamjenice",
    quickHook:
      "Što kad u istoj rečenici imaš i 'meni' i 'to' (npr. 'Daješ mi ga', 'Šaljem ti je')? Samo spoji dvije zamjenice! Prva ide neizravna (mi→me, ti→te, ci→ce, vi→ve), a gli/le oboje postaju 'glie-' i pišu se spojeno: glielo, gliela!",
    microRule: {
      title: "i prelazi u e ispred lo/la/li/le/ne · gli/le postaju glie-",
      formula: "me lo · te la · glielo · gliela · ce li · ve ne",
      examples: [
        { italian: "Il libro? Te lo presto volentieri!", croatian: "Knjigu? Rado ti je posuđujem!", highlight: "Te lo" },
        { italian: "Ho chiesto la foto a Marco e me l'ha mandata.", croatian: "Tražio sam Marca fotografiju i poslao mi ju je.", highlight: "me l'ha mandata" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Redoslijed zamjenica",
        croatianLogic: "Kažemo 'Dajem ti ga' (prvo dativ 'ti', pa akuzativ 'ga').",
        italianLogic: "Identičan redoslijed! Prvo ide kome (te), pa što (lo), samo stoje ispred glagola: 'Te lo do'.",
        takeaway: "Zapamti: mi→me, ti→te, ci→ce, vi→ve, a gli/le→glie- (spojeno u jednu riječ!).",
      },
    ],
    patternTables: [
      {
        title: "Kombinacije zamjenica",
        rows: [
          { label: "meni + to", stem: "me ", ending: "lo / la", example: "Me lo dici dopo?", translation: "Reći ćeš mi to kasnije?" },
          { label: "njemu/njoj + to", stem: "glie", ending: "lo / la", example: "Glielo spiego subito.", translation: "Odmah mu/joj to objašnjavam." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Puoi mandarmelo via email?", highlight: "mandarmelo", croatian: "Možeš li mi to poslati e-mailom?", note: "Iza infinitiva zamjenice se lijepe na kraj kao jedna riječ." },
    ],
    commonTraps: [
      { wrong: "Ti lo do domani.", right: "Te lo do domani.", explanation: "Ispred lo, la, li, le, ne, samoglasnik 'i' uvijek prelazi u 'e' (me, te, ce, ve)." },
    ],
  },
  "B1.05": {
    moduleId: "B1.05",
    title: "Čestice CI i NE",
    quickHook:
      "Dvije male riječi koje Talijani ubacuju svugdje! 'CI' zamjenjuje mjesto ('tamo') ili ideju s 'a/su/in' ('razmišljam o tome' = ci penso). 'NE' zamjenjuje količinu ('od toga') ili temu s 'di' ('pričamo o tome' = ne parliamo).",
    microRule: {
      title: "CI = tamo / o tome (a) · NE = od toga / o tome (di)",
      formula: "ci vado (idem tamo) · ne voglio due (želim dva komada) · ci vuole / ci metto",
      examples: [
        { italian: "Vai a Milano? — Sì, ci vado domani.", croatian: "Ideš u Milano? — Da, idem tamo sutra.", highlight: "ci vado" },
        { italian: "Quanti caffè bevi? — Ne bevo due al giorno.", croatian: "Koliko kava piješ? — Pijem ih dvije dnevno.", highlight: "Ne bevo due" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Trajanje: volerci vs. metterci",
        croatianLogic: "'Treba mi 20 minuta' ili 'Put traje 20 minuta'.",
        italianLogic: "'Ci vuole / Ci vogliono' je bezlično ('Treba 20 minuta': Ci vogliono 20 minuti), dok 'metterci' pokazuje koliko TI vremena trošiš ('Ci metto 20 minuti' = Treba mi 20 min).",
        takeaway: "Bezlično = ci vuole/ci vogliono. Osobno (ja, ti, mi) = ci metto/metti/mettiamo.",
      },
    ],
    patternTables: [
      {
        title: "CI vs. NE",
        rows: [
          { label: "CI (mjesto / a+nešto)", stem: "ci ", ending: "penso / vado", example: "Ci penso io!", translation: "Ja ću se pobrinuti za to!" },
          { label: "NE (količina / di+nešto)", stem: "ne ", ending: "parliamo / prendo", example: "Ne prendo un chilo.", translation: "Uzimam kilu toga." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Quanto tempo ci vuole per arrivare in centro? — Ci metto dieci minuti in metro.", highlight: "ci vuole / Ci metto", croatian: "Koliko treba do centra? — Treba mi deset minuta metroom." },
    ],
    commonTraps: [
      { wrong: "Bevo due (bez 'ne' kad je broj na kraju).", right: "Ne bevo due.", explanation: "Kad izostaviš imenicu iza broja (npr. 'kave'), u talijanskom OBAVEZNO moraš staviti 'ne' ispred glagola!" },
    ],
  },
  "B1.06": {
    moduleId: "B1.06",
    title: "Congiuntivo presente: izražavanje mišljenja",
    quickHook:
      "Kad god u talijanskom kažeš 'Mislim da...', 'Vjerujem da...', 'Čini mi se da...' (penso che, credo che, secondo me), ulaziš u zonu konjunktiva! To nije nikakav bauk: kod -are glagola nastavci su -i, a kod -ere/-ire su -a!",
    microRule: {
      title: "Penso che / Credo che + congiuntivo presente",
      formula: "-are → -i, -i, -i, -iamo, -iate, -ino · -ere/-ire → -a, -a, -a, -iamo, -iate, -ano",
      examples: [
        { italian: "Penso che Marco abbia ragione.", croatian: "Mislim da je Marco u pravu.", highlight: "abbia" },
        { italian: "Credo che questo film sia molto bello.", croatian: "Vjerujem da je ovaj film jako dobar.", highlight: "sia" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Subjektivnost nakon 'che'",
        croatianLogic: "Kod nas ide običan prezent: 'Mislim da on radi.'",
        italianLogic: "U talijanskom nakon glagola mišljenja, sumnje ili želje + 'che' ide konjunktiv: 'Penso che lui lavori' (a ne lavora).",
        takeaway: "Napomena: 'Secondo me' (po mom mišljenju) NE traži 'che' ni konjunktiv — ide običan indikativ!",
      },
    ],
    patternTables: [
      {
        title: "Ključni nepravilni konjunktivi (io / tu / lui)",
        rows: [
          { label: "essere", stem: "si", ending: "a", example: "Penso che sia vero.", translation: "Mislim da je istina." },
          { label: "avere", stem: "abbi", ending: "a", example: "Credo che abbia tempo.", translation: "Vjerujem da ima vremena." },
          { label: "fare / andare", stem: "facci / vad", ending: "a", example: "Spero che vada bene.", translation: "Nadam se da ide dobro." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Non credo che lui parli bene inglese.", highlight: "parli", croatian: "Ne vjerujem da dobro govori engleski." },
    ],
    commonTraps: [
      { wrong: "Secondo me che sia una buona idea.", right: "Secondo me è una buona idea.", explanation: "Iza 'secondo me' ne ide 'che' niti konjunktiv — koristi običan indikativ!" },
    ],
  },
  "B1.07": {
    moduleId: "B1.07",
    title: "Congiuntivo: emocije, sumnja i nužnost",
    quickHook:
      "Svaki put kad izražavaš nadu (spero che), strah (ho paura che), sumnju (dubito che) ili potrebu (bisogna che), koristiš konjunktiv! Jedina iznimka: ako je isti subjekt s obje strane ('Nadam se da ću ja doći'), ne treba 'che' — samo stavi 'di + infinitiv'!",
    microRule: {
      title: "Različiti subjekti = che + congiuntivo · Isti subjekt = di + infinitiv",
      formula: "Spero che tu venga vs. Spero di venire",
      examples: [
        { italian: "Bisogna che tutti capiscano le regole.", croatian: "Potrebno je da svi razumiju pravila.", highlight: "capiscano" },
        { italian: "Spero di finire in tempo.", croatian: "Nadam se da ću završiti na vrijeme.", highlight: "di finire" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Isti subjekt bez 'che'",
        croatianLogic: "Kažemo 'Nadam se da ću doći' (iako sam isti subjekt).",
        italianLogic: "U talijanskom ne možeš reći 'Spero che io venga' — zvuči neprirodno! Uvijek skrati na 'Spero di venire'.",
        takeaway: "Ja se nadam da ja... → di + infinitiv!",
      },
    ],
    patternTables: [
      {
        title: "Congiuntivo passato (za prošlu radnju)",
        rows: [
          { label: "avere / essere (konj.) + particip", stem: "abbia / sia ", ending: "fatto / arrivato", example: "Spero che abbia capito.", translation: "Nadam se da je shvatio." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Mi dispiace che tu non sia potuto venire ieri.", highlight: "sia potuto venire", croatian: "Žao mi je što jučer nisi mogao doći." },
    ],
    commonTraps: [
      { wrong: "Spero che io finisca presto.", right: "Spero di finire presto.", explanation: "Kad je isti subjekt u oba dijela rečenice, koristi 'di + infinitiv'." },
    ],
  },
  "B1.08": {
    moduleId: "B1.08",
    title: "Odnosne zamjenice: che, cui, il quale, chi",
    quickHook:
      "Za povezivanje rečenica ('film koji sam gledao' vs 'prijatelj s kojim idem') postoje samo dva glavna igrača: 'che' ide kad nema prijedloga, a 'cui' ide UVIJEK iza prijedloga (con cui, di cui, in cui)!",
    microRule: {
      title: "Bez prijedloga = che · Iza prijedloga = cui",
      formula: "il film che ho visto · l'amico con cui esco · chi = tko god",
      examples: [
        { italian: "Il regista di cui ti parlavo ha vinto un premio.", croatian: "Redatelj o kojem sam ti pričao osvojio je nagradu.", highlight: "di cui" },
        { italian: "La città in cui vivo è molto dinamica.", croatian: "Grad u kojem živim je jako dinamičan.", highlight: "in cui" },
      ],
    },
    croatianContrast: [
      {
        aspect: "'Koji' po padežima vs. che/cui",
        croatianLogic: "Mijenjamo 'koji, kojeg, kojem, s kojim'.",
        italianLogic: "'Che' i 'cui' su potpuno NEPROMJENJIVI! Ne mijenjaju ni rod ni broj — samo ispred 'cui' staviš potreban prijedlog.",
        takeaway: "Prijedlog + cui = 'o kojem', 's kojom', 'u kojima'.",
      },
    ],
    patternTables: [
      {
        title: "Che vs. Cui vs. Chi",
        rows: [
          { label: "Subjekt / Objekt", stem: "ch", ending: "e", example: "Il libro che leggo.", translation: "Knjiga koju čitam." },
          { label: "Iza prijedloga", stem: "con / di / in ", ending: "cui", example: "La casa in cui abito.", translation: "Kuća u kojoj živim." },
          { label: "Onaj tko (bez imenice)", stem: "ch", ending: "i", example: "Chi cerca, trova.", translation: "Tko traži, taj i nađe." },
        ],
      },
    ],
    contextExamples: [
      { italian: "È una mostra che consiglio a chi ama l'arte moderna.", highlight: "che / chi", croatian: "To je izložba koju preporučujem onima koji vole modernu umjetnost." },
    ],
    commonTraps: [
      { wrong: "L'amico con che esco.", right: "L'amico con cui esco.", explanation: "Iza prijedloga (con, di, a, in, per) nikad ne smije stajati 'che' — uvijek mora biti 'cui'!" },
    ],
  },
  "B1.09": {
    moduleId: "B1.09",
    title: "Formalni imperativ (Lei) i uzročni veznici",
    quickHook:
      "Kad na poslu ili u korisničkoj podršci nekome na 'Vi' (Lei) daješ uputu ('Pričekajte trenutak', 'Recite mi'), koristiš oblike konjunktiva — i zamjenice uvijek idu ISPRED glagola (Mi dica, Non si preoccupi)!",
    microRule: {
      title: "Formalni imperativ = konjunktiv · Zamjenica stoji ISPRED",
      formula: "Mi dica! · Aspetti! · Non si preoccupi! · siccome / poiché / quindi",
      examples: [
        { italian: "Mi mandi il file appena può, per favore.", croatian: "Pošaljite mi datoteku čim možete, molim.", highlight: "Mi mandi" },
        { italian: "Siccome il sistema era lento, ho riavviato il PC.", croatian: "Budući da je sustav bio spor, ponovno sam pokrenuo računalo.", highlight: "Siccome" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Mjesto zamjenice u imperativu",
        croatianLogic: "Kod nas je isto za ti i Vi.",
        italianLogic: "U neformalnom 'tu' zamjenica ide IZA ('Dimmi!' = Reci mi!), a u formalnom 'Lei' ide ISPRED ('Mi dica!' = Recite mi!).",
        takeaway: "Neformalno: Dimmi! Formalno: Mi dica!",
      },
    ],
    patternTables: [
      {
        title: "Neformalno (tu) vs. Formalno (Lei)",
        rows: [
          { label: "Reći", stem: "Dimmi / ", ending: "Mi dica", example: "Mi dica tutto.", translation: "Recite mi sve." },
          { label: "Pričekati", stem: "Aspetta / ", ending: "Aspetti", example: "Aspetti un attimo.", translation: "Pričekajte trenutak." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Non si preoccupi, risolviamo subito il problema.", highlight: "Non si preoccupi", croatian: "Ne brinite se, odmah ćemo riješiti problem." },
    ],
    commonTraps: [
      { wrong: "Dicami, signore!", right: "Mi dica, signore!", explanation: "U formalnom imperativu (Lei) zamjenica uvijek stoji ispred glagola." },
    ],
  },
  "B1.10": {
    moduleId: "B1.10",
    title: "Neupravni govor i povezivanje argumenata",
    quickHook:
      "Za raspravu o društvu, poslu i trendovima trebaju ti dobri diskursni markeri (da un lato... dall'altro, tuttavia, inoltre) i prepričavanje tuđih izjava u prezentu (dice che, chiede se, consiglia di).",
    microRule: {
      title: "Pitanja u neupravnom govoru traže 'se' (da li) · Savjeti 'di + infinitiv'",
      formula: "Dice che... · Chiede se... · Consiglia di + infinitiv",
      examples: [
        { italian: "Da un lato il lavoro da remoto è comodo, dall'altro isola.", croatian: "S jedne strane rad na daljinu je praktičan, s druge izolira.", highlight: "Da un lato ... dall'altro" },
        { italian: "Il collega chiede se possiamo spostare la riunione.", croatian: "Kolega pita možemo li pomaknuti sastanak.", highlight: "chiede se" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Pitanje s 'da li / je li'",
        croatianLogic: "'Pita je li slobodno.'",
        italianLogic: "U talijanskom se uvijek koristi 'se': 'Chiede se è libero.'",
        takeaway: "Pitanje bez upitne riječi u prepričavanju uvijek uvodi 'se'.",
      },
    ],
    patternTables: [
      {
        title: "Ključni konektori za raspravu",
        rows: [
          { label: "Nasuprot tome / Međutim", stem: "tuttavi", ending: "a / invece", example: "Tuttavia, i costi aumentano.", translation: "Međutim, troškovi rastu." },
          { label: "Osim toga / Zaključno", stem: "inoltre / ", ending: "in conclusione", example: "Inoltre, aiuta l'ambiente.", translation: "Osim toga, pomaže okolišu." },
        ],
      },
    ],
    contextExamples: [
      { italian: "L'articolo sostiene che la mobilità verde sia fondamentale.", highlight: "sostiene che", croatian: "Članak tvrdi da je zelena mobilnost ključna." },
    ],
    commonTraps: [
      { wrong: "Mi chiede che voglio uscire.", right: "Mi chiede se voglio uscire.", explanation: "Za da/ne pitanja u neupravnom govoru koristi se 'se', a ne 'che'." },
    ],
  },
  "B2.01": {
    moduleId: "B2.01",
    title: "Congiuntivo imperfetto i trapassato",
    quickHook:
      "Za prošle sumnje, želje koje počinju s 'Magari!' (Da bar!) i sve one 'što bi bilo kad bi bilo' rečenice, koristiš konjunktiv imperfekta (-assi, -essi, -issi) i trapassata (avessi/fossi + particip).",
    microRule: {
      title: "Magari + congiuntivo imperfetto (sada/buduće) ili trapassato (prošlo)",
      formula: "-assi / -essi / -issi · fossi / avessi · magari avessi saputo!",
      examples: [
        { italian: "Magari potessi parlare italiano perfettamente!", croatian: "Da bar mogu savršeno govoriti talijanski!", highlight: "potessi" },
        { italian: "Pensavo che avessi già finito.", croatian: "Mislio sam da si već završio.", highlight: "avessi già finito" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Želja s 'Da bar...'",
        croatianLogic: "'Da bar imam više vremena!' (prezent).",
        italianLogic: "U talijanskom se za neostvarivu želju u sadašnjosti koristi konjunktiv imperfekta: 'Magari avessi più tempo!'",
        takeaway: "Magari + -ssi oblik = Da bar!",
      },
    ],
    patternTables: [
      {
        title: "Congiuntivo imperfetto",
        rows: [
          { label: "essere / avere (io/tu)", stem: "foss / avess", ending: "i", example: "Se fossi in te...", translation: "Da sam na tvom mjestu..." },
          { label: "lui / lei", stem: "foss / avess", ending: "e", example: "Credevo che fosse qui.", translation: "Mislio sam da je ovdje." },
          { label: "noi / loro", stem: "fossimo / fosser", ending: "o", example: "Speravo che venissero.", translation: "Nadao sam se da će doći." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Avrei preferito che me lo avessi detto prima.", highlight: "avessi detto", croatian: "Više bih volio da si mi to rekao ranije." },
    ],
    commonTraps: [
      { wrong: "Se sarei ricco...", right: "Se fossi ricco...", explanation: "Iza 'se' u pogodbenoj rečenici NIKAD ne ide kondicional! Uvijek ide konjunktiv (Se fossi...)." },
    ],
  },
  "B2.02": {
    moduleId: "B2.02",
    title: "Pogodbene rečenice (Periodo ipotetico)",
    quickHook:
      "Tri razine 'ako/kad bih': 1) Stvarnost (Se piove, resto a casa), 2) Mogućnost (Se avessi tempo, verrei = Kad bih imao, došao bih), 3) Nemoguća prošlost (Se fossi partito prima, sarei arrivato = Da sam krenuo, stigao bih).",
    microRule: {
      title: "Zlatno pravilo: SE nikad ne voli kondicional!",
      formula: "2. tip: Se + cong. imperf. + cond. presente · 3. tip: Se + cong. trapass. + cond. passato",
      examples: [
        { italian: "Se avessi più soldi, comprerei una casa sul mare.", croatian: "Kad bih imao više novca, kupio bih kuću na moru.", highlight: "Se avessi ... comprerei" },
        { italian: "Se me l'avessi chiesto, ti avrei aiutato.", croatian: "Da si me pitao, bio bih ti pomogao.", highlight: "avessi chiesto ... avrei aiutato" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Dvostruki kondicional u hrvatskom",
        croatianLogic: "Kažemo 'Kad bih imao, kupio bih' (kondicional u oba dijela).",
        italianLogic: "U talijanskom dio sa 'se' mora imati konjunktiv (Se avessi), a glavni dio kondicional (comprerei).",
        takeaway: "Prvi dio: Se + -ssi. Drugi dio: -ei/-ebbe.",
      },
    ],
    patternTables: [
      {
        title: "Tri tipa pogodbenih rečenica",
        rows: [
          { label: "1. Stvarnost", stem: "Se + ", ending: "indikativ", example: "Se studi, impari.", translation: "Ako učiš, naučiš." },
          { label: "2. Mogućnost", stem: "Se + cong. impf. → ", ending: "cond. pres.", example: "Se potessi, verrei.", translation: "Kad bih mogao, došao bih." },
          { label: "3. Nestvarnost", stem: "Se + cong. trap. → ", ending: "cond. pass.", example: "Se avessi studiato, avrei passato.", translation: "Da sam učio, položio bih." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Se fossi in te, accetterei la proposta senza esitare.", highlight: "Se fossi in te", croatian: "Da sam na tvom mjestu, prihvatio bih prijedlog bez oklijevanja." },
    ],
    commonTraps: [
      { wrong: "Se avrei tempo, andrei al mare.", right: "Se avessi tempo, andrei al mare.", explanation: "Iza 'se' u 2. i 3. tipu pogodbe uvijek ide konjunktiv, nikad kondicional." },
    ],
  },
  "B2.03": {
    moduleId: "B2.03",
    title: "Slaganje vremena u konjunktivu",
    quickHook:
      "Kako znaš koji od 4 konjunktiva odabrati? Gledaš samo glagol u glavnoj rečenici! Ako je glavni glagol u prezentu/futuru, koristiš sadašnji/prošli konjunktiv. Ako je u prošlosti/kondicionalu, koristiš imperfekt/trapassato konjunktiva.",
    microRule: {
      title: "Sadašnjost glavne → presente/passato · Prošlost glavne → imperfetto/trapassato",
      formula: "Penso che sia/sia stato · Pensavo/Vorrei che fosse/fosse stato",
      examples: [
        { italian: "Penso che abbia già finito. vs. Pensavo che avesse già finito.", croatian: "Mislim da je već završio. vs. Mislio sam da je već bio završio.", highlight: "abbia / avesse" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Slaganje vremena (Consecutio temporum)",
        croatianLogic: "Kažemo 'Mislio sam da je on ovdje' (ostaje prezent u zavisnoj).",
        italianLogic: "Talijanski povlači zavisnu rečenicu u prošlost: 'Pensavo che fosse qui' (konjunktiv imperfekta).",
        takeaway: "Glavni glagol u prošlosti ili kondicionalu vuče zavisni u imperfetto/trapassato.",
      },
    ],
    patternTables: [
      {
        title: "Matrica slaganja vremena",
        rows: [
          { label: "Glavni: Prezent/Futur", stem: "cong. ", ending: "presente / passato", example: "Credo che venga / sia venuto.", translation: "Vjerujem da dolazi / da je došao." },
          { label: "Glavni: Prošlost/Kond.", stem: "cong. ", ending: "imperfetto / trapassato", example: "Credevo che venisse / fosse venuto.", translation: "Mislio sam da dolazi / da je došao." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Vorrei che tutti capissero l'importanza di questa scelta.", highlight: "capissero", croatian: "Volio bih da svi razumiju važnost ovog izbora." },
    ],
    commonTraps: [
      { wrong: "Vorrei che tu venga con me.", right: "Vorrei che tu venissi con me.", explanation: "'Vorrei' je kondicional i traži congiuntivo imperfetto (venissi), ne presente!" },
    ],
  },
  "B2.04": {
    moduleId: "B2.04",
    title: "Pasiv (essere, venire, andare) i si passivante",
    quickHook:
      "U talijanskim vijestima pasiv se ne radi samo s 'essere' — za dinamičnu radnju koriste 'venire' ('Il ponte viene costruito' = Most se gradi), a za obavezu 'andare' ('Va pagato' = Mora se platiti)! Tu je i česti 'si passivante' ('Si vendono case' = Prodaju se kuće).",
    microRule: {
      title: "essere (stanje) · venire (radnja u tijeku) · andare (mora se)",
      formula: "La legge viene approvata · Il modulo va firmato · Si parlano molte lingue",
      examples: [
        { italian: "Il contratto va firmato entro domani.", croatian: "Ugovor mora biti potpisan do sutra.", highlight: "va firmato" },
        { italian: "In questa zona si producono ottimi vini.", croatian: "U ovom kraju proizvode se odlična vina.", highlight: "si producono" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Si passivante vs. povratni pasiv",
        croatianLogic: "'Ovdje se prodaju knjige' (glagol u množini prati 'knjige').",
        italianLogic: "Potpuno isto! 'Qui si vendono libri' (množina) i 'Qui si vende pane' (jednina).",
        takeaway: "Si passivante radi identično kao hrvatski pasiv sa 'se'!",
      },
    ],
    patternTables: [
      {
        title: "Tri pasiva u talijanskom",
        rows: [
          { label: "Dinamična radnja", stem: "viene ", ending: "costruito", example: "Il museo viene restaurato.", translation: "Muzej se restaurira." },
          { label: "Nužnost / Obaveza", stem: "va ", ending: "fatto", example: "Questo modulo va compilato.", translation: "Ovaj obrazac se mora ispuniti." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Secondo le notizie, il nuovo ponte verrà inaugurato in primavera.", highlight: "verrà inaugurato", croatian: "Prema vijestima, novi most bit će otvoren na proljeće." },
    ],
    commonTraps: [
      { wrong: "In Italia si mangia molti gelati.", right: "In Italia si mangiano molti gelati.", explanation: "Kod 'si passivante' glagol se mora slagati u broju s imenicom (molti gelati → mangiano)." },
    ],
  },
  "B2.05": {
    moduleId: "B2.05",
    title: "Passato remoto: književnost i povijest",
    quickHook:
      "Passato remoto je talijanski aorist/književna prošlost. Na sjeveru ga skoro nitko ne koristi u govoru (tamo vlada passato prossimo), ali ga stalno viđaš u knjigama, biografijama i na jugu Italije.",
    microRule: {
      title: "Prepoznaj najčešće oblike: fu, ebbe, fece, disse, vide, nacque",
      formula: "Dante nacque a Firenze · Colombo scoprì l'America",
      examples: [
        { italian: "Leonardo da Vinci nacque nel 1452 e visse in Francia.", croatian: "Leonardo da Vinci rođen je 1452. i živio je u Francuskoj.", highlight: "nacque / visse" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Aorist vs. perfekt",
        croatianLogic: "Aorist je rijedak u govoru, češći u književnosti.",
        italianLogic: "Upravo tako funkcionira i passato remoto u standardnom talijanskom — u govoru (osim na jugu) uvijek koristi passato prossimo, a passato remoto čitaj i razumij u tekstovima.",
        takeaway: "Bitno je prepoznati ga u čitanju i biografijama!",
      },
    ],
    patternTables: [
      {
        title: "Ključni nepravilni oblici (3. lice jednine)",
        rows: [
          { label: "essere / avere", stem: "f", ending: "u / ebbe", example: "Fu un grande artista.", translation: "Bio je velik umjetnik." },
          { label: "fare / dire / vedere", stem: "fec / diss / vid", ending: "e", example: "Disse la verità.", translation: "Rekao je istinu." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Nel 1861 l'Italia divenne un regno unito.", highlight: "divenne", croatian: "1861. godine Italija je postala ujedinjeno kraljevstvo." },
    ],
    commonTraps: [
      { wrong: "Korištenje passato remoto za 'jučer': Ieri andai al bar.", right: "Ieri sono andato al bar.", explanation: "Za nedavne događaje u svakodnevnom govoru standardni talijanski uvijek koristi passato prossimo." },
    ],
  },
  "B2.06": {
    moduleId: "B2.06",
    title: "Futuro anteriore i poslovno pregovaranje",
    quickHook:
      "Futuro anteriore (avrò/sarò + particip) ima dvije sjajne primjene: 1) Radnja koja će biti završena prije druge buduće radnje ('Čim završim projekt, javit ću ti'), 2) Nagađanje o prošlosti ('Bit će da je zaboravio' = Avrà dimenticato).",
    microRule: {
      title: "Futur od avere/essere + particip prošli",
      formula: "Appena avrò finito, ti chiamerò · Sarà già partito (nagađanje)",
      examples: [
        { italian: "Appena avrò ricevuto il contratto, lo firmerò.", croatian: "Čim budem primio ugovor, potpisat ću ga.", highlight: "avrò ricevuto" },
        { italian: "Non risponde: avrà spento il telefono.", croatian: "Ne javlja se: bit će da je ugasio telefon.", highlight: "avrà spento" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Futur drugi",
        croatianLogic: "Imamo futur drugi ('Kad budem završio, javit ću se').",
        italianLogic: "Futuro anteriore je doslovno naš futur drugi — samo pazi da se koristi i za pretpostavke o prošlosti ('Bit će da je...')!",
        takeaway: "Appena / Quando + futuro anteriore → futuro semplice.",
      },
    ],
    patternTables: [
      {
        title: "Futuro anteriore",
        rows: [
          { label: "S avere", stem: "avrò ", ending: "finito", example: "Quando avrò finito, uscirò.", translation: "Kad budem završio, izaći ću." },
          { label: "Epistemičko nagađanje", stem: "sarà ", ending: "stato", example: "Sarà stato un errore.", translation: "Bit će da je bila greška." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Entro venerdì avremo completato tutte le analisi.", highlight: "avremo completato", croatian: "Do petka ćemo dovršiti sve analize." },
    ],
    commonTraps: [
      { wrong: "Appena finisco, ti chiamerò (u formalnom pisanju).", right: "Appena avrò finito, ti chiamerò.", explanation: "Za jasnu prijevremenost u budućnosti koristi futuro anteriore." },
    ],
  },
  "B2.07": {
    moduleId: "B2.07",
    title: "Implicitne rečenice (gerund, particip, infinitiv)",
    quickHook:
      "Kad želiš zvučati sažeto i elegantno bez gomile 'che' i 'quando', koristi implicitne oblike: gerund ('Pur essendo stanco' = Iako sam umoran) ili apsolutni particip ('Finita la riunione' = Kad je sastanak završio).",
    microRule: {
      title: "Gerund (-ando/-endo) · Apsolutni particip · Infinitiv s prijedlogom",
      formula: "Pur + gerundio (iako) · Finita la riunione · Prima di + infinitiv",
      examples: [
        { italian: "Finita la riunione, siamo andati a pranzo.", croatian: "Kad je sastanak završio, otišli smo na ručak.", highlight: "Finita la riunione" },
        { italian: "Pur avendo poco tempo, ha accettato.", croatian: "Iako je imao malo vremena, prihvatio je.", highlight: "Pur avendo" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Glagolski prilozi",
        croatianLogic: "Koristimo 'radeći', 'završivši'.",
        italianLogic: "Talijanski gerund i particip prošli na početku rečenice puno su češći u poslovnom i novinarskom stilu.",
        takeaway: "Particip na početku rečenice ('Arrivato a casa...') slaže se sa subjektom!",
      },
    ],
    patternTables: [
      {
        title: "Sažete konstrukcije",
        rows: [
          { label: "Dopusna (iako)", stem: "Pur ", ending: "essendo", example: "Pur essendo caro, è utile.", translation: "Iako je skupo, korisno je." },
          { label: "Vremenska (nakon)", stem: "Finit", ending: "a la lezione", example: "Finita la lezione, esco.", translation: "Po završetku sata, izlazim." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Prima di prendere una decisione, valutiamo i rischi.", highlight: "Prima di prendere", croatian: "Prije donošenja odluke, procijenimo rizike." },
    ],
    commonTraps: [
      { wrong: "Prima di partire, devo finire — s različitim subjektom bez che.", right: "Prima che tu parta, devo finire.", explanation: "Implicitne rečenice s infinitivom smiju se koristiti samo kad je subjekt isti." },
    ],
  },
  "B2.08": {
    moduleId: "B2.08",
    title: "Pronominalni glagoli (farcela, cavarsela, andarsene)",
    quickHook:
      "Ovo je tajni sastojak pravog, kolokvijalnog talijanskog! Dodavanjem malih čestica (ci, ne, la) običan glagol dobiva potpuno novo značenje: fare → farcela (uspjeti), andare → andarsene (otići zauvijek), cavarsela (snaći se).",
    microRule: {
      title: "Enklitike se odvajaju ispred spregnutog glagola",
      formula: "farcela → ce la faccio · andarsene → me ne vado · fregarsene → me ne frego",
      examples: [
        { italian: "Non preoccuparti, ce la farai sicuramente!", croatian: "Ne brini, sigurno ćeš uspjeti!", highlight: "ce la farai" },
        { italian: "È tardi, me ne vado a casa.", croatian: "Kasno je, odoh ja doma.", highlight: "me ne vado" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Idiomatski glagoli",
        croatianLogic: "Koristimo prefikse ili frazeme ('izvući se', 'uspjeti', 'otići').",
        italianLogic: "Talijani lijepe kombinacije zamjenica (ce la, me ne, se la) koje u passato prossimo uvijek uzimaju pomoćni glagol prema zadnjoj čestici (ce l'ho fatta — zbog 'la'!).",
        takeaway: "Zapamti fiksne parove: ce la faccio (uspijevam), me ne vado (odlazim).",
      },
    ],
    patternTables: [
      {
        title: "Najčešći pronominalni glagoli",
        rows: [
          { label: "farcela (uspjeti)", stem: "ce la ", ending: "faccio", example: "Ce l'abbiamo fatta!", translation: "Uspjeli smo!" },
          { label: "andarsene (otići)", stem: "me ne ", ending: "vado", example: "Se n'è andato presto.", translation: "Otišao je rano." },
          { label: "cavarsela (snaći se)", stem: "me la ", ending: "cavo", example: "Te la cavi bene!", translation: "Dobro se snalaziš!" },
        ],
      },
    ],
    contextExamples: [
      { italian: "All'inizio il taliano sembrava difficile, ma ora me la cavo benissimo.", highlight: "me la cavo", croatian: "U početku se talijanski činio težak, ali sada se odlično snalazim." },
    ],
    commonTraps: [
      { wrong: "Ce l'ho fatto!", right: "Ce l'ho fatta!", explanation: "U farcela je skrivena ženska zamjenica 'la' — zato je u prošlosti uvijek 'ce l'ho fatta'!" },
    ],
  },
  "B2.09": {
    moduleId: "B2.09",
    title: "Napredni veznici uz konjunktiv",
    quickHook:
      "U javnim raspravama i esejima veznici poput benché (iako), affinché (kako bi), purché (pod uvjetom da) i senza che (a da ne) automatski pale konjunktiv — bez iznimke!",
    microRule: {
      title: "benché / sebbene / nonostante / affinché / purché + congiuntivo",
      formula: "Benché sia difficile... · Purché tu venga... · Affinché capiscano...",
      examples: [
        { italian: "Benché piovesse forte, siamo usciti lo stesso.", croatian: "Iako je jako padala kiša, svejedno smo izašli.", highlight: "Benché piovesse" },
        { italian: "Ti aiuto, purché tu mi ascolti.", croatian: "Pomoći ću ti, pod uvjetom da me slušaš.", highlight: "purché tu mi ascolti" },
      ],
    },
    croatianContrast: [
      {
        aspect: "'Iako' u talijanskom",
        croatianLogic: "'Iako je skupo...' (običan indikativ).",
        italianLogic: "'Anche se' ide s indikativom (Anche se è caro), ali književniji 'benché', 'sebbene' i 'nonostante' UVIJEK traže konjunktiv (Benché sia caro).",
        takeaway: "Anche se + indikativ vs. Benché/Sebbene + konjunktiv!",
      },
    ],
    patternTables: [
      {
        title: "Veznici koji traže konjunktiv",
        rows: [
          { label: "Dopusni (iako)", stem: "benché / ", ending: "sebbene", example: "Sebbene sia tardi, resto.", translation: "Iako je kasno, ostajem." },
          { label: "Pogodbeni (samo ako)", stem: "purch", ending: "é", example: "Purché funzioni!", translation: "Samo neka radi!" },
        ],
      },
    ],
    contextExamples: [
      { italian: "Dobbiamo agire subito affinché la situazione non peggiori.", highlight: "affinché ... peggiori", croatian: "Moramo djelovati odmah kako se situacija ne bi pogoršala." },
    ],
    commonTraps: [
      { wrong: "Benché è vero, non sono d'accordo.", right: "Benché sia vero, non sono d'accordo.", explanation: "Benché uvijek zahtijeva konjunktiv (sia), nikad indikativ (è)." },
    ],
  },
  "B2.10": {
    moduleId: "B2.10",
    title: "Neupravni govor u prošlosti i pragmatične čestice",
    quickHook:
      "Za sam vrh B2 razine: kad prepričavaš što je netko rekao u prošlosti ('Rekao je da će doći sutra'), pomiču se i vremena i riječi poput 'danas' → 'tog dana'. A za zvučati kao pravi Talijan, ubaci čestice 'mica', 'pure', 'appunto' i 'magari'!",
    microRule: {
      title: "Pomak vremena u prošlost + pragmatične čestice u govoru",
      formula: "oggi → quel giorno · domani → il giorno dopo · mica (uopće ne)",
      examples: [
        { italian: "Ha detto che il giorno dopo sarebbe partito.", croatian: "Rekao je da će sljedeći dan otići.", highlight: "il giorno dopo sarebbe partito" },
        { italian: "Non è mica male questo posto!", croatian: "Uopće nije loše ovo mjesto!", highlight: "mica" },
      ],
    },
    croatianContrast: [
      {
        aspect: "Pragmatična čestica 'mica'",
        croatianLogic: "Kažemo 'uopće nije', 'pa nije valjda'.",
        italianLogic: "'Mica' pojačava negaciju u razgovoru: 'Non costa mica tanto!' (Pa uopće ne košta puno!) ili u pitanju 'Hai mica visto le chiavi?' (Nisi slučajno vidio ključeve?).",
        takeaway: "Mica daje rečenici prirodan, razgovorni ton!",
      },
    ],
    patternTables: [
      {
        title: "Pomak vremena i deiktika",
        rows: [
          { label: "Prezent → Imperfetto", stem: "lavoro → ", ending: "lavorava", example: "Ha detto che lavorava lì.", translation: "Rekao je da radi tamo." },
          { label: "Futur → Cond. passato", stem: "verrò → ", ending: "sarebbe venuto", example: "Promise che sarebbe venuto.", translation: "Obećao je da će doći." },
        ],
      },
    ],
    contextExamples: [
      { italian: "Fai pure con calma, non ho nessuna fretta.", highlight: "pure", croatian: "Samo ti polako, uopće mi se ne žuri." },
    ],
    commonTraps: [
      { wrong: "Mica è vero (bez 'non' ispred glagola).", right: "Non è mica vero! / Mica vero!", explanation: "Kad je glagol u rečenici i stoji ispred 'mica', 'non' mora biti ispred glagola." },
    ],
  },
};
