import type { LanguageConfig, SoundCategory, WordItem } from "./types";

const FRENCH_CATEGORIES: SoundCategory[] = [
  { id: "all", label: "All Sounds" },
  { id: "uvular-r", label: "French R" },
  { id: "u-vs-ou", label: "u vs ou" },
  { id: "nasal", label: "Nasals" },
  { id: "silent-endings", label: "Silent Ends" },
];

const FRENCH_WORDS: WordItem[] = [
  // Uvular R
  {
    id: "fr-rouge",
    word: "rouge",
    ipa: "/ʁuʒ/",
    meaning: "red",
    category: "uvular-r",
    focusHint: "Soft back-of-throat friction for r, then rounded lips for ou.",
  },
  {
    id: "fr-merci",
    word: "merci",
    ipa: "/mɛʁ.si/",
    meaning: "thank you",
    category: "uvular-r",
    focusHint: "Keep the r light and airy before crisp s + ee.",
  },
  {
    id: "fr-croissant",
    word: "croissant",
    ipa: "/kʁwa.sɑ̃/",
    meaning: "croissant",
    category: "uvular-r",
    focusHint: "Blend k-r-wa smoothly, nasalize the final -an, drop the t.",
  },
  {
    id: "fr-trois",
    word: "trois",
    ipa: "/tʁwa/",
    meaning: "three",
    category: "uvular-r",
    focusHint: "Dental t + uvular r + open wa; final s is completely silent.",
  },

  // u vs ou
  {
    id: "fr-tu",
    word: "tu",
    ipa: "/ty/",
    meaning: "you (informal)",
    category: "u-vs-ou",
    focusHint: "Shape lips for 'oo', but push your tongue forward as if saying 'ee'.",
  },
  {
    id: "fr-tout",
    word: "tout",
    ipa: "/tu/",
    meaning: "all / everything",
    category: "u-vs-ou",
    focusHint: "Pull tongue back with tight rounded lips; final t is silent.",
  },
  {
    id: "fr-rue",
    word: "rue",
    ipa: "/ʁy/",
    meaning: "street",
    category: "u-vs-ou",
    focusHint: "French r into high front rounded u — keep lips tightly pursed.",
  },
  {
    id: "fr-roue",
    word: "roue",
    ipa: "/ʁu/",
    meaning: "wheel",
    category: "u-vs-ou",
    focusHint: "Contrast with 'rue': same r, but a deeper back 'oo' vowel.",
  },

  // Nasal vowels
  {
    id: "fr-bonjour",
    word: "bonjour",
    ipa: "/bɔ̃.ʒuʁ/",
    meaning: "hello / good day",
    category: "nasal",
    focusHint: "Let 'on' resonate through the nose without touching tongue for n.",
  },
  {
    id: "fr-pain",
    word: "pain",
    ipa: "/pɛ̃/",
    meaning: "bread",
    category: "nasal",
    focusHint: "Slightly spread lips for nasal 'eh', no hard n at the end.",
  },
  {
    id: "fr-vin",
    word: "vin",
    ipa: "/vɛ̃/",
    meaning: "wine",
    category: "nasal",
    focusHint: "Voiced v into the same open nasal vowel as 'pain', no trailing n.",
  },
  {
    id: "fr-enfant",
    word: "enfant",
    ipa: "/ɑ̃.fɑ̃/",
    meaning: "child",
    category: "nasal",
    focusHint: "Two deep open nasal 'ah' vowels; keep the final t silent.",
  },

  // Silent endings
  {
    id: "fr-beaucoup",
    word: "beaucoup",
    ipa: "/bo.ku/",
    meaning: "a lot / very much",
    category: "silent-endings",
    focusHint: "Pure rounded 'oh' + 'oo'; the final p is completely silent.",
  },
  {
    id: "fr-temps",
    word: "temps",
    ipa: "/tɑ̃/",
    meaning: "time / weather",
    category: "silent-endings",
    focusHint: "Single nasal syllable 'tahn'; both p and s are silent.",
  },
  {
    id: "fr-petit",
    word: "petit",
    ipa: "/pə.ti/",
    meaning: "small",
    category: "silent-endings",
    focusHint: "Short neutral 'uh' then crisp 'tee'; drop the final t.",
  },
  {
    id: "fr-parlent",
    word: "parlent",
    ipa: "/paʁl/",
    meaning: "they speak",
    category: "silent-endings",
    focusHint: "The -ent verb ending is totally silent — stop right after l.",
  },
];

export const LANGUAGES: LanguageConfig[] = [
  {
    id: "fr",
    name: "French",
    nativeName: "Français",
    bcp47: "fr-FR",
    flag: "🇫🇷",
    available: true,
    categories: FRENCH_CATEGORIES,
    words: FRENCH_WORDS,
  },
  {
    id: "es",
    name: "Spanish",
    nativeName: "Español",
    bcp47: "es-ES",
    flag: "🇪🇸",
    available: false,
    categories: [{ id: "all", label: "All Sounds" }],
    words: [],
  },
  {
    id: "ja",
    name: "Japanese",
    nativeName: "日本語",
    bcp47: "ja-JP",
    flag: "🇯🇵",
    available: false,
    categories: [{ id: "all", label: "All Sounds" }],
    words: [],
  },
];

export const DEFAULT_LANGUAGE_ID = "fr";

export function getLanguageById(id: string): LanguageConfig {
  return (
    LANGUAGES.find((lang) => lang.id === id && lang.available) ?? LANGUAGES[0]
  );
}
