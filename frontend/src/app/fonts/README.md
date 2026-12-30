# Self-hosted fonts

All files are unmodified WOFF2 subsets from the Fontsource 5.3.1 npm packages. The latin files predate the
internationalization work; the others were added for German and Turkish characters and Persian text.
Every family is licensed under the SIL Open Font License 1.1. The full notices are in `LICENSE-fonts.txt`.

| File | Family | Fontsource package | Subset | Loaded when |
| --- | --- | --- | --- | --- |
| `geist-latin-wght.woff2` | Geist (variable) | `@fontsource-variable/geist` | latin | Every page (preloaded) |
| `geist-latin-ext-wght.woff2` | Geist (variable) | `@fontsource-variable/geist` | latin-ext | Text uses a latin-ext character, such as Turkish ğ, ş or İ |
| `geist-mono-latin-wght.woff2` | Geist Mono (variable) | `@fontsource-variable/geist-mono` | latin | Monospaced text uses Latin glyphs |
| `geist-mono-latin-ext-wght.woff2` | Geist Mono (variable) | `@fontsource-variable/geist-mono` | latin-ext | Monospaced text uses a latin-ext character |
| `instrument-serif-latin-400.woff2`, `-italic` | Instrument Serif | `@fontsource/instrument-serif` | latin | Every page (preloaded) |
| `instrument-serif-latin-ext-400.woff2`, `-italic` | Instrument Serif | `@fontsource/instrument-serif` | latin-ext | Display text uses a latin-ext character |
| `vazirmatn-arabic-wght.woff2` | Vazirmatn (variable) | `@fontsource-variable/vazirmatn` | arabic | Text uses an Arabic-script character, such as Persian storefront copy. The language selector uses English names |

Each extended or Arabic subset declares the subset's `unicode-range`, so browsers download it only when a page
renders a character in that range. Persian pages use Vazirmatn for body and display text and keep Geist
for Latin characters such as email addresses, SKUs and order numbers.

To update a family, download the same Fontsource package version with `npm pack`, copy the WOFF2 files
under the names above, keep the copyright notices in `LICENSE-fonts.txt` and update the unicode ranges in
`src/app/fonts.ts` if Fontsource changes them.
