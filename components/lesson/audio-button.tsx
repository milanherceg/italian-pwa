"use client";

import * as React from "react";
import { Square, Volume2 } from "lucide-react";
import {
  speakItalian,
  stopItalianSpeech,
  type TtsPlaybackRate,
} from "@/lib/audio/italian-tts";
import { cn } from "@/lib/utils";

interface AudioButtonProps {
  text: string;
  showSlowButton?: boolean;
  className?: string;
}

export function AudioButton({
  text,
  showSlowButton = true,
  className,
}: AudioButtonProps) {
  const [activeRate, setActiveRate] = React.useState<TtsPlaybackRate | null>(
    null
  );
  const activeRateRef = React.useRef<TtsPlaybackRate | null>(null);

  React.useEffect(() => {
    activeRateRef.current = activeRate;
  }, [activeRate]);

  React.useEffect(() => {
    setActiveRate(null);
    return () => {
      if (activeRateRef.current !== null) {
        stopItalianSpeech();
      }
    };
  }, [text]);

  const handlePlay = (rate: TtsPlaybackRate) => {
    if (activeRate === rate) {
      stopItalianSpeech();
      setActiveRate(null);
      return;
    }

    speakItalian(text, {
      rate,
      onStart: () => setActiveRate(rate),
      onEnd: () => setActiveRate(null),
      onError: () => setActiveRate(null),
    });
  };

  return (
    <div className={cn("inline-flex items-center gap-1.5", className)}>
      <button
        type="button"
        onClick={() => handlePlay(1.0)}
        aria-label={
          activeRate === 1.0
            ? "Zaustavi talijanski zvuk"
            : "Reproduciraj talijanski zvuk normalnom brzinom"
        }
        className={cn(
          "inline-flex size-11 items-center justify-center rounded-lg border transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          activeRate === 1.0
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-card text-foreground hover:bg-accent hover:text-accent-foreground"
        )}
      >
        {activeRate === 1.0 ? (
          <Square aria-hidden="true" className="size-3.5 fill-current" />
        ) : (
          <Volume2 aria-hidden="true" className="size-4" />
        )}
      </button>

      {showSlowButton && (
        <button
          type="button"
          onClick={() => handlePlay(0.75)}
          aria-label={
            activeRate === 0.75
              ? "Zaustavi usporeni talijanski zvuk"
              : "Reproduciraj talijanski zvuk brzinom 0.75×"
          }
          className={cn(
            "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border px-2 text-xs font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            activeRate === 0.75
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-secondary/70 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          )}
        >
          0.75×
        </button>
      )}
    </div>
  );
}
