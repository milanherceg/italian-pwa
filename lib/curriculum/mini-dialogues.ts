import type {
  Story,
  StoryComprehensionQuestion,
  StoryRegister,
  StorySentence,
  StoryToken,
} from "@/lib/schemas/story";
import type { CefrLevel } from "@/lib/types";

export interface DialogueTurn {
  index: number;
  speaker: string;
  role: string;
  italian: string;
  croatian: string;
  tokens: StoryToken[];
}

export interface MiniDialogue {
  dialogueId: string;
  cefrLevel: CefrLevel;
  title: string;
  topicTag: string;
  settingCroatian: string;
  register: StoryRegister;
  culturalNote?: string;
  turns: DialogueTurn[];
  comprehensionQuestions: StoryComprehensionQuestion[];
}

export const MINI_DIALOGUES: readonly MiniDialogue[] = [
  // =========================================================================
  // A1 — 1. Ordering at a trattoria
  // =========================================================================
  {
    dialogueId: "dlg-a1-trattoria",
    cefrLevel: "A1",
    title: "A tavola in trattoria",
    topicTag: "Restoran i narudžba",
    settingCroatian: "Večera u maloj rimskoj trattoriji",
    register: "neutral",
    culturalNote:
      "U Italiji se za stolom u trattoriji uz hranu gotovo uvijek naručuje 'acqua naturale' (negazirana) ili 'frizzante' (gazirana), a napojnica ('mancia') nije obavezna jer je 'coperto' već uključen na računu.",
    turns: [
      {
        index: 0,
        speaker: "Cameriere",
        role: "Konobar",
        italian: "Buonasera! Avete prenotato un tavolo?",
        croatian: "Dobra večer! Jeste li rezervirali stol?",
        tokens: [
          {
            surface: "Buonasera",
            lemma: "buonasera",
            contextualMeaning: "dobra večer",
            grammarNote: "pozdrav (od poslijepodneva)",
          },
          {
            surface: "prenotato",
            lemma: "prenotare",
            contextualMeaning: "rezervirali",
            grammarNote: "particip prošli (passato prossimo)",
          },
          {
            surface: "tavolo",
            lemma: "tavolo",
            contextualMeaning: "stol",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 1,
        speaker: "Elena",
        role: "Gost",
        italian: "Sì, un tavolo per due a nome Elena.",
        croatian: "Da, stol za dvoje na ime Elena.",
        tokens: [
          {
            surface: "due",
            lemma: "due",
            contextualMeaning: "dvoje",
            grammarNote: "broj",
          },
          {
            surface: "nome",
            lemma: "nome",
            contextualMeaning: "ime",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 2,
        speaker: "Cameriere",
        role: "Konobar",
        italian: "Perfetto, accomodatevi qui vicino alla finestra. Cosa vi porto da bere?",
        croatian: "Savršeno, smjestite se ovdje blizu prozora. Što vam mogu donijeti za piće?",
        tokens: [
          {
            surface: "accomodatevi",
            lemma: "accomodarsi",
            contextualMeaning: "smjestite se / sjednite",
            grammarNote: "imperativ, 2. l. mn.",
          },
          {
            surface: "finestra",
            lemma: "finestra",
            contextualMeaning: "prozor",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "porto",
            lemma: "portare",
            contextualMeaning: "donosim / donesem",
            grammarNote: "prez. indikativa, 1. l. jd.",
          },
          {
            surface: "bere",
            lemma: "bere",
            contextualMeaning: "piti",
            grammarNote: "infinitiv (nepravilan)",
          },
        ],
      },
      {
        index: 3,
        speaker: "Elena",
        role: "Gost",
        italian: "Una bottiglia d'acqua naturale e due bicchieri di vino rosso, per favore.",
        croatian: "Jednu bocu negazirane vode i dvije čaše crnog vina, molim.",
        tokens: [
          {
            surface: "bottiglia",
            lemma: "bottiglia",
            contextualMeaning: "boca",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "naturale",
            lemma: "naturale",
            contextualMeaning: "negazirana (prirodna)",
            grammarNote: "pridjev",
          },
          {
            surface: "bicchieri",
            lemma: "bicchiere",
            contextualMeaning: "čaše",
            grammarNote: "imenica m.r. mn.",
          },
          {
            surface: "rosso",
            lemma: "rosso",
            contextualMeaning: "crno (za vino, dosl. crveno)",
            grammarNote: "pridjev m.r.",
          },
        ],
      },
      {
        index: 4,
        speaker: "Cameriere",
        role: "Konobar",
        italian: "Subito! Siete già pronti per ordinare la cena?",
        croatian: "Odmah! Jeste li već spremni naručiti večeru?",
        tokens: [
          {
            surface: "Subito",
            lemma: "subito",
            contextualMeaning: "odmah",
            grammarNote: "prilog",
          },
          {
            surface: "pronti",
            lemma: "pronto",
            contextualMeaning: "spremni",
            grammarNote: "pridjev m.r. mn.",
          },
          {
            surface: "ordinare",
            lemma: "ordinare",
            contextualMeaning: "naručiti",
            grammarNote: "infinitiv",
          },
        ],
      },
      {
        index: 5,
        speaker: "Elena",
        role: "Gost",
        italian: "Sì, io prendo gli spaghetti alla carbonara e un'insalata mista.",
        croatian: "Da, ja uzimam špagete carbonara i miješanu salatu.",
        tokens: [
          {
            surface: "prendo",
            lemma: "prendere",
            contextualMeaning: "uzimam / naručujem",
            grammarNote: "prezent, 1. l. jd.",
          },
          {
            surface: "insalata",
            lemma: "insalata",
            contextualMeaning: "salata",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "mista",
            lemma: "misto",
            contextualMeaning: "miješana",
            grammarNote: "pridjev ž.r.",
          },
        ],
      },
      {
        index: 6,
        speaker: "Cameriere",
        role: "Konobar",
        italian: "Ottima scelta! Arrivo tra dieci minuti con tutto.",
        croatian: "Odličan izbor! Stižem za deset minuta sa svime.",
        tokens: [
          {
            surface: "Ottima",
            lemma: "ottimo",
            contextualMeaning: "odličan / izvrstan",
            grammarNote: "pridjev ž.r.",
          },
          {
            surface: "scelta",
            lemma: "scelta",
            contextualMeaning: "izbor",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "minuti",
            lemma: "minuto",
            contextualMeaning: "minute",
            grammarNote: "imenica m.r. mn.",
          },
        ],
      },
    ],
    comprehensionQuestions: [
      {
        id: "q1",
        question: "Gdje su Elena i njezin suputnik sjeli?",
        options: [
          "Blizu prozora",
          "Na terasu vani",
          "Za šank",
          "Pokraj kuhinje",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Konobar im kaže: 'accomodatevi qui vicino alla finestra' (smjestite se ovdje blizu prozora).",
      },
      {
        id: "q2",
        question: "Što je Elena naručila za jelo?",
        options: [
          "Špagete carbonara i miješanu salatu",
          "Pizzu margheritu i juhu",
          "Lazanje i tiramisu",
          "Rižoto s gljivama",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Elena naručuje 'gli spaghetti alla carbonara e un'insalata mista'.",
      },
    ],
  },

  // =========================================================================
  // A1 — 2. Buying a train ticket
  // =========================================================================
  {
    dialogueId: "dlg-a1-treno",
    cefrLevel: "A1",
    title: "Il biglietto per Firenze",
    topicTag: "Putovanje vlakom",
    settingCroatian: "Na blagajni željezničkog kolodvora",
    register: "formal",
    culturalNote:
      "Papirnate karte za regionalne vlakove ('treno regionale') obavezno se poništavaju ('convalidare') na zelenim ili žutim automatima na peronu prije ulaska u vlak, inače riskiraš kaznu.",
    turns: [
      {
        index: 0,
        speaker: "Marco",
        role: "Putnik",
        italian: "Buongiorno, vorrei un biglietto per Firenze, solo andata.",
        croatian: "Dobar dan, želio bih kartu za Firencu, samo u jednom smjeru.",
        tokens: [
          {
            surface: "vorrei",
            lemma: "volere",
            contextualMeaning: "želio bih",
            grammarNote: "kondicional, 1. l. jd.",
          },
          {
            surface: "biglietto",
            lemma: "biglietto",
            contextualMeaning: "putna karta",
            grammarNote: "imenica m.r.",
          },
          {
            surface: "andata",
            lemma: "andata",
            contextualMeaning: "polazak / jedan smjer",
            grammarNote: "imenica ž.r.",
          },
        ],
      },
      {
        index: 1,
        speaker: "Bigliettaia",
        role: "Službenica",
        italian: "Preferisce il treno regionale o il Frecciarossa ad alta velocità?",
        croatian: "Preferirate regionalni vlak ili brzi vlak Frecciarossa?",
        tokens: [
          {
            surface: "Preferisce",
            lemma: "preferire",
            contextualMeaning: "preferirate / više volite",
            grammarNote: "prezent (Vi - Lei), 3. l. jd.",
          },
          {
            surface: "regionale",
            lemma: "regionale",
            contextualMeaning: "regionalni",
            grammarNote: "pridjev",
          },
          {
            surface: "velocità",
            lemma: "velocità",
            contextualMeaning: "brzina",
            grammarNote: "imenica ž.r. (nepromjenjiva)",
          },
        ],
      },
      {
        index: 2,
        speaker: "Marco",
        role: "Putnik",
        italian: "Il regionale va bene. A che ora parte il prossimo?",
        croatian: "Regionalni je u redu. U koliko sati polazi sljedeći?",
        tokens: [
          {
            surface: "parte",
            lemma: "partire",
            contextualMeaning: "polazi / kreće",
            grammarNote: "prezent, 3. l. jd.",
          },
          {
            surface: "prossimo",
            lemma: "prossimo",
            contextualMeaning: "sljedeći",
            grammarNote: "pridjev m.r.",
          },
        ],
      },
      {
        index: 3,
        speaker: "Bigliettaia",
        role: "Službenica",
        italian: "Parte tra venti minuti, alle dieci e un quarto. Costa nove euro e cinquanta.",
        croatian: "Polazi za dvadeset minuta, u deset i petnaest. Košta devet eura i pedeset centi.",
        tokens: [
          {
            surface: "venti",
            lemma: "venti",
            contextualMeaning: "dvadeset",
            grammarNote: "broj",
          },
          {
            surface: "quarto",
            lemma: "quarto",
            contextualMeaning: "četvrt (15 minuta)",
            grammarNote: "imenica m.r.",
          },
          {
            surface: "Costa",
            lemma: "costare",
            contextualMeaning: "košta",
            grammarNote: "prezent, 3. l. jd.",
          },
        ],
      },
      {
        index: 4,
        speaker: "Marco",
        role: "Putnik",
        italian: "Perfetto, pago con la carta. Da quale binario parte?",
        croatian: "Savršeno, plaćam karticom. S kojeg perona polazi?",
        tokens: [
          {
            surface: "pago",
            lemma: "pagare",
            contextualMeaning: "plaćam",
            grammarNote: "prezent, 1. l. jd.",
          },
          {
            surface: "carta",
            lemma: "carta",
            contextualMeaning: "kartica (platna)",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "binario",
            lemma: "binario",
            contextualMeaning: "peron / kolosijek",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 5,
        speaker: "Bigliettaia",
        role: "Službenica",
        italian: "Dal binario sei. Non dimentichi di convalidare il biglietto prima di salire!",
        croatian: "S šestog perona. Nemojte zaboraviti poništiti kartu prije ulaska u vlak!",
        tokens: [
          {
            surface: "dimentichi",
            lemma: "dimenticare",
            contextualMeaning: "zaboravite",
            grammarNote: "imperativ (Vi - Lei)",
          },
          {
            surface: "convalidare",
            lemma: "convalidare",
            contextualMeaning: "poništiti / ovjeriti",
            grammarNote: "infinitiv",
          },
          {
            surface: "salire",
            lemma: "salire",
            contextualMeaning: "popeti se / ući u vozilo",
            grammarNote: "infinitiv",
          },
        ],
      },
    ],
    comprehensionQuestions: [
      {
        id: "q1",
        question: "Kakvu kartu je Marco kupio?",
        options: [
          "Jednosmjernu za regionalni vlak",
          "Povratnu za brzi vlak Frecciarossa",
          "Dnevnu kartu za gradski autobus",
          "Kartu za prvi razred brzog vlaka",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Marco traži 'un biglietto per Firenze, solo andata' i bira 'Il regionale'.",
      },
      {
        id: "q2",
        question: "Na što ga je službenica podsjetila na kraju?",
        options: [
          "Da poništi kartu prije ulaska u vlak",
          "Da kupi vodu na kiosku",
          "Da pokaže putovnicu kondukteru",
          "Da sjedne u prvi vagon",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Rekla je: 'Non dimentichi di convalidare il biglietto prima di salire!'",
      },
    ],
  },

  // =========================================================================
  // A2 — 1. Apartment / hotel check-in
  // =========================================================================
  {
    dialogueId: "dlg-a2-checkin",
    cefrLevel: "A2",
    title: "Check-in in albergo",
    topicTag: "Smještaj i putovanja",
    settingCroatian: "Na recepciji malog hotela u Bologni",
    register: "formal",
    culturalNote:
      "U talijanskim hotelima i apartmanima prijava osobne iskaznice ili putovnice je zakonski obavezna, a boravišna pristojba ('tassa di soggiorno') gotovo se uvijek plaća odvojeno na licu mjesta.",
    turns: [
      {
        index: 0,
        speaker: "Receptionist",
        role: "Recepcioner",
        italian: "Buongiorno e benvenuta! Ha una prenotazione?",
        croatian: "Dobar dan i dobrodošli! Imate li rezervaciju?",
        tokens: [
          {
            surface: "benvenuta",
            lemma: "benvenuto",
            contextualMeaning: "dobrodošla",
            grammarNote: "pridjev ž.r.",
          },
          {
            surface: "prenotazione",
            lemma: "prenotazione",
            contextualMeaning: "rezervacija",
            grammarNote: "imenica ž.r.",
          },
        ],
      },
      {
        index: 1,
        speaker: "Ana",
        role: "Gost",
        italian: "Sì, ho prenotato una camera doppia per tre notti a nome Kovačević.",
        croatian: "Da, rezervirala sam dvokrevetnu sobu na tri noći na ime Kovačević.",
        tokens: [
          {
            surface: "camera",
            lemma: "camera",
            contextualMeaning: "soba",
            grammarNote: "imenica ž.r. (lažni prijatelj!)",
          },
          {
            surface: "doppia",
            lemma: "doppio",
            contextualMeaning: "dvokrevetna / dvostruka",
            grammarNote: "pridjev ž.r.",
          },
          {
            surface: "notti",
            lemma: "notte",
            contextualMeaning: "noći",
            grammarNote: "imenica ž.r. mn.",
          },
        ],
      },
      {
        index: 2,
        speaker: "Receptionist",
        role: "Recepcioner",
        italian: "Ecco la sua prenotazione. Mi può mostrare un documento d'identità, per cortesia?",
        croatian: "Evo vaše rezervacije. Možete li mi pokazati osobni dokument, molim vas?",
        tokens: [
          {
            surface: "mostrare",
            lemma: "mostrare",
            contextualMeaning: "pokazati",
            grammarNote: "infinitiv",
          },
          {
            surface: "documento",
            lemma: "documento",
            contextualMeaning: "dokument",
            grammarNote: "imenica m.r.",
          },
          {
            surface: "cortesia",
            lemma: "cortesia",
            contextualMeaning: "ljubaznost ('per cortesia' = molim vas)",
            grammarNote: "imenica ž.r.",
          },
        ],
      },
      {
        index: 3,
        speaker: "Ana",
        role: "Gost",
        italian: "Certo, ecco la mia carta d'identità. La colazione è inclusa?",
        croatian: "Naravno, evo moje osobne iskaznice. Je li doručak uključen?",
        tokens: [
          {
            surface: "colazione",
            lemma: "colazione",
            contextualMeaning: "doručak",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "inclusa",
            lemma: "incluso",
            contextualMeaning: "uključen",
            grammarNote: "pridjev ž.r.",
          },
        ],
      },
      {
        index: 4,
        speaker: "Receptionist",
        role: "Recepcioner",
        italian: "Sì, la serviamo dalle sette alle dieci al primo piano. La sua camera è la 204.",
        croatian: "Da, poslužujemo ga od sedam do deset na prvom katu. Vaša soba je 204.",
        tokens: [
          {
            surface: "serviamo",
            lemma: "servire",
            contextualMeaning: "poslužujemo",
            grammarNote: "prezent, 1. l. mn.",
          },
          {
            surface: "piano",
            lemma: "piano",
            contextualMeaning: "kat",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 5,
        speaker: "Ana",
        role: "Gost",
        italian: "Grazie! Un'ultima cosa: c'è il Wi-Fi gratuito e qual è la password?",
        croatian: "Hvala! Još jedna stvar: ima li besplatnog Wi-Fi-ja i koja je lozinka?",
        tokens: [
          {
            surface: "ultima",
            lemma: "ultimo",
            contextualMeaning: "posljednja / zadnja",
            grammarNote: "pridjev ž.r.",
          },
          {
            surface: "gratuito",
            lemma: "gratuito",
            contextualMeaning: "besplatan",
            grammarNote: "pridjev m.r.",
          },
        ],
      },
      {
        index: 6,
        speaker: "Receptionist",
        role: "Recepcioner",
        italian: "La trova scritta sulla busta della chiave. Buon soggiorno!",
        croatian: "Pronaći ćete je napisanu na omotnici od ključa. Ugodan boravak!",
        tokens: [
          {
            surface: "busta",
            lemma: "busta",
            contextualMeaning: "omotnica / kuverta",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "chiave",
            lemma: "chiave",
            contextualMeaning: "ključ",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "soggiorno",
            lemma: "soggiorno",
            contextualMeaning: "boravak",
            grammarNote: "imenica m.r.",
          },
        ],
      },
    ],
    comprehensionQuestions: [
      {
        id: "q1",
        question: "Koliko noći Ana ostaje u hotelu?",
        options: ["Tri noći", "Dvije noći", "Četiri noći", "Jednu noć"],
        correctIndex: 0,
        explanationEnglish:
          "Ana kaže: 'ho prenotato una camera doppia per tre notti'.",
      },
      {
        id: "q2",
        question: "Gdje je napisana lozinka za Wi-Fi?",
        options: [
          "Na omotnici od ključa",
          "Na zidu u hodniku",
          "U blagovaonici za doručak",
          "Na računu",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Recepcioner objašnjava: 'La trova scritta sulla busta della chiave.'",
      },
    ],
  },

  // =========================================================================
  // A2 — 2. Quick café chat about weekend & football
  // =========================================================================
  {
    dialogueId: "dlg-a2-bar-calcio",
    cefrLevel: "A2",
    title: "Due chiacchiere al bar",
    topicTag: "Kafić i vikend",
    settingCroatian: "Jutarnja kava za šankom s prijateljem",
    register: "informal",
    culturalNote:
      "U talijanskim barovima uobičajeno je popiti espresso stojeći za šankom ('al banco') za manje od 2 minute — sjedenje za stolom ('al tavolo') često košta više.",
    turns: [
      {
        index: 0,
        speaker: "Luca",
        role: "Prijatelj",
        italian: "Ehi, ciao! Come è andato il weekend?",
        croatian: "Ej, bok! Kako je prošao vikend?",
        tokens: [
          {
            surface: "andato",
            lemma: "andare",
            contextualMeaning: "prošao (išao)",
            grammarNote: "particip prošli",
          },
        ],
      },
      {
        index: 1,
        speaker: "Matteo",
        role: "Prijatelj",
        italian: "Benissimo! Sabato sono andato al mare con gli amici, faceva ancora caldo.",
        croatian: "Odlično! U subotu sam išao na more s prijateljima, bilo je još toplo.",
        tokens: [
          {
            surface: "mare",
            lemma: "mare",
            contextualMeaning: "more",
            grammarNote: "imenica m.r.",
          },
          {
            surface: "faceva",
            lemma: "fare",
            contextualMeaning: "bilo je (vrijeme)",
            grammarNote: "imperfekt, 3. l. jd.",
          },
          {
            surface: "caldo",
            lemma: "caldo",
            contextualMeaning: "toplo",
            grammarNote: "pridjev / imenica",
          },
        ],
      },
      {
        index: 2,
        speaker: "Luca",
        role: "Prijatelj",
        italian: "Che fortuna! Hai visto poi la partita domenica sera?",
        croatian: "Kakva sreća! Jesi li onda gledao utakmicu u nedjelju navečer?",
        tokens: [
          {
            surface: "fortuna",
            lemma: "fortuna",
            contextualMeaning: "sreća",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "visto",
            lemma: "vedere",
            contextualMeaning: "vidio / gledao",
            grammarNote: "particip prošli",
          },
          {
            surface: "partita",
            lemma: "partita",
            contextualMeaning: "utakmica",
            grammarNote: "imenica ž.r.",
          },
        ],
      },
      {
        index: 3,
        speaker: "Matteo",
        role: "Prijatelj",
        italian: "Sì, pazzesca! Abbiamo vinto due a uno proprio all'ultimo minuto.",
        croatian: "Da, luda utakmica! Pobijedili smo dva-jedan baš u zadnjoj minuti.",
        tokens: [
          {
            surface: "pazzesca",
            lemma: "pazzesco",
            contextualMeaning: "luda / nevjerojatna",
            grammarNote: "pridjev ž.r.",
          },
          {
            surface: "vinto",
            lemma: "vincere",
            contextualMeaning: "pobijedili",
            grammarNote: "particip prošli",
          },
          {
            surface: "proprio",
            lemma: "proprio",
            contextualMeaning: "baš / upravo",
            grammarNote: "prilog",
          },
        ],
      },
      {
        index: 4,
        speaker: "Luca",
        role: "Prijatelj",
        italian: "Io invece mi sono addormentato sul divano al settantesimo!",
        croatian: "Ja sam pak zaspao na kauču u sedamdesetoj minuti!",
        tokens: [
          {
            surface: "invece",
            lemma: "invece",
            contextualMeaning: "pak / naprotiv",
            grammarNote: "veznik / prilog",
          },
          {
            surface: "addormentato",
            lemma: "addormentarsi",
            contextualMeaning: "zaspao",
            grammarNote: "povratni glagol, pass. prossimo",
          },
          {
            surface: "divano",
            lemma: "divano",
            contextualMeaning: "kauč",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 5,
        speaker: "Matteo",
        role: "Prijatelj",
        italian: "Dai, allora oggi offro io il caffè così ti svegli!",
        croatian: "Ajde, onda danas ja častim kavom da se razbudiš!",
        tokens: [
          {
            surface: "offro",
            lemma: "offrire",
            contextualMeaning: "častim / nudim",
            grammarNote: "prezent, 1. l. jd.",
          },
          {
            surface: "svegli",
            lemma: "svegliarsi",
            contextualMeaning: "razbudiš se",
            grammarNote: "prezent, 2. l. jd.",
          },
        ],
      },
    ],
    comprehensionQuestions: [
      {
        id: "q1",
        question: "Kako je završila nogometna utakmica u nedjelju?",
        options: [
          "Pobjedom 2:1 u zadnjoj minuti",
          "Neriješeno 1:1",
          "Porazom 0:2",
          "Utakmica je odgođena zbog kiše",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Matteo kaže: 'Abbiamo vinto due a uno proprio all'ultimo minuto.'",
      },
      {
        id: "q2",
        question: "Što se dogodilo Luci tijekom utakmice?",
        options: [
          "Zaspao je na kauču u 70. minuti",
          "Morao je raditi do kasno",
          "Gledao je utakmicu na stadionu",
          "Nije imao televizor",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Luca priznaje: 'mi sono addormentato sul divano al settantesimo!'",
      },
    ],
  },

  // =========================================================================
  // B1 — 1. Casual WhatsApp conversation changing plans
  // =========================================================================
  {
    dialogueId: "dlg-b1-whatsapp",
    cefrLevel: "B1",
    title: "Cambio di programma su WhatsApp",
    topicTag: "Poruke i dogovori",
    settingCroatian: "Brzo dopisivanje prijatelja oko večernjeg izlaska",
    register: "informal",
    culturalNote:
      "U talijanskim porukama 'Senti' (Čuj) i 'Guarda' (Gle) često uvode promjenu plana, dok 'Ci aggiorniamo' znači 'Čujemo se kasnije kad budemo znali više'.",
    turns: [
      {
        index: 0,
        speaker: "Giulia",
        role: "Prijateljica",
        italian: "Ehi! Senti, per stasera siamo sempre d'accordo per le otto?",
        croatian: "Ej! Čuj, za večeras još uvijek vrijedi dogovor za osam?",
        tokens: [
          {
            surface: "Senti",
            lemma: "sentire",
            contextualMeaning: "čuj / slušaj",
            grammarNote: "imperativ, 2. l. jd.",
          },
          {
            surface: "sempre",
            lemma: "sempre",
            contextualMeaning: "još uvijek / stalno",
            grammarNote: "prilog",
          },
          {
            surface: "d'accordo",
            lemma: "d'accordo",
            contextualMeaning: "složni / dogovoreno",
            grammarNote: "izraz",
          },
        ],
      },
      {
        index: 1,
        speaker: "Davide",
        role: "Prijatelj",
        italian: "Guarda, ti stavo proprio per scrivere: sono rimasto bloccato in ufficio.",
        croatian: "Gle, baš sam ti htio pisati: zapeo sam u uredu.",
        tokens: [
          {
            surface: "stavo",
            lemma: "stare",
            contextualMeaning: "upravo sam bio (spreman)",
            grammarNote: "stare per + infinitiv",
          },
          {
            surface: "rimasto",
            lemma: "rimanere",
            contextualMeaning: "ostao",
            grammarNote: "particip prošli",
          },
          {
            surface: "bloccato",
            lemma: "bloccare",
            contextualMeaning: "zapeo / blokiran",
            grammarNote: "pridjev / particip",
          },
        ],
      },
      {
        index: 2,
        speaker: "Giulia",
        role: "Prijateljica",
        italian: "Oh no, che sfortuna! Ce la fai per le nove invece, o preferisci rimandare?",
        croatian: "O ne, kakav peh! Stigneš li umjesto toga u devet, ili radije odgađamo?",
        tokens: [
          {
            surface: "sfortuna",
            lemma: "sfortuna",
            contextualMeaning: "peh / nesreća",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "Ce la fai",
            lemma: "farcela",
            contextualMeaning: "uspijevaš li / stigneš li",
            grammarNote: "idiomatski glagol",
          },
          {
            surface: "rimandare",
            lemma: "rimandare",
            contextualMeaning: "odgoditi",
            grammarNote: "infinitiv",
          },
        ],
      },
      {
        index: 3,
        speaker: "Davide",
        role: "Prijatelj",
        italian: "Alle nove dovrei farcela tranquillamente. Facciamo direttamente davanti alla pizzeria?",
        croatian: "Do devet bih trebao bez problema stići. Nađemo se direktno ispred pizzerije?",
        tokens: [
          {
            surface: "dovrei",
            lemma: "dovere",
            contextualMeaning: "trebao bih",
            grammarNote: "kondicional, 1. l. jd.",
          },
          {
            surface: "tranquillamente",
            lemma: "tranquillamente",
            contextualMeaning: "bez brige / opušteno",
            grammarNote: "prilog",
          },
          {
            surface: "Facciamo",
            lemma: "fare",
            contextualMeaning: "ajmo / neka bude (za dogovor)",
            grammarNote: "prezent, 1. l. mn.",
          },
        ],
      },
      {
        index: 4,
        speaker: "Giulia",
        role: "Prijateljica",
        italian: "Ci sta! Chiamo io il locale per spostare il tavolo di un'ora.",
        croatian: "Može! Ja ću nazvati restoran da pomaknem stol za sat vremena.",
        tokens: [
          {
            surface: "spostare",
            lemma: "spostare",
            contextualMeaning: "pomaknuti / premjestiti",
            grammarNote: "infinitiv",
          },
          {
            surface: "locale",
            lemma: "locale",
            contextualMeaning: "lokal / restoran",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 5,
        speaker: "Davide",
        role: "Prijatelj",
        italian: "Sei un tesoro, grazie mille! Ci aggiorniamo tra un'oretta.",
        croatian: "Srce si, hvala puno! Čujemo se za otprilike sat vremena.",
        tokens: [
          {
            surface: "tesoro",
            lemma: "tesoro",
            contextualMeaning: "blago / srce (izraz zahvalnosti)",
            grammarNote: "imenica m.r.",
          },
          {
            surface: "aggiorniamo",
            lemma: "aggiornarsi",
            contextualMeaning: "čujemo se / razmijenimo novosti",
            grammarNote: "povratni prezent, 1. l. mn.",
          },
        ],
      },
    ],
    comprehensionQuestions: [
      {
        id: "q1",
        question: "Zašto Davide ne može stići u 20:00?",
        options: [
          "Zapeo je u uredu",
          "Zapeo je u prometnoj gužvi",
          "Zaboravio je na dogovor",
          "Prehladio se",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Davide piše: 'sono rimasto bloccato in ufficio.'",
      },
      {
        id: "q2",
        question: "Što je Giulia preuzela na sebe?",
        options: [
          "Nazvat će restoran da pomakne rezervaciju za sat vremena",
          "Naručit će pizzu za van",
          "Otkazat će večeru za večeras",
          "Doći će po Davida na posao",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Giulia kaže: 'Chiamo io il locale per spostare il tavolo di un'ora.'",
      },
    ],
  },

  // =========================================================================
  // B1 — 2. Resolving a minor issue at a pharmacy/shop
  // =========================================================================
  {
    dialogueId: "dlg-b1-farmacia",
    cefrLevel: "B1",
    title: "Un piccolo problema in negozio",
    topicTag: "Kupovina i zamjena",
    settingCroatian: "Povrat ili zamjena artikla u trgovini odjećom",
    register: "formal",
    culturalNote:
      "Za zamjenu robe u Italiji gotovo uvijek traže papirnati račun ('scontrino'), a povrat novca nije uvijek zagarantiran u manjim trgovinama — češće daju zamjenu ili bon ('buono').",
    turns: [
      {
        index: 0,
        speaker: "Cliente",
        role: "Kupac",
        italian: "Buongiorno, scusi il disturbo. Ieri ho comprato questa camicia, ma a casa ho notato un difetto.",
        croatian: "Dobar dan, oprostite na smetnji. Jučer sam kupio ovu košulju, ali kod kuće sam primijetio grešku.",
        tokens: [
          {
            surface: "disturbo",
            lemma: "disturbo",
            contextualMeaning: "smetnja",
            grammarNote: "imenica m.r.",
          },
          {
            surface: "notato",
            lemma: "notare",
            contextualMeaning: "primijetio",
            grammarNote: "particip prošli",
          },
          {
            surface: "difetto",
            lemma: "difetto",
            contextualMeaning: "greška / nedostatak",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 1,
        speaker: "Commessa",
        role: "Prodavačica",
        italian: "Mi dispiace molto! Mi fa vedere dov'è il problema? Ha ancora lo scontrino?",
        croatian: "Jako mi je žao! Pokažete li mi gdje je problem? Imate li još račun?",
        tokens: [
          {
            surface: "dispiace",
            lemma: "dispiacere",
            contextualMeaning: "žao mi je",
            grammarNote: "bezlični glagol",
          },
          {
            surface: "scontrino",
            lemma: "scontrino",
            contextualMeaning: "račun (iz trgovine)",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 2,
        speaker: "Cliente",
        role: "Kupac",
        italian: "Sì, eccolo qui. Manca un bottone sulla manica destra.",
        croatian: "Da, evo ga ovdje. Nedostaje gumb na desnom rukavu.",
        tokens: [
          {
            surface: "Manca",
            lemma: "mancare",
            contextualMeaning: "nedostaje",
            grammarNote: "prezent, 3. l. jd.",
          },
          {
            surface: "bottone",
            lemma: "bottone",
            contextualMeaning: "gumb",
            grammarNote: "imenica m.r.",
          },
          {
            surface: "manica",
            lemma: "manica",
            contextualMeaning: "rukav",
            grammarNote: "imenica ž.r.",
          },
        ],
      },
      {
        index: 3,
        speaker: "Commessa",
        role: "Prodavačica",
        italian: "Ha ragione, non ce n'eravamo accorti. Vuole cambiarla con un'altra della stessa taglia?",
        croatian: "U pravu ste, nismo to primijetili. Želite li je zamijeniti za drugu iste veličine?",
        tokens: [
          {
            surface: "accorti",
            lemma: "accorgersi",
            contextualMeaning: "primijetili / opazili",
            grammarNote: "povratni glagol, trapassato",
          },
          {
            surface: "cambiarla",
            lemma: "cambiare",
            contextualMeaning: "zamijeniti je",
            grammarNote: "infinitiv + zamjenica 'la'",
          },
          {
            surface: "taglia",
            lemma: "taglia",
            contextualMeaning: "veličina (odjeće)",
            grammarNote: "imenica ž.r.",
          },
        ],
      },
      {
        index: 4,
        speaker: "Cliente",
        role: "Kupac",
        italian: "Sì, se ne avete un'altra in magazzino, volentieri.",
        croatian: "Da, ako imate još jednu u skladištu, rado.",
        tokens: [
          {
            surface: "magazzino",
            lemma: "magazzino",
            contextualMeaning: "skladište",
            grammarNote: "imenica m.r. (lažni prijatelj!)",
          },
          {
            surface: "volentieri",
            lemma: "volentieri",
            contextualMeaning: "rado",
            grammarNote: "prilog",
          },
        ],
      },
      {
        index: 5,
        speaker: "Commessa",
        role: "Prodavačica",
        italian: "Vado subito a controllare. Questa è perfetta, la controlliamo insieme prima che vada via.",
        croatian: "Idem odmah provjeriti. Ova je savršena, provjerimo je zajedno prije nego što odete.",
        tokens: [
          {
            surface: "controllare",
            lemma: "controllare",
            contextualMeaning: "provjeriti",
            grammarNote: "infinitiv",
          },
          {
            surface: "insieme",
            lemma: "insieme",
            contextualMeaning: "zajedno",
            grammarNote: "prilog",
          },
        ],
      },
    ],
    comprehensionQuestions: [
      {
        id: "q1",
        question: "Koji je bio problem s košuljom?",
        options: [
          "Nedostajao je gumb na desnom rukavu",
          "Bila je krive veličine",
          "Imala je mrlju od kave",
          "Bila je poderana na leđima",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Kupac kaže: 'Manca un bottone sulla manica destra.'",
      },
      {
        id: "q2",
        question: "Kako su riješili situaciju?",
        options: [
          "Prodavačica je donijela novu košulju iz skladišta i zajedno su je provjerili",
          "Vratila mu je novac na karticu",
          "Dala mu je popust od 20%",
          "Sašila je novi gumb",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Prodavačica provjerava u skladištu ('magazzino') i donosi novu košulju.",
      },
    ],
  },

  // =========================================================================
  // B2 — 1. Opinionated aperitivo debate on travel & remote work
  // =========================================================================
  {
    dialogueId: "dlg-b2-aperitivo",
    cefrLevel: "B2",
    title: "Lavoro da remoto e viaggi all'aperitivo",
    topicTag: "Rad i putovanja",
    settingCroatian: "Živahna rasprava uz Spritz u Milanu",
    register: "informal",
    culturalNote:
      "U B2 razgovorima Talijani često koriste konjunktiv ('che sia', 'nonostante abbia') nakon izraza mišljenja poput 'secondo me', 'credo che' ili 'nonostante'.",
    turns: [
      {
        index: 0,
        speaker: "Chiara",
        role: "Prijateljica",
        italian: "Secondo me lavorare da remoto ha cambiato completamente il nostro modo di viaggiare.",
        croatian: "Po mom mišljenju, rad na daljinu potpuno je promijenio naš način putovanja.",
        tokens: [
          {
            surface: "remoto",
            lemma: "remoto",
            contextualMeaning: "na daljinu / udaljen",
            grammarNote: "pridjev m.r.",
          },
          {
            surface: "completamente",
            lemma: "completamente",
            contextualMeaning: "potpuno",
            grammarNote: "prilog",
          },
          {
            surface: "modo",
            lemma: "modo",
            contextualMeaning: "način",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 1,
        speaker: "Lorenzo",
        role: "Prijatelj",
        italian: "Beh, dipende! È vero che offre flessibilità, però a volte finisci per non staccare mai.",
        croatian: "Pa, ovisi! Istina je da nudi fleksibilnost, ali ponekad na kraju uopće ne stigneš isključiti mozak.",
        tokens: [
          {
            surface: "dipende",
            lemma: "dipendere",
            contextualMeaning: "ovisi",
            grammarNote: "prezent, 3. l. jd.",
          },
          {
            surface: "flessibilità",
            lemma: "flessibilità",
            contextualMeaning: "fleksibilnost",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "staccare",
            lemma: "staccare",
            contextualMeaning: "isključiti se / odmoriti od posla",
            grammarNote: "infinitiv (preneseno značenje)",
          },
        ],
      },
      {
        index: 2,
        speaker: "Chiara",
        role: "Prijateljica",
        italian: "Quello sì, ma pensa al vantaggio di passare un mese in Sicilia lavorando la mattina.",
        croatian: "To da, ali zamisli prednost da provedeš mjesec dana na Siciliji radeći ujutro.",
        tokens: [
          {
            surface: "vantaggio",
            lemma: "vantaggio",
            contextualMeaning: "prednost",
            grammarNote: "imenica m.r.",
          },
          {
            surface: "lavorando",
            lemma: "lavorare",
            contextualMeaning: "radeći",
            grammarNote: "gerund",
          },
        ],
      },
      {
        index: 3,
        speaker: "Lorenzo",
        role: "Prijatelj",
        italian: "Nonostante l'idea sia affascinante, credo che manchi il confronto diretto con i colleghi.",
        croatian: "Premda je ideja privlačna, vjerujem da nedostaje izravna razmjena mišljenja s kolegama.",
        tokens: [
          {
            surface: "Nonostante",
            lemma: "nonostante",
            contextualMeaning: "premda / unatoč tome što",
            grammarNote: "veznik (+ konjunktiv)",
          },
          {
            surface: "affascinante",
            lemma: "affascinante",
            contextualMeaning: "privlačna / fascinantna",
            grammarNote: "pridjev",
          },
          {
            surface: "confronto",
            lemma: "confronto",
            contextualMeaning: "razmjena mišljenja / sučeljavanje",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 4,
        speaker: "Chiara",
        role: "Prijateljica",
        italian: "Allora l'ideale sarebbe una via di mezzo: tre giorni in ufficio e due da dove vuoi.",
        croatian: "Onda bi idealna bila zlatna sredina: tri dana u uredu i dva odakle god želiš.",
        tokens: [
          {
            surface: "ideale",
            lemma: "ideale",
            contextualMeaning: "idealno",
            grammarNote: "pridjev / imenica",
          },
          {
            surface: "mezzo",
            lemma: "mezzo",
            contextualMeaning: "sredina ('via di mezzo' = zlatna sredina)",
            grammarNote: "imenica m.r.",
          },
        ],
      },
    ],
    comprehensionQuestions: [
      {
        id: "q1",
        question: "Što Lorenzo vidi kao glavnu manu rada na daljinu?",
        options: [
          "Teško se potpuno isključiti s posla i nedostaje kontakt s kolegama",
          "Internet je preskup na putovanjima",
          "Poslodavci ne dopuštaju putovanja",
          "Nema dovoljno kafića za rad",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Lorenzo ističe da 'finisci per non staccare mai' i da 'manchi il confronto diretto con i colleghi'.",
      },
      {
        id: "q2",
        question: "Kakav kompromis predlaže Chiara na kraju?",
        options: [
          "Tri dana u uredu i dva dana s bilo koje lokacije",
          "Potpuni povratak u ured svaki dan",
          "Rad samo četiri dana u tjednu",
          "Putovanje isključivo tijekom godišnjeg odmora",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Chiara predlaže hibridni model: 'tre giorni in ufficio e due da dove vuoi.'",
      },
    ],
  },

  // =========================================================================
  // B2 — 2. Handling a delayed flight / booking naturally
  // =========================================================================
  {
    dialogueId: "dlg-b2-volo",
    cefrLevel: "B2",
    title: "Volo in ritardo all'aeroporto",
    topicTag: "Zračna luka i prava putnika",
    settingCroatian: "Na šalteru aviokompanije nakon odgode leta",
    register: "formal",
    culturalNote:
      "U ovakvim situacijama u Italiji puno bolje prolazi smiren, ali odlučan ton uz izraze poput 'Avrei bisogno di sapere...' (Trebao bih znati...) nego povišen glas.",
    turns: [
      {
        index: 0,
        speaker: "Passeggera",
        role: "Putnica",
        italian: "Mi scusi, ho visto sul tabellone che il volo per Napoli ha già due ore di ritardo. Si sa qualcosa?",
        croatian: "Oprostite, vidjela sam na ekranu da let za Napulj već kasni dva sata. Zna li se išta?",
        tokens: [
          {
            surface: "tabellone",
            lemma: "tabellone",
            contextualMeaning: "ekran / ploča s polascima",
            grammarNote: "imenica m.r.",
          },
          {
            surface: "ritardo",
            lemma: "ritardo",
            contextualMeaning: "kašnjenje",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 1,
        speaker: "Addetto",
        role: "Službenik",
        italian: "Purtroppo l'aereo precedente è stato trattenuto dal maltempo. Stiamo aspettando l'aggiornamento.",
        croatian: "Nažalost, prethodni zrakoplov je zadržan zbog lošeg vremena. Čekamo novu informaciju.",
        tokens: [
          {
            surface: "Purtroppo",
            lemma: "purtroppo",
            contextualMeaning: "nažalost",
            grammarNote: "prilog",
          },
          {
            surface: "trattenuto",
            lemma: "trattenere",
            contextualMeaning: "zadržan",
            grammarNote: "particip prošli",
          },
          {
            surface: "maltempo",
            lemma: "maltempo",
            contextualMeaning: "loše vrijeme / nevrijeme",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 2,
        speaker: "Passeggera",
        role: "Putnica",
        italian: "Capisco, però rischio di perdere la coincidenza con il traghetto. C'è un altro volo prima?",
        croatian: "Razumijem, ali riskiram da propustim vezu za trajekt. Postoji li neki drugi let ranije?",
        tokens: [
          {
            surface: "rischio",
            lemma: "rischiare",
            contextualMeaning: "riskiram",
            grammarNote: "prezent, 1. l. jd.",
          },
          {
            surface: "coincidenza",
            lemma: "coincidenza",
            contextualMeaning: "veza / presjedanje",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "traghetto",
            lemma: "traghetto",
            contextualMeaning: "trajekt",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 3,
        speaker: "Addetto",
        role: "Službenik",
        italian: "Controllo subito se c'è un posto sul volo delle diciassette senza costi aggiuntivi.",
        croatian: "Odmah provjeravam ima li mjesta na letu u sedamnaest sati bez dodatnih troškova.",
        tokens: [
          {
            surface: "posto",
            lemma: "posto",
            contextualMeaning: "mjesto",
            grammarNote: "imenica m.r.",
          },
          {
            surface: "aggiuntivi",
            lemma: "aggiuntivo",
            contextualMeaning: "dodatni",
            grammarNote: "pridjev m.r. mn.",
          },
        ],
      },
      {
        index: 4,
        speaker: "Passeggera",
        role: "Putnica",
        italian: "Sarebbe un grande sollievo, grazie. E nel caso non ci fosse posto, mi spetterebbe un buono pasto?",
        croatian: "To bi bilo veliko olakšanje, hvala. A u slučaju da nema mjesta, pripada li mi bon za obrok?",
        tokens: [
          {
            surface: "sollievo",
            lemma: "sollievo",
            contextualMeaning: "olakšanje",
            grammarNote: "imenica m.r.",
          },
          {
            surface: "spetterebbe",
            lemma: "spettare",
            contextualMeaning: "pripadao bi mi / imao bih pravo na",
            grammarNote: "kondicional, 3. l. jd.",
          },
          {
            surface: "buono",
            lemma: "buono",
            contextualMeaning: "bon / vaučer",
            grammarNote: "imenica m.r.",
          },
        ],
      },
      {
        index: 5,
        speaker: "Addetto",
        role: "Službenik",
        italian: "Sì, certamente, ma per fortuna ho appena trovato l'ultimo posto disponibile per lei!",
        croatian: "Da, svakako, ali srećom sam upravo pronašao zadnje slobodno mjesto za vas!",
        tokens: [
          {
            surface: "disponibile",
            lemma: "disponibile",
            contextualMeaning: "slobodno / dostupno",
            grammarNote: "pridjev",
          },
        ],
      },
    ],
    comprehensionQuestions: [
      {
        id: "q1",
        question: "Zašto putnica želi raniji let za Napulj?",
        options: [
          "Riskira da propusti vezu za trajekt",
          "Ima važan poslovni sastanak",
          "Ne voli letjeti navečer",
          "Izgubila je prtljagu",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Putnica objašnjava: 'rischio di perdere la coincidenza con il traghetto.'",
      },
      {
        id: "q2",
        question: "Kako završava razgovor na šalteru?",
        options: [
          "Službenik pronalazi zadnje slobodno mjesto na letu u 17:00 bez doplate",
          "Putnica dobiva bon za večeru i čeka dva sata",
          "Putnica kupuje novu kartu druge kompanije",
          "Let je potpuno otkazan",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Službenik potvrđuje da je pronašao zadnje slobodno mjesto na letu u 17 sati bez dodatnih troškova.",
      },
    ],
  },

  // =========================================================================
  // C1 — 1. Pregovori i diplomatsko neslaganje na sastanku u Bologni
  // =========================================================================
  {
    dialogueId: "dlg-c1-bologna-pregovori",
    cefrLevel: "C1",
    title: "Trattativa e dissenso diplomatico a Bologna",
    topicTag: "Poslovni pregovori i diplomacija",
    settingCroatian: "Sala za sastanke u poslovnom centru u Bologni, pregovor o ugovornim rokovima",
    register: "formal",
    culturalNote:
      "U talijanskom poslovnom okruženju izravno odbijanje ('No, è impossibile') smatra se nediplomatskim. Umjesto toga koriste se formule ograđivanja ('avrei qualche riserva', 'temo che', 'tutt'al più') kako bi se sačuvao odnos i otvorio prostor za kompromis.",
    turns: [
      {
        index: 0,
        speaker: "Dott. Ferri",
        role: "Direktor razvoja",
        italian:
          "Avendo già esaminato la bozza del contratto, ritengo che la scadenza fissata al trenta giugno sia senz'altro ambiziosa.",
        croatian:
          "Budući da sam već pregledao nacrt ugovora, smatram da je rok postavljen na trideseti lipnja bez sumnje ambiciozan.",
        tokens: [
          {
            surface: "Avendo già esaminato",
            lemma: "esaminare",
            contextualMeaning: "budući da sam već pregledao",
            grammarNote: "gerundio composto (implicitna uzročna rečenica)",
          },
          {
            surface: "bozza",
            lemma: "bozza",
            contextualMeaning: "nacrt / radna verzija",
            grammarNote: "imenica ž.r.",
          },
          {
            surface: "senz'altro",
            lemma: "senz'altro",
            contextualMeaning: "bez sumnje / zasigurno",
            grammarNote: "prilog visokog registra",
          },
        ],
      },
      {
        index: 1,
        speaker: "Elena",
        role: "Voditeljica projekta",
        italian:
          "Capisco perfettamente la sua posizione; tuttavia, qualora rinviassimo la consegna, rischieremmo di compromettere l'intera campagna autunnale.",
        croatian:
          "Potpuno razumijem vaš stav; međutim, ukoliko bismo odgodili isporuku, riskirali bismo ugroziti cijelu jesensku kampanju.",
        tokens: [
          {
            surface: "qualora rinviassimo",
            lemma: "rinviare",
            contextualMeaning: "ukoliko bismo odgodili",
            grammarNote: "veznik + congiuntivo imperfetto",
          },
          {
            surface: "compromettere",
            lemma: "compromettere",
            contextualMeaning: "ugroziti / kompromitirati",
            grammarNote: "infinitiv",
          },
        ],
      },
      {
        index: 2,
        speaker: "Dott. Ferri",
        role: "Direktor razvoja",
        italian:
          "Mi permetto di dissentire su un dettaglio: non è la qualità a mancare, bensì il margine tecnico per effettuare i collaudi.",
        croatian:
          "Dopuštam si ne složiti se oko jednog detalja: ne nedostaje kvaliteta, nego tehnički prostor za provođenje testiranja.",
        tokens: [
          {
            surface: "Mi permetto di dissentire",
            lemma: "dissentire",
            contextualMeaning: "dopuštam si izraziti neslaganje",
            grammarNote: "diplomatska formula ublažavanja",
          },
          {
            surface: "bensì",
            lemma: "bensì",
            contextualMeaning: "nego / već (nakon negacije)",
            grammarNote: "suprotni veznik visokog registra",
          },
          {
            surface: "collaudi",
            lemma: "collaudo",
            contextualMeaning: "tehnička testiranja / provjere",
            grammarNote: "imenica m.r. mn.",
          },
        ],
      },
      {
        index: 3,
        speaker: "Elena",
        role: "Voditeljica projekta",
        italian:
          "Diciamo che avrei qualche riserva sull'estensione di un mese intero. Tutt'al più potremmo concedere dieci giorni per la verifica finale.",
        croatian:
          "Recimo da bih imala određenih rezervi oko produljenja od cijelog mjeseca. U krajnjem slučaju mogli bismo odobriti deset dana za završnu provjeru.",
        tokens: [
          {
            surface: "avrei qualche riserva",
            lemma: "riserva",
            contextualMeaning: "imala bih određenih rezervi",
            grammarNote: "kondicional ublažavanja",
          },
          {
            surface: "Tutt'al più",
            lemma: "tutt'al più",
            contextualMeaning: "u krajnjem slučaju / najviše",
            grammarNote: "priložni izraz",
          },
        ],
      },
      {
        index: 4,
        speaker: "Dott. Ferri",
        role: "Direktor razvoja",
        italian:
          "Se avessimo avuto questi dati la settimana scorsa, oggi saremmo già operativi. Ciononostante, dieci giorni rappresentano un compromesso ragionevole.",
        croatian:
          "Da smo imali ove podatke prošli tjedan, danas bismo već bili operativni. Unatoč tome, deset dana predstavlja razuman kompromis.",
        tokens: [
          {
            surface: "Se avessimo avuto",
            lemma: "avere",
            contextualMeaning: "da smo imali",
            grammarNote: "congiuntivo trapassato (mješoviti pogodbeni)",
          },
          {
            surface: "Ciononostante",
            lemma: "ciononostante",
            contextualMeaning: "unatoč tome",
            grammarNote: "dopusni veznik visokog registra",
          },
        ],
      },
      {
        index: 5,
        speaker: "Elena",
        role: "Voditeljica projekta",
        italian:
          "Ottimo. L'accordo va dunque formalizzato entro domani, in modo da venirne a capo senza ulteriori rinvii.",
        croatian:
          "Odlično. Sporazum stoga treba formalizirati do sutra, kako bismo to riješili bez daljnjih odgoda.",
        tokens: [
          {
            surface: "va dunque formalizzato",
            lemma: "formalizzare",
            contextualMeaning: "treba stoga biti formaliziran",
            grammarNote: "pasiv nužnosti s andare",
          },
          {
            surface: "venirne a capo",
            lemma: "venire a capo",
            contextualMeaning: "stati tome na kraj / riješiti",
            grammarNote: "idiomatski izraz",
          },
        ],
      },
    ],
    comprehensionQuestions: [
      {
        id: "q1",
        question: "Zašto Dott. Ferri traži više vremena u pregovoru?",
        options: [
          "Zbog tehničkog prostora potrebnog za provođenje testiranja",
          "Zato što nacrt ugovora još nije napisan",
          "Jer želi odgoditi kampanju za sljedeću godinu",
          "Zato što nije zadovoljan kvalitetom proizvoda",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Dott. Ferri naglašava: 'non è la qualità a mancare, bensì il margine tecnico per effettuare i collaudi.'",
      },
      {
        id: "q2",
        question: "Kakav je konačni kompromis postignut na sastanku?",
        options: [
          "Produljenje od deset dana za završnu provjeru i formalizacija do sutra",
          "Produljenje od cijelog mjeseca bez ikakvih uvjeta",
          "Otkazivanje jesenske kampanje",
          "Prebacivanje roka na kraj kolovoza",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Elena nudi deset dana ('Tutt'al più potremmo concedere dieci giorni'), što Dott. Ferri prihvaća kao razuman kompromis.",
      },
    ],
  },

  // =========================================================================
  // C1 — 2. Večernja rasprava o filmu, jeziku i kulturi u Napulju
  // =========================================================================
  {
    dialogueId: "dlg-c1-napulj-kultura",
    cefrLevel: "C1",
    title: "Dibattito serale su cinema e cultura a Napoli",
    topicTag: "Kultura, film i društvo",
    settingCroatian: "Kulturna kavana u četvrti Chiaia u Napulju, nakon projekcije talijanskog autorskog filma",
    register: "neutral",
    culturalNote:
      "U Napulju se visoka književna ili filmska kritika prirodno isprepliće s živim kolokvijalnim izrazima i povijesnim osvrtima u passato remoto, što razgovoru daje toplinu i intelektualnu živost.",
    turns: [
      {
        index: 0,
        speaker: "Chiara",
        role: "Filmska kritičarka",
        italian:
          "Devo ammettere che il film mi ha spiazzata: evita la retorica facile, il che lo rende al contempo lucido e profondamente umano.",
        croatian:
          "Moram priznati da me film zatekao: izbjegava jeftinu retoriku, što ga čini istodobno pronicljivim i duboko ljudskim.",
        tokens: [
          {
            surface: "spiazzata",
            lemma: "spiazzare",
            contextualMeaning: "zatečena / iznenađena",
            grammarNote: "particip prošli ž.r.",
          },
          {
            surface: "il che",
            lemma: "il che",
            contextualMeaning: "što (odnosi se na cijelu rečenicu)",
            grammarNote: "odnosna zamjenica visokog registra",
          },
          {
            surface: "al contempo",
            lemma: "al contempo",
            contextualMeaning: "istodobno / u isto vrijeme",
            grammarNote: "književni prilog",
          },
        ],
      },
      {
        index: 1,
        speaker: "Lorenzo",
        role: "Redatelj",
        italian:
          "È proprio questo il punto che il regista scelse di privilegiare quando scrisse la prima stesura dieci anni fa.",
        croatian:
          "Upravo je to točka koju je redatelj odabrao staviti u prvi plan kad je prije deset godina napisao prvu verziju.",
        tokens: [
          {
            surface: "scelse",
            lemma: "scegliere",
            contextualMeaning: "odabrao je",
            grammarNote: "passato remoto, 3. l. jd.",
          },
          {
            surface: "scrisse",
            lemma: "scrivere",
            contextualMeaning: "napisao je",
            grammarNote: "passato remoto, 3. l. jd.",
          },
          {
            surface: "stesura",
            lemma: "stesura",
            contextualMeaning: "verzija teksta / nacrt scenarija",
            grammarNote: "imenica ž.r.",
          },
        ],
      },
      {
        index: 2,
        speaker: "Chiara",
        role: "Filmska kritičarka",
        italian:
          "Eppure la stampa nazionale avrebbe accolto la pellicola con qualche perplessità, almeno a giudicare dalle prime recensioni.",
        croatian:
          "Pa ipak je nacionalni tisak navodno dočekao film s određenim nedoumicama, barem sudeći prema prvim recenzijama.",
        tokens: [
          {
            surface: "Eppure",
            lemma: "eppure",
            contextualMeaning: "pa ipak",
            grammarNote: "suprotni veznik",
          },
          {
            surface: "avrebbe accolto",
            lemma: "accogliere",
            contextualMeaning: "navodno je dočekao",
            grammarNote: "novinarski kondicional (nepotvrđena tvrdnja)",
          },
        ],
      },
      {
        index: 3,
        speaker: "Lorenzo",
        role: "Redatelj",
        italian:
          "Mah, certi commenti lasciano il tempo che trovano. Quel film, l'ho visto due volte e ogni volta ne colgo una sfumatura nuova.",
        croatian:
          "Ma, neki komentari nemaju nikakvu težinu. Taj sam film pogledao dvaput i svaki put u njemu uhvatim novu nijansu.",
        tokens: [
          {
            surface: "lasciano il tempo che trovano",
            lemma: "lasciare il tempo che trova",
            contextualMeaning: "nemaju stvarnu težinu / prazne su priče",
            grammarNote: "idiom",
          },
          {
            surface: "Quel film, l'ho visto",
            lemma: "vedere",
            contextualMeaning: "taj sam film pogledao",
            grammarNote: "dislocazione a sinistra s zamjeničkom jekom",
          },
          {
            surface: "sfumatura",
            lemma: "sfumatura",
            contextualMeaning: "nijansa",
            grammarNote: "imenica ž.r.",
          },
        ],
      },
      {
        index: 4,
        speaker: "Chiara",
        role: "Filmska kritičarka",
        italian:
          "Non te la prendere per i critici! Anzi, pur avendo un budget ridotto, la troupe se l'è cavata alla grande.",
        croatian:
          "Nemoj se ljutiti zbog kritičara! Štoviše, iako je imala skroman budžet, ekipa se sjajno snašla.",
        tokens: [
          {
            surface: "Non te la prendere",
            lemma: "prendersela",
            contextualMeaning: "nemoj se ljutiti / uzimati k srcu",
            grammarNote: "pronominalni glagol (imperativ)",
          },
          {
            surface: "pur avendo",
            lemma: "avere",
            contextualMeaning: "iako je imala",
            grammarNote: "dopusni gerund",
          },
          {
            surface: "se l'è cavata",
            lemma: "cavarsela",
            contextualMeaning: "snašla se / izvukla se",
            grammarNote: "pronominalni glagol u passato prossimo",
          },
        ],
      },
    ],
    comprehensionQuestions: [
      {
        id: "q1",
        question: "Što Chiara najviše cijeni kod pogledanog filma?",
        options: [
          "To što izbjegava jeftinu retoriku te je istodobno pronicljiv i ljudski",
          "Skupu produkciju i specijalne efekte",
          "Jednostavnu komičnu radnju bez drame",
          "To što je snimljen u rekordnom roku",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Chiara kaže da film 'evita la retorica facile, il che lo rende al contempo lucido e profondamente umano.'",
      },
      {
        id: "q2",
        question: "Kako Lorenzo reagira na prve novinske recenzije?",
        options: [
          "Odbacuje ih kao nevažne i ističe da u filmu svaki put otkrije novu nijansu",
          "Priznaje da su kritičari u potpunosti u pravu",
          "Odlučuje nikada više ne gledati film",
          "Ljuti se na Chiaru zbog njezina komentara",
        ],
        correctIndex: 0,
        explanationEnglish:
          "Lorenzo kaže da takvi komentari 'lasciano il tempo che trovano' te da svaki put uoči novu nijansu.",
      },
    ],
  },
] as const;

export function findMiniDialogue(dialogueId: string): MiniDialogue | undefined {
  return MINI_DIALOGUES.find((d) => d.dialogueId === dialogueId);
}

export function computeDialogueWordCount(dialogue: MiniDialogue): number {
  const fullText = dialogue.turns.map((t) => t.italian).join(" ");
  return fullText
    .replace(/[«»"“”„()[\]{}.,!?;:—–-]/g, " ")
    .split(/[\s'’]+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0).length;
}

export interface DialogueSpeakerMeta {
  speaker: string;
  role: string;
}

/**
 * Adapts a local MiniDialogue into the exact `Story` shape used by
 * `InteractiveReaderClient`, plus per-turn speaker metadata.
 */
export function dialogueToStoryAdapter(dialogue: MiniDialogue): {
  story: Story;
  wordCount: number;
  speakersByIndex: Record<number, DialogueSpeakerMeta>;
  culturalNote?: string;
  settingCroatian: string;
} {
  const sentences: StorySentence[] = dialogue.turns.map((turn) => ({
    index: turn.index,
    italian: turn.italian,
    english: turn.croatian,
    tokens: turn.tokens,
  }));

  const speakersByIndex: Record<number, DialogueSpeakerMeta> = {};
  for (const turn of dialogue.turns) {
    speakersByIndex[turn.index] = {
      speaker: turn.speaker,
      role: turn.role,
    };
  }

  const story: Story = {
    storyId: dialogue.dialogueId,
    cefrLevel: dialogue.cefrLevel,
    title: dialogue.title,
    topicTag: dialogue.topicTag,
    register: dialogue.register,
    sentences,
    comprehensionQuestions: dialogue.comprehensionQuestions,
  };

  return {
    story,
    wordCount: computeDialogueWordCount(dialogue),
    speakersByIndex,
    culturalNote: dialogue.culturalNote,
    settingCroatian: dialogue.settingCroatian,
  };
}
