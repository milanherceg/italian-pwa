import * as React from "react";
import { cn } from "@/lib/utils";

export type ItalianMotifKind =
  | "pizza"
  | "vespa"
  | "colosseum"
  | "espresso"
  | "gondola"
  | "gelato"
  | "cypress"
  | "duomo";

export const ITALIAN_MOTIF_CYCLE: readonly ItalianMotifKind[] = [
  "espresso",
  "vespa",
  "pizza",
  "colosseum",
  "gelato",
  "gondola",
  "cypress",
  "duomo",
] as const;

/**
 * Subtle mid-century Italian travel-map / architectural drafting line pattern
 * placed behind the winding S-curve path to give texture without visual clutter.
 */
export function PathBackgroundPattern({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden rounded-3xl select-none",
        className
      )}
    >
      {/* Fine diagonal drafting stripes + vertical map meridian lines */}
      <svg
        className="h-full w-full text-parla-ink opacity-[0.055] dark:opacity-[0.09]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="parla-path-lines"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
          >
            {/* Subtle diagonal mid-century line */}
            <path
              d="M 0 48 L 48 0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
            {/* Horizontal map latitude hairline */}
            <path
              d="M 0 24 H 48"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.75"
              strokeDasharray="3 5"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#parla-path-lines)" />
      </svg>
    </div>
  );
}

/**
 * 8 Mid-Century Modern flat-vector Italian motifs (Pizza, Vespa, Colosseum,
 * Moka Espresso, Gondola, Gelato, Cypress/Olive, Duomo) placed along the path margins.
 */
export function PathItalianMotif({
  kind,
  className,
}: {
  kind: ItalianMotifKind;
  className?: string;
}) {
  switch (kind) {
    case "pizza":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          fill="none"
          className={cn("select-none", className)}
        >
          {/* Crust */}
          <path
            d="M12 16 Q32 8 52 16 L32 56 Z"
            fill="#F6C945"
            stroke="#1C1917"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M11 16 Q32 7 53 16 L49 22 Q32 15 15 22 Z"
            fill="#D45B32"
            stroke="#1C1917"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Pepperoni & basil */}
          <circle cx="29" cy="30" r="3.5" fill="#D45B32" stroke="#1C1917" strokeWidth="1.5" />
          <circle cx="37" cy="36" r="3.5" fill="#D45B32" stroke="#1C1917" strokeWidth="1.5" />
          <ellipse cx="28" cy="41" rx="3" ry="2" transform="rotate(-25 28 41)" fill="#1B4332" />
        </svg>
      );

    case "vespa":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          fill="none"
          className={cn("select-none", className)}
        >
          {/* Wheels */}
          <circle cx="17" cy="46" r="7" fill="#1C1917" />
          <circle cx="17" cy="46" r="3" fill="#FDF8EE" />
          <circle cx="47" cy="46" r="7" fill="#1C1917" />
          <circle cx="47" cy="46" r="3" fill="#FDF8EE" />
          {/* Body */}
          <path
            d="M12 42 C12 34 22 32 28 36 L38 36 L41 22 L47 22 L45 36 C51 36 54 40 53 45 L42 45 L39 40 L25 40 L22 45 L12 45 Z"
            fill="#7FA186"
            stroke="#1C1917"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Seat */}
          <path d="M18 33 H29 L27 29 H19 Z" fill="#D45B32" stroke="#1C1917" strokeWidth="1.8" />
          {/* Headlight */}
          <circle cx="49" cy="24" r="3.5" fill="#F6C945" stroke="#1C1917" strokeWidth="1.8" />
        </svg>
      );

    case "colosseum":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          fill="none"
          className={cn("select-none", className)}
        >
          <path
            d="M10 48 V22 H24 V27 H38 V22 H54 V48 Z"
            fill="#D45B32"
            stroke="#1C1917"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="10" y1="34" x2="54" y2="34" stroke="#1C1917" strokeWidth="2" />
          {/* Arches */}
          <path d="M16 48 V40 A3 3 0 0 1 22 40 V48 Z" fill="#FDF8EE" stroke="#1C1917" strokeWidth="1.5" />
          <path d="M29 48 V40 A3 3 0 0 1 35 40 V48 Z" fill="#FDF8EE" stroke="#1C1917" strokeWidth="1.5" />
          <path d="M42 48 V40 A3 3 0 0 1 48 40 V48 Z" fill="#FDF8EE" stroke="#1C1917" strokeWidth="1.5" />
          <path d="M16 34 V28 A3 3 0 0 1 22 28 V34 Z" fill="#FDF8EE" stroke="#1C1917" strokeWidth="1.5" />
          <path d="M29 34 V30 A3 3 0 0 1 35 30 V34 Z" fill="#FDF8EE" stroke="#1C1917" strokeWidth="1.5" />
          <path d="M42 34 V28 A3 3 0 0 1 48 28 V34 Z" fill="#FDF8EE" stroke="#1C1917" strokeWidth="1.5" />
        </svg>
      );

    case "espresso":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          fill="none"
          className={cn("select-none", className)}
        >
          {/* Steam */}
          <path d="M28 11 Q30 7 28 4" stroke="#D45B32" strokeWidth="2" strokeLinecap="round" />
          <path d="M36 12 Q38 8 36 5" stroke="#D45B32" strokeWidth="2" strokeLinecap="round" />
          {/* Moka Pot Top */}
          <polygon
            points="21,18 43,18 39,34 25,34"
            fill="#F6C945"
            stroke="#1C1917"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Knob */}
          <rect x="29" y="13" width="6" height="5" rx="1.5" fill="#1C1917" />
          {/* Handle */}
          <path d="M42 21 H48 C50 21 50 30 46 31 L40 31" stroke="#1C1917" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          {/* Moka Pot Base */}
          <polygon
            points="25,34 39,34 44,50 20,50"
            fill="#D45B32"
            stroke="#1C1917"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "gondola":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          fill="none"
          className={cn("select-none", className)}
        >
          {/* Water */}
          <path d="M8 46 Q20 42 32 46 T56 46" stroke="#2251D1" strokeWidth="3" strokeLinecap="round" />
          {/* Gondola hull */}
          <path
            d="M10 34 C18 44 46 44 54 32 L50 29 C44 37 22 37 14 31 Z"
            fill="#1C1917"
            stroke="#1C1917"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Cabin */}
          <rect x="25" y="27" width="12" height="7" rx="2" fill="#D45B32" stroke="#1C1917" strokeWidth="1.8" />
          {/* Prow */}
          <path d="M52 32 L56 22 L59 24" stroke="#F6C945" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case "gelato":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          fill="none"
          className={cn("select-none", className)}
        >
          {/* Scoops */}
          <circle cx="26" cy="24" r="9" fill="#D45B32" stroke="#1C1917" strokeWidth="2" />
          <circle cx="38" cy="25" r="8" fill="#7FA186" stroke="#1C1917" strokeWidth="2" />
          <circle cx="32" cy="17" r="8" fill="#FDF8EE" stroke="#1C1917" strokeWidth="2" />
          {/* Cone */}
          <polygon
            points="21,29 43,29 32,54"
            fill="#F6C945"
            stroke="#1C1917"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="25" y1="36" x2="39" y2="36" stroke="#1C1917" strokeWidth="1.5" />
          <line x1="28" y1="43" x2="36" y2="43" stroke="#1C1917" strokeWidth="1.5" />
        </svg>
      );

    case "cypress":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          fill="none"
          className={cn("select-none", className)}
        >
          <circle cx="44" cy="18" r="7" fill="#F6C945" stroke="#1C1917" strokeWidth="1.8" />
          <path
            d="M22 50 C17 34 22 18 28 11 C34 18 39 34 34 50 Z"
            fill="#1B4332"
            stroke="#1C1917"
            strokeWidth="2.2"
          />
          <rect x="26" y="49" width="4" height="6" fill="#1C1917" />
          <path d="M10 54 Q32 48 54 54" stroke="#7FA186" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case "duomo":
    default:
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          fill="none"
          className={cn("select-none", className)}
        >
          <rect x="18" y="34" width="28" height="18" fill="#FDF8EE" stroke="#1C1917" strokeWidth="2.2" />
          <path
            d="M17 34 C18 20 26 14 32 12 C38 14 46 20 47 34 Z"
            fill="#D45B32"
            stroke="#1C1917"
            strokeWidth="2.2"
          />
          <rect x="29" y="7" width="6" height="6" fill="#F6C945" stroke="#1C1917" strokeWidth="1.8" />
          <circle cx="32" cy="42" r="3.5" fill="#2251D1" />
        </svg>
      );
  }
}
