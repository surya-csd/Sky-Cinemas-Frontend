import { describe, expect, it } from 'vitest'
import { hasErrors, validateGuest, validateLogin, validateRegister, validEmail, validMobile } from './accountValidation'

describe('account validation (same rules as the legacy pages)', () => {
  it('email', () => {
    expect(validEmail('a.b-c@mail.example.com')).toBe(true)
    for (const bad of ['', 'a@b', 'a b@c.com', '@c.com']) expect(validEmail(bad)).toBe(false)
  })
  it('mobile is digits, at most 10', () => {
    expect(validMobile('55512345')).toBe(true)
    expect(validMobile('12345678901')).toBe(false)
    expect(validMobile('5551a')).toBe(false)
  })
  it('guest and login messages', () => {
    expect(validateGuest({ name: '', email: '', mobile: '' })).toEqual({ name: 'Please enter the name', email: 'Please enter the email id', mobile: 'Please enter the mobile number' })
    expect(validateLogin({ email: 'a@b.com', password: ' ' })).toEqual({ password: 'Please enter the password' })
  })
  it('register password rules', () => {
    const ok = { name: 'A', email: 'a@b.com', mobile: '5551', password: 'abcd', confirm: 'abcd', terms: true }
    expect(hasErrors(validateRegister(ok))).toBe(false)
    expect(validateRegister({ ...ok, password: 'abc', confirm: 'abc' }).password).toMatch(/at least 4/)
    expect(validateRegister({ ...ok, password: 'abcdefghi', confirm: 'abcdefghi' }).password).toMatch(/at most 8/)
    expect(validateRegister({ ...ok, confirm: 'abce' }).confirm).toBe('Passwords do not match.')
    expect(validateRegister({ ...ok, terms: false }).terms).toBeDefined()
  })
})

describe('new password rule', () => {
  it('says plainly that 8 characters is the most allowed', async () => {
    const { passwordRule, validateChangePassword } = await import('./accountValidation')
    expect(passwordRule).toMatch(/4 to 8 characters/)
    expect(passwordRule).toMatch(/Maximum 8/)
    expect(validateChangePassword({ current: 'x', password: '123456789', confirm: '123456789' }).password).toMatch(/at most 8/)
    expect(validateChangePassword({ current: 'x', password: '123', confirm: '123' }).password).toMatch(/at least 4/)
    expect(validateChangePassword({ current: 'x', password: '12345678', confirm: '12345678' }).password).toBeUndefined()
  })
})
