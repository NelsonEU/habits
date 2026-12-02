import * as Notifications from 'expo-notifications';
import { type SQLiteDatabase, useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { setChecked } from '@/db/repo';
import { notifyChange, useSnapshot } from '@/db/store';
import type { Snapshot } from '@/domain/model';
import { doneData, parseDoneData, reminderMoments } from '@/domain/reminders';
import i18n from '@/i18n';

/*
 * Local notifications only: scheduled on the phone, no server and no push.
 * (The push entitlement is removed at build time, see plugins/without-push-entitlement.js.)
 */

// A reminder arriving while the app is open still shows, as a banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Android groups notifications into channels the user can tune in the system settings. */
const CHANNEL_ID = 'reminders';
async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: i18n.t('reminders.channelName'),
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/*
 * Habit reminders get a "Done" button (long-press on the iPhone, and on a paired Apple Watch,
 * which mirrors the phone's notifications). It ticks the habit without opening the app.
 * Category ids must not contain ":" or "-".
 */
const HABIT_CATEGORY = 'habitReminder';
const DONE_ACTION = 'done';
async function ensureCategory() {
  await Notifications.setNotificationCategoryAsync(HABIT_CATEGORY, [
    {
      identifier: DONE_ACTION,
      buttonTitle: i18n.t('reminders.done'),
      options: { opensAppToForeground: false, isDestructive: false, isAuthenticationRequired: false },
    },
  ]);
}

export type Permission = 'granted' | 'undetermined' | 'denied';

const toPermission = (p: Notifications.NotificationPermissionsStatus): Permission =>
  p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
    ? 'granted'
    : p.ios?.status === Notifications.IosAuthorizationStatus.NOT_DETERMINED || p.status === 'undetermined'
      ? 'undetermined'
      : 'denied';

export async function notificationPermission(): Promise<Permission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

/** Shows iOS's permission prompt (only the first time; afterwards it's in the iPhone's Settings). */
export async function requestNotificationPermission(): Promise<Permission> {
  return toPermission(await Notifications.requestPermissionsAsync());
}

/** Replaces every scheduled reminder with the ones the current data calls for. */
async function syncReminders(snapshot: Snapshot) {
  if ((await notificationPermission()) !== 'granted') return;
  await ensureChannel();
  // Set again on every sync, so the button follows the phone's language.
  await ensureCategory();
  await Notifications.cancelAllScheduledNotificationsAsync();
  // Text in the current language, frozen at scheduling time: rescheduled on each app start anyway.
  const general = { title: i18n.t('reminders.notificationTitle'), body: i18n.t('reminders.notificationBody') };
  const names = new Map(snapshot.habits.map((h) => [h.id, h.name]));
  for (const { date, habitId } of reminderMoments(snapshot, new Date())) {
    const content =
      habitId === null
        ? general
        : {
            title: names.get(habitId) ?? general.title,
            body: i18n.t('reminders.habitBody'),
            categoryIdentifier: HABIT_CATEGORY,
            data: doneData(habitId, date),
          };
    await Notifications.scheduleNotificationAsync({
      content,
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
    });
  }
}

// Syncs run one after another: overlapping "cancel all, then schedule" runs could leave duplicates.
let queue = Promise.resolve();
export function scheduleSync(snapshot: Snapshot) {
  queue = queue
    .then(() => syncReminders(snapshot))
    .catch((e) => {
      // A failed sync shouldn't break the app, but shouldn't be silent either.
      console.warn('Reminder sync failed', e);
    });
  return queue;
}

/** How many notifications iOS actually holds for the app, once pending syncs are done. */
export async function scheduledCount(): Promise<number> {
  await queue;
  return (await Notifications.getAllScheduledNotificationsAsync()).length;
}

/**
 * Keeps the scheduled reminders in step with the data: after every change
 * (a tick, a reminder edited) and each time the app comes back.
 */
export function useReminderSync() {
  const snapshot = useSnapshot();

  useEffect(() => {
    scheduleSync(snapshot);
  }, [snapshot]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') scheduleSync(snapshot);
    });
    return () => subscription.remove();
  }, [snapshot]);
}

/** Ticks the habit of a reminder whose "Done" button was tapped. Ticking twice is harmless. */
function handleResponse(db: SQLiteDatabase, response: Notifications.NotificationResponse) {
  if (response.actionIdentifier !== DONE_ACTION) return;
  const done = parseDoneData(response.notification.request.content.data);
  if (!done) return;
  // The habit may have been deleted since the reminder was scheduled.
  if (!db.getFirstSync('SELECT 1 FROM habits WHERE id = ?', done.habitId)) return;
  setChecked(db, done.habitId, done.day, true);
  notifyChange(); // Screens refresh, and useReminderSync drops that habit's other reminders for the day.
}

/**
 * Handles "Done" taps: live while the app runs (in the background too), and at launch for a tap
 * that started the app. iOS only keeps the last of those, so if the app was closed, earlier taps
 * may be lost.
 */
export function useDoneAction() {
  const db = useSQLiteContext();

  useEffect(() => {
    if (Platform.OS === 'web') return;
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!response) return;
        handleResponse(db, response);
        return Notifications.clearLastNotificationResponseAsync();
      })
      .catch((e) => console.warn('Reading the last notification response failed', e));
    const subscription = Notifications.addNotificationResponseReceivedListener((response) =>
      handleResponse(db, response),
    );
    return () => subscription.remove();
  }, [db]);
}
