"""Validate documented report shapes against actual rendered API responses."""
import re
from copy import deepcopy
from datetime import timedelta

from django.utils import timezone
from drf_spectacular.generators import SchemaGenerator
from jsonschema import Draft4Validator
from rest_framework.test import APITestCase

from apps.accounts.models import Seller, User
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.settlements.models import SellerLedgerEntry
from apps.settlements.monitoring_models import FinancialAuditAlert, FinancialAuditRun
from config import openapi_finance as contracts


def json_schema(schema):
    """OpenAPI 3.0 nullable is expressed as JSON Schema's null alternative."""
    if isinstance(schema, list):
        return [json_schema(item) for item in schema]
    if not isinstance(schema, dict):
        return schema
    value = {key: json_schema(item) for key, item in schema.items() if key != "nullable"}
    return {"anyOf": [value, {"type": "null"}]} if schema.get("nullable") else value


def strict(schema):
    """Reject undocumented keys: every documented object lists all of its fields.

    Free-form maps (``additionalProperties`` already set) keep their own rule.
    """
    if isinstance(schema, list):
        return [strict(item) for item in schema]
    if not isinstance(schema, dict):
        return schema
    value = {key: strict(item) for key, item in schema.items()}
    if "properties" in value and "additionalProperties" not in value:
        value["additionalProperties"] = False
    return value


class FinancialOpenAPIContractTests(APITestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.generated = SchemaGenerator().get_schema(request=None, public=True)

    def generated_response(self, url):
        """The 200 JSON schema the published OpenAPI document gives for ``url``."""
        path = url.split("?")[0]
        for template, operations in self.generated["paths"].items():
            pattern = template.replace("{id}", "[0-9]+")
            if re.fullmatch(pattern, path) and "get" in operations:
                return operations["get"]["responses"]["200"]["content"]["application/json"]["schema"]
        self.fail(f"{path} is not documented in the generated OpenAPI schema")

    def setUp(self):
        self.user = User.objects.create_superuser(
            email="schema-financial@example.com", password="StrongPass123!", is_seller=True,
        )
        Seller.objects.create(user=self.user, store_name="Schema store", status=Seller.StatusChoices.APPROVED)
        self.client.force_authenticate(self.user)
        self.order = Order.objects.create(user=self.user, subtotal=100, payment_status="paid", status="paid")
        Payment.objects.create(
            order=self.order, user=self.user, amount=100, currency="IRR", status="success", paid_at=timezone.now(),
        )

    def assert_contract(self, url, schema):
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200, response.data)
        body = response.json()
        # The real response must match both the maintained contract and the
        # generated document, without undocumented fields in either.
        Draft4Validator(strict(json_schema(deepcopy(schema)))).validate(body)
        Draft4Validator(strict(json_schema(deepcopy(self.generated_response(url))))).validate(body)
        return response

    def test_platform_analytics_responses_match_their_typed_contracts(self):
        for endpoint, schema in (
            ("dashboard", contracts.DASHBOARD_RESPONSE),
            ("timeseries", contracts.TIMESERIES_RESPONSE),
            ("breakdown", contracts.BREAKDOWN_RESPONSE),
            ("alerts", contracts.ALERTS_RESPONSE),
            ("financial", contracts.FINANCIAL_RESPONSE),
        ):
            with self.subTest(endpoint=endpoint):
                self.assert_contract(f"/api/analytics/{endpoint}/?period=today", schema)

    def test_seller_analytics_responses_match_all_three_dimensions(self):
        for endpoint, schema in (
            ("dashboard", contracts.SELLER_DASHBOARD_RESPONSE),
            ("timeseries", contracts.SELLER_TIMESERIES_RESPONSE),
            ("products", contracts.SELLER_PRODUCTS_RESPONSE),
        ):
            with self.subTest(endpoint=endpoint):
                self.assert_contract(f"/api/analytics/seller/{endpoint}/?period=today", schema)

    def test_statements_balances_payout_readiness_and_reconciliation_match_contracts(self):
        from apps.settlements.models import ConfirmedPayout
        from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder

        builder = RefundEvidenceBuilder()
        order, _ = builder.order([(builder.product(self.user, price=100), 100)])
        builder.capture(order, paid_at=timezone.now())
        payout = ConfirmedPayout.objects.create(
            seller=self.user, currency="IRR", amount="100.00", external_reference="schema",
            idempotency_key="schema", confirmed_at=timezone.now(),
        )
        SellerLedgerEntry.objects.create(
            seller=self.user, currency="IRR", kind="payout", amount="-100.00",
            source_key=f"payout:{payout.pk}", occurred_at=timezone.now(),
        )
        for endpoint, schema in (
            ("seller/statement/", contracts.STATEMENT_RESPONSE),
            ("admin/balances/", contracts.BALANCE_RESPONSE),
            ("admin/reconciliation/", contracts.RECONCILIATION_RESPONSE),
            ("admin/readiness/", contracts.READINESS_RESPONSE),
            ("admin/alerts/", contracts.SETTLEMENT_ALERTS_RESPONSE),
            ("seller/payout-eligibility/?currency=IRR", contracts.PAYOUT_RESPONSE),
        ):
            with self.subTest(endpoint=endpoint):
                self.assert_contract(f"/api/settlements/{endpoint}", schema)

    def test_populated_refund_evidence_findings_match_contracts(self):
        """Invalid and incomplete evidence fill every new key; the documents must still match."""
        from apps.returns.models import ReturnRequest, ReturnStatusHistory
        from apps.settlements.reconciliation import reconciliation_report
        from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder

        b = RefundEvidenceBuilder()
        product = b.product(b.seller(), price=100)
        order, (item,) = b.order([(product, 100)])
        paid_at = timezone.now() - timedelta(days=2)
        payment = b.capture(order, paid_at=paid_at)
        # Approved 50, valid evidence 40: marking it refunded contradicts the evidence.
        received = b.approved_return(order, [(item, 50)], status=ReturnRequest.Status.ITEM_RECEIVED)
        b.refund(payment, received, [(item, 40, 0, 0)], confirmed_at=paid_at + timedelta(hours=1), key="ok")
        rejected = b.approved_return(order, [(item, 30)], status=ReturnRequest.Status.REJECTED)
        b.historical_confirmation(
            payment, rejected, [(item.financial_allocation, 30, 0, 0, 27, 3)],
            confirmed_at=paid_at + timedelta(hours=2), key="rejected",
        )
        b.historical_confirmation(payment, received, [], confirmed_at=paid_at + timedelta(hours=3), key="bare", amount="5", currency="USD")
        ReturnRequest.objects.filter(pk=received.pk).update(status=ReturnRequest.Status.REFUNDED)
        ReturnStatusHistory.objects.create(
            return_request=received, old_status=ReturnRequest.Status.ITEM_RECEIVED, new_status=ReturnRequest.Status.REFUNDED,
        )
        findings = reconciliation_report()["findings"]
        self.assertEqual(findings["invalid_confirmed_refund_evidence"]["count"], 2)
        self.assertEqual(findings["invalid_confirmed_refund_evidence"]["reasons"]["return_not_eligible"], 1)
        self.assertEqual(findings["return_refunded_with_incomplete_verified_evidence"]["count"], 1)
        for url, schema in (
            ("/api/settlements/admin/reconciliation/", contracts.RECONCILIATION_RESPONSE),
            ("/api/settlements/admin/alerts/", contracts.SETTLEMENT_ALERTS_RESPONSE),
            ("/api/analytics/financial/?period=all", contracts.FINANCIAL_RESPONSE),
            ("/api/analytics/timeseries/?period=month", contracts.TIMESERIES_RESPONSE),
            ("/api/analytics/breakdown/?period=month", contracts.BREAKDOWN_RESPONSE),
        ):
            with self.subTest(url=url):
                body = self.assert_contract(url, schema).json()
                if url.startswith("/api/analytics/financial/"):
                    self.assertEqual(body["metric_contract_version"], 2)
                    self.assertIn("invalid", {row["refund_evidence"] for row in body["currencies"]})

    def test_running_audit_detail_and_paged_alerts_match_contracts(self):
        run = FinancialAuditRun.objects.create(run_key="manual:schema", source="manual")
        FinancialAuditAlert.objects.create(
            code="schema-finding", findings_count=1, sample={"count": 1, "sample_ids": [self.order.pk]},
            first_seen_at=timezone.now(), last_seen_at=timezone.now(), last_run=run,
        )
        self.assert_contract("/api/settlements/admin/monitoring/runs/", contracts._page(contracts.AUDIT_RUN))
        self.assert_contract(f"/api/settlements/admin/monitoring/runs/{run.pk}/", contracts.AUDIT_RUN_DETAIL)
        self.assert_contract("/api/settlements/admin/monitoring/alerts/", contracts._page(contracts.AUDIT_ALERT))
