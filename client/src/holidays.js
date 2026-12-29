import { format, addDays, getDay, lastDayOfMonth } from 'date-fns';

// Holidays are computed, not stored: they never touch the events table, so they
// can't be edited, deleted, or trigger reminders. Months are 0-based (as in Date).

const SUN = 0, MON = 1, THU = 4;

const nthWeekday = (year, month, weekday, n) => {
  const first = new Date(year, month, 1);
  return addDays(first, ((weekday - getDay(first) + 7) % 7) + (n - 1) * 7);
};

const lastWeekday = (year, month, weekday) => {
  const last = lastDayOfMonth(new Date(year, month, 1));
  return addDays(last, -((getDay(last) - weekday + 7) % 7));
};

// Gregorian Easter (Meeus/Jones/Butcher algorithm)
const easter = (year) => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1);
};

const HOLIDAYS = [
  // Federal holidays (on the actual day, not the weekday observed by offices)
  ["New Year's Day",              y => new Date(y, 0, 1)],
  ['Martin Luther King Jr. Day',  y => nthWeekday(y, 0, MON, 3)],
  ["Presidents' Day",             y => nthWeekday(y, 1, MON, 3)],
  ['Memorial Day',                y => lastWeekday(y, 4, MON)],
  ['Juneteenth',                  y => new Date(y, 5, 19)],
  ['Independence Day',            y => new Date(y, 6, 4)],
  ['Labor Day',                   y => nthWeekday(y, 8, MON, 1)],
  ['Columbus Day',                y => nthWeekday(y, 9, MON, 2)],
  ['Veterans Day',                y => new Date(y, 10, 11)],
  ['Thanksgiving',                y => nthWeekday(y, 10, THU, 4)],
  ['Christmas Day',               y => new Date(y, 11, 25)],

  // Widely celebrated, not federal
  ["Valentine's Day",             y => new Date(y, 1, 14)],
  ["St. Patrick's Day",           y => new Date(y, 2, 17)],
  ['Easter',                      easter],
  ["Mother's Day",                y => nthWeekday(y, 4, SUN, 2)],
  ["Father's Day",                y => nthWeekday(y, 5, SUN, 3)],
  ['Halloween',                   y => new Date(y, 9, 31)],
  ['Christmas Eve',               y => new Date(y, 11, 24)],
  ["New Year's Eve",              y => new Date(y, 11, 31)],
];

// Same shape as an all-day event, plus `isHoliday`.
export function getHolidays(year) {
  return HOLIDAYS.map(([title, dateFor]) => {
    const date = format(dateFor(year), 'yyyy-MM-dd');
    return { id: `holiday-${date}-${title}`, title, date, start_time: null, end_time: null, isHoliday: true };
  });
}

// The year around a date, plus its neighbours, so views that cross New Year are covered.
export function getHolidaysAround(year) {
  return [year - 1, year, year + 1].flatMap(getHolidays);
}
