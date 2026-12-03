import '@/global.css';
import '@/i18n';
import '@/theme/web-fonts';

import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { initDatabase } from '@/db/schema';
import { useSnapshot } from '@/db/store';
import { useDoneAction, useReminderSync } from '@/reminders/notifications';
import { ThemeProvider, useTheme } from '@/theme';
import { useWatchSync } from '@/watch/use-watch-sync';

export default function RootLayout() {
  return (
    // Needed by swipe gestures (swipe to delete in Archivées). A style, not a class: NativeWind
    // only converts className on React Native's own components.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SQLiteProvider databaseName="habits.db" onInit={initDatabase}>
        <ThemedApp />
      </SQLiteProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Everything that needs the database, hence inside SQLiteProvider: the theme setting comes from
 * it, scheduled reminders follow its data, their "Done" button writes to it, and the Apple Watch app syncs with it.
 */
function ThemedApp() {
  const { settings } = useSnapshot();
  useReminderSync();
  useDoneAction();
  useWatchSync();
  return (
    <ThemeProvider preference={settings.theme}>
      <Screens />
    </ThemeProvider>
  );
}

function Screens() {
  const { scheme, colors } = useTheme();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="habits/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="habits/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="import" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}
