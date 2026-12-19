export type TravelCategoryId =
  | "restoran"
  | "promet"
  | "smjestaj"
  | "ljekarna"
  | "kupovina";

export interface TravelCategoryMeta {
  id: TravelCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface TravelPhrase {
  id: string;
  category: TravelCategoryId;
  croatian: string;
  italian: string;
  phoneticHint: string;
  usageNote?: string;
}

export const TRAVEL_CATEGORIES: readonly TravelCategoryMeta[] = [
  {
    id: "restoran",
    label: "Restoran & Kafić",
    shortLabel: "Restoran",
    description: "Rezervacije, alergije, naručivanje, račun i kava za šankom.",
  },
  {
    id: "promet",
    label: "Vlak, Auto & Cestarina",
    shortLabel: "Promet",
    description: "Peroni, poništavanje karte, ZTL zone, benzinska i autocesta.",
  },
  {
    id: "smjestaj",
    label: "Smještaj & Check-in",
    shortLabel: "Smještaj",
    description: "Ključevi, Wi-Fi, kasni odlazak, prtljaga i kvarovi u sobi.",
  },
  {
    id: "ljekarna",
    label: "Ljekarna & Hitno",
    shortLabel: "Ljekarna",
    description: "Glavobolja, temperatura, flasteri, alergije i izgubljeni dokumenti.",
  },
  {
    id: "kupovina",
    label: "Kupovina & U gradu",
    shortLabel: "Kupovina",
    description: "Veličine, isprobavanje, račun, snalaženje i ljubazni upiti.",
  },
] as const;

export const TRAVEL_PHRASES: readonly TravelPhrase[] = [
  // 1. Restoran & Kafić (13 phrases)
  {
    id: "rest-01",
    category: "restoran",
    croatian: "Imate li stol za dvoje?",
    italian: "Avete un tavolo per due?",
    phoneticHint: "a-VE-te un TA-vo-lo per DU-e",
  },
  {
    id: "rest-02",
    category: "restoran",
    croatian: "Imam rezervaciju na ime…",
    italian: "Ho una prenotazione a nome…",
    phoneticHint: "o u-na pre-no-ta-CJO-ne a NO-me",
  },
  {
    id: "rest-03",
    category: "restoran",
    croatian: "Imate li nešto bez glutena?",
    italian: "Avete qualcosa senza glutine?",
    phoneticHint: "a-VE-te kval-KO-za SEN-ca GLU-ti-ne",
    usageNote: "U Italiji su restorani vrlo dobro upoznati s celijakijom (AIC certifikat).",
  },
  {
    id: "rest-04",
    category: "restoran",
    croatian: "Alergičan/na sam na orašaste plodove / mliječne proizvode.",
    italian: "Sono allergico alla frutta a guscio / ai latticini.",
    phoneticHint: "SO-no al-LER-dži-ko al-la FRUT-ta a GU-šo / aj lat-ti-ČI-ni",
    usageNote: "Ženski rod: allergica (al-LER-dži-ka).",
  },
  {
    id: "rest-05",
    category: "restoran",
    croatian: "Što nam preporučujete danas?",
    italian: "Che cosa ci consiglia oggi?",
    phoneticHint: "ke KO-za či kon-SI-lja OD-dži",
  },
  {
    id: "rest-06",
    category: "restoran",
    croatian: "Molim jednu negaziranu i jednu gaziranu vodu.",
    italian: "Una bottiglia d'acqua naturale e una frizzante, per favore.",
    phoneticHint: "U-na bot-TI-lja DAK-va na-tu-RA-le e U-na fri-CAN-te",
  },
  {
    id: "rest-07",
    category: "restoran",
    croatian: "Uzeo/la bih ovo jelo, molim.",
    italian: "Vorrei prendere questo piatto, per favore.",
    phoneticHint: "vor-REJ PREN-de-re KVE-sto PJAT-to",
  },
  {
    id: "rest-08",
    category: "restoran",
    croatian: "Jedan espresso za šankom, molim.",
    italian: "Un caffè al banco, per favore.",
    phoneticHint: "un kaf-FE al BAN-ko, per fa-VO-re",
    usageNote: "Kava za šankom (al banco) često je dvostruko jeftinija nego za stolom (al tavolo).",
  },
  {
    id: "rest-09",
    category: "restoran",
    croatian: "Je li usluga (coperto) uključena u cijenu?",
    italian: "Il coperto è incluso nel prezzo?",
    phoneticHint: "il ko-PER-to e in-KLU-zo nel PRE-co",
  },
  {
    id: "rest-10",
    category: "restoran",
    croatian: "Možemo li dobiti još malo kruha / maslinova ulja?",
    italian: "Possiamo avere ancora un po' di pane / olio d'oliva?",
    phoneticHint: "pos-SJA-mo a-VE-re an-KO-ra un po di PA-ne / O-ljo do-LI-va",
  },
  {
    id: "rest-11",
    category: "restoran",
    croatian: "Račun, molim.",
    italian: "Il conto, per favore.",
    phoneticHint: "il KON-to, per fa-VO-re",
  },
  {
    id: "rest-12",
    category: "restoran",
    croatian: "Mogu li platiti karticom?",
    italian: "Posso pagare con la carta?",
    phoneticHint: "POS-so pa-GA-re kon la KAR-ta",
  },
  {
    id: "rest-13",
    category: "restoran",
    croatian: "Možemo li platiti odvojeno?",
    italian: "Possiamo fare conti separati?",
    phoneticHint: "pos-SJA-mo FA-re KON-ti se-pa-RA-ti",
  },

  // 2. Vlak, Auto & Cestarina (13 phrases)
  {
    id: "prom-01",
    category: "promet",
    croatian: "S kojeg perona polazi vlak za…?",
    italian: "Da quale binario parte il treno per…?",
    phoneticHint: "da KVA-le bi-NA-rjo PAR-te il TRE-no per",
  },
  {
    id: "prom-02",
    category: "promet",
    croatian: "Moram li poništiti ovu kartu prije ulaska?",
    italian: "Devo convalidare questo biglietto prima di salire?",
    phoneticHint: "DE-vo kon-va-li-DA-re KVE-sto bi-LJET-to",
    usageNote: "Regionalne papirnate karte obavezno poništite na zelenim/sivim aparatima na peronu!",
  },
  {
    id: "prom-03",
    category: "promet",
    croatian: "Propustio/la sam vlak. Mogu li uzeti sljedeći?",
    italian: "Ho perso il treno. Posso prendere il prossimo?",
    phoneticHint: "o PER-so il TRE-no. POS-so PREN-de-re il PROS-si-mo",
  },
  {
    id: "prom-04",
    category: "promet",
    croatian: "Ima li vlak kašnjenje?",
    italian: "Il treno ha ritardo?",
    phoneticHint: "il TRE-no a ri-TAR-do",
  },
  {
    id: "prom-05",
    category: "promet",
    croatian: "Jednu povratnu kartu za…, molim.",
    italian: "Un biglietto di andata e ritorno per…, per favore.",
    phoneticHint: "un bi-LJET-to di an-DA-ta e ri-TOR-no per",
  },
  {
    id: "prom-06",
    category: "promet",
    croatian: "Je li ovo mjesto slobodno?",
    italian: "È libero questo posto?",
    phoneticHint: "e LI-be-ro KVE-sto PO-sto",
  },
  {
    id: "prom-07",
    category: "promet",
    croatian: "Smijem li ovdje parkirati? Je li ovo ZTL zona?",
    italian: "Posso parcheggiare qui? È una zona ZTL?",
    phoneticHint: "POS-so par-ked-DŽA-re kvi? e U-na DZO-na dze-ta-EL-le",
    usageNote: "ZTL (Zona a Traffico Limitato) kamere automatski šalju kazne bez zaustavljanja.",
  },
  {
    id: "prom-08",
    category: "promet",
    croatian: "Gdje je najbliža garaža / parkiralište?",
    italian: "Dov'è il parcheggio più vicino?",
    phoneticHint: "do-VE il par-KED-džo pju vi-ČI-no",
  },
  {
    id: "prom-09",
    category: "promet",
    croatian: "Molim puni spremnik benzina / dizela (samoposluga ili s posluživanjem).",
    italian: "Il pieno di benzina / diesel, per favore (self o servito).",
    phoneticHint: "il PJE-no di ben-DZI-na / DI-zel (self o ser-VI-to)",
    usageNote: "'Servito' na benzinskoj može biti 15–25 centi skuplje po litri od 'Self'.",
  },
  {
    id: "prom-10",
    category: "promet",
    croatian: "Gdje plaćam cestarinu? Ne radi mi kartica na naplatnoj kućici.",
    italian: "Dove pago il pedaggio? La carta non funziona al casello.",
    phoneticHint: "DO-ve PA-go il pe-DAD-džo? al ka-ZEL-lo",
    usageNote: "Izbjegavajte žute trake 'Telepass' ako nemate uređaj; birajte bijele trake s karticom/gotovinom.",
  },
  {
    id: "prom-11",
    category: "promet",
    croatian: "Koliko košta parkiranje po satu?",
    italian: "Quanto costa il parcheggio all'ora?",
    phoneticHint: "KVAN-to KO-sta il par-KED-džo al-LO-ra",
    usageNote: "Plave crte = naplata, bijele = besplatno (pazite na vremensko ograničenje), žute = rezervirano.",
  },
  {
    id: "prom-12",
    category: "promet",
    croatian: "Staje li ovaj autobus kod centra / kolodvora?",
    italian: "Questo autobus ferma vicino al centro / alla stazione?",
    phoneticHint: "KVE-sto AU-to-bus FER-ma vi-ČI-no al ČEN-tro / al-la sta-CJO-ne",
  },
  {
    id: "prom-13",
    category: "promet",
    croatian: "Možete li pozvati taksi?",
    italian: "Può chiamare un taxi, per favore?",
    phoneticHint: "pwo kja-MA-re un TAK-si",
  },

  // 3. Smještaj & Check-in (13 phrases)
  {
    id: "smje-01",
    category: "smjestaj",
    croatian: "Imam rezervaciju i želio/željela bih se prijaviti.",
    italian: "Ho una prenotazione e vorrei fare il check-in.",
    phoneticHint: "o u-na pre-no-ta-CJO-ne e vor-REJ FA-re il ček-IN",
  },
  {
    id: "smje-02",
    category: "smjestaj",
    croatian: "Koji je Wi-Fi naziv i lozinka?",
    italian: "Qual è la rete Wi-Fi e la password?",
    phoneticHint: "kval E la RE-te vaj-FAJ e la PAS-vord",
  },
  {
    id: "smje-03",
    category: "smjestaj",
    croatian: "Mogu li ostaviti prtljagu ovdje do polaska?",
    italian: "Posso lasciare i bagagli qui fino alla partenza?",
    phoneticHint: "POS-so la-ŠA-re i ba-GA-lji kvi FI-no al-la par-TEN-ca",
  },
  {
    id: "smje-04",
    category: "smjestaj",
    croatian: "Je li moguć kasni check-out?",
    italian: "È possibile fare il late check-out?",
    phoneticHint: "e pos-SI-bi-le FA-re il lejt ček-AUT",
  },
  {
    id: "smje-05",
    category: "smjestaj",
    croatian: "Klima uređaj / grijanje u sobi ne radi.",
    italian: "L'aria condizionata / il riscaldamento in camera non funziona.",
    phoneticHint: "LA-rja kon-di-cjo-NA-ta / il ri-skal-da-MEN-to non fun-CJO-na",
  },
  {
    id: "smje-06",
    category: "smjestaj",
    croatian: "Nema tople vode pod tušem.",
    italian: "Non c'è acqua calda nella doccia.",
    phoneticHint: "non če AK-va KAL-da NEL-la DOČ-ča",
  },
  {
    id: "smje-07",
    category: "smjestaj",
    croatian: "Ključ / kartica od sobe ne otvara vrata.",
    italian: "La chiave / la tessera della camera non apre la porta.",
    phoneticHint: "la KJA-ve / la TES-se-ra non A-pre la POR-ta",
  },
  {
    id: "smje-08",
    category: "smjestaj",
    croatian: "U koliko sati je doručak?",
    italian: "A che ora è la colazione?",
    phoneticHint: "a ke O-ra e la ko-la-CJO-ne",
  },
  {
    id: "smje-09",
    category: "smjestaj",
    croatian: "Možemo li dobiti još jedan ručnik / jastuk?",
    italian: "Possiamo avere un altro asciugamano / cuscino?",
    phoneticHint: "pos-SJA-mo a-VE-re un AL-tro a-šu-ga-MA-no / ku-ŠI-no",
  },
  {
    id: "smje-10",
    category: "smjestaj",
    croatian: "Kolika je boravišna pristojba?",
    italian: "Quant'è la tassa di soggiorno?",
    phoneticHint: "kvan-TE la TAS-sa di sod-DŽOR-no",
    usageNote: "Boravišna pristojba u Italiji se često plaća gotovinom na recepciji.",
  },
  {
    id: "smje-11",
    category: "smjestaj",
    croatian: "Imate li tišu sobu, dalje od ulice?",
    italian: "Avete una camera più silenziosa, lontana dalla strada?",
    phoneticHint: "a-VE-te U-na KA-me-ra pju si-len-CJO-za",
  },
  {
    id: "smje-12",
    category: "smjestaj",
    croatian: "Gdje mogu ostaviti ključ kad izlazim?",
    italian: "Dove devo lasciare la chiave quando esco?",
    phoneticHint: "DO-ve DE-vo la-ŠA-re la KJA-ve KVAN-do E-sko",
  },
  {
    id: "smje-13",
    category: "smjestaj",
    croatian: "Trebamo li iznijeti smeće ili razvrstati otpad?",
    italian: "Dobbiamo fare la raccolta differenziata?",
    phoneticHint: "dob-BJA-mo FA-re la rak-KOL-ta dif-fe-ren-CJA-ta",
  },

  // 4. Ljekarna & Hitno (13 phrases)
  {
    id: "ljek-01",
    category: "ljekarna",
    croatian: "Imate li nešto protiv glavobolje?",
    italian: "Avete qualcosa per il mal di testa?",
    phoneticHint: "a-VE-te kval-KO-za per il mal di TE-sta",
  },
  {
    id: "ljek-02",
    category: "ljekarna",
    croatian: "Imam temperaturu i grlobolju.",
    italian: "Ho la febbre e il mal di gola.",
    phoneticHint: "o la FEB-bre e il mal di GO-la",
  },
  {
    id: "ljek-03",
    category: "ljekarna",
    croatian: "Imate li lijek za alergiju bez recepta?",
    italian: "Avete un antistaminico senza ricetta?",
    phoneticHint: "a-VE-te un an-ti-sta-MI-ni-ko SEN-ca ri-ČET-ta",
  },
  {
    id: "ljek-04",
    category: "ljekarna",
    croatian: "Trebam flastere i dezinfekcijsko sredstvo.",
    italian: "Ho bisogno di cerotti e un disinfettante.",
    phoneticHint: "o bi-ZO-njo di če-ROT-ti e un di-zin-fet-TAN-te",
  },
  {
    id: "ljek-05",
    category: "ljekarna",
    croatian: "Boli me želudac / imam probavne smetnje.",
    italian: "Ho mal di stomaco / problemi di digestione.",
    phoneticHint: "o mal di STO-ma-ko / pro-BLE-mi di di-dže-STJO-ne",
  },
  {
    id: "ljek-06",
    category: "ljekarna",
    croatian: "Kako često trebam uzimati ovaj lijek?",
    italian: "Ogni quanto devo prendere questa medicina?",
    phoneticHint: "O-nji KVAN-to DE-vo PREN-de-re KVE-sta me-di-ČI-na",
  },
  {
    id: "ljek-07",
    category: "ljekarna",
    croatian: "Imate li kremu za opekline od sunca / ubod insekta?",
    italian: "Avete una crema per le scottature solari / punture d'insetto?",
    phoneticHint: "a-VE-te U-na KRE-ma per le skot-ta-TU-re / pun-TU-re",
  },
  {
    id: "ljek-08",
    category: "ljekarna",
    croatian: "Gdje je najbliža dežurna ljekarna?",
    italian: "Dov'è la farmacia di turno più vicina?",
    phoneticHint: "do-VE la far-ma-ČI-a di TUR-no pju vi-ČI-na",
    usageNote: "Svaka ljekarna na vratima ima izvješenu adresu najbliže dežurne (di turno).",
  },
  {
    id: "ljek-09",
    category: "ljekarna",
    croatian: "Izgubio/la sam novčanik / putovnicu.",
    italian: "Ho perso il portafoglio / il passaporto.",
    phoneticHint: "o PER-so il por-ta-FO-ljo / il pas-sa-POR-to",
  },
  {
    id: "ljek-10",
    category: "ljekarna",
    croatian: "Molim vas, pozovite hitnu pomoć / policiju (112).",
    italian: "Per favore, chiami un'ambulanza / la polizia.",
    phoneticHint: "per fa-VO-re, KJA-mi un-am-bu-LAN-ca / la po-li-CI-a",
    usageNote: "Jedinstveni europski broj za hitne službe u Italiji je 112.",
  },
  {
    id: "ljek-11",
    category: "ljekarna",
    croatian: "Gdje je najbliža bolnica / hitni prijem?",
    italian: "Dov'è il pronto soccorso più vicino?",
    phoneticHint: "do-VE il PRON-to sok-KOR-so pju vi-ČI-no",
  },
  {
    id: "ljek-12",
    category: "ljekarna",
    croatian: "Alergičan/na sam na penicilin.",
    italian: "Sono allergico alla penicillina.",
    phoneticHint: "SO-no al-LER-dži-ko al-la pe-ni-čil-LI-na",
  },
  {
    id: "ljek-13",
    category: "ljekarna",
    croatian: "Govori li netko engleski?",
    italian: "C'è qualcuno che parla inglese?",
    phoneticHint: "če kval-KU-no ke PAR-la in-GLE-ze",
  },

  // 5. Kupovina & U gradu (13 phrases)
  {
    id: "kup-01",
    category: "kupovina",
    croatian: "Oprostite, mogu li vas nešto pitati?",
    italian: "Mi scusi, posso farle una domanda?",
    phoneticHint: "mi SKU-zi, POS-so FAR-le U-na do-MAN-da",
  },
  {
    id: "kup-02",
    category: "kupovina",
    croatian: "Koliko ovo košta?",
    italian: "Quanto costa questo?",
    phoneticHint: "KVAN-to KO-sta KVE-sto",
  },
  {
    id: "kup-03",
    category: "kupovina",
    croatian: "Mogu li ovo isprobati? Gdje su kabine?",
    italian: "Posso provarlo? Dove sono i camerini?",
    phoneticHint: "POS-so pro-VAR-lo? DO-ve SO-no i ka-me-RI-ni",
  },
  {
    id: "kup-04",
    category: "kupovina",
    croatian: "Imate li veću / manju veličinu?",
    italian: "Avete una taglia più grande / più piccola?",
    phoneticHint: "a-VE-te U-na TA-lja pju GRAN-de / pju PIK-ko-la",
  },
  {
    id: "kup-05",
    category: "kupovina",
    croatian: "Samo razgledavam, hvala.",
    italian: "Sto solo guardando, grazie.",
    phoneticHint: "sto SO-lo gvar-DAN-do, GRA-cje",
  },
  {
    id: "kup-06",
    category: "kupovina",
    croatian: "Mogu li dobiti račun?",
    italian: "Posso avere lo scontrino?",
    phoneticHint: "POS-so a-VE-re lo skon-TRI-no",
  },
  {
    id: "kup-07",
    category: "kupovina",
    croatian: "Trebate li vrećicu? — Da / Ne, hvala, imam svoju.",
    italian: "Le serve una busta? — Sì / No grazie, ce l'ho.",
    phoneticHint: "le SER-ve U-na BU-sta? če LO",
  },
  {
    id: "kup-08",
    category: "kupovina",
    croatian: "Gdje je najbliži bankomat?",
    italian: "Dov'è il bancomat più vicino?",
    phoneticHint: "do-VE il BAN-ko-mat pju vi-ČI-no",
  },
  {
    id: "kup-09",
    category: "kupovina",
    croatian: "Gdje je toalet, molim?",
    italian: "Dov'è il bagno, per favore?",
    phoneticHint: "do-VE il BA-njo, per fa-VO-re",
  },
  {
    id: "kup-10",
    category: "kupovina",
    croatian: "Do koliko sati ste otvoreni?",
    italian: "Fino a che ora siete aperti?",
    phoneticHint: "FI-no a ke O-ra SJE-te a-PER-ti",
  },
  {
    id: "kup-11",
    category: "kupovina",
    croatian: "Kako mogu doći do ovog mjesta?",
    italian: "Come posso arrivare a questo posto?",
    phoneticHint: "KO-me POS-so ar-ri-VA-re a KVE-sto PO-sto",
  },
  {
    id: "kup-12",
    category: "kupovina",
    croatian: "Možete li govoriti malo sporije, molim?",
    italian: "Può parlare più lentamente, per favore?",
    phoneticHint: "pwo par-LA-re pju len-ta-MEN-te, per fa-VO-re",
  },
  {
    id: "kup-13",
    category: "kupovina",
    croatian: "Možete li nas fotografirati?",
    italian: "Può farci una foto, per favore?",
    phoneticHint: "pwo FAR-či U-na FO-to, per fa-VO-re",
  },
];

export function normalizeTravelSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
