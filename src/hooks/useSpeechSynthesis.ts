"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeSpeed, setActiveSpeed] = useState<"normal" | "slow" | null>(
    null
  );
  const supported = useSyncExternalStore(
    emptySubscribe,
    () => typeof window !== "undefined" && "speechSynthesis" in window,
    () => true
  );

  useEffect(() => {
    if (!supported || typeof window === "undefined") {
      return;
    }

    // Trigger voice loading on iOS Safari / Chrome
    window.speechSynthesis.getVoices();

    return () => {
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  const speak = useCallback(
    (text: string, langBcp47: string, speed: "normal" | "slow" = "normal") => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }

      const synth = window.speechSynthesis;
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = langBcp47;
      utterance.rate = speed === "slow" ? 0.65 : 0.94;
      utterance.pitch = 1.0;

      const voices = synth.getVoices();
      const langPrefix = langBcp47.split("-")[0].toLowerCase();

      // Prefer exact locale match (e.g. fr-FR), then any matching language voice
      const exactVoice = voices.find(
        (v) => v.lang.toLowerCase() === langBcp47.toLowerCase()
      );
      const prefixVoice = voices.find((v) =>
        v.lang.toLowerCase().startsWith(langPrefix)
      );
      if (exactVoice || prefixVoice) {
        utterance.voice = exactVoice ?? prefixVoice ?? null;
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
        setActiveSpeed(speed);
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        setActiveSpeed(null);
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setActiveSpeed(null);
      };

      synth.speak(utterance);
    },
    []
  );

  const stop = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setActiveSpeed(null);
  }, []);

  return {
    speak,
    stop,
    isSpeaking,
    activeSpeed,
    supported,
  };
}
