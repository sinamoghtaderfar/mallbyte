import { render, screen } from "@testing-library/react";
import { AxiosError, type AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmailVerification } from "./email-verification";
import { confirmEmailVerification } from "../api";

const search = vi.hoisted(() => ({ value: "token=test-token" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search.value),
}));

vi.mock("../api", () => ({
  confirmEmailVerification: vi.fn(),
}));

describe("EmailVerification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search.value = "token=test-token";
  });

  it("shows loading and success states", async () => {
    vi.mocked(confirmEmailVerification).mockResolvedValue({ message: "Email verified successfully" });
    render(<EmailVerification />);

    expect(screen.getByRole("status")).toHaveTextContent("Verifying your email address...");
    expect(await screen.findByText("Email verified")).toBeInTheDocument();
  });

  it("asks a signed-out user to sign in", async () => {
    const error = new AxiosError("Unauthorized");
    error.response = { status: 401, data: { detail: "Authentication credentials were not provided." } } as AxiosResponse;
    vi.mocked(confirmEmailVerification).mockRejectedValue(error);
    render(<EmailVerification />);

    expect(await screen.findByText("Sign in required")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it("handles a missing token safely", async () => {
    search.value = "";
    vi.mocked(confirmEmailVerification).mockResolvedValue({ message: "unexpected" });
    render(<EmailVerification />);
    expect(screen.getByRole("alert")).toHaveTextContent("Missing verification link");
  });

  it("handles reused or expired tokens without exposing details", async () => {
    const error = new AxiosError("Bad request");
    error.response = { status: 400, data: { token: ["Invalid or expired token."] } } as AxiosResponse;
    vi.mocked(confirmEmailVerification).mockRejectedValue(error);
    render(<EmailVerification />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Verification link is no longer valid");
    expect(screen.queryByText("Invalid or expired token.")).not.toBeInTheDocument();
  });

  it("offers retry after a transport error", async () => {
    vi.mocked(confirmEmailVerification).mockRejectedValue(new Error("Network unavailable"));
    render(<EmailVerification />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not verify email");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
