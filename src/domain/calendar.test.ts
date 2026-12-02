import { calendarWeeks, recentDays } from './calendar';

const TODAY = '2026-10-07'; // a Wednesday
const h = { start: '2026-09-29', checked: new Set(['2026-09-29', '2026-10-06']) };

describe('calendarWeeks', () => {
  const weeks = calendarWeeks(h, TODAY, 'monday', 2);

  test('columns are weeks starting on the chosen day, ending with the current week', () => {
    expect(weeks.map((w) => w[0].day)).toEqual(['2026-09-28', '2026-10-05']);
    expect(calendarWeeks(h, TODAY, 'sunday', 1)[0][0].day).toBe('2026-10-04');
  });

  test('cell states', () => {
    const state = (day: string) => weeks.flat().find((c) => c.day === day)!.state;
    expect(state('2026-09-28')).toBe('outside'); // before the habit started
    expect(state('2026-09-29')).toBe('done');
    expect(state('2026-09-30')).toBe('missed');
    expect(state('2026-10-07')).toBe('missed'); // today, nothing ticked yet
    expect(state('2026-10-08')).toBe('outside'); // future
  });

  test('marks today', () => {
    expect(weeks.flat().filter((c) => c.isToday).map((c) => c.day)).toEqual([TODAY]);
  });

  test('a young habit starts on its first week, with at least 10 columns', () => {
    const young = calendarWeeks(h, TODAY, 'monday');
    expect(young).toHaveLength(10);
    expect(young[0][0].day).toBe('2026-09-28');
    expect(young[9][0].day).toBe('2026-11-30'); // weeks to come
  });

  test('an older habit shows its last 26 weeks', () => {
    const old = calendarWeeks({ start: '2025-01-01', checked: new Set<string>() }, TODAY, 'monday');
    expect(old).toHaveLength(26);
    expect(old[25][0].day).toBe('2026-10-05');
  });
});

describe('recentDays', () => {
  test('from the start, at most the last 28 days', () => {
    expect(recentDays(h, TODAY).map((c) => c.day)[0]).toBe('2026-09-29');
    expect(recentDays(h, TODAY)).toHaveLength(9);
    expect(recentDays({ start: '2025-01-01', checked: new Set<string>() }, TODAY)).toHaveLength(28);
  });
});
