# Coverage and release review

**Snapshot** [58adaeb](https://github.com/sinamoghtaderfar/mallbyte/tree/58adaeb05dacc14afcb036221efe6a3eee746db3) · 12 December 2026. **Use** Local design review and portfolio demonstration. Review the Figma import in the editor before publishing a team library.

| Deliverable | Status | Evidence and scope |
|---|---|---|
| Route discovery | Complete for the inspected source | 58 of 58 page.tsx templates. Storefront 7 including fallback, account 17, seller 13, administration 20 and warehouse operations 1. [Matrix](../07_Information_Architecture/route-coverage.csv) |
| Route designs | Complete by route | 58 base and 130 additional states. Each has HTML, grouped SVG, a browser viewport PNG and editable design model data. [Screen inventory](screen-inventory.json) |
| Very long tables | Partial in vectors and plugin | Nine inventory views use a 4700 px vertical sample to avoid exporting thousands of repeated rows. Full HTML preserves the document. |
| Wireframes | Complete for the chosen scope | 58 route structures and 13 mobile views. At most the first 3000 px per view. |
| Components and styles | Complete as a reference library | 40 documented families. 76 specimens in 16 families including 12 multi-state sets, 4 nested preference combinations and 1019 measured masters. 366 measured masters occur on more than one screen. Family mapping is inferred where markup is shared. |
| Tokens | Complete for documented roles | 66 paired color roles, 45 numeric values, 13 type styles, 3 example effects, spacing, motion and exact CSS shadow declarations. [Foundations](../02_Design_System/FOUNDATIONS.md) |
| Architecture and journeys | Complete for documented paths | Two architecture diagrams, 22 workflows, 24 SVG and 24 Mermaid sources. Journeys describe illustrative paths and do not exhaust all permission or failure branches. |
| Browser player | Complete for guided playback | 22 journeys and 86 transitions. Seven direct preference changes also exercised. The player has no live account or transaction functionality. |
| Figma generation | Partial verification | Plugin source and build included. Strict typing and six simulated API runs passed. Real editor execution, variable modes, appearance and native playback remain unverified. [Test results](../01_Figma/validation.json) |
| Native .fig | Unsupported in this environment | Use the [local plugin](../01_Figma/INSTALL.md). No renamed image or JSON masquerades as a native document. |
| Responsive and language coverage | Complete for sampled combinations | 13 primary surfaces at five widths. Persian desktop and mobile examples. Catalog across four languages and three modes. Additional combinations require extra captures. |
| Accessibility | Partial | 14 axe states with no reported violations, 12 with incomplete rule results. Keyboard spot checks and token math included. No full WCAG conformance claim. [Review](../09_Accessibility/REVIEW.md) |
| UX research | Complete as an assumption-based analysis | Six fictional task profiles, three journey maps, hypotheses and metric definitions. No participant research or business-impact results. |
| Portfolio | Complete | Eight pages each in English and German, editable HTML/CSS and tagged PDF. Browser exports were rendered and visually inspected. |
| Traceability | Complete for the documented inventory | 1099 Figma definitions, 40 family rows, 205 TSX modules and static route imports. Tests are references, not statements of execution. |

## QA procedure

- Walked the localized App Router source and compared the page entries with CSV route source paths. Checked tokens, SVGs, screen keys, image references, nested component references, route modules, test paths and local links. See [check results](validation.json).
- Compared the running frontend with the design package in Chrome. Loaded all 188 HTML files locally with HTTP requests intercepted for detection. Original reference and local HTML page heights were checked at the intended viewport sizes. Reviewed targeted vectors against corresponding screen references, including the user dialog and Persian catalog.
- Validated plugin construction using @figma/plugin-typings 1.143.0 and an API test double. The simulated complete run created 111 variables, 132 paint styles, 13 type styles, 3 effect styles, 1099 components and 86 navigation reactions. This checks model assembly and target references. It does not certify Figma's native behavior.
- Parsed exported JSON and SVG data. Verified that the package uses demo records and local resources. Font and icon license notices accompany the assets. Browser references are captured with reduced motion. System screenshots use a dark OS preference. The offline System sample also responds to an emulated light OS.
- Reviewed the archive separately from the checked-out application. No source patches, credentials, database directories, development dependencies or authentication state are part of the design delivery.

## Open review items

1. **Inventory reflow.** Four observed layouts exceed the viewport. The English 375 px document is 641 px wide. See [all four cases](../08_Responsive_Design/RESPONSIVE.md). The reference deliberately retains this behavior. Evaluate a containment fix in a future application change.
2. **Native Figma review.** Confirm actual fonts, mixed-direction text, chart and image cropping, plan limits and prototype interactions. Ambient blur, some gradients, shadows and sticky behavior are simplified. Recheck color roles sharing identical source values. Measured full pages have positioned layers. Resizing a desktop frame does not reproduce the mobile CSS grid.
3. **Interaction coverage.** The offline player demonstrates fixed states. Account creation, privileged sign-in setup, secret recovery, long-running operations, consequential actions and every permission combination require a real test environment. App-level security, CI and backend regression suites were outside this design export.
4. **Accessibility.** Follow up on incomplete contrast and ARIA checks, zoom/reflow, keyboard-only work in long tables and screen reader behavior in both directions. The exported HTML is intended for demonstration and does not replicate React's runtime accessibility behavior.

[Implementation evidence](IMPLEMENTATION.md) · [Checkpoint](checkpoint.json) · [Return to gallery](../index.html)
