# Independent review handoff for Claude

Review [frontend validation](frontend-validation-2026-12.md) and the [frontend changes only](https://github.com/sinamoghtaderfar/mallbyte/compare/740563d7cdb0395be669f1f973c6682b7e7ca48b...d566360766c62ac8f4aeb5447c0761edd80bdebb). Start at the reviewed Pre-Pillow candidate `740563d7cdb0395be669f1f973c6682b7e7ca48b`. The combined application ends at `d566360766c62ac8f4aeb5447c0761edd80bdebb`. The documentation branch adds only review material. The default main-based comparisons also contain earlier work.

## Review questions

1. Does a guest still receive public content and a real missing-page boundary for malformed IDs? Check private noindex, authenticated draft visibility, canonical alternates, truthful product data and recovery after a transient server error. A valid but unpublished ID has a known HTTP status limitation.
2. Do all four locales retain route and account state? Inspect Persian direction, German narrow screens, keyboard travel, status messages, focus after error and retry, long query removal, visible table controls and the active navigation item. Check that the selected mobile catalog filter survives panel toggles and a resize.
3. Does cancellation stop superseded reads and stale product tracking? Check that a guest bootstrap failure or a signed-in role change cannot reuse another user's data. Keep existing session, access and report admission decisions intact.
4. Verify the featured request, lower shelves, slow CMS and chart failure independently. The featured query must fire once with a page size of four. Waiting shelves keep their geometry and status. Reaching either shelf by focus or intersection must fetch its data once. Test the fallback for a browser lacking intersection observation.
5. Check cart quantities and action names, saved address selection, coupon errors, order failure focus and GET-only return recovery when availability is absent. Amounts, inventory, eligibility and seller ownership still come from the server. No financial or authorization change belongs in this review.
6. Verify that #95 changes only the three required development entries in the lockfile. Compare its patch with `d5e7b5a03a30f3eb8ecc91467444812b26fc387e`. Use the combined lockfile after earlier approved dependency work. Do not apply the patch twice or substitute the older main lockfile.
7. Review the paired Lighthouse samples, the idle probe and the final cold and warm observations separately. Check the original thresholds, including the missed mobile targets. A single score or an idle-time improvement cannot establish field INP.

## Reproduction and decision

Use existing evidence first. If more evidence is necessary, work in a disposable checkout with synthetic data. Use Node 22, `npm ci`, both audit modes, `npm run test:run -- --maxWorkers=1`, lint, build and typecheck in sequence. Follow the [browser instructions](PLAYWRIGHT_E2E.md) with one worker. Relevant specs include `catalog-demand`, `catalog-recovery`, `cms-banners`, `chart-loading`, `deep-screens`, `narrow-layouts`, `return-recovery` and `table-navigation`. Keep tests isolated from development services. Avoid benchmarks during resource contention.

Use the current GitHub run for each exact head. Separate reproducible implementation defects, dependency gates, queued or cancelled jobs and optional follow-up work. Report the affected path and line, evidence, impact and smallest correction for each material defect. Give separate implementation and release verdicts. The drafts remain unmerged. Follow [#87](https://github.com/sinamoghtaderfar/mallbyte/pull/87) before any integration and revalidate the resulting tree. No deployment, audit exceptions or changes to required checks.
