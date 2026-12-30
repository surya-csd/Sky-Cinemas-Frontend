/**
 * The checks the legacy pages run in the browser before posting (Views/BookNow/Login.cshtml, Views/Register/Index.cshtml). The server
 * repeats almost none of them, so they are kept identical here, and nothing is posted unless they pass.
 */
export const emailPattern = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/

export const mobileMaxLength = 10
export const registerPasswordMin = 4
export const registerPasswordMax = 8
/** Shown under every field where a new password is typed (the account system stores at most 8 characters). */
export const passwordRule = `Password must be ${registerPasswordMin} to ${registerPasswordMax} characters. Maximum ${registerPasswordMax} characters allowed.`

export type FieldErrors<T extends string> = Partial<Record<T, string>>

export const validEmail = (value: string) => emailPattern.test(value.trim())
export const validMobile = (value: string) => value.trim() !== '' && /^\d+$/.test(value.trim()) && value.trim().length <= mobileMaxLength

export type GuestField = 'name' | 'email' | 'mobile'
export function validateGuest(input: { name: string; email: string; mobile: string }): FieldErrors<GuestField> {
  const errors: FieldErrors<GuestField> = {}
  if (input.name.trim() === '') errors.name = 'Please enter the name'
  if (input.email.trim() === '') errors.email = 'Please enter the email id'
  else if (!validEmail(input.email)) errors.email = 'Please enter a valid email id'
  if (input.mobile.trim() === '') errors.mobile = 'Please enter the mobile number'
  else if (!validMobile(input.mobile)) errors.mobile = 'Please enter a valid mobile number (digits only)'
  return errors
}

export type LoginField = 'email' | 'password'
export function validateLogin(input: { email: string; password: string }): FieldErrors<LoginField> {
  const errors: FieldErrors<LoginField> = {}
  if (input.email.trim() === '') errors.email = 'Please enter the email id'
  else if (!validEmail(input.email)) errors.email = 'Please enter a valid email id'
  if (input.password.trim() === '') errors.password = 'Please enter the password'
  return errors
}

export type RegisterField = GuestField | 'password' | 'confirm' | 'terms'
export function validateRegister(input: { name: string; email: string; mobile: string; password: string; confirm: string; terms: boolean }): FieldErrors<RegisterField> {
  const errors: FieldErrors<RegisterField> = { ...validateGuest(input) }
  const password = input.password.trim()
  if (password === '') errors.password = 'Please enter the create password'
  else if (password.length < registerPasswordMin) errors.password = `Password should be at least ${registerPasswordMin} characters.`
  else if (password.length > registerPasswordMax) errors.password = `Password can be at most ${registerPasswordMax} characters.`
  if (input.confirm.trim() === '') errors.confirm = 'Please enter the confirm password'
  else if (password !== input.confirm.trim()) errors.confirm = 'Passwords do not match.'
  if (!input.terms) errors.terms = 'Please select the terms and condition'
  return errors
}

export const hasErrors = (errors: Record<string, string | undefined>) => Object.values(errors).some(Boolean)

export type ChangePasswordField = 'current' | 'password' | 'confirm'
export function validateChangePassword(input: { current: string; password: string; confirm: string }): FieldErrors<ChangePasswordField> {
  const errors: FieldErrors<ChangePasswordField> = {}
  const password = input.password.trim()
  if (input.current.trim() === '') errors.current = 'Please enter your current password'
  // The old My Account page only checks that the fields are filled in and match; the server checks the current password.
  if (password === '') errors.password = 'Please enter the new password'
  else if (password.length < registerPasswordMin) errors.password = `Password should be at least ${registerPasswordMin} characters.`
  else if (password.length > registerPasswordMax) errors.password = `Password can be at most ${registerPasswordMax} characters.`
  if (input.confirm.trim() === '') errors.confirm = 'Please confirm the new password'
  else if (password !== input.confirm.trim()) errors.confirm = 'Passwords do not match.'
  return errors
}
