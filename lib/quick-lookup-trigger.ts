export function openQuickLookupModal(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("italiano:open-lookup"));
  }
}
