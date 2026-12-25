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
      <circle cx="388" cy="120" r="88" fill="#F6C945" opacity="0.16" />
      <path
        d="M152 98 H380 C418 98 446 126 446 164 V308 C446 346 418 374 380 374 H212 L114 436 L142 374 C106 370 84 344 84 308 V164 C84 126 114 98 152 98 Z"
        fill="#0C2118"
      />
      <path
        d="M142 86 H370 C408 86 436 114 436 152 V296 C436 334 408 362 370 362 H202 L104 424 L132 362 C96 358 74 332 74 296 V152 C74 114 104 86 142 86 Z"
        fill="#FDF8EE"
        stroke="#1C1917"
        strokeWidth="12"
        strokeLinejoin="round"
      />
      <rect x="176" y="114" width="50" height="22" rx="6" fill="#1B4332" stroke="#1C1917" strokeWidth="5" />
      <rect x="230" y="114" width="50" height="22" rx="6" fill="#FAF5EB" stroke="#1C1917" strokeWidth="5" />
      <rect x="284" y="114" width="50" height="22" rx="6" fill="#D45B32" stroke="#1C1917" strokeWidth="5" />
      <path
        d="M168 258 V204 C168 164 206 152 255 152 C304 152 342 164 342 204 V258 Z"
        fill="#D45B32"
        stroke="#1C1917"
        strokeWidth="10"
        strokeLinejoin="round"
      />
      <path
        d="M214 258 V212 C214 189 232 178 255 178 C278 178 296 189 296 212 V258 Z"
        fill="#F6C945"
        stroke="#1C1917"
        strokeWidth="8"
        strokeLinejoin="round"
      />
      <path
        d="M138 264 C180 250 226 254 255 272 C284 254 330 250 372 264 V324 C330 310 284 314 255 332 C226 314 180 310 138 324 Z"
        fill="#FAF5EB"
        stroke="#1C1917"
        strokeWidth="10"
        strokeLinejoin="round"
      />
      <line x1="255" y1="272" x2="255" y2="332" stroke="#1C1917" strokeWidth="8" strokeLinecap="round" />
      <line x1="168" y1="286" x2="226" y2="288" stroke="#1C1917" strokeWidth="7" strokeLinecap="round" />
      <line x1="284" y1="288" x2="342" y2="286" stroke="#1C1917" strokeWidth="7" strokeLinecap="round" />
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
        "inline-flex items-baseline pt-[0.14em] font-brand-serif font-bold leading-none tracking-tight text-[#1C1917] select-none dark:text-[#FAF5EB]",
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
            className="fill-[#D45B32] dark:fill-[#E86B42]"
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
          "parla-pill inline-flex shrink-0 overflow-hidden",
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
