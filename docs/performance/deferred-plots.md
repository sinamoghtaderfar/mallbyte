# Deferred dashboard plots

The report pages now import the graphical components when rendered with data. Financial amounts, labels, empty states and the keyboard-accessible table stay in the initial component. Existing chart containers reserve space. No new store, cache, data request or third-party package is involved.

A mocked Recharts factory exposed eager evaluation for empty amounts before this change. The new test and monitoring dashboard suite passed 17 tests. In the combined candidate, Next.js initial script tags for all six report routes omitted the Recharts wrapper in en, de, fa and tr. In standalone builds, gzip level 6 over the unique initial scripts on platform analytics fell from 364,782 to 258,673 bytes. The parent comparison is the P2 stack at da2fdd01, so smaller differences include other branches. The graph code still downloads for populated reports. Chromium with M data rendered the seller plot and both English and Persian platform plots. The admin landing page loaded no plot.

To verify, fetch each locale of admin analytics, monitoring, finance and observability and seller analytics and finance from the production server. Inspect the scripts referenced by the document before hydration. Compare with the network waterfall after populated and empty responses. Test table disclosure and RTL. To roll back, revert the code change and rebuild the frontend. No stored data changes.

## When the chart code does not arrive (29 December 2026)

The independent review found that one missing chart file removed the complete report. React reports a failed import while it renders, and the nearest error boundary was the one of the route. Figures, table and navigation were replaced by "Something went wrong". This happens when the network drops, and when a tab from before a deployment asks for a file of the previous release.

Every plot now stands in `DeferredPlot` (`frontend/src/features/insights/components/insight-kit.tsx`), a boundary of its own with the reserved size and the placeholder:

| Chart code | The place of the plot | The rest of the page |
| --- | --- | --- |
| arrives | the plot | unchanged |
| is slow | the placeholder in the same size | figures, table and navigation at once |
| cannot be loaded, or fails while it draws | a localized note in the same size | figures, table and navigation stay |

React keeps the result of a failed import. Another render cannot repeat it, so the note asks for a reload of the page. The error still reaches the browser console. No request, amount or permission changes.

Tests: `chart-failure.test.tsx` and `dashboard-plot-failure.test.tsx` for the component and the monitoring dashboard, `e2e/chart-loading.spec.ts` for the seller report in Chromium. The browser test answers the scripts that the page requests after its figures: it lets them pass, holds them back, aborts them (English) or answers 404 (Persian). On the previous code the two tests with refused scripts fail and the other four pass. Roll back by reverting the change. Nothing is stored.
