import localFont from "next/font/local";

/*
 * Self-hosted (SIL OFL) variable fonts: no runtime font CDN request. The main Latin fonts are
 * preloaded on every page. Extended subsets declare their unicode-range, so browsers fetch them
 * only for text that needs them (Turkish ğ/ş/İ, Persian script). See fonts/README.md.
 *
 * next/font reads these options at compile time, so every value must be a literal.
 */

export const geist = localFont({ src: "./fonts/geist-latin-wght.woff2", variable: "--font-geist", weight: "100 900", display: "swap" });
export const geistExtended = localFont({
  src: "./fonts/geist-latin-ext-wght.woff2", variable: "--font-geist-ext", weight: "100 900", display: "swap", preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});
export const geistMono = localFont({ src: "./fonts/geist-mono-latin-wght.woff2", variable: "--font-geist-mono", preload: false, weight: "100 900", display: "swap" });
export const geistMonoExtended = localFont({
  src: "./fonts/geist-mono-latin-ext-wght.woff2", variable: "--font-geist-mono-ext", weight: "100 900", display: "swap", preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});
export const instrument = localFont({
  src: [
    { path: "./fonts/instrument-serif-latin-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-instrument",
  display: "swap",
});
export const instrumentExtended = localFont({
  src: [
    { path: "./fonts/instrument-serif-latin-ext-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/instrument-serif-latin-ext-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-instrument-ext",
  display: "swap",
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});
/** Persian body and display text. Not preloaded: most English, German and Turkish pages render no Arabic-script glyphs. */
export const vazirmatn = localFont({
  src: "./fonts/vazirmatn-arabic-wght.woff2", variable: "--font-vazirmatn", weight: "100 900", display: "swap", preload: false,
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC" }],
});

export const fontVariables = [geist, geistExtended, geistMono, geistMonoExtended, instrument, instrumentExtended, vazirmatn]
  .map((font) => font.variable)
  .join(" ");
