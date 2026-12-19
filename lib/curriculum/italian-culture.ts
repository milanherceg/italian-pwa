export type GestureSvgKey =
  | "che-vuoi"
  | "al-bacio"
  | "furbo"
  | "andiamo"
  | "non-importa"
  | "ho-fame"
  | "pieno"
  | "un-attimo"
  | "andiamocene"
  | "buonissimo"
  | "silenzio"
  | "mamma-mia";

export interface ItalianGestureCard {
  id: string;
  svgKey: GestureSvgKey;
  italianPhrase: string;
  italianName: string;
  croatianMeaning: string;
  howToDoItHr: string;
  whenNotToUseHr: string;
  exampleIt: string;
  exampleHr: string;
}

export interface UnwrittenRuleCard {
  id: string;
  category: "hrana" | "promet" | "bonbon" | "svakodnevica";
  titleHr: string;
  italianTag: string;
  takeawayHr: string;
  survivalSentences: readonly {
    italian: string;
    croatian: string;
  }[];
}

export const ITALIAN_GESTURES: readonly ItalianGestureCard[] = [
  {
    id: "gest-01",
    svgKey: "che-vuoi",
    italianPhrase: "Ma che vuoi? / Che dici?",
    italianName: "Mano a borsa (skupljeni prsti)",
    croatianMeaning: "Što hoćeš? / Što to pričaš? / Ma daj!",
    howToDoItHr:
      "Skupi vrhove svih pet prstiju jedne ruke prema gore (kao kruška) i lagano pomiči šaku prema sebi gore-dolje iz zgloba.",
    whenNotToUseHr:
      "Izbjegavaj prema šefovima, profesorima ili nepoznatim starijim osobama — može zvučati nestrpljivo ili prkosno.",
    exampleIt: "Ma che stai dicendo? Non ha senso!",
    exampleHr: "Ma što to pričaš? Nema smisla!",
  },
  {
    id: "gest-02",
    svgKey: "al-bacio",
    italianPhrase: "Perfetto! / Al bacio!",
    italianName: "Al bacio (poljubac vrhova prstiju)",
    croatianMeaning: "Savršeno! / Vrhunski! / Za poljubiti!",
    howToDoItHr:
      "Skupi vrhove prstiju, lagano ih prisloni na usne pa raširi ruku prema van uz zvučni poljubac.",
    whenNotToUseHr:
      "U vrlo formalnim poslovnim sastancima radije reci samo 'Perfetto' ili 'Ottimo'.",
    exampleIt: "Questa pasta è venuta proprio al bacio!",
    exampleHr: "Ova tjestenina je ispala baš savršeno!",
  },
  {
    id: "gest-03",
    svgKey: "furbo",
    italianPhrase: "Furbo! / Occhio!",
    italianName: "Occhio (povlačenje donjeg kapka)",
    croatianMeaning: "Lukav si! / Pazi, znam ja tu foru!",
    howToDoItHr:
      "Kažiprstom nježno povuci kožu ispod oka prema dolje dok gledaš sugovornika.",
    whenNotToUseHr:
      "Nikad u ozbiljnom razgovoru s policijom, carinom ili službenicima — djeluje previše familijarno.",
    exampleIt: "Occhio, quello è furbo!",
    exampleHr: "Pazi, taj je jako lukav!",
  },
  {
    id: "gest-04",
    svgKey: "andiamo",
    italianPhrase: "Andiamo! / Dai, muoviamoci!",
    italianName: "Andiamo (zamah šakom naprijed)",
    croatianMeaning: "Idemo! / Ajmo, požurimo!",
    howToDoItHr:
      "Ispruži otvorenu šaku prema naprijed i napravi kratak, odlučan pokret rukom u smjeru kretanja.",
    whenNotToUseHr:
      "Ne koristi prema gostima ili starijima ako zvuči kao požurivanje; dodaj 'Andiamo pure'.",
    exampleIt: "Dai, andiamo che il treno parte!",
    exampleHr: "Ajde, idemo jer vlak kreće!",
  },
  {
    id: "gest-05",
    svgKey: "non-importa",
    italianPhrase: "Non me ne importa niente!",
    italianName: "Sotto il mento (prelazak ispod brade)",
    croatianMeaning: "Baš me briga! / Ne zanima me!",
    howToDoItHr:
      "Nadlanicom prstiju lagano okrzni donji dio brade i odbaci ruku prema van od lica.",
    whenNotToUseHr:
      "Vrlo izravna i pomalo drska gesta — nikad u profesionalnom ili ljubaznom okruženju.",
    exampleIt: "Sinceramente, non me ne importa niente.",
    exampleHr: "Iskreno, uopće me nije briga.",
  },
  {
    id: "gest-06",
    svgKey: "ho-fame",
    italianPhrase: "Ho una fame da lupi!",
    italianName: "Ho fame (lupkanje po trbuhu)",
    croatianMeaning: "Gladan sam kao vuk!",
    howToDoItHr:
      "Bridom otvorene šake lagano lupkaj ili reži zrak ispred trbuha.",
    whenNotToUseHr:
      "Opuštena, prijateljska gesta; u formalnom restoranu radije samo tiho naruči.",
    exampleIt: "Mamma mia, ho una fame!",
    exampleHr: "Majko mila, koliko sam gladan!",
  },
  {
    id: "gest-07",
    svgKey: "pieno",
    italianPhrase: "È pieno zeppo! / Non ci sta più nessuno!",
    italianName: "Pieno (mahanje skupljenom šakom)",
    croatianMeaning: "Dupkom je puno! / Pretrpano je!",
    howToDoItHr:
      "Skupi prste u šaku s palcem prema gore i brzo zamahni zglobom lijevo-desno.",
    whenNotToUseHr:
      "Sigurna i neutralna gesta za gužve u restoranima, tramvajima i na plaži.",
    exampleIt: "Il locale è pienissimo stasera.",
    exampleHr: "Lokal je večeras dupkom pun.",
  },
  {
    id: "gest-08",
    svgKey: "un-attimo",
    italianPhrase: "Un attimo! / Aspetta un secondo!",
    italianName: "Un attimo (jedan prst ili prstohvat)",
    croatianMeaning: "Trenutak! / Pričekaj sekundu!",
    howToDoItHr:
      "Podigni kažiprst (ili palac i kažiprst na milimetar razmaka) u visini ramena.",
    whenNotToUseHr:
      "Ako nekome mašeš prstom preblizu lica, može izgledati zapovjednički; drži ruku mirno.",
    exampleIt: "Un attimo solo, arrivo subito!",
    exampleHr: "Samo trenutak, odmah dolazim!",
  },
  {
    id: "gest-09",
    svgKey: "andiamocene",
    italianPhrase: "Andiamocene! / Tagliamo la corda!",
    italianName: "Andiamocene (udarac rubom dlana)",
    croatianMeaning: "Idemo odavde! / Brišimo!",
    howToDoItHr:
      "Jedan dlan postavi vodoravno, a bridom druge ruke lagano klizni prema van kao da 'režeš' zrak.",
    whenNotToUseHr:
      "Koristi diskretno među prijateljima kad želite otići s dosadnog mjesta.",
    exampleIt: "Si è fatto tardi, andiamocene.",
    exampleHr: "Postalo je kasno, idemo mi.",
  },
  {
    id: "gest-10",
    svgKey: "buonissimo",
    italianPhrase: "È buonissimo!",
    italianName: "Buonissimo (uvrtanje kažiprsta na obrazu)",
    croatianMeaning: "Preukusno je! / Mljac!",
    howToDoItHr:
      "Vrh kažiprsta prisloni na sredinu obraza i lagano ga zavrti kao da bušiš rupicu.",
    whenNotToUseHr:
      "Simpatična i topla gesta; u vrlo otmjenim restoranima dovoljno je nasmiješiti se i reći 'Complimenti allo chef'.",
    exampleIt: "Questo tiramisù è buonissimo!",
    exampleHr: "Ovaj tiramisu je preukusan!",
  },
  {
    id: "gest-11",
    svgKey: "silenzio",
    italianPhrase: "Silenzio! / Piano, per favore!",
    italianName: "Silenzio (kažiprst na usnama)",
    croatianMeaning: "Tiho! / Malo tiše, molim!",
    howToDoItHr:
      "Postavi okomiti kažiprst preko zatvorenih usana uz tihi 'ššš'.",
    whenNotToUseHr:
      "Ne utišavaj odrasle nepoznate ljude ovom gestom — u Italiji se to smatra nepristojnim osim u kinu ili crkvi.",
    exampleIt: "Parla piano, per favore, qui si studia.",
    exampleHr: "Govori tiše, molim te, ovdje se uči.",
  },
  {
    id: "gest-12",
    svgKey: "mamma-mia",
    italianPhrase: "Mamma mia! / Che stress!",
    italianName: "Mamma mia (dlanovi na obrazima ili čelu)",
    croatianMeaning: "Majko mila! / Kakav stres!",
    howToDoItHr:
      "Prisloni oba dlana na obraze ili jednim dlanom pokrij čelo i lagano zavrti glavom.",
    whenNotToUseHr:
      "Prirodna emocionalna reakcija — pazi samo da ne pretjeraš u ozbiljnim pregovorima.",
    exampleIt: "Mamma mia, che traffico oggi!",
    exampleHr: "Majko mila, kakva gužva danas!",
  },
];

export const UNWRITTEN_RULES: readonly UnwrittenRuleCard[] = [
  {
    id: "rule-01",
    category: "hrana",
    titleHr: "Cappuccino poslije 11 sati",
    italianTag: "Solo al mattino",
    takeawayHr:
      "Za Talijane je cappuccino doručak zbog puno mlijeka. Naručiš li ga poslije ručka ili u 16 h, konobar će ga poslužiti, ali će odmah znati da si turist. Poslije ručka pije se espresso ('un caffè') ili 'macchiato'.",
    survivalSentences: [
      {
        italian: "Un caffè macchiato, per favore.",
        croatian: "Jedan macchiato, molim.",
      },
      {
        italian: "Un cappuccino e un cornetto alla crema.",
        croatian: "Jedan cappuccino i kroasan s kremom.",
      },
    ],
  },
  {
    id: "rule-02",
    category: "hrana",
    titleHr: "Coperto na računu",
    italianTag: "Pane e servizio",
    takeawayHr:
      "Gotovo svaki restoran naplaćuje 'coperto' (1,50–3,50 € po osobi) za postavljanje stola, kruh i pribor. To NIJE prevara niti napojnica — zakonski mora biti istaknuto na jelovniku.",
    survivalSentences: [
      {
        italian: "Scusi, il coperto è incluso?",
        croatian: "Oprostite, je li coperto uključen?",
      },
      {
        italian: "Il conto, quando può.",
        croatian: "Račun, kad stignete.",
      },
    ],
  },
  {
    id: "rule-03",
    category: "hrana",
    titleHr: "Kava za šankom (al banco) vs. za stolom",
    italianTag: "Al banco vs. Al tavolo",
    takeawayHr:
      "Espresso za šankom ('al banco') često košta 1,20–1,50 €, dok ista kava za stolom ('al tavolo') može biti dvostruko ili trostruko skuplja. U nekim barovima prvo platiš na blagajni ('alla cassa'), pa s računom ideš do barmena.",
    survivalSentences: [
      {
        italian: "Prendo un caffè al banco.",
        croatian: "Uzimam kavu za šankom.",
      },
      {
        italian: "Pago alla cassa prima?",
        croatian: "Plaćam li prvo na blagajni?",
      },
    ],
  },
  {
    id: "rule-04",
    category: "hrana",
    titleHr: "Kako funkcionira Aperitivo",
    italianTag: "18:00 – 21:00",
    takeawayHr:
      "Između 18 i 21 h u barovima uz piće (Spritz, Negroni, čaša vina) dobiješ besplatne grickalice, masline, focacciu ili čak mali švedski stol ('apericena'). Ne naručuje se kava nego piće za opuštanje prije večere.",
    survivalSentences: [
      {
        italian: "Prendiamo due Spritz per l'aperitivo.",
        croatian: "Uzimamo dva Spritza za aperitivo.",
      },
      {
        italian: "Cosa consigliate da bere?",
        croatian: "Što preporučujete za piće?",
      },
    ],
  },
  {
    id: "rule-05",
    category: "promet",
    titleHr: "Poništavanje karte za vlak (convalidare)",
    italianTag: "Regionali & Trenitalia",
    takeawayHr:
      "Ako kupiš papirnatu kartu za regionalni vlak na šalteru ili automatu, OBAVEZNO je poništi u zelenom/žutom aparatu na peronu prije ulaska! Nepovratna kazna konduktera za neponištenu kartu zna biti 50+ €.",
    survivalSentences: [
      {
        italian: "Dove posso convalidare il biglietto?",
        croatian: "Gdje mogu poništiti kartu?",
      },
      {
        italian: "Da quale binario parte il treno per Firenze?",
        croatian: "S kojeg perona polazi vlak za Firencu?",
      },
    ],
  },
  {
    id: "rule-06",
    category: "promet",
    titleHr: "ZTL zone za auto",
    italianTag: "Zona a Traffico Limitato",
    takeawayHr:
      "Povijesni centri talijanskih gradova imaju ZTL kamere. Ako uđeš autom dok na znaku svijetli 'ZTL attivo' (ili bez hotelske dozvole), kamera automatski šalje kaznu od 80–120 € za svaki prolazak!",
    survivalSentences: [
      {
        italian: "L'hotel è dentro la ZTL?",
        croatian: "Je li hotel unutar ZTL zone?",
      },
      {
        italian: "Potete registrare la mia targa?",
        croatian: "Možete li registrirati moju tablicu?",
      },
    ],
  },
  {
    id: "rule-07",
    category: "bonbon",
    titleHr: "Napojnice u Italiji",
    italianTag: "La mancia",
    takeawayHr:
      "Za razliku od SAD-a, u Italiji se ne očekuje 15–20% napojnice jer je osoblje redovno plaćeno i već postoji 'coperto'. Ako si oduševljen uslugom, zaokruži račun ili ostavi 1–2 € u gotovini na stolu.",
    survivalSentences: [
      {
        italian: "Tenga pure il resto.",
        croatian: "Zadržite ostatak.",
      },
      {
        italian: "Era tutto ottimo, grazie mille!",
        croatian: "Sve je bilo odlično, puno hvala!",
      },
    ],
  },
  {
    id: "rule-08",
    category: "bonbon",
    titleHr: "Pozdravljanje: Buongiorno vs. Buonasera",
    italianTag: "Rituali di cortesia",
    takeawayHr:
      "Kad ulaziš u manju trgovinu, ljekarnu ili dizalo, uvijek pozdravi. 'Buongiorno' vrijedi do ranog poslijepodneva (~14–15 h), a nakon toga se prelazi na 'Buonasera' (iako je još sunce!).",
    survivalSentences: [
      {
        italian: "Buongiorno, posso dare un'occhiata?",
        croatian: "Dobar dan, mogu li samo pogledati?",
      },
      {
        italian: "Buonasera, avete un tavolo per due?",
        croatian: "Dobra večer, imate li stol za dvoje?",
      },
    ],
  },
  {
    id: "rule-09",
    category: "svakodnevica",
    titleHr: "Ljekarna i zeleni križ",
    italianTag: "Farmacia di turno",
    takeawayHr:
      "Ljekarne imaju svijetleći zeleni križ. Nedjeljom i noću radi dežurna ljekarna ('farmacia di turno'), a na izlogu svake zatvorene ljekarne piše adresa najbliže otvorene.",
    survivalSentences: [
      {
        italian: "Qual è la farmacia di turno oggi?",
        croatian: "Koja je dežurna ljekarna danas?",
      },
      {
        italian: "Ha qualcosa per il mal di testa?",
        croatian: "Imate li nešto za glavobolju?",
      },
    ],
  },
  {
    id: "rule-10",
    category: "hrana",
    titleHr: "Narudžba vode: naturale ili frizzante",
    italianTag: "Acqua in bottiglia",
    takeawayHr:
      "U restoranima se rijetko poslužuje besplatna voda iz slavine ('acqua del rubinetto'). Konobar će te odmah pitati želiš li negaziranu ('naturale' / 'liscia') ili gaziranu ('frizzante' / 'gassata') u boci.",
    survivalSentences: [
      {
        italian: "Una bottiglia d'acqua naturale, per favore.",
        croatian: "Jednu bocu negazirane vode, molim.",
      },
      {
        italian: "Preferisco l'acqua frizzante, ben fredda.",
        croatian: "Više volim gaziranu vodu, dobro ohlađenu.",
      },
    ],
  },
  {
    id: "rule-11",
    category: "hrana",
    titleHr: "Sladoled: cono ili coppetta",
    italianTag: "Gelateria artigianale",
    takeawayHr:
      "U gelateriji prvo biraš veličinu (piccolo, medio, grande) i posudu: kornet ('cono') ili čašicu ('coppetta'), pa tek onda 2–3 okusa. Izbjegavaj mjesta s kričavo fluorescentnim hrpama sladoleda.",
    survivalSentences: [
      {
        italian: "Vorrei un cono medio con pistacchio e nocciola.",
        croatian: "Htio bih srednji kornet s pistacijom i lješnjakom.",
      },
      {
        italian: "Una coppetta piccola, grazie.",
        croatian: "Malu čašicu, hvala.",
      },
    ],
  },
  {
    id: "rule-12",
    category: "svakodnevica",
    titleHr: "Tržnice i dodirivanje voća",
    italianTag: "Al mercato",
    takeawayHr:
      "Na talijanskoj tržnici i u manjim voćarnama nemoj golim rukama prebirati po voću i povrću — prodavač bira za tebe ili postoje jednokratne rukavice ('guanti'). Dovoljno je reći koliko grama/kila trebaš.",
    survivalSentences: [
      {
        italian: "Mi dia mezzo chilo di pomodori maturi.",
        croatian: "Dajte mi pola kile zrelih rajčica.",
      },
      {
        italian: "Posso prendere queste pesche?",
        croatian: "Mogu li uzeti ove breskve?",
      },
    ],
  },
  {
    id: "rule-13",
    category: "bonbon",
    titleHr: "Pravilo \"Fare la bella figura\"",
    italianTag: "Stile e cortesia",
    takeawayHr:
      "Talijanska kultura cijeni urednost, smirenost i dobar dojam ('fare bella figura'). Glasno vikanje, hodanje u kupaćem kostimu po gradu ili prekidanje sugovornika smatra se lošim ukusom ('brutta figura').",
    survivalSentences: [
      {
        italian: "Ci tengo a fare bella figura.",
        croatian: "Stalo mi je da ostavim dobar dojam.",
      },
      {
        italian: "Mi scusi per il disturbo.",
        croatian: "Oprostite na smetnji.",
      },
    ],
  },
  {
    id: "rule-14",
    category: "svakodnevica",
    titleHr: "Pauza za ručak (riposo)",
    italianTag: "13:00 – 16:00",
    takeawayHr:
      "Izvan glavnih turističkih ulica, mnoge trgovine, ljekarne i uredi zatvaraju između 13:00 i 15:30/16:00 zbog ručka i odmora ('riposo'), a zatim rade do 19:30 ili 20:00.",
    survivalSentences: [
      {
        italian: "A che ora riaprite oggi pomeriggio?",
        croatian: "U koliko sati ponovno otvarate danas popodne?",
      },
      {
        italian: "Siamo chiusi per la pausa pranzo.",
        croatian: "Zatvoreni smo zbog pauze za ručak.",
      },
    ],
  },
];
