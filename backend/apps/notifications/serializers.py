from django.utils.translation import gettext as _
from rest_framework import serializers

from apps.notifications.models import Notification, NotificationPreference
from apps.notifications.templates import NOTIFICATION_TEMPLATES, render_notification_template


class NotificationSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "user",
            "title",
            "message",
            "notification_type",
            "channel",
            "priority",
            "is_read",
            "read_at",
            "related_object_type",
            "related_object_id",
            "action_url",
            "metadata",
            "template_key",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "user",
            "template_key",
            "is_read",
            "read_at",
            "created_at",
            "updated_at",
        ]


    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Template-based notifications are shown in the language being read; older
        # notifications without a template keep their stored text.
        if instance.template_key in NOTIFICATION_TEMPLATES:
            rendered = render_notification_template(
                instance.template_key, strict=False, **(instance.template_context or {}),
            )
            data["title"], data["message"] = rendered["title"], rendered["message"]
        return data


class UnreadCountSerializer(serializers.Serializer):
    unread_count = serializers.IntegerField()


class MarkAllReadResponseSerializer(serializers.Serializer):
    marked_count = serializers.IntegerField()


class NotificationActionSerializer(serializers.Serializer):
    detail = serializers.CharField()


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)

    class Meta:
        model = NotificationPreference
        fields = [
            "id",
            "user",
            "muted_notification_types",
            "muted_channels",
            "email_enabled",
            "sms_enabled",
            "push_enabled",
            "in_app_enabled",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "user",
            "created_at",
            "updated_at",
        ]

    def validate_muted_notification_types(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError(
                _("muted_notification_types must be a list.")
            )

        valid_types = {choice[0] for choice in Notification.NotificationType.choices}

        if any(not isinstance(item, str) for item in value):
            raise serializers.ValidationError(_("Notification types must be strings."))

        invalid_types = [item for item in value if item not in valid_types]

        if invalid_types:
            raise serializers.ValidationError(
                _("Invalid notification types: %(types)s") % {"types": invalid_types}
            )

        return value

    def validate_muted_channels(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError(_("muted_channels must be a list."))

        valid_channels = {choice[0] for choice in Notification.Channel.choices}

        if any(not isinstance(item, str) for item in value):
            raise serializers.ValidationError(_("Channels must be strings."))

        invalid_channels = [item for item in value if item not in valid_channels]

        if invalid_channels:
            raise serializers.ValidationError(_("Invalid channels: %(channels)s") % {"channels": invalid_channels})

        return value


class NotificationIdsSerializer(serializers.Serializer):
    ids = serializers.JSONField()

    def validate_ids(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError(_("ids must be a list."))

        if not value:
            raise serializers.ValidationError(_("ids cannot be empty."))

        if len(value) > 1000:
            raise serializers.ValidationError(_("At most 1000 ids may be submitted."))

        cleaned_ids = []

        for item in value:
            if type(item) is not int:
                raise serializers.ValidationError(_("ids must contain integers only."))

            if item <= 0:
                raise serializers.ValidationError(
                    _("ids must contain positive integers only.")
                )

            cleaned_ids.append(item)

        return list(dict.fromkeys(cleaned_ids))
