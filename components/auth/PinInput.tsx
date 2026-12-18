"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

const PIN_LENGTH = 6;

interface PinInputProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  showPinLabel: string;
  hidePinLabel: string;
  digitAriaTemplate?: string;
  hint?: string;
  error?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  autoComplete?: "current-password" | "new-password" | "off";
  id?: string;
}

export function PinInput({
  value,
  onChange,
  label,
  showPinLabel,
  hidePinLabel,
  digitAriaTemplate = "Digit {index} of 6",
  hint,
  error = false,
  disabled = false,
  autoFocus = false,
  autoComplete = "off",
  id,
}: PinInputProps) {
  const generatedId = React.useId();
  const groupId = id ?? generatedId;
  const labelId = `${groupId}-label`;
  const hintId = hint ? `${groupId}-hint` : undefined;

  const [revealed, setRevealed] = React.useState(false);
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);

  const digits = React.useMemo(() => {
    const clean = value.replace(/\D/g, "").slice(0, PIN_LENGTH);
    return Array.from({ length: PIN_LENGTH }, (_, i) => clean[i] ?? "");
  }, [value]);

  const commitDigits = (nextDigits: string[]) => {
    onChange(nextDigits.join("").slice(0, PIN_LENGTH));
  };

  const focusBox = (index: number) => {
    const clamped = Math.max(0, Math.min(PIN_LENGTH - 1, index));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  };

  const handleChange = (
    index: number,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const raw = event.target.value.replace(/\D/g, "");
    if (!raw) {
      const next = [...digits];
      next[index] = "";
      commitDigits(next);
      return;
    }

    // Handle multi-digit input (e.g. mobile autofill or fast typing)
    if (raw.length > 1) {
      const next = [...digits];
      const start = raw.length >= PIN_LENGTH ? 0 : index;
      for (let i = 0; i < raw.length && start + i < PIN_LENGTH; i += 1) {
        next[start + i] = raw[i];
      }
      commitDigits(next);
      const targetFocus = Math.min(PIN_LENGTH - 1, start + raw.length);
      focusBox(targetFocus);
      return;
    }

    const next = [...digits];
    next[index] = raw;
    commitDigits(next);
    if (index < PIN_LENGTH - 1) {
      focusBox(index + 1);
    }
  };

  const handleKeyDown = (
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === "Backspace") {
      event.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = "";
        commitDigits(next);
      } else if (index > 0) {
        next[index - 1] = "";
        commitDigits(next);
        focusBox(index - 1);
      }
      return;
    }

    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusBox(index - 1);
      return;
    }

    if (event.key === "ArrowRight" && index < PIN_LENGTH - 1) {
      event.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (
    index: number,
    event: React.ClipboardEvent<HTMLInputElement>
  ) => {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    event.preventDefault();

    const next = [...digits];
    const start = pasted.length >= PIN_LENGTH ? 0 : index;
    for (let i = 0; i < pasted.length && start + i < PIN_LENGTH; i += 1) {
      next[start + i] = pasted[i];
    }
    commitDigits(next);
    const nextFocus = Math.min(PIN_LENGTH - 1, start + pasted.length);
    focusBox(nextFocus);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span
          id={labelId}
          className="text-xs font-medium text-foreground"
        >
          {label}
        </span>
        <button
          type="button"
          onClick={() => setRevealed((prev) => !prev)}
          aria-pressed={revealed}
          disabled={disabled}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          {revealed ? (
            <EyeOff aria-hidden="true" className="size-3.5" />
          ) : (
            <Eye aria-hidden="true" className="size-3.5" />
          )}
          <span>{revealed ? hidePinLabel : showPinLabel}</span>
        </button>
      </div>

      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}

      <div
        role="group"
        aria-labelledby={labelId}
        aria-describedby={hintId}
        className="grid grid-cols-6 gap-2"
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type={revealed ? "text" : "password"}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            autoComplete={index === 0 ? autoComplete : "off"}
            autoFocus={autoFocus && index === 0}
            disabled={disabled}
            value={digit}
            aria-label={digitAriaTemplate.replace("{index}", String(index + 1))}
            aria-invalid={error || undefined}
            onChange={(e) => handleChange(index, e)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={(e) => handlePaste(index, e)}
            onFocus={(e) => e.currentTarget.select()}
            className={cn(
              "min-h-[48px] w-full rounded-xl border bg-background text-center font-mono text-base font-semibold text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
              error
                ? "border-destructive/60 focus-visible:ring-destructive"
                : digit
                  ? "border-primary/50 bg-primary/[0.03]"
                  : "border-border"
            )}
          />
        ))}
      </div>
    </div>
  );
}
