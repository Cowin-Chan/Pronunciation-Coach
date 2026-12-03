"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { LanguageConfig } from "@/lib/types";

interface LanguageSelectorProps {
  languages: LanguageConfig[];
  selected: LanguageConfig;
  onSelect: (languageId: string) => void;
}

export function LanguageSelector({
  languages,
  selected,
  onSelect,
}: LanguageSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(event: MouseEvent | TouchEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id="language-selector-btn"
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-full border border-stone-border bg-surface px-3 py-1.5 text-sm font-medium text-ink shadow-[0_1px_2px_rgba(26,29,36,0.04)] transition active:scale-[0.97] hover:border-ink-faint/50"
      >
        <span aria-hidden="true" className="text-base leading-none">
          {selected.flag}
        </span>
        <span>{selected.nativeName}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-ink-muted transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Choose language"
          className="absolute right-0 z-30 mt-2 w-52 overflow-hidden rounded-2xl border border-stone-border bg-surface p-1.5 shadow-[0_12px_32px_-8px_rgba(26,29,36,0.14)] animate-fade-up"
        >
          {languages.map((lang) => {
            const isSelected = lang.id === selected.id;
            return (
              <button
                key={lang.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={!lang.available}
                onClick={() => {
                  if (lang.available) {
                    onSelect(lang.id);
                    setOpen(false);
                  }
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition ${
                  lang.available
                    ? isSelected
                      ? "bg-subtle font-semibold text-ink"
                      : "text-ink hover:bg-canvas"
                    : "cursor-not-allowed text-ink-faint opacity-75"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span aria-hidden="true" className="text-base">
                    {lang.flag}
                  </span>
                  <span>
                    {lang.name}
                    <span className="ml-1.5 text-xs font-normal text-ink-muted">
                      {lang.nativeName}
                    </span>
                  </span>
                </span>
                {isSelected ? (
                  <Check className="h-4 w-4 text-accent" aria-hidden="true" />
                ) : !lang.available ? (
                  <span className="rounded-full bg-subtle px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                    Soon
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
