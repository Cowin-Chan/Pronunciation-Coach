export type SoundCategoryId =
  | "all"
  | "uvular-r"
  | "u-vs-ou"
  | "nasal"
  | "silent-endings";

export interface SoundCategory {
  id: SoundCategoryId;
  label: string;
}

export interface WordItem {
  id: string;
  word: string;
  ipa: string;
  meaning: string;
  category: Exclude<SoundCategoryId, "all">;
  focusHint: string;
  isCustom?: boolean;
}

export interface LanguageConfig {
  id: string;
  name: string;
  nativeName: string;
  bcp47: string;
  flag: string;
  available: boolean;
  categories: SoundCategory[];
  words: WordItem[];
}

export type EvaluationRating =
  | "Native-like"
  | "Clear"
  | "Needs Practice"
  | "Unclear";

export interface EvaluationResult {
  score: number;
  rating: EvaluationRating;
  whatWasHeard: string;
  goodPoints: string[];
  tips: string[];
}
