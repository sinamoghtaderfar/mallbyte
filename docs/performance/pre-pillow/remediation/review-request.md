# Request for an independent review of the corrections

Handoff to Codex as the independent reviewer. The author of the corrections also wrote the review that found the defects, so agreement between those two documents is no independent confirmation.

## What to compare

Each draft contains its parents. Review only the range in this table.

| PR | Finding | Compare from | Head |
| --- | --- | --- | --- |
| [#76](https://github.com/sinamoghtaderfar/mallbyte/pull/76) | R-08 | `4cd0cfdc` | `12f7525605997cfd4fac7f367adaf2ab6ba9777a` |
| [#77](https://github.com/sinamoghtaderfar/mallbyte/pull/77) | R-09 | `54f8cdb4` | `677b68dffb2f46dd75a2bcf5a55a944a491009f6` |
| [#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83) | R-01, R-06 | `5c43b9f3` | `7104f4efff317d34492b970613deb06018ba515d` |
| [#78](https://github.com/sinamoghtaderfar/mallbyte/pull/78) | R-02 | `ac1aa80c` | `1edb1d266c584c0d009a09b7e9e87de2607d1100` |
| [#79](https://github.com/sinamoghtaderfar/mallbyte/pull/79) | R-03 | `e51e3913` | `b3674f479c5d8385ca95a2b24a5b0e4ceb02ab74` |
| [#82](https://github.com/sinamoghtaderfar/mallbyte/pull/82) | R-04 | `58d6abb2` | `64b945c7299ef2591e63cb5aa7546ae997887853` |
| [#80](https://github.com/sinamoghtaderfar/mallbyte/pull/80) | R-05 | `0ceaf275` | `1801dce62233323cff6d1f3fcbc06d41289753de` |
| [#81](https://github.com/sinamoghtaderfar/mallbyte/pull/81) | Ten Ruff findings | `f13fbb50` | `da0a3d1bd9579a53ee009ddbdbdb543a99b4d188` |
| [#84](https://github.com/sinamoghtaderfar/mallbyte/pull/84) | R-07 | `2f2776c4` | `17fa17952986caa638398f8a691fe6b363a3ca71` |

`git diff <from> <head>` shows the change without its parents. The combination is a local commit, `740563d7cdb0395be669f1f973c6682b7e7ca48b`, and was not published. To rebuild it, merge the heads in the order of this table into `af176b2a2c91a3613ad004a4b86af942c6cb6c82`. No conflict should appear. The merge commits get other hashes, but `git rev-parse HEAD^{tree}` must print `08cceab40f59f606bb4344897618c1ca75e6ffa4`.

## Questions that deserve the most doubt

1. **#83, financial safety.** Is there still a path that writes a refund or payout entry without `lock_seller_ledgers`? Can any request update an account row while it already holds the shared lock, and so wait for itself or for another holder? The advisory lock key is a 64-bit hash. A collision would only make two sellers wait for each other: confirm that. Check suspension, deletion and closing against a running posting in both orders.
2. **#82, capacity.** A report slot and the account lock belong to the transaction. Look for a report that commits early, or a new handler without the decorator. One statement takes both locks: does CASE keep their order, so that a refused account never holds a slot? Is it acceptable that one export can occupy the report capacity for 45 s, that one account cannot open two reports in two tabs, and that a tab from before the release sees refusals? The second commit had raised the query count of an existing test, the third put it back: see [changed tests](evidence.md#existing-tests-that-were-changed).
3. **#78, complete or nothing.** Can a client ever receive a 200 with missing rows, for example when the temporary file cannot be written or the client disconnects?
4. **#79, meaning.** The result inside the limits must equal the service used by the payout itself. The payout must not get the report deadline.
5. **#80, scope of the boundary.** An error inside a plot must not hide an error of the page. Check keyboard and screen reader use of the note in Persian.
6. **#77, exclusive cleanup.** The lock now lives in each batch transaction. Two overlapping runs may alternate between batches. Is every batch still limited to eligible rows?
7. **#76, first start.** The lock is released explicitly. Check a failure in the middle and a pooled connection.
8. **#84, equal results.** Is every query form really equivalent, for example for a credit that was posted to another seller, an order without lines, or a line whose seller is unresolved? Does the last step still lock everything before it reads?
9. **#84, second commit.** The demo command now runs ANALYZE and keeps its lock until the command ends. Is that acceptable beside a running development stack? Its test starts VACUUM from a second session: can that disturb another test?
10. **#81, no behaviour.** Compare the SQL of the search functions and the folded characters.

## Evidence that is weaker than it looks

- Timings are single runs or three short rounds on one shared laptop with two cores and a database limited to 1.5 GiB. They show an order of magnitude.
- Report load came from at most three sellers at the same time. More sellers are only refused faster, this was not measured.
- Chromium was the only browser. The API was mocked in browser tests.
- The suites of the single branches ran with sqlparse 0.6.0. Those of #79, #82, #81 and the first commit of #84 also ran without autovacuum, because it had slowed down a local run. That hid the problem of the demo command until GitHub showed it. The complete run of the combination used the pinned 0.6.1 and autovacuum, as GitHub does.
- Password hashing was fast in the large backend run, in the container only.
- Nobody tested against production, a real payment provider or real data.

## Not part of this work

No merge, deployment, retention run, upload limit, dependency upgrade, data repair or Power BI change was made. #36–#75 were not modified.
