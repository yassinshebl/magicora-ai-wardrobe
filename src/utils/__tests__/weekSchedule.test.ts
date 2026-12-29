import { describe, it, expect } from 'vitest';
import {
  OCCASION_PRESETS,
  addDaysToDateKey,
  formatDateKey,
  formatShortDateLabel,
  formatWeekRangeLabel,
  getOrderedWeekDays,
  getTodayDateKey,
  getTodayWeekDayKey,
  getWeekDates,
  getWeekStartDateKey,
  parseDateKey,
} from '../weekSchedule';

describe('weekSchedule real-date utilities', () => {
  it('orders the 7 weekdays cleanly from any chosen start day', () => {
    expect(getOrderedWeekDays('sat')).toEqual(['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri']);
    expect(getOrderedWeekDays('sun')).toEqual(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']);
    expect(getOrderedWeekDays('mon')).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
    expect(getOrderedWeekDays(undefined)).toEqual(['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri']);
  });

  it('formats, parses, and adds local YYYY-MM-DD date keys without UTC drift', () => {
    expect(formatDateKey(new Date(2026, 11, 29))).toBe('2026-12-29');
    expect(getTodayDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(parseDateKey('2026-12-29')?.getDate()).toBe(29);
    expect(parseDateKey('2026-02-31')).toBeNull();
    expect(parseDateKey('invalid')).toBeNull();

    // Year rollover Dec 29 + 5 days = Jan 3, 2027
    expect(addDaysToDateKey('2026-12-29', 5)).toBe('2027-01-03');
    expect(addDaysToDateKey('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('computes the 7 real dates for any anchor date and chosen Week Start Day', () => {
    // 2026-12-29 is Tuesday
    expect(getTodayWeekDayKey(new Date(2026, 11, 29))).toBe('tue');

    // Week starting Saturday containing Tue Dec 29 -> Sat Dec 26 .. Fri Jan 1
    expect(getWeekStartDateKey('2026-12-29', 'sat')).toBe('2026-12-26');
    const satWeek = getWeekDates('2026-12-29', 'sat');
    expect(satWeek).toHaveLength(7);
    expect(satWeek[0].dateKey).toBe('2026-12-26');
    expect(satWeek[0].weekdayKey).toBe('sat');
    expect(satWeek[3].dateKey).toBe('2026-12-29');
    expect(satWeek[3].weekdayKey).toBe('tue');
    expect(satWeek[6].dateKey).toBe('2027-01-01');
    expect(satWeek[6].weekdayKey).toBe('fri');

    // Week starting Monday containing Tue Dec 29 -> Mon Dec 28 .. Sun Jan 3
    expect(getWeekStartDateKey('2026-12-29', 'mon')).toBe('2026-12-28');
    const monWeek = getWeekDates('2026-12-29', 'mon');
    expect(monWeek[0].dateKey).toBe('2026-12-28');
    expect(monWeek[6].dateKey).toBe('2027-01-03');
  });

  it('formats dates and week ranges strictly as DD/MM/YYYY', () => {
    const start = new Date(2026, 11, 26);
    const end = new Date(2027, 0, 1);
    expect(formatShortDateLabel(start, 'en')).toBe('26/12/2026');
    expect(formatShortDateLabel(end, 'ar')).toBe('01/01/2027');
    expect(formatWeekRangeLabel(start, end, 'en')).toBe('26/12/2026 - 01/01/2027');
    expect(OCCASION_PRESETS).toEqual(['work', 'university', 'gym', 'going-out', 'casual']);
  });
});
