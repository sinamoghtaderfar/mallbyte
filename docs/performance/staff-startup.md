# First staff request and spreadsheet dependencies

Resolving the inventory URL in a fresh Python process used to import pandas and openpyxl via product views. The regression test failed with both packages present. It now passes without either import. The readers load on the first authorized spreadsheet operation in each process. The permissions, size and expansion checks, row limits and export deadline stay in place.

On the combined stack with PostgreSQL 16, JIT off and the M synthetic dataset, start three fresh tools processes. In each, initialize Django, load the synthetic staff identity, and time the first authenticated Django test client request to /api/inventory/stocks/?summary=1. Exclude interpreter and Django setup. Repeat immediately, then request orders, shipments and returns. These timings exclude the browser and do not imply a bound on worker startup.

| Request in ms | Eager | Deferred |
| --- | --- | --- |
| First inventory request | 1828, 1387, 1294 | 1156, 915, 764 |
| Repeat | 73, 81, 77 | 120, 116, 84 |

The first response stayed at 7,470 bytes and 200. Its median dropped 34%. Repeat timings varied and got slower in this sample. The improvement applies to the first URL resolution. The browser target remains sensitive to network, device and worker readiness. Loading the spreadsheet packages now adds to the first import or workbook export in each worker. Revert the code commit and restart workers to restore eager imports. No schema or deployment settings change.
