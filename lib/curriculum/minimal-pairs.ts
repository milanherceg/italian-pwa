export interface MinimalPairWord {
  word: string;
  croatian: string;
  blankSentenceIt: string; // Sentence with ___ for noAudioMode fallback
  fullSentenceIt: string;
  sentenceHr: string;
}

export interface MinimalPairItem {
  id: string;
  consonant: string;
  single: MinimalPairWord;
  double: MinimalPairWord;
  tipHr: string;
}

export const MINIMAL_PAIRS: readonly MinimalPairItem[] = [
  {
    id: "mp-casa-cassa",
    consonant: "s / ss",
    single: {
      word: "casa",
      croatian: "kuća / dom",
      blankSentenceIt: "Torno a ___ verso le otto.",
      fullSentenceIt: "Torno a casa verso le otto.",
      sentenceHr: "Vraćam se kući oko osam.",
    },
    double: {
      word: "cassa",
      croatian: "blagajna / sanduk",
      blankSentenceIt: "Può pagare alla ___ vicino all'uscita.",
      fullSentenceIt: "Può pagare alla cassa vicino all'uscita.",
      sentenceHr: "Možete platiti na blagajni blizu izlaza.",
    },
    tipHr:
      "Kod 'casa' s je mekano i kratko (često zvuči kao z), a kod 'cassa' zadrži oštro 'ss' kratku stanku duže.",
  },
  {
    id: "mp-pena-penna",
    consonant: "n / nn",
    single: {
      word: "pena",
      croatian: "tuga / muka / kazna",
      blankSentenceIt: "Mi fa davvero ___ vederlo così triste.",
      fullSentenceIt: "Mi fa davvero pena vederlo così triste.",
      sentenceHr: "Stvarno mi je žao vidjeti ga tako tužnog.",
    },
    double: {
      word: "penna",
      croatian: "kemijska olovka / pero",
      blankSentenceIt: "Mi presti una ___ per firmare?",
      fullSentenceIt: "Mi presti una penna per firmare?",
      sentenceHr: "Posudiš mi olovku da potpišem?",
    },
    tipHr:
      "Kod 'penna' jezik ostaje na nepcu malo duže na 'n', pa prvi samoglasnik 'e' zvuči kraće i odsječenije.",
  },
  {
    id: "mp-nonno-nono",
    consonant: "n / nn",
    single: {
      word: "nono",
      croatian: "deveti (9.)",
      blankSentenceIt: "Abitiamo al ___ piano senza ascensore.",
      fullSentenceIt: "Abitiamo al nono piano senza ascensore.",
      sentenceHr: "Živimo na devetom katu bez dizala.",
    },
    double: {
      word: "nonno",
      croatian: "djed",
      blankSentenceIt: "Mio ___ prepara sempre il caffè la mattina.",
      fullSentenceIt: "Mio nonno prepara sempre il caffè la mattina.",
      sentenceHr: "Moj djed uvijek ujutro skuha kavu.",
    },
    tipHr:
      "Zadrži suglasnik 'nn' kratku stanku duže u 'nonno' — inače ćeš umjesto 'moj djed' reći 'moj deveti'!",
  },
  {
    id: "mp-pale-palle",
    consonant: "l / ll",
    single: {
      word: "pale",
      croatian: "lopate / lopatice (množ.)",
      blankSentenceIt: "Le ___ del mulino girano con il vento.",
      fullSentenceIt: "Le pale del mulino girano con il vento.",
      sentenceHr: "Krilca (lopatice) mlina okreću se na vjetru.",
    },
    double: {
      word: "palle",
      croatian: "lopte / kugle",
      blankSentenceIt: "Nel cesto ci sono tre ___ da tennis.",
      fullSentenceIt: "Nel cesto ci sono tre palle da tennis.",
      sentenceHr: "U košari su tri teniske loptice.",
    },
    tipHr:
      "Dvostruko 'll' izgovara se tako da jezik duže pritisne gornje desni prije nego pusti samoglasnik 'e'.",
  },
  {
    id: "mp-caro-carro",
    consonant: "r / rr",
    single: {
      word: "caro",
      croatian: "drag / skup",
      blankSentenceIt: "Questo ristorante è buono ma troppo ___.",
      fullSentenceIt: "Questo ristorante è buono ma troppo caro.",
      sentenceHr: "Ovaj restoran je dobar, ali preskup.",
    },
    double: {
      word: "carro",
      croatian: "kola / vagon / tenk",
      blankSentenceIt: "Il ___ allegorico sfila durante il carnevale.",
      fullSentenceIt: "Il carro allegorico sfila durante il carnevale.",
      sentenceHr: "Karnevalska kola prolaze tijekom karnevala.",
    },
    tipHr:
      "Kod 'caro' je jedan kratki udarac jezika ('r'), a kod 'carro' je snažno, vibrirajuće 'rr'.",
  },
  {
    id: "mp-fata-fatta",
    consonant: "t / tt",
    single: {
      word: "fata",
      croatian: "vila (iz bajke)",
      blankSentenceIt: "Nella favola c'è una ___ buona.",
      fullSentenceIt: "Nella favola c'è una fata buona.",
      sentenceHr: "U bajci postoji dobra vila.",
    },
    double: {
      word: "fatta",
      croatian: "napravljena / gotova (ž.r.)",
      blankSentenceIt: "La torta è già ___ e pronta da mangiare.",
      fullSentenceIt: "La torta è già fatta e pronta da mangiare.",
      sentenceHr: "Torta je već napravljena i spremna za jelo.",
    },
    tipHr:
      "Kod 'fatta' napravi mikro-pauzu prije nego otpustiš 't': fat-ta. Zadrži suglasnik kratku stanku duže!",
  },
  {
    id: "mp-sete-sette",
    consonant: "t / tt",
    single: {
      word: "sete",
      croatian: "žeđ",
      blankSentenceIt: "Ho molta ___, prendo una bottiglia d'acqua.",
      fullSentenceIt: "Ho molta sete, prendo una bottiglia d'acqua.",
      sentenceHr: "Jako sam žedan, uzimam bocu vode.",
    },
    double: {
      word: "sette",
      croatian: "sedam (7)",
      blankSentenceIt: "La sveglia suona alle ___ in punto.",
      fullSentenceIt: "La sveglia suona alle sette in punto.",
      sentenceHr: "Budilica zvoni točno u sedam.",
    },
    tipHr:
      "U 'sete' je 'e' dugo i otvoreno bez zastoja. U 'sette' glas nakratko stane na 't' prije završnog 'e'.",
  },
  {
    id: "mp-sera-serra",
    consonant: "r / rr",
    single: {
      word: "sera",
      croatian: "večer",
      blankSentenceIt: "Ci vediamo domani ___ alle otto.",
      fullSentenceIt: "Ci vediamo domani sera alle otto.",
      sentenceHr: "Vidimo se sutra navečer u osam.",
    },
    double: {
      word: "serra",
      croatian: "staklenik / plastenik",
      blankSentenceIt: "Coltiviamo i pomodori dentro la ___.",
      fullSentenceIt: "Coltiviamo i pomodori dentro la serra.",
      sentenceHr: "Uzgajamo rajčice u stakleniku.",
    },
    tipHr:
      "Jedan brzi trzaj jezika daje 'sera' (večer), dok duže vibrirajuće 'rr' daje 'serra' (staklenik).",
  },
  {
    id: "mp-capello-cappello",
    consonant: "p / pp",
    single: {
      word: "capello",
      croatian: "vlas kose (jednina)",
      blankSentenceIt: "Ho trovato un ___ bianco sulla giacca.",
      fullSentenceIt: "Ho trovato un capello bianco sulla giacca.",
      sentenceHr: "Našao sam jednu sijedu vlas na jakni.",
    },
    double: {
      word: "cappello",
      croatian: "šešir / kapa",
      blankSentenceIt: "Metti il ___ perché fa molto freddo fuori.",
      fullSentenceIt: "Metti il cappello perché fa molto freddo fuori.",
      sentenceHr: "Stavi kapu jer je vani jako hladno.",
    },
    tipHr:
      "Jedan od najpoznatijih talijanskih parova! Zatvori usne na 'pp' u 'cappello' (šešir) sekundu duže nego u 'capello' (vlas).",
  },
  {
    id: "mp-cane-canne",
    consonant: "n / nn",
    single: {
      word: "cane",
      croatian: "pas",
      blankSentenceIt: "Il mio ___ adora correre al parco.",
      fullSentenceIt: "Il mio cane adora correre al parco.",
      sentenceHr: "Moj pas obožava trčati u parku.",
    },
    double: {
      word: "canne",
      croatian: "trske / štapovi / cijevi",
      blankSentenceIt: "Lungo il fiume crescono molte ___ verdi.",
      fullSentenceIt: "Lungo il fiume crescono molte canne verdi.",
      sentenceHr: "Uz rijeku raste mnogo zelenih trski.",
    },
    tipHr:
      "Pazi na duljinu 'n' i završni samoglasnik: 'ca-ne' (pas) teče glatko, dok 'can-ne' ima jasnu stanku na 'n'.",
  },
  {
    id: "mp-pala-palla",
    consonant: "l / ll",
    single: {
      word: "pala",
      croatian: "lopata (npr. za pizzu)",
      blankSentenceIt: "Il pizzaiolo usa una ___ di legno per il forno.",
      fullSentenceIt: "Il pizzaiolo usa una pala di legno per il forno.",
      sentenceHr: "Pizza majstor koristi drvenu lopatu za peć.",
    },
    double: {
      word: "palla",
      croatian: "lopta",
      blankSentenceIt: "Passa la ___ al tuo compagno di squadra!",
      fullSentenceIt: "Passa la palla al tuo compagno di squadra!",
      sentenceHr: "Dodaj loptu svom suigraču!",
    },
    tipHr:
      "Zadrži 'll' kratku stanku duže za 'palla' (lopta) kako se ne bi čulo kao 'pala' (lopata).",
  },
  {
    id: "mp-sono-sonno",
    consonant: "n / nn",
    single: {
      word: "sono",
      croatian: "sam / jesam (ili 'jesu')",
      blankSentenceIt: "Oggi ___ molto felice di vederti.",
      fullSentenceIt: "Oggi sono molto felice di vederti.",
      sentenceHr: "Danas sam jako sretan što te vidim.",
    },
    double: {
      word: "sonno",
      croatian: "san / pospanost",
      blankSentenceIt: "Ho un ___ incredibile, vado a dormire.",
      fullSentenceIt: "Ho un sonno incredibile, vado a dormire.",
      sentenceHr: "Nevjerojatno sam pospan, idem spavati.",
    },
    tipHr:
      "Kad kažeš 'Ho sonno' (pospan sam), 'nn' mora trajati duže; u 'sono' (ja sam) 'n' je lagano i kratko.",
  },
  {
    id: "mp-rosa-rossa",
    consonant: "s / ss",
    single: {
      word: "rosa",
      croatian: "ruža / ružičasta boja",
      blankSentenceIt: "Le ho regalato una ___ per il compleanno.",
      fullSentenceIt: "Le ho regalato una rosa per il compleanno.",
      sentenceHr: "Poklonio sam joj ružu za rođendan.",
    },
    double: {
      word: "rossa",
      croatian: "crvena (ž.r.)",
      blankSentenceIt: "Ho comprato una sciarpa ___ per l'inverno.",
      fullSentenceIt: "Ho comprato una sciarpa rossa per l'inverno.",
      sentenceHr: "Kupio sam crveni šal za zimu.",
    },
    tipHr:
      "U 'rosa' (ruža) slovo 's' zvuči meko kao 'z', a u 'rossa' (crvena) čuje se dugo, oštro šuškanje 'ss'.",
  },
  {
    id: "mp-eco-ecco",
    consonant: "c / cc",
    single: {
      word: "eco",
      croatian: "jeka / odjek",
      blankSentenceIt: "In montagna si sente l'___ della nostra voce.",
      fullSentenceIt: "In montagna si sente l'eco della nostra voce.",
      sentenceHr: "U planinama se čuje jeka našeg glasa.",
    },
    double: {
      word: "ecco",
      croatian: "evo / eto",
      blankSentenceIt: "___ le chiavi che stavi cercando!",
      fullSentenceIt: "Ecco le chiavi che stavi cercando!",
      sentenceHr: "Evo ključeva koje si tražio!",
    },
    tipHr:
      "Kod 'ecco' napravi jasan zastoj na 'cc' (ek-ko), dok 'eco' klizi bez zastoja.",
  },
  {
    id: "mp-note-notte",
    consonant: "t / tt",
    single: {
      word: "note",
      croatian: "bilješke / glazbene note",
      blankSentenceIt: "Prendo qualche ___ durante la lezione.",
      fullSentenceIt: "Prendo qualche note durante la lezione.",
      sentenceHr: "Zapisujem nekoliko bilješki tijekom sata.",
    },
    double: {
      word: "notte",
      croatian: "noć",
      blankSentenceIt: "Buona ___, ci vediamo domattina!",
      fullSentenceIt: "Buona notte, ci vediamo domattina!",
      sentenceHr: "Laku noć, vidimo se sutra ujutro!",
    },
    tipHr:
      "U 'notte' (noć) zastani na 'tt' kratku stanku duže — tako 'Buona notte' zvuči autentično talijanski.",
  },
  {
    id: "mp-dita-ditta",
    consonant: "t / tt",
    single: {
      word: "dita",
      croatian: "prsti (na ruci)",
      blankSentenceIt: "Suona il pianoforte con tutte e dieci le ___.",
      fullSentenceIt: "Suona il pianoforte con tutte e dieci le dita.",
      sentenceHr: "Svira klavir sa svih deset prstiju.",
    },
    double: {
      word: "ditta",
      croatian: "tvrtka / poduzeće",
      blankSentenceIt: "Lavora per una ___ di trasporti a Torino.",
      fullSentenceIt: "Lavora per una ditta di trasporti a Torino.",
      sentenceHr: "Radi za jednu prijevozničku tvrtku u Torinu.",
    },
    tipHr:
      "U 'dita' je 'i' otvoreno i tečno, dok 'ditta' kratko siječe samoglasnik 'i' jasnim dvostrukim 'tt'.",
  },
  {
    id: "mp-moto-motto",
    consonant: "t / tt",
    single: {
      word: "moto",
      croatian: "motor (motocikl) / kretanje",
      blankSentenceIt: "In estate vado sempre al lavoro in ___.",
      fullSentenceIt: "In estate vado sempre al lavoro in moto.",
      sentenceHr: "Ljeti uvijek idem na posao motorom.",
    },
    double: {
      word: "motto",
      croatian: "geslo / krilatica",
      blankSentenceIt: "Il nostro ___ è: chi fa da sé fa per tre.",
      fullSentenceIt: "Il nostro motto è: chi fa da sé fa per tre.",
      sentenceHr: "Naše geslo je: tko radi sam, vrijedi za trojicu.",
    },
    tipHr:
      "Zadrži 'tt' u 'motto' duže kako ne bi zvučalo kao 'moto' (motocikl).",
  },
  {
    id: "mp-polo-pollo",
    consonant: "l / ll",
    single: {
      word: "polo",
      croatian: "pol (Sjeverni/Južni) / polo majica",
      blankSentenceIt: "Indosso una ___ blu per la gita.",
      fullSentenceIt: "Indosso una polo blu per la gita.",
      sentenceHr: "Nosim plavu polo majicu za izlet.",
    },
    double: {
      word: "pollo",
      croatian: "piletina / pile",
      blankSentenceIt: "Per cena ordino ___ arrosto con patate.",
      fullSentenceIt: "Per cena ordino pollo arrosto con patate.",
      sentenceHr: "Za večeru naručujem pečenu piletinu s krumpirom.",
    },
    tipHr:
      "U restoranu pazi da naručiš 'pol-lo' (s dugim 'll'), a ne 'po-lo'!",
  },
  {
    id: "mp-copia-coppia",
    consonant: "p / pp",
    single: {
      word: "copia",
      croatian: "kopija / primjerak",
      blankSentenceIt: "Mi serve una ___ del documento d'identità.",
      fullSentenceIt: "Mi serve una copia del documento d'identità.",
      sentenceHr: "Treba mi kopija osobne iskaznice.",
    },
    double: {
      word: "coppia",
      croatian: "par (dvoje ljudi / stvari)",
      blankSentenceIt: "Sono una ___ molto simpatica.",
      fullSentenceIt: "Sono una coppia molto simpatica.",
      sentenceHr: "Oni su jako simpatičan par.",
    },
    tipHr:
      "Usne se u 'coppia' zatvore snažnije i duže na 'pp' nego u 'copia'.",
  },
  {
    id: "mp-pani-panni",
    consonant: "n / nn",
    single: {
      word: "pani",
      croatian: "kruhovi (množ. od pane)",
      blankSentenceIt: "Il fornaio ha sfornato dieci ___ caldi.",
      fullSentenceIt: "Il fornaio ha sfornato dieci pani caldi.",
      sentenceHr: "Pekar je ispekao deset toplih kruhova.",
    },
    double: {
      word: "panni",
      croatian: "rublje / odjeća / krpe",
      blankSentenceIt: "Stendo i ___ puliti sul balcone al sole.",
      fullSentenceIt: "Stendo i panni puliti sul balcone al sole.",
      sentenceHr: "Vješam čisto rublje na balkon na sunce.",
    },
    tipHr:
      "U 'panni' (rublje) zadrži 'nn' kratku stanku duže nego u 'pani' (kruhovi).",
  },
  {
    id: "mp-tori-torri",
    consonant: "r / rr",
    single: {
      word: "tori",
      croatian: "bikovi",
      blankSentenceIt: "Nel prato pascolano due grandi ___.",
      fullSentenceIt: "Nel prato pascolano due grandi tori.",
      sentenceHr: "Na livadi pasu dva velika bika.",
    },
    double: {
      word: "torri",
      croatian: "tornjevi / kule",
      blankSentenceIt: "Le due ___ di Bologna sono famose in tutto il mondo.",
      fullSentenceIt: "Le due torri di Bologna sono famose in tutto il mondo.",
      sentenceHr: "Dva tornja u Bologni poznata su u cijelom svijetu.",
    },
    tipHr:
      "Jednostruko 'r' daje 'tori' (bikovi), a snažno dvostruko 'rr' daje 'torri' (tornjevi).",
  },
] as const;
