/** Compare decimals as strings so long answers never lose digits to floating-point rounding. */
export function normalizeFill(value: string): string {
  const text = value.trim().toLowerCase().replace(/\s+/g, ' ')
  // Strip sentence punctuation only at the edges before interpreting a number.
  const token = text.replace(/^[!?;:'"]+|[.,!?;:'"]+$/g, '').trim()
  const decimal = /^([+−-]?)(\d{1,3}(?:,\d{3})+|\d*)(?:\.(\d+))?$/.exec(token)
  if (!decimal || (!decimal[2] && !decimal[3])) {
    // Preserve ambiguous separators in numeric responses such as "7.000,0".
    if (/\d/.test(token) && /^[+−\d.,!?;:'"\s-]+$/.test(token)) return token
    return text.replace(/\.(?!\d)|[,!?;:'"]/g, '')
  }

  const [, sign, integer, fraction = ''] = decimal
  const whole = integer.replace(/,/g, '') || '0'
  const digits = fraction.replace(/0+$/, '')
  const prefix = sign === '-' || sign === '−' ? '-' : ''
  return prefix + whole + (digits ? '.' + digits : '')
}
