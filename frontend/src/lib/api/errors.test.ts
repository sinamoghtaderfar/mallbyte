import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";

import { getApiErrorMessage, getApiFieldErrors } from "./errors";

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
