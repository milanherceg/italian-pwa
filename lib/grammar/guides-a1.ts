import type { ModuleGrammarGuide } from "./types";

export const A1_MODULE_GUIDES: Record<string, ModuleGrammarGuide> = {
  "A1.01": {
    moduleId: "A1.01",
    title: "Pozdravi, essere i avere",
    quickHook:
      "U talijanskom, baš kao i u hrvatskom, ne moraš stalno govoriti 'ja', 'ti', 'mi' — nastavak na glagolu već sve otkriva! Jedina velika razlika je u tome što Talijani za godine i stanja poput gladi ili žeđi ne koriste 'biti', nego 'imati' (avere).",
    microRule: {
      title: "Osobne zamjenice možeš preskočiti, ali pazi na 'avere'",
      formula: "(io) sono / ho · (tu) sei / hai · (Lei) è / ha",
      examples: [
        {
          italian: "Sono Marco e ho venticinque anni.",
          croatian: "Ja sam Marco i imam 25 godina.",
          highlight: "Sono",
        },
        {
          italian: "Scusi, Lei è di Roma?",
          croatian: "Oprostite, jeste li Vi iz Rima?",
          highlight: "Lei è",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Izostavljanje zamjenice (Pro-drop)",
        croatianLogic: "Kažemo 'Ja sam Ana' ili jednostavno 'Ana sam' — glagol nosi lice.",
        italianLogic: "Isto! 'Sono Ana' je puno prirodnije od 'Io sono Ana'. Zamjenicu koristi samo kad želiš naglasiti kontrast (npr. Io sono di Zagabria, e tu?).",
        takeaway: "Ne trpaj 'io' i 'tu' u svaku rečenicu — zvučat ćeš prirodnije.",
      },
      {
        aspect: "Formalno obraćanje (Vi)",
        croatianLogic: "Koristimo 2. lice množine: 'Vi ste'.",
        italianLogic: "Talijani za formalno 'Vi' jednoj osobi koriste 3. lice jednine: 'Lei' (piše se velikim slovom) + glagol u 3. licu (è, ha, parla).",
        takeaway: "Kad si u kafiću ili hotelu s nepoznatima, reci 'Lei è...' umjesto 'Voi siete...'.",
      },
      {
        aspect: "Godine i fizička stanja",
        croatianLogic: "Imam 24 godine (imati), ali 'gladan sam / žedan sam / hladno mi je' (biti).",
        italianLogic: "Za sve to Talijani koriste avere (imati): ho 24 anni, ho fame (gladan sam), ho sete (žedan sam), ho freddo (hladno mi je).",
        takeaway: "Zapamti: u Italiji 'imaš glad' i 'imaš godine'!",
      },
    ],
    patternTables: [
      {
        title: "Glagol ESSERE (biti)",
        rows: [
          { label: "io (ja)", stem: "son", ending: "o", example: "Sono di Spalato.", translation: "Iz Splita sam." },
          { label: "tu (ti)", stem: "se", ending: "i", example: "Sei pronto?", translation: "Jesi li spreman?" },
          { label: "lui / lei / Lei", stem: "", ending: "è", example: "Lei è molto gentile.", translation: "Vi ste jako ljubazni." },
          { label: "noi (mi)", stem: "siam", ending: "o", example: "Siamo a Roma!", translation: "U Rimu smo!" },
          { label: "voi (vi)", stem: "siet", ending: "e", example: "Siete stanchi?", translation: "Jeste li umorni?" },
          { label: "loro (oni)", stem: "son", ending: "o", example: "Loro sono amici.", translation: "Oni su prijatelji." },
        ],
      },
      {
        title: "Glagol AVERE (imati)",
        rows: [
          { label: "io (ja)", stem: "h", ending: "o", example: "Ho un biglietto.", translation: "Imam kartu." },
          { label: "tu (ti)", stem: "ha", ending: "i", example: "Hai tempo?", translation: "Imaš li vremena?" },
          { label: "lui / lei / Lei", stem: "h", ending: "a", example: "Ha ventisei anni.", translation: "Ima 26 godina." },
          { label: "noi (mi)", stem: "abbiam", ending: "o", example: "Abbiamo fame.", translation: "Gladni smo." },
          { label: "voi (vi)", stem: "avet", ending: "e", example: "Avete ragione.", translation: "U pravu ste." },
          { label: "loro (oni)", stem: "hann", ending: "o", example: "Hanno una valigia.", translation: "Imaju kofer." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Ciao! Sono Luka e vengo da Zagabria.",
        highlight: "Sono",
        croatian: "Bok! Ja sam Luka i dolazim iz Zagreba.",
        note: "Nema potrebe za 'Io sono' na početku.",
      },
      {
        italian: "Buongiorno, Lei è il signor Rossi?",
        highlight: "Lei è",
        croatian: "Dobar dan, jeste li Vi gospodin Rossi?",
        note: "Formalno Lei ide uz 3. lice jednine.",
      },
      {
        italian: "Ho ventiquattro anni e ho molta sete!",
        highlight: "ho molta sete",
        croatian: "Imam 24 godine i jako sam žedan!",
        note: "Avere + sete = biti žedan.",
      },
      {
        italian: "Noi siamo qui per una settimana.",
        highlight: "siamo",
        croatian: "Mi smo ovdje tjedan dana.",
      },
    ],
    commonTraps: [
      {
        wrong: "Sono venticinque anni.",
        right: "Ho venticinque anni.",
        explanation: "Za godine se u talijanskom uvijek koristi glagol avere (imati), nikad essere.",
      },
      {
        wrong: "Scusi, Voi siete di Roma?",
        right: "Scusi, Lei è di Roma?",
        explanation: "Kad se obraćaš jednoj osobi s 'Vi', koristi Lei + 3. lice jednine, a ne voi.",
      },
      {
        wrong: "Sono fame!",
        right: "Ho fame!",
        explanation: "Hrvati kažu 'gladan sam' (biti), ali Talijani doslovno kažu 'imam glad' (ho fame).",
      },
    ],
  },

  "A1.02": {
    moduleId: "A1.02",
    title: "Članovi i naručivanje u kafiću",
    quickHook:
      "Hrvatski nema članove ('kava' je uvijek 'kava'), pa je ovo prva velika navika koju gradiš u talijanskom. Dobra vijest: rod imenica se skoro uvijek vidi iz zadnjeg slova (-o je muški, -a je ženski), a za naručivanje ti je dovoljan čarobni izraz 'Vorrei...'.",
    microRule: {
      title: "Određeni i neodređeni član prati prvo slovo riječi",
      formula: "il / un (m.) · la / una (ž.) · lo / uno (s+sugl., z) · l' / un' (samoglasnik)",
      examples: [
        {
          italian: "Vorrei un caffè e una brioche, per favore.",
          croatian: "Htio/htjela bih jednu kavu i jedan kroasan, molim.",
          highlight: "un caffè e una brioche",
        },
        {
          italian: "Lo zucchero è sul tavolo.",
          croatian: "Šećer je na stolu.",
          highlight: "Lo zucchero",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Postojanje članova",
        croatianLogic: "Nemamo ni određeni ni neodređeni član ('Vidim stol').",
        italianLogic: "Skoro svaka imenica u jednini traži član: 'un tavolo' (neki/jedan stol) ili 'il tavolo' (onaj poznati stol).",
        takeaway: "Kad učiš novu riječ, odmah je zapamti s članom (npr. il caffè, la pasta).",
      },
      {
        aspect: "Rod imenica (-o vs -a)",
        croatianLogic: "Muški rod završava na suglasnik (stol), ženski na -a (voda).",
        italianLogic: "Muški rod najčešće završava na -o (il tavolo, množina i tavoli), a ženski na -a (la pasta, množina le paste). Riječi na -e mogu biti oba roda!",
        takeaway: "Zadnje slovo u talijanskom je tvoj najbolji kompas za rod i množinu.",
      },
    ],
    patternTables: [
      {
        title: "Određeni članovi (the)",
        rows: [
          { label: "Muški (obični suglasnik)", stem: "i", ending: "l", example: "il cappuccino → i cappuccini", translation: "capuccino → capuccini" },
          { label: "Muški (z, s+sugl., gn, ps)", stem: "l", ending: "o", example: "lo scontrino → gli scontrini", translation: "račun → računi" },
          { label: "Muški (samoglasnik)", stem: "l", ending: "'", example: "l'espresso → gli espressi", translation: "espresso → espressi" },
          { label: "Ženski (suglasnik)", stem: "l", ending: "a", example: "la brioche → le brioche", translation: "kroasan → kroasani" },
          { label: "Ženski (samoglasnik)", stem: "l", ending: "'", example: "l'acqua → le acque", translation: "voda → vode" },
        ],
      },
      {
        title: "Neodređeni članovi (a / an)",
        rows: [
          { label: "Muški (obični)", stem: "u", ending: "n", example: "un cornetto", translation: "jedan kroasan" },
          { label: "Muški (z, s+sugl.)", stem: "un", ending: "o", example: "uno spritz", translation: "jedan spritz" },
          { label: "Ženski (suglasnik)", stem: "un", ending: "a", example: "una bottiglia", translation: "jedna boca" },
          { label: "Ženski (samoglasnik)", stem: "un", ending: "'", example: "un'aranciata", translation: "jedna narančada" },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Buongiorno, vorrei un caffè macchiato al banco.",
        highlight: "vorrei un caffè",
        croatian: "Dobar dan, htio bih jedan macchiato za šankom.",
        note: "U Italiji je kava za šankom (al banco) puno jeftinija nego za stolom!",
      },
      {
        italian: "Mi porta il conto, per favore?",
        highlight: "il conto",
        croatian: "Možete li mi donijeti račun, molim?",
      },
      {
        italian: "Prendo un'acqua naturale e uno spritz.",
        highlight: "un'acqua",
        croatian: "Uzet ću negaziranu vodu i jedan spritz.",
        note: "Ženski rod pred samoglasnikom dobiva apostrof (un').",
      },
      {
        italian: "I cornetti alla crema sono freschi?",
        highlight: "I cornetti",
        croatian: "Jesu li kroasani s kremom svježi?",
      },
    ],
    commonTraps: [
      {
        wrong: "Il spritz / il zucchero",
        right: "Lo spritz / lo zucchero",
        explanation: "Ispred 'z' i 's + suglasnik' (sp, st, sc...) muški član uvijek je 'lo' (neodređeni 'uno').",
      },
      {
        wrong: "Un acqua, per favore.",
        right: "Un'acqua, per favore.",
        explanation: "Acqua je ženskog roda (la acqua → l'acqua), pa neodređeni član mora imati apostrof: un'.",
      },
      {
        wrong: "Voglio un caffè.",
        right: "Vorrei un caffè.",
        explanation: "'Voglio' (hoću) zvuči previše zapovjednički u kafiću. Uvijek koristi ljubazno 'Vorrei' (htio/htjela bih).",
      },
    ],
  },

  "A1.03": {
    moduleId: "A1.03",
    title: "Brojevi, vrijeme i prijedlozi a, in, di",
    quickHook:
      "Za kazivanje vremena u talijanskom postoji jedan super trik: skoro svi sati su u množini (Sono le tre — Doslovno 'Jesu tri'), osim jedan sat i ponoć/podne! Prijedlozi a, in i di imaju jasnu logiku: 'a' za gradove i točne sate, 'in' za države i mjesece.",
    microRule: {
      title: "Sati u množini, a za grad 'a' dok za državu 'in'",
      formula: "Sono le + [sat] · Alle + [sat] · a + grad · in + država",
      examples: [
        {
          italian: "Sono le otto e mezza, il treno parte alle nove.",
          croatian: "Osam i pol je, vlak kreće u devet.",
          highlight: "alle nove",
        },
        {
          italian: "Abito a Roma, in Italia.",
          croatian: "Živim u Rimu, u Italiji.",
          highlight: "a Roma, in Italia",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Gradovi vs. države",
        croatianLogic: "Kažemo 'u Zagrebu' i 'u Hrvatskoj' — isti prijedlog 'u'.",
        italianLogic: "Za gradove i male otoke koristiš 'a' (a Roma, a Spalato), a za države, regije i kontinente 'in' (in Italia, in Croazia).",
        takeaway: "Grad = a, Država = in. Nema iznimaka!",
      },
      {
        aspect: "Kazivanje točnog vremena",
        croatianLogic: "'U 8 sati' (jednina/genitiv).",
        italianLogic: "Talijani koriste 'alle' (a + le): 'alle otto' (u 8), osim za 1 sat: 'all'una' (u 1), te 'a mezzogiorno' (u podne) i 'a mezzanotte' (u ponoć).",
        takeaway: "Pitanje je 'A che ora?', a odgovor skoro uvijek počinje s 'Alle...'.",
      },
    ],
    patternTables: [
      {
        title: "Prijedlozi A, IN, DI u praksi",
        rows: [
          { label: "Grad (mjesto / smjer)", stem: "a ", ending: "Roma", example: "Vado a Firenze.", translation: "Idem u Firencu." },
          { label: "Država / regija", stem: "in ", ending: "Italia", example: "Siamo in Toscana.", translation: "U Toskani smo." },
          { label: "Točan sat", stem: "all", ending: "e", example: "Ci vediamo alle sette.", translation: "Vidimo se u sedam." },
          { label: "Mjesec / godišnje doba", stem: "in ", ending: "estate", example: "In agosto fa caldo.", translation: "U kolovozu je vruće." },
          { label: "Podrijetlo (iz)", stem: "d", ending: "i", example: "Sono di Fiume.", translation: "Iz Rijeke sam." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Scusi, che ore sono? — È l'una e un quarto.",
        highlight: "È l'una",
        croatian: "Oprostite, koliko je sati? — Jedan i petnaest je.",
        note: "Samo za 1 sat koristi se jednina 'È l'una'.",
      },
      {
        italian: "Il museo apre alle nove e chiude alle diciotto.",
        highlight: "alle nove",
        croatian: "Muzej se otvara u 9, a zatvara u 18 sati.",
      },
      {
        italian: "Il mio compleanno è il quindici maggio.",
        highlight: "il quindici",
        croatian: "Moj rođendan je 15. svibnja.",
        note: "Datumi u talijanskom koriste obične brojeve (il 15), osim prvog u mjesecu (il primo).",
      },
      {
        italian: "Lavoro in ufficio dal lunedì al venerdì.",
        highlight: "dal lunedì al venerdì",
        croatian: "Radim u uredu od ponedjeljka do petka.",
      },
    ],
    commonTraps: [
      {
        wrong: "Sono in Roma.",
        right: "Sono a Roma.",
        explanation: "U hrvatskom je 'u' za sve, ali u talijanskom ispred grada uvijek ide 'a'.",
      },
      {
        wrong: "Sono le una.",
        right: "È l'una.",
        explanation: "Svi sati od 2 do 24 su u množini (Sono le due), ali 1 sat je uvijek jednina (È l'una).",
      },
    ],
  },

  "A1.04": {
    moduleId: "A1.04",
    title: "Prezent pravilnih glagola (-are, -ere, -ire)",
    quickHook:
      "Talijanski glagoli su podijeljeni u tri uredne ekipe prema završetku infinitiva: -are, -ere i -ire. Kad makneš taj nastavak, ostane ti osnova na koju lijepiš 6 osobnih nastavaka — baš kao u hrvatskom!",
    microRule: {
      title: "Odbaci -are/-ere/-ire i dodaj osobni nastavak",
      formula: "io -o · tu -i · lui/lei -a/-e · noi -iamo · voi -ate/-ete/-ite · loro -ano/-ono",
      examples: [
        {
          italian: "Parlo italiano e lavoro a Milano.",
          croatian: "Govorim talijanski i radim u Milanu.",
          highlight: "Parlo",
        },
        {
          italian: "Capisco tutto, ma non parlo veloce.",
          croatian: "Razumijem sve, ali ne govorim brzo.",
          highlight: "Capisco",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Tri konjugacije",
        croatianLogic: "Imamo -ti glagole s raznim osnovama (radim, čitam, pišem).",
        italianLogic: "Vrlo predvidljivo: -o (ja), -i (ti) i -iamo (mi) su ISTI za sve tri grupe! Razlika je samo u 3. licu jednine i množine te u 'voi'.",
        takeaway: "Ako znaš io (-o), tu (-i) i noi (-iamo), već znaš pola svakog glagola.",
      },
      {
        aspect: "Negacija (ne)",
        croatianLogic: "'Ne razumijem' — 'ne' ide ispred glagola.",
        italianLogic: "Potpuno isto! Samo stavi 'non' odmah ispred glagola: 'Non capisco'.",
        takeaway: "Non + glagol. Nikad ne razdvajaj 'non' i glagol.",
      },
    ],
    patternTables: [
      {
        title: "PARLARE (-are) · PRENDERE (-ere) · DORMIRE (-ire)",
        rows: [
          { label: "io", stem: "parl / prend / dorm", ending: "-o", example: "Io prendo un caffè.", translation: "Uzimam kavu." },
          { label: "tu", stem: "parl / prend / dorm", ending: "-i", example: "Tu parli bene!", translation: "Dobro govoriš!" },
          { label: "lui / lei / Lei", stem: "parl-a / prend-e / dorm-e", ending: "-a / -e", example: "Lei lavora qui.", translation: "Ona radi ovdje." },
          { label: "noi", stem: "parl / prend / dorm", ending: "-iamo", example: "Noi studiamo insieme.", translation: "Učimo zajedno." },
          { label: "voi", stem: "parl-ate / prend-ete / dorm-ite", ending: "-ate/-ete/-ite", example: "Voi partite oggi?", translation: "Krećete li danas?" },
          { label: "loro", stem: "parl-ano / prend-ono / dorm-ono", ending: "-ano / -ono", example: "Loro finiscono alle cinque.", translation: "Završavaju u pet." },
        ],
      },
      {
        title: "Posebni -ire glagoli s umetkom -isc- (capire, finire, preferire)",
        rows: [
          { label: "io", stem: "cap", ending: "isco", example: "Capisco la lezione.", translation: "Razumijem lekciju." },
          { label: "tu", stem: "cap", ending: "isci", example: "Finisci presto?", translation: "Završavaš li rano?" },
          { label: "lui / lei", stem: "cap", ending: "isce", example: "Preferisce il tè.", translation: "Više voli čaj." },
          { label: "noi (bez -isc-!)", stem: "cap", ending: "iamo", example: "Capiamo tutto.", translation: "Sve razumijemo." },
          { label: "loro", stem: "cap", ending: "iscono", example: "Finiscono il lavoro.", translation: "Završavaju posao." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "La mattina prendo sempre un espresso e leggo le notizie.",
        highlight: "prendo",
        croatian: "Ujutro uvijek uzmem espresso i čitam vijesti.",
      },
      {
        italian: "A che ora finisci di lavorare oggi?",
        highlight: "finisci",
        croatian: "U koliko sati danas završavaš s poslom?",
        note: "Finire koristi umetak -isc- u jednini i 3. licu množine.",
      },
      {
        italian: "Non capisco questa parola, può ripetere?",
        highlight: "Non capisco",
        croatian: "Ne razumijem ovu riječ, možete li ponoviti?",
      },
      {
        italian: "Ceniamo alle otto in una trattoria.",
        highlight: "Ceniamo",
        croatian: "Večeramo u osam u jednoj tratoriji.",
      },
    ],
    commonTraps: [
      {
        wrong: "Io capo / lui fina.",
        right: "Io capisco / lui finisce.",
        explanation: "Glagoli capire, finire i preferire obavezno ubacuju '-isc-' u jednini i 3. licu množine.",
      },
      {
        wrong: "Loro parlono.",
        right: "Loro parlano.",
        explanation: "Glagoli na -are u 3. licu množine imaju -ano (parlano), a ne -ono.",
      },
    ],
  },

  "A1.05": {
    moduleId: "A1.05",
    title: "Obitelj, pridjevi i posvojne zamjenice",
    quickHook:
      "Posvojni pridjevi (moj, tvoj, njegov) u talijanskom skoro uvijek vole imati određeni član ispred sebe ('il mio amico'). Jedina slavna iznimka? Članovi uže obitelji u jednini — tu član nestaje ('mia madre', 'mio fratello')!",
    microRule: {
      title: "Član ide uz posvojne pridjeve, OSIM uz užu obitelj u jednini",
      formula: "il mio libro (općenito) vs. mio fratello (uža obitelj, jednina)",
      examples: [
        {
          italian: "Mio fratello è alto e simpatico.",
          croatian: "Moj brat je visok i simpatičan.",
          highlight: "Mio fratello",
        },
        {
          italian: "I miei genitori abitano a Spalato.",
          croatian: "Moji roditelji žive u Splitu.",
          highlight: "I miei genitori",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Mjesto pridjeva",
        croatianLogic: "Pridjev gotovo uvijek ide ispred imenice ('novi auto').",
        italianLogic: "Opisni pridjevi (boja, oblik, nacionalnost, osobina) u pravilu idu IZA imenice: 'una macchina nuova', 'un ragazzo simpatico'.",
        takeaway: "Prvo reci ŠTO je, a tek onda KAKVO je.",
      },
      {
        aspect: "Posvojni pridjev + obitelj",
        croatianLogic: "Kažemo jednostavno 'moj brat' i 'moji roditelji'.",
        italianLogic: "Talijani inače dodaju član ('il mio amico'), ali za jednog člana obitelji član otpada ('mio padre', 'mia sorella'). U množini se član vraća ('i miei fratelli'), kao i s 'loro' ('il loro padre').",
        takeaway: "Jedan član obitelji + mio/tuo/suo = bez člana!",
      },
    ],
    patternTables: [
      {
        title: "Posvojni pridjevi (moj, tvoj, njegov/njezin)",
        rows: [
          { label: "moj / moja / moji / moje", stem: "mi", ending: "o / a / ei / e", example: "mia madre / i miei amici", translation: "moja majka / moji prijatelji" },
          { label: "tvoj / tvoja / tvoji / tvoje", stem: "tu", ending: "o / a / oi / e", example: "tuo fratello / la tua casa", translation: "tvoj brat / tvoja kuća" },
          { label: "njegov / njezin", stem: "su", ending: "o / a / oi / e", example: "sua sorella / il suo lavoro", translation: "njegova/njezina sestra / posao" },
          { label: "naš / naša", stem: "nostr", ending: "o / a / i / e", example: "la nostra famiglia", translation: "naša obitelj" },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Questa è mia sorella Elena, ha i capelli ricci.",
        highlight: "mia sorella",
        croatian: "Ovo je moja sestra Elena, ima kovrčavu kosu.",
        note: "Bez člana ispred 'mia sorella' jer je jednina uže obitelji.",
      },
      {
        italian: "Il mio migliore amico vive a Roma.",
        highlight: "Il mio migliore amico",
        croatian: "Moj najbolji prijatelj živi u Rimu.",
      },
      {
        italian: "I miei cugini sono molto divertenti.",
        highlight: "I miei cugini",
        croatian: "Moji bratići su jako zabavni.",
        note: "U množini se član 'i' obavezno vraća.",
      },
    ],
    commonTraps: [
      {
        wrong: "La mia madre è gentile.",
        right: "Mia madre è gentile.",
        explanation: "Ispred jednog člana obitelji (madre, padre, fratello, sorella) ne ide član.",
      },
      {
        wrong: "Miei genitori lavorano molto.",
        right: "I miei genitori lavorano molto.",
        explanation: "Čim je obitelj u množini (genitori, fratelli), član se vraća!",
      },
    ],
  },

  "A1.06": {
    moduleId: "A1.06",
    title: "Snalaženje u gradu: andare, venire, fare i c'è",
    quickHook:
      "Kad pitaš gdje je najbliži metro ili pizzeria u Rimu, trebaju ti tri super česta nepravilna glagola (andare = ići, venire = doći, fare = raditi) i čarobni par c'è / ci sono (ima / nalazi se).",
    microRule: {
      title: "C'è za jedninu, Ci sono za množinu",
      formula: "C'è + [jednina] · Ci sono + [množina] · vado a/in...",
      examples: [
        {
          italian: "Scusi, c'è una farmacia qui vicino?",
          croatian: "Oprostite, ima li ovdje u blizini ljekarna?",
          highlight: "c'è",
        },
        {
          italian: "Vado a piedi fino a Piazza Navona.",
          croatian: "Idem pješice do Piazze Navone.",
          highlight: "Vado",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Ima / Postoji (c'è vs. ha)",
        croatianLogic: "Koristimo 'ima' i za posjedovanje ('Imam auto') i za postojanje ('Ima jedan kafić').",
        italianLogic: "Nikad ne koristi 'ha' za postojanje! Za 'ima / nalazi se' na nekom mjestu uvijek ide 'c'è' (jednina) ili 'ci sono' (množina).",
        takeaway: "Na ulici uvijek pitaj 'C'è un bar?', nikad 'Ha un bar?'.",
      },
      {
        aspect: "Andare vs. Venire",
        croatianLogic: "Ići (od sebe) i doći (prema sugovorniku).",
        italianLogic: "Vrlo slično, ali kad netko zove i kaže 'Dolazim k tebi!', u talijanskom se obavezno kaže 'Vengo da te!' (ne 'vado').",
        takeaway: "Prema osobi kojoj govoriš uvijek ideš s 'venire'.",
      },
    ],
    patternTables: [
      {
        title: "Nepravilni gradski trio: ANDARE · VENIRE · FARE",
        rows: [
          { label: "io", stem: "vad / veng / facci", ending: "o", example: "Vado in centro.", translation: "Idem u centar." },
          { label: "tu", stem: "va / vien / fa", ending: "i", example: "Vieni con noi?", translation: "Ideš li s nama?" },
          { label: "lui / lei / Lei", stem: "va / vien-e / f", ending: "a / e", example: "Fa un giro.", translation: "Ide u šetnju." },
          { label: "noi", stem: "and / ven / facc", ending: "iamo", example: "Andiamo a Trastevere.", translation: "Idemo u Trastevere." },
          { label: "loro", stem: "vann / vengon / fann", ending: "o", example: "Vanno in metro.", translation: "Idu metroom." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Scusi, dov'è la fermata della metro?",
        highlight: "dov'è",
        croatian: "Oprostite, gdje je stanica metroa?",
      },
      {
        italian: "C'è un supermercato proprio davanti alla stazione.",
        highlight: "davanti alla",
        croatian: "Postoji supermarket odmah ispred stanice.",
      },
      {
        italian: "In questa piazza ci sono molti bar carini.",
        highlight: "ci sono",
        croatian: "Na ovom trgu ima puno simpatičnih kafića.",
      },
      {
        italian: "Stasera andiamo a cena vicino al Colosseo.",
        highlight: "andiamo",
        croatian: "Večeras idemo na večeru blizu Koloseja.",
      },
    ],
    commonTraps: [
      {
        wrong: "Qui ha una farmacia?",
        right: "Qui c'è una farmacia?",
        explanation: "Hrvatsko bezlično 'ima' (postoji) na talijanski se prevodi s c'è / ci sono, nikad s glagolom avere.",
      },
      {
        wrong: "Ando a casa.",
        right: "Vado a casa.",
        explanation: "Andare je nepravilan glagol — osnova se mijenja u vad- (vado, vai, va, vanno).",
      },
    ],
  },

  "A1.07": {
    moduleId: "A1.07",
    title: "Kupovina, pokazne zamjenice i boje",
    quickHook:
      "Na talijanskoj tržnici ili u butiku pokazuješ prstom: za ono što ti je blizu kažeš 'questo' (ovaj), a za ono dalje 'quello' (onaj). Pazi na 'quello' — mijenja oblik baš kao određeni član (quel, quell', quei, quegli, quelle)!",
    microRule: {
      title: "Questo (ovaj blizu) vs. Quello (onaj tamo)",
      formula: "questo/a/i/e · quel + sugl. · quell' + samogl. · quella + ž.r.",
      examples: [
        {
          italian: "Quanto costa questa giacca blu?",
          croatian: "Koliko košta ova plava jakna?",
          highlight: "questa giacca",
        },
        {
          italian: "Mi piace quel maglione verde in vetrina.",
          croatian: "Sviđa mi se onaj zeleni džemper u izlogu.",
          highlight: "quel maglione",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Slaganje boja",
        croatianLogic: "Sve boje se mijenjaju po rodu i broju (plavi, plava, plavo).",
        italianLogic: "Boje na -o/-a se mijenjaju (rosso/rossa/rossi/rosse), boje na -e imaju samo jedninu i množinu (verde/verdi), a neke posuđene boje su NEPROMJENJIVE (blu, rosa, viola, beige)!",
        takeaway: "Blu, rosa i viola nikad ne mijenjaju nastavak!",
      },
    ],
    patternTables: [
      {
        title: "Pokazni pridjevi QUESTO i QUELLO",
        rows: [
          { label: "Muški (suglasnik)", stem: "questo / que", ending: "l", example: "quel vestito", translation: "onaj komad odjeće" },
          { label: "Muški (samoglasnik)", stem: "quest' / quell", ending: "'", example: "quell'anello", translation: "onaj prsten" },
          { label: "Muški (s+sugl., z)", stem: "questo / quell", ending: "o", example: "quello zaino", translation: "onaj ruksak" },
          { label: "Ženski (suglasnik)", stem: "questa / quell", ending: "a", example: "quella borsa", translation: "ona torba" },
          { label: "Množina (muški/ženski)", stem: "quei / quegli / quell", ending: "e", example: "quelle scarpe", translation: "one cipele" },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Posso provare questi pantaloni in taglia M?",
        highlight: "questi pantaloni",
        croatian: "Mogu li probati ove hlače u veličini M?",
      },
      {
        italian: "Vorrei due etti di prosciutto e un po' di formaggio.",
        highlight: "due etti",
        croatian: "Htio bih 20 deka pršuta i malo sira.",
        note: "1 etto = 100 grama, baš kao naše 'deka' (10 dkg)!",
      },
      {
        italian: "Queste scarpe sono troppo care, costano molto.",
        highlight: "troppo care",
        croatian: "Ove cipele su preskupe, puno koštaju.",
      },
    ],
    commonTraps: [
      {
        wrong: "Le scarpe blui / le borse rose.",
        right: "Le scarpe blu / le borse rosa.",
        explanation: "Boje blu, rosa i viola su nepromjenjive — uvijek ostaju iste bez obzira na rod i broj.",
      },
      {
        wrong: "Quello libro è bello.",
        right: "Quel libro è bello.",
        explanation: "Ispred običnog suglasnika (l, b, c, t...) 'quello' se skraćuje u 'quel', baš kao član 'il'.",
      },
    ],
  },

  "A1.08": {
    moduleId: "A1.08",
    title: "Glagol piacere i slobodno vrijeme",
    quickHook:
      "Dobra vijest za Hrvate: 'piacere' funkcionira IDENTIČNO kao hrvatsko 'sviđati se'! Ne kažeš 'ja sviđam pizzu', nego 'meni se sviđa pizza' (mi piace la pizza). Pazi samo na množinu: ako ti se sviđa više stvari, glagol postaje 'piacciono'!",
    microRule: {
      title: "Jedna stvar ili glagol = piace · Više stvari = piacciono",
      formula: "(A me) mi piace + jednina/infinitiv · mi piacciono + množina",
      examples: [
        {
          italian: "Mi piace molto la musica italiana.",
          croatian: "Jako mi se sviđa talijanska glazba.",
          highlight: "Mi piace",
        },
        {
          italian: "Ti piacciono i film italiani?",
          croatian: "Sviđaju li ti se talijanski filmovi?",
          highlight: "Ti piacciono",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Logika sviđanja (Dativ)",
        croatianLogic: "Meni se sviđa kava (jednina) / Meni se sviđaju filmovi (množina).",
        italianLogic: "Potpuno isto! 'Mi' znači 'meni', 'ti' znači 'tebi', 'piace' znači 'sviđa se', a 'piacciono' znači 'sviđaju se'.",
        takeaway: "Osloni se na hrvatsku logiku 'sviđa mi se' i nikad nećeš pogriješiti s 'piace' vs 'piacciono'.",
      },
    ],
    patternTables: [
      {
        title: "Kako složiti PIACERE",
        rows: [
          { label: "Meni se sviđa / sviđaju", stem: "mi ", ending: "piace / piacciono", example: "Mi piace viaggiare.", translation: "Sviđa mi se putovati." },
          { label: "Tebi se sviđa / sviđaju", stem: "ti ", ending: "piace / piacciono", example: "Ti piacciono gli spaghetti?", translation: "Sviđaju li ti se špageti?" },
          { label: "Njemu / Njoj / Vama", stem: "gli / le / Le ", ending: "piace", example: "Le piace leggere.", translation: "Njoj/Vama se sviđa čitati." },
          { label: "Nama se sviđa", stem: "ci ", ending: "piace / piacciono", example: "Ci piace questo bar.", translation: "Sviđa nam se ovaj kafić." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Nel tempo libero mi piace uscire con gli amici.",
        highlight: "mi piace uscire",
        croatian: "U slobodno vrijeme volim izlaziti s prijateljima.",
      },
      {
        italian: "Non mi piacciono i posti troppo affollati.",
        highlight: "Non mi piacciono",
        croatian: "Ne sviđaju mi se previše gužvovita mjesta.",
      },
      {
        italian: "Vado spesso al cinema, ma non bevo mai caffè la sera.",
        highlight: "spesso / mai",
        croatian: "Često idem u kino, ali nikad ne pijem kavu navečer.",
      },
    ],
    commonTraps: [
      {
        wrong: "Io piaccio la pizza.",
        right: "Mi piace la pizza.",
        explanation: "'Io piaccio' znači 'ja se sviđam nekome'! Za 'sviđa mi se' uvijek koristi 'mi piace'.",
      },
      {
        wrong: "Mi piace gli sport.",
        right: "Mi piacciono gli sport.",
        explanation: "Kad je subjekt u množini (gli sport, i dolci), glagol mora biti 'piacciono'.",
      },
    ],
  },

  "A1.09": {
    moduleId: "A1.09",
    title: "Modalni glagoli: potere, volere, dovere, sapere",
    quickHook:
      "Kad dogovaraš kavu ili izlet u Rimu, stalno koristiš četiri 'pomoćna' igrača: volere (htjeti), potere (moći), dovere (morati) i sapere (znati/umjeti). Najbolji dio? Drugi glagol iza njih ostaje u najobičnijem infinitivu — bez ikakvog 'che' ili 'di'!",
    microRule: {
      title: "Modalni glagol + čisti infinitiv",
      formula: "voglio / posso / devo / so + infinitiv (-are/-ere/-ire)",
      examples: [
        {
          italian: "Stasera non posso uscire, devo studiare.",
          croatian: "Večeras ne mogu izaći, moram učiti.",
          highlight: "posso uscire, devo studiare",
        },
        {
          italian: "Sai parlare italiano?",
          croatian: "Znaš li govoriti talijanski?",
          highlight: "Sai parlare",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Sapere vs. Potere",
        croatianLogic: "Često kažemo 'Znam plivati' ili 'Mogu plivati'.",
        italianLogic: "'Sapere' znači imati naučenu vještinu (So nuotare = Znam plivati), dok 'potere' znači imati mogućnost ili dopuštenje u tom trenutku (Oggi non posso nuotare = Danas ne mogu plivati).",
        takeaway: "Vještina u glavi = sapere. Slobodno vrijeme/dozvola = potere.",
      },
    ],
    patternTables: [
      {
        title: "Četiri modalna glagola (io / tu / lui / noi / loro)",
        rows: [
          { label: "POTERE (moći)", stem: "poss-o / puo-i / pu", ending: "ò / possiamo / possono", example: "Posso pagare con la carta?", translation: "Mogu li platiti karticom?" },
          { label: "VOLERE (htjeti)", stem: "vogli-o / vuo-i / vuol", ending: "e / vogliamo / vogliono", example: "Vogliamo vedere il museo.", translation: "Želimo vidjeti muzej." },
          { label: "DOVERE (morati)", stem: "dev-o / dev-i / dev", ending: "e / dobbiamo / devono", example: "Devo prendere il treno.", translation: "Moram uhvatiti vlak." },
          { label: "SAPERE (znati)", stem: "s-o / sa-i / s", ending: "a / sappiamo / sanno", example: "So cucinare la pasta.", translation: "Znam kuhati tjesteninu." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Ti va di prendere un gelato? — Volentieri, ma devo tornare presto.",
        highlight: "devo tornare",
        croatian: "Ide ti se na sladoled? — Rado, ali moram se vratiti rano.",
      },
      {
        italian: "Scusi, sa dov'è la stazione Termini?",
        highlight: "sa dov'è",
        croatian: "Oprostite, znate li gdje je stanica Termini?",
      },
      {
        italian: "Non possiamo entrare senza biglietto.",
        highlight: "possiamo entrare",
        croatian: "Ne možemo ući bez karte.",
      },
    ],
    commonTraps: [
      {
        wrong: "Devo di andare via.",
        right: "Devo andare via.",
        explanation: "Iza modalnih glagola (volere, potere, dovere, sapere) nikad ne ide prijedlog 'di' ili 'a' — samo čisti infinitiv.",
      },
      {
        wrong: "Posso guidare (kad misliš 'znam voziti').",
        right: "So guidare.",
        explanation: "Za naučenu vještinu (vožnja, plivanje, strani jezik) koristi 'sapere', a ne 'potere'.",
      },
    ],
  },

  "A1.10": {
    moduleId: "A1.10",
    title: "Povratni glagoli i vremenske prilike",
    quickHook:
      "Povratni glagoli (alzarsi = ustati se, vestirsi = obući se) Hrvatima su super lagani jer imamo istu stvar sa 'se'! Jedina razlika je što se u talijanskom povratna zamjenica mijenja za svako lice (mi, ti, si, ci, vi, si) i stoji ISPRED glagola.",
    microRule: {
      title: "Povratna zamjenica ide ispred glagola i mijenja se po licu",
      formula: "mi (se) · ti (se) · si (se) · ci (se) · vi (se) · si (se) + glagol",
      examples: [
        {
          italian: "Mi alzo alle sette e mi vesto subito.",
          croatian: "Ustajem se u sedam i odmah se oblačim.",
          highlight: "Mi alzo",
        },
        {
          italian: "Oggi fa caldo e c'è il sole.",
          croatian: "Danas je toplo i sunčano je.",
          highlight: "fa caldo",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Povratno 'se' kroz lica",
        croatianLogic: "Kod nas je 'se' uvijek isto: ja se budim, mi se budimo.",
        italianLogic: "U talijanskom 'se' prati osobu: 'mi sveglio' (ja se budim), 'ti svegli' (ti se budiš), 'ci svegliamo' (mi se budimo).",
        takeaway: "Samo zapamti parove: io→mi, tu→ti, lui/lei→si, noi→ci, voi→vi, loro→si.",
      },
      {
        aspect: "Vremenske prilike",
        croatianLogic: "Kažemo 'Vruće je' ili 'Hladno je'.",
        italianLogic: "Talijani za temperaturu koriste glagol 'fare': 'Fa caldo' (toplo/vruće je), 'Fa freddo' (hladno je), 'Fa bel tempo' (lijepo je vrijeme).",
        takeaway: "Za temperaturu vani: uvijek 'fa' + pridjev!",
      },
    ],
    patternTables: [
      {
        title: "Povratni glagol ALZARSI (ustati se)",
        rows: [
          { label: "io", stem: "mi alz", ending: "o", example: "Mi alzo presto.", translation: "Ustajem se rano." },
          { label: "tu", stem: "ti alz", ending: "i", example: "A che ora ti alzi?", translation: "U koliko se ustaješ?" },
          { label: "lui / lei / Lei", stem: "si alz", ending: "a", example: "Si alza alle otto.", translation: "Ustaje se u osam." },
          { label: "noi", stem: "ci alz", ending: "iamo", example: "Ci alziamo tardi.", translation: "Ustajemo se kasno." },
          { label: "voi", stem: "vi alz", ending: "ate", example: "Vi alzate subito?", translation: "Ustajete li se odmah?" },
          { label: "loro", stem: "si alz", ending: "ano", example: "Si alzano alle sette.", translation: "Ustaju se u sedam." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Di solito mi lavo la faccia e faccio colazione in cucina.",
        highlight: "mi lavo",
        croatian: "Obično se umijem i doručkujem u kuhinji.",
      },
      {
        italian: "Oggi piove e fa freddo: metto il cappotto.",
        highlight: "piove e fa freddo",
        croatian: "Danas pada kiša i hladno je: oblačim kaput.",
      },
      {
        italian: "La sera ci rilassiamo sul divano in salotto.",
        highlight: "ci rilassiamo",
        croatian: "Navečer se opuštamo na kauču u dnevnom boravku.",
      },
    ],
    commonTraps: [
      {
        wrong: "Io si alzo alle sette.",
        right: "Mi alzo alle sette.",
        explanation: "'Si' je samo za 3. lice (lui/lei/loro). Za 'ja' uvijek mora biti 'mi'.",
      },
      {
        wrong: "Oggi è caldo.",
        right: "Oggi fa caldo.",
        explanation: "Za vremensku prognozu i temperaturu zraka koristi se 'fa caldo / fa freddo', ne 'è caldo'.",
      },
    ],
  },
};
