---
name: mallbyte-architecture
description: "Use when deciding where a Mallbyte capability belongs, assessing a new import, app, service or queue, or recording a boundary decision. Use feature-development for delivery of an agreed cross-stack story."
---

# Mallbyte Architecture

Start with a decision about ownership. Identify the caller, data owner, transaction owner and consumers before proposing a new module. Mallbyte is one modular monolith by [decision](../../../docs/architecture/adr/0001-modular-monolith.md). Suggest another service, queue or datastore only with measured evidence and the owner's request.

1. Trace one representative request through the [container diagram](../../../docs/architecture/diagrams/c4-2-containers.mmd), routes, Django app, tables and any worker. Check [Compose](../../../compose.yaml) and actual imports. Use [CURRENT.md](../../../docs/architecture/CURRENT.md) for the merged system. The as-is record is a dated baseline, and the to-be document and target diagrams are proposals. Mark edges that exist only there.
2. Apply [module_layers.py](../../../backend/config/module_layers.py). Same-context and lower-layer imports are allowed, plus shared to identity. For example, analytics can depend on orders. A new orders dependency on analytics reverses that direction. Prefer a query owned by analytics over a new reverse import.
3. For a new app, classify it and cover its imports. The [dependency test](../../../backend/config/tests/test_module_dependencies.py) reads module-level and function-local imports and holds the exception list, which may only shrink. Remove retired exceptions. Never add one or hide an edge inside a function. Mutual imports still exist, for example between orders and payments, orders and settlements, or returns and support. Do not deepen them. Inspect signals, string references and task dispatch separately.
4. Put a multi-step operation in the owner's service or workflow module, so that API, admin action and task share it. Some views, serializers and models still hold transaction logic. Move it only when that is the task.
5. Compare the smallest local option with the proposed boundary. Record security scope, atomicity, delivery failure, schema compatibility and rollout effects. Check the [ADR index](../../../docs/architecture/adr/README.md) against code, especially proposals with partial delivery. Keep historical decisions dated. For example, the mock payment boundary is deliberate and gateway integration remains deferred.

## Evidence

In an isolated `backend/` environment run the dependency checks.

```sh
python manage.py test config.tests.test_module_dependencies --noinput
```

Return the chosen owner, allowed dependency direction, rejected alternative and migration implications. For a changed boundary, synchronize its decision record and diagram within scope. Explain runtime edges the static check cannot prove.
