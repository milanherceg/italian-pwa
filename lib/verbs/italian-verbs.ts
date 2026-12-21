import type { CefrLevel } from "@/lib/types";

export type VerbPerson = "io" | "tu" | "lui/lei" | "noi" | "voi" | "loro";

export const VERB_PERSONS: readonly VerbPerson[] = [
  "io",
  "tu",
  "lui/lei",
  "noi",
  "voi",
  "loro",
] as const;

export type VerbTenseKey =
  | "presente"
  | "passato_prossimo"
  | "imperfetto"
  | "futuro"
  | "condizionale"
  | "congiuntivo"
  | "passato_remoto"
  | "congiuntivo_imperfetto";

export interface VerbTenseMeta {
  key: VerbTenseKey;
  label: string;
  cefrLevel: CefrLevel;
}

export const VERB_TENSES: readonly VerbTenseMeta[] = [
  { key: "presente", label: "Prezent", cefrLevel: "A1" },
  { key: "passato_prossimo", label: "Passato prossimo", cefrLevel: "A2" },
  { key: "imperfetto", label: "Imperfetto", cefrLevel: "A2" },
  { key: "futuro", label: "Futuro", cefrLevel: "B1" },
  { key: "condizionale", label: "Condizionale", cefrLevel: "B1" },
  { key: "congiuntivo", label: "Congiuntivo", cefrLevel: "B2" },
  { key: "passato_remoto", label: "Passato remoto", cefrLevel: "C1" },
  { key: "congiuntivo_imperfetto", label: "Congiuntivo imperfetto", cefrLevel: "C1" },
] as const;

export type VerbGroup = "-are" | "-ere" | "-ire" | "-ire (-isc-)" | "nepravilni" | "povratni";

export type ConjugationTuple = readonly [string, string, string, string, string, string];

export interface VerbSentenceTemplate {
  person: VerbPerson;
  italianWithBlank: string;
  croatian: string;
  /** Optional tense override if template fits a specific tense best; otherwise works across tenses */
  preferredTenses?: VerbTenseKey[];
}

export type BaseVerbTenseKey =
  | "presente"
  | "passato_prossimo"
  | "imperfetto"
  | "futuro"
  | "condizionale"
  | "congiuntivo";

export type AdvancedVerbTenseKey = "passato_remoto" | "congiuntivo_imperfetto";

export interface ItalianVerbEntry {
  infinitive: string;
  croatian: string;
  group: VerbGroup;
  cefrLevel: CefrLevel;
  auxiliary: "essere" | "avere";
  tip: string;
  conjugations: Record<BaseVerbTenseKey, ConjugationTuple> &
    Partial<Record<AdvancedVerbTenseKey, ConjugationTuple>>;
  templates: VerbSentenceTemplate[];
}

const ESSERE_PRES: ConjugationTuple = ["sono", "sei", "è", "siamo", "siete", "sono"];
const AVERE_PRES: ConjugationTuple = ["ho", "hai", "ha", "abbiamo", "avete", "hanno"];

function makePassato(
  aux: "essere" | "avere",
  participle: string,
  reflexive = false
): ConjugationTuple {
  const auxForms = aux === "essere" ? ESSERE_PRES : AVERE_PRES;
  const refl = ["mi ", "ti ", "si ", "ci ", "vi ", "si "] as const;
  if (aux === "essere" && participle.endsWith("o")) {
    const stem = participle.slice(0, -1);
    const plural = `${stem}i`;
    return [
      `${reflexive ? refl[0] : ""}${auxForms[0]} ${participle}`,
      `${reflexive ? refl[1] : ""}${auxForms[1]} ${participle}`,
      `${reflexive ? refl[2] : ""}${auxForms[2]} ${participle}`,
      `${reflexive ? refl[3] : ""}${auxForms[3]} ${plural}`,
      `${reflexive ? refl[4] : ""}${auxForms[4]} ${plural}`,
      `${reflexive ? refl[5] : ""}${auxForms[5]} ${plural}`,
    ];
  }
  return [
    `${auxForms[0]} ${participle}`,
    `${auxForms[1]} ${participle}`,
    `${auxForms[2]} ${participle}`,
    `${auxForms[3]} ${participle}`,
    `${auxForms[4]} ${participle}`,
    `${auxForms[5]} ${participle}`,
  ];
}

function regAre(stem: string, futureStem?: string): Record<VerbTenseKey, ConjugationTuple> {
  const f = futureStem ?? `${stem}er`;
  const iDrop = stem.endsWith("i");
  return {
    presente: [
      `${stem}o`,
      iDrop ? `${stem}` : `${stem}i`,
      `${stem}a`,
      iDrop ? `${stem}amo` : `${stem}iamo`,
      `${stem}ate`,
      `${stem}ano`,
    ],
    passato_prossimo: makePassato("avere", `${stem}ato`),
    imperfetto: [
      `${stem}avo`,
      `${stem}avi`,
      `${stem}ava`,
      `${stem}avamo`,
      `${stem}avate`,
      `${stem}avano`,
    ],
    futuro: [`${f}ò`, `${f}ai`, `${f}à`, `${f}emo`, `${f}ete`, `${f}anno`],
    condizionale: [
      `${f}ei`,
      `${f}esti`,
      `${f}ebbe`,
      `${f}emmo`,
      `${f}este`,
      `${f}ebbero`,
    ],
    congiuntivo: [
      iDrop ? `${stem}` : `${stem}i`,
      iDrop ? `${stem}` : `${stem}i`,
      iDrop ? `${stem}` : `${stem}i`,
      iDrop ? `${stem}amo` : `${stem}iamo`,
      iDrop ? `${stem}ate` : `${stem}iate`,
      iDrop ? `${stem}no` : `${stem}ino`,
    ],
    passato_remoto: [
      `${stem}ai`,
      `${stem}asti`,
      `${stem}ò`,
      `${stem}ammo`,
      `${stem}aste`,
      `${stem}arono`,
    ],
    congiuntivo_imperfetto: [
      `${stem}assi`,
      `${stem}assi`,
      `${stem}asse`,
      `${stem}assimo`,
      `${stem}aste`,
      `${stem}assero`,
    ],
  };
}

function regIre(
  stem: string,
  isc: boolean,
  aux: "essere" | "avere" = "avere",
  participle?: string
): Record<VerbTenseKey, ConjugationTuple> {
  const p = participle ?? `${stem}ito`;
  return {
    presente: isc
      ? [`${stem}isco`, `${stem}isci`, `${stem}isce`, `${stem}iamo`, `${stem}ite`, `${stem}iscono`]
      : [`${stem}o`, `${stem}i`, `${stem}e`, `${stem}iamo`, `${stem}ite`, `${stem}ono`],
    passato_prossimo: makePassato(aux, p),
    imperfetto: [
      `${stem}ivo`,
      `${stem}ivi`,
      `${stem}iva`,
      `${stem}ivamo`,
      `${stem}ivate`,
      `${stem}ivano`,
    ],
    futuro: [`${stem}irò`, `${stem}irai`, `${stem}irà`, `${stem}iremo`, `${stem}irete`, `${stem}iranno`],
    condizionale: [
      `${stem}irei`,
      `${stem}iresti`,
      `${stem}irebbe`,
      `${stem}iremmo`,
      `${stem}ireste`,
      `${stem}irebbero`,
    ],
    congiuntivo: isc
      ? [`${stem}isca`, `${stem}isca`, `${stem}isca`, `${stem}iamo`, `${stem}iate`, `${stem}iscano`]
      : [`${stem}a`, `${stem}a`, `${stem}a`, `${stem}iamo`, `${stem}iate`, `${stem}ano`],
    passato_remoto: [
      `${stem}ii`,
      `${stem}isti`,
      `${stem}ì`,
      `${stem}immo`,
      `${stem}iste`,
      `${stem}irono`,
    ],
    congiuntivo_imperfetto: [
      `${stem}issi`,
      `${stem}issi`,
      `${stem}isse`,
      `${stem}issimo`,
      `${stem}iste`,
      `${stem}issero`,
    ],
  };
}

export const ITALIAN_VERBS: readonly ItalianVerbEntry[] = [
  // 1. essere
  {
    infinitive: "essere",
    croatian: "biti",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "essere",
    tip: "Potpuno nepravilan glagol; u složenim vremenima koristi samoga sebe kao pomoćni glagol (sono stato).",
    conjugations: {
      presente: ESSERE_PRES,
      passato_prossimo: makePassato("essere", "stato"),
      imperfetto: ["ero", "eri", "era", "eravamo", "eravate", "erano"],
      futuro: ["sarò", "sarai", "sarà", "saremo", "sarete", "saranno"],
      condizionale: ["sarei", "saresti", "sarebbe", "saremmo", "sareste", "sarebbero"],
      congiuntivo: ["sia", "sia", "sia", "siamo", "siate", "siano"],
      passato_remoto: ["fui", "fosti", "fu", "fummo", "foste", "furono"],
      congiuntivo_imperfetto: ["fossi", "fossi", "fosse", "fossimo", "foste", "fossero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ molto contento oggi.", croatian: "Ja sam jako sretan danas." },
      { person: "tu", italianWithBlank: "Tu ___ pronto per uscire?", croatian: "Jesi li spreman za izlazak?" },
      { person: "lui/lei", italianWithBlank: "Marco ___ a Roma per lavoro.", croatian: "Marco je u Rimu zbog posla." },
      { person: "noi", italianWithBlank: "Noi ___ amici da dieci anni.", croatian: "Mi smo prijatelji deset godina." },
      { person: "loro", italianWithBlank: "Loro ___ già al ristorante.", croatian: "Oni su već u restoranu." },
      { person: "lui/lei", italianWithBlank: "Quella decisione ___ una svolta per l'azienda.", croatian: "Ta je odluka bila prekretnica za tvrtku.", preferredTenses: ["passato_remoto"] },
      { person: "io", italianWithBlank: "Se ___ al tuo posto, accetterei subito.", croatian: "Da sam na tvom mjestu, odmah bih prihvatio.", preferredTenses: ["congiuntivo_imperfetto"] },
    ],
  },
  // 2. avere
  {
    infinitive: "avere",
    croatian: "imati",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Slovo 'h' u prezentu (ho, hai, ha, hanno) ne čita se, ali razlikuje glagol od veznika i prijedloga.",
    conjugations: {
      presente: AVERE_PRES,
      passato_prossimo: makePassato("avere", "avuto"),
      imperfetto: ["avevo", "avevi", "aveva", "avevamo", "avevate", "avevano"],
      futuro: ["avrò", "avrai", "avrà", "avremo", "avrete", "avranno"],
      condizionale: ["avrei", "avresti", "avrebbe", "avremmo", "avreste", "avrebbero"],
      congiuntivo: ["abbia", "abbia", "abbia", "abbiamo", "abbiate", "abbiano"],
      passato_remoto: ["ebbi", "avesti", "ebbe", "avemmo", "aveste", "ebbero"],
      congiuntivo_imperfetto: ["avessi", "avessi", "avesse", "avessimo", "aveste", "avessero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ bisogno di un caffè.", croatian: "Treba mi jedna kava." },
      { person: "tu", italianWithBlank: "Tu ___ tempo questo pomeriggio?", croatian: "Imaš li vremena danas poslijepodne?" },
      { person: "lui/lei", italianWithBlank: "Sara ___ un appuntamento alle tre.", croatian: "Sara ima sastanak u tri." },
      { person: "noi", italianWithBlank: "Noi ___ due biglietti per il treno.", croatian: "Imamo dvije karte za vlak." },
      { person: "loro", italianWithBlank: "Loro ___ una casa al mare.", croatian: "Oni imaju kuću na moru." },
      { person: "lui/lei", italianWithBlank: "L'autore ___ un enorme successo a Bologna.", croatian: "Autor je doživio golem uspjeh u Bologni.", preferredTenses: ["passato_remoto"] },
      { person: "io", italianWithBlank: "Magari ___ più tempo per approfondire il tema!", croatian: "Kad bih barem imao više vremena za produbiti temu!", preferredTenses: ["congiuntivo_imperfetto"] },
    ],
  },
  // 3. fare
  {
    infinitive: "fare",
    croatian: "raditi / činiti",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Osnova 'fac-' vidi se u imperfektu (facevo) i konjunktivu (faccia), dok je particip nepravilan: fatto.",
    conjugations: {
      presente: ["faccio", "fai", "fa", "facciamo", "fate", "fanno"],
      passato_prossimo: makePassato("avere", "fatto"),
      imperfetto: ["facevo", "facevi", "faceva", "facevamo", "facevate", "facevano"],
      futuro: ["farò", "farai", "farà", "faremo", "farete", "faranno"],
      condizionale: ["farei", "faresti", "farebbe", "faremmo", "fareste", "farebbero"],
      congiuntivo: ["faccia", "faccia", "faccia", "facciamo", "facciate", "facciano"],
      passato_remoto: ["feci", "facesti", "fece", "facemmo", "faceste", "fecero"],
      congiuntivo_imperfetto: ["facessi", "facessi", "facesse", "facessimo", "faceste", "facessero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ colazione al bar.", croatian: "Doručkujem u kafiću." },
      { person: "tu", italianWithBlank: "Che cosa ___ stasera?", croatian: "Što radiš večeras?" },
      { person: "noi", italianWithBlank: "Noi ___ una passeggiata in centro.", croatian: "Mi idemo u šetnju centrom." },
      { person: "voi", italianWithBlank: "Voi ___ sempre un ottimo lavoro.", croatian: "Vi uvijek odradite odličan posao." },
      { person: "lui/lei", italianWithBlank: "Il regista ___ di tutto per salvare il progetto.", croatian: "Redatelj je učinio sve da spasi projekt.", preferredTenses: ["passato_remoto"] },
      { person: "noi", italianWithBlank: "Sebbene ___ del nostro meglio, non bastò.", croatian: "Iako smo dali sve od sebe, nije bilo dovoljno.", preferredTenses: ["congiuntivo_imperfetto"] },
    ],
  },
  // 4. andare
  {
    infinitive: "andare",
    croatian: "ići",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "essere",
    tip: "Glagol kretanja — u passato prossimo uvijek ide s 'essere' (sono andato/a). U prezentu izmjenjuje osnove vad- i and-.",
    conjugations: {
      presente: ["vado", "vai", "va", "andiamo", "andate", "vanno"],
      passato_prossimo: makePassato("essere", "andato"),
      imperfetto: ["andavo", "andavi", "andava", "andavamo", "andavate", "andavano"],
      futuro: ["andrò", "andrai", "andrà", "andremo", "andrete", "andranno"],
      condizionale: ["andrei", "andresti", "andrebbe", "andremmo", "andreste", "andrebbero"],
      congiuntivo: ["vada", "vada", "vada", "andiamo", "andiate", "vadano"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ al lavoro in bici.", croatian: "Idem na posao biciklom." },
      { person: "tu", italianWithBlank: "Dove ___ domani?", croatian: "Kamo ideš sutra?" },
      { person: "lui/lei", italianWithBlank: "Giulia ___ spesso a Milano.", croatian: "Giulia često ide u Milano." },
      { person: "noi", italianWithBlank: "Noi ___ al cinema insieme.", croatian: "Idemo zajedno u kino." },
    ],
  },
  // 5. venire
  {
    infinitive: "venire",
    croatian: "doći / dolaziti",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "essere",
    tip: "U passato prossimo koristi 'essere' i nepravilan particip 'venuto'. U futuru ima dvostruko 'r': verrò.",
    conjugations: {
      presente: ["vengo", "vieni", "viene", "veniamo", "venite", "vengono"],
      passato_prossimo: makePassato("essere", "venuto"),
      imperfetto: ["venivo", "venivi", "veniva", "venivamo", "venivate", "venivano"],
      futuro: ["verrò", "verrai", "verrà", "verremo", "verrete", "verranno"],
      condizionale: ["verrei", "verresti", "verrebbe", "verremmo", "verreste", "verrebbero"],
      congiuntivo: ["venga", "venga", "venga", "veniamo", "veniate", "vengano"],
      passato_remoto: ["venni", "venisti", "venne", "venimmo", "veniste", "vennero"],
      congiuntivo_imperfetto: ["venissi", "venissi", "venisse", "venissimo", "veniste", "venissero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ con te volentieri.", croatian: "Rado dolazim s tobom." },
      { person: "tu", italianWithBlank: "Tu ___ alla festa sabato?", croatian: "Dolaziš li na zabavu u subotu?" },
      { person: "noi", italianWithBlank: "Noi ___ da Zagabria.", croatian: "Mi dolazimo iz Zagreba." },
      { person: "loro", italianWithBlank: "Loro ___ a trovarci presto.", croatian: "Oni nas uskoro dolaze posjetiti." },
    ],
  },
  // 6. stare
  {
    infinitive: "stare",
    croatian: "biti / stajati / osjećati se",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "essere",
    tip: "Koristi se za zdravlje/raspoloženje (Come stai?) i trajne radnje (sto parlando). U passato prossimo: sono stato.",
    conjugations: {
      presente: ["sto", "stai", "sta", "stiamo", "state", "stanno"],
      passato_prossimo: makePassato("essere", "stato"),
      imperfetto: ["stavo", "stavi", "stava", "stavamo", "stavate", "stavano"],
      futuro: ["starò", "starai", "starà", "staremo", "starete", "staranno"],
      condizionale: ["starei", "staresti", "starebbe", "staremmo", "stareste", "starebbero"],
      congiuntivo: ["stia", "stia", "stia", "stiamo", "stiate", "stiano"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ molto bene, grazie!", croatian: "Ja sam jako dobro, hvala!" },
      { person: "tu", italianWithBlank: "Come ___ oggi?", croatian: "Kako si danas?" },
      { person: "noi", italianWithBlank: "Noi ___ a casa stasera.", croatian: "Ostajemo kod kuće večeras." },
    ],
  },
  // 7. dire
  {
    infinitive: "dire",
    croatian: "reći / kazati",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Sažeti oblik latinskog 'dicere': osnova 'dic-' vraća se u imperfektu (dicevo) i konjunktivu (dica). Particip: detto.",
    conjugations: {
      presente: ["dico", "dici", "dice", "diciamo", "dite", "dicono"],
      passato_prossimo: makePassato("avere", "detto"),
      imperfetto: ["dicevo", "dicevi", "diceva", "dicevamo", "dicevate", "dicevano"],
      futuro: ["dirò", "dirai", "dirà", "diremo", "direte", "diranno"],
      condizionale: ["direi", "diresti", "direbbe", "diremmo", "direste", "direbbero"],
      congiuntivo: ["dica", "dica", "dica", "diciamo", "diciate", "dicano"],
      passato_remoto: ["dissi", "dicesti", "disse", "dicemmo", "diceste", "dissero"],
      congiuntivo_imperfetto: ["dicessi", "dicessi", "dicesse", "dicessimo", "diceste", "dicessero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ sempre la verità.", croatian: "Ja uvijek govorim istinu." },
      { person: "tu", italianWithBlank: "Che cosa ___ di questo film?", croatian: "Što kažeš na ovaj film?" },
      { person: "noi", italianWithBlank: "Noi ___ tutto al direttore.", croatian: "Reći ćemo sve direktoru." },
    ],
  },
  // 8. dare
  {
    infinitive: "dare",
    croatian: "dati / davati",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "U 3. licu jednine prezenta 'dà' ima obvezan naglasak da se razlikuje od prijedloga 'da'.",
    conjugations: {
      presente: ["do", "dai", "dà", "diamo", "date", "danno"],
      passato_prossimo: makePassato("avere", "dato"),
      imperfetto: ["davo", "davi", "dava", "davamo", "davate", "davano"],
      futuro: ["darò", "darai", "darà", "daremo", "darete", "daranno"],
      condizionale: ["darei", "daresti", "darebbe", "daremmo", "dareste", "darebbero"],
      congiuntivo: ["dia", "dia", "dia", "diamo", "diate", "diano"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ti ___ una mano subito.", croatian: "Odmah ću ti pomoći." },
      { person: "lui/lei", italianWithBlank: "Marco ___ il libro a Luca.", croatian: "Marco daje knjigu Luci." },
      { person: "voi", italianWithBlank: "Voi ___ sempre ottimi consigli.", croatian: "Vi uvijek dajete odlične savjete." },
    ],
  },
  // 9. potere
  {
    infinitive: "potere",
    croatian: "moći",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Modalni glagol: u futuru i kondicionalu gubi 'e' (potrò, potrei). Ispred infinitiva nikad nema prijedloga.",
    conjugations: {
      presente: ["posso", "puoi", "può", "possiamo", "potete", "possono"],
      passato_prossimo: makePassato("avere", "potuto"),
      imperfetto: ["potevo", "potevi", "poteva", "potevamo", "potevate", "potevano"],
      futuro: ["potrò", "potrai", "potrà", "potremo", "potrete", "potranno"],
      condizionale: ["potrei", "potresti", "potrebbe", "potremmo", "potreste", "potrebbero"],
      congiuntivo: ["possa", "possa", "possa", "possiamo", "possiate", "possano"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ aiutarti domani.", croatian: "Mogu ti pomoći sutra." },
      { person: "tu", italianWithBlank: "Tu ___ parlare un po' più piano?", croatian: "Možeš li govoriti malo sporije?" },
      { person: "noi", italianWithBlank: "Noi ___ prenotare un tavolo.", croatian: "Možemo rezervirati stol." },
    ],
  },
  // 10. volere
  {
    infinitive: "volere",
    croatian: "htjeti / željeti",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Kondicional 'vorrei' (želio bih) najpristojniji je način za naručivanje u kafiću ili restoranu.",
    conjugations: {
      presente: ["voglio", "vuoi", "vuole", "vogliamo", "volete", "vogliono"],
      passato_prossimo: makePassato("avere", "voluto"),
      imperfetto: ["volevo", "volevi", "voleva", "volevamo", "volevate", "volevano"],
      futuro: ["vorrò", "vorrai", "vorrà", "vorremo", "vorrete", "vorranno"],
      condizionale: ["vorrei", "vorresti", "vorrebbe", "vorremmo", "vorreste", "vorrebbero"],
      congiuntivo: ["voglia", "voglia", "voglia", "vogliamo", "vogliate", "ogliano".replace("o", "vo")],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ un caffè macchiato, per favore.", croatian: "Htio/la bih kavu s malo mlijeka, molim." },
      { person: "tu", italianWithBlank: "Tu ___ venire con noi?", croatian: "Želiš li poći s nama?" },
      { person: "loro", italianWithBlank: "Loro ___ visitare Firenze.", croatian: "Oni žele posjetiti Firencu." },
    ],
  },
  // 11. dovere
  {
    infinitive: "dovere",
    croatian: "morati",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Izmjenjuje 'dev-' i 'dobb-' u prezentu (devo, dobbiamo). U kondicionalu 'dovrei' znači 'trebao bih'.",
    conjugations: {
      presente: ["devo", "devi", "deve", "dobbiamo", "dovete", "devono"],
      passato_prossimo: makePassato("avere", "dovuto"),
      imperfetto: ["dovevo", "dovevi", "doveva", "dovevamo", "dovevate", "dovevano"],
      futuro: ["dovrò", "dovrai", "dovrà", "dovremo", "dovrete", "dovranno"],
      condizionale: ["dovrei", "dovresti", "dovrebbe", "dovremmo", "dovreste", "dovrebbero"],
      congiuntivo: ["debba", "debba", "debba", "dobbiamo", "dobbiate", "debbano"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ partire presto domattina.", croatian: "Moram krenuti rano sutra ujutro." },
      { person: "noi", italianWithBlank: "Noi ___ studiare di più.", croatian: "Moramo više učiti." },
      { person: "lui/lei", italianWithBlank: "Anna ___ finire il progetto.", croatian: "Anna mora završiti projekt." },
    ],
  },
  // 12. sapere
  {
    infinitive: "sapere",
    croatian: "znati / umjeti",
    group: "nepravilni",
    cefrLevel: "A2",
    auxiliary: "avere",
    tip: "Koristi se za činjenice i vještine (so nuotare), za razliku od 'conoscere' (poznavati osobu ili grad).",
    conjugations: {
      presente: ["so", "sai", "sa", "sappiamo", "sapete", "sanno"],
      passato_prossimo: makePassato("avere", "saputo"),
      imperfetto: ["sapevo", "sapevi", "sapeva", "sapevamo", "sapevate", "sapevano"],
      futuro: ["saprò", "saprai", "saprà", "sapremo", "saprete", "sapranno"],
      condizionale: ["saprei", "sapresti", "saprebbe", "sapremmo", "sapreste", "saprebbero"],
      congiuntivo: ["sappia", "sappia", "sappia", "sappiamo", "sappiate", "sappiano"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io non ___ dove sia la chiave.", croatian: "Ne znam gdje je ključ." },
      { person: "tu", italianWithBlank: "Tu ___ a che ora parte il treno?", croatian: "Znaš li u koliko sati polazi vlak?" },
      { person: "voi", italianWithBlank: "Voi ___ parlare molto bene.", croatian: "Vi znate jako dobro govoriti." },
    ],
  },
  // 13. uscire
  {
    infinitive: "uscire",
    croatian: "izaći / izlaziti",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "essere",
    tip: "U naglašenim oblicima 'u' prelazi u 'e' (esco, esci, esce, escono). Pomoćni glagol u prošlosti je 'essere'.",
    conjugations: {
      presente: ["esco", "esci", "esce", "usciamo", "uscite", "escono"],
      passato_prossimo: makePassato("essere", "uscito"),
      imperfetto: ["uscivo", "uscivi", "usciva", "uscivamo", "uscivate", "uscivano"],
      futuro: ["uscirò", "uscirai", "uscirà", "usciremo", "uscirete", "usciranno"],
      condizionale: ["uscirei", "usciresti", "uscirebbe", "usciremmo", "uscireste", "uscirebbero"],
      congiuntivo: ["esca", "esca", "esca", "usciamo", "usciate", "escano"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ di casa alle otto.", croatian: "Izlazim iz kuće u osam." },
      { person: "noi", italianWithBlank: "Noi ___ con gli amici venerdì.", croatian: "Izlazimo s prijateljima u petak." },
      { person: "loro", italianWithBlank: "Loro ___ dall'ufficio tardi.", croatian: "Oni kasno izlaze iz ureda." },
    ],
  },
  // 14. bere
  {
    infinitive: "bere",
    croatian: "piti",
    group: "nepravilni",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Osnova 'bev-' vidi se u prezentu i imperfektu (bevo, bevevo). U futuru ima dvostruko 'r': berrò.",
    conjugations: {
      presente: ["bevo", "bevi", "beve", "beviamo", "bevete", "bevono"],
      passato_prossimo: makePassato("avere", "bevuto"),
      imperfetto: ["bevevo", "bevevi", "beveva", "bevevamo", "bevevate", "bevevano"],
      futuro: ["berrò", "berrai", "berrà", "berremo", "berrete", "berranno"],
      condizionale: ["berrei", "berresti", "berrebbe", "berremmo", "berreste", "berrebbero"],
      congiuntivo: ["beva", "beva", "beva", "beviamo", "beviate", "bevano"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ sempre acqua naturale.", croatian: "Uvijek pijem negaziranu vodu." },
      { person: "tu", italianWithBlank: "Tu ___ un altro bicchiere?", croatian: "Hoćeš li popiti još jednu čašu?" },
      { person: "noi", italianWithBlank: "Noi ___ un espresso al banco.", croatian: "Pijemo espresso za šankom." },
    ],
  },
  // 15. prendere
  {
    infinitive: "prendere",
    croatian: "uzeti / popiti / uhvatiti",
    group: "-ere",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Pravilan u prezentu i imperfektu, ali ima nepravilan particip u passato prossimo: preso.",
    conjugations: {
      presente: ["prendo", "prendi", "prende", "prendiamo", "prendete", "prendono"],
      passato_prossimo: makePassato("avere", "preso"),
      imperfetto: ["prendevo", "prendevi", "prendeva", "prendevamo", "prendevate", "prendevano"],
      futuro: ["prenderò", "prenderai", "prenderà", "prenderemo", "prenderete", "prenderanno"],
      condizionale: ["prenderei", "prenderesti", "prenderebbe", "prenderemmo", "prendereste", "prenderebbero"],
      congiuntivo: ["prenda", "prenda", "prenda", "prendiamo", "prendiate", "prendano"],
      passato_remoto: ["presi", "prendesti", "prese", "prendemmo", "prendeste", "presero"],
      congiuntivo_imperfetto: ["prendessi", "prendessi", "prendesse", "prendessimo", "prendeste", "prendessero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ la metro ogni mattina.", croatian: "Svako jutro idem metroom." },
      { person: "tu", italianWithBlank: "Cosa ___ da mangiare?", croatian: "Što ćeš uzeti za jelo?" },
      { person: "noi", italianWithBlank: "Noi ___ un gelato dopo cena.", croatian: "Uzet ćemo sladoled nakon večere." },
    ],
  },
  // 16. vedere
  {
    infinitive: "vedere",
    croatian: "vidjeti",
    group: "-ere",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "U futuru i kondicionalu gubi 'e' (vedrò, vedrei). Particip je 'visto' (ili rjeđe 'veduto').",
    conjugations: {
      presente: ["vedo", "vedi", "vede", "vediamo", "vedete", "vedono"],
      passato_prossimo: makePassato("avere", "visto"),
      imperfetto: ["vedevo", "vedevi", "vedeva", "vedevamo", "vedevate", "vedevano"],
      futuro: ["vedrò", "vedrai", "vedrà", "vedremo", "vedrete", "vedranno"],
      condizionale: ["vedrei", "vedresti", "vedrebbe", "vedremmo", "vedreste", "vedrebbero"],
      congiuntivo: ["veda", "veda", "veda", "vediamo", "vediate", "vedano"],
      passato_remoto: ["vidi", "vedesti", "vide", "vedemmo", "vedeste", "videro"],
      congiuntivo_imperfetto: ["vedessi", "vedessi", "vedesse", "vedessimo", "vedeste", "vedessero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ Marco tutti i giorni.", croatian: "Viđam Marca svaki dan." },
      { person: "noi", italianWithBlank: "Noi ___ spesso bei film.", croatian: "Često gledamo dobre filmove." },
      { person: "voi", italianWithBlank: "Voi ___ il Duomo dalla finestra.", croatian: "Vidite katedralu s prozora." },
    ],
  },
  // 17. scegliere
  {
    infinitive: "scegliere",
    croatian: "izabrati / birati",
    group: "nepravilni",
    cefrLevel: "B1",
    auxiliary: "avere",
    tip: "U 1. licu jd. i 3. licu mn. prezenta 'gl' prelazi u 'lg' (scelgo, scelgono). Particip: scelto.",
    conjugations: {
      presente: ["scelgo", "scegli", "sceglie", "scegliamo", "scegliete", "scelgono"],
      passato_prossimo: makePassato("avere", "scelto"),
      imperfetto: ["sceglievo", "sceglievi", "sceglieva", "sceglievamo", "sceglievate", "sceglievano"],
      futuro: ["sceglierò", "sceglierai", "sceglierà", "sceglieremo", "sceglierete", "sceglieranno"],
      condizionale: ["sceglierei", "sceglieresti", "sceglierebbe", "sceglieremmo", "scegliereste", "sceglierebbero"],
      congiuntivo: ["scelga", "scelga", "scelga", "scegliamo", "scegliate", "scelgano"],
      passato_remoto: ["scelsi", "scegliesti", "scelse", "scegliemmo", "sceglieste", "scelsero"],
      congiuntivo_imperfetto: ["scegliessi", "scegliessi", "scegliesse", "scegliessimo", "sceglieste", "scegliessero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ sempre il posto vicino al finestrino.", croatian: "Uvijek biram mjesto uz prozor." },
      { person: "tu", italianWithBlank: "Quale piatto ___ dal menu?", croatian: "Koje jelo biraš s jelovnika?" },
      { person: "noi", italianWithBlank: "Noi ___ insieme il regalo.", croatian: "Zajedno ćemo izabrati poklon." },
    ],
  },
  // 18. parlare
  {
    infinitive: "parlare",
    croatian: "govoriti / razgovarati",
    group: "-are",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Ogledni pravilan glagol na -are. U 3. licu množine naglasak pada na prvi slog: pàrlano.",
    conjugations: regAre("parl"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ italiano con i colleghi.", croatian: "Govorim talijanski s kolegama." },
      { person: "noi", italianWithBlank: "Noi ___ spesso al telefono.", croatian: "Često razgovaramo telefonom." },
      { person: "loro", italianWithBlank: "Loro ___ molto velocemente.", croatian: "Oni govore jako brzo." },
    ],
  },
  // 19. lavorare
  {
    infinitive: "lavorare",
    croatian: "raditi",
    group: "-are",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Pravilan glagol na -are; za razliku od 'fare' (raditi nešto konkretno), 'lavorare' znači biti zaposlen / raditi posao.",
    conjugations: regAre("lavor"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ in un ufficio in centro.", croatian: "Radim u uredu u centru." },
      { person: "tu", italianWithBlank: "Tu ___ anche il sabato?", croatian: "Radiš li i subotom?" },
      { person: "noi", italianWithBlank: "Noi ___ su un nuovo progetto.", croatian: "Radimo na novom projektu." },
    ],
  },
  // 20. mangiare
  {
    infinitive: "mangiare",
    croatian: "jesti",
    group: "-are",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Kod glagola na -iare (mangiare), u 2. licu jednine prezenta ne udvajamo 'i' (mangi, ne mangii). U futuru gubi 'i': mangerò.",
    conjugations: regAre("mangi", "manger"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ volentieri la pasta.", croatian: "Rado jedem tjesteninu." },
      { person: "tu", italianWithBlank: "A che ora ___ di solito?", croatian: "U koliko sati obično jedeš?" },
      { person: "noi", italianWithBlank: "Noi ___ una pizza stasera.", croatian: "Večeras jedemo pizzu." },
    ],
  },
  // 21. abitare
  {
    infinitive: "abitare",
    croatian: "stanovati / živjeti",
    group: "-are",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Pravilan glagol na -are. Koristi se za adresu i grad stanovanja (abito a Roma).",
    conjugations: regAre("abit"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ vicino alla stazione.", croatian: "Stanujem blizu kolodvora." },
      { person: "lui/lei", italianWithBlank: "Elena ___ a Firenze da due anni.", croatian: "Elena živi u Firenci dvije godine." },
      { person: "voi", italianWithBlank: "Dove ___ adesso?", croatian: "Gdje sada stanujete?" },
    ],
  },
  // 22. comprare
  {
    infinitive: "comprare",
    croatian: "kupiti / kupovati",
    group: "-are",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Pravilan glagol na -are. Pazi na naglasak u prezentu: còmprano (na prvom slogu).",
    conjugations: regAre("compr"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ il pane fresco ogni mattina.", croatian: "Svako jutro kupujem svježi kruh." },
      { person: "noi", italianWithBlank: "Noi ___ i biglietti online.", croatian: "Kupujemo karte online." },
      { person: "tu", italianWithBlank: "Tu ___ la frutta al mercato?", croatian: "Kupuješ li voće na tržnici?" },
    ],
  },
  // 23. arrivare
  {
    infinitive: "arrivare",
    croatian: "stići / dolaziti",
    group: "-are",
    cefrLevel: "A1",
    auxiliary: "essere",
    tip: "Glagol kretanja na -are: u passato prossimo obvezno traži pomoćni glagol 'essere' (sono arrivato/a).",
    conjugations: {
      ...regAre("arriv"),
      passato_prossimo: makePassato("essere", "arrivato"),
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ tra cinque minuti!", croatian: "Stižem za pet minuta!" },
      { person: "lui/lei", italianWithBlank: "Il treno ___ al binario tre.", croatian: "Vlak stiže na treći peron." },
      { person: "noi", italianWithBlank: "Noi ___ in albergo verso sera.", croatian: "Stižemo u hotel predvečer." },
    ],
  },
  // 24. scrivere
  {
    infinitive: "scrivere",
    croatian: "pisati / napisati",
    group: "-ere",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Pravilan u prezentu i imperfektu, ali u passato prossimo ima nepravilan particip: scritto.",
    conjugations: {
      presente: ["scrivo", "scrivi", "scrive", "scriviamo", "scrivete", "scrivono"],
      passato_prossimo: makePassato("avere", "scritto"),
      imperfetto: ["scrivevo", "scrivevi", "scriveva", "scrivevamo", "scrivevate", "scrivevano"],
      futuro: ["scriverò", "scriverai", "scriverà", "scriveremo", "scriverete", "scriveranno"],
      condizionale: ["scriverei", "scriveresti", "scriverebbe", "scriveremmo", "scrivereste", "scriverebbero"],
      congiuntivo: ["scriva", "scriva", "scriva", "scriviamo", "scriviate", "scrivano"],
      passato_remoto: ["scrissi", "scrivesti", "scrisse", "scrivemmo", "scriveste", "scrissero"],
      congiuntivo_imperfetto: ["scrivessi", "scrivessi", "scrivesse", "scrivessimo", "scriveste", "scrivessero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ un messaggio a Paolo.", croatian: "Pišem poruku Paolu." },
      { person: "tu", italianWithBlank: "Tu ___ molte e-mail al lavoro?", croatian: "Pišeš li puno e-mailova na poslu?" },
      { person: "noi", italianWithBlank: "Noi ___ gli appunti in italiano.", croatian: "Pišemo bilješke na talijanskom." },
    ],
  },
  // 25. leggere
  {
    infinitive: "leggere",
    croatian: "čitati",
    group: "-ere",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Pazi na izgovor: 'g' je meko ispred 'e/i' (leggi), ali tvrdo ispred 'o/a' (leggo, legga). Particip: letto.",
    conjugations: {
      presente: ["leggo", "leggi", "legge", "leggiamo", "leggete", "leggono"],
      passato_prossimo: makePassato("avere", "letto"),
      imperfetto: ["leggevo", "leggevi", "leggeva", "leggevamo", "leggevate", "leggevano"],
      futuro: ["leggerò", "leggerai", "leggerà", "leggeremo", "leggerete", "leggeranno"],
      condizionale: ["leggerei", "leggeresti", "leggerebbe", "leggeremmo", "leggereste", "leggerebbero"],
      congiuntivo: ["legga", "legga", "legga", "leggiamo", "leggiate", "leggano"],
      passato_remoto: ["lessi", "leggesti", "lesse", "leggemmo", "leggeste", "lessero"],
      congiuntivo_imperfetto: ["leggessi", "leggessi", "leggesse", "leggessimo", "leggeste", "leggessero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ un romanzo italiano la sera.", croatian: "Navečer čitam talijanski roman." },
      { person: "lui/lei", italianWithBlank: "Sofia ___ il giornale ogni giorno.", croatian: "Sofia čita novine svaki dan." },
      { person: "noi", italianWithBlank: "Noi ___ una storia insieme.", croatian: "Čitamo jednu priču zajedno." },
    ],
  },
  // 26. vivere
  {
    infinitive: "vivere",
    croatian: "živjeti",
    group: "-ere",
    cefrLevel: "A2",
    auxiliary: "avere",
    tip: "U futuru i kondicionalu gubi 'e' (vivrò, vivrei). Particip je nepravilan: vissuto.",
    conjugations: {
      presente: ["vivo", "vivi", "vive", "viviamo", "vivete", "vivono"],
      passato_prossimo: makePassato("avere", "vissuto"),
      imperfetto: ["vivevo", "vivevi", "viveva", "vivevamo", "vivevate", "vivevano"],
      futuro: ["vivrò", "vivrai", "vivrà", "vivremo", "vivrete", "vivranno"],
      condizionale: ["vivrei", "vivresti", "vivrebbe", "vivremmo", "vivreste", "vivrebbero"],
      congiuntivo: ["viva", "viva", "viva", "viviamo", "viviate", "vivano"],
      passato_remoto: ["vissi", "vivesti", "visse", "vivemmo", "viveste", "vissero"],
      congiuntivo_imperfetto: ["vivessi", "vivessi", "vivesse", "vivessimo", "viveste", "vivessero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ a Zagabria da molti anni.", croatian: "Živim u Zagrebu već mnogo godina." },
      { person: "loro", italianWithBlank: "Loro ___ vicino al mare.", croatian: "Oni žive blizu mora." },
      { person: "noi", italianWithBlank: "Noi ___ un'esperienza bellissima.", croatian: "Proživljavamo predivno iskustvo." },
    ],
  },
  // 27. chiedere
  {
    infinitive: "chiedere",
    croatian: "pitati / zatražiti",
    group: "-ere",
    cefrLevel: "A2",
    auxiliary: "avere",
    tip: "Traži osobu s prijedlogom 'a' (chiedo a Marco), a ne s 'per'. Particip: chiesto.",
    conjugations: {
      presente: ["chiedo", "chiedi", "chiede", "chiediamo", "chiedete", "chiedono"],
      passato_prossimo: makePassato("avere", "chiesto"),
      imperfetto: ["chiedevo", "chiedevi", "chiedeva", "chiedevamo", "chiedevate", "chiedevano"],
      futuro: ["chiederò", "chiederai", "chiederà", "chiederemo", "chiederete", "chiederanno"],
      condizionale: ["chiederei", "chiederesti", "chiederebbe", "chiederemmo", "chiedereste", "chiederebbero"],
      congiuntivo: ["chieda", "chieda", "chieda", "chiediamo", "chiediate", "chiedano"],
      passato_remoto: ["chiesi", "chiedesti", "chiese", "chiedemmo", "chiedeste", "chiesero"],
      congiuntivo_imperfetto: ["chiedessi", "chiedessi", "chiedesse", "chiedessimo", "chiedeste", "chiedessero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ informazioni alla reception.", croatian: "Tražim informacije na recepciji." },
      { person: "tu", italianWithBlank: "Tu ___ il conto al cameriere?", croatian: "Tražiš li račun od konobara?" },
      { person: "noi", italianWithBlank: "Noi ___ scusa per il ritardo.", croatian: "Ispričavamo se zbog kašnjenja." },
    ],
  },
  // 28. rispondere
  {
    infinitive: "rispondere",
    croatian: "odgovoriti",
    group: "-ere",
    cefrLevel: "A2",
    auxiliary: "avere",
    tip: "Odgovaramo nekome ili na nešto s prijedlogom 'a' (rispondo al messaggio). Particip: risposto.",
    conjugations: {
      presente: ["rispondo", "rispondi", "risponde", "rispondiamo", "rispondete", "rispondono"],
      passato_prossimo: makePassato("avere", "risposto"),
      imperfetto: ["rispondevo", "rispondevi", "rispondeva", "rispondevamo", "rispondevate", "rispondevano"],
      futuro: ["risponderò", "risponderai", "risponderà", "risponderemo", "risponderete", "risponderanno"],
      condizionale: ["risponderei", "risponderesti", "risponderebbe", "risponderemmo", "rispondereste", "risponderebbero"],
      congiuntivo: ["risponda", "risponda", "risponda", "rispondiamo", "rispondiate", "rispondano"],
      passato_remoto: ["risposi", "rispondesti", "rispose", "rispondemmo", "rispondeste", "risposero"],
      congiuntivo_imperfetto: ["rispondessi", "rispondessi", "rispondesse", "rispondessimo", "rispondeste", "rispondessero"],
    },
    templates: [
      { person: "io", italianWithBlank: "Io ___ subito al tuo messaggio.", croatian: "Odmah odgovaram na tvoju poruku." },
      { person: "lui/lei", italianWithBlank: "Luca ___ sempre con gentilezza.", croatian: "Luca uvijek ljubazno odgovara." },
      { person: "voi", italianWithBlank: "Voi ___ alle domande del quiz.", croatian: "Vi odgovarate na pitanja u kvizu." },
      { person: "lui/lei", italianWithBlank: "Alle critiche della stampa, il direttore ___ con ironia.", croatian: "Na kritike tiska ravnatelj je odgovorio s ironijom.", preferredTenses: ["passato_remoto"] },
    ],
  },
  // 28b. nascere (C1 key irregular)
  {
    infinitive: "nascere",
    croatian: "roditi se / nastati",
    group: "nepravilni",
    cefrLevel: "C1",
    auxiliary: "essere",
    tip: "U passato prossimo koristi 'essere' + 'nato', a u passato remoto nepravilnu osnovu 'nacqu-' (nacqui, nacque, nacquero).",
    conjugations: {
      presente: ["nasco", "nasci", "nasce", "nasciamo", "nascete", "nascono"],
      passato_prossimo: makePassato("essere", "nato"),
      imperfetto: ["nascevo", "nascevi", "nasceva", "nascevamo", "nascevate", "nascevano"],
      futuro: ["nascerò", "nascerai", "nascerà", "nasceremo", "nascerete", "nasceranno"],
      condizionale: ["nascerei", "nasceresti", "nascerebbe", "nasceremmo", "nascereste", "nascerebbero"],
      congiuntivo: ["nasca", "nasca", "nasca", "nasciamo", "nasciate", "nascano"],
      passato_remoto: ["nacqui", "nascesti", "nacque", "nascemmo", "nasceste", "nacquero"],
      congiuntivo_imperfetto: ["nascessi", "nascessi", "nascesse", "nascessimo", "nasceste", "nascessero"],
    },
    templates: [
      { person: "lui/lei", italianWithBlank: "L'Università di Bologna ___ nel 1088.", croatian: "Sveučilište u Bologni osnovano je (nastalo je) 1088. godine.", preferredTenses: ["passato_remoto"] },
      { person: "loro", italianWithBlank: "Da quell'incontro ___ diverse collaborazioni culturali.", croatian: "Iz tog susreta nastale su razne kulturne suradnje.", preferredTenses: ["passato_remoto"] },
      { person: "lui/lei", italianWithBlank: "Qualora ___ un equivoco, chiaritelo subito.", croatian: "Ukoliko bi nastao nesporazum, odmah ga razjasnite.", preferredTenses: ["congiuntivo_imperfetto"] },
    ],
  },
  // 28c. decidere (C1 key irregular)
  {
    infinitive: "decidere",
    croatian: "odlučiti",
    group: "nepravilni",
    cefrLevel: "C1",
    auxiliary: "avere",
    tip: "Nepravilan particip 'deciso' i osnova u passato remoto 'decis-' (decisi, decise, decisero). Uz infinitiv traži 'di'.",
    conjugations: {
      presente: ["decido", "decidi", "decide", "decidiamo", "decidete", "decidono"],
      passato_prossimo: makePassato("avere", "deciso"),
      imperfetto: ["decidevo", "decidevi", "decideva", "decidevamo", "decidevate", "decidevano"],
      futuro: ["deciderò", "deciderai", "deciderà", "decideremo", "deciderete", "decideranno"],
      condizionale: ["deciderei", "decideresti", "deciderebbe", "decideremmo", "decidereste", "deciderebbero"],
      congiuntivo: ["decida", "decida", "decida", "decidiamo", "decidiate", "decidano"],
      passato_remoto: ["decisi", "decidesti", "decise", "decidemmo", "decideste", "decisero"],
      congiuntivo_imperfetto: ["decidessi", "decidessi", "decidesse", "decidessimo", "decideste", "decidessero"],
    },
    templates: [
      { person: "loro", italianWithBlank: "Dopo lunghe trattative, ___ di firmare l'intesa.", croatian: "Nakon dugih pregovora odlučili su potpisati sporazum.", preferredTenses: ["passato_remoto"] },
      { person: "io", italianWithBlank: "Se ___ di cambiare rotta ora, dovremmo avvisare tutti.", croatian: "Kad bih sada odlučio promijeniti smjer, morali bismo sve obavijestiti.", preferredTenses: ["congiuntivo_imperfetto"] },
      { person: "noi", italianWithBlank: "___ insieme quale strategia adottare.", croatian: "Zajedno ćemo odlučiti koju strategiju usvojiti." },
    ],
  },
  // 29. dormire
  {
    infinitive: "dormire",
    croatian: "spavati",
    group: "-ire",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Pravilan glagol na -ire bez umetka -isc- (dormo, dormi, dorme).",
    conjugations: regIre("dorm", false, "avere"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ otto ore ogni notte.", croatian: "Spavam osam sati svaku noć." },
      { person: "tu", italianWithBlank: "Tu ___ bene in questo hotel?", croatian: "Spavaš li dobro u ovom hotelu?" },
      { person: "noi", italianWithBlank: "Noi ___ fino a tardi la domenica.", croatian: "Nedjeljom spavamo do kasno." },
    ],
  },
  // 30. partire
  {
    infinitive: "partire",
    croatian: "krenuti / otputovati",
    group: "-ire",
    cefrLevel: "A1",
    auxiliary: "essere",
    tip: "Pravilan na -ire, ali u passato prossimo koristi 'essere' (sono partito/a) jer označava polazak.",
    conjugations: regIre("part", false, "essere"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ per Roma domani mattina.", croatian: "Putujem za Rim sutra ujutro." },
      { person: "lui/lei", italianWithBlank: "Il treno ___ tra dieci minuti.", croatian: "Vlak polazi za deset minuta." },
      { person: "noi", italianWithBlank: "Noi ___ per le vacanze venerdì.", croatian: "Krećemo na godišnji u petak." },
    ],
  },
  // 31. sentire
  {
    infinitive: "sentire",
    croatian: "čuti / osjećati",
    group: "-ire",
    cefrLevel: "A2",
    auxiliary: "avere",
    tip: "Pravilan na -ire. Znači i 'čuti' (sento la musica) i 'osjećati' (mi sento bene).",
    conjugations: regIre("sent", false, "avere"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ un buon profumo di caffè.", croatian: "Osjećam lijep miris kave." },
      { person: "tu", italianWithBlank: "Tu ___ questo rumore?", croatian: "Čuješ li ovaj zvuk?" },
      { person: "noi", italianWithBlank: "Noi ___ spesso i nostri amici.", croatian: "Često se čujemo s prijateljima." },
    ],
  },
  // 32. aprire
  {
    infinitive: "aprire",
    croatian: "otvoriti",
    group: "-ire",
    cefrLevel: "A2",
    auxiliary: "avere",
    tip: "Pravilan u prezentu (apro, apri), ali ima nepravilan particip u passato prossimo: aperto.",
    conjugations: regIre("apr", false, "avere", "aperto"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ la finestra per prendere aria.", croatian: "Otvaram prozor da uđe svjež zrak." },
      { person: "lui/lei", italianWithBlank: "Il museo ___ alle nove in punto.", croatian: "Muzej se otvara točno u devet." },
      { person: "noi", italianWithBlank: "Noi ___ il pacco insieme.", croatian: "Zajedno otvaramo paket." },
    ],
  },
  // 33. finire
  {
    infinitive: "finire",
    croatian: "završiti",
    group: "-ire (-isc-)",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Glagol s umetkom -isc- u jednini i 3. licu množine prezenta i konjunktiva (finisco, finisci, finisce, finiscono).",
    conjugations: regIre("fin", true, "avere"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ di lavorare alle cinque.", croatian: "Završavam s poslom u pet." },
      { person: "tu", italianWithBlank: "A che ora ___ la lezione?", croatian: "U koliko sati završavaš lekciju?" },
      { person: "loro", italianWithBlank: "Loro ___ il corso a giugno.", croatian: "Oni završavaju tečaj u lipnju." },
    ],
  },
  // 34. capire
  {
    infinitive: "capire",
    croatian: "razumjeti / shvatiti",
    group: "-ire (-isc-)",
    cefrLevel: "A1",
    auxiliary: "avere",
    tip: "Poput 'finire', u prezentu i konjunktivu dodaje -isc- (capisco, capisci, capisce, capiscono).",
    conjugations: regIre("cap", true, "avere"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ quasi tutto quello che dici.", croatian: "Razumijem gotovo sve što govoriš." },
      { person: "tu", italianWithBlank: "Tu ___ questa regola grammaticale?", croatian: "Razumiješ li ovo gramatičko pravilo?" },
      { person: "noi", italianWithBlank: "Noi ___ perfettamente il problema.", croatian: "Savršeno razumijemo problem." },
    ],
  },
  // 35. preferire
  {
    infinitive: "preferire",
    croatian: "više voljeti / preferirati",
    group: "-ire (-isc-)",
    cefrLevel: "A2",
    auxiliary: "avere",
    tip: "Također koristi umetak -isc- (preferisco, preferisci, preferisce, preferiscono).",
    conjugations: regIre("prefer", true, "avere"),
    templates: [
      { person: "io", italianWithBlank: "Io ___ il tè al caffè la sera.", croatian: "Navečer više volim čaj nego kavu." },
      { person: "tu", italianWithBlank: "Tu ___ il mare o la montagna?", croatian: "Voliš li više more ili planine?" },
      { person: "noi", italianWithBlank: "Noi ___ viaggiare in treno.", croatian: "Više volimo putovati vlakom." },
    ],
  },
  // 36. chiamarsi
  {
    infinitive: "chiamarsi",
    croatian: "zvati se",
    group: "povratni",
    cefrLevel: "A1",
    auxiliary: "essere",
    tip: "Povratni glagol: uvijek nosi povratnu zamjenicu (mi, ti, si, ci, vi, si), a u prošlosti koristi 'essere' (mi sono chiamato/a).",
    conjugations: {
      presente: ["mi chiamo", "ti chiami", "si chiama", "ci chiamiamo", "vi chiamate", "si chiamano"],
      passato_prossimo: makePassato("essere", "chiamato", true),
      imperfetto: ["mi chiamavo", "ti chiamavi", "si chiamava", "ci chiamavamo", "vi chiamavate", "si chiamavano"],
      futuro: ["mi chiamerò", "ti chiamerai", "si chiamerà", "ci chiameremo", "vi chiamerete", "si chiameranno"],
      condizionale: ["mi chiamerei", "ti chiameresti", "si chiamerebbe", "ci chiameremmo", "vi chiamereste", "si chiamerebbero"],
      congiuntivo: ["mi chiami", "ti chiami", "si chiami", "ci chiamiamo", "vi chiamiate", "si chiamino"],
    },
    templates: [
      { person: "io", italianWithBlank: "Ciao, io ___ Marko!", croatian: "Bok, ja se zovem Marko!" },
      { person: "tu", italianWithBlank: "Come ___?", croatian: "Kako se zoveš?" },
      { person: "lui/lei", italianWithBlank: "Questo ristorante ___ Da Luigi.", croatian: "Ovaj restoran se zove Da Luigi." },
    ],
  },
];

export interface LocalVerbDrillQuestion {
  id: string;
  verb: ItalianVerbEntry;
  tense: VerbTenseKey;
  tenseLabel: string;
  person: VerbPerson;
  mode: "choice" | "type";
  sentenceWithBlank: string;
  completedSentence: string;
  croatianCue: string;
  expectedAnswer: string;
  options: string[];
  tip: string;
}

const CEFR_RANK: Record<CefrLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
};

function shuffleArray<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function buildSmartDistractors(
  verb: ItalianVerbEntry,
  tense: VerbTenseKey,
  personIdx: number,
  expected: string
): string[] {
  const candidates = new Set<string>();
  const forms = verb.conjugations[tense] ?? [];

  // 1. Other persons of the same verb & tense
  for (let i = 0; i < forms.length; i += 1) {
    if (i !== personIdx && forms[i] !== expected) {
      candidates.add(forms[i]!);
    }
  }

  // 2. Wrong auxiliary for passato prossimo (essere <-> avere swap)
  if (tense === "passato_prossimo") {
    const swappedAux = verb.auxiliary === "essere" ? AVERE_PRES : ESSERE_PRES;
    const parts = expected.split(" ");
    const lastPart = parts[parts.length - 1] ?? "";
    const wrongAuxForm = `${swappedAux[personIdx]} ${lastPart}`;
    if (wrongAuxForm !== expected) {
      candidates.add(wrongAuxForm);
    }
  }

  // 3. Same person in another tense (e.g., presente vs imperfetto/futuro)
  const otherTenses: VerbTenseKey[] = ["presente", "imperfetto", "futuro"];
  for (const ot of otherTenses) {
    if (ot !== tense) {
      const f = verb.conjugations[ot]?.[personIdx];
      if (f && f !== expected) candidates.add(f);
    }
  }

  const picked = shuffleArray(Array.from(candidates)).slice(0, 3);
  return shuffleArray([expected, ...picked]);
}

export function generateVerbDrillSession(params: {
  tense: VerbTenseKey | "mixed";
  levelFilter: CefrLevel | "all";
  count: number;
}): LocalVerbDrillQuestion[] {
  const { tense, levelFilter, count } = params;

  const eligibleVerbs = ITALIAN_VERBS.filter((v) =>
    levelFilter === "all" ? true : CEFR_RANK[v.cefrLevel] <= CEFR_RANK[levelFilter]
  );
  const verbPool = eligibleVerbs.length > 0 ? eligibleVerbs : ITALIAN_VERBS;

  const allowedTenses: VerbTenseKey[] =
    tense === "mixed"
      ? levelFilter === "A1"
        ? ["presente", "passato_prossimo"]
        : levelFilter === "A2"
          ? ["presente", "passato_prossimo", "imperfetto"]
          : levelFilter === "B1"
            ? ["presente", "passato_prossimo", "imperfetto", "futuro", "condizionale"]
            : levelFilter === "B2"
              ? ["presente", "passato_prossimo", "imperfetto", "futuro", "condizionale", "congiuntivo"]
              : VERB_TENSES.map((t) => t.key)
      : [tense];

  const tenseFilteredVerbs = verbPool.filter((v) =>
    allowedTenses.some((t) => Boolean(v.conjugations[t]))
  );
  const effectiveVerbs = tenseFilteredVerbs.length > 0 ? tenseFilteredVerbs : verbPool;

  const questions: LocalVerbDrillQuestion[] = [];
  const usedSignatures = new Set<string>();
  const shuffledVerbs = shuffleArray(effectiveVerbs);

  let guard = 0;
  while (questions.length < count && guard < count * 16) {
    const verb = shuffledVerbs[guard % shuffledVerbs.length]!;
    guard += 1;

    const verbSupportedTenses = allowedTenses.filter((t) => Boolean(verb.conjugations[t]));
    if (verbSupportedTenses.length === 0) continue;

    const pickedTense =
      verbSupportedTenses[Math.floor(Math.random() * verbSupportedTenses.length)]!;
    const preferredTemplates = verb.templates.filter(
      (tpl) => !tpl.preferredTenses || tpl.preferredTenses.includes(pickedTense)
    );
    const tplPool = preferredTemplates.length > 0 ? preferredTemplates : verb.templates;
    const template = tplPool[Math.floor(Math.random() * tplPool.length)]!;
    const personIdx = VERB_PERSONS.indexOf(template.person);
    if (personIdx < 0) continue;

    const signature = `${verb.infinitive}:${pickedTense}:${template.person}`;
    if (usedSignatures.has(signature) && guard < effectiveVerbs.length * 4) {
      continue;
    }
    usedSignatures.add(signature);

    const expected = verb.conjugations[pickedTense]?.[personIdx];
    if (!expected) continue;
    const tenseLabel =
      VERB_TENSES.find((t) => t.key === pickedTense)?.label ?? pickedTense;

    const mode: "choice" | "type" =
      questions.length % 3 === 2 ? "type" : "choice";

    const options =
      mode === "choice"
        ? buildSmartDistractors(verb, pickedTense, personIdx, expected)
        : [];

    questions.push({
      id: `${verb.infinitive}-${pickedTense}-${template.person}-${questions.length}`,
      verb,
      tense: pickedTense,
      tenseLabel,
      person: template.person,
      mode,
      sentenceWithBlank: template.italianWithBlank,
      completedSentence: template.italianWithBlank.replace("___", expected),
      croatianCue: template.croatian,
      expectedAnswer: expected,
      options,
      tip: verb.tip,
    });
  }

  return questions;
}
