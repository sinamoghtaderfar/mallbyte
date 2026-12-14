# Architecture decision records

Two kinds of records live here:

- **Inferred** (`0001`–`0099`): decisions that the code already embodies but that were never written down. They are reconstructed from source and comments at baseline `9f5f2cf`; the original authors' reasoning may have differed. Status "Inferred, in effect".
- **Proposed** (`0101`–`0199`): recommendations from this audit. Status "Proposed" until the owner accepts or rejects them.

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-modular-monolith.md) | Modular monolith with one Django app per capability and a single release | Inferred, in effect |
| [0002](0002-database-enforced-integrity.md) | Integrity in the database: constraints, row locks, fixed lock order | Inferred, in effect |
| [0003](0003-request-scoped-transaction.md) | Request-scoped transaction and user-row lock for Bearer API requests | Inferred, in effect; review proposed |
| [0004](0004-singleton-beat-advisory-lock.md) | Single Celery Beat enforced by a PostgreSQL advisory lock | Inferred, in effect |
| [0005](0005-ledger-flag-and-signed-bridge.md) | Settlement ledger behind a flag; money confirmed only by signed external events | Inferred, in effect |
| [0006](0006-client-rendered-frontend.md) | Client-rendered Next.js app with in-memory access token and SSR only for public metadata | Inferred, in effect |
| [0101](0101-application-service-layer.md) | Application service layer and global error mapping | Proposed |
| [0102](0102-explicit-state-transitions.md) | Explicit state transition tables | Proposed |
| [0103](0103-payment-gateway-port.md) | Payment gateway port and capture setting independent of the ledger | Proposed |
| [0104](0104-retain-history-on-catalog-delete.md) | Retire catalog entities that carry history | Proposed |
| [0105](0105-module-dependency-rules.md) | Module dependency rules enforced by a test | Proposed |
| [0106](0106-schedule-registry.md) | Single periodic-task registry | Proposed |

Template for new records: copy the structure of any file here (Status, Date, Context, Decision, Consequences, Evidence or Acceptance).
