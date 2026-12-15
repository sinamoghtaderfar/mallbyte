---
name: mallbyte-feature-development
description: "Deliver or plan a Mallbyte user story spanning Django, API consumers and Next.js. Use a single domain skill for a one-layer change. Respect plan-only requests."
---

# Mallbyte Cross-Stack Features

Turn the request into acceptance cases with actor, permission, starting state, user action, persisted outcome and visible feedback. Include a denied actor and a failure state. For plans, stop at the design and verification proposal.

1. Trace the closest working slice. For order detail, follow the [DRF router](../../../backend/apps/orders/urls.py), [views](../../../backend/apps/orders/views.py), [serializers](../../../backend/apps/orders/serializers.py), [client adapter](../../../frontend/src/features/orders/api.ts), [types](../../../frontend/src/features/orders/types.ts) and [screen](../../../frontend/src/features/orders/components/order-detail.tsx). Confirm which customer and seller surfaces actually share each field.
2. Decide ownership and the smallest backward-compatible contract. Identify schema and rollout needs, old-client defaults, side effects, permission scope and sensitive fields. Never expose a whole model to supply one label. Use the architecture or security skill for an unresolved boundary.
3. When implementation is authorized, write the failing behavior check first where practical. Implement server rules and scoped serialization, then the typed client and localized UI. Keep mocks, four catalogs and error handling consistent. Respect [localization conventions](../../../docs/i18n/conventions.md). Include loading, empty and stale-session paths.
4. Verify each acceptance case against the appropriate layer. Select the affected app and browser flow. Avoid general cleanup, new infrastructure or BI expansion during feature work.

## Evidence

For the order example use isolated `backend/` services.

```sh
python manage.py test apps.orders.tests.test_commerce_permissions config.tests.test_openapi_commerce --noinput
```

From `frontend/` run the paired checks.

```sh
npm run test:run -- src/features/orders/components/__tests__/order-detail.test.tsx
npm run typecheck
```

Provide a case-to-test table, a real or mocked journey result clearly labeled, compatibility and rollout notes, documentation changes and gaps. Do not claim a cross-stack success from a component test alone.
