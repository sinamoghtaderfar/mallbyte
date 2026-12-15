# Component architecture

> Counts, probes and numbered source references belong to the original architecture audit. The [diagram index](diagrams/README.md) identifies current and historical figures. Use [current architecture](CURRENT.md) for the merged behavior at `a9bf7711`.

C4 level 3 views of the major subsystems, as implemented at baseline `9f5f2cf`. Relationships between apps are simplified here; measured import edges are in [DEPENDENCY_MAP.md](DEPENDENCY_MAP.md).

## Django API components

<!-- diagram: c4-3-backend-components.mmd -->
```mermaid
%% C4 Level 3: Django API components grouped by bounded context (implemented).
%% Apps from INSTALLED_APPS in backend/config/settings/base.py; mounts from backend/config/urls.py.
flowchart TB
    subgraph edge["Request pipeline (config/, middleware)"]
        mw["Middleware chain<br/>RequestLanguage, RequestLog,<br/>BearerTransaction"]
        auth["MFAGuardedJWTAuthentication<br/>apps/accounts/mfa_authentication.py"]
        urls["URLconf /api/&lt;app&gt;/<br/>config/urls.py"]
    end

    subgraph iam["Identity and access"]
        accounts["accounts<br/>users, OTP, MFA, sellers,<br/>offboarding, lifecycle"]
        rbac["rbac<br/>roles, permissions,<br/>commerce grants, super admin"]
    end

    subgraph catalog["Catalog and content"]
        products["products<br/>catalog, moderation,<br/>wishlist, translations"]
        content["content<br/>CMS pages, banners, FAQ, menus"]
        localization["localization<br/>languages, catalogs,<br/>translation API helpers"]
        mediaopt["mediaopt<br/>image optimisation jobs"]
    end

    subgraph commerce["Commerce"]
        inventory["inventory<br/>warehouses, stock,<br/>movements, transfers"]
        orders["orders<br/>cart, checkout, orders,<br/>seller fulfilments"]
        discounts["discounts<br/>codes and usage"]
        payments["payments<br/>payment attempts, events"]
        shipping["shipping<br/>per-seller shipments"]
        settlements["settlements<br/>allocations, ledger, refunds,<br/>payouts, signed bridge, audits"]
    end

    subgraph aftersales["After-sales and engagement"]
        returns["returns<br/>requests, evidence, restock"]
        support["support<br/>tickets, private attachments"]
        reviews["reviews"]
        notifications["notifications<br/>in-app notifications, templates"]
    end

    subgraph platform["Platform"]
        analytics["analytics<br/>report service modules, exports, schedules"]
        observability["observability<br/>request and error logs, health,<br/>alerts, incidents, Beat registry and scheduler"]
    end

    mw --> auth --> urls
    urls --> iam & catalog & commerce & aftersales & platform
    commerce -->|"permission checks"| rbac
    aftersales -->|"permission checks"| rbac
    orders --> inventory
    orders --> discounts
    payments --> orders
    payments --> inventory
    payments -.->|"when ledger enabled"| settlements
    shipping --> orders
    returns --> orders
    returns --> settlements
    settlements --> payments
    commerce --> notifications
    aftersales --> notifications
    analytics -->|"read models"| commerce
```

_Source: [diagrams/c4-3-backend-components.mmd](diagrams/c4-3-backend-components.mmd)_

Domain apps generally follow a common file layout (`models.py`, `serializers.py`, `views.py`, `urls.py`, `admin.py`, `tests/`). Apps are mounted at `/api/<app>/` in `backend/config/urls.py`, except `accounts` (`/api/auth/`), `localization` (helpers used by `products` and `content` translation routes) and `mediaopt` (no HTTP surface).

| Context | Apps | Owns | Main inbound dependencies |
| --- | --- | --- | --- |
| Identity and access | `accounts`, `rbac` | Users, OTP, MFA devices and challenges, seller profiles and exits, roles, permissions, admin audit log | Every app |
| Catalog and content | `products`, `content` | Categories, brands, products, variants, images, wishlist, CMS records and their translations | `orders`, `inventory`, `reviews`, `analytics` |
| Commerce | `inventory`, `orders`, `discounts`, `payments`, `shipping`, `settlements` | Stock and its movement ledger, cart, orders, fulfilments, payment attempts, shipments, allocation and seller ledger | `returns`, `support`, `analytics`, `accounts` (offboarding) |
| After-sales | `returns`, `support`, `reviews` | Return claims and evidence, tickets and attachments, product reviews | `settlements`, `analytics` |
| Shared | `notifications`, `localization`, `mediaopt`, `common` | In-app notifications and templates, language catalogs, image optimisation jobs, export sanitising | Most apps |
| Platform | `analytics`, `observability` | Reports and schedules; request, error, audit and task logs, health, alerts, incidents | Read-mostly consumers |

## Commerce subsystem

Where each commerce operation is implemented today. The same kind of operation lives in different layers depending on the app (ARCH-005).

<!-- diagram: c4-3-commerce-components.mmd -->
```mermaid
%% C4 Level 3: Where commerce operations live today (implemented).
%% Shows the mixed placement of business logic across layers.
flowchart LR
    subgraph api["HTTP layer"]
        ov["OrderViewSet.checkout / cancel<br/>orders/views.py"]
        sov["seller and staff updates<br/>orders/views.py"]
        pv["PaymentViewSet.create / mark-success<br/>payments/views.py"]
        bridge["Capture/Refund/Payout views<br/>settlements/gateway_bridge.py"]
        demo["Demo gateway views<br/>settlements/demo_gateway.py<br/>DEBUG only"]
        sv["ShipmentViewSet mark-*<br/>shipping/views.py"]
        rv["ReturnRequestViewSet actions<br/>returns/views.py"]
    end
    subgraph ser["Serializers"]
        cs["CheckoutSerializer.create<br/>orders/serializers.py"]
        pcs["PaymentCreateSerializer.create<br/>payments/serializers.py"]
    end
    subgraph dom["Model methods"]
        oc["Order.cancel / mark_paid<br/>orders/models.py"]
        pm["Payment.mark_success / mark_failed / cancel<br/>payments/models.py"]
        sm["Shipment.mark_ready/shipped/delivered/cancel<br/>shipping/models.py"]
        st["Stock.reserve / release_reservation<br/>StockMovement.save<br/>inventory/models.py"]
    end
    subgraph svc["Service modules"]
        fw["orders/fulfillment_workflows.py"]
        rs["returns/services.py<br/>returns/customer_workflows.py"]
        ss["settlements/services.py<br/>allocations, ledger, refunds, payouts"]
        ds["discounts/services.py"]
        ns["*/services.py notification helpers<br/>orders, payments, shipping, inventory"]
    end
    ov --> cs --> st
    cs --> ds
    cs -.-> ss
    ov --> oc --> st
    sov --> fw
    fw -->|"staff notification"| ns
    pm --> ns
    pv --> pcs
    pv --> pm
    bridge --> pm
    demo --> pm
    bridge --> ss
    pm --> st
    pm --> oc
    pm -.->|"SETTLEMENTS_LEDGER_ENABLED"| ss
    sv --> sm
    rv --> rs
    rs --> ss
    oc --> ns
    sm --> ns
```

_Source: [diagrams/c4-3-commerce-components.mmd](diagrams/c4-3-commerce-components.mmd)_

| Operation | Entry point | Implementation | Locks taken |
| --- | --- | --- | --- |
| Checkout | `POST /api/orders/orders/checkout/` | `CheckoutSerializer.create` (`backend/apps/orders/serializers.py:712-806`) | Cart, cart items, seller users, products, seller profiles, stock rows, discount |
| Cancel order | `POST /api/orders/orders/{id}/cancel/`, Beat expiry | `Order.cancel` (`backend/apps/orders/models.py:309-419`) | Order, stock, discount usage, pending payments, fulfilments |
| Start payment | `POST /api/payments/payments/` | `PaymentCreateSerializer.create` (`backend/apps/payments/serializers.py:207-260`); provider limited to `mock` (`:171-176`) | Order |
| Capture | mock view, demo view, signed bridge | `Payment.mark_success` (`backend/apps/payments/models.py:165-333`) | Order then Payment, stock, fulfilments, other attempts |
| Seller starts preparation | `POST /api/orders/orders/{id}/seller-status/` | `update_seller_fulfillment` in `backend/apps/orders/fulfillment_workflows.py` | Order, fulfilment |
| Ship, deliver, cancel shipment | `/api/shipping/shipments/{id}/mark-*/` | `Shipment` methods (`backend/apps/shipping/models.py:297-460`) | Order, shipment |
| Return workflow | `/api/returns/requests/...` | `backend/apps/returns/services.py`, `customer_workflows.py`, `inventory_restoration.py` | Order, return request |
| Verified refund, payout | signed bridge | `backend/apps/settlements/services.py:171-310`, `:313-355` | Order, payment, return, allocations, seller users |

## Next.js application components

<!-- diagram: c4-3-frontend-components.mmd -->
```mermaid
%% C4 Level 3: Next.js application components (implemented). frontend/src/
flowchart TB
    proxy["proxy.ts<br/>next-intl locale negotiation"]
    subgraph routes["app/[locale]/ route groups (thin pages)"]
        pub["products/, pages/[slug], faq/<br/>server metadata and CMS page body"]
        cust["(customer)<br/>cart, checkout, orders, returns, support"]
        sell["(seller)/seller"]
        adm["(admin)/admin<br/>adminGuardFor by section"]
        ops["(operations)/warehouse"]
        authr["(auth)/auth, verify-email/"]
    end
    subgraph features["features/&lt;domain&gt;/ (31 modules)"]
        fapi["api.ts + types.ts"]
        fcomp["components/"]
        stores["Zustand stores<br/>auth-store, cart-store, notification-store"]
    end
    subgraph shared["Shared"]
        ui["components/ui<br/>Ink and Ember kit"]
        layout["components/layout<br/>shells, workspace nav"]
        client["lib/api/client.ts<br/>Axios, bearer, single refresh retry"]
        session["lib/auth/session-storage.ts<br/>in-memory token, session generation"]
        i18n["i18n/<br/>locales en, fa RTL, de, tr"]
    end
    api[("Django API")]
    proxy --> routes
    routes --> fcomp
    fcomp --> fapi
    fcomp --> stores
    fcomp --> ui
    routes --> layout
    fapi --> client
    stores --> fapi
    client --> session
    client -->|"NEXT_PUBLIC_API_BASE_URL"| api
    pub -->|"fetch INTERNAL_API_BASE_URL"| api
    fcomp --> i18n
```

_Source: [diagrams/c4-3-frontend-components.mmd](diagrams/c4-3-frontend-components.mmd)_

| Concern | Implementation | Evidence |
| --- | --- | --- |
| Routing | App Router under `src/app/[locale]/`; locale negotiation in `src/proxy.ts`; route groups by audience; route files render feature components | `frontend/src/app/[locale]/` |
| Feature modules | `src/features/<domain>/` with `api.ts`, `types.ts`, `components/`, tests | 31 modules |
| State | Zustand only for cross-route state: `auth-store.ts`, `cart-store.ts`, `notification-store.ts`; screen data in component state. Stores drop responses from an older session generation | `frontend/src/features/cart/cart-store.ts`, `frontend/src/lib/auth/session-storage.ts` |
| API integration | Axios `apiClient` adds bearer and language, retries once after a single shared refresh on 401; `sessionClient` for refresh and logout | `frontend/src/lib/api/client.ts:25-130` |
| Server vs client | 117 of 210 non-test TSX files are client components. Server code fetches only public data with `cache: "no-store"` and short timeouts (`products/[id]/page.tsx`, `pages/[slug]/page.tsx`, `sitemap.ts`, `features/products/catalog-header.ts`) | `frontend/src/app/[locale]/products/[id]/page.tsx:15-29` |
| Access control in UI | `adminGuardFor` maps admin sections to client guards in `frontend/src/features/auth/admin-area-guards.ts`; the API remains the authority | `frontend/src/app/[locale]/(admin)/admin/layout.tsx` (ARCH-014) |
| Design system | In-house Ink and Ember kit in `src/components/ui/` with tokens in `src/app/globals.css`; no component library | [frontend/docs/design-system.md](../../frontend/docs/design-system.md) |
| i18n and RTL | next-intl 4, locales `en`, `fa` (RTL), `de`, `tr` from `src/i18n/locales.ts`; messages per namespace in `messages/<locale>/` | [docs/i18n/README.md](../i18n/README.md) |
| Payments UI | A payment simulator that calls the mock `mark-success` endpoint, working as designed for development; no real provider checkout exists yet (production-readiness limitation) | `frontend/src/features/payments/components/payment-simulator.tsx:132` (ARCH-001) |

## Platform services

UML-style component view of observability, media optimisation and analytics, which share Celery Beat, PostgreSQL and the media volumes.

<!-- diagram: uml-component-platform.mmd -->
```mermaid
%% UML-style component diagram: platform services (implemented).
%% Provided interfaces shown as edge labels. Sources: apps/observability, apps/mediaopt,
%% apps/analytics, backend/deploy/observability_ops/host_runner.py
flowchart LR
    subgraph observability["observability [component]"]
        reqlog["RequestLogMiddleware<br/>sync RequestLog insert"]
        health["collect_system_health_snapshot<br/>DB, Redis, Celery, Beat checks"]
        sched["SingletonDatabaseScheduler<br/>pg advisory lock"]
        incidents["Incidents, AIDiagnosis,<br/>InfrastructureOperation"]
        init["initialize_platform,<br/>verify_platform_runtime"]
    end
    subgraph mediaopt["mediaopt [component]"]
        jobs["ImageJob queue<br/>post_save hooks"]
        runtime["runtime.reconcile_schedules"]
    end
    subgraph analytics["analytics [component]"]
        reports["report generation task"]
        schedules["AnalyticsReportSchedule<br/>run_due_analytics_report_schedules"]
    end
    hostrunner["host_runner.py<br/>[host-only systemd timer]"]
    llm["LLM provider"]
    pg[("PostgreSQL")]
    redis[("Redis")]
    files[("media volumes")]

    reqlog -->|"insert for logged requests"| pg
    health --> pg
    health --> redis
    sched -->|"reads PeriodicTask"| pg
    sched -->|"calls at start"| runtime
    init -->|"migrate, observability and analytics schedules"| pg
    init --> runtime
    init -->|"probe"| registry["observability.schedules.registry"]
    incidents -->|"Celery task"| llm
    hostrunner -->|"polls approved operations"| incidents
    hostrunner -->|"approved restart"| targets["Running worker or Beat"]
    jobs -->|"on_commit enqueue"| redis
    jobs --> files
    reports --> files
    schedules -->|"on_commit enqueue"| redis
```

_Source: [diagrams/uml-component-platform.mmd](diagrams/uml-component-platform.mmd)_

- `RequestLogMiddleware` writes one `RequestLog` row per non-excluded request after the response is built and never fails the request (`backend/apps/observability/middleware.py:16-31`). ARCH-009.
- `SingletonDatabaseScheduler` takes `pg_try_advisory_lock` on a dedicated connection, verifies it on every tick and reconciles media schedules on start (`backend/apps/observability/beat_scheduler.py`).
- `initialize_platform` serialises migrations and scheduler setup under a second advisory lock (`backend/apps/observability/management/commands/initialize_platform.py:15-32`).
- The host runner (`backend/deploy/observability_ops/host_runner.py`) runs outside containers and restarts `celery_worker` or `celery_beat` only for approved operations; see the [current checks](CURRENT.md#scheduling-and-operations).
