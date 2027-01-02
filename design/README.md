# Mallbyte UI/UX design system

[Visual index](index.html) · [Interactive journeys](10_Prototypes/index.html) · [Figma setup](01_Figma/INSTALL.md) · [Quality and limits](13_Documentation/QA.md)

This self-contained archive documents the Mallbyte storefront, customer account, seller tools, administration and warehouse operations. Designers can edit screens and components. Engineers can trace them to their routes, React modules, tokens and related tests. All accounts, addresses, orders and payments in the examples use demonstration data.

## Open the archive locally

1. Clone the repository or extract its ZIP. Keep the entire `design/` directory together. GitHub shows HTML source. Open the local files in Chrome or Edge with JavaScript enabled to run them.
2. Open `design/index.html` to browse the 58 route views. Choose **All frames** for the full set of 188. Filter by workspace, width, language or appearance. Select a thumbnail for a scaled preview or **1∶1** for the captured width.
3. Open `design/10_Prototypes/index.html` for guided playback. Choose a journey, then use **Back** and the labeled action. Try J01 for purchase, J09 for publishing, J11 for user administration, or J19–J21 for language, theme and mobile navigation. The final action replays the journey.
4. For editable Figma components, follow the [import instructions](01_Figma/INSTALL.md). Start with the five-screen preview in a blank Design file. The plugin and model are under `01_Figma/`.

The browser archive works offline without Node.js, a development server, login or database. Guided actions switch among prepared examples. Record IDs and totals can differ between steps. Forms and shortcuts demonstrate selected states only. Keep real credentials and personal information out of the examples.

## Source and coverage

The archive was generated on 12 December 2026 from [`58adaeb05dacc14afcb036221efe6a3eee746db3`](https://github.com/sinamoghtaderfar/mallbyte/tree/58adaeb05dacc14afcb036221efe6a3eee746db3). The [route matrix](07_Information_Architecture/route-coverage.csv) covers all 58 localized page templates at that revision, including the fallback. The count comprises 7 storefront, 17 account, 13 seller, 20 administration and 1 operations views.

| Scope | Included |
| --- | --- |
| Screens | 58 route views and 130 additional states, each with editable HTML, a grouped SVG and a captured PNG |
| Interaction design | 71 wireframes, 22 guided journeys with 86 transitions, plus sitemap and navigation diagrams |
| Design system | 40 documented component families, 76 state specimens and 66 paired color roles |
| Responsive examples | 13 primary surfaces at 375, 768, 1024, 1440 and 1920 px |
| Localization | English, Persian with RTL layout, German and Turkish. The catalog demonstrates all four languages in Light, Dark and System modes. |
| Portfolio | Eight-page studies in [English](14_Portfolio_Case_Study/EN.pdf) and [German](14_Portfolio_Case_Study/DE.pdf) with editable HTML and CSS |

### Differences at integration

The [integration base `e10f90e`](https://github.com/sinamoghtaderfar/mallbyte/tree/e10f90e3a77bb0a8c4644d31a1026fc7b59708f6) has 59 localized page templates. All 58 original paths remain. The added `/[locale]/verify-email` page and its loading, confirmation, missing-token, sign-in, invalid-link and error states have no dedicated frames in this archive. The current [email verification component](../frontend/src/features/auth/components/email-verification.tsx) and [admin guard map](../frontend/src/features/auth/admin-area-guards.ts) describe the newer implementation. The storefront header and global stylesheet were unchanged between these revisions.

Treat capability lists, UI measurements and related test references as historical evidence. For current authorization and workflow behavior, consult the application and [architecture documentation](../docs/architecture/README.md).

**Note of 1 January 2027.** Reviewed frontend changes wait in draft pull requests and are not drawn here, for example tables that scroll by keyboard, the complete product gallery and steadier placeholders. The [frontend guide](../docs/architecture/FRONTEND_GUIDE.md) describes them. In its [checks](../docs/architecture/FRONTEND_GUIDE.md#accessibility) no page was wider than the screen, including the inventory pages that overflow in four examples here.

## How the package fits together

**Design language.** Ink & Ember pairs warm neutral surfaces with high-contrast actions and ember accents. Geist handles interface text, Instrument Serif handles storefront display text, Geist Mono handles identifiers and Vazirmatn supports Persian. Compare [foundations](02_Design_System/index.html) with the [component library](03_Components/index.html) to review color roles, focus, selection, feedback and direction.

**Screen architecture.** Route and state HTML use relative paths into the shared assets folder. The player reads its frame and journey definitions from [data.js](10_Prototypes/data.js) and loads the corresponding HTML in a frame. Original screenshots provide the browser reference. SVGs and the Figma model provide editable layers. The [editing guide](10_Prototypes/EDITING.md) explains how to keep the separate exports aligned.

**Design to code.** Look up a frame ID such as `MB06` in the [screen inventory](13_Documentation/screen-inventory.json), follow the [component mapping](13_Documentation/components-to-code.csv), then compare the [Figma layer mapping](13_Documentation/figma-to-code.csv) with the referenced React implementation. Paths beginning with `frontend/` refer to the repository root at the source revision. Open CSVs as UTF-8 with comma separators.

## Directory guide

| Area | How to use it |
|---|---|
| 01_Figma | Source, compiled plugin, local UI, complete editable design model, embedded media and [validation record](01_Figma/validation.json). |
| 02_Design_System | [Browse visual foundations](02_Design_System/index.html) and read the [usage rules](02_Design_System/FOUNDATIONS.md). |
| 03_Components | [Switch palette and direction](03_Components/index.html). Inspect [state recipes](03_Components/components.json) and their measured contexts. |
| 04_Wireframes | [Homepage](04_Wireframes/home.svg), [mobile catalog](04_Wireframes/products--375.svg) and 69 more SVG structures. Wires focus on the first 3000 px at most. |
| 05_High_Fidelity_Designs | Editable route HTML and matching grouped SVG in vectors. Try [product detail](05_High_Fidelity_Designs/products-detail.html). |
| 06_User_Flows | [22 flow maps](06_User_Flows/index.html), each with an editable Mermaid source and SVG. |
| 07_Information_Architecture | [Sitemap](07_Information_Architecture/sitemap.svg), [navigation](07_Information_Architecture/navigation.svg), role capabilities and route coverage. |
| 08_Responsive_Design | [Width and language matrix](08_Responsive_Design/RESPONSIVE.md), states, alternate layouts and corresponding SVG files. |
| 09_Accessibility | [AA review](09_Accessibility/REVIEW.md), contrast values and browser evidence. |
| 10_Prototypes | [Local player](10_Prototypes/index.html), [journey specification](10_Prototypes/journeys.json) and [editing guide](10_Prototypes/EDITING.md). |
| 11_Visual_Assets | Original browser screenshots, sample prints, mark, icons, CSS, fonts and license notices. |
| 12_Design_Tokens | [JSON](12_Design_Tokens/tokens.json), [CSS](12_Design_Tokens/tokens.css), [TypeScript](12_Design_Tokens/tokens.ts), [Figma definitions](12_Design_Tokens/figma-variables.json) and [DTCG-style data](12_Design_Tokens/mallbyte.tokens.json). |
| 13_Documentation | [UX study](13_Documentation/UX.md), [implementation notes](13_Documentation/IMPLEMENTATION.md), [Figma mapping](13_Documentation/figma-to-code.csv), [component matrix](13_Documentation/components-to-code.csv), [checkpoint](13_Documentation/checkpoint.json) and [QA](13_Documentation/QA.md). |
| 14_Portfolio_Case_Study | Printable bilingual studies. Edit [English HTML](14_Portfolio_Case_Study/EN.html), [German HTML](14_Portfolio_Case_Study/DE.html) and [shared styles](14_Portfolio_Case_Study/portfolio.css). Print with backgrounds, CSS paper size and no margins or browser header. |

## Review limits

- The [Figma development plugin](01_Figma/INSTALL.md) passed simulated construction checks. Native editor rendering, font availability and prototype playback still need verification. Some measured elements use fixed positions. Use the viewport-specific frames to compare layouts.
- Wireframes cover up to the first 3,000 px. The nine long inventory examples retain the full list in HTML and show the first 4,700 px in the vector and Figma versions. Four inventory examples reproduce horizontal overflow from the source application.
- The [accessibility review](09_Accessibility/REVIEW.md) covers selected states. Contrast and ARIA follow-up, screen reader testing and zoom checks remain open. The archive makes no claim of WCAG conformance.
- The [original QA report](13_Documentation/QA.md) documents generation-time checks. The archived reports, model and assets remain tied to the source revision.
