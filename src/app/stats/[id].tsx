import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BackLink } from '@/components/buttons';
import { Screen } from '@/components/screen';
import { CalendarGrid, HBars, type PeriodBar, PeriodBars, StatTile, StatsSection, TrendLine } from '@/components/stats';
import { Text, Title } from '@/components/text';
import { useSnapshot } from '@/db/store';
import { habitStats } from '@/domain/habit-stats';
import { useToday } from '@/hooks/use-today';
import { locale } from '@/i18n';
import { dayMonth, monthLetter, monthYear, weekdayLong, weekdayShort } from '@/i18n/format';
import { useTheme } from '@/theme';
import {
  daysValue,
  last30Label,
  progressSentence,
  rateValue,
  recordLabel,
  recordValue,
  trend,
  weekdaySentence,
} from '@/i18n/stats-text';

/**
 * 3 · Détail d’une habitude — the four questions of the brief, in order. A young habit shows
 * its days first: they say more than charts that are still filling up.
 */
export default function HabitDetailScreen() {
  const { t } = useTranslation();
  const { mark } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const snapshot = useSnapshot();
  const today = useToday();
  const habit = snapshot.habits.find((h) => h.id === Number(id));

  // Deleted or unknown (e.g. an old link): only the way back.
  if (!habit) {
    return (
      <Screen>
        <BackLink label={t('stats.title')} fallback="/stats" chevron />
      </Screen>
    );
  }

  const s = habitStats(snapshot, habit, today, snapshot.settings.weekStartsOn);
  const change = trend(t, s.last30, s.last30Previous);
  const story = s.weekdayStory;
  const emphasized = story.ready ? [...story.hardest, ...story.easiest] : [];

  const { unit, rates } = s.periods;
  const bars: PeriodBar[] = rates.map((r) => ({
    key: r.key,
    axis: unit === 'week' ? String(Number(r.key.slice(8))) : monthLetter(r.key, locale),
    a11yLabel: unit === 'week' ? t('stats.weekOf', { date: dayMonth(r.key, locale) }) : monthYear(r.key, locale),
    rate: r,
    partial: r.partial,
  }));
  // A young habit's row runs into periods still to come: its caption says where it starts.
  const first = rates[0].key;
  const last = rates.at(-1)!;
  const caption =
    unit === 'week'
      ? t('stats.weeksCaption', { from: dayMonth(s.start, locale) })
      : last.partial
        ? t('stats.monthsCaption', { from: monthYear(first, locale), to: monthYear(last.key, locale) })
        : t('stats.monthsCaptionSince', { from: monthYear(first, locale) });

  const calendar = (
    <StatsSection title={t('stats.calendarTitle')}>
      <View className="rounded-[18px] bg-surface p-3.5">
        <CalendarGrid weeks={s.calendar} color={habit.color} weekStartsOn={snapshot.settings.weekStartsOn} />
      </View>
    </StatsSection>
  );

  return (
    <Screen scroll>
      <View className="gap-3">
        <BackLink label={t('stats.title')} fallback="/stats" chevron />
        <View className="flex-row items-center gap-3">
          <View className="size-3.5 rounded-full" style={{ backgroundColor: mark(habit.color) }} />
          <Title className="flex-1 text-4xl leading-[40px]">{habit.name}</Title>
        </View>
        {habit.archivedAt && <Text className="text-sm text-muted">{t('stats.archived')}</Text>}
      </View>

      <StatsSection title={t('stats.whereTitle')}>
        <View className="flex-row gap-2">
          {[
            { value: daysValue(t, s.streak), label: t('stats.streak') },
            { value: recordValue(t, s.record), label: recordLabel(t, s.record) },
            {
              value: rateValue(t, s.last30),
              label: last30Label(t, s.last30, s.start),
              extra: change && <TrendLine trend={change} />,
            },
          ].map((tile) => (
            <View key={tile.label} className="flex-1 rounded-[18px] bg-surface p-3.5">
              <StatTile value={tile.value} label={tile.label}>
                {tile.extra}
              </StatTile>
            </View>
          ))}
        </View>
      </StatsSection>

      {s.young && calendar}

      {/* Nothing to compare before the first day that counts. */}
      {bars.some((b) => b.rate.ratio !== null) && (
        <StatsSection title={t('stats.progressTitle')} sentence={progressSentence(t, s.years, s.start, s.young) ?? undefined}>
          <View className="gap-4 rounded-[18px] bg-surface px-3.5 pb-3 pt-4">
            <PeriodBars key={unit} bars={bars} color={habit.color} />
            <Text className="text-xs text-faint">{caption}</Text>
            {s.years.length > 1 && !s.young && (
              <View className="gap-2.5 border-t border-line pt-3.5">
                <Text className="text-xs font-semibold text-muted">{t('stats.byYear')}</Text>
                <HBars
                  color={habit.color}
                  rows={s.years.map((y) => ({ label: String(y.year), rate: y }))}
                  // Every year shows its value: there are only a few, and comparing them is the point.
                  emphasized={s.years.map((_, i) => i)}
                />
              </View>
            )}
          </View>
        </StatsSection>
      )}

      <StatsSection
        title={t('stats.weekdaysTitle')}
        sentence={weekdaySentence(t, story, s.weekdays.map((w) => w.index), s.weekdaysSince)}
      >
        {/* Bars from a handful of days would only show noise. */}
        {story.ready && (
          <View className="rounded-[18px] bg-surface p-3.5">
            <HBars
              color={habit.color}
              rows={s.weekdays.map((w) => ({
                label: weekdayShort(w.index, locale),
                a11yLabel: weekdayLong(w.index, locale),
                rate: w.rate,
              }))}
              emphasized={emphasized}
            />
          </View>
        )}
      </StatsSection>

      {!s.young && calendar}
    </Screen>
  );
}
