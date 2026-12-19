"use client";

import type { GestureSvgKey } from "@/lib/curriculum/italian-culture";
import { cn } from "@/lib/utils";

/**
 * Minimalist editorial line-art SVG illustrations for the 12 Italian gestures.
 * Uses Parla emerald (currentColor / primary) + terracotta (#D97706) motion accents.
 */
export function GestureSvg({
  svgKey,
  className,
}: {
  svgKey: GestureSvgKey;
  className?: string;
}) {
  const baseClass = cn(
    "size-20 shrink-0 text-[#1B4332] dark:text-[#6EE7B7]",
    className
  );

  switch (svgKey) {
    case "che-vuoi":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Mano a borsa: 5 fingertips pinched upward + wrist bounce arrows */}
          <path
            d="M32 62 V44 C32 37 26 32 28 24 C29 20 34 19 36 23 L38 28 L40 20 C41 17 45 17 46 21 L47 28 L50 22 C52 19 56 21 55 26 C54 33 52 38 50 45 V62"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M36 23 C38 21 43 21 46 23"
            stroke="#D97706"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M20 34 L20 24 M17 27 L20 24 L23 27 M20 44 L20 52 M17 49 L20 52 L23 49"
            stroke="#D97706"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "al-bacio":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Pinched fingertips + kiss sparkle */}
          <path
            d="M26 60 C26 48 28 40 34 34 L42 26 C45 23 49 25 48 29 L43 36 L50 31 C53 29 56 32 54 36 L47 43 C44 48 42 54 42 60"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M55 20 C57 17 61 17 62 20 C63 17 67 17 69 20 C70 23 64 28 62 30 C60 28 54 23 55 20 Z"
            stroke="#D97706"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M18 24 H28 M23 19 V29"
            stroke="#D97706"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );

    case "furbo":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Stylized eye + index finger pulling lower lid */}
          <path
            d="M18 32 C26 22 50 22 58 32 C50 42 26 42 18 32 Z"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="38" cy="32" r="5" stroke="currentColor" strokeWidth="2.2" />
          <path
            d="M38 42 V58 C38 62 44 62 44 58 V46"
            stroke="#D97706"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M34 52 L38 56 L42 52"
            stroke="#D97706"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "andiamo":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Open hand sweeping forward with motion arcs */}
          <path
            d="M18 46 H42 C46 46 50 44 52 40 L58 32 C60 29 56 26 53 29 L46 36 H34 C30 36 28 32 32 30 L42 24"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18 54 H38"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M52 50 H66 M61 45 L66 50 L61 55"
            stroke="#D97706"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "non-importa":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Chin profile + back of hand flicking outward */}
          <path
            d="M22 20 C22 30 24 38 30 42 C34 44 36 48 34 54"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M30 48 L52 42 C56 41 58 45 54 47 L38 54"
            stroke="#D97706"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M56 36 L66 33 M62 30 L66 33 L63 37"
            stroke="#D97706"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "ho-fame":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Torso/stomach arc + flat hand tapping */}
          <path
            d="M24 22 C20 34 20 50 26 62 M56 22 C60 34 60 50 54 62"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M26 42 H54 C57 42 57 48 54 48 H30"
            stroke="#D97706"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M40 30 V37 M40 53 V60"
            stroke="#D97706"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );

    case "pieno":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Closed fist/bunched hand waving side to side */}
          <rect
            x="28"
            y="28"
            width="24"
            height="24"
            rx="9"
            stroke="currentColor"
            strokeWidth="2.4"
          />
          <path
            d="M34 52 V62 M46 52 V62 M34 28 V22 C34 19 39 19 39 22 V28"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M16 36 C13 40 13 44 16 48 M64 36 C67 40 67 44 64 48"
            stroke="#D97706"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case "un-attimo":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Single raised index finger */}
          <path
            d="M36 60 V42 C36 39 32 39 32 42 V46 C28 46 27 42 29 38 L35 20 C36 16 42 16 42 21 V36 C46 36 49 38 49 42 V50 C49 56 46 60 44 62"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="38.5" cy="13" r="2.5" fill="#D97706" />
        </svg>
      );

    case "andiamocene":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Base palm + other hand slicing outward */}
          <path
            d="M18 52 H48"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M30 46 L52 30 C56 27 60 31 56 35 L38 48"
            stroke="#D97706"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M54 22 L64 20 L62 30"
            stroke="#D97706"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "buonissimo":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Cheek curve + twisting index finger */}
          <path
            d="M22 22 C18 36 22 52 34 60"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M34 40 H58 C62 40 62 46 58 46 H42"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M34 32 A8 8 0 1 1 28 46"
            stroke="#D97706"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M25 43 L28 47 L32 44"
            stroke="#D97706"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "silenzio":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Lips arc + vertical index finger */}
          <path
            d="M22 36 C30 32 50 32 58 36 C50 41 30 41 22 36 Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M40 24 V60"
            stroke="#D97706"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="40" cy="22" r="3" fill="#D97706" />
        </svg>
      );

    case "mamma-mia":
      return (
        <svg viewBox="0 0 80 80" className={baseClass} fill="none" aria-hidden="true">
          {/* Face oval + two hands framing cheeks */}
          <ellipse
            cx="40"
            cy="38"
            rx="15"
            ry="20"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <path
            d="M22 54 C18 46 18 34 22 26 M58 54 C62 46 62 34 58 26"
            stroke="#D97706"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M34 34 H36 M44 34 H46 M35 46 C38 43 42 43 45 46"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}
