import { addDays, type Day, daysBetween, maxDay, minDay, startOfWeek } from './day';
import type { HabitHistory } from './stats';

/**
 * One cell of the "day by day" calendar: done or missed on a day that counts; outside before the
 * habit started or after today.
 */
export type CalendarCell = { day: Day; state: 'done' | 'missed' | 'outside'; isToday: boolean };

const cell = (h: HabitHistory, today: Day, day: Day): CalendarCell => ({
  day,
  state: day > today || day < h.start ? 'outside' : h.checked.has(day) ? 'done' : 'missed',
  isToday: day === today,
});

/**
 * Weeks as columns of 7 cells (first column = oldest week), each column starting on the
 * week's first day. The last `maxWeeks` weeks once the habit is that old; until then, from
 * the habit's first week, with at least `minWeeks` columns so a young habit fills the width
 * and the weeks to come show where it's heading.
 */
export function calendarWeeks(
  h: HabitHistory,
  today: Day,
  weekStartsOn: 'monday' | 'sunday',
  maxWeeks = 26,
  minWeeks = 10,
): CalendarCell[][] {
  const current = startOfWeek(today, weekStartsOn);
  const start = startOfWeek(minDay(h.start, today), weekStartsOn);
  const age = daysBetween(start, current) / 7 + 1;
  const firstWeek = age >= maxWeeks ? addDays(current, -7 * (maxWeeks - 1)) : start;
  const weeks = age >= maxWeeks ? maxWeeks : Math.max(age, Math.min(minWeeks, maxWeeks));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => cell(h, today, addDays(firstWeek, 7 * w + d))),
  );
}

/** The days from the habit's start (at most `days` back) to today, for an overview card. */
export function recentDays(h: HabitHistory, today: Day, days = 28): CalendarCell[] {
  const first = maxDay(minDay(h.start, today), addDays(today, 1 - days));
  return Array.from({ length: daysBetween(first, today) + 1 }, (_, i) => cell(h, today, addDays(first, i)));
}
