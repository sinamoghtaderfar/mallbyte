from django.db.models import Count, IntegerField, OuterRef, Q, Subquery
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.utils.translation import gettext as _
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import generics, serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.orders.models import SellerOrderFulfillment
from apps.rbac.utils import log_admin_action

from .models import Seller
from .offboarding import Conflict, actions, initiate, permissions_for, request_readmission, transition
from .offboarding_models import SellerExitCase
from .offboarding_readiness import assess


class Start(serializers.Serializer):
    seller_id = serializers.IntegerField(min_value=1)
    confirmation = serializers.SlugField(max_length=120)
    reason = serializers.CharField(min_length=5, max_length=500)
    reference = serializers.CharField(max_length=100, required=False, allow_blank=True)
    notes = serializers.CharField(max_length=2000, required=False, allow_blank=True)


class Reapplication(serializers.Serializer):
    reason = serializers.CharField(min_length=5, max_length=500)


class Decision(serializers.Serializer):
    action = serializers.ChoiceField(choices=["restrict", "operations", "finance", "complete", "cancel"])
    reason = serializers.CharField(min_length=5, max_length=500)


def summary(case):
    return {
        "id": case.pk,
        "seller_id": case.seller_id,
        "store_name": case.seller.store_name,
        "stage": case.stage,
        "type": "voluntary" if case.voluntary else "administrative",
        "created_at": case.created_at,
        "updated_at": case.updated_at,
        "completed_at": case.completed_at,
        "operations_reviewed": bool(case.operations_by_id),
        "finance_reviewed": bool(case.finance_by_id),
    }


class ExitList(generics.GenericAPIView):
    queryset = SellerExitCase.objects.select_related("seller")
    serializer_class = Start
    personal = False

    @extend_schema(operation_id="listSellerExitCases", responses=OpenApiTypes.OBJECT)
    def get(self, request):
        cases = self.get_queryset()
        if self.personal:
            cases = cases.filter(seller__user=request.user)
        elif not permissions_for(request.user):
            raise PermissionDenied()
        if stage := request.query_params.get("stage"):
            cases = cases.filter(stage=stage)
        if search := request.query_params.get("search", "").strip():
            cases = cases.filter(
                Q(seller__store_name__icontains=search) | Q(seller__store_slug__icontains=search)
            )
        stage_counts = dict(cases.order_by().values_list("stage").annotate(total=Count("pk")))
        if self.personal:
            response = self.get_paginated_response([summary(case) for case in self.paginate_queryset(cases)])
            response.data["stage_counts"] = stage_counts
            return response
        open_fulfillments = (
            SellerOrderFulfillment.objects.filter(seller_id=OuterRef("seller__user_id"))
            .exclude(status__in=["delivered", "refunded", "cancelled"])
            .values("seller_id")
            .annotate(n=Count("pk"))
        )
        cases = cases.annotate(
            open_fulfillments=Coalesce(
                Subquery(open_fulfillments.values("n")[:1]), 0, output_field=IntegerField()
            )
        )
        response = self.get_paginated_response(
            [
                {**summary(case), "open_fulfillments": case.open_fulfillments}
                for case in self.paginate_queryset(cases)
            ]
        )
        response.data["stage_counts"] = stage_counts
        return response

    @extend_schema(operation_id="initiateSellerExit", responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        if not self.personal and "manage_seller_exit" not in permissions_for(request.user):
            raise PermissionDenied()
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        if (
            self.personal
            and not Seller.objects.filter(
                pk=data.validated_data["seller_id"], user=request.user
            ).exists()
        ):
            raise PermissionDenied()
        case = initiate(request, data.validated_data, self.personal)
        return Response(summary(case), status=201)


class ExitDetail(generics.GenericAPIView):
    queryset = SellerExitCase.objects.select_related("seller")
    serializer_class = Decision
    personal = False

    @extend_schema(operation_id="retrieveSellerExitCase", responses=OpenApiTypes.OBJECT)
    def get(self, request, pk):
        grants = permissions_for(request.user)
        cases = self.get_queryset()
        if self.personal:
            cases = cases.filter(seller__user=request.user)
        elif not grants:
            raise PermissionDenied()
        case = get_object_or_404(cases, pk=pk)
        if not self.personal and case.seller.user_id == request.user.pk:
            raise PermissionDenied(_("Use your seller account history to view this case."))
        result = summary(case)
        events = case.events.order_by("-pk")
        if self.personal:
            result["actions"] = []
            result["unsupported"] = ["External chargebacks and bank disputes", "Seller-owned promotions"]
            result["can_reapply"] = case.stage == "completed" and case.seller.status == "offboarded"
            result["events"] = list(events.values("action", "resulting", "created_at")[:100])
            return Response(result)
        ops, finance, revision = assess(case.seller)
        result.update(
            operational=ops,
            financial_clear=not any(finance.values()),
            finance_current=bool(
                case.finance_by_id and case.finance_revision == revision and not any(finance.values())
            ),
            actions=actions(case, request.user, grants),
            unsupported=["External chargebacks and bank disputes", "Seller-owned promotions"],
        )
        if case.stage == "restricted":
            if any(ops.values()) or not case.operations_by_id:
                result["next_review"] = "Operations and support"
            elif not result["finance_current"]:
                result["next_review"] = "Finance"
            else:
                result["next_review"] = "Final Super Admin approval"
        if "clear_seller_finances" in grants:
            result["financial"] = finance
        result.update(
            initiator=case.initiated_by_id,
            reason=case.reason,
            reference=case.reference,
            operations_by=case.operations_by_id,
            finance_by=case.finance_by_id,
            user_id=case.seller.user_id,
        )
        if "manage_seller_exit" in grants:
            result["notes"] = case.notes
        event_fields = ["action", "resulting", "created_at", "actor_id"]
        if "manage_seller_exit" in grants:
            event_fields.append("reason")
        result["events"] = list(events.values(*event_fields)[:100])
        return Response(result)

    @extend_schema(operation_id="decideSellerExit", responses=OpenApiTypes.OBJECT)
    def post(self, request, pk):
        if self.personal or not permissions_for(request.user):
            raise PermissionDenied()
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            case = transition(request, pk, **data.validated_data)
        except (Conflict, PermissionDenied) as exc:
            log_admin_action(
                request.user,
                "change_permission",
                request=request,
                details={
                    "case_id": pk,
                    "action": data.validated_data["action"],
                    "outcome": "rejected",
                    "status": exc.status_code,
                    "request_id": getattr(request, "observability_request_id", ""),
                },
            )
            raise
        return Response(summary(case))


@extend_schema_view(
    get=extend_schema(operation_id="listOwnSellerExitCases"),
    post=extend_schema(operation_id="requestOwnSellerExit"),
)
class OwnExitList(ExitList):
    personal = True


@extend_schema_view(get=extend_schema(operation_id="retrieveOwnSellerExitCase"))
class OwnExitDetail(ExitDetail):
    personal = True

    @extend_schema(
        operation_id="requestSellerReadmission", request=Reapplication, responses=OpenApiTypes.OBJECT
    )
    def post(self, request, pk):
        data = Reapplication(data=request.data)
        data.is_valid(raise_exception=True)
        return Response(summary(request_readmission(request, pk, data.validated_data["reason"])))
