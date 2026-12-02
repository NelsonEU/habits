import { calendarWeeks, recentDays } from './calendar';
import type { Day } from './day';
import { type Habit, historyOf, type Snapshot } from './model';
import {
  bestStreak,
  currentStreak,
  last30Days,
  lastYearRange,
  monthlyRates,
  WEEKLY_UNTIL_WEEKS,
  weekdayRates,
  weekdayStory,
  weeklyRates,
  weeksSinceStart,
  yearlyRates,
} from './stats';

/** Everything the statistics screens show for one habit, in the brief's order. */
export function habitStats(snapshot: Snapshot, habit: Habit, today: Day, weekStartsOn: 'monday' | 'sunday') {
  const history = historyOf(snapshot, habit);
  const { current, previous } = last30Days(history, today);
  // A young habit compares weeks: a month of history would be a single bar.
  const young = weeksSinceStart(history, today, weekStartsOn) <= WEEKLY_UNTIL_WEEKS;
  const year = lastYearRange(history, today);
  // Monday-first from the stats, reordered to start on the week's first day.
  const weekdayOrder = weekStartsOn === 'monday' ? [0, 1, 2, 3, 4, 5, 6] : [6, 0, 1, 2, 3, 4, 5];
  const weekdayAll = weekdayRates(history, year.from, year.to);
  const weekdays = weekdayOrder.map((index) => ({ index, rate: weekdayAll[index] }));

  return {
    start: habit.startDay,
    young,
    // 1 · Where I stand
    streak: currentStreak(history, today),
    record: bestStreak(history),
    last30: current,
    last30Previous: previous,
    // 2 · Am I improving?
    periods: young
      ? { unit: 'week' as const, rates: weeklyRates(history, today, weekStartsOn) }
      : { unit: 'month' as const, rates: monthlyRates(history, today) },
    years: yearlyRates(history, today).filter((y) => y.ratio !== null),
    // 3 · Which days are hard? (positions in `weekdays`, not weekday indexes)
    weekdays,
    weekdayStory: weekdayStory(weekdays.map((w) => w.rate)),
    /** The weekday rates start with the habit when it's younger than their 52 weeks. */
    weekdaysSince: history.start > year.from ? history.start : null,
    // 4 · Day by day
    calendar: calendarWeeks(history, today, weekStartsOn),
    recent: recentDays(history, today),
  };
}
