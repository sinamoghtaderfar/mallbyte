# Ink & Ember · implementation guide

[Visual foundation sheet](index.html) · [State library](../03_Components/index.html) · [Canonical exports](../12_Design_Tokens/tokens.json)

**Identity.** The [32 px mark](../11_Visual_Assets/mallbyte-mark.svg) combines an ink tile, the double arch and an ember square. Pair it with the original lowercase wordmark in a fixed LTR group. The header uses a 10 px gap and a 21 px semibold wordmark. Keep the mark square. On dark fixed editorial backgrounds use the inverse treatment seen in the footer. Do not recolor the artwork to match a theme.

**Color.** Paper and white separate page from surface. Ink and on-action form the high-emphasis pair. Brand and on-brand support an accent action. Slate and ember ramps provide secondary steps. Restrict editorial colors to intentional fixed surfaces. Success, warning, danger and info include soft fills and line colors. Retain the accompanying status text. See [contrast review](../09_Accessibility/REVIEW.md).

**Typography.** Instrument Serif gives the storefront a distinct display voice. Geist is used for controls, headings, tables and body copy. Geist Mono handles identifiers where appropriate. Persian prioritizes Vazirmatn for display and body. Specimens in the library are a working scale extracted from representative contexts. Actual sizes can vary by breakpoint and feature.

| Role | Family | Size / line height | Weight |
|---|---|---:|---:|
| Hero | Instrument Serif | 88 / 90 | 400 |
| Display | Instrument Serif | 44 / 46 | 400 |
| Account | Instrument Serif | 36 / 38 | 400 |
| Heading | Geist | 30 / 36 | 600 |
| Metric | Geist | 28 / 28 | 600 |
| Section | Geist | 18 / 28 | 600 |
| Body | Geist | 16 / 24 | 400 |
| Action | Geist | 14 / 20 | 500 |
| Table | Geist | 14 / 20 | 400 |
| Label | Geist | 12 / 16 | 600 |
| Identifier | Geist Mono | 14 / 20 | 400 |
| Persian | Vazirmatn | 16 / 26 | 400 |
| Persian heading | Vazirmatn | 30 / 40 | 600 |

**Rhythm.** A 4 px base plus half steps describes common Tailwind spacing. Keep labels near inputs, use larger gaps between sections, and group field errors with their inputs. Default controls are typically 44 px high. The code overrides xl, 2xl and 3xl radius to 12, 14 and 18 px. Search, preference groups and some navigation use full pills.

**Elevation.** Start with a subtle outline and xs or sm elevation. Medium separates floating controls. Layered lg and xl shadows use a theme-aware elevation color. Reserve stronger depth for overlays. The plugin reproduces representative effects. The exact CSS declarations are in [source-values.css](../12_Design_Tokens/source-values.css).

**Layout.** The section grid is a design aid. Figma frames get hidden 4, 8 or 12 column guides. Actual CSS uses feature-specific grids and flex layouts. Refer to the [responsive matrix](../08_Responsive_Design/RESPONSIVE.md) for sizing and navigation changes.

**Icons and motion.** Use the bundled Lucide shapes at the measured size. Match the surrounding text color. A globe denotes language and the appearance glyph indicates the saved choice. Button transitions use 150 ms, a product image can scale to 1.04 over 700 ms and a toast can expire after 3000 ms. Respect reduced motion. The journey player's next control and prototype transitions are review aids.

**Provenance.** The paired colors come from frontend/src/app/globals.css. JSON and TypeScript also describe measured sizes, representative type roles and durations. CSS custom properties expose palettes and dimensions. mallbyte.tokens.json uses DTCG-style color, dimension and duration objects. figma-variables.json is a readable list of mode values for the importer schema. Use the complete design model for import. No proposed product changes were introduced into the implementation token namespace.
