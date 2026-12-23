import * as React from "react";

/**
 * GPU-light static warm paper & espresso canvas rendered behind the entire app.
 * Uses pure radial gradients without CSS blur filters or continuous animations
 * so iOS Safari and mobile PWAs maintain 60fps scrolling and instant tab switches.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Base canvas: Sunlit Cream (#FDF8EE) / Warm Espresso (#141210) */}
      <div className="absolute inset-0 bg-[#FDF8EE] transition-colors duration-300 dark:bg-[#141210]" />

      {/* Subtle warm editorial glows */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: [
            "radial-gradient(60% 45% at 0% 0%, var(--ambient-emerald) 0%, transparent 72%)",
            "radial-gradient(55% 45% at 100% 18%, var(--ambient-amber) 0%, transparent 72%)",
            "radial-gradient(60% 50% at 48% 100%, var(--ambient-sand) 0%, transparent 74%)",
          ].join(", "),
        }}
      />

      {/* Subtle poster paper dot-grid texture */}
      <div
        className="absolute inset-0 opacity-[0.35] dark:opacity-[0.22]"
        style={{
          backgroundImage:
            "radial-gradient(var(--ambient-dot) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      />
    </div>
  );
}
