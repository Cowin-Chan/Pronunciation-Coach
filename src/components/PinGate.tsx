"use client";

import { useState } from "react";
import { Lock, ArrowRight, Loader2 } from "lucide-react";

interface PinGateProps {
  onVerified: (pin: string) => void;
}

export function PinGate({ onVerified }: PinGateProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = pin.trim();
    if (!trimmed) {
      setError("Enter your access PIN.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/pin-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: trimmed }),
      });

      const data = (await res.json()) as { valid?: boolean; error?: string };

      if (!res.ok || !data.valid) {
        setError(data.error || "Incorrect PIN. Please try again.");
        setSubmitting(false);
        return;
      }

      onVerified(trimmed);
    } catch {
      setError("Network error while verifying PIN. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-canvas px-6 pt-safe pb-safe">
      <div className="w-full max-w-sm rounded-3xl border border-stone-border bg-surface p-7 shadow-[0_12px_36px_-12px_rgba(26,29,36,0.08)] animate-fade-up">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>

        <h1 className="font-serif text-2xl font-medium tracking-tight text-ink">
          Personal Access PIN
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
          This pronunciation coach is PIN-protected. Enter your PIN once to
          unlock this device.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="app-pin-input" className="sr-only">
              Access PIN
            </label>
            <input
              id="app-pin-input"
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter PIN"
              className="w-full rounded-2xl border border-stone-border bg-canvas px-4 py-3.5 text-center font-mono text-lg tracking-[0.25em] text-ink placeholder:font-sans placeholder:tracking-normal placeholder:text-ink-faint focus:border-accent focus:outline-none"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger"
            >
              {error}
            </p>
          )}

          <button
            id="unlock-pin-btn"
            type="submit"
            disabled={submitting || pin.trim().length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3.5 text-sm font-semibold text-white transition active:scale-[0.98] hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Checking…
              </>
            ) : (
              <>
                Unlock Coach
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
