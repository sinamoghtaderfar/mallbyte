---
name: mallbyte-feature-development
description: End-to-end delivery of one Mallbyte user story. Use when a request needs coordinated changes in Django, the API contract and the Next.js interface, or when planning, splitting or estimating such a feature. Use a single domain skill when only one layer changes.
---

# Mallbyte feature development

Scope: order of work and completeness across layers. Each layer keeps its own skill. Load the ones the story touches.

## 1. Turn the request into acceptance cases

| Case | Actor and starting state | Action | Stored result | What the user sees |
| --- | --- | --- | --- | --- |
| Success | | | | |
| Denied | Wrong owner or missing permission | | Unchanged | |
| Invalid or conflicting | | | Unchanged | |
| Repeated or concurrent | | | One effect | |
| Empty, loading, failed request | | | | State with a next step or a retry |

Ask only when a missing answer changes the stored data, the access rules or the marketplace policy. State smaller assumptions and continue. For a plan, stop after step 3.

## 2. Find the closest working slice

Read a similar feature from route to table before designing. The order detail screen is a complete example:

- `backend/apps/orders/urls.py` → `views.py` → `serializers.py`
- `frontend/src/features/orders/api.ts` → `types.ts` → `components/order-detail.tsx`
- `backend/apps/orders/tests/test_commerce_permissions.py` and `frontend/src/features/orders/components/__tests__/order-detail.test.tsx`

Check whether the capability already exists under another name, and whether an open pull request changes the same files.

## 3. Choose the smallest slice

- One owning Django app and one owning frontend feature. An unclear owner goes to `mallbyte-architecture` first.
- Expose the single field the interface needs, not the whole model.
- Keep old clients working through the rollout. Frontend and backend ship from one release commit, but a browser can hold the previous bundle.
- Split the story when a part can ship and be tested alone. Migration first, then API, then interface.

## 4. Build in this order

1. Failing test for the server rule, including the denied case.
2. Model and migration, when needed (`mallbyte-database`).
3. Service with its transaction, history and after-commit effects (`mallbyte-backend`, `mallbyte-business-logic`).
4. Serializer, view, permission and schema (`mallbyte-api-engineering`, `mallbyte-security`).
5. Typed client, feature state and screen with loading, empty, error and denied states (`mallbyte-frontend`, `mallbyte-ui-ux`).
6. Messages in `en`, `de`, `tr` and `fa`, and backend catalogs for new server text.
7. Browser mock, then a browser test when the journey itself is the risk.
8. The active document that describes the behavior (`mallbyte-documentation`).

Leave general cleanup, new infrastructure and BI work out of the feature.

## 5. Map every case to a test

| Case | Lowest layer that can fail | Test |
| --- | --- | --- |
| Rule, replay, race | Service or concurrency test | |
| Access and payload | API test | |
| States and text | Component test | |
| Navigation, focus, RTL | Browser test | |

A component test with a mocked response does not prove that the API behaves that way. Say which journey ran against the real backend and which one was mocked.

## Proportion

- One layer and no contract change: use that domain skill and skip this one.
- Money, access, migration or a state transition: write the transition and the rollback before coding, and ask for an independent review.
- Copy or layout only: skip steps 2 to 4 of the build order.

## Common failure patterns

- Server rule implemented only in the interface.
- A field added to the API but missing from types, mocks or one of the four languages.
- A new screen without a denied or failed state.
- An endpoint built for one screen that returns another customer's or seller's data.
- A feature called complete although its migration, schedule or permission seed is missing.

## Handoff

Give the case-to-test table with results, the contract change and its compatibility, migration and rollout notes, updated documents, and everything that was not verified. Deliver a working-tree diff unless the task authorizes commits.
