import { describe, expect, it } from 'vitest'
import { initials } from './initials'

describe('initials', () => {
  it('uses the first letter of the first and of the last name', () => {
    expect(initials('surya prakash')).toBe('SP')
    expect(initials('  Surya   Kumar  Prakash ')).toBe('SP')
  })
  it('gives one letter for one name, and a fallback for none', () => {
    expect(initials('Surya')).toBe('S')
    expect(initials('')).toBe('SKY')
  })
})
