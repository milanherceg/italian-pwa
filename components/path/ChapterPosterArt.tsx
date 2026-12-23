import * as React from "react";
import type { CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface ChapterPosterTheme {
  /** Left color-block background for split travel-poster cards */
  blockBgClass: string;
  /** Pill badge text & border accent on the color block */
  badgeClass: string;
  /** Progress bar fill color on the color block */
  progressFillClass: string;
  /** City label for the chapter */
  city: string;
}

export const CHAPTER_POSTER_THEMES: Record<CefrLevel, ChapterPosterTheme> = {
  A1: {
    city: "Rim",
    blockBgClass: "bg-[#2251D1] dark:bg-[#1E3A8A] text-[#FAF5EB]",
    badgeClass: "bg-[#FDF8EE] text-[#1C1917] border-[#1C1917]",
    progressFillClass: "bg-[#F6C945]",
  },
  A2: {
    city: "Toskana",
    blockBgClass: "bg-[#1B4332] dark:bg-[#173A2B] text-[#FAF5EB]",
    badgeClass: "bg-[#FDF8EE] text-[#1C1917] border-[#1C1917]",
    progressFillClass: "bg-[#F6C945]",
  },
  B1: {
    city: "Milano",
    blockBgClass: "bg-[#2C4A6E] dark:bg-[#1F354F] text-[#FAF5EB]",
    badgeClass: "bg-[#FDF8EE] text-[#1C1917] border-[#1C1917]",
    progressFillClass: "bg-[#F6C945]",
  },
  B2: {
    city: "Venecija",
    blockBgClass: "bg-[#1D4ED8] dark:bg-[#1B3A7A] text-[#FAF5EB]",
    badgeClass: "bg-[#FDF8EE] text-[#1C1917] border-[#1C1917]",
    progressFillClass: "bg-[#F6C945]",
  },
  C1: {
    city: "Bologna & Napulj",
    blockBgClass: "bg-[#8C2D23] dark:bg-[#6E221A] text-[#FAF5EB]",
    badgeClass: "bg-[#FDF8EE] text-[#1C1917] border-[#1C1917]",
    progressFillClass: "bg-[#F6C945]",
  },
};

interface ChapterPosterArtProps {
  level: CefrLevel;
  className?: string;
}

/**
 * 5 bold, crisp, flat-vector mid-century Italian travel-poster illustrations.
 * Pure geometric SVG blocks in our poster palette — razor-sharp at any DPI.
 */
export function ChapterPosterArt({ level, className }: ChapterPosterArtProps) {
  switch (level) {
    case "A1":
      // Rim: Terracotta Colosseum arches, sunlit cream sky, burnt-orange sun disc, dark cypress silhouettes
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 260"
          preserveAspectRatio="xMidYMid slice"
          className={cn("h-full w-full select-none", className)}
        >
          {/* Sunlit cream sky */}
          <rect width="240" height="260" fill="#FDF8EE" />
          {/* Subtle mid-century sky band */}
          <rect x="0" y="0" width="240" height="106" fill="#F9EEDB" />
          {/* Burnt-orange sun disc */}
          <circle cx="174" cy="64" r="34" fill="#D45B32" />
          {/* Distant ochre hill */}
          <path d="M0 194 Q75 162 158 186 T240 176 L240 260 L0 260 Z" fill="#F6C945" />
          {/* Colosseum main stepped silhouette in terracotta */}
          <path
            d="M24 222 L24 114 L54 114 L54 128 L108 128 L108 114 L158 114 L158 134 L196 134 L196 222 Z"
            fill="#D45B32"
          />
          {/* Colosseum inner shadow band */}
          <rect x="24" y="164" width="172" height="6" fill="#9E3B1B" />
          {/* Colosseum lower arches (cream cutouts) */}
          <path d="M40 222 V190 A10 10 0 0 1 60 190 V222 Z" fill="#FDF8EE" />
          <path d="M74 222 V190 A10 10 0 0 1 94 190 V222 Z" fill="#FDF8EE" />
          <path d="M108 222 V190 A10 10 0 0 1 128 190 V222 Z" fill="#FDF8EE" />
          <path d="M142 222 V190 A10 10 0 0 1 162 190 V222 Z" fill="#FDF8EE" />
          {/* Colosseum upper arches */}
          <path d="M40 158 V138 A10 10 0 0 1 60 138 V158 Z" fill="#FDF8EE" />
          <path d="M74 158 V138 A10 10 0 0 1 94 138 V158 Z" fill="#FDF8EE" />
          <path d="M108 158 V138 A10 10 0 0 1 128 138 V158 Z" fill="#FDF8EE" />
          <path d="M142 158 V142 A10 10 0 0 1 162 142 V158 Z" fill="#FDF8EE" />
          {/* Dark forest-espresso cypress silhouettes */}
          <path d="M204 226 C198 182 204 140 212 122 C220 140 226 182 220 226 Z" fill="#1B4332" />
          <path d="M178 226 C174 194 178 164 184 150 C190 164 194 194 190 226 Z" fill="#1C1917" />
          {/* Ground base */}
          <rect x="0" y="220" width="240" height="40" fill="#1C1917" />
          {/* Geometric poster accent stripe */}
          <rect x="0" y="220" width="240" height="6" fill="#2251D1" />
        </svg>
      );

    case "A2":
      // Firenca & Toskana: Terracotta Duomo dome, rolling sage/olive hills, slender cypresses, warm ochre sun
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 260"
          preserveAspectRatio="xMidYMid slice"
          className={cn("h-full w-full select-none", className)}
        >
          {/* Warm cream sky */}
          <rect width="240" height="260" fill="#FDF8EE" />
          {/* Warm ochre sun */}
          <circle cx="68" cy="64" r="32" fill="#F6C945" />
          {/* Far rolling sage hill */}
          <path d="M0 178 Q88 138 178 166 T240 156 L240 260 L0 260 Z" fill="#9BB8A0" />
          {/* Duomo drum & terracotta dome */}
          <rect x="86" y="136" width="84" height="58" fill="#FDF8EE" stroke="#1C1917" strokeWidth="2.5" />
          {/* Terracotta octagonal dome */}
          <path d="M84 136 C86 92 108 72 128 66 C148 72 170 92 172 136 Z" fill="#D45B32" />
          {/* Dome ribs */}
          <path d="M128 66 C120 92 114 114 112 136" stroke="#FDF8EE" strokeWidth="2.5" fill="none" />
          <path d="M128 66 C136 92 142 114 144 136" stroke="#FDF8EE" strokeWidth="2.5" fill="none" />
          {/* Lantern */}
          <rect x="121" y="50" width="14" height="18" fill="#FDF8EE" stroke="#1C1917" strokeWidth="2" />
          <polygon points="128,40 119,50 137,50" fill="#F6C945" />
          {/* Rose window */}
          <circle cx="128" cy="156" r="8" fill="#1B4332" />
          {/* Foreground olive-sage rolling hill */}
          <path d="M0 202 Q90 172 172 198 T240 184 L240 260 L0 260 Z" fill="#7FA186" />
          {/* Slender Tuscan cypresses */}
          <path d="M32 222 C27 180 32 136 39 116 C46 136 51 180 46 222 Z" fill="#1B4332" />
          <path d="M54 226 C50 194 54 162 59 148 C64 162 68 194 64 226 Z" fill="#1C1917" />
          <path d="M196 224 C191 184 196 144 203 126 C210 144 215 184 210 224 Z" fill="#1B4332" />
          {/* Deep forest ground */}
          <rect x="0" y="220" width="240" height="40" fill="#1B4332" />
          <rect x="0" y="220" width="240" height="5" fill="#D45B32" />
        </svg>
      );

    case "B1":
      // Milano: Geometric Galleria arch & sleek modern spire silhouette in warm stone, mustard ochre & slate-cobalt
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 260"
          preserveAspectRatio="xMidYMid slice"
          className={cn("h-full w-full select-none", className)}
        >
          {/* Warm cream sky */}
          <rect width="240" height="260" fill="#FDF8EE" />
          {/* Geometric cobalt sky block */}
          <rect x="130" y="0" width="110" height="260" fill="#2251D1" opacity="0.14" />
          {/* Sleek modernist Milan spire / tower silhouette */}
          <rect x="164" y="54" width="38" height="170" fill="#2C4A6E" />
          <polygon points="183,24 164,54 202,54" fill="#F6C945" />
          {/* Minimalist window grid */}
          <rect x="172" y="68" width="8" height="14" fill="#FDF8EE" />
          <rect x="186" y="68" width="8" height="14" fill="#FDF8EE" />
          <rect x="172" y="92" width="8" height="14" fill="#FDF8EE" />
          <rect x="186" y="92" width="8" height="14" fill="#FDF8EE" />
          <rect x="172" y="116" width="8" height="14" fill="#FDF8EE" />
          <rect x="186" y="116" width="8" height="14" fill="#FDF8EE" />
          {/* Galleria Vittorio Emanuele geometric arch */}
          <rect x="24" y="102" width="124" height="122" fill="#E8DEC8" stroke="#1C1917" strokeWidth="2.5" />
          {/* Pediment */}
          <polygon points="20,102 86,66 152,102" fill="#D45B32" />
          {/* Grand central arch */}
          <path d="M52 224 V154 A34 34 0 0 1 120 154 V224 Z" fill="#1C1917" />
          {/* Ochre glass-vault interior */}
          <path d="M60 224 V156 A26 26 0 0 1 112 156 V224 Z" fill="#F6C945" />
          {/* Radial iron vault lines */}
          <line x1="86" y1="130" x2="86" y2="224" stroke="#1C1917" strokeWidth="2" />
          <line x1="60" y1="164" x2="112" y2="164" stroke="#1C1917" strokeWidth="2" />
          {/* Espresso piazza floor */}
          <rect x="0" y="220" width="240" height="40" fill="#1C1917" />
          <rect x="0" y="220" width="240" height="5" fill="#F6C945" />
        </svg>
      );

    case "B2":
      // Venecija i obala: Minimalist Venetian bridge arch, striped mooring pole, stylized gondola on Adriatic cobalt water
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 260"
          preserveAspectRatio="xMidYMid slice"
          className={cn("h-full w-full select-none", className)}
        >
          {/* Warm coral-terracotta sunset sky */}
          <rect width="240" height="156" fill="#F6DDD2" />
          {/* Sun disc */}
          <circle cx="164" cy="68" r="28" fill="#D45B32" />
          {/* Venetian bridge arch */}
          <path d="M0 156 L0 124 Q120 88 240 124 L240 156 Z" fill="#FDF8EE" stroke="#1C1917" strokeWidth="2" />
          <path d="M56 156 A64 38 0 0 1 184 156 Z" fill="#1D4ED8" />
          {/* Adriatic cobalt water */}
          <rect x="0" y="156" width="240" height="104" fill="#1D4ED8" />
          {/* Stylized water reflection stripes */}
          <rect x="136" y="168" width="56" height="4" rx="2" fill="#F6C945" opacity="0.85" />
          <rect x="148" y="180" width="32" height="4" rx="2" fill="#FDF8EE" opacity="0.7" />
          {/* Striped Venetian mooring pole (palo da casada) */}
          <rect x="40" y="114" width="12" height="114" fill="#FDF8EE" stroke="#1C1917" strokeWidth="2" />
          <polygon points="40,132 52,124 52,138 40,146" fill="#D45B32" />
          <polygon points="40,160 52,152 52,166 40,174" fill="#D45B32" />
          <polygon points="40,188 52,180 52,194 40,202" fill="#D45B32" />
          <circle cx="46" cy="110" r="7" fill="#F6C945" stroke="#1C1917" strokeWidth="2" />
          {/* Stylized Gondola silhouette */}
          <path
            d="M72 204 C98 220 174 220 206 196 C210 193 214 184 210 182 C206 188 194 198 164 202 L106 202 C86 200 76 190 70 182 C66 188 68 200 72 204 Z"
            fill="#1C1917"
          />
          {/* Gondola ferro prow */}
          <path d="M206 190 L214 172 L222 174 L214 192 Z" fill="#F6C945" />
          {/* Deep bottom stripe */}
          <rect x="0" y="232" width="240" height="28" fill="#141210" />
        </svg>
      );

    case "C1":
    default:
      // Bologna & Napulj: Rhythmic terracotta portico arches opening toward a stylized Vesuvius bay horizon & golden sun
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 260"
          preserveAspectRatio="xMidYMid slice"
          className={cn("h-full w-full select-none", className)}
        >
          {/* Golden sunset sky */}
          <rect width="240" height="260" fill="#FDF0C4" />
          {/* Golden sun */}
          <circle cx="150" cy="86" r="30" fill="#F6C945" />
          {/* Stylized Vesuvius silhouette */}
          <path
            d="M58 178 L112 118 L128 124 L144 114 L216 178 Z"
            fill="#1B4332"
          />
          {/* Bay of Naples water */}
          <rect x="0" y="176" width="240" height="46" fill="#2251D1" />
          <rect x="116" y="190" width="66" height="4" rx="2" fill="#F6C945" />
          {/* Rhythmic Bologna terracotta portico framing foreground */}
          <path
            d="M0 0 H240 V222 H214 V126 A28 28 0 0 0 158 126 V222 H134 V126 A28 28 0 0 0 78 126 V222 H54 V126 A28 28 0 0 0 0 126 Z"
            fill="#8C2D23"
          />
          {/* Portico arch keystones / highlights */}
          <rect x="0" y="70" width="240" height="6" fill="#D45B32" />
          {/* Espresso ground */}
          <rect x="0" y="220" width="240" height="40" fill="#1C1917" />
          <rect x="0" y="220" width="240" height="5" fill="#F6C945" />
        </svg>
      );
  }
}
