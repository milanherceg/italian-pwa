"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const ITALIAN_ACCENTS = ["à", "è", "é", "ì", "ò", "ù"] as const;

interface ItalianAccentBarProps {
  targetRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  className?: string;
}

export function ItalianAccentBar({
  targetRef,
  value,
  onChange,
  disabled = false,
  className,
}: ItalianAccentBarProps) {
  const handleInsert = (char: string) => {
    if (disabled) return;
    const el = targetRef.current;

    if (!el) {
      onChange(`${value}${char}`);
      return;
    }

    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const nextValue = `${value.slice(0, start)}${char}${value.slice(end)}`;
    onChange(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const caret = start + char.length;
      el.setSelectionRange(caret, caret);
    });
  };

  return (
    <div
      role="group"
      aria-label="Talijanska slova s naglascima"
      className={cn("grid grid-cols-6 gap-1.5", className)}
    >
      {ITALIAN_ACCENTS.map((char) => (
        <button
          key={char}
          type="button"
          disabled={disabled}
          onMouseDown={(e) => {
            // Keep focus on input/textarea so mobile virtual keyboard stays open
            e.preventDefault();
          }}
          onClick={() => handleInsert(char)}
          aria-label={`Umetni ${char}`}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-secondary/75 font-mono text-base font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-45"
        >
          {char}
        </button>
      ))}
    </div>
  );
}
