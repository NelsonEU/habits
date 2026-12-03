import { useEffect } from 'react';
import { AppState } from 'react-native';

import { notifyChange, useSnapshot } from '@/db/store';
import { watchPayload } from '@/domain/watch';
import { useToday } from '@/hooks/use-today';

import { WatchLink } from '../../modules/watch-link';

/** Reloads if ticks from the watch changed the database (the native module writes them itself). */
function reloadAfterTicks() {
  // Screens refresh, reminders follow, and the watch gets the new state back.
  if (WatchLink?.takeChanged()) notifyChange();
}

/**
 * Keeps the Apple Watch app in step: sends it today's habits after every change and at
 * midnight, and reloads when its ticks change the database. Does nothing without the native
 * module (Android, web).
 */
export function useWatchSync() {
  const snapshot = useSnapshot();
  const today = useToday();

  useEffect(() => {
    WatchLink?.updateContext(JSON.stringify(watchPayload(snapshot, today)));
  }, [snapshot, today]);

  useEffect(() => {
    if (!WatchLink) return;
    reloadAfterTicks(); // Ticks that arrived before the app was listening.
    const ticks = WatchLink.addListener('onTicks', reloadAfterTicks);
    // Ticks that arrived while the app was suspended in the background.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') reloadAfterTicks();
    });
    return () => {
      ticks.remove();
      appState.remove();
    };
  }, []);
}
