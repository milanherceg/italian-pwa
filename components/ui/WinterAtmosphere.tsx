"use client";

import * as React from "react";
import { useSettings } from "@/components/providers/SettingsProvider";

interface FlakeConfig {
  left: string;
  size: number;
  opacity: number;
  duration: string;
  delay: string;
  drift: string;
  blur: boolean;
}

const SNOWFLAKES: readonly FlakeConfig[] = [
  { left: "4%", size: 4, opacity: 0.45, duration: "19s", delay: "-3s", drift: "18px", blur: false },
  { left: "9%", size: 3, opacity: 0.35, duration: "24s", delay: "-11s", drift: "-14px", blur: true },
  { left: "14%", size: 5, opacity: 0.4, duration: "17s", delay: "-7s", drift: "20px", blur: true },
  { left: "19%", size: 3, opacity: 0.38, duration: "22s", delay: "-15s", drift: "-12px", blur: false },
  { left: "24%", size: 4, opacity: 0.42, duration: "20s", delay: "-5s", drift: "15px", blur: false },
  { left: "29%", size: 5, opacity: 0.3, duration: "26s", delay: "-19s", drift: "-18px", blur: true },
  { left: "34%", size: 3, opacity: 0.45, duration: "18s", delay: "-9s", drift: "12px", blur: false },
  { left: "39%", size: 4, opacity: 0.35, duration: "23s", delay: "-2s", drift: "-16px", blur: true },
  { left: "44%", size: 3, opacity: 0.4, duration: "21s", delay: "-14s", drift: "14px", blur: false },
  { left: "49%", size: 5, opacity: 0.32, duration: "25s", delay: "-6s", drift: "-20px", blur: true },
  { left: "54%", size: 3, opacity: 0.42, duration: "16s", delay: "-12s", drift: "16px", blur: false },
  { left: "59%", size: 4, opacity: 0.36, duration: "22s", delay: "-4s", drift: "-13px", blur: false },
  { left: "64%", size: 5, opacity: 0.38, duration: "19s", delay: "-17s", drift: "19px", blur: true },
  { left: "69%", size: 3, opacity: 0.44, duration: "24s", delay: "-8s", drift: "-15px", blur: false },
  { left: "74%", size: 4, opacity: 0.33, duration: "20s", delay: "-13s", drift: "11px", blur: true },
  { left: "79%", size: 3, opacity: 0.4, duration: "18s", delay: "-1s", drift: "-17px", blur: false },
  { left: "84%", size: 5, opacity: 0.35, duration: "27s", delay: "-21s", drift: "15px", blur: true },
  { left: "89%", size: 4, opacity: 0.42, duration: "21s", delay: "-10s", drift: "-12px", blur: false },
  { left: "93%", size: 3, opacity: 0.38, duration: "23s", delay: "-16s", drift: "14px", blur: false },
  { left: "97%", size: 4, opacity: 0.34, duration: "19s", delay: "-6s", drift: "-18px", blur: true },
  { left: "12%", size: 2.5, opacity: 0.35, duration: "25s", delay: "-20s", drift: "10px", blur: false },
  { left: "67%", size: 2.5, opacity: 0.35, duration: "26s", delay: "-18s", drift: "-10px", blur: false },
];

export function WinterAtmosphere() {
  const { settings, hydrated } = useSettings();

  if (!hydrated || !settings.winterAtmosphere) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden select-none"
    >
      {SNOWFLAKES.map((flake, idx) => (
        <span
          key={idx}
          className={`winter-snowflake absolute top-0 rounded-full bg-slate-400/40 dark:bg-amber-50/35 ${
            flake.blur ? "blur-[0.75px]" : ""
          }`}
          style={
            {
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              "--snow-duration": flake.duration,
              "--snow-delay": flake.delay,
              "--snow-drift": flake.drift,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
