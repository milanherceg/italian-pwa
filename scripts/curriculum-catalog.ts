import type { Database } from "../lib/supabase";
import type { CefrLevel } from "../lib/types";

export interface CurriculumModule {
  id: string;
  cefr_level: CefrLevel;
  order_index: number;
  title: string;
  grammar_focus: string;
  lexical_focus: string;
  grammar_tags: string[];
}

export type ModuleInsertRow = Database["public"]["Tables"]["modules"]["Insert"];

export function toModuleInsertRow(mod: CurriculumModule): ModuleInsertRow {
  return {
    id: mod.id,
    cefr_level: mod.cefr_level,
    order_index: mod.order_index,
    title: mod.title,
    grammar_focus: mod.grammar_focus,
    lexical_focus: mod.lexical_focus,
  };
}

export const CURRICULUM_MODULES: readonly CurriculumModule[] = [
  // =========================================================================
  // CEFR A1 (10 modules: A1.01 – A1.10)
  // =========================================================================
  {
    id: "A1.01",
    cefr_level: "A1",
    order_index: 1,
    title: "Pozdravi i predstavljanje",
    grammar_focus:
      "Prezent indikativa glagola essere i avere; osobne zamjenice (io, tu, Lei, noi, voi, loro); neformalni registar tu naspram formalnog Lei",
    lexical_focus:
      "Pozdravi, opraštanja, imena, nacionalnosti, zanimanja, osnovni uljudni izrazi",
    grammar_tags: ["essere", "avere", "subject_pronouns", "tu_vs_lei"],
  },
  {
    id: "A1.02",
    cefr_level: "A1",
    order_index: 2,
    title: "U kafiću i restoranu",
    grammar_focus:
      "Određeni i neodređeni članovi (il, lo, la, l', i, gli, le; un, uno, una, un'); rod i množina imenica; uljudna zamolba vorrei",
    lexical_focus:
      "Kultura kafića, peciva, pića, jela u restoranu, naručivanje al banco i al tavolo, traženje računa",
    grammar_tags: ["articles", "noun_gender_number", "vorrei", "polite_requests"],
  },
  {
    id: "A1.03",
    cefr_level: "A1",
    order_index: 3,
    title: "Brojevi, vrijeme i kalendar",
    grammar_focus:
      "Glavni brojevi (0–1000+); kazivanje vremena (che ore sono / alle + sat); osnovni prijedlozi a, in, di za vrijeme, datume i podrijetlo",
    lexical_focus:
      "Dani u tjednu, mjeseci, godišnja doba, datumi, dogovori, radno vrijeme, godine starosti",
    grammar_tags: ["numbers", "telling_time", "prepositions_a_in_di"],
  },
  {
    id: "A1.04",
    cefr_level: "A1",
    order_index: 4,
    title: "Svakodnevna rutina",
    grammar_focus:
      "Prezent indikativa pravilnih glagola na -are, -ere i -ire (uključujući glagole s -isc- poput capire/finire); osnovna negacija s non",
    lexical_focus:
      "Svakodnevne radnje, radna i studijska rutina, obroci, jutarnje i večernje navike, dijelovi dana",
    grammar_tags: ["present_regular_are", "present_regular_ere", "present_regular_ire", "negation"],
  },
  {
    id: "A1.05",
    cefr_level: "A1",
    order_index: 5,
    title: "Obitelj i opisi",
    grammar_focus:
      "Opisni pridjevi i slaganje u rodu i broju (-o/-a/-i/-e i -e/-i); posvojni pridjevi (mio, tuo, suo) i izostavljanje člana uz članove obitelji",
    lexical_focus:
      "Članovi obitelji, fizički izgled, osobine ličnosti, dob, međuljudski odnosi",
    grammar_tags: ["adjective_agreement", "possessives", "family_articles"],
  },
  {
    id: "A1.06",
    cefr_level: "A1",
    order_index: 6,
    title: "Snalaženje u gradu",
    grammar_focus:
      "Učestali nepravilni glagoli andare, venire i fare; egzistencijalno c'è / ci sono; prijedlozi mjesta (davanti a, vicino a, tra, su)",
    lexical_focus:
      "Gradske znamenitosti, ulice, javni prijevoz, traženje i davanje uputa, mjesta u kvartu",
    grammar_tags: ["andare_venire_fare", "ce_ci_sono", "place_prepositions"],
  },
  {
    id: "A1.07",
    cefr_level: "A1",
    order_index: 7,
    title: "Kupovina i cijene",
    grammar_focus:
      "Pokazne zamjenice i pridjevi questo i quello (s oblicima quel, quell', quei, quegli, quelle); položaj pridjeva i slaganje boja; kvantifikatori (molto, poco, troppo)",
    lexical_focus:
      "Odjeća, veličine, boje, proizvodi na tržnici, težine i količine, pitanja za cijenu i plaćanje",
    grammar_tags: ["demonstratives", "colors_agreement", "quantifiers"],
  },
  {
    id: "A1.08",
    cefr_level: "A1",
    order_index: 8,
    title: "Slobodno vrijeme i interesi",
    grammar_focus:
      "Glagol piacere (mi piace / mi piacciono, ti piace); prilozi učestalosti (sempre, spesso, qualche volta, mai); ključni nepravilni glagoli u prezentu (uscire, bere, dire)",
    lexical_focus:
      "Hobiji, sport, glazba, kino, aktivnosti vikendom, izražavanje sviđanja i nesviđanja",
    grammar_tags: ["piacere", "adverbs_frequency", "irregular_present"],
  },
  {
    id: "A1.09",
    cefr_level: "A1",
    order_index: 9,
    title: "Planovi i obaveze",
    grammar_focus:
      "Modalni glagoli potere, volere, dovere i sapere + infinitiv; upućivanje poziva, prihvaćanje i uljudno odbijanje",
    lexical_focus:
      "Dogovaranje susreta, poslovne obaveze, planovi za vikend, sposobnosti i vještine, isprike",
    grammar_tags: ["modal_verbs", "potere_volere_dovere", "sapere_vs_potere"],
  },
  {
    id: "A1.10",
    cefr_level: "A1",
    order_index: 10,
    title: "Dom, vrijeme i godišnja doba",
    grammar_focus:
      "Osnovni povratni glagoli u prezentu (alzarsi, lavarsi, vestirsi, addormentarsi); bezlični vremenski izrazi (fa caldo, piove, c'è il sole)",
    lexical_focus:
      "Prostorije i namještaj, kućanski poslovi, vremenske prilike, sezonska odjeća",
    grammar_tags: ["reflexive_present", "weather_expressions", "home_prepositions"],
  },

  // =========================================================================
  // CEFR A2 (10 modula: A2.01 – A2.10)
  // =========================================================================
  {
    id: "A2.01",
    cefr_level: "A2",
    order_index: 11,
    title: "Prošli vikend",
    grammar_focus:
      "Passato prossimo s pomoćnim glagolom avere; pravilni participi prošli (-ato, -uto, -ito) i česti nepravilni participi (fatto, detto, visto, preso, scritto, letto)",
    lexical_focus:
      "Događaji za vikend, vremenske oznake za prošlost (ieri, l'altro ieri, la settimana scorsa, fa), slobodne aktivnosti",
    grammar_tags: ["passato_prossimo_avere", "irregular_participles", "past_time_markers"],
  },
  {
    id: "A2.02",
    cefr_level: "A2",
    order_index: 12,
    title: "Prošla putovanja i kretanje",
    grammar_focus:
      "Passato prossimo s pomoćnim glagolom essere (andare, venire, partire, arrivare, tornare, rimanere, stare); slaganje participa u rodu i broju (-o/-a/-i/-e)",
    lexical_focus:
      "Putovanja vlakom i avionom, boravak u hotelu, itinerari, razgledavanje, izleti i godišnji odmori",
    grammar_tags: ["passato_prossimo_essere", "participle_agreement", "verbs_of_motion"],
  },
  {
    id: "A2.03",
    cefr_level: "A2",
    order_index: 13,
    title: "Djetinjstvo i navike",
    grammar_focus:
      "Tvorba indikativa imperfetta (pravilni -avo/-evo/-ivo i nepravilni ero, facevo, dicevo, bevevo); izražavanje uobičajenih prošlih radnji i pozadinskih stanja",
    lexical_focus:
      "Uspomene iz djetinjstva, školski dani, prošle navike, nostalgija, opisivanje ljudi i mjesta u prošlosti",
    grammar_tags: ["imperfetto", "habitual_past", "past_descriptions"],
  },
  {
    id: "A2.04",
    cefr_level: "A2",
    order_index: 14,
    title: "Pripovijedanje prošlih događaja",
    grammar_focus:
      "Aspektualna razlika između passato prossimo (svršeni/prekidni događaji) i imperfetto (trajna pozadina, vrijeme, istovremena stanja); veznici mentre, quando, all'improvviso",
    lexical_focus:
      "Nezgode na putu do posla, neočekivani događaji, slijed pripovijedanja, uzrok i reakcija",
    grammar_tags: ["passato_prossimo_vs_imperfetto", "narrative_connectors"],
  },
  {
    id: "A2.05",
    cefr_level: "A2",
    order_index: 15,
    title: "Zdravlje i tijelo",
    grammar_focus:
      "Povratni glagoli u passato prossimo (uvijek uz essere + slaganje); trajna konstrukcija stare + gerund (-ando/-endo) za radnje u tijeku",
    lexical_focus:
      "Dijelovi tijela, simptomi, posjeti ljekarni i liječniku, dobrobit, lijekovi",
    grammar_tags: ["reflexive_passato_prossimo", "stare_gerundio", "health_vocabulary"],
  },
  {
    id: "A2.06",
    cefr_level: "A2",
    order_index: 16,
    title: "Hrana, kupovina i recepti",
    grammar_focus:
      "Izravne objektne zamjenice (lo, la, li, le, mi, ti, ci, vi) i elizija/slaganje ispred passato prossimo (l'ho comprata); partitivni članovi (del, della, dei, delle)",
    lexical_focus:
      "Talijanske namirnice, glagoli kuhanja, količine, recepti, specijalizirane trgovine hranom",
    grammar_tags: ["direct_object_pronouns", "partitive_articles", "pronoun_agreement"],
  },
  {
    id: "A2.07",
    cefr_level: "A2",
    order_index: 17,
    title: "Posao i uredska komunikacija",
    grammar_focus:
      "Neizravne objektne zamjenice (mi, ti, gli, le, ci, vi, gli/loro) uz glagole chiedere, dire, mandare, rispondere; formalno Lei/Le u e-mailovima i pozivima",
    lexical_focus:
      "Uredski zadaci, e-mailovi, sastanci, rokovi, kolege, zakazivanje poziva",
    grammar_tags: ["indirect_object_pronouns", "formal_lei_pronouns", "work_communication"],
  },
  {
    id: "A2.08",
    cefr_level: "A2",
    order_index: 18,
    title: "Stanovanje i najam",
    grammar_focus:
      "Komparativi jednakosti, nadmoćnosti i podređenosti (più... di/che, meno... di/che, tanto... quanto); relativni i apsolutni superlativ (il più..., -issimo); nepravilni migliore/peggiore",
    lexical_focus:
      "Stanovi, ugovori o najmu, režije, kvartovi, usporedba sadržaja i cijena",
    grammar_tags: ["comparatives", "superlatives", "irregular_comparatives"],
  },
  {
    id: "A2.09",
    cefr_level: "A2",
    order_index: 19,
    title: "Planovi za budućnost i predviđanja",
    grammar_focus:
      "Tvorba futuro semplice (pravilne i ključne nepravilne osnove: sarò, avrò, farò, andrò, potrò, dovrò, vorrò, verrò); futur za planove, obećanja i vjerojatnost",
    lexical_focus:
      "Karijerni ciljevi, nadolazeća putovanja, vremenska prognoza, životne prekretnice, vremenski izrazi (tra/fra, prossimo)",
    grammar_tags: ["futuro_semplice", "irregular_future_stems", "future_probability"],
  },
  {
    id: "A2.10",
    cefr_level: "A2",
    order_index: 20,
    title: "Savjeti, upute i sitni popravci",
    grammar_focus:
      "Neformalni imperativ (tu, noi, voi) uključujući niječni tu (non + infinitiv) i nepravilne oblike (va', fa', da', di', sta'); česte neodređene zamjenice (qualcuno, qualcosa, nessuno, niente)",
    lexical_focus:
      "Upute korak po korak, rješavanje problema kod kuće, davanje savjeta, recepti i smjerovi",
    grammar_tags: ["imperative_informal", "negative_imperative", "indefinite_pronouns"],
  },

  // =========================================================================
  // CEFR B1 (10 modula: B1.01 – B1.10)
  // =========================================================================
  {
    id: "B1.01",
    cefr_level: "B1",
    order_index: 21,
    title: "Želje, uljudnost i savjeti",
    grammar_focus:
      "Condizionale presente (pravilne i nepravilne osnove: vorrei, potrei, dovrei, sarei, avrei, farei); ublažavanje zahtjeva, izražavanje želja i davanje uljudnih savjeta",
    lexical_focus:
      "Korisnička služba, ugostiteljstvo, diplomatski zahtjevi, osobne preferencije, preporuke",
    grammar_tags: ["condizionale_presente", "polite_softening", "modal_conditional"],
  },
  {
    id: "B1.02",
    cefr_level: "B1",
    order_index: 22,
    title: "Propuštene prilike",
    grammar_focus:
      "Condizionale passato (avrei/sarei + particip prošli); izražavanje žaljenja za prošlošću, neostvarenih namjera i budućnosti u prošlosti (ha detto che sarebbe venuto)",
    lexical_focus:
      "Žaljenja, propušteni vlakovi/letovi, naknadna pamet, prenošenje prošlih obećanja i očekivanja",
    grammar_tags: ["condizionale_passato", "future_in_the_past", "regrets"],
  },
  {
    id: "B1.03",
    cefr_level: "B1",
    order_index: 23,
    title: "Pretprošli događaji",
    grammar_focus:
      "Trapassato prossimo (avevo/ero + particip prošli); nizanje ranije prošle radnje koja prethodi događaju u passato prossimo ili imperfetto",
    lexical_focus:
      "Pripovijesti, nesporazumi, nezgode na putovanjima, vremenski izrazi (già, appena, prima che/dopo che, fino a quel momento)",
    grammar_tags: ["trapassato_prossimo", "past_time_sequencing"],
  },
  {
    id: "B1.04",
    cefr_level: "B1",
    order_index: 24,
    title: "Prirodan red zamjenica",
    grammar_focus:
      "Sastavljene (dvostruke) objektne zamjenice (me lo, te la, glielo/gliela, ce li, ve ne) ispred spregnutih glagola i spojene s infinitivom/imperativom",
    lexical_focus:
      "Posuđivanje, objašnjavanje, slanje datoteka, svakodnevne usluge i razmjene",
    grammar_tags: ["combined_pronouns", "glielo_forms", "pronoun_placement"],
  },
  {
    id: "B1.05",
    cefr_level: "B1",
    order_index: 25,
    title: "Ovladavanje česticama ci i ne",
    grammar_focus:
      "Mjesno i idiomatsko ci (andarci, pensarci, crederci); partitivno i prijedložno ne (parlarne, averne abbastanza); volerci naspram metterci te andarsene",
    lexical_focus:
      "Trajanje putovanja, količine, recepti, mišljenja, odlaženje, idiomatski razgovor",
    grammar_tags: ["pronoun_ci", "pronoun_ne", "volerci_vs_metterci", "andarsene"],
  },
  {
    id: "B1.06",
    cefr_level: "B1",
    order_index: 26,
    title: "Izražavanje mišljenja",
    grammar_focus:
      "Uvod u congiuntivo presente (pravilni -are/-ere/-ire i nepravilni sia, abbia, faccia, vada, possa, voglia); okidači mišljenja (penso che, credo che, secondo me + kontrast s indikativom)",
    lexical_focus:
      "Dijeljenje stavova, uljudno slaganje i neslaganje, mišljenja o poslu i načinu života",
    grammar_tags: ["congiuntivo_presente", "opinion_triggers", "che_subjunctive"],
  },
  {
    id: "B1.07",
    cefr_level: "B1",
    order_index: 27,
    title: "Emocije, sumnja i nužnost",
    grammar_focus:
      "Congiuntivo presente i congiuntivo passato (abbia/sia + particip prošli) nakon glagola emocija, sumnje, nade i bezlične nužnosti (bisogna che, spero che, dubito che); di + infinitiv za isti subjekt",
    lexical_focus:
      "Osjećaji, očekivanja, nesigurnost, hitne potrebe, reakcije na vijesti",
    grammar_tags: ["congiuntivo_passato", "subjunctive_triggers", "same_subject_infinitive"],
  },
  {
    id: "B1.08",
    cefr_level: "B1",
    order_index: 28,
    title: "Mediji, kino i kultura",
    grammar_focus:
      "Odnosne zamjenice che, cui (con cui, di cui, in cui), il quale / la quale i chi; razlikovanje subjektnog/objektnog che od prijedložnog cui",
    lexical_focus:
      "Filmovi, knjige, novinarstvo, izložbe, kulturne recenzije, opisivanje radnje i umjetnika",
    grammar_tags: ["relative_pronouns", "che_vs_cui", "il_quale_chi"],
  },
  {
    id: "B1.09",
    cefr_level: "B1",
    order_index: 29,
    title: "Posao, tehnologija i upute",
    grammar_focus:
      "Formalni imperativ (Lei/Loro) pomoću oblika konjunktiva sa spojenim/prethodnim zamjenicama (mi dica, lo compili, non si preoccupi); uzročni i posljedični veznici (siccome, poiché, dato che, quindi)",
    lexical_focus:
      "Korisnička podrška, rješavanje softverskih problema, formalni zahtjevi, procedure, koordinacija na poslu",
    grammar_tags: ["formal_imperative", "imperative_with_pronouns", "causal_connectors"],
  },
  {
    id: "B1.10",
    cefr_level: "B1",
    order_index: 30,
    title: "Talijansko društvo i rasprava",
    grammar_focus:
      "Neupravni govor u prezentu (dice che, chiede se, consiglia di + infinitiv); strukturiranje argumenata diskursnim oznakama (da un lato... dall'altro, inoltre, tuttavia, in conclusione)",
    lexical_focus:
      "Gradski život, rad na daljinu, obrazovanje, održivost, društvene teme, sažimanje tuđih stavova",
    grammar_tags: ["reported_speech_present", "discourse_markers", "argument_structure"],
  },

  // =========================================================================
  // CEFR B2 (10 modula: B2.01 – B2.10)
  // =========================================================================
  {
    id: "B2.01",
    cefr_level: "B2",
    order_index: 31,
    title: "Prošle sumnje i želje",
    grammar_focus:
      "Congiuntivo imperfetto (parlassi, fossi, avessi, facessi, stessi) i congiuntivo trapassato (avessi/fossi + particip); prošle želje (magari avessi...), sumnje i protučinjenični iskazi",
    lexical_focus:
      "Hipotetska promišljanja, žaljenja, prošla očekivanja, nijansirane emocionalne reakcije",
    grammar_tags: ["congiuntivo_imperfetto", "congiuntivo_trapassato", "magari_wishes"],
  },
  {
    id: "B2.02",
    cefr_level: "B2",
    order_index: 32,
    title: "Pogodbene rečenice",
    grammar_focus:
      "Periodo ipotetico 1. tipa (stvarnost: se + indikativ), 2. tipa (mogućnost: se + congiuntivo imperfetto + condizionale presente) i 3. tipa (nestvarnost: se + congiuntivo trapassato + condizionale passato)",
    lexical_focus:
      "Donošenje odluka, alternativni ishodi, životni izbori, strateški scenariji, rizik",
    grammar_tags: ["periodo_ipotetico_1", "periodo_ipotetico_2", "periodo_ipotetico_3"],
  },
  {
    id: "B2.03",
    cefr_level: "B2",
    order_index: 33,
    title: "Slaganje vremena",
    grammar_focus:
      "Concordanza dei tempi u konjunktivu: odabir između congiuntivo presente, passato, imperfetto i trapassato prema vremenu glavne rečenice (prezent/futur naspram prošlost/kondicional) i prijevremenosti/istovremenosti",
    lexical_focus:
      "Akademsko i profesionalno izvještavanje, intervjui, urednički komentari, vremenske crte",
    grammar_tags: ["concordanza_dei_tempi", "subjunctive_tense_matching"],
  },
  {
    id: "B2.04",
    cefr_level: "B2",
    order_index: 34,
    title: "Vijesti i formalni talijanski",
    grammar_focus:
      "Pasiv s glagolima essere, venire (dinamična radnja) i andare (nužnost/obaveza); si passivante i bezlični si u novinarskom i institucionalnom talijanskom",
    lexical_focus:
      "Novinski naslovi, javne politike, obavijesti, propisi, formalni novinarski registar",
    grammar_tags: ["passive_essere_venire_andare", "si_passivante", "formal_register"],
  },
  {
    id: "B2.05",
    cefr_level: "B2",
    order_index: 35,
    title: "Književnost i pripovijedanje",
    grammar_focus:
      "Prepoznavanje passato remoto i temeljnih nepravilnih pripovjednih glagola (fu, ebbe, fece, disse, vide, venne, prese, scrisse, nacque); kontrast književnog passato remoto i razgovornog passato prossimo",
    lexical_focus:
      "Povijesne pripovijesti, biografije, talijanska književnost, regionalno pripovijedanje",
    grammar_tags: ["passato_remoto", "irregular_passato_remoto", "literary_narrative"],
  },
  {
    id: "B2.06",
    cefr_level: "B2",
    order_index: 36,
    title: "Poslovanje i formalno pregovaranje",
    grammar_focus:
      "Futuro anteriore (avrò/sarò + particip) za dovršene buduće prekretnice i pretpostavke o prošlosti; formalno ublažavanje, uljudno neslaganje i diplomatsko poslovno izražavanje",
    lexical_focus:
      "Ugovori, prijedlozi, projektni rokovi, pregovaranje, poslovna korespondencija",
    grammar_tags: ["futuro_anteriore", "epistemic_future", "business_hedging"],
  },
  {
    id: "B2.07",
    cefr_level: "B2",
    order_index: 37,
    title: "Sažeto izražavanje",
    grammar_focus:
      "Implicitne zavisne rečenice: gerund (pur essendo, avendo finito), apsolutni particip prošli (finita la riunione) i infinitivne konstrukcije (prima di partire, per aver detto)",
    lexical_focus:
      "Pisana sinteza, sažeci za upravu, formalni eseji, zbijeni govorni prijelazi",
    grammar_tags: ["implicit_clauses", "gerund_clauses", "participle_clauses"],
  },
  {
    id: "B2.08",
    cefr_level: "B2",
    order_index: 38,
    title: "Idiomi i pronominalni glagoli",
    grammar_focus:
      "Učestali pronominalni glagoli (farcela, cavarsela, fregarsene, andarsene, darci dentro, prendersela, starci) i ponašanje njihovih enklitika kroz vremena",
    lexical_focus:
      "Kolokvijalni talijanski za odrasle, snalažljivost, rješavanje problema, humor, neformalno zadirkivanje",
    grammar_tags: ["pronominal_verbs", "verbi_procomplementari", "idiomatic_clitics"],
  },
  {
    id: "B2.09",
    cefr_level: "B2",
    order_index: 39,
    title: "Društvo, ekologija i javna rasprava",
    grammar_focus:
      "Napredni zavisni veznici koji zahtijevaju konjunktiv: dopusni (benché, nonostante, sebbene, malgrado), namjerni (affinché), pogodbeni (purché, a patto che) i načinski (senza che)",
    lexical_focus:
      "Klimatska politika, građanski angažman, urbana održivost, etika, javna rasprava",
    grammar_tags: ["advanced_conjunctions", "concessive_subjunctive", "purché_affinché"],
  },
  {
    id: "B2.10",
    cefr_level: "B2",
    order_index: 40,
    title: "Nijansirana rasprava i neupravni govor",
    grammar_focus:
      "Neupravni govor u prošlosti (pomak vremena, zamjenica te mjesnih i vremenskih deiktika: oggi → quel giorno, qui → lì); pragmatične čestice (mica, pure, magari, appunto, cioè) i ironija",
    lexical_focus:
      "Rasprava, medijska analiza, parafraziranje složenih stavova, suptilno neslaganje i ironija",
    grammar_tags: ["reported_speech_past", "pragmatic_particles", "register_nuance"],
  },

  // =========================================================================
  // CEFR C1 (10 modula: C1.01 – C1.10)
  // =========================================================================
  {
    id: "C1.01",
    cefr_level: "C1",
    order_index: 41,
    title: "Passato remoto i pripovijedanje",
    grammar_focus:
      "Potpuno aktivno vladanje pravilnim i nepravilnim oblicima passato remoto (visse, scelse, decise, chiese, rispose, nacque, prese, fece); stilska i regionalna razlika prema passato prossimo i imperfetto u književnosti, povijesti i na jugu Italije",
    lexical_focus:
      "Književni pripovjedni izraz, povijesne prekretnice, biografije, pripovijedanje s juga Italije",
    grammar_tags: ["passato_remoto_mastery", "literary_narrative", "regional_tense_contrast"],
  },
  {
    id: "C1.02",
    cefr_level: "C1",
    order_index: 42,
    title: "Congiuntivo trapassato i mješoviti pogodbeni oblici",
    grammar_focus:
      "Mješoviti pogodbeni oblici (periodo ipotetico misto: prošli uzrok + sadašnja posljedica i obrnuto), izostavljanje 'se' (inversione / gerundio ipotetico), te finese žaljenja i naknadne procjene uz congiuntivo trapassato",
    lexical_focus:
      "Alternativni scenariji, strateško odlučivanje, suptilna žaljenja, retrospektivna analiza",
    grammar_tags: ["congiuntivo_trapassato", "periodo_ipotetico_misto", "hypothetical_nuance"],
  },
  {
    id: "C1.03",
    cefr_level: "C1",
    order_index: 43,
    title: "Implicitne rečenice (gerundio, participio, infinito)",
    grammar_focus:
      "Sažimanje složenih zavisnih rečenica u prirodne implicitne konstrukcije: gerundio semplice/composto (uzročni, dopusni, pogodbeni), participio passato assoluto i infinito passato (dopo aver..., per non aver..., pur essendo...)",
    lexical_focus:
      "Sažeto akademsko i uredničko pisanje, govorna ekonomija, prijelazi među argumentima",
    grammar_tags: ["implicit_clauses_c1", "gerundio_composto", "participio_assoluto"],
  },
  {
    id: "C1.04",
    cefr_level: "C1",
    order_index: 44,
    title: "Nominalizacija i visoki javni / poslovni stil",
    grammar_focus:
      "Pretvorba glagolskih struktura u imenske skupine (nominalizacija), formalni pasiv s venire/andare, bezlične institucionalne formule te pravno-administrativna sintaksa",
    lexical_focus:
      "Novinski članci, ugovori, formalni e-mailovi, službena priopćenja, institucionalni vokabular",
    grammar_tags: ["nominalization", "formal_business_style", "institutional_italian"],
  },
  {
    id: "C1.05",
    cefr_level: "C1",
    order_index: 45,
    title: "Diskursni markeri, naglašavanje i red riječi",
    grammar_focus:
      "Informacijska struktura rečenice: dislocazione a sinistra i a destra s obveznim povratnim zamjenicama (il caffè lo prendo dopo), frase scissa (è lui che...), tema sospeso te konektori visokog registra (eppure, bensì, ciononostante, tutt'al più)",
    lexical_focus:
      "Retoričko naglašavanje, kontrastiranje argumenata, prirodni tok razgovora i eseja",
    grammar_tags: ["dislocazione", "frase_scissa", "discourse_markers_c1"],
  },
  {
    id: "C1.06",
    cefr_level: "C1",
    order_index: 46,
    title: "Idiomi, metafore i živi kolokvijalni registri",
    grammar_focus:
      "Napredni pronominalni glagoli (andarsene, cavarsela, prendersela, darci dentro, farcela, venirne a capo), metaforičke kolokacije i brzo prebacivanje iz formalnog registra u duhoviti, izravni govor",
    lexical_focus:
      "Živi idiomi, slikovite metafore, svakodnevni humor, kulturne reference i ulična elegancija",
    grammar_tags: ["verbi_pronominali_c1", "idioms_metaphors", "register_switching"],
  },
  {
    id: "C1.07",
    cefr_level: "C1",
    order_index: 47,
    title: "Ironija, ublažavanje i diplomatska rasprava",
    grammar_focus:
      "Pragmatičko ublažavanje (epistemički futur, kondicional ograđivanja, litota, 'diciamo che', 'a dire il vero'), suptilna ironija putem intonacije i poretka riječi te konstruktivno neslaganje",
    lexical_focus:
      "Argumentacija, kulturno neslaganje, suptilno uvjeravanje, pregovaračka diplomacija",
    grammar_tags: ["hedging_pragmatics", "irony_register", "diplomatic_disagreement"],
  },
  {
    id: "C1.08",
    cefr_level: "C1",
    order_index: 48,
    title: "Talijanski tisak, kultura i društvene teme",
    grammar_focus:
      "Novinarska i kritička sintaksa: kondicional novinarskog ograđivanja (avrebbe dichiarato), citiranje i parafraziranje tuđih teza, složeni relativni veznici (il che, laddove, qualora)",
    lexical_focus:
      "Urednički komentari, filmske i književne recenzije, društvene nijanse, kulturna kritika",
    grammar_tags: ["press_syntax", "journalistic_conditional", "cultural_commentary"],
  },
  {
    id: "C1.09",
    cefr_level: "C1",
    order_index: 49,
    title: "Fine zamke za govornike hrvatskog na C1 razini",
    grammar_focus:
      "Suptilne razlike sinonima i registra (sapere/conoscere, riuscire/potere, chiedere/domandare, magari/forse, ormai/già), lažni prijatelji visokog registra i izbjegavanje doslovnih hrvatskih kalkova (izostavljanje/upotreba člana, prijedložne rekcije)",
    lexical_focus:
      "Precizne kolokacije, lažni prijatelji visokog registra, semantičke nijanse, leksička preciznost",
    grammar_tags: ["croatian_c1_traps", "high_register_false_friends", "collocation_precision"],
  },
  {
    id: "C1.10",
    cefr_level: "C1",
    order_index: 50,
    title: "Sloboda izražavanja i majstorstvo",
    grammar_focus:
      "Sinteza svih registara i struktura C1 razine: svjesno prebacivanje između književnog, poslovnog, novinarskog i kolokvijalnog talijanskog bez gubitka gramatičke točnosti",
    lexical_focus:
      "Sveobuhvatna komunikacijska sloboda, stilska fleksibilnost, priprema za završni C1 ispit",
    grammar_tags: ["c1_synthesis", "stylistic_mastery", "c1_exam_readiness"],
  },
];
