export const COUNTRY_OPTIONS = [
  { code: 'IN', name: 'India', defaultCurrency: 'INR', defaultFormat: 'indian', defaultFy: 'april' },
  { code: 'US', name: 'United States', defaultCurrency: 'USD', defaultFormat: 'international', defaultFy: 'january' },
  { code: 'GB', name: 'United Kingdom', defaultCurrency: 'GBP', defaultFormat: 'international', defaultFy: 'april' },
  { code: 'AE', name: 'United Arab Emirates', defaultCurrency: 'AED', defaultFormat: 'international', defaultFy: 'january' },
  { code: 'SG', name: 'Singapore', defaultCurrency: 'SGD', defaultFormat: 'international', defaultFy: 'january' },
  { code: 'EU', name: 'Eurozone', defaultCurrency: 'EUR', defaultFormat: 'international', defaultFy: 'january' },
  { code: 'CA', name: 'Canada', defaultCurrency: 'CAD', defaultFormat: 'international', defaultFy: 'january' },
  { code: 'AU', name: 'Australia', defaultCurrency: 'AUD', defaultFormat: 'international', defaultFy: 'april' },
  { code: 'JP', name: 'Japan', defaultCurrency: 'JPY', defaultFormat: 'international', defaultFy: 'april' },
];

export const CURRENCY_OPTIONS = [
  { code: 'INR', symbol: '₹', label: 'INR (₹) — Indian Rupee' },
  { code: 'USD', symbol: '$', label: 'USD ($) — US Dollar' },
  { code: 'EUR', symbol: '€', label: 'EUR (€) — Euro' },
  { code: 'GBP', symbol: '£', label: 'GBP (£) — British Pound' },
  { code: 'AED', symbol: 'AED', label: 'AED — UAE Dirham' },
  { code: 'SGD', symbol: 'S$', label: 'SGD (S$) — Singapore Dollar' },
  { code: 'CAD', symbol: 'C$', label: 'CAD (C$) — Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$) — Australian Dollar' },
  { code: 'JPY', symbol: '¥', label: 'JPY (¥) — Japanese Yen' },
];

const DEFAULT_PREFS = {
  currency: 'INR',
  numberFormat: 'indian',
  country: 'IN',
};

export function setDisplayPrefs(prefs = {}) {
  if (typeof window === 'undefined') return;
  try {
    const merged = {
      ...getDisplayPrefs(),
      ...prefs,
    };
    localStorage.setItem('finsight_display_prefs', JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }
}

export function getDisplayPrefs() {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem('finsight_display_prefs');
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function getCurrencySymbol() {
  const { currency } = getDisplayPrefs();
  return CURRENCY_OPTIONS.find((c) => c.code === currency)?.symbol || currency || '₹';
}

export function formatINR(paise) {
  const { currency, numberFormat } = getDisplayPrefs();
  const locale = numberFormat === 'international' ? 'en-US' : 'en-IN';
  const amount = Number(paise || 0) / 100;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency || 'INR',
      minimumFractionDigits: currency === 'JPY' ? 0 : 2,
      maximumFractionDigits: currency === 'JPY' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatRupeesCompact(paise) {
  const { currency, numberFormat } = getDisplayPrefs();
  const locale = numberFormat === 'international' ? 'en-US' : 'en-IN';
  const amount = Number(paise || 0) / 100;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount)}`;
  }
}

export function toPaiseInput(rupeesStr) {
  const val = Number(String(rupeesStr || '0').replace(/,/g, '').trim());
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 100);
}

export function toRupeesNumber(paise) {
  return Number((Number(paise || 0) / 100).toFixed(2));
}

export function formatDate(dateInput) {
  if (!dateInput) return '—';
  return new Date(dateInput).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  return new Date(dateInput).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Transport',
  'Rent',
  'Utilities',
  'Loan EMI / Due',
  'Credit Card Payment',
  'Shopping',
  'Healthcare',
  'Entertainment',
  'Education',
  'Travel',
  'Cash Withdrawal',
  'Investment',
  'Salary',
  'Freelance / Business',
  'Refund / Cashback',
  'Transfer',
  'Other',
];
