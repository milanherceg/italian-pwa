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
    title: "Greetings & Introductions",
    grammar_focus:
      "Present indicative of essere and avere; subject pronouns (io, tu, Lei, noi, voi, loro); informal tu vs. formal Lei register",
    lexical_focus:
      "Greetings, farewells, names, nationalities, professions, basic polite expressions",
    grammar_tags: ["essere", "avere", "subject_pronouns", "tu_vs_lei"],
  },
  {
    id: "A1.02",
    cefr_level: "A1",
    order_index: 2,
    title: "At the Cafe & Restaurant",
    grammar_focus:
      "Definite and indefinite articles (il, lo, la, l', i, gli, le; un, uno, una, un'); noun gender and plural formation; polite request vorrei",
    lexical_focus:
      "Coffee bar culture, pastries, drinks, restaurant dishes, ordering al banco and al tavolo, asking for the bill",
    grammar_tags: ["articles", "noun_gender_number", "vorrei", "polite_requests"],
  },
  {
    id: "A1.03",
    cefr_level: "A1",
    order_index: 3,
    title: "Numbers, Time & Calendar",
    grammar_focus:
      "Cardinal numbers (0–1000+); telling time (che ore sono / alle + time); basic prepositions a, in, di for time, dates, and origin",
    lexical_focus:
      "Days of the week, months, seasons, dates, appointments, opening hours, ages",
    grammar_tags: ["numbers", "telling_time", "prepositions_a_in_di"],
  },
  {
    id: "A1.04",
    cefr_level: "A1",
    order_index: 4,
    title: "Daily Routine",
    grammar_focus:
      "Present indicative of regular -are, -ere, and -ire verbs (including -isc- verbs like capire/finire); basic negation with non",
    lexical_focus:
      "Everyday actions, work and study routines, meals, morning and evening habits, time-of-day expressions",
    grammar_tags: ["present_regular_are", "present_regular_ere", "present_regular_ire", "negation"],
  },
  {
    id: "A1.05",
    cefr_level: "A1",
    order_index: 5,
    title: "Family & Descriptions",
    grammar_focus:
      "Qualifying adjectives and gender/number agreement (-o/-a/-i/-e and -e/-i); possessive adjectives (mio, tuo, suo) and family-member article omission",
    lexical_focus:
      "Family members, physical appearance, personality traits, age, relationships",
    grammar_tags: ["adjective_agreement", "possessives", "family_articles"],
  },
  {
    id: "A1.06",
    cefr_level: "A1",
    order_index: 6,
    title: "Navigating the City",
    grammar_focus:
      "High-frequency irregular verbs andare, venire, and fare; existential c'è / ci sono; prepositions of place (davanti a, vicino a, tra, su)",
    lexical_focus:
      "City landmarks, streets, public transit, asking and giving directions, neighborhood places",
    grammar_tags: ["andare_venire_fare", "ce_ci_sono", "place_prepositions"],
  },
  {
    id: "A1.07",
    cefr_level: "A1",
    order_index: 7,
    title: "Shopping & Prices",
    grammar_focus:
      "Demonstratives questo and quello (with articulated forms quel, quell', quei, quegli, quelle); adjective position and color agreement; quantifiers (molto, poco, troppo)",
    lexical_focus:
      "Clothing, sizes, colors, market produce, weights and quantities, asking prices and paying",
    grammar_tags: ["demonstratives", "colors_agreement", "quantifiers"],
  },
  {
    id: "A1.08",
    cefr_level: "A1",
    order_index: 8,
    title: "Free Time & Interests",
    grammar_focus:
      "Verb piacere (mi piace / mi piacciono, ti piace); adverbs of frequency (sempre, spesso, qualche volta, mai); key irregular present verbs (uscire, bere, dire)",
    lexical_focus:
      "Hobbies, sports, music, cinema, weekend activities, expressing likes and dislikes",
    grammar_tags: ["piacere", "adverbs_frequency", "irregular_present"],
  },
  {
    id: "A1.09",
    cefr_level: "A1",
    order_index: 9,
    title: "Plans & Obligations",
    grammar_focus:
      "Modal verbs potere, volere, dovere, and sapere + infinitive; making invitations, accepting, and politely declining",
    lexical_focus:
      "Scheduling meetups, work obligations, weekend plans, abilities and skills, excuses",
    grammar_tags: ["modal_verbs", "potere_volere_dovere", "sapere_vs_potere"],
  },
  {
    id: "A1.10",
    cefr_level: "A1",
    order_index: 10,
    title: "Home, Weather & Seasons",
    grammar_focus:
      "Basic reflexive verbs in the present tense (alzarsi, lavarsi, vestirsi, addormentarsi); impersonal weather expressions (fa caldo, piove, c'è il sole)",
    lexical_focus:
      "Rooms and furniture, household chores, weather conditions, seasonal clothing",
    grammar_tags: ["reflexive_present", "weather_expressions", "home_prepositions"],
  },

  // =========================================================================
  // CEFR A2 (10 modules: A2.01 – A2.10)
  // =========================================================================
  {
    id: "A2.01",
    cefr_level: "A2",
    order_index: 11,
    title: "Last Weekend",
    grammar_focus:
      "Passato prossimo with auxiliary avere; regular past participles (-ato, -uto, -ito) and high-frequency irregular participles (fatto, detto, visto, preso, scritto, letto)",
    lexical_focus:
      "Weekend events, past time markers (ieri, l'altro ieri, la settimana scorsa, fa), leisure activities",
    grammar_tags: ["passato_prossimo_avere", "irregular_participles", "past_time_markers"],
  },
  {
    id: "A2.02",
    cefr_level: "A2",
    order_index: 12,
    title: "Past Travel & Movement",
    grammar_focus:
      "Passato prossimo with auxiliary essere (andare, venire, partire, arrivare, tornare, rimanere, stare); past participle gender/number agreement (-o/-a/-i/-e)",
    lexical_focus:
      "Train and air travel, hotel stays, itineraries, sightseeing, trips and vacations",
    grammar_tags: ["passato_prossimo_essere", "participle_agreement", "verbs_of_motion"],
  },
  {
    id: "A2.03",
    cefr_level: "A2",
    order_index: 13,
    title: "Childhood & Habits",
    grammar_focus:
      "Imperfetto indicative formation (regular -avo/-evo/-ivo and irregular ero, facevo, dicevo, bevevo); expressing habitual past actions and background states",
    lexical_focus:
      "Childhood memories, school days, past routines, nostalgia, describing people and places in the past",
    grammar_tags: ["imperfetto", "habitual_past", "past_descriptions"],
  },
  {
    id: "A2.04",
    cefr_level: "A2",
    order_index: 14,
    title: "Telling Past Stories",
    grammar_focus:
      "Aspectual contrast between passato prossimo (completed/interrupting events) and imperfetto (ongoing background, weather, simultaneous states); connectors mentre, quando, all'improvviso",
    lexical_focus:
      "Commuting incidents, unexpected events, storytelling sequence, cause and reaction",
    grammar_tags: ["passato_prossimo_vs_imperfetto", "narrative_connectors"],
  },
  {
    id: "A2.05",
    cefr_level: "A2",
    order_index: 15,
    title: "Health & Body",
    grammar_focus:
      "Reflexive verbs in passato prossimo (always with essere + agreement); progressive construction stare + gerund (-ando/-endo) for ongoing actions",
    lexical_focus:
      "Parts of the body, symptoms, pharmacy and doctor visits, wellness, remedies",
    grammar_tags: ["reflexive_passato_prossimo", "stare_gerundio", "health_vocabulary"],
  },
  {
    id: "A2.06",
    cefr_level: "A2",
    order_index: 16,
    title: "Food, Shopping & Recipes",
    grammar_focus:
      "Direct object pronouns (lo, la, li, le, mi, ti, ci, vi) and elision/agreement before passato prossimo (l'ho comprata); partitive articles (del, della, dei, delle)",
    lexical_focus:
      "Italian groceries, cooking verbs, quantities, recipes, specialty food shops",
    grammar_tags: ["direct_object_pronouns", "partitive_articles", "pronoun_agreement"],
  },
  {
    id: "A2.07",
    cefr_level: "A2",
    order_index: 17,
    title: "Work & Office Communication",
    grammar_focus:
      "Indirect object pronouns (mi, ti, gli, le, ci, vi, gli/loro) with verbs like chiedere, dire, mandare, rispondere; formal Lei/Le in emails and calls",
    lexical_focus:
      "Office tasks, emails, meetings, deadlines, colleagues, scheduling calls",
    grammar_tags: ["indirect_object_pronouns", "formal_lei_pronouns", "work_communication"],
  },
  {
    id: "A2.08",
    cefr_level: "A2",
    order_index: 18,
    title: "Housing & Renting",
    grammar_focus:
      "Comparatives of equality, superiority, and inferiority (più... di/che, meno... di/che, tanto... quanto); relative and absolute superlatives (il più..., -issimo); irregulars migliore/peggiore",
    lexical_focus:
      "Apartments, rental contracts, utilities, neighborhoods, comparing amenities and prices",
    grammar_tags: ["comparatives", "superlatives", "irregular_comparatives"],
  },
  {
    id: "A2.09",
    cefr_level: "A2",
    order_index: 19,
    title: "Future Plans & Predictions",
    grammar_focus:
      "Futuro semplice formation (regular and key irregular stems: sarò, avrò, farò, andrò, potrò, dovrò, vorrò, verrò); future for plans, promises, and probability",
    lexical_focus:
      "Career goals, upcoming trips, weather forecasts, life milestones, time expressions (tra/fra, prossimo)",
    grammar_tags: ["futuro_semplice", "irregular_future_stems", "future_probability"],
  },
  {
    id: "A2.10",
    cefr_level: "A2",
    order_index: 20,
    title: "Advice, Directions & Everyday Fixes",
    grammar_focus:
      "Informal imperative (tu, noi, voi) including negative tu (non + infinitive) and irregulars (va', fa', da', di', sta'); common indefinite pronouns (qualcuno, qualcosa, nessuno, niente)",
    lexical_focus:
      "Step-by-step instructions, troubleshooting at home, giving advice, recipes and directions",
    grammar_tags: ["imperative_informal", "negative_imperative", "indefinite_pronouns"],
  },

  // =========================================================================
  // CEFR B1 (10 modules: B1.01 – B1.10)
  // =========================================================================
  {
    id: "B1.01",
    cefr_level: "B1",
    order_index: 21,
    title: "Wishes, Politeness & Advice",
    grammar_focus:
      "Condizionale presente (regular and irregular stems: vorrei, potrei, dovrei, sarei, avrei, farei); softening requests, expressing wishes, and giving polite advice",
    lexical_focus:
      "Customer service, hospitality, diplomatic requests, personal preferences, recommendations",
    grammar_tags: ["condizionale_presente", "polite_softening", "modal_conditional"],
  },
  {
    id: "B1.02",
    cefr_level: "B1",
    order_index: 22,
    title: "Missed Opportunities",
    grammar_focus:
      "Condizionale passato (avrei/sarei + past participle); expressing past regrets, unfulfilled intentions, and future-in-the-past (ha detto che sarebbe venuto)",
    lexical_focus:
      "Regrets, missed trains/flights, hindsight, reporting past promises and expectations",
    grammar_tags: ["condizionale_passato", "future_in_the_past", "regrets"],
  },
  {
    id: "B1.03",
    cefr_level: "B1",
    order_index: 23,
    title: "Earlier Past Events",
    grammar_focus:
      "Trapassato prossimo (avevo/ero + past participle); sequencing an earlier past action prior to a passato prossimo or imperfetto event",
    lexical_focus:
      "Narratives, misunderstandings, travel mishaps, time expressions (già, appena, prima che/dopo che, fino a quel momento)",
    grammar_tags: ["trapassato_prossimo", "past_time_sequencing"],
  },
  {
    id: "B1.04",
    cefr_level: "B1",
    order_index: 24,
    title: "Natural Pronoun Flow",
    grammar_focus:
      "Combined (double) object pronouns (me lo, te la, glielo/gliela, ce li, ve ne) before conjugated verbs and attached to infinitives/imperatives",
    lexical_focus:
      "Lending, borrowing, explaining, sending files, everyday favors and exchanges",
    grammar_tags: ["combined_pronouns", "glielo_forms", "pronoun_placement"],
  },
  {
    id: "B1.05",
    cefr_level: "B1",
    order_index: 25,
    title: "Mastering ci & ne",
    grammar_focus:
      "Locative and idiomatic ci (andarci, pensarci, crederci); partitive and prepositional ne (parlarne, averne abbastanza); volerci vs. metterci and andarsene",
    lexical_focus:
      "Commute duration, quantities, recipes, opinions, leaving/departing, idiomatic conversation",
    grammar_tags: ["pronoun_ci", "pronoun_ne", "volerci_vs_metterci", "andarsene"],
  },
  {
    id: "B1.06",
    cefr_level: "B1",
    order_index: 26,
    title: "Expressing Opinions",
    grammar_focus:
      "Introduction to congiuntivo presente (regular -are/-ere/-ire and irregulars sia, abbia, faccia, vada, possa, voglia); opinion triggers (penso che, credo che, secondo me + indicative contrast)",
    lexical_focus:
      "Sharing viewpoints, agreeing and disagreeing politely, workplace and lifestyle opinions",
    grammar_tags: ["congiuntivo_presente", "opinion_triggers", "che_subjunctive"],
  },
  {
    id: "B1.07",
    cefr_level: "B1",
    order_index: 27,
    title: "Emotions, Doubt & Necessity",
    grammar_focus:
      "Congiuntivo presente and congiuntivo passato (abbia/sia + past participle) after verbs of emotion, doubt, hope, and impersonal necessity (bisogna che, spero che, dubito che); di + infinitive for same subject",
    lexical_focus:
      "Feelings, expectations, uncertainty, urgent needs, reactions to news",
    grammar_tags: ["congiuntivo_passato", "subjunctive_triggers", "same_subject_infinitive"],
  },
  {
    id: "B1.08",
    cefr_level: "B1",
    order_index: 28,
    title: "Media, Cinema & Culture",
    grammar_focus:
      "Relative pronouns che, cui (con cui, di cui, in cui), il quale / la quale, and chi; distinguishing subject/object che from prepositional cui",
    lexical_focus:
      "Films, books, journalism, exhibitions, cultural reviews, describing plots and artists",
    grammar_tags: ["relative_pronouns", "che_vs_cui", "il_quale_chi"],
  },
  {
    id: "B1.09",
    cefr_level: "B1",
    order_index: 29,
    title: "Work, Tech & Instructions",
    grammar_focus:
      "Formal imperative (Lei/Loro) using subjunctive forms with attached/preceding pronouns (mi dica, lo compili, non si preoccupi); causal and consecutive connectors (siccome, poiché, dato che, quindi)",
    lexical_focus:
      "Customer support, software troubleshooting, formal requests, procedures, workplace coordination",
    grammar_tags: ["formal_imperative", "imperative_with_pronouns", "causal_connectors"],
  },
  {
    id: "B1.10",
    cefr_level: "B1",
    order_index: 30,
    title: "Italian Society & Discussion",
    grammar_focus:
      "Present-tense reported speech (dice che, chiede se, consiglia di + infinitive); structuring arguments with discourse markers (da un lato... dall'altro, inoltre, tuttavia, in conclusione)",
    lexical_focus:
      "Urban life, remote work, education, sustainability, civic topics, summarizing others' views",
    grammar_tags: ["reported_speech_present", "discourse_markers", "argument_structure"],
  },

  // =========================================================================
  // CEFR B2 (10 modules: B2.01 – B2.10)
  // =========================================================================
  {
    id: "B2.01",
    cefr_level: "B2",
    order_index: 31,
    title: "Past Doubts & Wishes",
    grammar_focus:
      "Congiuntivo imperfetto (parlassi, fossi, avessi, facessi, stessi) and congiuntivo trapassato (avessi/fossi + participle); past wishes (magari avessi...), doubts, and counter-factuals",
    lexical_focus:
      "Hypothetical reflections, regrets, past expectations, nuanced emotional reactions",
    grammar_tags: ["congiuntivo_imperfetto", "congiuntivo_trapassato", "magari_wishes"],
  },
  {
    id: "B2.02",
    cefr_level: "B2",
    order_index: 32,
    title: "Hypotheticals",
    grammar_focus:
      "Periodo ipotetico of type 1 (reality: se + indicative), type 2 (possibility: se + congiuntivo imperfetto + condizionale presente), and type 3 (irreality: se + congiuntivo trapassato + condizionale passato)",
    lexical_focus:
      "Decision-making, alternative outcomes, life choices, strategic scenarios, risk",
    grammar_tags: ["periodo_ipotetico_1", "periodo_ipotetico_2", "periodo_ipotetico_3"],
  },
  {
    id: "B2.03",
    cefr_level: "B2",
    order_index: 33,
    title: "Sequence of Tenses",
    grammar_focus:
      "Concordanza dei tempi in the subjunctive: choosing between congiuntivo presente, passato, imperfetto, and trapassato based on main-clause tense (present/future vs. past/conditional) and anteriority/simultaneity",
    lexical_focus:
      "Academic and professional reporting, interviews, editorial commentary, timelines",
    grammar_tags: ["concordanza_dei_tempi", "subjunctive_tense_matching"],
  },
  {
    id: "B2.04",
    cefr_level: "B2",
    order_index: 34,
    title: "News & Formal Italian",
    grammar_focus:
      "Passive voice with essere, venire (dynamic action), and andare (necessity/obligation); si passivante and impersonal si in journalistic and institutional Italian",
    lexical_focus:
      "News headlines, public policy, announcements, regulations, formal press register",
    grammar_tags: ["passive_essere_venire_andare", "si_passivante", "formal_register"],
  },
  {
    id: "B2.05",
    cefr_level: "B2",
    order_index: 35,
    title: "Literature & Storytelling",
    grammar_focus:
      "Passato remoto recognition and core irregular narrative verbs (fu, ebbe, fece, disse, vide, venne, prese, scrisse, nacque); contrasting literary passato remoto with conversational passato prossimo",
    lexical_focus:
      "Historical narratives, biographies, Italian literature, regional storytelling",
    grammar_tags: ["passato_remoto", "irregular_passato_remoto", "literary_narrative"],
  },
  {
    id: "B2.06",
    cefr_level: "B2",
    order_index: 36,
    title: "Business & Formal Negotiation",
    grammar_focus:
      "Futuro anteriore (avrò/sarò + participle) for completed future milestones and past conjecture; formal hedging, polite disagreement, and diplomatic business phrasing",
    lexical_focus:
      "Contracts, proposals, project timelines, negotiation, executive correspondence",
    grammar_tags: ["futuro_anteriore", "epistemic_future", "business_hedging"],
  },
  {
    id: "B2.07",
    cefr_level: "B2",
    order_index: 37,
    title: "Concise Expression",
    grammar_focus:
      "Implicit subordinate clauses: gerund (pur essendo, avendo finito), absolute past participle (finita la riunione), and infinitive constructions (prima di partire, per aver detto)",
    lexical_focus:
      "Written synthesis, executive summaries, formal essays, compact spoken transitions",
    grammar_tags: ["implicit_clauses", "gerund_clauses", "participle_clauses"],
  },
  {
    id: "B2.08",
    cefr_level: "B2",
    order_index: 38,
    title: "Idioms & Pronominal Verbs",
    grammar_focus:
      "High-frequency pronominal verbs (farcela, cavarsela, fregarsene, andarsene, darci dentro, prendersela, starci) and their clitic behavior across tenses",
    lexical_focus:
      "Colloquial adult Italian, resilience, problem-solving, humor, informal banter",
    grammar_tags: ["pronominal_verbs", "verbi_procomplementari", "idiomatic_clitics"],
  },
  {
    id: "B2.09",
    cefr_level: "B2",
    order_index: 39,
    title: "Society, Ecology & Public Debate",
    grammar_focus:
      "Advanced subordinating conjunctions requiring the subjunctive: concessive (benché, nonostante, sebbene, malgrado), final (affinché), conditional (purché, a patto che), and modal (senza che)",
    lexical_focus:
      "Climate policy, civic engagement, urban sustainability, ethics, public debate",
    grammar_tags: ["advanced_conjunctions", "concessive_subjunctive", "purché_affinché"],
  },
  {
    id: "B2.10",
    cefr_level: "B2",
    order_index: 40,
    title: "Nuanced Debate & Reported Speech",
    grammar_focus:
      "Past-tense reported speech (backshifting tenses, pronouns, and time/place deictics: oggi → quel giorno, qui → lì); pragmatic particles (mica, pure, magari, appunto, cioè) and irony",
    lexical_focus:
      "Debate, media analysis, paraphrasing complex positions, subtle disagreement and irony",
    grammar_tags: ["reported_speech_past", "pragmatic_particles", "register_nuance"],
  },
];
