/** Compare decimals as strings so long answers never lose digits to floating-point rounding. */
export function normalizeFill(value: string): string {
  // Remove prose punctuation first, preserving decimal points in "7.0." and "3.5 cm".
  const text = value
    .toLowerCase()
    .replace(/\.(?!\d)|[,!?;:'"]/g, '')
    .trim()
    .replace(/\s+/g, ' ')

  const decimal = /^([+−-]?)(\d*)(?:\.(\d+))?$/.exec(text)
  if (!decimal || (!decimal[2] && !decimal[3])) return text

  const [, sign, integer, fraction = ''] = decimal
  const digits = fraction.replace(/0+$/, '')
  const prefix = sign === '-' || sign === '−' ? '-' : ''
  return prefix + (integer || '0') + (digits ? '.' + digits : '')
}
