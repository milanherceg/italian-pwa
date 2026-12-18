import * as React from "react";
import { AppShell } from "@/components/shell/app-shell";

export default function TabsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShell>{children}</AppShell>;
}
