/** ISO-week helpers shared by the prediction feature-builder. */

/** Return the ISO week label 'YYYY-Www' for a date (defaults to now). */
export function isoWeek(date: Date = new Date()): string {
  // Copy so we don't mutate the input; work in UTC to avoid TZ drift.
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = (d.getUTCDay() + 6) % 7; // Mon=0..Sun=6
  d.setUTCDate(d.getUTCDate() - dayNum + 3); // nearest Thursday
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week =
    1 +
    Math.round(
      ((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7
    );
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Month (1-12) for a date; used to derive the monsoon flag. */
export function monthOf(date: Date = new Date()): number {
  return date.getMonth() + 1;
}

/** NE-India monsoon: June-September. */
export function isMonsoonMonth(month: number): boolean {
  return month >= 6 && month <= 9;
}
