export interface MicroRuleExample {
  italian: string;
  croatian: string;
  highlight: string;
}

export interface MicroRule {
  title: string;
  formula: string;
  examples: [MicroRuleExample, MicroRuleExample] | MicroRuleExample[];
}

export interface CroatianContrastItem {
  aspect: string;
  croatianLogic: string;
  italianLogic: string;
  takeaway: string;
}

export interface PatternTableRow {
  label: string;
  stem: string;
  ending: string;
  example: string;
  translation: string;
}

export interface PatternTable {
  title: string;
  rows: PatternTableRow[];
}

export interface ContextExample {
  italian: string;
  highlight: string;
  croatian: string;
  note?: string;
}

export interface CommonTrap {
  wrong: string;
  right: string;
  explanation: string;
}

export interface ModuleGrammarGuide {
  moduleId: string;
  title: string;
  quickHook: string;
  microRule: MicroRule;
  croatianContrast: CroatianContrastItem[];
  patternTables: PatternTable[];
  contextExamples: ContextExample[];
  commonTraps: CommonTrap[];
}
