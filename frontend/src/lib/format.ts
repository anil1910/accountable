import { differenceInCalendarDays, differenceInMinutes, format, parseISO } from "date-fns";

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** `$12,500 USD`. Money always shows its currency. */
export function money(amount: number): string {
  return `$${whole.format(Math.round(amount))} USD`;
}

/** The amount alone, `$12,500`, for places that print "USD" separately. */
export function amount(value: number): string {
  return `$${whole.format(Math.round(value))}`;
}

/** Short values for charts and compact figures: `$850K`, `$1.2M`. */
export function moneyShort(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${shorten(abs / 1_000_000)}M`;
  if (abs >= 1_000) return `${sign}$${shorten(abs / 1_000)}K`;
  return `${sign}$${whole.format(Math.round(abs))}`;
}

function shorten(n: number): string {
  // One decimal below 100 ($1.2M, $8.5K), none from 100 up ($850K).
  return n >= 100 ? whole.format(Math.round(n)) : String(Math.round(n * 10) / 10);
}

/** `Dec 10, 2026` from `2026-12-10` or `2026-12-10T14:30:00`. */
export function longDate(iso: string | null | undefined): string {
  return iso ? format(parseISO(iso), "MMM d, yyyy") : "";
}

/** `Dec 10, 2026, 2:30 PM`, for when an activity happened. */
export function dateTime(iso: string): string {
  return format(parseISO(iso), "MMM d, yyyy, h:mm a");
}

/** How long ago, briefly: `5m`, `2h`, `10:15` earlier today, `Wed` this week, else `Dec 8`. */
export function ago(iso: string, now: Date = new Date()): string {
  const at = parseISO(iso);
  const minutes = differenceInMinutes(now, at);
  if (minutes < 60) return `${Math.max(minutes, 1)}m`;
  if (minutes < 3 * 60) return `${Math.floor(minutes / 60)}h`;
  const days = differenceInCalendarDays(now, at);
  if (days === 0) return format(at, "HH:mm");
  if (days < 7) return format(at, "EEE");
  return format(at, "MMM d");
}

/** `Thursday, December 10` for the dashboard heading. */
export function weekdayHeading(iso: string): { weekday: string; day: string } {
  const d = parseISO(iso);
  return { weekday: format(d, "EEEE"), day: format(d, "MMMM d") };
}

export function percent(n: number): string {
  return `${Math.round(n)}%`;
}

/** What a deal is expected to bring in: its value times its probability. */
export function expected(value: number, probability: number): number {
  return (value * probability) / 100;
}

/** `1 deal`, `3 deals`. */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** `Lead` from `lead`. */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
