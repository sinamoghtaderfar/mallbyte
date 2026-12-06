import { intlTag, type AppLocale } from "./locales";

/**
 * Locale-aware presentation of canonical values. Inputs stay canonical (numbers, decimal strings,
 * ISO 8601 timestamps); these helpers never parse localized text back into values.
 *
 * Amounts are formatted as plain numbers: the API returns IRR amounts without a currency field,
 * and this layer deliberately performs no conversion. A future multi-currency feature should pass
 * an explicit ISO 4217 code to `money()` instead of inferring a currency from the language.
 */
type DateInput = Date | string | number;
type Cacheable = Intl.NumberFormat | Intl.DateTimeFormat | Intl.RelativeTimeFormat | Intl.ListFormat | Intl.PluralRules;

const formatterCache = new Map<string, Cacheable>();

function cached<T extends Cacheable>(key: string, create: () => T): T {
  let formatter = formatterCache.get(key) as T | undefined;
  if (!formatter) {
    formatter = create();
    formatterCache.set(key, formatter);
  }
  return formatter;
}

function toDate(value: DateInput): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

export const EMPTY_VALUE = "—";

const DATE_STYLES = {
  short: { dateStyle: "short" },
  medium: { dateStyle: "medium" },
  long: { dateStyle: "long" },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

const DATE_TIME_STYLES = {
  short: { dateStyle: "short", timeStyle: "short" },
  medium: { dateStyle: "medium", timeStyle: "short" },
  long: { dateStyle: "long", timeStyle: "short" },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
  ["second", 1],
];

const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"] as const;

export type Formatters = ReturnType<typeof createFormatters>;

export function createFormatters(locale: AppLocale) {
  const tag = intlTag(locale);
  const numberFormat = (options: Intl.NumberFormatOptions = {}) =>
    cached(`n|${tag}|${JSON.stringify(options)}`, () => new Intl.NumberFormat(tag, options));
  const dateFormat = (options: Intl.DateTimeFormatOptions) =>
    cached(`d|${tag}|${JSON.stringify(options)}`, () => new Intl.DateTimeFormat(tag, options));

  return {
    locale,
    /** Plain number with locale digits and separators. */
    number(value: unknown, options?: Intl.NumberFormatOptions) {
      const number = toNumber(value);
      return number === null ? EMPTY_VALUE : numberFormat(options).format(number);
    },
    /** Existing catalog and order amounts (IRR, no currency in the API) with up to two decimals. */
    amount(value: unknown) {
      const number = toNumber(value);
      return number === null ? (value === null || value === undefined || value === "" ? EMPTY_VALUE : String(value)) : numberFormat({ maximumFractionDigits: 2 }).format(number);
    },
    /** Amount with an explicit ISO 4217 currency. Callers must supply the currency; no conversion happens. */
    money(value: unknown, currency: string) {
      const number = toNumber(value);
      return number === null ? EMPTY_VALUE : numberFormat({ style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: currency === "IRR" ? 0 : 2 }).format(number);
    },
    /** Ratio between 0 and 1 rendered as a percentage. */
    percent(ratio: unknown, maximumFractionDigits = 0) {
      const number = toNumber(ratio);
      return number === null ? EMPTY_VALUE : numberFormat({ style: "percent", maximumFractionDigits }).format(number);
    },
    /** Value already expressed in percent points (e.g. 12.5 for 12.5%). */
    percentPoints(points: unknown, maximumFractionDigits = 1) {
      const number = toNumber(points);
      return number === null ? EMPTY_VALUE : numberFormat({ style: "percent", maximumFractionDigits }).format(number / 100);
    },
    compact(value: unknown) {
      const number = toNumber(value);
      return number === null ? EMPTY_VALUE : numberFormat({ notation: "compact", maximumFractionDigits: 1 }).format(number);
    },
    date(value: DateInput | null | undefined, style: keyof typeof DATE_STYLES = "medium") {
      const date = value === null || value === undefined ? null : toDate(value);
      return date ? dateFormat(DATE_STYLES[style]).format(date) : EMPTY_VALUE;
    },
    dateTime(value: DateInput | null | undefined, style: keyof typeof DATE_TIME_STYLES = "medium") {
      const date = value === null || value === undefined ? null : toDate(value);
      return date ? dateFormat(DATE_TIME_STYLES[style]).format(date) : EMPTY_VALUE;
    },
    time(value: DateInput | null | undefined, withSeconds = false) {
      const date = value === null || value === undefined ? null : toDate(value);
      return date ? dateFormat({ timeStyle: withSeconds ? "medium" : "short" }).format(date) : EMPTY_VALUE;
    },
    /** Custom Intl date options, e.g. `{ month: "short", day: "numeric" }` for chart axes. */
    dateParts(value: DateInput | null | undefined, options: Intl.DateTimeFormatOptions) {
      const date = value === null || value === undefined ? null : toDate(value);
      return date ? dateFormat(options).format(date) : EMPTY_VALUE;
    },
    dateRange(start: DateInput, end: DateInput, style: keyof typeof DATE_STYLES = "medium") {
      const from = toDate(start);
      const to = toDate(end);
      if (!from || !to) return EMPTY_VALUE;
      return dateFormat(DATE_STYLES[style]).formatRange(from, to);
    },
    /** "3 minutes ago", "in 2 days"; `now` is injectable for deterministic tests. */
    relativeTime(value: DateInput | null | undefined, now: DateInput = Date.now()) {
      const date = value === null || value === undefined ? null : toDate(value);
      const reference = toDate(now);
      if (!date || !reference) return EMPTY_VALUE;
      const seconds = Math.round((date.getTime() - reference.getTime()) / 1000);
      const [unit, size] = RELATIVE_UNITS.find(([, unitSeconds]) => Math.abs(seconds) >= unitSeconds) ?? RELATIVE_UNITS[RELATIVE_UNITS.length - 1];
      const formatter = cached(`r|${tag}`, () => new Intl.RelativeTimeFormat(tag, { numeric: "auto" }));
      return formatter.format(Math.round(seconds / size), unit);
    },
    /** Duration such as "2 hr, 5 min" built from Intl unit formatting. */
    duration(totalSeconds: unknown) {
      const number = toNumber(totalSeconds);
      if (number === null) return EMPTY_VALUE;
      const seconds = Math.max(0, Math.round(number));
      const parts: string[] = [];
      const units: [Intl.NumberFormatOptions["unit"], number][] = [["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
      let remainder = seconds;
      for (const [unit, size] of units) {
        const amount = Math.floor(remainder / size);
        remainder -= amount * size;
        if (amount > 0 || (unit === "second" && parts.length === 0)) parts.push(numberFormat({ style: "unit", unit, unitDisplay: "short" }).format(amount));
        if (parts.length === 2) break;
      }
      return cached(`l|${tag}|unit`, () => new Intl.ListFormat(tag, { type: "unit", style: "short" })).format(parts);
    },
    /** Milliseconds such as request latency. */
    milliseconds(value: unknown, maximumFractionDigits = 0) {
      const number = toNumber(value);
      return number === null ? EMPTY_VALUE : numberFormat({ style: "unit", unit: "millisecond", unitDisplay: "short", maximumFractionDigits }).format(number);
    },
    fileSize(bytes: unknown) {
      let number = toNumber(bytes);
      if (number === null || number < 0) return EMPTY_VALUE;
      let index = 0;
      while (number >= 1000 && index < BYTE_UNITS.length - 1) {
        number /= 1000;
        index += 1;
      }
      return numberFormat({ style: "unit", unit: BYTE_UNITS[index], unitDisplay: "short", maximumFractionDigits: index === 0 ? 0 : 1 }).format(number);
    },
    list(items: string[], type: "conjunction" | "disjunction" = "conjunction") {
      return cached(`l|${tag}|${type}`, () => new Intl.ListFormat(tag, { type, style: "long" })).format(items);
    },
  };
}
