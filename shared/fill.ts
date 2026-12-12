/** Compare decimals as strings so long answers never lose digits to floating-point rounding. */
export function normalizeFill(value: string): string {
  const text = value.trim().toLowerCase().replace(/\s+/g, ' ')
  const decimal = /^([+−-]?)(\d*)(?:\.(\d*))?$/.exec(text)
  if (decimal && (decimal[2] || decimal[3])) {
    const [, sign, integer, fraction = ''] = decimal
    const digits = fraction.replace(/0+$/, '')
    const prefix = sign === '-' || sign === '−' ? '-' : ''
    return prefix + (integer || '0') + (digits ? '.' + digits : '')
  }

  // Keep decimal points inside longer answers such as "3.5 cm".
  return text.replace(/\.(?!\d)|[,!?;:'"]/g, '')
}
