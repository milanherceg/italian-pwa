import * as React from "react";
import { Suspense } from "react";
import { BottomNav } from "@/components/shell/bottom-nav";
import { DesktopSidebar } from "@/components/shell/desktop-sidebar";

function BottomNavFallback() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 bottom-0 z-40 h-16 border-t border-black/5 bg-[#F8F7F4]/75 backdrop-blur-xl md:hidden dark:border-white/10 dark:bg-[#141413]/75"
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    />
  );
}

function SidebarFallback() {
  return (
    <aside
      aria-hidden="true"
      className="sticky top-0 hidden h-dvh shrink-0 border-r border-border/80 bg-card/85 md:block md:w-20 lg:w-64"
    />
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      <Suspense fallback={<SidebarFallback />}>
        <DesktopSidebar />
      </Suspense>

      <div className="flex min-w-0 flex-1 flex-col">
        <main
          className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pb-24 pt-6 sm:px-6 md:pb-10 lg:px-8 lg:py-8"
          style={{
            paddingTop:
              "max(1.5rem, calc(env(safe-area-inset-top, 0px) + 0.75rem))",
          }}
        >
          {children}
        </main>
      </div>

      <Suspense fallback={<BottomNavFallback />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
