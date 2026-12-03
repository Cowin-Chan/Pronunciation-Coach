"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Ear,
} from "lucide-react";
import type { EvaluationRating, EvaluationResult } from "@/lib/types";

interface FeedbackCardProps {
  result: EvaluationResult;
  recordingUrl: string | null;
  onTryAgain: () => void;
}

function getRatingStyle(rating: EvaluationRating): {
  badge: string;
  ring: string;
  scoreText: string;
} {
  switch (rating) {
    case "Native-like":
      return {
        badge: "bg-success-soft text-success",
        ring: "stroke-success",
        scoreText: "text-success",
      };
    case "Clear":
      return {
        badge: "bg-success-soft text-success",
        ring: "stroke-success",
        scoreText: "text-ink",
      };
    case "Needs Practice":
      return {
        badge: "bg-warning-soft text-warning",
        ring: "stroke-warning",
        scoreText: "text-warning",
      };
    case "Unclear":
    default:
      return {
        badge: "bg-danger-soft text-danger",
        ring: "stroke-danger",
        scoreText: "text-danger",
      };
  }
}

export function FeedbackCard({
  result,
  recordingUrl,
  onTryAgain,
}: FeedbackCardProps) {
  const [isPlayingBack, setIsPlayingBack] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const style = getRatingStyle(result.rating);
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    circumference - (Math.max(0, Math.min(100, result.score)) / 100) * circumference;

  function togglePlayback() {
    if (!recordingUrl) return;

    if (isPlayingBack && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlayingBack(false);
      return;
    }

    const audio = new Audio(recordingUrl);
    audioRef.current = audio;
    audio.onended = () => setIsPlayingBack(false);
    audio.onerror = () => setIsPlayingBack(false);
    setIsPlayingBack(true);
    audio.play().catch(() => setIsPlayingBack(false));
  }

  return (
    <section
      aria-label="Pronunciation feedback"
      className="rounded-3xl border border-stone-border bg-surface p-5 shadow-[0_8px_28px_-12px_rgba(26,29,36,0.08)] animate-fade-up"
    >
      {/* Score & Rating Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
            <svg
              className="h-16 w-16 -rotate-90"
              viewBox="0 0 64 64"
              aria-hidden="true"
            >
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                strokeWidth="5"
                className="stroke-subtle"
              />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className={`${style.ring} transition-all duration-500`}
              />
            </svg>
            <span
              className={`absolute font-mono text-base font-medium tabular-nums ${style.scoreText}`}
            >
              {result.score}
            </span>
          </div>

          <div>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
            >
              {result.rating}
            </span>
            <p className="mt-1 text-xs text-ink-muted">Score out of 100</p>
          </div>
        </div>

        {recordingUrl && (
          <button
            id="play-my-recording-btn"
            type="button"
            onClick={togglePlayback}
            className="flex items-center gap-1.5 rounded-full border border-stone-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition active:scale-[0.97] hover:bg-subtle"
          >
            {isPlayingBack ? (
              <>
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                Stop
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                My audio
              </>
            )}
          </button>
        )}
      </div>

      {/* What Was Heard */}
      <div className="mt-4 rounded-2xl bg-canvas px-4 py-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          <Ear className="h-3.5 w-3.5" aria-hidden="true" />
          What I heard
        </div>
        <p className="mt-1 text-sm leading-relaxed text-ink">
          {result.whatWasHeard}
        </p>
      </div>

      {/* Good Points */}
      {result.goodPoints.length > 0 && (
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            What sounded good
          </h3>
          <ul className="mt-2 space-y-1.5">
            {result.goodPoints.map((point, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-sm leading-snug text-ink"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-success"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Concrete Articulatory Tips */}
      {result.tips.length > 0 && (
        <div className="mt-4">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
            <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Mouth &amp; tongue tips
          </h3>
          <ul className="mt-2 space-y-2">
            {result.tips.map((tip, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-sm leading-snug text-ink"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-[11px] font-semibold text-accent">
                  {idx + 1}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Try Again Button */}
      <button
        id="try-again-btn"
        type="button"
        onClick={onTryAgain}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-border bg-canvas px-4 py-3 text-sm font-semibold text-ink transition active:scale-[0.98] hover:bg-subtle"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Try Again
      </button>
    </section>
  );
}
