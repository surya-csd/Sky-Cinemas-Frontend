/** "Surya Prakash" → "SP": the first letter of the first name and of the last name. One name gives one letter. */
export const initials = (name: string) => {
  const parts = name.split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0]
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] : undefined
  return `${first ?? ''}${last ?? ''}`.toUpperCase() || 'SKY'
}
