/** Compare decimals as strings so long answers never lose digits to floating-point rounding. */
export function normalizeFill(value: string): string {
  const text = value.trim().toLowerCase().replace(/\s+/g, ' ')
  // Strip sentence punctuation only at the edges before interpreting a number.
  const token = text.replace(/^[!?;:'"]+|[.,!?;:'"]+$/g, '').trim()
  // Remove grouping only for consistently grouped numbers like 1,000 or 1'000.
  const grouped = /^[+−-]?\d{1,3}([,'’])\d{3}(?:\1\d{3})*(?:\.\d+)?$/.test(token)
  const number = grouped ? token.replace(/[,'’]/g, '') : token
  const decimal = /^([+−-]?)(\d*)(?:\.(\d+))?$/.exec(number)
  if (!decimal || (!decimal[2] && !decimal[3])) {
    // Preserve ambiguous separators in numeric responses such as "7.000,0".
    if (/\d/.test(token) && /^[+−\d.,!?;:'"\s-]+$/.test(token)) return token
    return text.replace(/\.(?!\d)|[,!?;:'"]/g, '')
  }

  const [, sign, integer, fraction = ''] = decimal
  const digits = fraction.replace(/0+$/, '')
  const prefix = sign === '-' || sign === '−' ? '-' : ''
  return prefix + (integer || '0') + (digits ? '.' + digits : '')
}
