export type DialogueReadingStatus = "unread" | "in_progress" | "finished";

export interface DialogueProgressRecord {
  status: DialogueReadingStatus;
  lastSentenceIndex: number;
  quizScore: number | null;
  updatedAt: string;
}

const DIALOGUE_PROGRESS_KEY = "italiano:dialogue-progress-v1";

export function readDialogueProgressMap(): Record<
  string,
  DialogueProgressRecord
> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DIALOGUE_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, DialogueProgressRecord>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getDialogueProgress(
  dialogueId: string
): DialogueProgressRecord | null {
  const map = readDialogueProgressMap();
  return map[dialogueId] ?? null;
}

export function updateDialogueReadingProgressLocal(
  dialogueId: string,
  lastSentenceIndex: number
): void {
  if (typeof window === "undefined") return;
  try {
    const map = readDialogueProgressMap();
    const existing = map[dialogueId];
    map[dialogueId] = {
      status: existing?.status === "finished" ? "finished" : "in_progress",
      lastSentenceIndex,
      quizScore: existing?.quizScore ?? null,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(DIALOGUE_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function completeDialogueLocal(
  dialogueId: string,
  lastSentenceIndex: number,
  quizScore?: number | null
): void {
  if (typeof window === "undefined") return;
  try {
    const map = readDialogueProgressMap();
    const existing = map[dialogueId];
    map[dialogueId] = {
      status: "finished",
      lastSentenceIndex,
      quizScore:
        typeof quizScore === "number" ? quizScore : (existing?.quizScore ?? null),
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(DIALOGUE_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}
