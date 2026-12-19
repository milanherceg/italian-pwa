"use client";

import * as React from "react";

/**
 * GPU-light atmospheric mesh canvas rendered behind the entire app.
 * Uses CSS-only transform/opacity drift and radial gradients with zero scroll jank.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Base canvas */}
      <div className="absolute inset-0 bg-[#FAF9F6] transition-colors duration-300 dark:bg-[#0B1210]" />

      {/* Top-left sage-emerald orb */}
      <div
        className="ambient-orb-a absolute -left-[18%] -top-[14%] h-[58vw] max-h-[640px] w-[58vw] max-w-[640px] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle at center, var(--ambient-emerald) 0%, transparent 70%)",
        }}
      />

      {/* Top-right warm terracotta/amber (light) or warm gold (dark) orb */}
      <div
        className="ambient-orb-b absolute -right-[14%] top-[6%] h-[52vw] max-h-[560px] w-[52vw] max-w-[560px] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle at center, var(--ambient-amber) 0%, transparent 70%)",
        }}
      />

      {/* Bottom-center sunlit sand (light) or deep teal (dark) orb */}
      <div
        className="ambient-orb-c absolute -bottom-[18%] left-[22%] h-[56vw] max-h-[600px] w-[56vw] max-w-[600px] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle at center, var(--ambient-sand) 0%, transparent 72%)",
        }}
      />

      {/* Subtle architectural dot-grid texture */}
      <div
        className="absolute inset-0 opacity-[0.35] dark:opacity-[0.22]"
        style={{
          backgroundImage:
            "radial-gradient(var(--ambient-dot) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />
    </div>
  );
}
