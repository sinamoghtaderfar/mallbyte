# Accessibility review · WCAG 2.2 AA

This review describes the running frontend at 58adaeb. It combines source inspection, selected keyboard interactions in Chrome, a limited automated scan and a contrast calculation. There was no assistive technology or user study. Treat the results as an engineering review with open checks. They do not establish conformance.

## Findings in priority order

1. **Reflow needs investigation** (1.4.10). On inventory, the page itself overflows at 375, 768 and 1024 px in English and at 375 px in Persian. See [measurements](../08_Responsive_Design/RESPONSIVE.md). Local scrolling can be appropriate for a truly two-dimensional table. A page-wide scroll affects unrelated controls. Test 320 CSS px, 400% zoom, keyboard access to the last action, and a visible scroll cue. Isolate the region after identifying the oversized child.
2. **Inspect incomplete checks** (1.4.3, 4.1.2). Across 14 targeted browser states, the axe rules reported zero violations. Eleven states returned incomplete color contrast results and the cart returned an incomplete aria-prohibited-attr result. Verify the affected names and roles in the accessibility tree and sample gradients, opacity, image overlays and all interaction states. [Results per state](browser-review.json).
3. **Avoid relying on decorative dividers** (1.4.11). Border tokens are subtle. Use the control-line role or an equivalent clear cue for interactive boundaries. Recheck faint placeholder copy, keyboard focus against colored surfaces and disabled states after theme changes.
4. **Check sticky content** (2.4.11). Tab through long pages and open menus at 200% zoom. Verify the focused field remains visible below the sticky header, especially after validation and dismissal of a modal.

## Observed with a keyboard

- Desktop catalog at 1440 px. Tab reached Skip to content, home, search input, search button, language and appearance in that order. Arrow Down and Enter on appearance changed the document to dark and the stored preference to dark. A subsequent browser selection of Persian changed the URL to /fa/products?search=Garden#main-content and direction to RTL.
- At 375 px in both English and Persian, the first Tab reached the localized skip link. Starting on the menu trigger, Enter opened navigation and Tab reached the language select. Escape returned focus to the trigger in the sampled sequence. When a compact hint is active, the implementation also handles its own Escape key. Test that branch with each native picker closed.
- The observed mobile search field was 343 × 48 px, the submit control 40 × 40 and the menu 44 × 44. Desktop selects measured 112 × 44 and 44 × 44. For 2.5.8 review the 24 CSS px minimum or spacing exceptions individually. Prefer 44 px for frequent touch actions. Small desktop workspace links warrant a separate check.

## Semantic and reading review

| Topic | Source evidence | Manual acceptance check |
|---|---|---|
| Identity and navigation | A skip link, search landmark, nav labels and aria-current appear in the shared shell. | Check one descriptive main heading, meaningful landmark names and route-change announcements per workspace. |
| Selects and focus | PreferenceSelect keeps a native select over the visual indicator. Focus-visible uses a 2 px outline with 2 px offset. Icons are hidden from assistive technology. | Confirm names in the interface language, English options and an audible selected value. Verify Escape dismissal and high contrast mode. |
| Fields and errors | Field components support invalid styling. The email form has a validation path. Notice chooses alert for danger and status for other tones. | Submit missing and invalid values. Require an associated visible label, a linked specific recovery message and focus on the first invalid field. Avoid announcing a notice twice. |
| Modals | AccessibleDialog isolates background content and handles focus, Tab, Shift+Tab and Escape. | Check opening focus, cycling, return to invoker and a usable close action after the affected row disappears. |
| Readability | Body and table examples use 16 and 14 px respectively. Dense labels reach 12 px. Motion reduction shortens durations to 0.01 ms. | Test text resizing, spacing overrides, 320 px reflow and a visible equivalent for chart-only information. |
| RTL and mixed text | Persian uses lang=fa and dir=rtl. English options and the selected name use explicit LTR isolation. | Read a Persian address, mixed order number, currency and date in sequence with a screen reader. Test VoiceOver and NVDA with actual language packs. |

## Solid-color contrast

Ratios use linearized sRGB relative luminance and (lighter + 0.05) / (darker + 0.05). Evaluation uses the unrounded ratio. Use 4.5 for ordinary text and 3 for large text and meaningful control boundaries. The last rows include potential pairings to avoid. A low ratio for a decorative divider alone does not establish a failure.

| Foreground / backdrop | Light | Dark | Target | Light / dark |
|---|---:|---:|---:|---|
| foreground / background | 15.80 | 16.49 | 4.5 | Pass / Pass |
| secondary / background | 7.83 | 11.33 | 4.5 | Pass / Pass |
| muted / background | 5.17 | 8.66 | 4.5 | Pass / Pass |
| muted / surface | 5.63 | 8.01 | 4.5 | Pass / Pass |
| on-action / ink | 18.74 | 15.43 | 4.5 | Pass / Pass |
| on-brand / brand | 5.05 | 7.16 | 4.5 | Pass / Pass |
| brand / surface | 5.05 | 7.09 | 4.5 | Pass / Pass |
| success / success-soft | 6.66 | 8.32 | 4.5 | Pass / Pass |
| warning / warning-soft | 7.08 | 8.94 | 4.5 | Pass / Pass |
| danger / danger-soft | 6.66 | 7.80 | 4.5 | Pass / Pass |
| info / info-soft | 7.27 | 8.23 | 4.5 | Pass / Pass |
| focus / surface | 6.64 | 9.09 | 3 | Pass / Pass |
| focus / background | 6.10 | 9.83 | 3 | Pass / Pass |
| control-line / surface | 4.03 | 4.41 | 3 | Pass / Pass |
| border / surface | 1.31 | 1.53 | 3 | Below / Below |
| border-strong / surface | 1.62 | 2.53 | 3 | Below / Below |
| color-slate-400 / surface | 3.58 | 6.50 | 4.5 | Below / Pass |

[WCAG 2.2 criteria and exceptions](https://www.w3.org/TR/WCAG22/) · [Contrast data](contrast.csv) · [Keyboard focus example](../11_Visual_Assets/screens/products--focus.png)
