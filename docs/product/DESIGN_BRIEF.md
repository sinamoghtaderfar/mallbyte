# Mallbyte product design brief

**IMPLEMENTED baseline** · [4cd0cfdc](PRD.md) · Read alongside the [frontend design system](../../frontend/docs/design-system.md), [tokens](../../frontend/src/app/globals.css) and [application flows](APP_FLOW.md). The design conventions below guide review. Coverage varies by screen.

## Identity and objectives

Ink & Ember gives product photography and editorial copy space on warm paper surfaces. Near-black ink carries primary actions and structure. Ember marks brand moments, selection and discounts. A shopper should recognize what can be bought, a seller should see which lines need work, and a reviewer should be able to trace a decision to its source.

Preserve the distinction between an offer and a committed order, the buyer's total and a seller's share, receipt and refund, and a simulated payment and an external outcome. Use published content and server-supplied values. Do not invent delivery promises, stock guarantees, currencies or endorsements to fill a layout.

## Navigation map

These paths follow the [locale route tree](../../frontend/src/app/%5Blocale%5D). Prefix each path with the selected locale. [ShellFrame](../../frontend/src/components/layout/shell-frame.tsx) selects the frame. [Account links](../../frontend/src/components/layout/account-navigation.tsx) and [workspace groups](../../frontend/src/components/layout/workspace-nav.ts) guide navigation. Enforce access again at the server.

| Audience | Starting points and destinations | Design priority |
| --- | --- | --- |
| Visitor | `/` → `/products` → `/products/[id]`, plus `/pages/[slug]`, `/faq` and `/auth` | Keep imagery readable, search and filter controls reachable, availability explicit and published copy intact. |
| Buyer | `/cart` → `/checkout` → `/orders/[id]/payment` → `/orders/[id]` | Keep quantities, discounts, charge and final amount together. Explain failure and pending states before inviting another payment. |
| Account holder | `/profile`, `/addresses`, `/wishlist`, `/recently-viewed`, `/notifications`, `/orders`, `/returns`, `/support` | Use a sidebar that becomes a horizontal rail on narrow screens. Keep case history, private evidence and the next permitted action in context. |
| Seller | `/seller/apply` → `/seller/status` → `/seller/dashboard`. Work in `/seller/store`, `/seller/products`, `/seller/orders`, `/seller/returns`, `/seller/analytics`, `/seller/finance` and `/seller/offboarding`. | Distinguish moderation from saleability, the seller's fulfilment from the whole order, and held from eligible credit. |
| Operations and editorial teams | `/admin`, `/admin/categories`, `/admin/sellers`, `/admin/content`, `/admin/orders`, `/admin/shipments`, `/admin/returns`, `/admin/inventory`, `/warehouse/transfers` | Show the current queue, filters, ownership and consequence of each transition. Use a reasoned confirmation for consequential decisions. |
| Finance and analysts | `/admin/analytics`, `/admin/financial`, `/admin/finance`, `/admin/monitoring` | Separate performance, cash, obligations and discrepancies. Keep period, currency and evidence quality visible near the metric. |
| Administrators | `/admin/users`, `/admin/super`, `/admin/sellers/offboarding`, `/admin/observability`, `/admin/observability/workflows` | Distinguish investigation, request, approval and execution. Preserve actor and target identifiers and explain blocked actions. |

## Visual and interaction system

| Layer | Convention |
| --- | --- |
| Surfaces | Pair `background` and `foreground` for the canvas, warm #f7f5f0 with #1c1b19 in light and #141312 with #f5f1eb in dark. Choose `surface`, `raised` or `sunken` for cards, overlays and image wells. |
| Actions | Use `ink` with `on-action` and `brand` with `on-brand`. Ember adapts from #c93d0b to #f58a5b. Use control and focus tokens for boundaries. Pair each status tone with its label. |
| Type | Locally hosted Geist for UI, Vazirmatn for Persian, Instrument Serif for editorial titles and Geist Mono for codes. Use tabular figures for comparable amounts. Typical body copy is 14–16 px. |
| Space | The storefront container is capped at 88 rem with 16, 24 and 32 px gutters across widths. The frame owns workspace spacing. Use the existing 12 px control and 14 px card radii. Prefer standard 44 px controls to compact actions on touch surfaces. |
| Hierarchy | [Shared UI](../../frontend/src/components/ui) supplies buttons, fields and badges. Compose cards, page headings, breadcrumbs, statistics and section navigation into feature panels. Use the frame for the surrounding navigation and footer. |

For a queue, put filters above a [framed table](../../frontend/src/components/ui/data-display.tsx) with a textual status and a clear row action. Filter on the server where the API supports it. Where a filter covers only the loaded page, say so, and use named pagination. Keep wide columns scrollable within the frame. A detail view can pair a timeline and facts with a sticky decision panel on desktop. Stack them in reading order on phones.

In financial dashboards use labels, values, units and a table alongside chart color. Use theme variables for axes, series and tooltips. Preserve [refund diagnostics](../../frontend/src/features/insights/components/refund-evidence.tsx). An invalid evidence warning qualifies the reported amount. Never add distinct daily payment counts to obtain the period count. Treat absence as unknown where the API cannot prove zero.

## Forms and feedback

- Keep labels, required markers, hint text and field errors together. Preserve valid input on refusal. State the affected record and consequence in a [confirmation dialog](../../frontend/src/components/ui/confirm-dialog.tsx). Require a reason where the workflow calls for one.
- During loading, preserve layout with skeletons and keep an action's label while busy. Disable duplicate submission without promising server replay protection.
- An empty collection needs an explanation and a useful next action. Distinguish no matching filters from no orders or unavailable evidence.
- Use [notices](../../frontend/src/components/ui/states.tsx) for status and alerts. Offer a safe retry for a failed read. Recheck a write with an unknown outcome before repeating it.
- Distinguish expired authentication from insufficient permission. Offer sign-in or a permitted destination. Avoid revealing protected records, internal notes or private file URLs in denial text.

## Appearance and language

The [appearance bootstrap](../../frontend/public/appearance-v1.js) applies the local choice before hydration. System follows device preference. Light and Dark override it. The choice belongs to the browser profile and origin and can persist across account changes. Test storage denial and tab synchronization. Treat additional reliability work in [#39](https://github.com/sinamoghtaderfar/mallbyte/pull/39) as **PENDING PR**. The same holds for the later work on loading, phones, wide tables and recovery in [#58](https://github.com/sinamoghtaderfar/mallbyte/pull/58), [#61](https://github.com/sinamoghtaderfar/mallbyte/pull/61) and [#88](https://github.com/sinamoghtaderfar/mallbyte/pull/88) to [#100](https://github.com/sinamoghtaderfar/mallbyte/pull/100). The [frontend guide](../architecture/FRONTEND_GUIDE.md) compares main with the combined drafts and lists the checks that were made.

Use English, German and Turkish left to right and Persian right to left. Use logical alignment, accommodate longer translated labels and isolate mixed-direction prices, tracking codes and identifiers with the [LTR helper](../../frontend/src/components/ui/ltr.tsx). Retain route, search state and session during language changes. Follow the [localization contract](../i18n/conventions.md).

## Browser verification

Review representative screens with keyboard only. Check visible focus, tab order, Escape, dialog containment and focus return, native controls, reduced motion and screen-reader labels. Verify error announcements, chart alternatives and contrast on actual surfaces. The design system targets 4.5:1 for normal text and 3:1 for large text, focus indicators and essential boundaries. These are review criteria, with no platform-wide certification.

Use [Playwright guidance](../../frontend/docs/PLAYWRIGHT_E2E.md), [keyboard tests](../../frontend/e2e/dialog-keyboard.spec.ts), [localization tests](../../frontend/e2e/i18n.spec.ts) and [deep screens](../../frontend/e2e/deep-screens.spec.ts). Check overflow, loading, refusal, retry, keyboard and both palettes. Deep-screen fixtures use mocked responses at 390, 834 and 1440 px. The separate [appearance report](../appearance/README.md) records synthetic standalone Chromium checks including public pages at 390, 768, 1024 and 1440 px. Preserve the revision, data source, viewport, role and locale with new evidence. Those earlier results do not prove every combination on this revision.

## Archived design intent

The [archive](../../design/README.md) includes [foundations](../../design/02_Design_System/FOUNDATIONS.md), [high-fidelity screens](../../design/05_High_Fidelity_Designs), an [analytics example](../../design/05_High_Fidelity_Designs/admin-analytics.html) and [journey sources](../../design/06_User_Flows/J01.mmd). Use them for design rationale and layout exploration. Resolve differences against current routes, components, CSS and server contracts. A prototype control or demo number supplies no evidence of a shipped operation.
