import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, isDateString, toDateString, todayString } from './date.ts'

describe('date helpers', () => {
  it('formats a local date with zero padding', () => {
    expect(toDateString(new Date(2025, 0, 5, 23, 59))).toBe('2025-01-05')
    expect(todayString(new Date(2025, 11, 31, 0, 1))).toBe('2025-12-31')
  })

  it('adds days across month and year ends and leap days', () => {
    expect(addDays('2025-01-31', 1)).toBe('2025-02-01')
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2025-03-01', -1)).toBe('2025-02-28')
    expect(addDays('2025-03-01', 0)).toBe('2025-03-01')
  })

  it('counts days between dates', () => {
    expect(daysBetween('2025-01-01', '2025-01-01')).toBe(0)
    expect(daysBetween('2025-01-01', '2025-03-01')).toBe(59)
    expect(daysBetween('2025-03-01', '2025-01-01')).toBe(-59)
    // Spans a daylight-saving change in most of Europe and the US.
    expect(daysBetween('2025-03-20', '2025-04-05')).toBe(16)
  })

  it('validates date strings', () => {
    expect(isDateString('2025-02-28')).toBe(true)
    expect(isDateString('2025-02-30')).toBe(false)
    expect(isDateString('2025-2-3')).toBe(false)
    expect(isDateString(20250101)).toBe(false)
    expect(isDateString(null)).toBe(false)
  })
})
