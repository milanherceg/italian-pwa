"use client";

import type { CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ChapterSilhouetteProps {
  level: CefrLevel;
  className?: string;
}

const SILHOUETTE_COLORS: Record<CefrLevel, string> = {
  A1: "text-[#A94E35]/20 dark:text-[#E28F75]/18",
  A2: "text-[#657444]/20 dark:text-[#AFC084]/18",
  B1: "text-[#335C6A]/20 dark:text-[#78B0C2]/18",
  B2: "text-[#1B4D5C]/20 dark:text-[#C9A45A]/20",
  C1: "text-[#7A2E3A]/22 dark:text-[#C86D7B]/20",
};

/**
 * Minimalist, single-line architectural SVG silhouettes per CEFR chapter.
 * Pure static vector paths (`pointer-events-none`, zero continuous animations)
 * for smooth mobile compositing in both Light and Dark mode.
 */
export function ChapterSilhouette({
  level,
  className,
}: ChapterSilhouetteProps) {
  const colorClass = SILHOUETTE_COLORS[level];

  if (level === "A1") {
    // Rim: Roman arches & umbrella pines
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 360 160"
        fill="none"
        className={cn(
          "pointer-events-none select-none",
          colorClass,
          className
        )}
      >
        <path
          d="M16 152H344"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Roman aqueduct / Colosseum-inspired arches */}
        <path
          d="M44 152V96C44 76 60 60 80 60C100 60 116 76 116 96V152"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M116 152V96C116 76 132 60 152 60C172 60 188 76 188 96V152"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M188 152V96C188 76 204 60 224 60C244 60 260 76 260 96V152"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M36 60H268"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Umbrella pine (Pinus pinea) */}
        <path
          d="M298 152V84"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M266 84C266 66 280 54 298 54C316 54 330 66 330 84H266Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M326 152V106"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M306 106C306 94 315 86 326 86C337 86 346 94 346 106H306Z"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (level === "A2") {
    // Toskana: Rolling hills, cypresses & Florence cupola
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 360 160"
        fill="none"
        className={cn(
          "pointer-events-none select-none",
          colorClass,
          className
        )}
      >
        {/* Rolling Tuscan hills */}
        <path
          d="M12 152C58 118 108 118 154 142C198 122 248 116 348 148"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Florence Duomo cupola */}
        <path
          d="M192 132V98C192 66 212 46 232 42C252 46 272 66 272 98V132"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M224 42V28H240V42"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M232 28V18"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M186 98H278"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Slender cypresses */}
        <path
          d="M84 128V108M84 108C79 108 77 92 84 62C91 92 89 108 84 108Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M110 132V114M110 114C106 114 104 100 110 76C116 100 114 114 110 114Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M314 142V122M314 122C309 122 307 106 314 78C321 106 319 122 314 122Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (level === "B1") {
    // Milano: Sleek urban roofline & subtle cathedral spires
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 360 160"
        fill="none"
        className={cn(
          "pointer-events-none select-none",
          colorClass,
          className
        )}
      >
        <path
          d="M16 152H344"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Modern Milanese towers */}
        <path
          d="M44 152V78L78 62V152"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M92 152V50L128 40V152"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Duomo di Milano inspired spires */}
        <path
          d="M160 152V96L176 74L192 96V152"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M192 152V84L214 52L236 84V152"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M236 152V96L252 74L268 96V152"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M214 52V32"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Sleek glass arc */}
        <path
          d="M288 152V86C288 72 302 64 316 64C328 64 336 72 336 86V152"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  if (level === "B2") {
    // Venezia & Napoli — coastal arches / Venetian lagoon bridge
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 360 160"
        fill="none"
        className={cn(
          "pointer-events-none select-none",
          colorClass,
          className
        )}
      >
        {/* Lagoon water lines */}
        <path
          d="M20 140C68 134 114 146 164 140C214 134 264 146 340 138"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M48 152C98 148 150 155 204 150C254 146 296 154 328 150"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        {/* Venetian bridge arch & balustrade */}
        <path
          d="M42 136C96 86 244 86 298 136"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
        />
        <path
          d="M78 136C124 108 216 108 262 136"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Campanile silhouette in distance */}
        <path
          d="M300 136V56L314 32L328 56V136"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M306 72H322"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // C1: Bologna portico arches + southern coastal Vesuvius/bay horizon
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 160"
      fill="none"
      className={cn(
        "pointer-events-none select-none",
        colorClass,
        className
      )}
    >
      {/* Bologna portico arches */}
      <path
        d="M20 144V88C20 72 34 60 50 60C66 60 80 72 80 88V144"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M80 144V88C80 72 94 60 110 60C126 60 140 72 140 88V144"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M140 144V88C140 72 154 60 170 60C186 60 200 72 200 88V144"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M14 60H206"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Vesuvius & Naples bay horizon */}
      <path
        d="M196 144C218 134 236 108 256 78L272 84L286 74C306 104 326 132 348 144"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M16 144H344"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M214 153C254 149 294 155 336 151"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
  );
}
