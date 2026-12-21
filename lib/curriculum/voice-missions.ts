import { gradeItalianAnswer } from "@/lib/italian/answer-grader";
import type { CefrLevel } from "@/lib/types";

export interface VoiceMissionGoal {
  id: string;
  label: string;
  /** Keywords or roots that indicate this goal was addressed in Italian. */
  keywords: readonly string[];
  /** Representative Italian phrases for fuzzy/offline grading via gradeItalianAnswer. */
  samplePhrases: readonly string[];
  /** Scripted character reply in Italian when this goal is fulfilled offline. */
  offlineReplyIt: string;
  /** Croatian translation of offlineReplyIt. */
  offlineReplyHr: string;
}

export interface VoiceMissionHint {
  goalId: string;
  it: string;
  hr: string;
}

export interface VoiceMissionSrsPhrase {
  lemma: string;
  frontItalian: string;
  backCroatian: string;
  grammarTag: string;
}

export interface VoiceMission {
  id: string;
  level: CefrLevel;
  title: string;
  location: string;
  characterName: string;
  characterRole: string;
  openingLineIt: string;
  openingLineHr: string;
  closingLineIt: string;
  closingLineHr: string;
  goals: readonly [VoiceMissionGoal, VoiceMissionGoal, VoiceMissionGoal];
  suggestedHints: readonly [VoiceMissionHint, VoiceMissionHint, VoiceMissionHint];
  keyPhrases: readonly VoiceMissionSrsPhrase[];
}

export const VOICE_MISSIONS: readonly VoiceMission[] = [
  // ---------------------------------------------------------------------------
  // A1
  // ---------------------------------------------------------------------------
  {
    id: "a1-espresso-roma",
    level: "A1",
    title: "Jutarnji espresso u Rimu",
    location: "Bar Sant'Eustachio, Rim",
    characterName: "Marco",
    characterRole: "Barista",
    openingLineIt: "Buongiorno! Cosa desidera stamattina?",
    openingLineHr: "Dobro jutro! Što želite jutros?",
    closingLineIt: "Perfetto, ecco lo scontrino. Buona giornata!",
    closingLineHr: "Savršeno, evo računa. Ugodan dan!",
    goals: [
      {
        id: "g1",
        label: "Pozdravi i naruči kavu + kroasan",
        keywords: ["buongiorno", "ciao", "salve", "caffè", "caffe", "espresso", "cornetto", "brioche", "vorrei", "prendo"],
        samplePhrases: [
          "Buongiorno, vorrei un caffè e un cornetto",
          "Buongiorno, prendo un espresso e un cornetto per favore",
        ],
        offlineReplyIt: "Subito! Un caffè e un cornetto caldo. Altro?",
        offlineReplyHr: "Odmah! Jedan espresso i topli kroasan. Još nešto?",
      },
      {
        id: "g2",
        label: "Pitaj koliko košta",
        keywords: ["quanto", "costa", "prezzo", "totale", "euro", "viene"],
        samplePhrases: ["Quanto costa?", "Quanto viene tutto?", "Quanto è?"],
        offlineReplyIt: "Sono tre euro e cinquanta in tutto.",
        offlineReplyHr: "Ukupno je tri eura i pedeset centi.",
      },
      {
        id: "g3",
        label: "Pitaj možeš li platiti karticom",
        keywords: ["carta", "bancomat", "pagare", "posso", "contanti"],
        samplePhrases: [
          "Posso pagare con la carta?",
          "Accettate la carta?",
          "Pago con il bancomat?",
        ],
        offlineReplyIt: "Sì, certo! Può pagare con la carta qui al pos.",
        offlineReplyHr: "Da, naravno! Možete platiti karticom ovdje na terminalu.",
      },
    ],
    suggestedHints: [
      {
        goalId: "g1",
        it: "Buongiorno! Vorrei un caffè e un cornetto, per favore.",
        hr: "Dobro jutro! Želio/la bih kavu i kroasan, molim.",
      },
      {
        goalId: "g2",
        it: "Quanto costa in tutto?",
        hr: "Koliko sve ukupno košta?",
      },
      {
        goalId: "g3",
        it: "Posso pagare con la carta?",
        hr: "Mogu li platiti karticom?",
      },
    ],
    keyPhrases: [
      {
        lemma: "cornetto",
        frontItalian: "Vorrei un caffè e un cornetto.",
        backCroatian: "Želio/la bih kavu i kroasan.",
        grammarTag: "Naručivanje (A1)",
      },
      {
        lemma: "pagare",
        frontItalian: "Posso pagare con la carta?",
        backCroatian: "Mogu li platiti karticom?",
        grammarTag: "Modalni glagol potere (A1)",
      },
    ],
  },
  {
    id: "a1-stazione-firenze",
    level: "A1",
    title: "Na željezničkom kolodvoru",
    location: "Stazione Termini, Rim",
    characterName: "Signora Rossi",
    characterRole: "Blagajnica",
    openingLineIt: "Buongiorno, prego! Dove deve andare?",
    openingLineHr: "Dobro jutro, izvolite! Kamo trebate ići?",
    closingLineIt: "Ecco il Suo biglietto. Buon viaggio!",
    closingLineHr: "Evo Vaše karte. Sretan put!",
    goals: [
      {
        id: "g1",
        label: "Zatraži kartu za Firencu",
        keywords: ["biglietto", "firenze", "andata", "treno", "vorrei"],
        samplePhrases: [
          "Vorrei un biglietto per Firenze",
          "Un biglietto per Firenze per favore",
        ],
        offlineReplyIt: "Certamente, un biglietto per Firenze. Ecco fatto.",
        offlineReplyHr: "Svakako, jedna karta za Firencu. Evo ga.",
      },
      {
        id: "g2",
        label: "Pitaj u koliko sati kreće vlak",
        keywords: ["ora", "ore", "quando", "parte", "partenza", "treno"],
        samplePhrases: [
          "A che ora parte il treno?",
          "Quando parte il prossimo treno?",
        ],
        offlineReplyIt: "Il prossimo treno parte alle dieci e venti.",
        offlineReplyHr: "Sljedeći vlak kreće u deset i dvadeset.",
      },
      {
        id: "g3",
        label: "Pitaj s kojeg perona polazi",
        keywords: ["binario", "quale", "piattaforma", "dove", "parte"],
        samplePhrases: [
          "Da quale binario parte?",
          "Qual è il binario?",
          "Che binario è?",
        ],
        offlineReplyIt: "Parte dal binario quattro, proprio lì a destra.",
        offlineReplyHr: "Kreće s perona četiri, odmah tamo desno.",
      },
    ],
    suggestedHints: [
      {
        goalId: "g1",
        it: "Buongiorno, vorrei un biglietto per Firenze, per favore.",
        hr: "Dobro jutro, želio/la bih kartu za Firencu, molim.",
      },
      {
        goalId: "g2",
        it: "A che ora parte il treno?",
        hr: "U koliko sati kreće vlak?",
      },
      {
        goalId: "g3",
        it: "Da quale binario parte?",
        hr: "S kojeg perona kreće?",
      },
    ],
    keyPhrases: [
      {
        lemma: "biglietto",
        frontItalian: "Vorrei un biglietto per Firenze.",
        backCroatian: "Želio/la bih kartu za Firencu.",
        grammarTag: "Putovanje (A1)",
      },
      {
        lemma: "binario",
        frontItalian: "Da quale binario parte il treno?",
        backCroatian: "S kojeg perona kreće vlak?",
        grammarTag: "Upitne riječi (A1)",
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // A2
  // ---------------------------------------------------------------------------
  {
    id: "a2-trattoria",
    level: "A2",
    title: "Večera u trattoriji",
    location: "Trattoria da Luigi, Bologna",
    characterName: "Luigi",
    characterRole: "Konobar",
    openingLineIt: "Buonasera! Benvenuti da Luigi. Avete prenotato?",
    openingLineHr: "Dobra večer! Dobrodošli kod Luigija. Jeste li rezervirali?",
    closingLineIt: "Grazie mille! Ecco il conto, torno subito.",
    closingLineHr: "Hvala puno! Evo računa, vraćam se odmah.",
    goals: [
      {
        id: "g1",
        label: "Zatraži stol za dvoje vani",
        keywords: ["tavolo", "due", "fuori", "esterno", "terrazza", "posto"],
        samplePhrases: [
          "Vorrei un tavolo per due fuori",
          "Avete un tavolo per due all'esterno?",
        ],
        offlineReplyIt: "Certo! Abbiamo un bel tavolo libero fuori in giardino.",
        offlineReplyHr: "Naravno! Imamo lijep slobodan stol vani u vrtu.",
      },
      {
        id: "g2",
        label: "Pitaj je li jelo ljuto / ima li vegetarijansku opciju",
        keywords: ["piccante", "vegetariano", "vegetariana", "carne", "piatto", "senza"],
        samplePhrases: [
          "Questo piatto è piccante? Avete qualcosa di vegetariano?",
          "C'è un'opzione vegetariana?",
        ],
        offlineReplyIt: "No, non è piccante, e abbiamo ottime tagliatelle vegetariane ai funghi.",
        offlineReplyHr: "Ne, nije ljuto, a imamo odlične vegetarijanske tagliatelle s gljivama.",
      },
      {
        id: "g3",
        label: "Zatraži račun",
        keywords: ["conto", "pagare", "scontrino", "chiedere"],
        samplePhrases: ["Ci porta il conto, per favore?", "Il conto, per favore."],
        offlineReplyIt: "Subito! Ecco il conto. Spero sia stato tutto buono.",
        offlineReplyHr: "Odmah! Evo računa. Nadam se da je sve bilo ukusno.",
      },
    ],
    suggestedHints: [
      {
        goalId: "g1",
        it: "Buonasera, avremmo bisogno di un tavolo per due fuori.",
        hr: "Dobra večer, trebao bi nam stol za dvoje vani.",
      },
      {
        goalId: "g2",
        it: "Scusi, questo piatto è piccante? Avete opzioni vegetariane?",
        hr: "Oprostite, je li ovo jelo ljuto? Imate li vegetarijanske opcije?",
      },
      {
        goalId: "g3",
        it: "Ci può portare il conto, per favore?",
        hr: "Možete li nam donijeti račun, molim?",
      },
    ],
    keyPhrases: [
      {
        lemma: "tavolo",
        frontItalian: "Vorrei un tavolo per due fuori.",
        backCroatian: "Želio/la bih stol za dvoje vani.",
        grammarTag: "Restoran (A2)",
      },
      {
        lemma: "conto",
        frontItalian: "Ci può portare il conto, per favore?",
        backCroatian: "Možete li nam donijeti račun, molim?",
        grammarTag: "Uljudni zahtjev (A2)",
      },
    ],
  },
  {
    id: "a2-checkin-appartamento",
    level: "A2",
    title: "Check-in u apartmanu",
    location: "Centro Storico, Firenca",
    characterName: "Chiara",
    characterRole: "Vlasnica",
    openingLineIt: "Ciao, benvenuti a Firenze! Ecco le chiavi dell'appartamento.",
    openingLineHr: "Bok, dobrodošli u Firencu! Evo ključeva apartmana.",
    closingLineIt: "Buona permanenza! Scrivetemi pure se avete bisogno.",
    closingLineHr: "Ugodan boravak! Slobodno mi pišite ako što trebate.",
    goals: [
      {
        id: "g1",
        label: "Reci da imaš rezervaciju",
        keywords: ["prenotazione", "prenotato", "riservato", "nome", "appartamento"],
        samplePhrases: [
          "Grazie! Ho una prenotazione a mio nome",
          "Abbiamo prenotato per tre notti",
        ],
        offlineReplyIt: "Perfetto, ho già registrato la vostra prenotazione!",
        offlineReplyHr: "Savršeno, već sam zabilježila vašu rezervaciju!",
      },
      {
        id: "g2",
        label: "Pitaj za lozinku za Wi-Fi",
        keywords: ["wifi", "wi-fi", "password", "internet", "rete", "chiave"],
        samplePhrases: [
          "Qual è la password del Wi-Fi?",
          "Mi può dare la password per il Wi-Fi?",
        ],
        offlineReplyIt: "La password del Wi-Fi è scritta sul tavolo, è Firenze2026!",
        offlineReplyHr: "Lozinka za Wi-Fi piše na stolu, glasi Firenze2026!",
      },
      {
        goalId: "g3",
        id: "g3",
        label: "Pitaj za preporuku obližnjeg restorana",
        keywords: ["ristorante", "mangiare", "consigliare", "consiglio", "vicino", "trattoria", "cena"],
        samplePhrases: [
          "Può consigliarci un buon ristorante qui vicino?",
          "Dove possiamo mangiare stasera?",
        ],
        offlineReplyIt: "Vi consiglio la Trattoria Sostanza a due minuti a piedi, è fantastica!",
        offlineReplyHr: "Preporučujem vam Trattoriju Sostanza na dvije minute hoda, fantastična je!",
      } as VoiceMissionGoal & { goalId?: string },
    ],
    suggestedHints: [
      {
        goalId: "g1",
        it: "Grazie! Ho una prenotazione per questo weekend.",
        hr: "Hvala! Imam rezervaciju za ovaj vikend.",
      },
      {
        goalId: "g2",
        it: "Scusi, qual è la password del Wi-Fi?",
        hr: "Oprostite, koja je lozinka za Wi-Fi?",
      },
      {
        goalId: "g3",
        it: "Ci può consigliare un buon ristorante qui vicino?",
        hr: "Možete li nam preporučiti dobar restoran ovdje u blizini?",
      },
    ],
    keyPhrases: [
      {
        lemma: "prenotazione",
        frontItalian: "Ho una prenotazione a mio nome.",
        backCroatian: "Imam rezervaciju na svoje ime.",
        grammarTag: "Smještaj (A2)",
      },
      {
        lemma: "consigliare",
        frontItalian: "Ci può consigliare un ristorante qui vicino?",
        backCroatian: "Možete li nam preporučiti restoran u blizini?",
        grammarTag: "Preporuke (A2)",
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // B1
  // ---------------------------------------------------------------------------
  {
    id: "b1-farmacia",
    level: "B1",
    title: "U talijanskoj ljekarni",
    location: "Farmacia Centrale, Torino",
    characterName: "Dott. Conti",
    characterRole: "Ljekarnik",
    openingLineIt: "Buongiorno, mi dica pure. Come posso aiutarla oggi?",
    openingLineHr: "Dobar dan, recite slobodno. Kako Vam mogu pomoći danas?",
    closingLineIt: "Si riguardi e beva molta acqua. Buona guarigione!",
    closingLineHr: "Čuvajte se i pijte puno vode. Brz oporavak!",
    goals: [
      {
        id: "g1",
        label: "Opiši blagu glavobolju ili prehladu",
        keywords: ["mal", "testa", "raffreddore", "febbre", "gola", "sintomi", "male", "dolore"],
        samplePhrases: [
          "Ho un po' di mal di testa e il raffreddore da ieri",
          "Mi fa male la testa e ho la gola infiammata",
        ],
        offlineReplyIt: "Capisco, per un raffreddore leggero e mal di testa le consiglio queste compresse.",
        offlineReplyHr: "Razumijem, za blagu prehladu i glavobolju preporučujem vam ove tablete.",
      },
      {
        id: "g2",
        label: "Pitaj kako se lijek uzima",
        keywords: ["come", "prende", "prendere", "volte", "giorno", "pasti", "dose", "quanto"],
        samplePhrases: [
          "Come si prende questa medicina?",
          "Quante volte al giorno devo prenderla?",
        ],
        offlineReplyIt: "Ne prenda una compressa ogni otto ore, preferibilmente dopo i pasti.",
        offlineReplyHr: "Uzmite jednu tabletu svakih osam sati, po mogućnosti nakon jela.",
      },
      {
        id: "g3",
        label: "Provjeri treba li recept",
        keywords: ["ricetta", "serve", "bisogno", "medico", "prescrizione"],
        samplePhrases: [
          "Serve la ricetta medica?",
          "Ho bisogno della ricetta per questo farmaco?",
        ],
        offlineReplyIt: "No, non serve la ricetta, è un farmaco da banco.",
        offlineReplyHr: "Ne, nije potreban recept, to je lijek bez recepta.",
      },
    ],
    suggestedHints: [
      {
        goalId: "g1",
        it: "Buongiorno, da ieri ho un leggero mal di testa e un po' di raffreddore.",
        hr: "Dobar dan, od jučer imam blagu glavobolju i malo prehlade.",
      },
      {
        goalId: "g2",
        it: "Come devo prendere questo farmaco e quante volte al giorno?",
        hr: "Kako trebam uzimati ovaj lijek i koliko puta dnevno?",
      },
      {
        goalId: "g3",
        it: "Mi scusi, serve la ricetta medica per comprarlo?",
        hr: "Oprostite, treba li liječnički recept za kupnju?",
      },
    ],
    keyPhrases: [
      {
        lemma: "mal di testa",
        frontItalian: "Ho un leggero mal di testa da ieri.",
        backCroatian: "Imam blagu glavobolju od jučer.",
        grammarTag: "Zdravlje (B1)",
      },
      {
        lemma: "ricetta",
        frontItalian: "Serve la ricetta medica?",
        backCroatian: "Treba li liječnički recept?",
        grammarTag: "Ljekarna (B1)",
      },
    ],
  },
  {
    id: "b1-milano-amico",
    level: "B1",
    title: "Dogovor s prijateljem u Milanu",
    location: "Navigli, Milano",
    characterName: "Luca",
    characterRole: "Prijatelj Luca",
    openingLineIt: "Ehi! Sono già arrivato in piazza. Dove sei finito?",
    openingLineHr: "Hej! Već sam stigao na trg. Gdje si nestao?",
    closingLineIt: "Va benissimo, ci vediamo lì tra poco!",
    closingLineHr: "Odlično, vidimo se tamo uskoro!",
    goals: [
      {
        id: "g1",
        label: "Ispričaj se što kasniš 15 minuta",
        keywords: ["scusa", "scusami", "dispiace", "ritardo", "tardi", "quindici", "minuti"],
        samplePhrases: [
          "Scusami tanto, sono in ritardo di quindici minuti!",
          "Mi dispiace, arrivo tra quindici minuti per il traffico",
        ],
        offlineReplyIt: "Tranquillo, nessun problema! Il traffico a Milano è sempre pazzesco.",
        offlineReplyHr: "Samo polako, nema problema! Promet u Milanu je uvijek lud.",
      },
      {
        id: "g2",
        label: "Predloži novo mjesto sastanka",
        keywords: ["vediamo", "troviamo", "incontriamo", "bar", "vicino", "meglio", "proposta", "davanti"],
        samplePhrases: [
          "Ci vediamo davanti al bar sui Navigli invece che in piazza?",
          "Che ne dici di trovarci vicino alla metro?",
        ],
        offlineReplyIt: "Ottima idea! Al bar sui Navigli c'è anche meno vento.",
        offlineReplyHr: "Odlična ideja! U baru na Navigliju je i manje vjetra.",
      },
      {
        id: "g3",
        label: "Pitaj kako mu je prošao dan",
        keywords: ["com'è", "andata", "giornata", "giorno", "passato", "fatto", "oggi"],
        samplePhrases: [
          "Com'è andata la tua giornata oggi?",
          "Come hai passato la giornata?",
        ],
        offlineReplyIt: "Abbastanza bene, ho finito un progetto al lavoro e ora ho proprio voglia di rilassarmi!",
        offlineReplyHr: "Prilično dobro, završio sam projekt na poslu i sad se baš želim opustiti!",
      },
    ],
    suggestedHints: [
      {
        goalId: "g1",
        it: "Scusami davvero, sono in ritardo di circa quindici minuti!",
        hr: "Stvarno oprosti, kasnim oko petnaest minuta!",
      },
      {
        goalId: "g2",
        it: "Che ne dici se ci vediamo direttamente al bar sul canale?",
        hr: "Što kažeš da se nađemo izravno u kafiću uz kanal?",
      },
      {
        goalId: "g3",
        it: "A proposito, com'è andata la tua giornata oggi?",
        hr: "Usput, kako ti je prošao današnji dan?",
      },
    ],
    keyPhrases: [
      {
        lemma: "essere in ritardo",
        frontItalian: "Scusami, sono in ritardo di quindici minuti.",
        backCroatian: "Oprosti, kasnim petnaest minuta.",
        grammarTag: "Svakodnevni izraz (B1)",
      },
      {
        lemma: "che ne dici",
        frontItalian: "Che ne dici se ci vediamo al bar?",
        backCroatian: "Što kažeš da se nađemo u kafiću?",
        grammarTag: "Prijedlog (B1)",
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // B2
  // ---------------------------------------------------------------------------
  {
    id: "b2-volo-ritardo",
    level: "B2",
    title: "Kašnjenje leta / zamjena rezervacije",
    location: "Aeroporto Fiumicino, Rim",
    characterName: "Elena",
    characterRole: "Agentica",
    openingLineIt: "Buongiorno, sportello assistenza voli. Mi dica pure qual è il problema.",
    openingLineHr: "Dobar dan, šalter za pomoć putnicima. Recite slobodno u čemu je problem.",
    closingLineIt: "Ho aggiornato la sua prenotazione e le ho stampato il voucher. Ci scusiamo per il disagio.",
    closingLineHr: "Ažurirala sam Vašu rezervaciju i ispisala vaučer. Ispričavamo se zbog neugodnosti.",
    goals: [
      {
        id: "g1",
        label: "Objasni problem s kašnjenjem",
        keywords: ["volo", "ritardo", "cancellato", "coincidenza", "perso", "problema", "ore"],
        samplePhrases: [
          "Il mio volo è in forte ritardo e rischio di perdere la coincidenza",
          "Ho un problema con il volo delle diciotto, è stato ritardato",
        ],
        offlineReplyIt: "Vedo qui a sistema che il volo ha oltre tre ore di ritardo. Controlliamo subito.",
        offlineReplyHr: "Vidim ovdje u sustavu da let kasni više od tri sata. Odmah ćemo provjeriti.",
      },
      {
        id: "g2",
        label: "Zatraži alternativnu opciju ili potvrdu",
        keywords: ["alternativa", "altro", "prossimo", "cambiare", "riprotezione", "conferma", "posto", "imbarco"],
        samplePhrases: [
          "Potrebbe spostarmi sul prossimo volo disponibile o darmi una conferma scritta?",
          "C'è un'opzione alternativa per arrivare stasera?",
        ],
        offlineReplyIt: "Posso inserirla sul volo delle venti e trenta con conferma immediata.",
        offlineReplyHr: "Mogu Vas prebaciti na let u dvadeset i trideset s trenutnom potvrdom.",
      },
      {
        id: "g3",
        label: "Pitaj za naknadu ili hotel",
        keywords: ["rimborso", "indennizzo", "compensazione", "hotel", "albergo", "buono", "pasto", "diritto"],
        samplePhrases: [
          "Ho diritto a un rimborso o a un voucher per l'hotel?",
          "Come funziona per la compensazione o la sistemazione in albergo?",
        ],
        offlineReplyIt: "Certamente, ha diritto sia al buono pasto che alla richiesta di compensazione.",
        offlineReplyHr: "Svakako, imate pravo i na bon za obrok i na zahtjev za naknadu.",
      },
    ],
    suggestedHints: [
      {
        goalId: "g1",
        it: "Il mio volo è in ritardo di tre ore e rischio di perdere la coincidenza.",
        hr: "Moj let kasni tri sata i riskiram da propustim presjedanje.",
      },
      {
        goalId: "g2",
        it: "Potrebbe prenotarmi su un volo alternativo e darmi una conferma scritta?",
        hr: "Biste li me mogli prebaciti na alternativni let i dati pisanu potvrdu?",
      },
      {
        goalId: "g3",
        it: "In questo caso ho diritto a una compensazione o a un hotel per stanotte?",
        hr: "Imam li u ovom slučaju pravo na naknadu ili hotel za večeras?",
      },
    ],
    keyPhrases: [
      {
        lemma: "coincidenza",
        frontItalian: "Rischio di perdere la coincidenza.",
        backCroatian: "Riskiram da propustim presjedanje.",
        grammarTag: "Putni problemi (B2)",
      },
      {
        lemma: "avere diritto",
        frontItalian: "Ho diritto a una compensazione?",
        backCroatian: "Imam li pravo na naknadu?",
        grammarTag: "Formalni zahtjev (B2)",
      },
    ],
  },
  {
    id: "b2-aperitivo-lavoro",
    level: "B2",
    title: "Živahni aperitivo razgovor",
    location: "Bar Brera, Milano",
    characterName: "Giulia",
    characterRole: "Kolegica Giulia",
    openingLineIt: "Finalmente un aperitivo! Secondo me lavorare sempre da casa fa perdere lo spirito di squadra, non trovi?",
    openingLineHr: "Napokon aperitivo! Po meni stalni rad od kuće uništava timski duh, ne misliš li tako?",
    closingLineIt: "Haha, hai ragione! Prendiamo un altro spritz e cambiamo proprio aria.",
    closingLineHr: "Haha, imaš pravo! Uzmimo još jedan spritz i promijenimo temu.",
    goals: [
      {
        id: "g1",
        label: "Podijeli mišljenje o radu na daljinu",
        keywords: ["lavoro", "remoto", "casa", "smart", "secondo", "penso", "credo", "opinione", "flessibile"],
        samplePhrases: [
          "Secondo me il lavoro da remoto aumenta la concentrazione e fa risparmiare tempo",
          "Penso che lavorare da casa offra un equilibrio migliore",
        ],
        offlineReplyIt: "È vero che si risparmia tempo sul traffico, però in ufficio le idee circolano più in fretta.",
        offlineReplyHr: "Istina je da se štedi vrijeme u prometu, ali u uredu ideje brže kruže.",
      },
      {
        id: "g2",
        label: "Kulturno se ne složi s jednim argumentom",
        keywords: ["d'accordo", "capisco", "però", "tuttavia", "dipende", "punto", "vista", "non credo", "parzialmente"],
        samplePhrases: [
          "Capisco il tuo punto di vista, però non sono del tutto d'accordo perché...",
          "Hai ragione su questo, ma dipende molto dall'organizzazione del team",
        ],
        offlineReplyIt: "Dai, su questo ti do ragione: se il team comunica bene, il modello ibrido vince!",
        offlineReplyHr: "Ajde, tu ti dajem za pravo: ako tim dobro komunicira, hibridni model pobjeđuje!",
      },
      {
        id: "g3",
        label: "Predloži drugu temu ili novu rundu",
        keywords: ["cambiamo", "tema", "parliamo", "altro", "giro", "ordinare", "spritz", "bere", "vacanze", "weekend"],
        samplePhrases: [
          "Cambiamo tema! Ordiniamo un altro giro intanto?",
          "Lasciamo stare il lavoro: che programmi hai per il weekend?",
        ],
        offlineReplyIt: "Assolutamente sì! Un altro giro e raccontami del tuo prossimo viaggio.",
        offlineReplyHr: "Apsolutno da! Još jedna runda i pričaj mi o svom sljedećem putovanju.",
      },
    ],
    suggestedHints: [
      {
        goalId: "g1",
        it: "Secondo me il lavoro da remoto migliora l'equilibrio tra vita e lavoro.",
        hr: "Po mom mišljenju rad na daljinu poboljšava ravnotežu posla i života.",
      },
      {
        goalId: "g2",
        it: "Capisco il tuo punto di vista, però non sono del tutto d'accordo.",
        hr: "Razumijem tvoje gledište, ali se ne slažem u potpunosti.",
      },
      {
        goalId: "g3",
        it: "Basta parlare di lavoro! Ordiniamo un altro giro?",
        hr: "Dosta priče o poslu! Hoćemo li naručiti još jednu rundu?",
      },
    ],
    keyPhrases: [
      {
        lemma: "punto di vista",
        frontItalian: "Capisco il tuo punto di vista, però...",
        backCroatian: "Razumijem tvoje gledište, ali...",
        grammarTag: "Argumentacija (B2)",
      },
      {
        lemma: "essere d'accordo",
        frontItalian: "Non sono del tutto d'accordo.",
        backCroatian: "Ne slažem se u potpunosti.",
        grammarTag: "Rasprava (B2)",
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // C1
  // ---------------------------------------------------------------------------
  {
    id: "c1-bologna-pregovori",
    level: "C1",
    title: "Poslovni pregovor u Bologni",
    location: "Poslovna komora, Bologna",
    characterName: "Dott.ssa Conti",
    characterRole: "Pregovaračica",
    openingLineIt:
      "Buongiorno. Avendo esaminato la vostra proposta, temo che la scadenza fissata sia difficilmente sostenibile.",
    openingLineHr:
      "Dobar dan. Budući da smo pregledali vaš prijedlog, bojim se da je postavljeni rok teško održiv.",
    closingLineIt:
      "Ottimo compromesso. Provvederemo subito alla stesura definitiva dell'accordo.",
    closingLineHr:
      "Odličan kompromis. Odmah ćemo pristupiti izradi konačnog nacrta sporazuma.",
    goals: [
      {
        id: "g1",
        label: "Diplomatski se ne složi i obrazloži rizik odgode",
        keywords: ["dissentire", "riserva", "tuttavia", "ciononostante", "compromettere", "rischio", "qualora"],
        samplePhrases: [
          "Mi permetto di dissentire: qualora rinviassimo la consegna, rischieremmo di compromettere il progetto",
          "Capisco il suo punto di vista, tuttavia avrei qualche riserva su un rinvio",
        ],
        offlineReplyIt:
          "Capisco le sue perplessità; ciononostante, senza un margine tecnico rischiamo errori nei collaudi.",
        offlineReplyHr:
          "Razumijem vaše nedoumice; unatoč tome, bez tehničkog prostora riskiramo pogreške u testiranjima.",
      },
      {
        id: "g2",
        label: "Predloži konkretan kompromis ublažavanjem (tutt'al più)",
        keywords: ["tutt'al più", "tuttalpiu", "compromesso", "giorni", "settimana", "potremmo", "concedere"],
        samplePhrases: [
          "Tutt'al più potremmo concedere dieci giorni per la verifica finale",
          "Potremmo trovare un compromesso concedendo una settimana in più",
        ],
        offlineReplyIt:
          "Dieci giorni potrebbero bastare, a patto che il team tecnico riceva subito le specifiche.",
        offlineReplyHr:
          "Deset dana bi moglo biti dovoljno, pod uvjetom da tehnički tim odmah dobije specifikacije.",
      },
      {
        id: "g3",
        label: "Zaključi dogovor koristeći nominalizaciju ili pasiv s andare",
        keywords: ["formalizzato", "formalizzare", "va", "attuazione", "stesura", "capo", "intesa"],
        samplePhrases: [
          "L'intesa va formalizzata entro domani per venirne a capo",
          "Possiamo procedere alla formalizzazione dell'accordo entro domani",
        ],
        offlineReplyIt:
          "Perfetto, procediamo allora alla formalizzazione entro domani mattina.",
        offlineReplyHr:
          "Savršeno, pristupimo onda formalizaciji do sutra ujutro.",
      },
    ],
    suggestedHints: [
      {
        goalId: "g1",
        it: "Capisco il suo punto di vista; tuttavia, qualora rinviassimo la consegna, rischieremmo di compromettere il progetto.",
        hr: "Razumijem vaše gledište; međutim, ukoliko bismo odgodili isporuku, riskirali bismo ugroziti projekt.",
      },
      {
        goalId: "g2",
        it: "Tutt'al più potremmo concedere dieci giorni per la verifica finale.",
        hr: "U krajnjem slučaju mogli bismo odobriti deset dana za završnu provjeru.",
      },
      {
        goalId: "g3",
        it: "L'accordo va formalizzato entro domani per venirne a capo.",
        hr: "Sporazum treba formalizirati do sutra kako bismo to riješili.",
      },
    ],
    keyPhrases: [
      {
        lemma: "ciononostante",
        frontItalian: "Ciononostante, ritengo opportuno procedere.",
        backCroatian: "Unatoč tome, smatram uputnim nastaviti.",
        grammarTag: "Visoki poslovni stil (C1)",
      },
      {
        lemma: "venire a capo",
        frontItalian: "Siamo riusciti a venirne a capo.",
        backCroatian: "Uspjeli smo to riješiti / stati tome na kraj.",
        grammarTag: "Idiom (C1)",
      },
    ],
  },
  {
    id: "c1-napulj-debata",
    level: "C1",
    title: "Kulturna debata u Napulju",
    location: "Caffè Letterario, Napulj",
    characterName: "Chiara",
    characterRole: "Filmska kritičarka",
    openingLineIt:
      "Allora, che te ne pare del film? La critica lo avrebbe accolto con parecchio scetticismo!",
    openingLineHr:
      "Dakle, što misliš o filmu? Kritika ga je navodno dočekala s priličnom dozom skepticizma!",
    closingLineIt:
      "Hai perfettamente ragione: è proprio nelle sfumature che si riconosce un'opera autentica!",
    closingLineHr:
      "Potpuno si u pravu: upravo se u nijansama prepoznaje autentično djelo!",
    goals: [
      {
        id: "g1",
        label: "Osvrni se na film koristeći 'il che' ili dislokaciju",
        keywords: ["il che", "film", "l'ho", "lho", "sfumatura", "retorica", "eppure"],
        samplePhrases: [
          "Quel film l'ho trovato lucido, il che lo rende molto autentico",
          "Evita la retorica facile, il che mi ha colpito molto",
        ],
        offlineReplyIt:
          "Vero! E pensare che il regista scelse quel finale solo all'ultimo momento.",
        offlineReplyHr:
          "Istina! I zamisli da je redatelj odabrao taj kraj tek u posljednjem trenutku.",
      },
      {
        id: "g2",
        label: "Upotrijebi passato remoto ili mješoviti pogodbeni oblik",
        keywords: ["scelse", "scrisse", "nacque", "decise", "avessi", "fossi", "sarei"],
        samplePhrases: [
          "Quando scrisse la sceneggiatura, scelse una strada coraggiosa",
          "Se avessi diretto io il film, oggi non cambierei una virgola",
        ],
        offlineReplyIt:
          "Concordo pienamente! Anche la colonna sonora nacque da un'intuizione geniale.",
        offlineReplyHr:
          "Potpuno se slažem! I filmska glazba nastala je iz genijalne intuicije.",
      },
      {
        id: "g3",
        label: "Ubaci živi kolokvijalni idiom ili pronominalni glagol",
        keywords: ["cavata", "cavarsela", "prendertela", "prendersela", "lasciano", "tempo", "alla grande"],
        samplePhrases: [
          "Certi commenti lasciano il tempo che trovano; la troupe se l'è cavata alla grande",
          "Non bisogna prendersela per le critiche superficiali",
        ],
        offlineReplyIt:
          "Hai proprio ragione, se la sono cavata benissimo nonostante tutto!",
        offlineReplyHr:
          "Potpuno si u pravu, sjajno su se snašli unatoč svemu!",
      },
    ],
    suggestedHints: [
      {
        goalId: "g1",
        it: "Quel film l'ho trovato molto lucido, il che lo rende davvero autentico.",
        hr: "Taj mi se film činio vrlo pronicljivim, što ga čini doista autentičnim.",
      },
      {
        goalId: "g2",
        it: "Quando il regista scrisse la scena finale, scelse una soluzione coraggiosa.",
        hr: "Kad je redatelj napisao završnu scenu, odabrao je hrabro rješenje.",
      },
      {
        goalId: "g3",
        it: "Certi commenti lasciano il tempo che trovano: la troupe se l'è cavata alla grande!",
        hr: "Neki komentari nemaju težinu: ekipa se sjajno snašla!",
      },
    ],
    keyPhrases: [
      {
        lemma: "cavarsela",
        frontItalian: "Nonostante le difficoltà, se l'è cavata alla grande.",
        backCroatian: "Unatoč poteškoćama, sjajno se snašao/la.",
        grammarTag: "Pronominalni glagol (C1)",
      },
      {
        lemma: "lasciare il tempo che trova",
        frontItalian: "Quella critica lascia il tempo che trova.",
        backCroatian: "Ta kritika nema stvarnu težinu.",
        grammarTag: "Idiom (C1)",
      },
    ],
  },
];

export function getVoiceMissionById(id: string): VoiceMission | undefined {
  return VOICE_MISSIONS.find((m) => m.id === id);
}

// ---------------------------------------------------------------------------
// Local completion persistence
// ---------------------------------------------------------------------------

const COMPLETED_MISSIONS_KEY = "italiano-voice-missions-completed-v1";

export function readCompletedMissionIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(COMPLETED_MISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function markMissionCompleted(missionId: string): string[] {
  if (typeof window === "undefined") return [];
  const current = readCompletedMissionIds();
  if (current.includes(missionId)) return current;
  const next = [...current, missionId];
  try {
    window.localStorage.setItem(COMPLETED_MISSIONS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

// ---------------------------------------------------------------------------
// Resilient Offline / Local Turn Evaluator
// ---------------------------------------------------------------------------

export interface RoleplayTurnResponse {
  replyIt: string;
  replyHr: string;
  newlyCompletedGoalIds: string[];
  microFeedbackHr: string | null;
  suggestedNextReplyIt: string;
  suggestedNextReplyHr: string;
  isOfflineFallback?: boolean;
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function evaluateMissionTurnLocally(
  mission: VoiceMission,
  completedGoalIds: readonly string[],
  userMessage: string
): RoleplayTurnResponse {
  const normUser = normalizeForMatch(userMessage);
  const words = new Set(normUser.split(" ").filter(Boolean));

  const newlyCompletedGoalIds: string[] = [];

  for (const goal of mission.goals) {
    if (completedGoalIds.includes(goal.id)) continue;

    // 1. Keyword match (at least 1 strong keyword hit, or 2+ chars overlap)
    const keywordMatch = goal.keywords.some((kw) => {
      const normKw = normalizeForMatch(kw);
      return words.has(normKw) || normUser.includes(normKw);
    });

    // 2. Fuzzy phrase match via gradeItalianAnswer
    const phraseMatch = goal.samplePhrases.some((sample) => {
      const res = gradeItalianAnswer(userMessage, sample, { mode: "speech" });
      return res.isCorrect || res.score >= 0.45;
    });

    if (keywordMatch || phraseMatch) {
      newlyCompletedGoalIds.push(goal.id);
    }
  }

  // Determine the next remaining goal after this turn
  const allCompletedAfter = new Set([
    ...completedGoalIds,
    ...newlyCompletedGoalIds,
  ]);
  const remainingGoals = mission.goals.filter(
    (g) => !allCompletedAfter.has(g.id)
  );
  const nextGoal = remainingGoals[0];
  const nextHint =
    mission.suggestedHints.find((h) => h.goalId === nextGoal?.id) ??
    mission.suggestedHints[mission.suggestedHints.length - 1]!;

  // Pick character reply
  let replyIt: string;
  let replyHr: string;

  if (remainingGoals.length === 0) {
    replyIt = mission.closingLineIt;
    replyHr = mission.closingLineHr;
  } else if (newlyCompletedGoalIds.length > 0) {
    const fulfilledGoal = mission.goals.find(
      (g) => g.id === newlyCompletedGoalIds[0]
    );
    replyIt = fulfilledGoal?.offlineReplyIt ?? mission.openingLineIt;
    replyHr = fulfilledGoal?.offlineReplyHr ?? mission.openingLineHr;
  } else {
    replyIt =
      mission.level === "A1"
        ? "Mi scusi, può ripetere per favore?"
        : "Mi scusi, non ho capito bene. Può spiegare di nuovo?";
    replyHr =
      mission.level === "A1"
        ? "Oprostite, možete li ponoviti molim?"
        : "Oprostite, nisam dobro razumio/la. Možete li objasniti ponovno?";
  }

  const microFeedbackHr =
    newlyCompletedGoalIds.length === 0 && nextHint
      ? `Pokušaj usmjeriti odgovor na sljedeći cilj, npr.: "${nextHint.it}"`
      : null;

  return {
    replyIt,
    replyHr,
    newlyCompletedGoalIds,
    microFeedbackHr,
    suggestedNextReplyIt: nextHint.it,
    suggestedNextReplyHr: nextHint.hr,
    isOfflineFallback: true,
  };
}
