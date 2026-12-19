import * as React from "react";
import { cn } from "@/lib/utils";

export function KeycapBadge({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <kbd
      aria-hidden="true"
      className={cn(
        "hidden md:inline-flex items-center justify-center rounded border border-current/20 bg-black/[0.05] px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none opacity-75 dark:bg-white/[0.08]",
        className
      )}
    >
      {children}
    </kbd>
  );
}
