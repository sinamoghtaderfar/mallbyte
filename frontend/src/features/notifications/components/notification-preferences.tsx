"use client";

import { useEffect, useState } from "react";

import {
    getNotificationPreferences,
    updateNotificationPreferences,
} from "@/features/notifications/api";
import type {
    NotificationChannel,
    NotificationPreferences,
    NotificationType,
} from "@/features/notifications/types";
import { getApiErrorMessage } from "@/lib/api/errors";

type ChannelEnabledKey =
  | "in_app_enabled"
  | "email_enabled"
  | "sms_enabled"
  | "push_enabled";

type ChannelOption = {
  channel: NotificationChannel;
  enabledKey: ChannelEnabledKey;
  label: string;
  description: string;
};

const channelOptions: ChannelOption[] = [
  {
    channel: "in_app",
    enabledKey: "in_app_enabled",
    label: "In-app notifications",
    description: "Show notifications in MallByte and in the notification bell.",
  },
  {
    channel: "email",
    enabledKey: "email_enabled",
    label: "Email notifications",
    description: "Receive supported notifications by email.",
  },
  {
    channel: "sms",
    enabledKey: "sms_enabled",
    label: "SMS notifications",
    description: "Receive supported notifications by SMS.",
  },
  {
    channel: "push",
    enabledKey: "push_enabled",
    label: "Push notifications",
    description: "Receive supported push notifications.",
  },
];

const notificationTypeOptions: {
  value: NotificationType;
  label: string;
}[] = [
  { value: "order", label: "Orders" },
  { value: "payment", label: "Payments" },
  { value: "shipping", label: "Shipping" },
  { value: "return", label: "Returns" },
  { value: "discount", label: "Discounts" },
  { value: "system", label: "System" },
  { value: "product", label: "Products" },
  { value: "inventory", label: "Inventory" },
  { value: "support", label: "Support" },
];

function isChannelEnabled(
  preferences: NotificationPreferences,
  option: ChannelOption,
) {
  return (
    preferences[option.enabledKey] &&
    !preferences.muted_channels.includes(option.channel)
  );
}

export function NotificationPreferencesCard() {
  const [preferences, setPreferences] =
    useState<NotificationPreferences | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let mounted = true;

    getNotificationPreferences()
      .then((data) => {
        if (!mounted) {
          return;
        }

        setPreferences(data);
      })
      .catch((error) => {
        if (!mounted) {
          return;
        }

        setLoadError(getApiErrorMessage(error));
      });

    return () => {
      mounted = false;
    };
  }, []);

  function handleChannelToggle(option: ChannelOption) {
    setSuccessMessage("");
    setSaveError("");

    setPreferences((current) => {
      if (!current) {
        return current;
      }

      const currentlyEnabled = isChannelEnabled(current, option);

      const mutedChannels = currentlyEnabled
        ? Array.from(
            new Set([
              ...current.muted_channels,
              option.channel,
            ]),
          )
        : current.muted_channels.filter(
            (channel) => channel !== option.channel,
          );

      return {
        ...current,
        [option.enabledKey]: !currentlyEnabled,
        muted_channels: mutedChannels,
      };
    });
  }

  function handleTypeToggle(type: NotificationType) {
    setSuccessMessage("");
    setSaveError("");

    setPreferences((current) => {
      if (!current) {
        return current;
      }

      const isMuted =
        current.muted_notification_types.includes(type);

      return {
        ...current,
        muted_notification_types: isMuted
          ? current.muted_notification_types.filter(
              (item) => item !== type,
            )
          : [...current.muted_notification_types, type],
      };
    });
  }

  async function handleSave() {
    if (!preferences) {
      return;
    }

    try {
      setIsSaving(true);
      setSaveError("");
      setSuccessMessage("");

      const updated = await updateNotificationPreferences({
        muted_notification_types:
          preferences.muted_notification_types,
        muted_channels: preferences.muted_channels,
        email_enabled: preferences.email_enabled,
        sms_enabled: preferences.sms_enabled,
        push_enabled: preferences.push_enabled,
        in_app_enabled: preferences.in_app_enabled,
      });

      setPreferences(updated);
      setSuccessMessage("Notification preferences saved.");
    } catch (error) {
      setSaveError(getApiErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  if (!preferences && !loadError) {
    return (
      <section className="mb-card p-5 sm:p-6">
        <p className="text-sm text-slate-500">
          Loading notification preferences...
        </p>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="rounded-2xl border border-danger-line bg-danger-soft p-5 sm:p-6">
        <h2 className="font-semibold text-danger">
          Could not load notification preferences
        </h2>

        <p className="mt-2 text-sm text-danger">
          {loadError}
        </p>
      </section>
    );
  }

  if (!preferences) {
    return null;
  }

  return (
    <section className="mb-card p-5 sm:p-6">
      <div>
        <p className="mb-eyebrow">
          Notifications
        </p>

        <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
          Notification preferences
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-600">
          Choose how you want to receive notifications and
          which types of updates you want to mute.
        </p>
      </div>

      <div className="mt-8">
        <h3 className="text-sm font-semibold text-foreground">
          Channels
        </h3>

        <div className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {channelOptions.map((option) => {
            const enabled = isChannelEnabled(
              preferences,
              option,
            );

            return (
              <div
                key={option.channel}
                className="flex items-center justify-between gap-6 p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {option.label}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {option.description}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={option.label}
                  onClick={() =>
                    handleChannelToggle(option)
                  }
                  className={[
                    "relative h-7 w-12 shrink-0 rounded-full transition",
                    enabled
                      ? "bg-ink"
                      : "bg-slate-300",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "absolute top-1 h-5 w-5 rounded-full bg-surface shadow-sm transition",
                      enabled ? "start-6" : "start-1",
                    ].join(" ")}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-8">
        <h3 className="text-sm font-semibold text-foreground">
          Notification types
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Muted categories will not generate new notifications.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {notificationTypeOptions.map((option) => {
            const muted =
              preferences.muted_notification_types.includes(
                option.value,
              );

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={muted}
                onClick={() =>
                  handleTypeToggle(option.value)
                }
                className={[
                  "rounded-2xl border p-4 text-start transition",
                  muted
                    ? "border-slate-300 bg-slate-100"
                    : "border-line bg-surface hover:bg-slate-50",
                ].join(" ")}
              >
                <p className="text-sm font-semibold text-slate-900">
                  {option.label}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {muted ? "Muted" : "Enabled"}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {saveError ? (
        <div className="mt-6 rounded-xl border border-danger-line bg-danger-soft p-4 text-sm text-danger">
          {saveError}
        </div>
      ) : null}

      {successMessage ? (
        <div className="mt-6 rounded-2xl border border-success-line bg-success-soft p-4 text-sm text-success">
          {successMessage}
        </div>
      ) : null}

      <div className="mt-8 flex justify-end">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={isSaving}
          className="mb-btn mb-btn-primary"
        >
          {isSaving ? "Saving..." : "Save preferences"}
        </button>
      </div>
    </section>
  );
}