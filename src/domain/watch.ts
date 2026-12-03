import { addDays, type Day } from './day';
import { habitsOn, type Snapshot } from './model';

/*
 * What the iPhone and the Apple Watch say to each other (WatchConnectivity).
 * The phone is the source of truth: it sends the watch today's habits after every change,
 * and the watch sends back each tick it makes. Bump `v` on any incompatible change: an older
 * watch app may still be installed next to a newer phone app, and the other way round.
 */
export const WATCH_FORMAT = 1;

export type WatchHabit = {
  id: number;
  name: string;
  /** "#RRGGBB". */
  color: string;
  /** Days in a row up to yesterday; the watch adds today's tick itself. */
  streakBeforeToday: number;
  ticked: boolean;
};

/** Phone → watch: today's habits, in display order. */
export type WatchPayload = { v: typeof WATCH_FORMAT; day: Day; habits: WatchHabit[] };

/*
 * Watch → phone: { v, habitId, day, ticked }, one habit ticked or unticked on a day. Read and
 * written to the database natively (modules/watch-link/ios/WatchTicks.swift), so it counts
 * even when the app isn't running.
 */

/** Consecutive ticked days ending yesterday (today doesn't count yet). */
function streakBefore(checked: Set<Day>, today: Day): number {
  let n = 0;
  for (let d = addDays(today, -1); checked.has(d); d = addDays(d, -1)) n++;
  return n;
}

export function watchPayload(snapshot: Pick<Snapshot, 'habits' | 'checks'>, today: Day): WatchPayload {
  return {
    v: WATCH_FORMAT,
    day: today,
    habits: habitsOn(snapshot, today).map((h) => {
      const checked = snapshot.checks.get(h.id) ?? new Set<Day>();
      return {
        id: h.id,
        name: h.name,
        color: h.color,
        streakBeforeToday: streakBefore(checked, today),
        ticked: checked.has(today),
      };
    }),
  };
}
