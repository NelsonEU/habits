import type { TFunction } from 'i18next';

import type { Day } from '@/domain/day';
import { FRACTION_UNDER_DAYS, type Rate, type Streak, type WeekdayStory } from '@/domain/stats';
import { locale } from '.';
import { dayMonth, monthShort, percent, weekdayLong } from './format';

/*
 * The small texts the statistics screens share, so the overview cards and the
 * detail screen always say the same thing the same way.
 */

export const daysValue = (t: TFunction, n: number) => t('stats.daysShort', { count: n });

export const recordValue = (t: TFunction, record: Streak | null) => (record ? daysValue(t, record.length) : t('stats.noValue'));

/** "Record · août 2026", or just "Record" when there is none yet. */
export const recordLabel = (t: TFunction, record: Streak | null) =>
  record ? t('stats.recordOn', { date: `${monthShort(record.end.slice(0, 7), locale)} ${record.end.slice(0, 4)}` }) : t('stats.record');

/** "75 %", or "6/8" over a handful of days, where a percent would read like a grade. */
export const rateValue = (t: TFunction, rate: Rate) =>
  rate.ratio === null
    ? t('stats.noValue')
    : rate.total < FRACTION_UNDER_DAYS
      ? t('stats.fraction', { done: rate.done, total: rate.total })
      : percent(rate.ratio, locale);

/** "Last 30 days" (or `short`, "30 days"), or "Since Nov 3" while the habit is younger than that. */
export const last30Label = (t: TFunction, rate: Rate, start: Day, short = false) =>
  rate.total < 30 ? t('stats.since', { date: dayMonth(start, locale) }) : short ? t('stats.last30Short') : t('stats.last30');

/**
 * The last 30 days compared with the 30 before: which way it went, and the earlier rate
 * ("↓ 87 % avant"). Null when there's no earlier period. Compares the rounded percents
 * shown on screen, so "83 %" next to "83 % avant" is never an arrow.
 */
export function trend(t: TFunction, current: Rate, previous: Rate | null) {
  if (current.ratio === null || !previous || previous.ratio === null) return null;
  const now = Math.round(current.ratio * 100);
  const before = Math.round(previous.ratio * 100);
  const direction: 'up' | 'down' | 'same' = now > before ? 'up' : now < before ? 'down' : 'same';
  const pct = percent(previous.ratio, locale);
  return { direction, pct, text: t('stats.before', { pct }) };
}

/**
 * "73 % de jours réussis en 2026, contre 57 % en 2025 et 51 % en 2024", or "… depuis le 3 nov."
 * for a habit that started this year or is still young (a few days of last year compare nothing).
 */
export function progressSentence(
  t: TFunction,
  years: { year: number; done: number; total: number; ratio: number | null }[],
  start: Day,
  young: boolean,
): string | null {
  const known = years.filter((y): y is typeof y & { ratio: number } => y.ratio !== null);
  const current = known.at(-1);
  if (!current) return null;
  if (young || (known.length === 1 && start > `${current.year}-01-01`)) {
    const done = known.reduce((n, y) => n + y.done, 0);
    const total = known.reduce((n, y) => n + y.total, 0);
    return t('stats.progressSentenceSince', { pct: percent(done / total, locale), date: dayMonth(start, locale) });
  }
  const others = known
    .slice(0, -1)
    .reverse()
    .map((y) => t('stats.yearItem', { pct: percent(y.ratio, locale), year: y.year }));
  const pct = percent(current.ratio, locale);
  if (others.length === 0) return t('stats.progressSentence', { pct, year: current.year });
  const list = others.length === 1 ? others[0] : `${others.slice(0, -1).join(', ')}${t('stats.and')}${others.at(-1)}`;
  return t('stats.progressSentenceVs', { pct, year: current.year, others: list });
}

/**
 * "Monday is your hardest day, Friday your easiest (last 12 months)", or "(since 3 Nov)" for a
 * habit younger than that (`since`). `story` positions point into `weekdays`.
 */
export function weekdaySentence(t: TFunction, story: WeekdayStory, weekdays: number[], since: Day | null): string {
  if (!story.ready) return t('stats.weekdaysSoon', { count: story.weeksToGo });
  const period = (sentence: string) =>
    since ? t('stats.weekdaysPeriodSince', { sentence, date: dayMonth(since, locale) }) : t('stats.weekdaysPeriod', { sentence });
  if (story.hardest.length === 0 && story.easiest.length === 0) return period(t('stats.weekdaysEven'));
  // "Monday, Wednesday and Saturday"; in French "lundi, le mercredi et le samedi", after "Le ".
  const names = (positions: number[]) => {
    const days = positions.map((i) => weekdayLong(weekdays[i], locale));
    return days.length === 1 ? days[0] : `${days.slice(0, -1).join(t('stats.dayListSep'))}${t('stats.dayListAnd')}${days.at(-1)}`;
  };
  const { hardest, easiest } = story;
  const sentence =
    hardest.length === 0
      ? t('stats.weekdaysEasiest', { count: easiest.length, days: names(easiest) })
      : t('stats.weekdaysHardest', { count: hardest.length, days: names(hardest) }) +
        (easiest.length === 0 ? '' : t('stats.weekdaysEasiestToo', { count: easiest.length, days: names(easiest) }));
  return period(sentence);
}
