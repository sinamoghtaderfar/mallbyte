# Diagram sources

Editable Mermaid sources for every diagram in [docs/architecture](../README.md). Each document embeds a copy of the matching file; edit the `.mmd` file first and copy its content into the fenced `mermaid` block that follows the `<!-- diagram: name.mmd -->` marker.

At `4cd0cfdc` the [checkout](seq-checkout.mmd), [commerce](dataflow-commerce.mmd) and [refund](seq-refund.mmd) sources clarify browser replay keys, settlement gating and evidence validation. The separate product [refund decision flow](../../product/APP_FLOW.md#from-refund-evidence-to-platform-cash) covers reporting.

On 1 January 2027 seven sources were updated to the combined drafts at [`f5994ce7`](https://github.com/sinamoghtaderfar/mallbyte/commit/f5994ce7fb83383e61c39940e284111ade819e55): [sign-in](seq-authentication.mmd) (own limits for renewal, [#46](https://github.com/sinamoghtaderfar/mallbyte/pull/46)), [request order](seq-authorization-request.mmd) and [capture](seq-payment-capture.mmd) ([#36](https://github.com/sinamoghtaderfar/mallbyte/pull/36)), [checkout](seq-checkout.mmd) ([#53](https://github.com/sinamoghtaderfar/mallbyte/pull/53)), [refund](seq-refund.mmd) ([#83](https://github.com/sinamoghtaderfar/mallbyte/pull/83)), [reservation](flow-inventory-reservation.mmd) (symbol instead of line numbers) and [observability](dataflow-observability.mmd) ([#64](https://github.com/sinamoghtaderfar/mallbyte/pull/64)). `main` still behaves as in the previous versions.

Sources beginning `%% PROPOSED` describe the original target. See the [roadmap](../ARCHITECTURE_ROADMAP.md) for partial adoption. The two module dependency graphs preserve historical import evidence at `9f5f2cf`. The other diagrams were reviewed against [the merged implementation](../CURRENT.md) at `a9bf7711`. The original audit copies remain available in Git at `454734c5`.

| File | Type | Used in |
| --- | --- | --- |
| `c4-1-system-context.mmd` | C4 level 1 | SYSTEM_CONTEXT |
| `c4-2-containers.mmd` | C4 level 2 | SYSTEM_CONTEXT |
| `c4-3-backend-components.mmd` | C4 level 3 | COMPONENT_ARCHITECTURE |
| `c4-3-commerce-components.mmd` | C4 level 3 | COMPONENT_ARCHITECTURE |
| `c4-3-frontend-components.mmd` | C4 level 3 | COMPONENT_ARCHITECTURE |
| `uml-component-platform.mmd` | UML component | COMPONENT_ARCHITECTURE |
| `domain-context-map.mmd` | Domain relationships | DOMAIN_MODEL |
| `module-dependency-contexts.mmd` | Module dependency graph | DEPENDENCY_MAP |
| `module-dependency-identity-core.mmd` | Module dependency detail | DEPENDENCY_MAP |
| `erd-identity-access.mmd`, `erd-catalog-inventory.mmd`, `erd-ordering-payments.mmd`, `erd-fulfilment-returns-settlements.mmd` | Entity relationships | DATABASE_ARCHITECTURE |
| `dataflow-commerce.mmd`, `dataflow-observability.mmd` | Data flow | DATA_FLOW |
| `deployment-production.mmd`, `deployment-local.mmd` | Deployment | DEPLOYMENT_ARCHITECTURE |
| `seq-authentication.mmd`, `seq-authorization-request.mmd` | Sequence | API_ARCHITECTURE |
| `seq-checkout.mmd`, `seq-payment-capture.mmd`, `seq-refund.mmd` | Sequence | DATA_FLOW |
| `flow-inventory-reservation.mmd`, `flow-celery-processing.mmd` | Flow | DATA_FLOW |
| `state-order.mmd`, `state-payment.mmd`, `state-return.mmd`, `state-shipment.mmd` | State machine | DOMAIN_MODEL |
| `target-architecture.mmd`, `target-dependency-rules.mmd` | Proposed | ARCHITECTURE_TO_BE |
| `roadmap-dependencies.mmd` | Proposed | ARCHITECTURE_ROADMAP |

## Checks

Render all sources (syntax check) with the Mermaid CLI, from the repository root:

```sh
for f in docs/architecture/diagrams/*.mmd; do
  npx -y @mermaid-js/mermaid-cli -q -i "$f" -o "/tmp/$(basename "$f" .mmd).svg" || exit 1
done
```

Confirm that the embedded copies match their sources:

```sh
python3 - <<'PY'
import pathlib, re
root = pathlib.Path("docs/architecture")
bad = 0
for doc in root.glob("*.md"):
    text = doc.read_text(encoding="utf-8")
    for name, body in re.findall(r"<!-- diagram: (\S+) -->\n```mermaid\n(.*?)```", text, re.S):
        if (root / "diagrams" / name).read_text(encoding="utf-8") != body:
            bad += 1
            print("out of sync:", doc.name, name)
print("ok" if not bad else f"{bad} out of sync")
raise SystemExit(bool(bad))
PY
```
