import { WEEK_DAY_KEYS, type Language, type WeekDayKey } from '../types/domain';

export const OCCASION_PRESETS = ['work', 'university', 'gym', 'going-out', 'casual'] as const;

export type OccasionPreset = (typeof OCCASION_PRESETS)[number];

const JS_DAY_TO_KEY: readonly WeekDayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const WEEK_KEY_TO_JS_DAY: Record<WeekDayKey, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

export interface CalendarWeekDay {
  dateKey: string;
  weekdayKey: WeekDayKey;
  date: Date;
}

export function getOrderedWeekDays(startDay?: WeekDayKey): WeekDayKey[] {
  const safeStart: WeekDayKey =
    startDay && (WEEK_DAY_KEYS as readonly string[]).includes(startDay) ? startDay : 'sat';
  const startIdx = WEEK_DAY_KEYS.indexOf(safeStart);
  return [...WEEK_DAY_KEYS.slice(startIdx), ...WEEK_DAY_KEYS.slice(0, startIdx)];
}

export function getTodayWeekDayKey(date: Date = new Date()): WeekDayKey {
  return JS_DAY_TO_KEY[date.getDay()] ?? 'sat';
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateKey(date: Date = new Date()): string {
  return formatDateKey(date);
}

export function parseDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const parsed = parseDateKey(dateKey) ?? new Date();
  const next = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + deltaDays);
  return formatDateKey(next);
}

export function getWeekStartDateKey(anchorDateKey: string, startDay?: WeekDayKey): string {
  const safeStart: WeekDayKey =
    startDay && (WEEK_DAY_KEYS as readonly string[]).includes(startDay) ? startDay : 'sat';
  const anchor = parseDateKey(anchorDateKey) ?? new Date();
  const targetJsDay = WEEK_KEY_TO_JS_DAY[safeStart];
  const diff = (anchor.getDay() - targetJsDay + 7) % 7;
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - diff);
  return formatDateKey(start);
}

export function getWeekDates(anchorDateKey: string, startDay?: WeekDayKey): CalendarWeekDay[] {
  const startKey = getWeekStartDateKey(anchorDateKey, startDay);
  const startDate = parseDateKey(startKey) ?? new Date();
  return Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + idx);
    return {
      dateKey: formatDateKey(d),
      weekdayKey: JS_DAY_TO_KEY[d.getDay()] ?? 'sat',
      date: d,
    };
  });
}

export function formatShortDateLabel(date: Date, _lang?: Language): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatWeekRangeLabel(startDate: Date, endDate: Date, _lang?: Language): string {
  return `${formatShortDateLabel(startDate)} - ${formatShortDateLabel(endDate)}`;
}
