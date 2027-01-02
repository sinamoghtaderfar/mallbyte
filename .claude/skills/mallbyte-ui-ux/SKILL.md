---
name: mallbyte-ui-ux
description: Interface quality for Mallbyte's Ink & Ember design system. Use when improving or reviewing layout, visual hierarchy, spacing, typography, colour, dark or light appearance, responsive behavior, Persian RTL layout, keyboard and screen-reader access, empty, loading or error states, or when comparing a screen with a design file. Use mallbyte-frontend for routing, data fetching, state and translations.
---

# Mallbyte UI/UX

Scope: how a screen looks, reads and responds. Data, routing, state and message catalogs are in `mallbyte-frontend`.

## Sources of truth

| Source | Status |
| --- | --- |
| `frontend/src/app/globals.css` | Current tokens for both palettes |
| `frontend/docs/design-system.md` | Current rules for tokens, typography, components, layout and operational screens |
| `frontend/src/components/ui/`, `frontend/src/components/layout/` | Current components and shells |
| `design/` | Archive generated on 12 December 2026 from an older revision. Good for intent and flows, not for current behavior. The email verification page has no frame there |

When they differ, the implemented interface wins. Report the difference. Do not change the product to match an archived frame unless the owner asks for that design.

## Before you change a screen

Open it in its real shell and note the route, role, width, language, appearance and content extremes (long name, no data, many rows, large amount). State the one problem the change solves. Then look for a screen that already solves it.

## Design rules

- **Tokens.** Use semantic utilities for new surfaces and controls, such as `bg-surface`, `text-muted`, `bg-ink text-on-action`, `bg-brand text-on-brand` and `outline-focus`. The older slate and ember ramps adapt to both palettes. A raw hex value adapts to neither, and a `dark:` override bypasses the tokens.
- **Type.** Geist for the interface, Instrument Serif for storefront display text only, Geist Mono for identifiers, Vazirmatn for Persian. Keep one `h1` per page and a heading order without gaps.
- **Spacing and shape.** Follow the neighbouring screen. Controls have a 12 px radius, cards 14 px, and page content sits in `.mb-container`.
- **Components.** Use the shared Button, Input, Card, Badge, PageHeader, Pagination, dialogs and states. Extend a shared component when several screens need the variant. Do not fork it in a feature.
- **One primary action** per view. Destructive actions look different and confirm through `ConfirmDialog`.

## Marketplace workflows

- **Storefront.** Search, product, price and stock state come first. Preferences stay secondary to search, cart and account.
- **Checkout and payment.** Show amounts, discount, shipping and total before the commitment. Disable the submit control while its request runs.
- **Orders and returns.** Show the status in words, the last event and the next possible step. A multi-seller order shows progress per seller.
- **Seller, admin and warehouse.** Follow "Operational screen patterns" in the design system: filters, table, selection and detail stay stable while data reloads.
- **Money.** Render amounts through `Price` or `useFormat()`. Show a currency only where the API returns one, as payments and finance do, and never invent one. An unknown amount is not zero.

## States

| State | Must show |
| --- | --- |
| Loading | Skeleton in the final layout, no jump |
| Empty | What belongs here and the next action |
| Error | What failed, a retry, and the input kept |
| Denied | That access is missing, without revealing the object |
| Partial or stale | What is current and what is not |

## Accessibility

- Everything works with the keyboard, in visual order, with a visible focus ring. A dialog traps focus, closes with Escape and returns focus.
- Text contrast is at least 4.5:1. Large text, focus rings and control borders need 3:1. Check both palettes.
- Colour never carries meaning alone. Icons that act have a name. Async results use `role="status"` or `role="alert"`.
- Controls are at least 44 px high, except the 36 px small button. Respect reduced motion.

## Responsive, RTL and appearance

- Check 390, 834 and 1440 px for every screen change. For the shared header, navigation and preferences also check 375, 768, 1024 and 1920 px, the widths `frontend/e2e/appearance.spec.ts` uses.
- The page itself never scrolls sideways. A wide table scrolls in its own frame.
- Check English and Persian. Use the longest of the German and Turkish labels for wrapping. Mirror directional icons in RTL. Keep identifiers, codes and charts left to right.
- `data-appearance` stores the choice (light, dark, system) and `data-theme` the resolved palette. Keep `frontend/public/appearance-v1.js` and `frontend/src/features/appearance/` in step, and check a reload and a system change.

## Validation

From `frontend/`, with the Playwright runner prepared as in `mallbyte-testing`:

```sh
npm run test:run -- src/components/ui src/components/layout
PLAYWRIGHT_PORT=3417 .playwright-runner/node_modules/.bin/playwright test e2e/appearance.spec.ts e2e/i18n.spec.ts e2e/dialog-keyboard.spec.ts e2e/form-contrast.spec.ts
```

List every combination you looked at: route, role, width, language, appearance and input method. Provide before and after screenshots of the same state with synthetic data. When only DOM tests ran, say that the visual result is unverified.

## Common failure patterns

- A layout checked only in English, in light mode, at desktop width.
- Placeholder text used as the label, or an error shown only through a red border.
- Skeleton, empty and error states added after the happy path and never seen.
- A new card, badge or button variant that already exists under another name.

## Prohibited

A second component library or icon set, external fonts or scripts, and a redesign of neighbouring screens inside a focused change.
