# Architecture decision records

The number records the origin of the decision. The table records its latest status. See [the merged scope](../CURRENT.md).

- **Inferred** (`0001`–`0099`): decisions that the code already embodies but that were never written down. They are reconstructed from source and comments at baseline `9f5f2cf`; the original authors' reasoning may have differed. Status "Inferred, in effect".
- **Proposed** (`0101`–`0199`): recommendations from this audit. Several now have an accepted implementation scope.

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-modular-monolith.md) | Modular monolith with one Django app per capability and a single release | Inferred, in effect |
| [0002](0002-database-enforced-integrity.md) | Integrity in the database: constraints, row locks, fixed lock order | Inferred, in effect |
| [0003](0003-request-scoped-transaction.md) | Request-scoped transaction and user-row lock for Bearer API requests | Accepted, retained with three exceptions |
| [0004](0004-singleton-beat-advisory-lock.md) | Single Celery Beat enforced by a PostgreSQL advisory lock | Inferred, in effect |
| [0005](0005-ledger-flag-and-signed-bridge.md) | Settlement ledger behind a flag; money confirmed only by signed external events | Inferred, in effect |
| [0006](0006-client-rendered-frontend.md) | Client-rendered Next.js app with in-memory access token and SSR for CMS bodies and public metadata | Inferred, in effect |
| [0101](0101-application-service-layer.md) | Application service layer and global error mapping | Accepted, services partially adopted |
| [0102](0102-explicit-state-transitions.md) | Explicit state transition tables | Accepted, three models |
| [0103](0103-payment-gateway-port.md) | Payment gateway port and capture setting independent of the ledger | Proposed |
| [0104](0104-retain-history-on-catalog-delete.md) | Retire catalog entities that carry history | Proposed |
| [0105](0105-module-dependency-rules.md) | Module dependency rules enforced by a test | Accepted with a shrinking exception list |
| [0106](0106-schedule-registry.md) | Single periodic-task registry | Accepted, registry and probe implemented |

Template for new records: copy the structure of any file here (Status, Date, Context, Decision, Consequences, Evidence or Acceptance).
