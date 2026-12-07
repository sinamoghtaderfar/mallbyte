import { describe, expect, it } from "vitest";

import { createFormatters } from "../format";
import { DEFAULT_LOCALE, LOCALES, LOCALE_DEFINITIONS, intlTag, isAppLocale, localeDirection, toSupportedLocale } from "../locales";

describe("locale registry", () => {
  it("registers English (default), Persian, German and Turkish with native names", () => {
    expect(LOCALES).toEqual(["en", "fa", "de", "tr"]);
    expect(DEFAULT_LOCALE).toBe("en");
    expect(LOCALES.map((locale) => LOCALE_DEFINITIONS[locale].nativeName)).toEqual(["English", "فارسی", "Deutsch", "Türkçe"]);
  });

  it("marks only Persian as right-to-left", () => {
    expect(LOCALES.filter((locale) => localeDirection(locale) === "rtl")).toEqual(["fa"]);
  });

  it("accepts only registered codes", () => {
    expect(isAppLocale("fa")).toBe(true);
    for (const value of ["FA", "fa-IR", "xx", "", "../en", "en/../../etc"]) expect(isAppLocale(value), value).toBe(false);
  });

  it("maps regional tags to supported locales and rejects everything else", () => {
    expect(toSupportedLocale("de-AT")).toBe("de");
    expect(toSupportedLocale("FA_ir")).toBe("fa");
    expect(toSupportedLocale("tr")).toBe("tr");
    expect(toSupportedLocale("pt-BR")).toBeNull();
    expect(toSupportedLocale("x".repeat(64))).toBeNull();
    expect(toSupportedLocale(undefined)).toBeNull();
  });

  it("always formats with the Gregorian calendar", () => {
    for (const locale of LOCALES) expect(intlTag(locale)).toContain("-u-ca-gregory-");
    expect(intlTag("fa")).toBe("fa-IR-u-ca-gregory-nu-arabext");
    expect(intlTag("fa", { latinDigits: true })).toBe("fa-IR-u-ca-gregory-nu-latn");
  });
});

describe("locale formatting", () => {
  const sample = new Date(Date.UTC(2026, 2, 21, 9, 30));

  it("formats amounts as plain numbers without adding or converting a currency", () => {
    expect(createFormatters("en").amount("1234567.5")).toBe("1,234,567.5");
    expect(createFormatters("de").amount(1234567.5)).toBe("1.234.567,5");
    expect(createFormatters("fa").amount(1234567)).toBe("۱٬۲۳۴٬۵۶۷");
    expect(createFormatters("tr").amount(1234.25)).toBe("1.234,25");
    for (const locale of LOCALES) expect(createFormatters(locale).amount(1500)).not.toMatch(/[$€﷼]|IRR|USD|EUR/);
  });

  it("keeps empty and non-numeric amounts recognizable", () => {
    expect(createFormatters("en").amount(null)).toBe("—");
    expect(createFormatters("fa").amount("")).toBe("—");
    expect(createFormatters("de").amount("n/a")).toBe("n/a");
  });

  it("uses Persian digits and the Gregorian calendar for Persian dates", () => {
    const text = createFormatters("fa").date(sample, "long");
    expect(text).toMatch(/[۰-۹]/);
    expect(text).toContain("۲۰۲۶");
    expect(text).not.toContain("۱۴۰۵");
  });

  it("formats percentages, relative times, durations, file sizes and lists per locale", () => {
    expect(createFormatters("en").percent(0.25)).toBe("25%");
    expect(createFormatters("de").percent(0.25)).toBe("25 %");
    expect(createFormatters("tr").percent(0.25)).toBe("%25");
    expect(createFormatters("en").relativeTime(new Date("2026-03-20T09:30:00Z"), new Date("2026-03-21T09:30:00Z"))).toBe("yesterday");
    expect(createFormatters("en").duration(3725)).toBe("1 hr, 2 min");
    expect(createFormatters("en").fileSize(1_500_000)).toBe("1.5 MB");
    expect(createFormatters("de").list(["A", "B", "C"])).toBe("A, B und C");
  });
});
