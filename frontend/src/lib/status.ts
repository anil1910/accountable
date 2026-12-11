import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { OPEN_STAGES, type Stage } from "../types";

/** Must match UPCOMING_DAYS in backend/app/stages.py. */
export const UPCOMING_DAYS = 7;

/** Today's local date as `2026-12-10`. ISO dates compare correctly as strings. */
export function todayIso(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd");
}

/** A deal is late when it is open and its close date is before today. */
export function isLate(
  deal: { stage: Stage; close_date: string | null },
  today: string = todayIso(),
): boolean {
  return OPEN_STAGES.includes(deal.stage) && deal.close_date !== null && deal.close_date < today;
}

export type FollowUpState = "overdue" | "upcoming" | "later";

/**
 * Where a follow-up stands: overdue before today, upcoming from today up to
 * UPCOMING_DAYS ahead, later after that. Null when there is no follow-up or
 * it is done.
 */
export function followUpState(
  activity: { follow_up_date: string | null; done: boolean },
  today: string = todayIso(),
): FollowUpState | null {
  const due = activity.follow_up_date;
  if (due === null || activity.done) return null;
  if (due < today) return "overdue";
  const horizon = format(addDays(parseISO(today), UPCOMING_DAYS), "yyyy-MM-dd");
  return due <= horizon ? "upcoming" : "later";
}

/**
 * Short words for when a follow-up is due: `7 days` overdue, or `Today`,
 * `Tomorrow`, or the weekday (`Fri`) within the next week.
 */
export function dueLabel(due: string, today: string = todayIso()): string {
  const days = differenceInCalendarDays(parseISO(due), parseISO(today));
  if (days < 0) return `${-days} ${days === -1 ? "day" : "days"}`;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days <= UPCOMING_DAYS) return format(parseISO(due), "EEE");
  return format(parseISO(due), "MMM d");
}
