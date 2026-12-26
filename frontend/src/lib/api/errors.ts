import { AxiosError } from "axios";

import { apiFieldLabel, transportErrorMessage } from "./localization";

type ApiErrorData = Record<string, unknown>;

function humanizeFieldName(fieldName: string) {
  const translated = apiFieldLabel(fieldName);
  if (translated) return translated;
  return fieldName
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatApiErrorValue(value: unknown): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    const messages = value
      .map((item) => formatApiErrorValue(item))
      .filter(Boolean);

    return messages.length ? messages.join(" ") : null;
  }

  if (value && typeof value === "object") {
    const messages = Object.entries(value as Record<string, unknown>)
      .map(([field, fieldValue]) => {
        const message = formatApiErrorValue(fieldValue);

        if (!message) {
          return null;
        }

        return `${humanizeFieldName(field)}: ${message}`;
      })
      .filter(Boolean);

    return messages.length ? messages.join(" ") : null;
  }

  return null;
}

/**
 * Text of a JSON error body, or `null` when the body is not one. An HTML error page, plain text
 * and cut-off JSON all arrive as a string; they are never shown, only the general message is.
 */
function formatApiErrorData(body: unknown): string | null {
  if (Array.isArray(body)) return formatApiErrorValue(body);
  if (!body || typeof body !== "object") return null;

  const data = body as ApiErrorData;
  const nonFieldErrors = data.non_field_errors;
  const general =
    formatApiErrorValue(data.detail) ||
    formatApiErrorValue(data.message) ||
    formatApiErrorValue(data.error) ||
    formatApiErrorValue(Array.isArray(nonFieldErrors) ? nonFieldErrors[0] : nonFieldErrors);

  if (general) return general;

  const fieldMessages = Object.entries(data)
    .map(([field, value]) => {
      if (
        field === "detail" ||
        field === "message" ||
        field === "error" ||
        field === "non_field_errors"
      ) {
        return null;
      }

      const message = formatApiErrorValue(value);

      if (!message) {
        return null;
      }

      return `${humanizeFieldName(field)}: ${message}`;
    })
    .filter(Boolean);

  return fieldMessages.length ? fieldMessages.join(" ") : null;
}

export function getApiErrorMessage(error: unknown) {
  if (error instanceof AxiosError) {
    const apiMessage = formatApiErrorData(error.response?.data);

    if (apiMessage) {
      return apiMessage;
    }

    if (error.code === "ECONNABORTED") {
      return transportErrorMessage("timeout");
    }

    if (!error.response) {
      return transportErrorMessage("network");
    }

    return transportErrorMessage("server");
  }

  if (error instanceof Error) {
    return error.message;
  }

  return transportErrorMessage("unknown");
}

export type ApiFieldErrors<F extends string> = {
  /** API messages (already localized by the server) for the requested form fields. */
  fields: Partial<Record<F, string>>;
  /** Every other problem (detail, non-field or unknown fields) as one message, or `null`. */
  message: string | null;
};

/**
 * Splits a validation error (HTTP 400 field map) into messages for the given form fields and a
 * general message, so a form can show each problem next to its own input. Any other error
 * becomes a general message from `getApiErrorMessage`.
 */
export function getApiFieldErrors<F extends string>(
  error: unknown,
  fieldNames: readonly F[],
): ApiFieldErrors<F> {
  const data =
    error instanceof AxiosError && error.response?.status === 400
      ? error.response.data
      : undefined;

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { fields: {}, message: getApiErrorMessage(error) };
  }

  const fields: Partial<Record<F, string>> = {};
  const rest: ApiErrorData = {};

  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const message = formatApiErrorValue(value);

    if (message && (fieldNames as readonly string[]).includes(key)) {
      fields[key as F] = message;
    } else {
      rest[key] = value;
    }
  }

  const message = Object.keys(rest).length ? formatApiErrorData(rest) : null;

  if (!message && !Object.keys(fields).length) {
    return { fields, message: getApiErrorMessage(error) };
  }

  return { fields, message };
}
