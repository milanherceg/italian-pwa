import type { ModuleGrammarGuide } from "./types";

export const C1_MODULE_GUIDES: Record<string, ModuleGrammarGuide> = {
  "C1.01": {
    moduleId: "C1.01",
    title: "Passato remoto i pripovijedanje",
    quickHook:
      "Na sjeveru Italije passato remoto živi ponajviše u romanima, biografijama i povijesti, dok je na jugu (Napulj, Sicilija) živ u svakodnevnom govoru. Na razini C1 moraš aktivno vladati nepravilnim oblicima kako ne bi zvučao zbunjeno u književnom ili regionalnom tekstu.",
    microRule: {
      title: "Pripovjedni svršeni oblik u književnosti i na jugu",
      formula: "visse · scelse · decise · chiese · rispose · nacque · prese · fece",
      examples: [
        {
          italian: "Nel 1968 lasciò Bologna e si trasferì definitivamente a Napoli.",
          croatian: "Godine 1968. napustio je Bolognu i trajno se preselio u Napulj.",
          highlight: "lasciò / si trasferì",
        },
        {
          italian: "Quando glielo chiesi, rispose senza esitazione.",
          croatian: "Kad sam ga to pitao, odgovorio je bez oklijevanja.",
          highlight: "chiesi / rispose",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Apsolutna prošlost naspram učinka u sadašnjosti",
        croatianLogic:
          "Hrvatski koristi jedan perfekt ('napisao je') i za jučerašnju poruku i za Dantea u 14. stoljeću.",
        italianLogic:
          "Talijanski u pisanom i južnom registru razdvaja dovršenu, zatvorenu prošlost (passato remoto: 'scrisse') od prošlosti s odjekom u sadašnjosti (passato prossimo: 'ha scritto').",
        takeaway:
          "U romanima, vijestima o povijesti i na jugu Italije zatvorena prošla radnja traži passato remoto.",
      },
      {
        aspect: "Nepromjenjiva osnova 1., 3. jd. i 3. mn.",
        croatianLogic:
          "Nepravilnosti u hrvatskom aoristu/perfektu prate cijelu paradigmu.",
        italianLogic:
          "Kod nepravilnih glagola u passato remoto samo su 1. l. jd. (-i), 3. l. jd. (-e) i 3. l. mn. (-ero) nepravilni; 2. jd., 1. mn. i 2. mn. ostaju pravilni!",
        takeaway:
          "Zapamti obrazac: io dissi / tu dicesti / lui disse / noi dicemmo / voi diceste / loro dissero.",
      },
    ],
    patternTables: [
      {
        title: "Ključni nepravilni glagoli u passato remoto (io / lui / loro)",
        rows: [
          { label: "essere (biti)", stem: "fu", ending: "i / fu / furono", example: "Fu una svolta decisiva.", translation: "Bio je to presudan preokret." },
          { label: "vivere (živjeti)", stem: "viss", ending: "i / e / ero", example: "Visse a lungo in esilio.", translation: "Dugo je živio u progonstvu." },
          { label: "scegliere (odabrati)", stem: "scels", ending: "i / e / ero", example: "Scelse la strada più ardua.", translation: "Odabrao je teži put." },
          { label: "decidere (odlučiti)", stem: "decis", ending: "i / e / ero", example: "Decisero di non arrendersi.", translation: "Odlučili su ne odustati." },
          { label: "chiedere / rispondere", stem: "chies / rispos", ending: "i / e / ero", example: "Chiese aiuto e lui rispose.", translation: "Zatražio je pomoć i on je odgovorio." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Mentre pioveva a dirotto, aprii l'ombrello e corsi alla fermata.",
        highlight: "pioveva / aprii / corsi",
        croatian: "Dok je lijevalo kao iz kabla, otvorio sam kišobran i potrčao na stanicu.",
      },
      {
        italian: "Dante nacque a Firenze nel 1265 e vi trascorse la giovinezza.",
        highlight: "nacque / trascorse",
        croatian: "Dante se rodio u Firenci 1265. i ondje proveo mladost.",
      },
    ],
    commonTraps: [
      {
        wrong: "Lui dicette / noi dissamo.",
        right: "Lui disse / noi dicemmo.",
        explanation:
          "Nepravilna osnova vrijedi samo za 1. jd., 3. jd. i 3. mn. (dissi, disse, dissero); za 'noi' se vraća pravilna osnova (dicemmo).",
      },
      {
        wrong: "Miješanje passato remoto za upravo završenu radnju na sjeveru.",
        right: "Stamattina ho bevuto un caffè (standard) / L'anno scorso visitai Napoli (pripovijedanje).",
        explanation:
          "U svakodnevnom razgovoru u Bologni ili Milanu za današnje radnje koristi se isključivo passato prossimo.",
      },
    ],
  },

  "C1.02": {
    moduleId: "C1.02",
    title: "Congiuntivo trapassato i mješoviti pogodbeni oblici",
    quickHook:
      "Životne odluke rijetko ostaju u jednom vremenu: često prošla odluka mijenja sadašnjost ('Da sam prihvatio taj posao, danas bih živio u Bologni'). Upravo za to služi periodo ipotetico misto.",
    microRule: {
      title: "Mješoviti pogodbeni oblici i izostavljanje 'se'",
      formula: "Se + congiuntivo trapassato (prošli uzrok) → condizionale presente (sadašnja posljedica)",
      examples: [
        {
          italian: "Se avessi accettato quell'incarico, oggi dirigerei la filiale.",
          croatian: "Da sam prihvatio taj angažman, danas bih vodio podružnicu.",
          highlight: "avessi accettato / dirigerei",
        },
        {
          italian: "Avessi saputo prima come stavano le cose, non sarei intervenuto.",
          croatian: "Da sam ranije znao kako stvari stoje, ne bih se bio umiješao.",
          highlight: "Avessi saputo",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Prošli uvjet + sadašnji rezultat",
        croatianLogic:
          "Hrvatski koristi 'da sam + particip' + 'danas bih + particip', bez formalne razlike u obliku kondicionala.",
        italianLogic:
          "Talijanski strogo razdvaja vrijeme posljedice: 'oggi + condizionale presente' (sada) naspram 'allora + condizionale passato' (tada).",
        takeaway:
          "Pitaj se odnosi li se posljedica na sadašnji trenutak ('oggi') ili na prošlost.",
      },
      {
        aspect: "Inverzija bez 'se' u visokom stilu",
        croatianLogic:
          "U hrvatskom možemo reći 'Da sam znao...', ali rijetko izostavljamo 'da'.",
        italianLogic:
          "Na razini C1 vrlo je elegantno ispustiti 'se' i staviti congiuntivo na početak: 'Fossi stato al tuo posto...' (= Se fossi stato...).",
        takeaway:
          "Početni congiuntivo bez 'se' zvuči iznimno prirodno i uglađeno.",
      },
    ],
    patternTables: [
      {
        title: "Tipovi mješovitih pogodbenih rečenica",
        rows: [
          { label: "Prošlost → Sadašnjost", stem: "Se avessi studiato...", ending: "...ora saprei", example: "Se fossi partito ieri, ora sarei già lì.", translation: "Da sam jučer krenuo, sad bih već bio ondje." },
          { label: "Stalna osobina → Prošlost", stem: "Se fossi più paziente...", ending: "...non avrei risposto", example: "Se non fosse così testardo, ieri avrebbe ceduto.", translation: "Da nije tako tvrdoglav, jučer bi bio popustio." },
          { label: "Visoki stil (bez 'se')", stem: "Avessi avuto tempo...", ending: "...ti avrei aiutato", example: "L'avessi saputo, sarei venuto.", translation: "Da sam to znao, bio bih došao." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Qualora aveste bisogno di ulteriori chiarimenti, non esitate a scriverci.",
        highlight: "Qualora aveste",
        croatian: "Ukoliko biste trebali dodatna pojašnjenja, ne ustručavajte se pisati nam.",
      },
      {
        italian: "Se avessimo firmato prima, adesso non dovremmo rinegoziare.",
        highlight: "avessimo firmato / dovremmo",
        croatian: "Da smo potpisali ranije, sada ne bismo morali ponovno pregovarati.",
      },
    ],
    commonTraps: [
      {
        wrong: "Se avrei saputo, non sarei venuto.",
        right: "Se avessi saputo, non sarei venuto.",
        explanation:
          "Nakon 'se' u pogodbenoj rečenici nikada ne dolazi kondicional (avrei), nego konjunktiv (avessi).",
      },
    ],
  },

  "C1.03": {
    moduleId: "C1.03",
    title: "Implicitne rečenice (gerundio, participio, infinito)",
    quickHook:
      "Izvorni govornik na razini C1 ne slaže vječne lance s 'che', 'perché' i 'quando'. Umjesto toga rečenicu sažima jednim gerundom, participom ili infinitivom i odmah dobiva ritam novinskog komentara.",
    microRule: {
      title: "Sažimanje zavisnih rečenica bez veznika",
      formula: "Gerundio (uzrok/uvjet/dopusnost) · Participio assoluto · Infinito passato (dopo aver / per aver)",
      examples: [
        {
          italian: "Pur avendo lavorato tutta la notte, non è riuscito a consegnare in tempo.",
          croatian: "Iako je radio cijelu noć, nije uspio predati na vrijeme.",
          highlight: "Pur avendo lavorato",
        },
        {
          italian: "Terminata la riunione, i dirigenti si sono recati in sala stampa.",
          croatian: "Po završetku sastanka, direktori su se uputili u dvoranu za tisak.",
          highlight: "Terminata la riunione",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Glagolski prilog prošli / sadašnji",
        croatianLogic:
          "U hrvatskom su glagolski prilozi ('pročitavši', 'radeći') često knjiški i rjeđi u govoru.",
        italianLogic:
          "U talijanskom su 'avendo letto', 'pur sapendo', 'finita la cena' potpuno prirodni i u razgovoru i u poslovnom pismu.",
        takeaway:
          "Koristi 'pur + gerundio' za elegantno 'iako', a 'dopo aver + particip' za 'nakon što'.",
      },
    ],
    patternTables: [
      {
        title: "Implicitne zamjene za zavisne rečenice",
        rows: [
          { label: "Dopusna (iako)", stem: "Pur + ", ending: "gerundio", example: "Pur essendo stanco, continuò.", translation: "Iako je bio umoran, nastavio je." },
          { label: "Vremenska (nakon što)", stem: "Participio ", ending: "assoluto", example: "Chiuso il contratto, festeggiammo.", translation: "Nakon zaključenja ugovora, proslavili smo." },
          { label: "Uzročna (zato što je)", stem: "Per aver + ", ending: "particip", example: "Fu premiato per aver insistito.", translation: "Nagradili su ga jer je ustrajao." },
          { label: "Vremenska (prije nego)", stem: "Prima di + ", ending: "infinitiv", example: "Prima di decidere, rifletti.", translation: "Prije nego odlučiš, razmisli." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Avendo già esaminato la pratica, posso darle una risposta immediata.",
        highlight: "Avendo già esaminato",
        croatian: "Budući da sam već pregledao predmet, mogu vam odmah dati odgovor.",
      },
      {
        italian: "Detto ciò, resta da chiarire l'aspetto finanziario.",
        highlight: "Detto ciò",
        croatian: "Time rečenim (uz to), ostaje razjasniti financijski aspekt.",
      },
    ],
    commonTraps: [
      {
        wrong: "Miješanje subjekata u gerundu: 'Camminando per strada, mi cadde il portafoglio.'",
        right: "Mentre camminavo per strada, mi cadde il portafoglio.",
        explanation:
          "Gerund u pravilu mora dijeliti isti subjekt s glavnom rečenicom; kad su subjekti različiti, koristi eksplicitnu rečenicu.",
      },
    ],
  },

  "C1.04": {
    moduleId: "C1.04",
    title: "Nominalizacija i visoki javni / poslovni stil",
    quickHook:
      "U talijanskom tisku, ugovorima i službenim e-mailovima glagoli se često pretvaraju u imenice ('attuare' → 'l'attuazione'), a pasiv s 'venire' i 'andare' zamjenjuje suhoparno 'essere'.",
    microRule: {
      title: "Imenski stil i institucionalni pasiv",
      formula: "Nominalizacija (-zione / -mento) + passive s venire (radnja) / andare (obaveza)",
      examples: [
        {
          italian: "La mancata consegna dei documenti comporta la sospensione della pratica.",
          croatian: "Nedostava dokumenata povlači za sobom obustavu predmeta.",
          highlight: "La mancata consegna",
        },
        {
          italian: "Il modulo va compilato e firmato in calce entro venerdì.",
          croatian: "Obrazac treba ispuniti i potpisati na dnu do petka.",
          highlight: "va compilato",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Glagolska imenica naspram zavisne rečenice",
        croatianLogic:
          "U hrvatskom se često oslanjamo na glagolske oblike ('time što nije dostavio').",
        italianLogic:
          "Talijanski poslovni i javni stil snažno preferira apstraktne imenice: 'il mancato rispetto', 'l'avvenuta ricezione', 'il ripristino'.",
        takeaway:
          "U službenim e-mailovima nominalizacija daje sažetost, objektivnost i profesionalnu distancu.",
      },
    ],
    patternTables: [
      {
        title: "Ključni obrasci visokog poslovnog registra",
        rows: [
          { label: "Pasiv radnje (venire)", stem: "Il contratto viene ", ending: "firmato", example: "L'accordo viene rinnovato ogni anno.", translation: "Ugovor se obnavlja svake godine." },
          { label: "Pasiv nužnosti (andare)", stem: "La clausola va ", ending: "rivista", example: "Questo punto va chiarito subito.", translation: "Ovu točku treba odmah razjasniti." },
          { label: "Nominalizacija", stem: "attuare → ", ending: "l'attuazione", example: "In attesa dell'attuazione del piano.", translation: "U očekivanju provedbe plana." },
          { label: "Pravni/poslovni izraz", stem: "ai sensi ", ending: "dell'articolo...", example: "Ai sensi della normativa vigente.", translation: "Sukladno važećim propisima." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Con la presente si comunica l'avvenuta approvazione del bilancio.",
        highlight: "l'avvenuta approvazione",
        croatian: "Ovim putem obavještavamo o izvršenom odobrenju proračuna.",
      },
      {
        italian: "Qualora dovessero emergere criticità, si procederà alla verifica.",
        highlight: "si procederà alla verifica",
        croatian: "Ukoliko bi se pojavili problemi, pristupit će se provjeri.",
      },
    ],
    commonTraps: [
      {
        wrong: "Il documento è dovuto essere firmato.",
        right: "Il documento va firmato / deve essere firmato.",
        explanation:
          "U talijanskom se za obavezu u pasivu najprirodnije koristi 'va + particip' umjesto nespretnih modalnih nizova.",
      },
    ],
  },

  "C1.05": {
    moduleId: "C1.05",
    title: "Diskursni markeri, naglašavanje i red riječi",
    quickHook:
      "Talijanski ne mijenja padeže kao hrvatski, ali red riječi i zamjeničke jeke ('Il caffè lo prendo dopo') služe istoj svrsi: staviti ono poznato naprijed, a novo u fokus.",
    microRule: {
      title: "Dislokacija i rascjep rečenice (frase scissa)",
      formula: "Dislocazione (Tema + zamjenica + glagol) · Frase scissa (È + fokus + che...)",
      examples: [
        {
          italian: "Quel libro, l'ho già letto due volte.",
          croatian: "Tu sam knjigu već dvaput pročitao.",
          highlight: "Quel libro, l'ho",
        },
        {
          italian: "È proprio su questo punto che dobbiamo insistere.",
          croatian: "Upravo na toj točki moramo inzistirati.",
          highlight: "È proprio su questo punto che",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Slobodni red riječi vs. udvostručena zamjenica",
        croatianLogic:
          "U hrvatskom jednostavno premjestimo objekt na početak: 'Kavu ću popiti kasnije.'",
        italianLogic:
          "Kad objekt staviš na početak u talijanskom, gotovo je obvezno ponoviti ga zamjenicom uz glagol: 'Il caffè lo prendo dopo.'",
        takeaway:
          "Ako objekt prethodi glagolu, dodaj mu zamjenicu (lo/la/li/le/ne) kao obavezni eho!",
      },
    ],
    patternTables: [
      {
        title: "Konektori visokog registra i naglašavanje",
        rows: [
          { label: "Dislocazione a sinistra", stem: "Di soldi, non ", ending: "ne abbiamo", example: "Di questa storia non ne voglio sapere.", translation: "Za tu priču ne želim ni čuti." },
          { label: "Frase scissa", stem: "È stato Marco ", ending: "a proporlo", example: "Non è che non voglia, è che non posso.", translation: "Nije da ne želim, nego ne mogu." },
          { label: "Suprotstavljanje (nego)", stem: "non A, ", ending: "bensì B", example: "Non è un lusso, bensì una necessità.", translation: "Nije luksuz, već potreba." },
          { label: "Ipak / Unatoč tome", stem: "eppure / ", ending: "ciononostante", example: "Pioveva; ciononostante siamo usciti.", translation: "Kišilo je; unatoč tome smo izašli." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Non si tratta di un dettaglio secondario, bensì del nodo centrale.",
        highlight: "bensì",
        croatian: "Ne radi se o sporednom detalju, nego o središnjem čvoru.",
      },
      {
        italian: "Avevamo mille dubbi; eppure la scelta si è rivelata azzeccata.",
        highlight: "eppure",
        croatian: "Imali smo tisuću sumnji; pa ipak se izbor pokazao pogođenim.",
      },
    ],
    commonTraps: [
      {
        wrong: "Il biglietto ho già comprato. (bez zamjenice kad je objekt tema)",
        right: "Il biglietto l'ho già comprato.",
        explanation:
          "U prirodnom talijanskom pomaknuti određeni objekt na početak traži povratnu zamjenicu (lo/la/li/le).",
      },
    ],
  },

  "C1.06": {
    moduleId: "C1.06",
    title: "Idiomi, metafore i živi kolokvijalni registri",
    quickHook:
      "Na razini C1 razlika između udžbeničkog i živog talijanskog leži u pronominalnim glagolima (andarsene, prendersela, venirne a capo) i sposobnosti da se u jednoj rečenici prebaciš iz ureda na napuljsku šetnicu.",
    microRule: {
      title: "Pronominalni glagoli s udvojenim česticama",
      formula: "glagol + ci / ne / si + la (farcela, cavarsela, andarsene, prendersela)",
      examples: [
        {
          italian: "Non te la prendere, vedrai che alla fine ne verremo a capo.",
          croatian: "Nemoj se ljutiti, vidjet ćeš da ćemo na kraju izići na kraj s tim.",
          highlight: "Non te la prendere / ne verremo a capo",
        },
        {
          italian: "Se ne sono andati prima ancora che cominciasse il dibattito.",
          croatian: "Otišli su još prije nego što je rasprava uopće počela.",
          highlight: "Se ne sono andati",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Enklitičke čestice koje mijenjaju značenje glagola",
        croatianLogic:
          "Hrvatski koristi prefikse ('iz-vući se', 'od-šetati', 'na-ljutiti se').",
        italianLogic:
          "Talijanski na obični glagol lijepi čestice 'ci', 'ne', 'la' koje potpuno mijenjaju značenje: 'prendere' (uzeti) → 'prendersela' (uvrijediti se).",
        takeaway:
          "Uči pronominalne glagole kao cjelovite leksičke jedinice zajedno s njihovim česticama.",
      },
    ],
    patternTables: [
      {
        title: "Nezaobilazni C1 pronominalni glagoli i idiomi",
        rows: [
          { label: "prendersela", stem: "se la ", ending: "prende", example: "Se l'è presa per poco.", translation: "Uvrijedio se zbog sitnice." },
          { label: "cavarsela", stem: "me la ", ending: "cavo", example: "Me la sono cavata benissimo.", translation: "Sjajno sam se snašao." },
          { label: "andarsene", stem: "me ne ", ending: "vado", example: "Me ne vado a casa.", translation: "Odlazim kući." },
          { label: "venire a capo", stem: "ne vengo ", ending: "a capo", example: "Non ne vengo a capo!", translation: "Ne mogu tome stati na kraj!" },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Con un po' di sangue freddo, te la caverai alla grande.",
        highlight: "te la caverai alla grande",
        croatian: "Uz malo hladnokrvnosti, izvući ćeš se sjajno.",
      },
      {
        italian: "Non stare lì impalato, dacci dentro!",
        highlight: "dacci dentro",
        croatian: "Nemoj stajati ukopan, daj sve od sebe!",
      },
    ],
    commonTraps: [
      {
        wrong: "Mi sono andato via. (umjesto andarsene)",
        right: "Me ne sono andato.",
        explanation:
          "Uz 'andarsene' čestica 'ne' je obavezna u svim vremenima, a 'si' ispred 'ne' prelazi u 'se'.",
      },
    ],
  },

  "C1.07": {
    moduleId: "C1.07",
    title: "Ironija, ublažavanje i diplomatska rasprava",
    quickHook:
      "Talijani rijetko kažu izravno 'Niste u pravu'. Umjesto toga koriste pragmatičko ublažavanje ('Diciamo che...', 'Avrei qualche riserva', 'Non è esattamente così') ili finu ironiju koja pogađa točno u srž.",
    microRule: {
      title: "Pragmatika ublažavanja i diplomatsko neslaganje",
      formula: "Condizionale di cortesia + litota (non proprio / tutt'altro che) + konektori ograđivanja",
      examples: [
        {
          italian: "A dire il vero, avrei qualche perplessità riguardo alle tempistiche.",
          croatian: "Iskreno govoreći, imao bih određenih nedoumica glede rokova.",
          highlight: "avrei qualche perplessità",
        },
        {
          italian: "Non è che sia impossibile, diciamo che richiede una certa flessibilità.",
          croatian: "Nije da je nemoguće, recimo da zahtijeva određenu fleksibilnost.",
          highlight: "diciamo che",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Izravnost naspram talijanske diplomacije",
        croatianLogic:
          "U hrvatskom poslovnom razgovoru izravno 'To nije dobro' često je prihvatljivo.",
        italianLogic:
          "U talijanskom se isto značenje pakira u ublaživače ('mi permetto di osservare', 'forse sarebbe opportuno', 'tutt'altro che semplice') kako bi odnos ostao konstruktivan.",
        takeaway:
          "Što je neslaganje ozbiljnije, to je talijanska rečenica mekša i oblikovana kondicionalom.",
      },
    ],
    patternTables: [
      {
        title: "Alati za argumentaciju i ublažavanje",
        rows: [
          { label: "Ograđivanje", stem: "Avrei ", ending: "qualche riserva", example: "Avrei qualche riserva su questo punto.", translation: "Imao bih određenih rezervi oko ove točke." },
          { label: "Uljudna suprotnost", stem: "Mi permetto di ", ending: "dissenzire", example: "Mi permetto di dissentire cortesemente.", translation: "Dopuštam si uljudno se ne složiti." },
          { label: "Litota (suprotnost)", stem: "tutt'altro ", ending: "che...", example: "È una scelta tutt'altro che banale.", translation: "To je izbor sve samo ne banalan." },
          { label: "Ironični odmak", stem: "Come se non ", ending: "bastasse...", example: "Come se non bastasse, piove pure.", translation: "Kao da to nije dovoljno, još i kiši." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Capisco il suo punto di vista; tuttavia, temo che i numeri raccontino un'altra storia.",
        highlight: "tuttavia, temo che",
        croatian: "Razumijem vaše gledište; međutim, bojim se da brojke govore drugu priču.",
      },
      {
        italian: "Complimenti, davvero un tempismo impeccabile! (ironično)",
        highlight: "tempismo impeccabile",
        croatian: "Čestitam, doista besprijekoran tajming!",
      },
    ],
    commonTraps: [
      {
        wrong: "Lei sbaglia completamente su questo.",
        right: "Temo ci sia un malinteso su questo punto.",
        explanation:
          "Izravno 'sbaglia' u formalnim pregovorima zvuči agresivno; diplomacija koristi 'temo che...' ili 'forse varrebbe la pena...'.",
      },
    ],
  },

  "C1.08": {
    moduleId: "C1.08",
    title: "Talijanski tisak, kultura i društvene teme",
    quickHook:
      "Čitanje talijanskih novina (Corriere, Repubblica, Il Post) zahtijeva razumijevanje novinarskog kondicionala za neprovjerene tvrdnje ('avrebbe dichiarato') i složenih veznika poput 'laddove' i 'il che'.",
    microRule: {
      title: "Novinarski kondicional i komentatorska sintaksa",
      formula: "Condizionale giornalistico (nepotvrđena vijest) · il che (što) · laddove (gdje/ukoliko)",
      examples: [
        {
          italian: "Secondo alcune fonti, il ministro avrebbe già presentato le dimissioni.",
          croatian: "Prema nekim izvorima, ministar je navodno već podnio ostavku.",
          highlight: "avrebbe già presentato",
        },
        {
          italian: "Il regista ha scelto un finale aperto, il che ha diviso la critica.",
          croatian: "Redatelj je odabrao otvoren kraj, što je podijelilo kritiku.",
          highlight: "il che",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Izražavanje 'navodno'",
        croatianLogic:
          "Hrvatski ubacuje prilog 'navodno' uz obični perfekt ('navodno je rekao').",
        italianLogic:
          "Talijanski tisak koristi sam kondicional bez ikakvog priloga: 'avrebbe detto' = navodno je rekao.",
        takeaway:
          "Kad u vijestima vidiš condizionale passato bez 'se', čitaj ga kao 'navodno'.",
      },
    ],
    patternTables: [
      {
        title: "Ključni elementi novinarskog i esejističkog stila",
        rows: [
          { label: "Navodno (prošlost)", stem: "avrebbe / sarebbe + ", ending: "particip", example: "L'accordo sarebbe saltato ieri.", translation: "Dogovor je navodno propao jučer." },
          { label: "Osvrt na cijelu rečenicu", stem: ", il che + ", ending: "3. l. jd.", example: "È arrivato tardi, il che complica tutto.", translation: "Zakasnio je, što sve komplicira." },
          { label: "Ukoliko / Tamo gdje", stem: "laddove / ", ending: "qualora", example: "Laddove emergano dubbi, interveniamo.", translation: "Ondje gdje se pojave sumnje, interveniramo." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Il film evita la retorica facile, risultando al contempo lucido e toccante.",
        highlight: "al contempo",
        croatian: "Film izbjegava jeftinu retoriku, ostajući istodobno pronicljiv i dirljiv.",
      },
      {
        italian: "La questione rimane aperta, il che alimenta il dibattito pubblico.",
        highlight: "il che",
        croatian: "Pitanje ostaje otvoreno, što potiče javnu raspravu.",
      },
    ],
    commonTraps: [
      {
        wrong: "Ha scelto di tacere, che ha sorpreso tutti.",
        right: "Ha scelto di tacere, il che ha sorpreso tutti.",
        explanation:
          "Kad se odnosna zamjenica odnosi na cijelu prethodnu rečenicu ('što'), u talijanskom se obavezno koristi 'il che' (ili 'cosa che'), nikad samo 'che'.",
      },
    ],
  },

  "C1.09": {
    moduleId: "C1.09",
    title: "Fine zamke za govornike hrvatskog na C1 razini",
    quickHook:
      "Na razini C1 greške više nisu u osnovnoj konjugaciji, nego u finim semantičkim granicama: kad 'riuscire' pobjeđuje 'potere', zašto 'conoscere' nije uvijek 'znati' i koje riječi visokog registra varaju sličnošću.",
    microRule: {
      title: "Semantička preciznost i izbjegavanje kalkova",
      formula: "riuscire a (uspjeti) vs. potere (moći) · pretendere (zahtijevati) ≠ pretvarati se",
      examples: [
        {
          italian: "Nonostante l'impegno, non è riuscito a convincere la commissione.",
          croatian: "Unatoč trudu, nije uspio uvjeriti povjerenstvo.",
          highlight: "non è riuscito a",
        },
        {
          italian: "Non si può pretendere che tutti condividano la stessa opinione.",
          croatian: "Ne može se zahtijevati da svi dijele isto mišljenje.",
          highlight: "pretendere",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Lažni prijatelji visokog registra",
        croatianLogic:
          "Riječi poput 'pretendirati', 'konfrontirati', 'eventualno' ili 'simpatičan' imaju specifična značenja u hrvatskom.",
        italianLogic:
          "Talijanski 'pretendere' znači 'zahtijevati', 'eventualmente' znači 'ako bude potrebno / po potrebi', a 'confrontare' znači 'usporediti'.",
        takeaway:
          "Provjeri značenje internacionalizama u kontekstu prije nego ih upotrijebiš u formalnom govoru.",
      },
    ],
    patternTables: [
      {
        title: "Najčešće C1 leksičke i strukturne zamke",
        rows: [
          { label: "pretendere", stem: "zahtijevati ", ending: "(ne 'pretvarati se')", example: "Pretende troppo da sé stesso.", translation: "Previše zahtijeva od sebe." },
          { label: "eventualmente", stem: "po potrebi ", ending: "(ne 'naposljetku')", example: "Eventualmente ci sentiamo domani.", translation: "Ako zatreba, čujemo se sutra." },
          { label: "riuscire a + inf.", stem: "uspjeti ", ending: "(umjesto potere)", example: "Sono riuscito a finire.", translation: "Uspio sam završiti." },
          { label: "ormai vs. già", stem: "već / ", ending: "sad već", example: "Ormai è troppo tardi.", translation: "Sad je već prekasno." },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Confrontando i due testi, emergono differenze sostanziali.",
        highlight: "Confrontando",
        croatian: "Uspoređujući dva teksta, izranjaju bitne razlike.",
      },
      {
        italian: "Attualmente vive a Bologna, anche se viaggia spesso.",
        highlight: "Attualmente",
        croatian: "Trenutačno živi u Bologni, iako često putuje.",
      },
    ],
    commonTraps: [
      {
        wrong: "Non ho potuto aprire la porta perché era bloccata.",
        right: "Non sono riuscito ad aprire la porta perché era bloccata.",
        explanation:
          "Kad govoriš o uspješnom ili neuspješnom savladavanju konkretne prepreke, talijanski koristi 'riuscire a', a ne 'potere'.",
      },
    ],
  },

  "C1.10": {
    moduleId: "C1.10",
    title: "Sloboda izražavanja i majstorstvo",
    quickHook:
      "Prava zrelost na razini C1 znači da ne prevodiš iz hrvatskog, nego svjesno biraš registar: književni, poslovni, novinarski ili duhovito kolokvijalni, ovisno o sugovorniku i trenutku.",
    microRule: {
      title: "Sinteza registara i potpuna komunikacijska fleksibilnost",
      formula: "Registar (formale ↔ colloquiale) + Kohezija (konektori) + Nijansa (konjunktiv/kondicional)",
      examples: [
        {
          italian: "Qualora dovessimo riscontrare anomalie, provvederemo immediatamente.",
          croatian: "Ukoliko bismo uočili nepravilnosti, odmah ćemo reagirati.",
          highlight: "Qualora dovessimo",
        },
        {
          italian: "Alla fin fine, l'importante è non perdere di vista il quadro generale.",
          croatian: "Na kraju krajeva, važno je ne izgubiti iz vida širu sliku.",
          highlight: "Alla fin fine",
        },
      ],
    },
    croatianContrast: [
      {
        aspect: "Svjesno prebacivanje registara",
        croatianLogic:
          "Kao izvorni govornik hrvatskog automatski osjećaš razliku između 'Dobar dan, cijenjeni...' i 'E, ajmo vidjeti...'.",
        italianLogic:
          "Na razini C1 isti osjećaj razvijaš u talijanskom: biraš između 'La invito a considerare' i 'Senti, vediamo un po' come cavarcela'.",
        takeaway:
          "Snaga C1 razine nije u kompliciranim riječima, nego u pravom izrazu u pravom trenutku.",
      },
    ],
    patternTables: [
      {
        title: "Isti smisao kroz tri talijanska registra",
        rows: [
          { label: "Formalni / Poslovni", stem: "Ritengo opportuno ", ending: "rivedere il piano", example: "Ritengo opportuno rivedere la scadenza.", translation: "Smatram uputnim revidirati rok." },
          { label: "Neutralni / Standardni", stem: "Secondo me conviene ", ending: "cambiare piano", example: "Secondo me conviene cambiare programma.", translation: "Po meni se isplati promijeniti plan." },
          { label: "Kolokvijalni / Živi", stem: "Mi sa che tocca ", ending: "cambiare rotta", example: "Mi sa che ci tocca cambiare tutto!", translation: "Čini mi se da nam ne gine sve mijenjati!" },
        ],
      },
    ],
    contextExamples: [
      {
        italian: "Diciamo che, tutto sommato, la trattativa si è chiusa a nostro favore.",
        highlight: "tutto sommato",
        croatian: "Recimo da se, sve u svemu, pregovor zaključio u našu korist.",
      },
      {
        italian: "Non appena avrò ricevuto riscontro, sarà mia premura aggiornarvi.",
        highlight: "sarà mia premura",
        croatian: "Čim zaprimim povratnu informaciju, bit će mi briga obavijestiti vas.",
      },
    ],
    commonTraps: [
      {
        wrong: "Miješanje kolokvijalnih pronominalnih glagola u službenom dopisu ('Ce la faremo a firmare il contratto').",
        right: "Saremo in grado di finalizzare il contratto entro i termini previsti.",
        explanation:
          "Na C1 razini ključno je držati registar dosljednim unutar iste poruke ili govora.",
      },
    ],
  },
};
