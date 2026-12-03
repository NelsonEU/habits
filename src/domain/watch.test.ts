import type { Day } from './day';
import type { Habit } from './model';
import { parseWatchTick, watchPayload } from './watch';

const habit = (id: number, extra: Partial<Habit> = {}): Habit => ({
  id,
  uid: `h${id}`,
  name: `Habit ${id}`,
  color: '#6E9BF2',
  sortOrder: id,
  startDay: '2026-01-01',
  archivedAt: null,
  ...extra,
});
const checks = (entries: [number, Day[]][]) => new Map(entries.map(([id, days]) => [id, new Set(days)]));

describe('watchPayload', () => {
  const today = '2026-12-03';

  it('sends today’s active habits with yesterday’s streak and today’s tick', () => {
    const payload = watchPayload(
      {
        habits: [habit(1), habit(2), habit(3, { archivedAt: '2026-11-01T00:00:00Z' }), habit(4, { startDay: '2026-12-04' })],
        checks: checks([
          [1, ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']],
          [2, ['2026-11-30', '2026-12-01']],
        ]),
      },
      today,
    );
    expect(payload).toEqual({
      v: 1,
      day: today,
      habits: [
        { id: 1, name: 'Habit 1', color: '#6E9BF2', streakBeforeToday: 3, ticked: true },
        // Yesterday missed: the streak is broken, whatever came before.
        { id: 2, name: 'Habit 2', color: '#6E9BF2', streakBeforeToday: 0, ticked: false },
      ],
    });
  });

  it('is empty without habits', () => {
    expect(watchPayload({ habits: [], checks: new Map() }, today).habits).toEqual([]);
  });
});

describe('parseWatchTick', () => {
  it('reads a tick', () => {
    expect(parseWatchTick({ v: 1, habitId: 2, day: '2026-12-03', ticked: false })).toEqual({
      habitId: 2,
      day: '2026-12-03',
      ticked: false,
    });
  });

  it('rejects other versions and malformed ticks', () => {
    expect(parseWatchTick({ v: 2, habitId: 2, day: '2026-12-03', ticked: true })).toBeNull();
    expect(parseWatchTick({ v: 1, habitId: 2.5, day: '2026-12-03', ticked: true })).toBeNull();
    expect(parseWatchTick({ v: 1, habitId: 2, day: '03/12/2026', ticked: true })).toBeNull();
    expect(parseWatchTick({ v: 1, habitId: 2, day: '2026-12-03' })).toBeNull();
    expect(parseWatchTick(null)).toBeNull();
  });
});
