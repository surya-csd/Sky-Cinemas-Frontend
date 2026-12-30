/**
 * Every Kuwaiti dinar amount on the site goes through here, so all of them read the same: exactly two decimals, "3.50 KWD".
 * Amounts stay numbers everywhere else; this is only used when drawing them.
 */

/** A number from a number or from text such as "7.500", "7.500 KWD" or "1,250.5". Null when there is no usable number. */
export function parseAmount(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const text = value.replace(/KWD/gi, '').replace(/,/g, '').trim()
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : null
}

/** Rounds to 2 decimals as a person would (1.005 → 1.01) instead of by the binary value of the double (which gives 1.00). */
function toTwoDecimals(amount: number): string {
  const rounded = Number(`${Math.round(Number(`${Math.abs(amount)}e2`))}e-2`)
  const safe = Number.isFinite(rounded) ? rounded : Math.abs(amount)
  return `${amount < 0 && safe !== 0 ? '-' : ''}${safe.toFixed(2)}`
}

/** "3.50 KWD". Null for a missing or invalid value, so the caller decides what to show (never a misleading 0.00 or NaN). */
export function formatKWDOrNull(value: number | string | null | undefined): string | null {
  const amount = parseAmount(value)
  return amount === null ? null : `${toTwoDecimals(amount)} KWD`
}

/** "3.50 KWD", or the placeholder (default "—") when the value is missing or invalid. */
export function formatKWD(value: number | string | null | undefined, placeholder = '—'): string {
  return formatKWDOrNull(value) ?? placeholder
}

/** Just the number part, "3.50", for places that print the currency separately. */
export function formatAmount(value: number | string | null | undefined, placeholder = '—'): string {
  const amount = parseAmount(value)
  return amount === null ? placeholder : toTwoDecimals(amount)
}
