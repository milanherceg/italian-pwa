"use client";

import * as React from "react";
import {
  AlertTriangle,
  BookmarkCheck,
  BookmarkPlus,
  Camera,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Info,
  Loader2,
  Sparkles,
  Trash2,
  Utensils,
  Volume2,
  WifiOff,
  FileText,
} from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { speakItalian } from "@/lib/audio/italian-tts";
import { normalizeLemma } from "@/lib/schemas/story";
import { saveVocabularyCardToSrs } from "@/lib/study-db";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

export type ScanMode = "menu" | "sign";

export interface ScannedMenuItem {
  italianName: string;
  croatianTranslation: string;
  whatItActuallyIs: string;
  dietaryTags: string[];
  orderPhrase: string;
  price?: string;
}

export interface ScannedSignItem {
  italianText: string;
  croatianTranslation: string;
  whatToDo: string;
  urgency: "info" | "warning" | "important";
}

export type ScanResultRecord =
  | {
      id: string;
      mode: "menu";
      title: string;
      scannedAt: string;
      items: ScannedMenuItem[];
    }
  | {
      id: string;
      mode: "sign";
      title: string;
      scannedAt: string;
      items: ScannedSignItem[];
    };

const SCAN_HISTORY_PREFIX = "parla_travel_scans_v1";
const ACTIVE_USER_ID_KEY = "italiano_active_user_id";
const MAX_SAVED_SCANS = 5;
const TARGET_MAX_BYTES = 400 * 1024;

function getScanHistoryKey(): string {
  if (typeof window === "undefined") return SCAN_HISTORY_PREFIX;
  try {
    const uid = window.localStorage.getItem(ACTIVE_USER_ID_KEY)?.trim();
    return uid ? `${SCAN_HISTORY_PREFIX}:${uid}` : SCAN_HISTORY_PREFIX;
  } catch {
    return SCAN_HISTORY_PREFIX;
  }
}

function readScanHistory(): ScanResultRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getScanHistoryKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ScanResultRecord[]).slice(0, MAX_SAVED_SCANS) : [];
  } catch {
    return [];
  }
}

function writeScanHistory(records: ScanResultRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getScanHistoryKey(),
      JSON.stringify(records.slice(0, MAX_SAVED_SCANS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

async function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Sažimanje slike nije uspjelo."));
      },
      "image/jpeg",
      quality
    );
  });
}

async function compressImageForScan(file: File): Promise<{
  blob: Blob;
  previewUrl: string;
  sizeKb: number;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Nije moguće učitati odabranu sliku."));
      el.src = objectUrl;
    });

    const maxWidth = 1280;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("2D kontekst platna nije dostupan.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    let blob = await canvasToJpegBlob(canvas, 0.78);
    if (blob.size > TARGET_MAX_BYTES) {
      blob = await canvasToJpegBlob(canvas, 0.6);
    }
    if (blob.size > TARGET_MAX_BYTES) {
      blob = await canvasToJpegBlob(canvas, 0.45);
    }

    return {
      blob,
      previewUrl: URL.createObjectURL(blob),
      sizeKb: Math.max(1, Math.round(blob.size / 1024)),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function formatScanTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("hr-HR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function MenuScanner() {
  const { settings } = useSettings();
  const [mode, setMode] = React.useState<ScanMode>("menu");
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [compressedSizeKb, setCompressedSizeKb] = React.useState<number | null>(null);
  const [compressing, setCompressing] = React.useState(false);
  const [scanning, setScanning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [history, setHistory] = React.useState<ScanResultRecord[]>([]);
  const [activeScan, setActiveScan] = React.useState<ScanResultRecord | null>(null);

  const [savedSrsKeys, setSavedSrsKeys] = React.useState<Set<string>>(() => new Set());
  const [savingSrsKey, setSavingSrsKey] = React.useState<string | null>(null);
  const [srsFeedback, setSrsFeedback] = React.useState<string | null>(null);

  const cameraInputRef = React.useRef<HTMLInputElement | null>(null);
  const galleryInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    const stored = readScanHistory();
    setHistory(stored);
    if (stored.length > 0) {
      setActiveScan(stored[0] ?? null);
    }
  }, []);

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleImagePicked = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setSrsFeedback(null);

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError(
        "Trenutno si offline. Za novo skeniranje potrebna je internetska veza, ali možeš pregledati zadnjih 5 spremljenih skeniranja ispod."
      );
      return;
    }

    setCompressing(true);
    let compressed: { blob: Blob; previewUrl: string; sizeKb: number };
    try {
      compressed = await compressImageForScan(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(compressed.previewUrl);
      setCompressedSizeKb(compressed.sizeKb);
    } catch (err) {
      setCompressing(false);
      setError(
        err instanceof Error
          ? err.message
          : "Nije moguće obraditi odabranu fotografiju."
      );
      return;
    }
    setCompressing(false);

    setScanning(true);
    try {
      const formData = new FormData();
      formData.append("mode", mode);
      formData.append("image", compressed.blob, "scan.jpg");

      const res = await fetch("/api/scan-menu", {
        method: "POST",
        body: formData,
      });

      const payload = (await res.json().catch(() => null)) as
        | {
            error?: string;
            mode?: ScanMode;
            title?: string;
            items?: ScannedMenuItem[] | ScannedSignItem[];
          }
        | null;

      if (!res.ok || !payload || !payload.items) {
        throw new Error(
          payload?.error ?? "Skeniranje nije uspjelo. Pokušaj ponovno."
        );
      }

      const record: ScanResultRecord =
        payload.mode === "sign"
          ? {
              id: `scan-${Date.now()}`,
              mode: "sign",
              title: payload.title || "Znak / Obavijest",
              scannedAt: new Date().toISOString(),
              items: payload.items as ScannedSignItem[],
            }
          : {
              id: `scan-${Date.now()}`,
              mode: "menu",
              title: payload.title || "Jelovnik",
              scannedAt: new Date().toISOString(),
              items: payload.items as ScannedMenuItem[],
            };

      const nextHistory = [record, ...history].slice(0, MAX_SAVED_SCANS);
      setHistory(nextHistory);
      writeScanHistory(nextHistory);
      setActiveScan(record);
      triggerHaptic("correct");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Neočekivana greška pri skeniranju."
      );
    } finally {
      setScanning(false);
    }
  };

  const handleSaveToSrs = async (params: {
    key: string;
    italian: string;
    croatian: string;
    exampleIt?: string;
    exampleHr?: string;
  }) => {
    if (savedSrsKeys.has(params.key) || savingSrsKey) return;
    setSavingSrsKey(params.key);
    setSrsFeedback(null);
    try {
      await saveVocabularyCardToSrs({
        cardType: "vocabulary",
        lemma: normalizeLemma(params.italian) || params.italian.toLowerCase(),
        frontItalian: params.italian,
        backEnglish: params.croatian,
        exampleIt: params.exampleIt,
        exampleHr: params.exampleHr,
        sourceLabel: "Putni skener",
      });
      setSavedSrsKeys((prev) => new Set(prev).add(params.key));
      setSrsFeedback(`Spremljeno: "${params.italian}"`);
      triggerHaptic("tap");
    } catch (err) {
      setSrsFeedback(
        err instanceof Error ? err.message : "Nije moguće spremiti riječ."
      );
    } finally {
      setSavingSrsKey(null);
    }
  };

  const handleClearHistory = () => {
    setHistory([]);
    writeScanHistory([]);
    setActiveScan(null);
  };

  const isBusy = compressing || scanning;

  return (
    <div className="space-y-4">
      {/* Capture & Mode Card */}
      <Card className="border-border/80 bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Sparkles aria-hidden="true" className="size-4 text-primary shrink-0" />
                <h2 className="text-base font-semibold text-foreground">
                  AI Skener jelovnika i znakova
                </h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Fotografija se automatski sažima na uređaju (&lt; 400 KB) za brzi rad na mobilnoj mreži. Zadnjih 5 skeniranja čuva se offline.
              </p>
            </div>
          </div>

          {/* Mode selector pills */}
          <div
            role="tablist"
            aria-label="Način skeniranja"
            className="grid grid-cols-2 gap-2 rounded-xl bg-muted/60 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "menu"}
              disabled={isBusy}
              onClick={() => setMode("menu")}
              className={cn(
                "flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors",
                mode === "menu"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Utensils aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">Jelovnik / Hrana</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "sign"}
              disabled={isBusy}
              onClick={() => setMode("sign")}
              className={cn(
                "flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors",
                mode === "sign"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileText aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">Znak / Obavijest / Račun</span>
            </button>
          </div>

          {/* Hidden file inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              void handleImagePicked(file);
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              void handleImagePicked(file);
            }}
          />

          {/* Action Buttons */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Button
              type="button"
              size="lg"
              disabled={isBusy}
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-12 w-full justify-center gap-2 text-sm font-semibold"
            >
              {isBusy ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Camera aria-hidden="true" className="size-4" />
              )}
              <span>{isBusy ? "Obrađujem fotografiju…" : "Slikaj kamerom"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isBusy}
              onClick={() => galleryInputRef.current?.click()}
              className="min-h-12 w-full justify-center gap-2 text-sm font-semibold"
            >
              <ImageIcon aria-hidden="true" className="size-4" />
              <span>Odaberi iz galerije</span>
            </Button>
          </div>

          {/* Preview + Status */}
          {previewUrl && (
            <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/30 p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Pregled fotografije za skeniranje"
                className="size-14 rounded-lg object-cover border border-border/60 shrink-0"
              />
              <div className="min-w-0 flex-1 text-xs">
                <p className="font-medium text-foreground">
                  {compressing
                    ? "Sažimanje fotografije…"
                    : scanning
                      ? "AI čita tekst i priprema objašnjenja…"
                      : "Fotografija je spremna"}
                </p>
                {compressedSizeKb !== null && (
                  <p className="mt-0.5 text-muted-foreground">
                    Optimizirana veličina: {compressedSizeKb} KB
                  </p>
                )}
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive"
            >
              <WifiOff aria-hidden="true" className="size-4 mt-0.5 shrink-0" />
              <span className="min-w-0 flex-1">{error}</span>
            </div>
          )}

          {srsFeedback && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
              <span>{srsFeedback}</span>
            </div>
          )}
        </div>
      </Card>

      {/* Saved Offline History Selector */}
      {history.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Clock aria-hidden="true" className="size-3.5" />
              <span>Zadnja skeniranja (dostupno offline)</span>
            </div>
            <button
              type="button"
              onClick={handleClearHistory}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors"
            >
              <Trash2 aria-hidden="true" className="size-3" />
              <span>Očisti</span>
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {history.map((rec) => {
              const isSelected = activeScan?.id === rec.id;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => setActiveScan(rec)}
                  className={cn(
                    "shrink-0 rounded-xl border px-3 py-2 text-left transition-colors min-h-11",
                    isSelected
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/70 bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {rec.mode === "menu" ? (
                      <Utensils aria-hidden="true" className="size-3.5 text-primary" />
                    ) : (
                      <FileText aria-hidden="true" className="size-3.5 text-primary" />
                    )}
                    <span className="max-w-[140px] truncate">{rec.title}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {formatScanTime(rec.scannedAt)} · {rec.items.length}{" "}
                    {rec.items.length === 1 ? "stavka" : "stavki"}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Scan Results */}
      {activeScan && activeScan.mode === "menu" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <h3 className="text-sm font-semibold text-foreground">
              {activeScan.title}
            </h3>
            <Badge variant="secondary">{activeScan.items.length} jela</Badge>
          </div>

          <div className="grid gap-3">
            {activeScan.items.map((item, idx) => {
              const srsKey = `menu:${item.italianName.toLowerCase()}`;
              const isSaved = savedSrsKeys.has(srsKey);
              const isSaving = savingSrsKey === srsKey;

              return (
                <Card
                  key={`${item.italianName}-${idx}`}
                  className="border-border/80 bg-card p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <h4 className="text-base font-bold text-foreground break-words">
                          {item.italianName}
                        </h4>
                        {item.price && (
                          <span className="text-xs font-semibold text-primary">
                            {item.price}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm font-medium text-muted-foreground">
                        {item.croatianTranslation}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-foreground/90">
                    {item.whatItActuallyIs}
                  </p>

                  {item.dietaryTags.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {item.dietaryTags.map((tag) => (
                        <Badge
                          key={tag}
                          variant="outline"
                          className="text-[11px] font-medium"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        speakItalian(item.orderPhrase, {
                          rate: settings.defaultPlaybackSpeed,
                        })
                      }
                      className="min-h-10 gap-1.5 text-xs font-semibold"
                    >
                      <Volume2 aria-hidden="true" className="size-3.5" />
                      <span>Izgovori konobaru</span>
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant={isSaved ? "ghost" : "outline"}
                      disabled={isSaved || isSaving}
                      onClick={() =>
                        void handleSaveToSrs({
                          key: srsKey,
                          italian: item.italianName,
                          croatian: `${item.croatianTranslation} — ${item.whatItActuallyIs}`,
                          exampleIt: item.orderPhrase,
                          exampleHr: `Naručivanje: ${item.croatianTranslation}`,
                        })
                      }
                      className="min-h-10 gap-1.5 text-xs font-semibold"
                    >
                      {isSaved ? (
                        <>
                          <BookmarkCheck aria-hidden="true" className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Spremljeno ✓</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus aria-hidden="true" className="size-3.5" />
                          <span>Spremi riječ</span>
                        </>
                      )}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {activeScan && activeScan.mode === "sign" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <h3 className="text-sm font-semibold text-foreground">
              {activeScan.title}
            </h3>
            <Badge variant="secondary">
              {activeScan.items.length}{" "}
              {activeScan.items.length === 1 ? "obavijest" : "obavijesti"}
            </Badge>
          </div>

          <div className="grid gap-3">
            {activeScan.items.map((item, idx) => {
              const srsKey = `sign:${item.italianText.slice(0, 40).toLowerCase()}`;
              const isSaved = savedSrsKeys.has(srsKey);
              const isSaving = savingSrsKey === srsKey;

              return (
                <Card
                  key={`${idx}-${item.italianText.slice(0, 16)}`}
                  className="border-border/80 bg-card p-4"
                >
                  <p className="text-sm font-bold text-foreground break-words">
                    “{item.italianText}”
                  </p>
                  <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                    {item.croatianTranslation}
                  </p>

                  <div
                    className={cn(
                      "mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs sm:text-sm leading-relaxed",
                      item.urgency === "warning"
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                        : item.urgency === "important"
                          ? "border-primary/40 bg-primary/10 text-foreground"
                          : "border-border/70 bg-muted/40 text-foreground"
                    )}
                  >
                    {item.urgency === "warning" ? (
                      <AlertTriangle aria-hidden="true" className="size-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <Info aria-hidden="true" className="size-4 mt-0.5 shrink-0 text-primary" />
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold block text-[11px] uppercase tracking-wider opacity-80">
                        Što trebaš napraviti
                      </span>
                      <span className="mt-0.5 block">{item.whatToDo}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        speakItalian(item.italianText, {
                          rate: settings.defaultPlaybackSpeed,
                        })
                      }
                      className="min-h-10 gap-1.5 text-xs font-semibold"
                    >
                      <Volume2 aria-hidden="true" className="size-3.5" />
                      <span>Poslušaj tekst</span>
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant={isSaved ? "ghost" : "outline"}
                      disabled={isSaved || isSaving}
                      onClick={() =>
                        void handleSaveToSrs({
                          key: srsKey,
                          italian: item.italianText,
                          croatian: item.croatianTranslation,
                          exampleHr: item.whatToDo,
                        })
                      }
                      className="min-h-10 gap-1.5 text-xs font-semibold"
                    >
                      {isSaved ? (
                        <>
                          <BookmarkCheck aria-hidden="true" className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Spremljeno ✓</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus aria-hidden="true" className="size-3.5" />
                          <span>Spremi riječ</span>
                        </>
                      )}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
