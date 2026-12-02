import {
  addDays,
  addMonths,
  type Day,
  daysBetween,
  eachDay,
  firstDayOfMonth,
  lastDayOfMonth,
  maxDay,
  minDay,
  monthOf,
  startOfWeek,
  weekdayOf,
} from './day';

/*
 * How much history each statistic needs before it says something. A young habit gets charts
 * that start on its first day and grow; a verdict waits until it rests on enough days.
 */
/** Under this many weeks of history, "Am I improving?" compares weeks instead of months. */
export const WEEKLY_UNTIL_WEEKS = 8;
/** Days of each weekday needed before naming the hardest and easiest ones. */
export const MIN_WEEKDAY_SAMPLES = 4;
/** Gap, in percentage points, between the hardest and easiest weekdays for either to stand out. */
export const MIN_WEEKDAY_GAP = 15;
/** Days the previous 30-day period needs before the last 30 days are compared with it. */
export const MIN_TREND_DAYS = 14;
/** Days a week or month in progress needs before its bar shows (it's noise until then). */
export const MIN_PARTIAL_DAYS = { week: 3, month: 7 };
/** Under this many days, a rate reads better as "6/8" than as a percent. */
export const FRACTION_UNDER_DAYS = 14;

/** What the stats need to know about one habit. */
export type HabitHistory = {
  /** First day the habit counts for. Days before it are never "missed". */
  start: Day;
  /** Days on which the habit was ticked. */
  checked: ReadonlySet<Day>;
};

/** Share of days ticked. `ratio` is null when the period has no countable day. */
export type Rate = { done: number; total: number; ratio: number | null };

/**
 * The last day that counts for stats. Today only counts once ticked: the
 * evening check-in hasn't happened yet, so an unticked today isn't a miss.
 */
export function effectiveEnd(h: HabitHistory, today: Day): Day {
  return h.checked.has(today) ? today : addDays(today, -1);
}

export function rate(h: HabitHistory, from: Day, to: Day): Rate {
  let done = 0;
  let total = 0;
  for (const day of eachDay(maxDay(from, h.start), to)) {
    total++;
    if (h.checked.has(day)) done++;
  }
  return { done, total, ratio: total === 0 ? null : done / total };
}

export function currentStreak(h: HabitHistory, today: Day): number {
  let n = 0;
  for (let d = effectiveEnd(h, today); h.checked.has(d); d = addDays(d, -1)) n++;
  return n;
}

export type Streak = { length: number; start: Day; end: Day };

/** Longest run of consecutive ticked days. On a tie, the first one reached stays the record. */
export function bestStreak(h: HabitHistory): Streak | null {
  const days = [...h.checked].sort();
  let best: Streak | null = null;
  let runStart = 0;
  for (let i = 0; i < days.length; i++) {
    if (i > 0 && addDays(days[i - 1], 1) !== days[i]) runStart = i;
    const isRunEnd = i === days.length - 1 || addDays(days[i], 1) !== days[i + 1];
    if (!isRunEnd) continue;
    const length = i - runStart + 1;
    if (!best || length > best.length) best = { length, start: days[runStart], end: days[i] };
  }
  return best;
}

/**
 * Rate over the last 30 days, and over the 30 days before for the trend. `previous` is null
 * when it has too few days to compare with.
 */
export function last30Days(h: HabitHistory, today: Day): { current: Rate; previous: Rate | null } {
  const end = effectiveEnd(h, today);
  const from = addDays(end, -29);
  const previous = rate(h, addDays(from, -30), addDays(from, -1));
  return { current: rate(h, from, end), previous: previous.total >= MIN_TREND_DAYS ? previous : null };
}

/** One bar of "Am I improving?": a week (keyed by its first day) or a month. */
export type PeriodRate = Rate & { key: string; partial: boolean };

/**
 * The period in progress has no rate yet while it has fewer than `min` days: one ticked day
 * would read as a 100 % month. Unless it's the habit's first period, the only one there is.
 */
function settlePartial(rates: PeriodRate[], min: number): PeriodRate[] {
  return rates.map((r, i) =>
    r.partial && r.total < min && i > 0 && rates[i - 1].ratio !== null ? { ...r, ratio: null } : r,
  );
}

/** The habit's first week, or the current one for a habit that starts later. */
const firstWeek = (h: HabitHistory, today: Day, weekStartsOn: 'monday' | 'sunday') =>
  startOfWeek(minDay(h.start, today), weekStartsOn);

/** Weeks from the habit's first week to the current one, both included. */
export function weeksSinceStart(h: HabitHistory, today: Day, weekStartsOn: 'monday' | 'sunday'): number {
  return daysBetween(firstWeek(h, today, weekStartsOn), startOfWeek(today, weekStartsOn)) / 7 + 1;
}

/**
 * `slots` weeks starting on the habit's first week: past weeks, the current one so far
 * (`partial`), then weeks still to come (no rate), so the chart fills up from the left.
 */
export function weeklyRates(h: HabitHistory, today: Day, weekStartsOn: 'monday' | 'sunday', slots = WEEKLY_UNTIL_WEEKS): PeriodRate[] {
  const end = effectiveEnd(h, today);
  const first = firstWeek(h, today, weekStartsOn);
  const rates = Array.from({ length: slots }, (_, i) => {
    const from = addDays(first, 7 * i);
    const to = addDays(from, 6);
    return { key: from, partial: from <= today && today <= to, ...rate(h, from, minDay(to, end)) };
  });
  return settlePartial(rates, MIN_PARTIAL_DAYS.week);
}

/**
 * 12 months ending with the current one (so far, `partial`). A habit younger than that starts
 * on its first month, and the months still to come close the row.
 */
export function monthlyRates(h: HabitHistory, today: Day, slots = 12): PeriodRate[] {
  const end = effectiveEnd(h, today);
  const current = monthOf(today);
  const startMonth = monthOf(minDay(h.start, today));
  const earliest = addMonths(current, 1 - slots);
  const first = startMonth > earliest ? startMonth : earliest;
  const rates = Array.from({ length: slots }, (_, i) => {
    const month = addMonths(first, i);
    return { key: month, partial: month === current, ...rate(h, firstDayOfMonth(month), minDay(lastDayOfMonth(month), end)) };
  });
  return settlePartial(rates, MIN_PARTIAL_DAYS.month);
}

/** One entry per calendar year since the habit started; the current year runs to date. */
export function yearlyRates(h: HabitHistory, today: Day): (Rate & { year: number })[] {
  const end = effectiveEnd(h, today);
  const out: (Rate & { year: number })[] = [];
  for (let year = Number(h.start.slice(0, 4)); year <= Number(today.slice(0, 4)); year++) {
    out.push({ year, ...rate(h, `${year}-01-01`, minDay(`${year}-12-31`, end)) });
  }
  return out;
}

/** Rates per weekday over a period, Monday first (index 0) to Sunday (index 6). */
export function weekdayRates(h: HabitHistory, from: Day, to: Day): Rate[] {
  const counts = Array.from({ length: 7 }, () => ({ done: 0, total: 0 }));
  for (const day of eachDay(maxDay(from, h.start), to)) {
    const c = counts[weekdayOf(day)];
    c.total++;
    if (h.checked.has(day)) c.done++;
  }
  return counts.map(({ done, total }) => ({ done, total, ratio: total === 0 ? null : done / total }));
}

/** The 52 weeks up to the last day that counts: every weekday appears the same number of times. */
export function lastYearRange(h: HabitHistory, today: Day): { from: Day; to: Day } {
  const to = effectiveEnd(h, today);
  return { from: addDays(to, -363), to };
}

/**
 * What the weekday rates say. Not `ready` until every weekday has enough days (`weeksToGo`
 * says how many more weeks). Then the hardest and easiest days, as positions in `rates`:
 * every day tied at the bottom (or top), unless more than three are, which says nothing.
 * Both empty when no day stands out. Rates compare as the rounded percents shown on screen.
 */
export type WeekdayStory = { ready: false; weeksToGo: number } | { ready: true; hardest: number[]; easiest: number[] };

export function weekdayStory(rates: Rate[]): WeekdayStory {
  const fewest = Math.min(...rates.map((r) => r.total));
  if (fewest < MIN_WEEKDAY_SAMPLES) return { ready: false, weeksToGo: MIN_WEEKDAY_SAMPLES - fewest };
  const pct = rates.map((r) => Math.round((r.ratio ?? 0) * 100));
  const low = Math.min(...pct);
  const high = Math.max(...pct);
  if (high - low < MIN_WEEKDAY_GAP) return { ready: true, hardest: [], easiest: [] };
  const at = (value: number) => {
    const positions = pct.flatMap((p, i) => (p === value ? [i] : []));
    return positions.length <= 3 ? positions : [];
  };
  return { ready: true, hardest: at(low), easiest: at(high) };
}
