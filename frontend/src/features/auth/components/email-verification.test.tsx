import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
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

  it("follows the latest token when the URL changes during a pending confirmation", async () => {
    // R6: the component stays mounted while the query string changes.
    const pending = new Map<string, (value: { message: string }) => void>();
    vi.mocked(confirmEmailVerification).mockImplementation(
      (token: string) => new Promise((resolve) => pending.set(token, resolve)),
    );
    search.value = "token=first-token";
    const view = render(<EmailVerification />);

    search.value = "token=second-token";
    view.rerender(<EmailVerification />);
    expect(confirmEmailVerification).toHaveBeenCalledTimes(2);
    expect(confirmEmailVerification).toHaveBeenLastCalledWith("second-token");
    expect(screen.getByRole("status")).toHaveTextContent("Verifying your email address...");

    await act(async () => pending.get("first-token")?.({ message: "First token result" }));
    expect(screen.queryByText("First token result")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();

    await act(async () => pending.get("second-token")?.({ message: "Second token result" }));
    expect(screen.getByText("Second token result")).toBeInTheDocument();

    search.value = "";
    view.rerender(<EmailVerification />);
    expect(screen.getByRole("alert")).toHaveTextContent("Missing verification link");
    expect(screen.queryByText("Second token result")).not.toBeInTheDocument();
    expect(vi.mocked(confirmEmailVerification).mock.calls).toEqual([["first-token"], ["second-token"]]);
  });

  it("sends a one-time token once when effects run twice in development", async () => {
    vi.mocked(confirmEmailVerification).mockResolvedValue({ message: "Email verified successfully" });
    render(
      <StrictMode>
        <EmailVerification />
      </StrictMode>,
    );

    expect(await screen.findByText("Email verified")).toBeInTheDocument();
    expect(confirmEmailVerification).toHaveBeenCalledTimes(1);
  });

  it("retries the same token only when asked", async () => {
    vi.mocked(confirmEmailVerification)
      .mockRejectedValueOnce(new Error("Network unavailable"))
      .mockResolvedValueOnce({ message: "Email verified successfully" });
    const user = userEvent.setup();
    render(<EmailVerification />);

    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Email verified")).toBeInTheDocument();
    expect(vi.mocked(confirmEmailVerification).mock.calls).toEqual([["test-token"], ["test-token"]]);
  });
});
