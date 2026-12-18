"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  FileText,
  ImagePlus,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

type ImportTab = "paste" | "photo";

interface ImportStoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Compresses and resizes a camera or gallery photo on an HTML `<canvas>`
 * (max width 1600px, JPEG quality 0.8) so mobile photos stay lightweight.
 */
async function compressImageOnCanvas(file: File): Promise<{
  blob: Blob;
  previewUrl: string;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image."));
      el.src = objectUrl;
    });

    const maxWidth = 1600;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error("Failed to compress image."));
        },
        "image/jpeg",
        0.8
      );
    });

    return {
      blob,
      previewUrl: URL.createObjectURL(blob),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ImportStoryModal({
  open,
  onOpenChange,
}: ImportStoryModalProps) {
  const router = useRouter();
  const { t, lang } = useTranslation();
  const [tab, setTab] = React.useState<ImportTab>("paste");
  const [text, setText] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [targetLevel, setTargetLevel] = React.useState<CefrLevel>("A2");
  const [compressedBlob, setCompressedBlob] = React.useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [compressing, setCompressing] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const cameraInputRef = React.useRef<HTMLInputElement | null>(null);
  const uploadInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectImage = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      const { blob, previewUrl: nextPreview } =
        await compressImageOnCanvas(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setCompressedBlob(blob);
      setPreviewUrl(nextPreview);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not process selected image."
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || compressing) return;
    setError(null);

    if (tab === "paste" && text.trim().length < 10) {
      setError(t.importModal.errorTooShort);
      return;
    }
    if (tab === "photo" && !compressedBlob) {
      setError(t.importModal.errorNoPhoto);
      return;
    }

    setSubmitting(true);
    try {
      let response: Response;
      if (tab === "photo" && compressedBlob) {
        const formData = new FormData();
        formData.append("image", compressedBlob, "import.jpg");
        formData.append("targetLevel", targetLevel);
        formData.append("nativeLanguage", lang);
        if (title.trim()) formData.append("title", title.trim());
        response = await fetch("/api/reader/import", {
          method: "POST",
          body: formData,
        });
      } else {
        response = await fetch("/api/reader/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: text.trim(),
            targetLevel,
            nativeLanguage: lang,
            ...(title.trim() ? { title: title.trim() } : {}),
          }),
        });
      }

      const payload = (await response.json()) as {
        storyId?: string;
        error?: string;
      };

      if (!response.ok || !payload.storyId) {
        throw new Error(payload.error ?? t.importModal.errorFailed);
      }

      onOpenChange(false);
      router.push(`/reader/${encodeURIComponent(payload.storyId)}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not import content."
      );
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={t.importModal.title}
      subtitle={t.importModal.subtitle}
      className="max-w-xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {/* Two Tabs: Paste Text | Photo / Camera */}
        <div
          role="tablist"
          aria-label="Import source"
          className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-secondary p-1"
        >
          {(
            [
              { id: "paste", label: t.importModal.tabPaste, icon: FileText },
              { id: "photo", label: t.importModal.tabPhoto, icon: Camera },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(id);
                  setError(null);
                }}
                className={cn(
                  "flex min-h-11 items-center justify-center gap-2 rounded-lg text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-card font-semibold text-primary shadow-xs"
                    : "font-medium text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {tab === "paste" ? (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="import-paste-text"
              className="text-xs font-medium text-foreground"
            >
              {t.importModal.textLabel}
            </label>
            <textarea
              id="import-paste-text"
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.importModal.textPlaceholder}
              className="w-full rounded-xl border border-input bg-background p-3 text-base leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:text-sm"
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => void handleSelectImage(e.target.files?.[0])}
            />
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => void handleSelectImage(e.target.files?.[0])}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-12 w-full"
              >
                <Camera aria-hidden="true" />
                <span>{t.importModal.takePhoto}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => uploadInputRef.current?.click()}
                className="min-h-12 w-full"
              >
                <Upload aria-hidden="true" />
                <span>{t.importModal.uploadImage}</span>
              </Button>
            </div>

            {compressing ? (
              <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-border bg-secondary/40 text-xs text-muted-foreground">
                <Loader2 aria-hidden="true" className="mr-2 size-4 animate-spin" />
                {t.importModal.compressing}
              </div>
            ) : previewUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-border bg-secondary/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Selected import preview"
                  className="max-h-48 w-full object-contain"
                />
                <span className="absolute bottom-2 right-2 rounded-md bg-card/90 px-2 py-0.5 font-mono text-[10px] text-muted-foreground shadow-xs">
                  {compressedBlob
                    ? `${Math.round(compressedBlob.size / 1024)} KB`
                    : "Ready"}
                </span>
              </div>
            ) : (
              <div className="flex h-32 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-secondary/30 px-4 text-center text-xs text-muted-foreground">
                <ImagePlus aria-hidden="true" className="size-5" />
                <span>
                  Snap a book page, sign, or menu. Photos are compressed
                  automatically before upload.
                </span>
              </div>
            )}
          </div>
        )}

        {/* Target CEFR Level & Optional Title */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-foreground">
              {t.importModal.targetLevelLabel}
            </span>
            <div
              role="group"
              aria-label="Target CEFR level"
              className="grid grid-cols-4 gap-1 rounded-xl border border-border bg-secondary p-1"
            >
              {CEFR_LEVELS.map((lvl) => {
                const active = targetLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTargetLevel(lvl)}
                    className={cn(
                      "min-h-10 rounded-lg text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "bg-card font-semibold text-primary shadow-xs"
                        : "font-medium text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="import-custom-title"
              className="text-xs font-medium text-foreground"
            >
              {t.importModal.titleLabel} ({t.common.optional})
            </label>
            <input
              id="import-custom-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.importModal.titlePlaceholder}
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:text-sm"
            />
          </div>
        </div>

        {error && (
          <p className="text-xs text-destructive" role="alert">
            {error}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={submitting || compressing}
          className="w-full"
        >
          {submitting ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" />
              <span>{t.importModal.submittingButton}</span>
            </>
          ) : (
            <>
              <Sparkles aria-hidden="true" />
              <span>{t.importModal.submitButton}</span>
            </>
          )}
        </Button>
      </form>
    </Drawer>
  );
}
