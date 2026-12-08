"""Transactional security notices, with a durable retry queue.

``event`` is an English source string marked with ``gettext_noop`` at the call
site. The recipient's language is captured when the notice is queued and the
email is rendered in it at delivery, so every retry sends the same text.
"""
from django.conf import settings
from django.core.mail import EmailMessage, get_connection
from django.db import transaction
from django.utils import timezone, translation
from django.utils.translation import gettext as _

from apps.localization.formatting import isolate
from apps.localization.languages import DEFAULT_LANGUAGE, normalize_language
from apps.localization.recipients import recipient_language

from .mfa_models import SecurityNotice


def queue_notice(user, event):
    if user.email_verified:
        notice = SecurityNotice.objects.create(
            recipient=user.email, event=str(event), language=recipient_language(user),
        )
        transaction.on_commit(lambda: deliver(notice.pk), robust=True)


def render_notice(notice):
    language = normalize_language(notice.language) or DEFAULT_LANGUAGE
    with translation.override(language):
        subject = _("Mallbyte account security update")
        body = _(
            "Mallbyte recorded this security event at %(time)s:\n\n%(event)s\n\n"
            "Sign in to Mallbyte to review your access. For first-time privileged enrollment contact "
            "your administrator through a known independent channel. If you did not expect this change, "
            "contact your security team immediately."
        ) % {
            "time": isolate(f"{notice.created_at:%Y-%m-%d %H:%M %Z}", language),
            "event": _(notice.event),
        }
    return subject, body


@transaction.atomic
def deliver(pk):
    notice = SecurityNotice.objects.select_for_update().filter(pk=pk, sent_at=None).first()
    if not notice:
        return
    subject, body = render_notice(notice)
    message = EmailMessage(
        subject,
        body,
        settings.DEFAULT_FROM_EMAIL, [notice.recipient],
        headers={
            "Message-ID": f"<security-{notice.pk}@mallbyte.invalid>",
            "Content-Language": normalize_language(notice.language) or DEFAULT_LANGUAGE,
        },
        connection=get_connection(timeout=10),
    )
    if message.send() == 1:
        notice.sent_at = timezone.now()
        notice.save(update_fields=["sent_at"])
