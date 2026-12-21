import * as React from "react";
import { Suspense } from "react";
import { BottomNav } from "@/components/shell/bottom-nav";
import { DesktopSidebar } from "@/components/shell/desktop-sidebar";
import { TopStatusBar } from "@/components/shell/top-status-bar";

function BottomNavFallback() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-3 bottom-3 z-40 h-16 rounded-3xl border border-black/[0.06] bg-white/80 backdrop-blur-xl md:hidden dark:border-white/[0.08] dark:bg-[#121D19]/80"
    />
  );
}

function SidebarFallback() {
  return (
    <aside
      aria-hidden="true"
      className="sticky top-0 hidden h-dvh shrink-0 border-r border-black/[0.06] bg-white/75 md:block md:w-20 lg:w-64 dark:border-white/[0.08] dark:bg-[#121D19]/75"
    />
  );
}

function TopStatusBarFallback() {
  return (
    <div
      aria-hidden="true"
      className="sticky top-0 z-30 h-14 border-b border-black/[0.06] bg-[#FAF9F6]/75 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0B1210]/75"
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
      }}
    />
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh overflow-x-clip bg-transparent text-foreground">
      <Suspense fallback={<SidebarFallback />}>
        <DesktopSidebar />
      </Suspense>

      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<TopStatusBarFallback />}>
          <TopStatusBar />
        </Suspense>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3.5 px-4 pb-28 pt-3 sm:gap-5 sm:px-6 sm:pt-5 md:pb-12 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <Suspense fallback={<BottomNavFallback />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
