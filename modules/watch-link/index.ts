import { requireOptionalNativeModule } from 'expo';

/*
 * The iPhone side of the Apple Watch sync (see ios/WatchLinkModule.swift). Null on Android, on the
 * web and in a build made before this module existed: callers must handle that.
 */
type WatchLinkModule = {
  /** Sends today's habits (a JSON WatchPayload) to the watch. Only the latest one is kept. */
  updateContext(payload: string): void;
  /** Ticks received from the watch since the last call, raw. */
  takeTicks(): unknown[];
  addListener(event: 'onTicks', listener: () => void): { remove(): void };
};

export const WatchLink = requireOptionalNativeModule<WatchLinkModule>('WatchLink');
