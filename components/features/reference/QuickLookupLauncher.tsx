"use client";

import * as React from "react";
import dynamic from "next/dynamic";

const LazyQuickLookupModal = dynamic(
  () =>
    import("@/components/features/reference/QuickLookupModal").then(
      (mod) => mod.QuickLookupModal
    ),
  { ssr: false }
);

export function QuickLookupLauncher() {
  const [activated, setActivated] = React.useState(false);

  React.useEffect(() => {
    if (activated) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setActivated(true);
      }
    };
    const onCustomOpen = () => setActivated(true);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("italiano:open-lookup", onCustomOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("italiano:open-lookup", onCustomOpen);
    };
  }, [activated]);

  if (!activated) return null;
  return <LazyQuickLookupModal defaultOpen />;
}
