---
name: mallbyte-ui-ux
description: "Improve visual hierarchy, keyboard accessibility, responsive layout, appearance or RTL behavior in Mallbyte. Use frontend for routing and state changes without visual scope."
---

# Mallbyte Interface Quality

Inspect the current screen in its real layout before choosing placement. Record the role, viewport, language, theme, content extremes and affected interaction. Restrict changes to the requested surface.

1. Read the [Ink & Ember design system](../../../frontend/docs/design-system.md) and [semantic tokens](../../../frontend/src/app/globals.css). Reuse [shared controls](../../../frontend/src/components/ui) for buttons, dialog focus, states and form semantics. Pair status colors with text. Check visible focus, contrast and usable targets.
2. For preferences follow [HeaderPreferences](../../../frontend/src/components/layout/site-header.tsx) above and below `sm`, including the mobile menu. Keep the [native select](../../../frontend/src/components/ui/preference-select.tsx), localized field labels, English language options and clear selected state. Preserve search, account, cart and navigation prominence.
3. Keep [appearance bootstrap](../../../frontend/public/appearance-v1.js) and [React selection](../../../frontend/src/features/appearance/appearance-selector.tsx) aligned. `data-appearance` stores light, dark or system. `data-theme` holds the resolved palette. Check reload and system changes without a hydration flash.
4. Test narrow, intermediate and wide widths, including 375, 768, 1024, 1440 and 1920 px for header work. Include long German and Turkish labels, English and Persian RTL. Use logical spacing, verify directional icons and isolate technical values. Check zoom, tab order, selection, dismissal, return focus and horizontal scroll.

## Evidence

From `frontend/` with the [prepared browser runner](../../../docs/engineering/CODEX_SKILLS_GUIDE.md#validation-environments) and a free port, select affected checks.

```sh
npm run test:run -- src/components/layout/__tests__/site-header.test.tsx src/features/appearance/appearance.test.tsx
PLAYWRIGHT_PORT=3417 .playwright-runner/node_modules/.bin/playwright test e2e/appearance.spec.ts e2e/i18n.spec.ts e2e/dialog-keyboard.spec.ts
```

Record the actual viewport, language, theme and input combinations exercised. Compare before and after screenshots where permitted. State visual gaps when only DOM tests ran.
