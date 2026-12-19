import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card as FsrsCard,
  type Grade,
} from "ts-fsrs";
import type { Database } from "@/lib/supabase";

export type SrsCardRow = Database["public"]["Tables"]["srs_cards"]["Row"];
export type SrsCardUpdate = Database["public"]["Tables"]["srs_cards"]["Update"];

/**
 * Extended in-session card row that also tracks `ts-fsrs` v6 `learning_steps`
 * across intra-session `Again` requeues.
 */
export interface SessionSrsCard extends SrsCardRow {
  _learningSteps?: number;
}

export function createFsrsScheduler(requestRetention = 0.9) {
  const safeRetention = Math.min(0.98, Math.max(0.75, requestRetention));
  return fsrs(
    generatorParameters({
      request_retention: safeRetention,
      enable_fuzz: false,
      enable_short_term: true,
    })
  );
}

/**
 * Deterministic FSRS scheduler (90% default retention, fuzz disabled so button
 * preview intervals match persisted review timestamps 1:1).
 */
export const fsrsScheduler = createFsrsScheduler(0.9);

export { Rating, State, type FsrsCard, type Grade };

/**
 * Safely converts a `public.srs_cards` database row into a `ts-fsrs` `Card`.
 * - `due` is parsed via `new Date(row.due)` (falling back to `new Date()` if invalid).
 * - `last_review` is mapped to `Date | undefined` (never `null`).
 */
export function rowToFsrsCard(row: SessionSrsCard): FsrsCard {
  const parsedDue = new Date(row.due);
  const due = Number.isNaN(parsedDue.getTime()) ? new Date() : parsedDue;

  let lastReview: Date | undefined = undefined;
  if (row.last_review) {
    const candidate = new Date(row.last_review);
    if (!Number.isNaN(candidate.getTime())) {
      lastReview = candidate;
    }
  }

  const state = (Number(row.state) || 0) as State;
  const reps = Number(row.reps) || 0;

  // Infer short-term learning step index when loading from DB (which doesn't have a learning_steps column)
  const inferredLearningSteps =
    typeof row._learningSteps === "number"
      ? row._learningSteps
      : state === State.Learning && reps >= 1
        ? 1
        : 0;

  return {
    due,
    stability: Number(row.stability) || 0,
    difficulty: Number(row.difficulty) || 0,
    scheduled_days: Number(row.scheduled_days) || 0,
    learning_steps: inferredLearningSteps,
    reps,
    lapses: Number(row.lapses) || 0,
    state,
    last_review: lastReview,
  };
}

/**
 * Formats a timestamp difference in milliseconds into human-readable Croatian
 * labels (`<1 min`, `X min`, `X sat/sata/sati`, or `X dan/dana`).
 */
export function formatIntervalMs(diffMs: number): string {
  const clampedMs = Math.max(0, diffMs);
  const minuteMs = 60 * 1000;
  const hourMs = 60 * minuteMs;
  const dayMs = 24 * hourMs;

  if (clampedMs < minuteMs) {
    return "<1 min";
  }
  if (clampedMs < hourMs) {
    const mins = Math.max(1, Math.round(clampedMs / minuteMs));
    return mins >= 60 ? "1 sat" : `${mins} min`;
  }
  if (clampedMs < dayMs) {
    const hours = Math.max(1, Math.round(clampedMs / hourMs));
    if (hours >= 24) return "1 dan";
    const mod10 = hours % 10;
    const mod100 = hours % 100;
    const unit =
      mod10 === 1 && mod100 !== 11
        ? "sat"
        : mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)
          ? "sata"
          : "sati";
    return `${hours} ${unit}`;
  }

  const days = Math.max(1, Math.round(clampedMs / dayMs));
  const unit = days % 10 === 1 && days % 100 !== 11 ? "dan" : "dana";
  return `${days} ${unit}`;
}

export interface PreviewIntervals {
  [Rating.Again]: string;
  [Rating.Hard]: string;
  [Rating.Good]: string;
  [Rating.Easy]: string;
  again: string;
  hard: string;
  good: string;
  easy: string;
}

function isFsrsCard(input: FsrsCard | SessionSrsCard): input is FsrsCard {
  return input.due instanceof Date;
}

/**
 * Computes `Again / Hard / Good / Easy` interval labels from the actual
 * timestamp difference (`nextCard.due.getTime() - now.getTime()`) rather than
 * `scheduled_days`, giving realistic minute/hour labels on new & learning cards.
 */
export function getPreviewIntervals(
  cardOrRow: FsrsCard | SessionSrsCard,
  now: Date = new Date(),
  requestRetention = 0.9
): PreviewIntervals {
  const card = isFsrsCard(cardOrRow) ? cardOrRow : rowToFsrsCard(cardOrRow);
  const scheduler =
    requestRetention === 0.9
      ? fsrsScheduler
      : createFsrsScheduler(requestRetention);
  const outcomes = scheduler.repeat(card, now);
  const nowMs = now.getTime();

  const again = formatIntervalMs(
    outcomes[Rating.Again].card.due.getTime() - nowMs
  );
  const hard = formatIntervalMs(
    outcomes[Rating.Hard].card.due.getTime() - nowMs
  );
  const good = formatIntervalMs(
    outcomes[Rating.Good].card.due.getTime() - nowMs
  );
  const easy = formatIntervalMs(
    outcomes[Rating.Easy].card.due.getTime() - nowMs
  );

  return {
    [Rating.Again]: again,
    [Rating.Hard]: hard,
    [Rating.Good]: good,
    [Rating.Easy]: easy,
    again,
    hard,
    good,
    easy,
  };
}

/**
 * Serializes an updated `ts-fsrs` `Card` back into a `public.srs_cards` row
 * update payload using `.toISOString()` for `due` and `last_review`.
 */
export function fsrsCardToRowUpdate(
  card: FsrsCard,
  previousLastReview?: Date
): SrsCardUpdate {
  const elapsedDays =
    previousLastReview && card.last_review
      ? Math.max(
          0,
          Math.round(
            (card.last_review.getTime() - previousLastReview.getTime()) /
              (1000 * 60 * 60 * 24)
          )
        )
      : 0;

  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: elapsedDays,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    state: Number(card.state),
    last_review: card.last_review ? card.last_review.toISOString() : null,
  };
}

/**
 * Grades a `public.srs_cards` row with `Rating.Again | Hard | Good | Easy` and
 * returns both the next `FsrsCard`, the DB `rowUpdate`, and an updated
 * `SessionSrsCard` ready for in-session requeueing when `Again` is chosen.
 */
export function gradeSrsCard(
  row: SessionSrsCard,
  grade: Grade,
  now: Date = new Date(),
  requestRetention = 0.9
): {
  nextCard: FsrsCard;
  rowUpdate: SrsCardUpdate;
  updatedSessionRow: SessionSrsCard;
} {
  const currentCard = rowToFsrsCard(row);
  const scheduler =
    requestRetention === 0.9
      ? fsrsScheduler
      : createFsrsScheduler(requestRetention);
  const nextCard = scheduler.repeat(currentCard, now)[grade].card;
  const rowUpdate = fsrsCardToRowUpdate(nextCard, currentCard.last_review);

  const updatedSessionRow: SessionSrsCard = {
    ...row,
    due: rowUpdate.due ?? nextCard.due.toISOString(),
    stability: rowUpdate.stability ?? nextCard.stability,
    difficulty: rowUpdate.difficulty ?? nextCard.difficulty,
    elapsed_days: rowUpdate.elapsed_days ?? 0,
    scheduled_days: rowUpdate.scheduled_days ?? nextCard.scheduled_days,
    reps: rowUpdate.reps ?? nextCard.reps,
    lapses: rowUpdate.lapses ?? nextCard.lapses,
    state: rowUpdate.state ?? Number(nextCard.state),
    last_review:
      rowUpdate.last_review !== undefined
        ? rowUpdate.last_review
        : nextCard.last_review
          ? nextCard.last_review.toISOString()
          : null,
    _learningSteps: nextCard.learning_steps,
  };

  return { nextCard, rowUpdate, updatedSessionRow };
}

export function createNewSrsCardDefaults(now: Date = new Date()) {
  const empty = createEmptyCard(now);
  return fsrsCardToRowUpdate(empty);
}
