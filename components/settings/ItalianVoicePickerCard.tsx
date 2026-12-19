"use client";

import * as React from "react";
import { Check, Play, Sparkles, Volume2 } from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getPreferredItalianVoiceURI,
  isSpeechSynthesisSupported,
  setPreferredItalianVoiceURI,
  speakItalian,
  stopItalianSpeech,
  subscribeItalianVoices,
  type TtsPlaybackRate,
} from "@/lib/audio/italian-tts";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

const SAMPLE_PHRASE = "Ciao! Benvenuto su Parla. Prendiamo un caffè insieme?";

function getVoiceQualityLabel(voice: SpeechSynthesisVoice): string | null {
  const name = voice.name.toLowerCase();
  if (/enhanced|premium|natural|neural/.test(name)) return "Visoka kvaliteta";
  if (/google|alice|federica|luca|elsa|diego/.test(name)) return "Preporučeno";
  return null;
}

export function ItalianVoicePickerCard() {
  const { settings, updateSetting } = useSettings();
  const [voices, setVoices] = React.useState<SpeechSynthesisVoice[]>([]);
  const [supported, setSupported] = React.useState(true);
  const [playingId, setPlayingId] = React.useState<string | null>(null);
  const [overrideUri, setOverrideUri] = React.useState<
    string | null | undefined
  >(undefined);

  React.useEffect(() => {
    const stored = getPreferredItalianVoiceURI();
    if (stored && stored !== settings.preferredVoiceURI) {
      updateSetting("preferredVoiceURI", stored);
    }
    return subscribeItalianVoices((list) => {
      setSupported(isSpeechSynthesisSupported());
      setVoices(list);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  const activeUri =
    overrideUri !== undefined
      ? overrideUri
      : (settings.preferredVoiceURI ?? null);

  const handleSelectVoice = (uri: string | null) => {
    triggerHaptic("tap");
    setOverrideUri(uri);
    setPreferredItalianVoiceURI(uri);
    updateSetting("preferredVoiceURI", uri);
  };

  const handlePreviewVoice = (uri: string | null, rowKey: string) => {
    triggerHaptic("tap");
    if (playingId === rowKey) {
      stopItalianSpeech();
      setPlayingId(null);
      return;
    }

    setPlayingId(rowKey);
    void speakItalian(SAMPLE_PHRASE, {
      rate: (settings.defaultPlaybackSpeed as TtsPlaybackRate) ?? 1.0,
      useApiCache: false,
      voiceURI: uri,
      onEnd: () => {
        setPlayingId((curr) => (curr === rowKey ? null : curr));
      },
      onError: () => {
        setPlayingId((curr) => (curr === rowKey ? null : curr));
      },
    });
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-secondary/35 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Volume2 aria-hidden="true" className="size-4 text-primary" />
            <span>Talijanski glas (izgovor)</span>
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Odaberi glas uređaja za izgovor talijanskih fraza i isprobaj ga
            odmah bez čekanja.
          </p>
        </div>
        {voices.length > 0 && (
          <Badge variant="secondary" className="shrink-0 text-[11px]">
            {voices.length}{" "}
            {voices.length === 1
              ? "glas"
              : voices.length < 5
                ? "glasa"
                : "glasova"}
          </Badge>
        )}
      </div>

      {!supported ? (
        <p className="rounded-xl border border-border/70 bg-background/70 px-3 py-2.5 text-xs text-muted-foreground">
          Ovaj preglednik ne podržava Web Speech glasove uređaja.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {/* Automatic (recommended) option */}
          <div
            className={cn(
              "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors",
              activeUri === null
                ? "border-primary/45 bg-primary/8"
                : "border-border/70 bg-card/80 hover:border-primary/30"
            )}
          >
            <button
              type="button"
              onClick={() => handleSelectVoice(null)}
              aria-pressed={activeUri === null}
              className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border",
                  activeUri === null
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-transparent"
                )}
              >
                <Check aria-hidden="true" className="size-3" strokeWidth={3} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-medium text-foreground">
                    Automatski (preporučeno)
                  </span>
                  <Badge variant="accent" className="gap-1 text-[10px]">
                    <Sparkles aria-hidden="true" className="size-2.5" />
                    Najbolji dostupan
                  </Badge>
                </div>
                <p className="truncate text-[11px] text-muted-foreground">
                  Automatski bira najprirodniji talijanski glas na uređaju
                </p>
              </div>
            </button>
            <Button
              type="button"
              size="sm"
              variant={playingId === "__auto__" ? "default" : "outline"}
              onClick={() => handlePreviewVoice(null, "__auto__")}
              className="min-h-9 shrink-0 gap-1.5 px-3 text-xs"
            >
              <Play aria-hidden="true" className="size-3" />
              <span>Preslušaj</span>
            </Button>
          </div>

          {voices.length <= 1 && (
            <p className="rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs text-muted-foreground">
              {voices.length === 0
                ? "Preglednik trenutno ne prikazuje dodatne lokalne talijanske glasove — koristi se zadani it-IT izgovor sustava."
                : "Ovaj preglednik trenutno izlaže samo jedan zadani talijanski glas uređaja."}
            </p>
          )}

          {voices.map((voice) => {
            const isSelected = activeUri === voice.voiceURI;
            const quality = getVoiceQualityLabel(voice);
            const rowKey = voice.voiceURI;
            const isPlaying = playingId === rowKey;
            return (
              <div
                key={`${voice.voiceURI}-${voice.name}`}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors",
                  isSelected
                    ? "border-primary/45 bg-primary/8"
                    : "border-border/70 bg-card/80 hover:border-primary/30"
                )}
              >
                <button
                  type="button"
                  onClick={() => handleSelectVoice(voice.voiceURI)}
                  aria-pressed={isSelected}
                  className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full border",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-transparent"
                    )}
                  >
                    <Check
                      aria-hidden="true"
                      className="size-3"
                      strokeWidth={3}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-foreground">
                        {voice.name}
                      </span>
                      <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                        {voice.lang}
                      </span>
                      {quality && (
                        <Badge variant="secondary" className="text-[10px]">
                          {quality}
                        </Badge>
                      )}
                    </div>
                  </div>
                </button>
                <Button
                  type="button"
                  size="sm"
                  variant={isPlaying ? "default" : "outline"}
                  onClick={() => handlePreviewVoice(voice.voiceURI, rowKey)}
                  className="min-h-9 shrink-0 gap-1.5 px-3 text-xs"
                >
                  <Play aria-hidden="true" className="size-3" />
                  <span>Preslušaj</span>
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
