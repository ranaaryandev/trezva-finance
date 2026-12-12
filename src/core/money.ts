import type { AppSettings, CurrencyCode } from './types';

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; locale: string; name: string }> = {
  INR: { symbol: '₹', locale: 'en-IN', name: 'Indian Rupee (₹)' },
  USD: { symbol: '$', locale: 'en-US', name: 'US Dollar ($)' },
  EUR: { symbol: '€', locale: 'de-DE', name: 'Euro (€)' },
  GBP: { symbol: '£', locale: 'en-GB', name: 'British Pound (£)' },
  AED: { symbol: 'د.إ', locale: 'en-AE', name: 'UAE Dirham (AED)' },
  SGD: { symbol: 'S$', locale: 'en-SG', name: 'Singapore Dollar (S$)' }
};

export const DEFAULT_EXCHANGE_RATES_TO_INR: Record<CurrencyCode, number> = {
  INR: 1,
  USD: 84.5,
  EUR: 91.0,
  GBP: 107.0,
  AED: 23.0,
  SGD: 63.0
};

/**
 * Convert major decimal string/number (e.g. 125.50) into exact integer minor units (paise/cents).
 * Avoids binary IEEE-754 accumulation bugs by converting via string parsing first.
 */
export function toMinorUnits(value: number | string): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    return Math.round(value * 100);
  }
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const match = /^([+-])?(\d*)(?:\.(\d*))?$/.exec(trimmed);
  if (!match) {
    const num = Number(trimmed);
    return Number.isFinite(num) ? Math.round(num * 100) : 0;
  }
  const sign = match[1] === '-' ? -1 : 1;
  const whole = match[2] ? parseInt(match[2], 10) : 0;
  const fracRaw = (match[3] || '').padEnd(3, '0');
  const twoDigits = parseInt(fracRaw.slice(0, 2), 10);
  const roundUp = parseInt(fracRaw[2] || '0', 10) >= 5 ? 1 : 0;
  return sign * (whole * 100 + twoDigits + roundUp);
}

export function fromMinorUnits(paise: number): number {
  return Math.round(paise) / 100;
}

export function convertMinorUnits(
  amountMinor: number,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  ratesToInr: Record<CurrencyCode, number>
): number {
  if (fromCurrency === toCurrency) return Math.round(amountMinor);
  const fromRate = ratesToInr[fromCurrency] || 1;
  const toRate = ratesToInr[toCurrency] || 1;
  return Math.round((amountMinor * fromRate) / toRate);
}

export function formatMoney(
  amountMinor: number,
  currency: CurrencyCode = 'INR',
  settings?: Pick<AppSettings, 'currencyDecimals'>,
  forceSign?: '+' | '-'
): string {
  const safeMinor = Number.isFinite(amountMinor) ? Math.round(amountMinor) : 0;
  const meta = CURRENCY_META[currency] || CURRENCY_META.INR;
  const mode = settings?.currencyDecimals || 'auto';
  const hasRemainder = Math.abs(safeMinor) % 100 !== 0;

  let minFrac = 0;
  let maxFrac = 2;
  if (mode === 'whole') {
    minFrac = 0;
    maxFrac = 0;
  } else if (mode === 'minor') {
    minFrac = 2;
    maxFrac = 2;
  } else {
    minFrac = hasRemainder ? 2 : 0;
    maxFrac = 2;
  }

  const absValue = fromMinorUnits(Math.abs(safeMinor));
  const formattedAbs = new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac
  }).format(absValue);

  if (forceSign === '+') return '+' + formattedAbs;
  if (forceSign === '-') return '-' + formattedAbs;
  return safeMinor < 0 ? '-' + formattedAbs : formattedAbs;
}
