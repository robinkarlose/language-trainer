/*
  Local-date helpers. A "date string" is always "YYYY-MM-DD" in the learner's LOCAL time zone
  (not UTC), so "today" changes at the learner's midnight. Nothing here reads the clock
  except todayString(), and even that takes an optional Date so tests can control it.
*/

export type DateString = string

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** Turns a Date into "YYYY-MM-DD" using local time. */
export function toDateString(date: Date): DateString {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Today's local date. Pass `now` in tests. */
export function todayString(now: Date = new Date()): DateString {
  return toDateString(now)
}

/** True for a real calendar date written as "YYYY-MM-DD" (so "2025-02-30" is rejected). */
export function isDateString(value: unknown): value is DateString {
  if (typeof value !== 'string') return false
  const match = DATE_PATTERN.exec(value)
  if (!match) return false
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

const DATE_SHAPE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

/**
 * The quick check: "YYYY-MM-DD" with a month from 01 to 12 and a day from 01 to 31, without
 * building a Date (so "2025-02-30" passes). For the app's own saved data, read at every start:
 * a year of study holds thousands of dates, and the app never writes an impossible one.
 */
export function looksLikeDateString(value: unknown): value is DateString {
  return typeof value === 'string' && DATE_SHAPE.test(value)
}

/** Parses "YYYY-MM-DD" into a local Date at midnight. Call only with valid strings. */
function parse(value: DateString): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** Adds (or subtracts, if negative) whole days. Safe across month ends and daylight-saving changes. */
export function addDays(value: DateString, days: number): DateString {
  const date = parse(value)
  date.setDate(date.getDate() + days)
  return toDateString(date)
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: DateString, to: DateString): number {
  const msPerDay = 24 * 60 * 60 * 1000
  // Round because a daylight-saving day is 23 or 25 hours long.
  return Math.round((parse(to).getTime() - parse(from).getTime()) / msPerDay)
}
