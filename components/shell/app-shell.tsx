import * as React from "react";
import { Suspense } from "react";
import { BottomNav } from "@/components/shell/bottom-nav";
import { DesktopSidebar } from "@/components/shell/desktop-sidebar";
import { MobileHeader } from "@/components/shell/mobile-header";

function BottomNavFallback() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 bottom-0 z-40 h-16 border-t border-border/70 bg-white/85 backdrop-blur-xl lg:hidden dark:bg-zinc-950/85"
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
      className="sticky top-0 hidden h-dvh shrink-0 border-r border-border/80 bg-card/85 lg:block lg:w-64"
    />
  );
}

function MobileHeaderFallback() {
  return (
    <div
      aria-hidden="true"
      className="sticky top-0 z-30 h-14 border-b border-border/70 bg-background/85 backdrop-blur-md lg:hidden"
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
      }}
    />
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh overflow-x-clip bg-background text-foreground">
      <Suspense fallback={<SidebarFallback />}>
        <DesktopSidebar />
      </Suspense>

      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<MobileHeaderFallback />}>
          <MobileHeader />
        </Suspense>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pb-28 pt-5 sm:gap-6 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
          {children}
        </main>
      </div>

      <Suspense fallback={<BottomNavFallback />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
