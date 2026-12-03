"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Lock,
  Mic,
  Plus,
  Square,
  Turtle,
  Volume2,
  X,
} from "lucide-react";
import {
  DEFAULT_LANGUAGE_ID,
  LANGUAGES,
  getLanguageById,
} from "@/lib/languages";
import type {
  DeckMode,
  EvaluationResult,
  SoundCategoryId,
  WordItem,
} from "@/lib/types";
import {
  useAudioRecorder,
  type RecordedAudio,
} from "@/hooks/useAudioRecorder";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { LanguageSelector } from "./LanguageSelector";
import { FeedbackCard } from "./FeedbackCard";
import { PinGate } from "./PinGate";

const PIN_STORAGE_KEY = "parle_app_pin";

function formatTimer(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function PronunciationCoach() {
  // Language & word selection state
  const [languageId, setLanguageId] = useState(DEFAULT_LANGUAGE_ID);
  const language = useMemo(() => getLanguageById(languageId), [languageId]);

  const [deckMode, setDeckMode] = useState<DeckMode>("scenarios");
  const [activeScenarioId, setActiveScenarioId] = useState<string>(
    language.scenarios[0]?.id ?? ""
  );
  const [activeCategory, setActiveCategory] = useState<SoundCategoryId>("all");
  const [selectedWordId, setSelectedWordId] = useState<string>(
    language.scenarios[0]?.words[0]?.id ?? language.words[0]?.id ?? ""
  );
  const [customWord, setCustomWord] = useState<WordItem | null>(null);
  const [customInput, setCustomInput] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);

  // Evaluation state
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  // Optional PIN gate state
  const [pinChecked, setPinChecked] = useState(false);
  const [pinRequired, setPinRequired] = useState(false);
  const [savedPin, setSavedPin] = useState<string | null>(null);
  const [showPinGate, setShowPinGate] = useState(false);

  const feedbackRef = useRef<HTMLDivElement>(null);

  const {
    isRecording,
    elapsedMs,
    error: recorderError,
    setError: setRecorderError,
    lastRecording,
    startRecording,
    stopRecording,
    clearRecording,
  } = useAudioRecorder();

  const {
    speak,
    stop: stopSpeech,
    isSpeaking,
    activeSpeed,
    supported: ttsSupported,
  } = useSpeechSynthesis();

  const activeScenario = useMemo(() => {
    return (
      language.scenarios.find((s) => s.id === activeScenarioId) ??
      language.scenarios[0]
    );
  }, [language.scenarios, activeScenarioId]);

  // Filtered deck words for the active mode (Scenarios vs Tricky Sounds)
  const filteredWords = useMemo(() => {
    if (deckMode === "scenarios") {
      return activeScenario?.words ?? language.words;
    }
    if (activeCategory === "all") return language.words;
    return language.words.filter((w) => w.category === activeCategory);
  }, [deckMode, activeScenario, language.words, activeCategory]);

  // Active word: custom word takes precedence when active, otherwise selected deck word
  const currentWord: WordItem = useMemo(() => {
    if (customWord) return customWord;
    return (
      filteredWords.find((w) => w.id === selectedWordId) ??
      filteredWords[0] ??
      language.words[0]
    );
  }, [customWord, filteredWords, selectedWordId, language.words]);

  const currentDeckIndex = useMemo(() => {
    if (customWord) return -1;
    return filteredWords.findIndex((w) => w.id === currentWord?.id);
  }, [customWord, filteredWords, currentWord]);

  const categoryLabel = useMemo(() => {
    if (currentWord?.isCustom) return "Custom Word";
    if (deckMode === "scenarios" && activeScenario) {
      return `${activeScenario.emoji} ${activeScenario.label}`;
    }
    return (
      language.categories.find((c) => c.id === currentWord?.category)?.label ??
      "Practice"
    );
  }, [currentWord, deckMode, activeScenario, language.categories]);

  // Check optional APP_PIN requirement on mount
  useEffect(() => {
    let cancelled = false;

    async function checkPinStatus() {
      try {
        const res = await fetch("/api/pin-status", { cache: "no-store" });
        const data = (await res.json()) as { required?: boolean };
        if (cancelled) return;

        const required = Boolean(data.required);
        setPinRequired(required);

        if (!required) {
          setShowPinGate(false);
          setPinChecked(true);
          return;
        }

        const stored = window.localStorage.getItem(PIN_STORAGE_KEY);
        if (stored) {
          const verifyRes = await fetch("/api/pin-status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pin: stored }),
          });
          if (cancelled) return;

          if (verifyRes.ok) {
            setSavedPin(stored);
            setShowPinGate(false);
            setPinChecked(true);
            return;
          }
          window.localStorage.removeItem(PIN_STORAGE_KEY);
        }

        setShowPinGate(true);
        setPinChecked(true);
      } catch {
        if (!cancelled) {
          setPinChecked(true);
        }
      }
    }

    checkPinStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  const resetAttempt = useCallback(() => {
    setEvaluation(null);
    setApiError(null);
    setRecorderError(null);
    clearRecording();
  }, [clearRecording, setRecorderError]);

  const handleSelectLanguage = useCallback(
    (nextLangId: string) => {
      stopSpeech();
      if (isRecording) stopRecording();
      const nextLang = getLanguageById(nextLangId);
      setLanguageId(nextLang.id);
      setDeckMode("scenarios");
      setActiveScenarioId(nextLang.scenarios[0]?.id ?? "");
      setActiveCategory("all");
      setCustomWord(null);
      setSelectedWordId(
        nextLang.scenarios[0]?.words[0]?.id ?? nextLang.words[0]?.id ?? ""
      );
      resetAttempt();
    },
    [isRecording, resetAttempt, stopRecording, stopSpeech]
  );

  const handleSelectDeckMode = useCallback(
    (nextMode: DeckMode) => {
      stopSpeech();
      setDeckMode(nextMode);
      setCustomWord(null);
      if (nextMode === "scenarios") {
        const scenario =
          language.scenarios.find((s) => s.id === activeScenarioId) ??
          language.scenarios[0];
        if (scenario) {
          setActiveScenarioId(scenario.id);
          if (scenario.words[0]) {
            setSelectedWordId(scenario.words[0].id);
          }
        }
      } else {
        const nextList =
          activeCategory === "all"
            ? language.words
            : language.words.filter((w) => w.category === activeCategory);
        if (nextList[0]) {
          setSelectedWordId(nextList[0].id);
        }
      }
      resetAttempt();
    },
    [
      activeCategory,
      activeScenarioId,
      language.scenarios,
      language.words,
      resetAttempt,
      stopSpeech,
    ]
  );

  const handleSelectScenario = useCallback(
    (scenarioId: string) => {
      stopSpeech();
      setDeckMode("scenarios");
      setActiveScenarioId(scenarioId);
      setCustomWord(null);
      const scenario = language.scenarios.find((s) => s.id === scenarioId);
      if (scenario?.words[0]) {
        setSelectedWordId(scenario.words[0].id);
      }
      resetAttempt();
    },
    [language.scenarios, resetAttempt, stopSpeech]
  );

  const handleSelectCategory = useCallback(
    (categoryId: SoundCategoryId) => {
      stopSpeech();
      setDeckMode("sounds");
      setActiveCategory(categoryId);
      setCustomWord(null);
      const nextList =
        categoryId === "all"
          ? language.words
          : language.words.filter((w) => w.category === categoryId);
      if (nextList.length > 0) {
        setSelectedWordId(nextList[0].id);
      }
      resetAttempt();
    },
    [language.words, resetAttempt, stopSpeech]
  );

  const handleSelectWord = useCallback(
    (word: WordItem) => {
      stopSpeech();
      setCustomWord(null);
      setSelectedWordId(word.id);
      resetAttempt();
    },
    [resetAttempt, stopSpeech]
  );

  const handleStepWord = useCallback(
    (direction: -1 | 1) => {
      if (filteredWords.length === 0) return;
      stopSpeech();
      setCustomWord(null);
      const baseIndex = currentDeckIndex >= 0 ? currentDeckIndex : 0;
      const nextIndex =
        (baseIndex + direction + filteredWords.length) % filteredWords.length;
      setSelectedWordId(filteredWords[nextIndex].id);
      resetAttempt();
    },
    [currentDeckIndex, filteredWords, resetAttempt, stopSpeech]
  );

  const handleCustomSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = customInput.trim();
      if (!trimmed || isTranslating) return;

      stopSpeech();
      setIsTranslating(true);
      setApiError(null);

      try {
        const headers: HeadersInit = { "Content-Type": "application/json" };
        if (savedPin) {
          headers["x-app-pin"] = savedPin;
        }

        const res = await fetch("/api/translate", {
          method: "POST",
          headers,
          body: JSON.stringify({
            text: trimmed,
            languageCode: language.bcp47,
            languageName: language.name,
          }),
        });

        const data = (await res.json()) as {
          word?: string;
          ipa?: string;
          meaning?: string;
          focusHint?: string;
          error?: string;
          code?: string;
        };

        if (res.status === 401 && data.code === "PIN_REQUIRED") {
          window.localStorage.removeItem(PIN_STORAGE_KEY);
          setSavedPin(null);
          setPinRequired(true);
          setShowPinGate(true);
          setIsTranslating(false);
          return;
        }

        if (!res.ok || !data.word) {
          setApiError(
            data.error ||
              "Could not translate that word right now. Please try again."
          );
          setIsTranslating(false);
          return;
        }

        setCustomWord({
          id: `custom-${Date.now()}`,
          word: data.word,
          ipa: data.ipa ?? "",
          meaning: data.meaning || trimmed,
          category: "custom",
          focusHint:
            data.focusHint ||
            `Tap Listen to hear "${data.word}" in ${language.name}, then record your attempt.`,
          isCustom: true,
        });
        setCustomInput("");
        resetAttempt();
      } catch {
        setApiError(
          "Network error while translating. Check your connection and try again."
        );
      } finally {
        setIsTranslating(false);
      }
    },
    [
      customInput,
      isTranslating,
      language.bcp47,
      language.name,
      resetAttempt,
      savedPin,
      stopSpeech,
    ]
  );

  const evaluateRecording = useCallback(
    async (recorded: RecordedAudio) => {
      setIsEvaluating(true);
      setApiError(null);
      setEvaluation(null);

      try {
        const formData = new FormData();
        formData.append(
          "audio",
          recorded.blob,
          `attempt.${recorded.extension}`
        );
        formData.append("targetWord", currentWord.word);
        formData.append("languageCode", language.bcp47);
        formData.append("languageName", language.name);
        if (currentWord.ipa) {
          formData.append("ipa", currentWord.ipa);
        }

        const headers: HeadersInit = {};
        if (savedPin) {
          headers["x-app-pin"] = savedPin;
        }

        const response = await fetch("/api/evaluate", {
          method: "POST",
          headers,
          body: formData,
        });

        const data = (await response.json()) as EvaluationResult & {
          error?: string;
          code?: string;
        };

        if (response.status === 401 && data.code === "PIN_REQUIRED") {
          window.localStorage.removeItem(PIN_STORAGE_KEY);
          setSavedPin(null);
          setPinRequired(true);
          setShowPinGate(true);
          setIsEvaluating(false);
          return;
        }

        if (!response.ok) {
          setApiError(
            data.error || "Could not evaluate your recording. Please try again."
          );
          setIsEvaluating(false);
          return;
        }

        setEvaluation(data);
        setIsEvaluating(false);

        // Smoothly bring the feedback card into view on smaller iPhone screens
        requestAnimationFrame(() => {
          feedbackRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
          });
        });
      } catch {
        setApiError(
          "Network error while sending audio. Check your connection and try again."
        );
        setIsEvaluating(false);
      }
    },
    [currentWord, language.bcp47, language.name, savedPin]
  );

  const handleRecordToggle = useCallback(async () => {
    if (isEvaluating) return;

    if (isRecording) {
      stopRecording();
      return;
    }

    stopSpeech();
    setApiError(null);
    setEvaluation(null);
    await startRecording((recorded) => {
      void evaluateRecording(recorded);
    });
  }, [
    evaluateRecording,
    isEvaluating,
    isRecording,
    startRecording,
    stopRecording,
    stopSpeech,
  ]);

  const handlePinVerified = useCallback((pin: string) => {
    window.localStorage.setItem(PIN_STORAGE_KEY, pin);
    setSavedPin(pin);
    setShowPinGate(false);
  }, []);

  const handleLockApp = useCallback(() => {
    window.localStorage.removeItem(PIN_STORAGE_KEY);
    setSavedPin(null);
    setShowPinGate(true);
  }, []);

  const combinedError = recorderError || apiError;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas">
      {/* Optional PIN Gate */}
      {pinChecked && showPinGate && <PinGate onVerified={handlePinVerified} />}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-20 border-b border-stone-border/70 bg-canvas/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex w-full max-w-md items-center justify-between px-4 pb-3">
          <div className="flex items-baseline gap-2">
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
              Parle
            </h1>
            <span className="text-xs font-medium text-ink-faint">Coach</span>
          </div>

          <div className="flex items-center gap-2">
            <LanguageSelector
              languages={LANGUAGES}
              selected={language}
              onSelect={handleSelectLanguage}
            />
            {pinRequired && savedPin && (
              <button
                id="lock-app-btn"
                type="button"
                onClick={handleLockApp}
                title="Lock with PIN"
                aria-label="Lock app"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-border bg-surface text-ink-muted transition hover:text-ink active:scale-95"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Scrollable Practice Area */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-4 pb-36">
        {/* Target Word Stage Card */}
        <section
          aria-label="Current practice word"
          className="rounded-3xl border border-stone-border bg-surface p-5 shadow-[0_8px_28px_-14px_rgba(26,29,36,0.08)]"
        >
          {/* Card Header: Category + Deck Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-subtle px-2.5 py-1 text-[11px] font-semibold tracking-wide text-ink-muted">
                {categoryLabel}
              </span>
              {customWord ? (
                <button
                  id="clear-custom-word-btn"
                  type="button"
                  onClick={() => {
                    setCustomWord(null);
                    resetAttempt();
                  }}
                  className="flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-ink-muted hover:bg-subtle hover:text-ink"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  Back to deck
                </button>
              ) : (
                <span className="font-mono text-xs text-ink-faint">
                  {currentDeckIndex + 1}/{filteredWords.length}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                id="prev-word-btn"
                type="button"
                onClick={() => handleStepWord(-1)}
                aria-label="Previous word"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-border bg-canvas text-ink-muted transition hover:bg-subtle hover:text-ink active:scale-95"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                id="next-word-btn"
                type="button"
                onClick={() => handleStepWord(1)}
                aria-label="Next word"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-border bg-canvas text-ink-muted transition hover:bg-subtle hover:text-ink active:scale-95"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Centerpiece Word Display */}
          <div className="mt-5 text-center">
            <p
              lang={language.bcp47}
              className={`font-serif leading-[1.1] font-medium tracking-[-0.02em] text-ink break-words ${
                currentWord.word.length > 12
                  ? "text-[2.15rem]"
                  : "text-[2.75rem]"
              }`}
            >
              {currentWord.word}
            </p>

            <div className="mt-2 flex items-center justify-center gap-2.5 text-sm">
              {currentWord.ipa && (
                <span className="font-mono text-ink-muted">
                  {currentWord.ipa}
                </span>
              )}
              {currentWord.ipa && currentWord.meaning && (
                <span aria-hidden="true" className="text-stone-border">
                  •
                </span>
              )}
              {currentWord.meaning && (
                <span className="text-ink-muted">{currentWord.meaning}</span>
              )}
            </div>

            {currentWord.focusHint && (
              <p className="mx-auto mt-3 max-w-[30ch] text-xs leading-relaxed text-ink-faint">
                {currentWord.focusHint}
              </p>
            )}
          </div>

          {/* Listen Controls */}
          <div className="mt-5 flex items-center justify-center gap-2.5">
            <button
              id="listen-word-btn"
              type="button"
              disabled={!ttsSupported}
              onClick={() =>
                speak(currentWord.word, language.bcp47, "normal")
              }
              className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 ${
                isSpeaking && activeSpeed === "normal"
                  ? "bg-accent text-white"
                  : "bg-ink text-white hover:bg-ink/90"
              }`}
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              {isSpeaking && activeSpeed === "normal" ? "Playing…" : "Listen"}
            </button>

            <button
              id="listen-slow-btn"
              type="button"
              disabled={!ttsSupported}
              onClick={() => speak(currentWord.word, language.bcp47, "slow")}
              aria-label="Listen slowly"
              className={`flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-medium transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 ${
                isSpeaking && activeSpeed === "slow"
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-stone-border bg-canvas text-ink hover:bg-subtle"
              }`}
            >
              <Turtle className="h-4 w-4" aria-hidden="true" />
              Slow
            </button>
          </div>
        </section>

        {/* Error Banner (Mic or API) */}
        {combinedError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger animate-fade-up"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span className="leading-snug">{combinedError}</span>
          </div>
        )}

        {/* Structured Feedback Card */}
        {evaluation && (
          <div ref={feedbackRef}>
            <FeedbackCard
              result={evaluation}
              recordingUrl={lastRecording?.url ?? null}
              onTryAgain={resetAttempt}
            />
          </div>
        )}

        {/* Word Deck & Custom Word Picker */}
        <section aria-label="Word selection" className="space-y-3 pt-1">
          {/* Custom Word Input (English or Target Language) */}
          <form onSubmit={handleCustomSubmit} className="flex gap-2">
            <label htmlFor="custom-word-input" className="sr-only">
              Type an English or {language.name} word to practice
            </label>
            <input
              id="custom-word-input"
              type="text"
              value={customInput}
              disabled={isTranslating}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder={`Type in English or ${language.name}…`}
              maxLength={100}
              className="min-w-0 flex-1 rounded-2xl border border-stone-border bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none disabled:opacity-60"
            />
            <button
              id="custom-word-submit-btn"
              type="submit"
              disabled={isTranslating || customInput.trim().length === 0}
              className="flex shrink-0 items-center gap-1.5 rounded-2xl border border-stone-border bg-surface px-3.5 py-2.5 text-sm font-semibold text-ink transition active:scale-[0.97] hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isTranslating ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin text-accent"
                    aria-hidden="true"
                  />
                  <span>Translating…</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Practice</span>
                </>
              )}
            </button>
          </form>

          {/* Deck Mode Switcher: Everyday Scenarios vs Tricky Sounds */}
          <div className="flex items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Practice deck mode"
              className="inline-flex rounded-full bg-subtle p-1"
            >
              <button
                id="mode-scenarios-tab"
                type="button"
                role="tab"
                aria-selected={deckMode === "scenarios"}
                onClick={() => handleSelectDeckMode("scenarios")}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  deckMode === "scenarios"
                    ? "bg-surface text-ink shadow-[0_1px_2px_rgba(26,29,36,0.08)]"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Scenarios
              </button>
              <button
                id="mode-sounds-tab"
                type="button"
                role="tab"
                aria-selected={deckMode === "sounds"}
                onClick={() => handleSelectDeckMode("sounds")}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  deckMode === "sounds"
                    ? "bg-surface text-ink shadow-[0_1px_2px_rgba(26,29,36,0.08)]"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Tricky Sounds
              </button>
            </div>

            {deckMode === "scenarios" && activeScenario && !customWord && (
              <span className="truncate text-[11px] text-ink-faint">
                {activeScenario.words.length} phrases
              </span>
            )}
          </div>

          {/* Scenario Pills or Sound Category Filter Pills */}
          {deckMode === "scenarios" ? (
            <div className="space-y-1.5">
              <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
                {language.scenarios.map((scenario) => {
                  const active =
                    !customWord && activeScenario?.id === scenario.id;
                  return (
                    <button
                      key={scenario.id}
                      id={`scenario-${scenario.id}-btn`}
                      type="button"
                      onClick={() => handleSelectScenario(scenario.id)}
                      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                        active
                          ? "bg-ink text-white"
                          : "bg-subtle text-ink-muted hover:text-ink"
                      }`}
                    >
                      <span aria-hidden="true">{scenario.emoji}</span>
                      <span>{scenario.label}</span>
                    </button>
                  );
                })}
              </div>
              {activeScenario && !customWord && (
                <p className="text-xs text-ink-faint">
                  {activeScenario.description}
                </p>
              )}
            </div>
          ) : (
            <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
              {language.categories.map((cat) => {
                const active = !customWord && activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                      active
                        ? "bg-ink text-white"
                        : "bg-subtle text-ink-muted hover:text-ink"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Starter Deck Word Chips */}
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {filteredWords.map((item) => {
              const isSelected = !customWord && item.id === currentWord.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectWord(item)}
                  className={`shrink-0 rounded-2xl border px-3.5 py-2 text-left transition active:scale-95 ${
                    isSelected
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-stone-border bg-surface text-ink hover:bg-subtle/60"
                  }`}
                >
                  <span className="block text-sm font-semibold">
                    {item.word}
                  </span>
                  <span
                    className={`block text-[11px] ${
                      isSelected ? "text-accent/80" : "text-ink-faint"
                    }`}
                  >
                    {item.meaning}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {/* Sticky Thumb-Friendly Bottom Recorder Dock */}
      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-border/80 bg-canvas/92 backdrop-blur-md pb-safe">
        <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 pt-3">
          {/* Status & Live Timer */}
          <div className="mb-2.5 flex h-5 items-center justify-center gap-2 text-xs font-medium">
            {isRecording ? (
              <>
                <span
                  className="h-2 w-2 rounded-full bg-accent animate-pulse"
                  aria-hidden="true"
                />
                <span className="font-mono text-ink tabular-nums">
                  {formatTimer(elapsedMs)}
                </span>
                <span className="text-ink-muted">· Tap to stop</span>
              </>
            ) : isEvaluating ? (
              <span className="flex items-center gap-1.5 text-ink-muted">
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-accent"
                  aria-hidden="true"
                />
                Analyzing pronunciation…
              </span>
            ) : (
              <span className="text-ink-muted">
                Tap to say{" "}
                <span className="font-semibold text-ink">
                  “{currentWord.word}”
                </span>
              </span>
            )}
          </div>

          {/* Primary Circular Record / Stop Button */}
          <div className="relative flex items-center justify-center">
            {isRecording && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute h-[72px] w-[72px] rounded-full bg-accent animate-record-ring"
              />
            )}
            <button
              id="record-toggle-btn"
              type="button"
              disabled={isEvaluating}
              onClick={handleRecordToggle}
              aria-label={
                isRecording
                  ? "Stop recording"
                  : `Record pronunciation of ${currentWord.word}`
              }
              className={`relative flex h-[72px] w-[72px] items-center justify-center rounded-full shadow-[0_8px_24px_-6px_rgba(200,75,49,0.5)] transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${
                isRecording
                  ? "bg-ink text-white shadow-[0_8px_24px_-6px_rgba(26,29,36,0.35)]"
                  : "bg-accent text-white hover:bg-accent-hover"
              }`}
            >
              {isEvaluating ? (
                <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
              ) : isRecording ? (
                <Square
                  className="h-6 w-6 fill-current rounded-[3px]"
                  aria-hidden="true"
                />
              ) : (
                <Mic className="h-7 w-7" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
