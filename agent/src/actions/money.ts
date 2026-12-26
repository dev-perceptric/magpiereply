// Stripe amounts are in a currency's smallest unit: whole yen, cents, or thousandths of a dinar. Every other currency
// has two decimals. ISK and UGX have no cents either, but Stripe still counts them in hundredths. Keep this in step
// with brain/magpie_brain/stripe.py.
const ZERO_DECIMAL = new Set(['bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf', 'krw', 'mga', 'pyg', 'rwf', 'vnd', 'vuv', 'xaf', 'xof', 'xpf']);
const THREE_DECIMAL = new Set(['bhd', 'jod', 'kwd', 'omr', 'tnd']);

export function decimalsOf(currency: string): number {
  const code = currency.toLowerCase();
  if (ZERO_DECIMAL.has(code)) return 0;
  return THREE_DECIMAL.has(code) ? 3 : 2;
}

// "$34.00", "¥5,000", "KWD 12.345".
export function formatAmount(minor: number, currency: string): string {
  const decimals = decimalsOf(currency);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
    .format(minor / 10 ** decimals)
    .replace(/\u00a0/g, ' ');
}

// Whether a message names this amount: "$1,234.00", "1234.00 USD", "1.234,00 €", or "$1,234" when there are no cents.
export function mentionsAmount(text: string, minor: number, currency: string): boolean {
  const decimals = decimalsOf(currency);
  const digits = String(minor).padStart(decimals + 1, '0');
  const whole = digits.slice(0, digits.length - decimals);
  const fraction = digits.slice(digits.length - decimals);
  const grouped = (separator: string) => whole.replace(/\B(?=(\d{3})+$)/g, separator);
  const wholes = [whole, grouped(','), grouped('.'), grouped(' ')];
  const written = fraction ? [`${whole}.${fraction}`, `${whole},${fraction}`, `${grouped(',')}.${fraction}`, `${grouped('.')},${fraction}`, `${grouped(' ')},${fraction}`] : [];
  if (Number(fraction) === 0) written.push(...wholes);
  const plain = text.replace(/[\u00a0\u202f]/g, ' ');
  return written.some(amount => new RegExp(`(?<![\\d]|\\d[.,])${amount.replace(/\./g, '\\.')}(?!\\d|[.,]\\d)`).test(plain));
}
