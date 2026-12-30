import { describe, expect, it } from 'vitest'
import { formatAmount, formatKWD, formatKWDOrNull, parseAmount } from '@/lib/currency'

describe('formatKWD', () => {
  it.each([
    [3.5, '3.50 KWD'],
    [7, '7.00 KWD'],
    [10.2, '10.20 KWD'],
    [12.99, '12.99 KWD'],
    [0, '0.00 KWD'],
    ['3.500', '3.50 KWD'],
    ['7.500 KWD', '7.50 KWD'],
    ['1,250.5', '1250.50 KWD'],
    [1.005, '1.01 KWD'],
    [0.1 + 0.2, '0.30 KWD'],
    [-2.5, '-2.50 KWD'],
  ])('formats %s as %s', (input, expected) => {
    expect(formatKWD(input)).toBe(expected)
  })

  it('never invents a value for missing or invalid input', () => {
    for (const bad of [null, undefined, '', 'abc', NaN, Infinity]) {
      expect(formatKWD(bad)).toBe('—')
      expect(formatKWDOrNull(bad)).toBeNull()
      expect(formatAmount(bad)).toBe('—')
    }
    expect(formatKWD(null, 'n/a')).toBe('n/a')
    expect(parseAmount('x')).toBeNull()
  })
})
