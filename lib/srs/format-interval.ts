/**
 * Human-friendly Croatian interval formatting for Parla's spaced repetition UI.
 * Avoids technical abbreviations like "10m", "1d", "4d" in favor of natural
 * conversational time hints.
 */
export function formatCroatianIntervalMs(diffMs: number): string {
  const clampedMs = Math.max(0, diffMs);
  const hourMs = 60 * 60 * 1000;
  const dayMs = 24 * hourMs;

  if (clampedMs < hourMs) {
    return "uskoro";
  }

  const hours = Math.floor(clampedMs / hourMs);
  if (hours < 24) {
    return "danas";
  }

  const days = Math.max(1, Math.round(clampedMs / dayMs));
  if (days === 1) {
    return "sutra";
  }
  if (days <= 6) {
    return `za ${days} dana`;
  }
  if (days <= 27) {
    const weeks = Math.max(1, Math.round(days / 7));
    return `za ${weeks} tj.`;
  }

  const months = Math.max(1, Math.round(days / 30));
  return `za ${months} mj.`;
}

/**
 * Formats an upcoming card's `due` timestamp as a capitalized status hint
 * for list rows and library cards (e.g. "Za danas", "Sutra", "Za 5 dana").
 */
export function formatNextReviewHint(
  dueIso: string,
  nowMs: number = Date.now()
): string {
  const dueMs = new Date(dueIso).getTime();
  if (Number.isNaN(dueMs) || dueMs <= nowMs) {
    return "Za danas";
  }
  const raw = formatCroatianIntervalMs(dueMs - nowMs);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}
