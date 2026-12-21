import * as React from "react";
import { cn } from "@/lib/utils";

export type ParlaLogoVariant = "wordmark" | "mark" | "lockup";
export type ParlaLogoSize = "sm" | "md" | "lg";

export interface ParlaLogoProps {
  variant?: ParlaLogoVariant;
  size?: ParlaLogoSize;
  subtitle?: string | null;
  align?: "center" | "left";
  className?: string;
}

const DEFAULT_TAGLINE = "Pričaj talijanski od prvog dana.";

const WORDMARK_SIZE_CLASSES: Record<ParlaLogoSize, string> = {
  sm: "text-xl",
  md: "text-2xl",
  lg: "text-4xl",
};

const MARK_SIZE_CLASSES: Record<ParlaLogoSize, string> = {
  sm: "size-8 rounded-xl",
  md: "size-10 rounded-xl",
  lg: "size-14 rounded-2xl",
};

const SUBTITLE_SIZE_CLASSES: Record<ParlaLogoSize, string> = {
  sm: "text-[11px]",
  md: "text-xs",
  lg: "text-sm",
};

export function ParlaMarkSvg({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <rect width="512" height="512" fill="#1B4332" />
      <path
        d="M178 96C188 86 204 88 212 100L250 148C254 153 249 160 243 157L180 122C170 115 169 104 178 96Z"
        fill="#D97706"
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M164 178V166H276C332 166 366 198 366 244C366 292 330 322 272 322H234V378C234 392 240 396 258 396H264V408H164V396H170C188 396 194 392 194 378V196C194 182 188 178 170 178H164ZM234 184V304H268C304 304 322 280 322 244C322 208 304 184 268 184H234Z"
        fill="#FAF9F6"
      />
    </svg>
  );
}

function ParlaWordmark({
  size,
  className,
}: {
  size: ParlaLogoSize;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline pt-[0.14em] font-brand-serif font-bold leading-none tracking-tight text-[#1B4332] select-none dark:text-[#FAF9F6]",
        WORDMARK_SIZE_CLASSES[size],
        className
      )}
    >
      <span className="relative inline-block">
        P
        <svg
          aria-hidden="true"
          viewBox="0 0 28 24"
          fill="none"
          className="pointer-events-none absolute -top-[0.2em] left-[0.04em] h-[0.38em] w-[0.44em]"
        >
          <path
            d="M4.2 3.2C6.4 1.2 9.8 1.6 11.4 4.1L23.4 19.6C24.2 20.6 23.2 21.9 22 21.3L4.4 9.7C2.1 8.1 1.9 5.2 4.2 3.2Z"
            fill="#D97706"
          />
        </svg>
      </span>
      <span>arla</span>
    </span>
  );
}

export function ParlaLogo({
  variant = "wordmark",
  size = "md",
  subtitle = DEFAULT_TAGLINE,
  align = "center",
  className,
}: ParlaLogoProps) {
  if (variant === "mark") {
    return (
      <span
        aria-label="Parla"
        className={cn(
          "inline-flex shrink-0 overflow-hidden shadow-xs ring-1 ring-black/10 dark:ring-white/15",
          MARK_SIZE_CLASSES[size],
          className
        )}
      >
        <ParlaMarkSvg className="size-full" />
      </span>
    );
  }

  if (variant === "lockup") {
    return (
      <div
        className={cn(
          "flex flex-col gap-1.5",
          align === "center" ? "items-center text-center" : "items-start text-left",
          className
        )}
      >
        <ParlaWordmark size={size} />
        {subtitle && (
          <p
            className={cn(
              "font-medium tracking-tight text-muted-foreground",
              SUBTITLE_SIZE_CLASSES[size]
            )}
          >
            {subtitle}
          </p>
        )}
      </div>
    );
  }

  return <ParlaWordmark size={size} className={className} />;
}
