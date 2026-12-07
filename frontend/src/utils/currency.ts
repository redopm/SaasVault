export type CurrencyCode = 'INR' | 'USD';

const USD_RATE = 84;
const STORAGE_KEY = 'saasvault_currency';

export function getSavedCurrency(): CurrencyCode {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'USD' || val === 'INR') return val;
  } catch {
    // Ignore storage restriction
  }
  return 'INR';
}

export function saveCurrency(code: CurrencyCode): void {
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Ignore storage restriction
  }
}

export function formatPrice(amountInr: number, currency: CurrencyCode): string {
  if (currency === 'USD') {
    const usd = Math.max(1, Math.round(amountInr / USD_RATE));
    return `$${usd.toLocaleString('en-US')}`;
  }
  return `₹${amountInr.toLocaleString('en-IN')}`;
}
