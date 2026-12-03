import { type SQLiteDatabase, useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';

import { setChecked } from '@/db/repo';
import { notifyChange, useSnapshot } from '@/db/store';
import { parseWatchTick, watchPayload } from '@/domain/watch';
import { useToday } from '@/hooks/use-today';

import { WatchLink } from '../../modules/watch-link';

/** Applies the ticks the watch sent. Each says what the watch shows, so applying it twice is harmless. */
function applyWatchTicks(db: SQLiteDatabase) {
  if (!WatchLink) return;
  let changed = false;
  for (const raw of WatchLink.takeTicks()) {
    const tick = parseWatchTick(raw);
    // Unknown format (a newer watch app), or a habit deleted since: nothing to do.
    if (!tick || !db.getFirstSync('SELECT 1 FROM habits WHERE id = ?', tick.habitId)) continue;
    setChecked(db, tick.habitId, tick.day, tick.ticked);
    changed = true;
  }
  // Screens refresh, reminders follow, and the watch gets the new state back.
  if (changed) notifyChange();
}

/**
 * Keeps the Apple Watch app in step: sends it today's habits after every change and at
 * midnight, and applies the ticks it sends back. Does nothing without the native module
 * (Android, web).
 */
export function useWatchSync() {
  const db = useSQLiteContext();
  const snapshot = useSnapshot();
  const today = useToday();

  useEffect(() => {
    WatchLink?.updateContext(JSON.stringify(watchPayload(snapshot, today)));
  }, [snapshot, today]);

  useEffect(() => {
    if (!WatchLink) return;
    applyWatchTicks(db); // Ticks that arrived before the app was listening.
    const subscription = WatchLink.addListener('onTicks', () => applyWatchTicks(db));
    return () => subscription.remove();
  }, [db]);
}
