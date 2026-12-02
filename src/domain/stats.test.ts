import { eachDay } from './day';
import {
  bestStreak,
  currentStreak,
  type HabitHistory,
  last30Days,
  lastYearRange,
  monthlyRates,
  rate,
  weekdayRates,
  weekdayStory,
  weeklyRates,
  weeksSinceStart,
  yearlyRates,
} from './stats';

const habit = (start: string, checked: string[]): HabitHistory => ({ start, checked: new Set(checked) });
const TODAY = '2026-10-07';

describe('currentStreak', () => {
  test('an unticked today does not break the streak', () => {
    expect(currentStreak(habit('2026-01-01', ['2026-10-05', '2026-10-06']), TODAY)).toBe(2);
  });

  test('a ticked today extends it', () => {
    expect(currentStreak(habit('2026-01-01', ['2026-10-05', '2026-10-06', TODAY]), TODAY)).toBe(3);
  });

  test('a missed yesterday ends it', () => {
    expect(currentStreak(habit('2026-01-01', ['2026-10-05', TODAY]), TODAY)).toBe(1);
    expect(currentStreak(habit('2026-01-01', ['2026-10-05']), TODAY)).toBe(0);
  });
});

describe('bestStreak', () => {
  test('finds the longest run with its dates', () => {
    const h = habit('2026-01-01', ['2026-01-01', '2026-01-02', '2026-03-01', '2026-03-02', '2026-03-03', '2026-05-01']);
    expect(bestStreak(h)).toEqual({ length: 3, start: '2026-03-01', end: '2026-03-03' });
  });

  test('keeps the first run on a tie, and handles unsorted input', () => {
    const h = habit('2026-01-01', ['2026-05-02', '2026-01-02', '2026-05-01', '2026-01-01']);
    expect(bestStreak(h)).toEqual({ length: 2, start: '2026-01-01', end: '2026-01-02' });
  });

  test('runs across a month boundary', () => {
    expect(bestStreak(habit('2026-01-01', eachDay('2026-01-30', '2026-02-02')))?.length).toBe(4);
  });

  test('null without ticks', () => {
    expect(bestStreak(habit('2026-01-01', []))).toBeNull();
  });
});

describe('rate', () => {
  test('ignores days before the habit started', () => {
    const r = rate(habit('2026-09-21', ['2026-09-21', '2026-09-22']), '2026-09-01', '2026-09-30');
    expect(r).toEqual({ done: 2, total: 10, ratio: 0.2 });
  });

  test('null ratio when the habit had not started yet', () => {
    expect(rate(habit('2026-10-01', []), '2026-09-01', '2026-09-30').ratio).toBeNull();
  });
});

describe('last30Days', () => {
  test('ends yesterday until today is ticked', () => {
    const days = eachDay('2026-09-07', '2026-10-06'); // the 30 days before today
    expect(last30Days(habit('2026-01-01', days), TODAY).current).toEqual({ done: 30, total: 30, ratio: 1 });
    expect(last30Days(habit('2026-01-01', [...days, TODAY]), TODAY).current).toEqual({ done: 30, total: 30, ratio: 1 });
  });

  test('previous period is the 30 days before', () => {
    const h = habit('2026-01-01', eachDay('2026-08-08', '2026-08-22')); // 15 of the previous 30
    const { current, previous } = last30Days(h, TODAY);
    expect(previous?.ratio).toBe(0.5);
    expect(current.ratio).toBe(0);
  });

  test('no previous period to compare with until it has 14 days', () => {
    // The last 30 days are 7 Sep – 6 Oct, the previous 30 are 8 Aug – 6 Sep.
    expect(last30Days(habit('2026-08-24', []), TODAY).previous?.total).toBe(14);
    expect(last30Days(habit('2026-08-25', []), TODAY).previous).toBeNull();
  });
});

describe('weekly, monthly and yearly rates', () => {
  test('weeks since start, both ends included', () => {
    expect(weeksSinceStart(habit('2026-10-05', []), TODAY, 'monday')).toBe(1);
    expect(weeksSinceStart(habit('2026-09-27', []), TODAY, 'monday')).toBe(3); // a Sunday
    expect(weeksSinceStart(habit('2026-09-27', []), TODAY, 'sunday')).toBe(2);
    expect(weeksSinceStart(habit('2026-12-01', []), TODAY, 'monday')).toBe(1); // starts later
  });

  test('weeks start on the first week, the current one partial, then weeks to come', () => {
    const rates = weeklyRates(habit('2026-09-30', ['2026-09-30', '2026-10-01', '2026-10-05']), TODAY, 'monday', 4);
    expect(rates.map((r) => r.key)).toEqual(['2026-09-28', '2026-10-05', '2026-10-12', '2026-10-19']);
    expect(rates[0]).toMatchObject({ done: 2, total: 5, partial: false }); // from Wed 30 Sep
    expect(rates[1]).toMatchObject({ done: 1, total: 2, partial: true }); // Mon – Tue, today unticked
    expect(rates[2]).toMatchObject({ ratio: null, partial: false });
  });

  test('months: from the start month for a young habit, the current one partial', () => {
    const rates = monthlyRates(habit('2026-09-16', eachDay('2026-09-16', '2026-09-30')), TODAY);
    expect(rates.map((r) => r.key).slice(0, 3)).toEqual(['2026-09', '2026-10', '2026-11']);
    expect(rates).toHaveLength(12);
    expect(rates[0]).toMatchObject({ done: 15, total: 15, ratio: 1, partial: false });
    expect(rates[1]).toMatchObject({ done: 0, total: 6, partial: true }); // 1 – 6 Oct
    expect(rates[2].ratio).toBeNull();
  });

  test('a period in progress shows once it has enough days, or when it is the first', () => {
    const h = habit('2026-09-01', ['2026-10-01', '2026-10-02']);
    expect(monthlyRates(h, '2026-10-03')[1]).toMatchObject({ key: '2026-10', done: 2, total: 2, ratio: null });
    expect(monthlyRates(h, '2026-10-08')[1].ratio).toBeCloseTo(2 / 7);
    expect(weeklyRates(habit('2026-10-05', ['2026-10-05']), '2026-10-06', 'monday')[0].ratio).toBe(1); // the first week
  });

  test('months: the last 12, ending with the current one, for an older habit', () => {
    const rates = monthlyRates(habit('2020-01-01', []), TODAY);
    expect([rates[0].key, rates[11].key]).toEqual(['2025-11', '2026-10']);
  });

  test('years run from the start, the current one to date', () => {
    const h = habit('2025-12-31', ['2025-12-31', '2026-01-01']);
    const [y2025, y2026] = yearlyRates(h, TODAY);
    expect(y2025).toMatchObject({ year: 2025, done: 1, total: 1 });
    expect(y2026).toMatchObject({ year: 2026, done: 1, total: 279 }); // 1 Jan – 6 Oct
  });
});

describe('lastYearRange', () => {
  test('52 weeks up to the last counted day', () => {
    const { from, to } = lastYearRange(habit('2020-01-01', []), TODAY);
    expect(to).toBe('2026-10-06');
    expect(eachDay(from, to)).toHaveLength(364);
  });
});

describe('weekdayRates', () => {
  test('Monday first', () => {
    // 5 – 11 Oct 2026 is Monday – Sunday; tick Monday and Friday only
    const rates = weekdayRates(habit('2026-01-01', ['2026-10-05', '2026-10-09']), '2026-10-05', '2026-10-11');
    expect(rates.map((r) => r.ratio)).toEqual([1, 0, 0, 0, 1, 0, 0]);
  });
});

describe('weekdayStory', () => {
  const r = (pct: number, total = 4) => ({ done: 0, total, ratio: pct / 100 });

  test('waits until every weekday has 4 days', () => {
    expect(weekdayStory([r(50, 2), r(50, 1), r(50), r(50), r(50), r(50), r(50)])).toEqual({ ready: false, weeksToGo: 3 });
  });

  test('names the hardest and easiest days', () => {
    expect(weekdayStory([r(50), r(80), r(70), r(90), r(75), r(60), r(85)])).toEqual({ ready: true, hardest: [0], easiest: [3] });
  });

  test('names every tied day, but not more than three', () => {
    // One hard Monday, six days at 100 %: only Monday stands out.
    expect(weekdayStory([r(67), r(100), r(100), r(100), r(100), r(100), r(100)])).toEqual({ ready: true, hardest: [0], easiest: [] });
    expect(weekdayStory([r(100), r(100), r(0), r(100), r(100), r(0), r(100)])).toEqual({ ready: true, hardest: [2, 5], easiest: [] });
  });

  test('no day stands out under a 15-point gap', () => {
    expect(weekdayStory([r(80), r(90), r(85), r(94), r(88), r(82), r(86)])).toEqual({ ready: true, hardest: [], easiest: [] });
    expect(weekdayStory([r(80), r(95), r(85), r(90), r(88), r(82), r(86)])).toEqual({ ready: true, hardest: [0], easiest: [1] });
  });
});
