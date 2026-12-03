from django.db import models
from django.db.models import Q


class SellerExitCase(models.Model):
    class Stage(models.TextChoices):
        REQUESTED = "requested", "Requested"
        RESTRICTED = "restricted", "Sales restricted"
        COMPLETED = "completed", "Offboarded"
        READMITTED = "readmitted", "Subsequent application approved"
        CANCELLED = "cancelled", "Cancelled"

    seller = models.ForeignKey("accounts.Seller", on_delete=models.PROTECT, related_name="exit_cases")
    stage = models.CharField(
        max_length=16, choices=Stage.choices, default=Stage.REQUESTED, db_index=True
    )
    initiated_by = models.ForeignKey("accounts.User", on_delete=models.PROTECT, related_name="+")
    voluntary = models.BooleanField()
    reason = models.CharField(max_length=500)
    reference = models.CharField(max_length=100, blank=True)
    notes = models.TextField(blank=True)
    operations_by = models.ForeignKey(
        "accounts.User", null=True, on_delete=models.PROTECT, related_name="+"
    )
    finance_by = models.ForeignKey(
        "accounts.User", null=True, on_delete=models.PROTECT, related_name="+"
    )
    finance_revision = models.CharField(max_length=64, blank=True)
    completed_at = models.DateTimeField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-pk"]
        constraints = [
            models.UniqueConstraint(
                fields=["seller"],
                condition=Q(stage__in=["requested", "restricted", "completed"]),
                name="one_current_seller_exit",
            )
        ]


class SellerExitEvent(models.Model):
    case = models.ForeignKey(SellerExitCase, on_delete=models.PROTECT, related_name="events")
    actor = models.ForeignKey("accounts.User", on_delete=models.PROTECT, related_name="+")
    action = models.CharField(max_length=20)
    previous = models.CharField(max_length=16)
    resulting = models.CharField(max_length=16)
    reason = models.CharField(max_length=500)
    request_id = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
