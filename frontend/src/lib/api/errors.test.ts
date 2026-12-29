import axios, { AxiosError } from "axios";
import { afterEach, describe, expect, it } from "vitest";

import { LOCALES } from "@/i18n/locales";

import deErrors from "../../../messages/de/errors.json";
import enErrors from "../../../messages/en/errors.json";
import faErrors from "../../../messages/fa/errors.json";
import trErrors from "../../../messages/tr/errors.json";
import { getApiErrorMessage, getApiFieldErrors } from "./errors";
import { registerApiLocalization } from "./localization";

function createAxiosError(data: unknown) {
  return new AxiosError(
    "Request failed",
    "ERR_BAD_REQUEST",
    undefined,
    undefined,
    {
      data,
      status: 400,
      statusText: "Bad Request",
      headers: {},
      config: {
        headers: {},
      },
    } as never,
  );
}

describe("api error helper", () => {
  it("reads detail from API errors", () => {
    const error = createAxiosError({
      detail: "Invalid credentials.",
    });

    expect(getApiErrorMessage(error)).toBe("Invalid credentials.");
  });

  it("reads message from API errors", () => {
    const error = createAxiosError({
      message: "Something failed.",
    });

    expect(getApiErrorMessage(error)).toBe("Something failed.");
  });

  it("reads native error messages", () => {
    expect(getApiErrorMessage(new Error("Network failed."))).toBe(
      "Network failed.",
    );
  });

  it("falls back for unknown errors", () => {
    expect(getApiErrorMessage(null)).toBe("Something went wrong.");
  });
});

describe("api field error helper", () => {
  it("assigns validation messages to the requested fields and keeps the rest general", () => {
    const error = createAxiosError({
      name: ["Translate this field before publishing."],
      description: ["Translate this field before publishing."],
      detail: "Check the highlighted fields.",
    });

    expect(getApiFieldErrors(error, ["name", "description", "title"])).toEqual({
      fields: {
        name: "Translate this field before publishing.",
        description: "Translate this field before publishing.",
      },
      message: "Check the highlighted fields.",
    });
  });

  it("returns only field messages when every problem belongs to a field", () => {
    const error = createAxiosError({ title: ["Required."] });

    expect(getApiFieldErrors(error, ["title"])).toEqual({
      fields: { title: "Required." },
      message: null,
    });
  });

  it("treats other errors as one general message", () => {
    expect(getApiFieldErrors(new Error("Offline."), ["name"])).toEqual({
      fields: {},
      message: "Offline.",
    });
  });
});

const DJANGO_ERROR_PAGE = `
<!doctype html>
<html lang="en">
<head>
  <title>Server Error (500)</title>
</head>
<body>
  <h1>Server Error (500)</h1><p></p>
</body>
</html>
`;
const GENERAL_MESSAGE = "Something went wrong while processing the request.";
const CATALOGS = { en: enErrors, de: deErrors, fa: faErrors, tr: trErrors };

/** The error a caller catches: only the transport is replaced, axios itself parses the body. */
async function failedRequest(status: number, body: unknown, contentType = "application/json"): Promise<unknown> {
  const client = axios.create({
    adapter: (config) => Promise.reject(new AxiosError(
      `Request failed with status code ${status}`, AxiosError.ERR_BAD_RESPONSE, config, undefined,
      { status, statusText: "", data: body, headers: { "content-type": contentType }, config },
    )),
  });
  return client.get("/api/example/").catch((error: unknown) => error);
}

describe("answers that are not an API error body", () => {
  afterEach(() => registerApiLocalization(null));

  it.each([400, 401, 403, 404, 429, 500, 502, 503, 504])("shows a general message for an HTML page with status %i", async (status) => {
    expect(getApiErrorMessage(await failedRequest(status, DJANGO_ERROR_PAGE, "text/html"))).toBe(GENERAL_MESSAGE);
  });

  it.each([
    ["plain text", "upstream connect error or disconnect/reset before headers"],
    ["cut-off JSON", '{"detail": "The order could not be sa'],
    ["a JSON string", '"psycopg2.OperationalError: could not connect to server"'],
    ["a JSON number", "500"],
    ["null", "null"],
    ["an empty body", ""],
    ["an empty object", "{}"],
    ["an empty list", "[]"],
    ["an object without text", '{"detail": null, "message": {}, "retry": true, "items": [1, null]}'],
    ["a file body", new Blob(["<h1>Server Error (500)</h1>"], { type: "text/html" })],
  ])("shows a general message for %s", async (_name, body) => {
    expect(getApiErrorMessage(await failedRequest(500, body))).toBe(GENERAL_MESSAGE);
  });

  it.each(LOCALES)("uses the page language for an HTML page (%s)", async (locale) => {
    registerApiLocalization({ locale, transport: (key) => CATALOGS[locale].transport[key], field: () => null });

    expect(getApiErrorMessage(await failedRequest(500, DJANGO_ERROR_PAGE, "text/html"))).toBe(CATALOGS[locale].transport.server);
  });

  it("gives a form one general message instead of field messages", async () => {
    expect(getApiFieldErrors(await failedRequest(400, DJANGO_ERROR_PAGE, "text/html"), ["name"])).toEqual({ fields: {}, message: GENERAL_MESSAGE });
  });
});

describe("structured API errors", () => {
  it.each([400, 401, 403, 404, 409, 429, 500, 503])("keeps the API message for status %i", async (status) => {
    expect(getApiErrorMessage(await failedRequest(status, { detail: "Explained by the API.", code: "example" }))).toBe("Explained by the API.");
  });

  it("joins a list of messages without their positions", async () => {
    expect(getApiErrorMessage(await failedRequest(400, ["Choose another file.", "Keep it below 8 MB."]))).toBe("Choose another file. Keep it below 8 MB.");
    expect(getApiErrorMessage(await failedRequest(400, [{}, { quantity: ["Only 2 left."] }]))).toBe("Quantity: Only 2 left.");
  });

  it("always returns text when a general field holds a list or an object", async () => {
    expect(getApiErrorMessage(await failedRequest(400, { detail: ["First.", "Second."] }))).toBe("First. Second.");
    expect(getApiErrorMessage(await failedRequest(400, { detail: { stock: ["Only 2 left."] } }))).toBe("Stock: Only 2 left.");
    expect(getApiErrorMessage(await failedRequest(400, { non_field_errors: [{ cart: ["Empty."] }] }))).toBe("Cart: Empty.");
  });
});
