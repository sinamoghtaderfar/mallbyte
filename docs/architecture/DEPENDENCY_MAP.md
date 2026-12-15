# Dependency map

> Historical measurements and commands from the original audit. Use [current architecture](CURRENT.md) for the merged behavior at `a9bf7711`.

Measured module dependencies at baseline `9f5f2cf`. "Module-level" imports run when a module is imported; "function-local" imports run only when the function executes and are the codebase's existing way to break import cycles (`.claude/skills/mallbyte-architecture/SKILL.md`). Test modules and migrations are excluded.

## Context-level graph

Edge labels are `module-level / function-local` import statements between contexts. Red edges point from a more foundational context to a more dependent one.

<!-- diagram: module-dependency-contexts.mmd -->
```mermaid
%% Module dependency graph aggregated by context (implemented, baseline 9f5f2cf).
%% Label = module-level "import apps.X" statements / function-local imports, non-test,
%% non-migration code. Red edges point from a foundational context to a dependent one.
flowchart LR
    IAM["Identity and access<br/>accounts, rbac"]
    CAT["Catalog<br/>products, content"]
    COM["Commerce<br/>inventory, orders, discounts,<br/>payments, shipping, settlements"]
    AFT["After-sales<br/>returns, support, reviews"]
    SH["Shared<br/>notifications, localization,<br/>mediaopt, common"]
    PL["Platform<br/>analytics, observability"]

    CAT -->|"5 / 3"| IAM
    COM -->|"11 / 3"| IAM
    AFT -->|"6 / 1"| IAM
    PL -->|"8 / 0"| IAM
    COM -->|"6 / 0"| CAT
    AFT -->|"5 / 0"| CAT
    AFT -->|"9 / 1"| COM
    PL -->|"19 / 2"| COM
    PL -->|"11 / 0"| AFT
    PL -->|"8 / 0"| CAT
    CAT -->|"29 / 0"| SH
    COM -->|"8 / 0"| SH
    AFT -->|"6 / 0"| SH
    IAM -->|"16 / 0"| SH
    PL -->|"8 / 0"| SH

    IAM -->|"9 / 2"| COM
    IAM -->|"4 / 0"| AFT
    IAM -->|"4 / 0"| CAT
    COM -->|"4 / 0"| AFT
    COM -->|"4 / 0"| PL
    CAT -->|"1 / 0"| COM
    CAT -->|"1 / 0"| PL
    AFT -->|"1 / 0"| PL
    SH -->|"1 / 1"| PL

    linkStyle 15,16,17,18,19,20,21,22,23 stroke:#c0392b,stroke-width:2px
```

_Source: [diagrams/module-dependency-contexts.mmd](diagrams/module-dependency-contexts.mmd)_

## Identity core reaching into commerce

<!-- diagram: module-dependency-identity-core.mmd -->
```mermaid
%% Upward module-level imports out of the identity core (implemented).
%% Each edge cites the importing file. These make accounts/rbac depend on commerce.
flowchart LR
    acc["accounts"]
    rb["rbac"]
    ord["orders"]
    prod["products"]
    stl["settlements"]
    sup["support"]
    ret["returns"]

    acc -->|"lifecycle.py:5-7<br/>offboarding_readiness.py:12-16<br/>offboarding_views.py:11"| ord
    acc -->|"lifecycle.py:6, offboarding.py:11"| prod
    acc -->|"lifecycle.py:7<br/>offboarding_readiness.py:15-16"| stl
    acc -->|"offboarding.py:12-14, permissions.py:3"| rb
    rb -->|"super_admin.py:16-21"| acc
    rb -->|"super_admin.py:22"| ord
    rb -->|"super_admin.py:23"| prod
    rb -->|"super_admin.py:24"| sup
    sup -->|"models.py:11"| ret
    ret -->|"models.py:11 storage"| sup
```

_Source: [diagrams/module-dependency-identity-core.mmd](diagrams/module-dependency-identity-core.mmd)_

These edges exist because seller offboarding, account lifecycle and the super-admin overview live inside `accounts` and `rbac` (ARCH-006).

## App-level measurements

Fan-out is the number of other apps an app imports; fan-in is the number of apps that import it (module-level and function-local combined).

| App | Fan-out | Fan-in | Notes |
| --- | ---: | ---: | --- |
| `analytics` | 15 | 2 | Read-side reporting; high fan-out is expected |
| `accounts` | 13 | 6 | Imports orders, products, settlements, returns, shipping, support, reviews, inventory |
| `orders` | 8 | 10 | |
| `products` | 8 | 9 | |
| `returns` | 6 | 4 | |
| `support` | 6 | 4 | |
| `content` | 5 | 2 | |
| `payments` | 5 | 4 | |
| `settlements` | 5 | 5 | |
| `inventory` | 4 | 6 | |
| `rbac` | 4 | 12 | Most depended-on app |
| `reviews` | 4 | 2 | |
| `shipping` | 3 | 2 | |
| `discounts` | 2 | 2 | |
| `observability` | 2 | 4 | |
| `localization` | 1 | 4 | |
| `mediaopt` | 1 | 4 | |
| `notifications` | 1 | 9 | |

### Cycles

- **Strongly connected component (module-level only)**: `accounts`, `analytics`, `content`, `discounts`, `inventory`, `localization`, `notifications`, `observability`, `orders`, `payments`, `products`, `rbac`, `returns`, `reviews`, `settlements`, `shipping`, `support`. Every one of these apps can reach every other one through module-level imports.
- **Direct two-way pairs (module-level)**: accounts↔orders, accounts↔products, accounts↔rbac, accounts↔settlements, analytics↔settlements, analytics↔support, content↔products, discounts↔orders, inventory↔products, orders↔rbac, products↔rbac, rbac↔support, returns↔settlements, returns↔support.
- **Additional two-way pairs when function-local imports are included**: accounts↔inventory, mediaopt↔observability, orders↔payments, orders↔settlements, payments↔settlements.

Representative edges:

| Edge | Import site |
| --- | --- |
| `discounts` → `orders` (models) | `backend/apps/discounts/models.py:11` |
| `orders` → `discounts` (services) | `backend/apps/orders/serializers.py:14` |
| `returns` → `support` (storage) | `backend/apps/returns/models.py:11` |
| `support` → `returns` (models) | `backend/apps/support/models.py:11` |
| `settlements` → `analytics` (permissions) | `backend/apps/settlements/views.py:10` |
| `analytics` → `settlements` (models) | `backend/apps/analytics/seller_services.py:18` |
| `products` → `inventory` (filters) | `backend/apps/products/filters.py:7` |
| `inventory` → `products` (models) | `backend/apps/inventory/models.py:9` |
| `observability` → `mediaopt` (Beat scheduler) | `backend/apps/observability/beat_scheduler.py:5` |
| `orders` → `payments` (function-local) | `backend/apps/orders/models.py:343` |

### Foreign keys across apps

Foreign keys follow a cleaner direction than imports: 34 app-to-app relation edges (excluding Django's `auth`), all pointing toward `accounts`, `products`, `orders`, `inventory`, `payments`, `returns` or `rbac`. The only schema-level cycle is `accounts` ↔ `rbac`: `accounts.User.roles` is a many-to-many to `rbac.Role` while `rbac.UserRole` and `rbac.AdminLog` reference `accounts.User`.

## Frontend feature dependencies

56 feature-to-feature import edges; two-way pairs: auth↔cart, auth↔language, auth↔seller, cart↔products, content↔products, insights↔settlements, orders↔returns, orders↔shipments. Most are type imports or shared widgets, for example `frontend/src/features/returns/eligibility.ts:1` importing `OrderDetail` and `frontend/src/features/auth/auth-provider.tsx:13` resetting the cart store on sign-out. Stores themselves do not import each other.

## Regenerating these numbers

From the repository root, with Python 3.13 and no third-party packages:

```python
import ast, collections, os
root, edges = "backend/apps", collections.Counter()
for app in sorted(os.listdir(root)):
    for dp, _, files in os.walk(os.path.join(root, app)):
        if "migrations" in dp or "/tests" in dp:
            continue
        for f in files:
            if not f.endswith(".py") or f.startswith("test"):
                continue
            tree = ast.parse(open(os.path.join(dp, f), encoding="utf-8").read())
            for node in tree.body:  # module-level only
                mod = getattr(node, "module", None) or ""
                if isinstance(node, ast.ImportFrom) and mod.startswith("apps."):
                    target = mod.split(".")[1]
                    if target != app:
                        edges[(app, target)] += 1
for (a, b), n in sorted(edges.items()):
    print(f"{a} -> {b}: {n}")
```

This snippet counts direct module-level `from apps.X import` statements; the audit numbers also include `if`/`try` blocks at module level and function-local imports.
