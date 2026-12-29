export type ExamCategory = '小学' | '初中' | '高中' | '大学' | '托福' | '雅思';

export type AccentType = 'en-US' | 'en-GB';

export type ViewTab = 'study' | 'ebbinghaus' | 'notebook' | 'stats' | 'library';

export type StudyMode = 'quiz' | 'card';

export interface ExampleSentence {
  en: string;
  zh: string;
  highlight?: string;
  note?: string;
  source?: 'curated' | 'ai';
  scenario?: string;
  createdAt?: number;
}

export interface ConfusableWord {
  word: string;
  phonetic: string;
  meaning: string;
  diff: string;
}

export interface WordEntry {
  id: string;
  word: string;
  phoneticUS: string;
  phoneticUK: string;
  pos: string;
  meaning: string;
  meaningEn: string;
  category: ExamCategory;
  imageUrl?: string;
  sceneKey: string;
  visualHint: string;
  mnemonic: string;
  roots: string;
  similarWords: ConfusableWord[];
  examples: ExampleSentence[];
  isCustom?: boolean;
  source?: 'curated' | 'oxford-core' | 'oxford-api' | 'longman-api' | 'longman-style' | 'freedictionary';
  spokenTip?: string;
  collocations?: string[];
}

export interface AIExampleBundle {
  word: string;
  scenario: string;
  level: string;
  generatedAt: number;
  sentences: ExampleSentence[];
  collocation: string;
  memoryTip: string;
}

export interface WordProgress {
  wordId: string;
  /** 0 = new, 1..9 = Ebbinghaus stages (9 = mastered) */
  stage: number;
  /** Unix ms timestamp of last review */
  lastReviewedAt: number;
  /** Unix ms timestamp when next review is due */
  nextReviewAt: number;
  correctCount: number;
  wrongCount: number;
  fuzzyCount: number;
  inNotebook: boolean;
  note: string;
  aiExamples: AIExampleBundle[];
}

export interface DailyLog {
  /** YYYY-MM-DD */
  date: string;
  newCount: number;
  reviewCount: number;
  correctCount: number;
  wrongCount: number;
  checkedIn: boolean;
  checkedInAt?: number;
}

export interface UserSettings {
  dailyGoal: number;
  accent: AccentType;
  speechRate: number;
  autoPlayAudio: boolean;
  reminderEnabled: boolean;
  activeCategory: 'ALL' | ExamCategory;
}

export interface AppDataState {
  progress: Record<string, WordProgress>;
  dailyLogs: Record<string, DailyLog>;
  customWords: WordEntry[];
  settings: UserSettings;
  lastStudyAt?: number;
}

export type ReviewRating = 'know' | 'fuzzy' | 'forget';
