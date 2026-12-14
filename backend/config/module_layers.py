"""Context layers for backend apps (ARCH-006, ADR-0105, ARCHITECTURE_TO_BE.md#dependency-rules).

An app may import apps in its own context or in a lower layer. Shared services
may also import identity for user references. Anything else is a violation;
config/tests/test_module_dependencies.py fails on a violation that is not in
KNOWN_VIOLATIONS, and on an entry there that no longer occurs, so the list
can only shrink.
"""
CONTEXTS = {
    "shared": (0, {"notifications", "localization", "mediaopt", "common"}),
    "identity": (1, {"accounts", "rbac"}),
    "catalog": (2, {"products", "content"}),
    "commerce": (3, {"inventory", "orders", "discounts", "payments", "shipping", "settlements"}),
    "after_sales": (4, {"returns", "support", "reviews"}),
    "platform": (5, {"analytics", "observability"}),
}
APP_CONTEXT = {app: name for name, (_layer, apps) in CONTEXTS.items() for app in apps}


def allowed(source_app, target_app):
    source, target = APP_CONTEXT[source_app], APP_CONTEXT[target_app]
    if source == target:
        return True
    if source == "shared" and target == "identity":
        return True
    return CONTEXTS[source][0] > CONTEXTS[target][0]
