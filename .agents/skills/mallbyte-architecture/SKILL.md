---
name: mallbyte-architecture
description: "Decide where a Mallbyte capability belongs, assess a new import, or record a boundary decision. Use feature-development for delivery of an agreed cross-stack story."
---

# Mallbyte Architecture

Start with a decision about ownership. Identify the caller, data owner, transaction owner and consumers before proposing a new module.

1. Trace one representative request through the [container diagram](../../../docs/architecture/diagrams/c4-2-containers.mmd), routes, Django app, tables and any worker. Check [Compose](../../../compose.yaml) and actual imports. Mark edges that exist only in the target design.
2. Apply [module_layers.py](../../../backend/config/module_layers.py). Same-context and lower-layer imports are allowed, plus shared to identity. For example, analytics can depend on orders. A new orders dependency on analytics reverses that direction. Prefer a query owned by analytics over a new reverse import.
3. For a new app, classify it and cover its imports. The [dependency test](../../../backend/config/tests/test_module_dependencies.py) checks static edges and a shrinking exception set. Remove retired exceptions. Never add one or hide an edge inside a function. Inspect signals, string references and task dispatch separately.
4. Compare the smallest local option with the proposed boundary. Record security scope, atomicity, delivery failure, schema compatibility and rollout effects. Check the [ADR index](../../../docs/architecture/adr/README.md) against code, especially proposals with partial delivery. Keep historical decisions dated. For example, the mock payment boundary is deliberate and gateway integration remains deferred.

## Evidence

In an isolated `backend/` environment run the dependency checks.

```sh
python manage.py test config.tests.test_module_dependencies --noinput
```

Return the chosen owner, allowed dependency direction, rejected alternative and migration implications. For a changed boundary, synchronize its decision record and diagram within scope. Explain runtime edges the static check cannot prove.
