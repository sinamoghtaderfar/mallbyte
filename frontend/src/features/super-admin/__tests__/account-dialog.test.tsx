import { AxiosError, type AxiosResponse } from "axios";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api/client";
import { DeleteAccount, ViewAccount, type ConsoleUser } from "../account-dialog";

const user: ConsoleUser = {
  id: 27, full_name: "Sam Buyer", email: "sam@example.test", is_active: true, is_superuser: false,
  is_staff: false, is_seller: false, email_verified: true, roles: [], date_joined: "",
  can_delete: true, is_deleted: false, deleted_at: null,
};

function completeFields(email = user.email) {
  fireEvent.change(screen.getByLabelText(/Deletion reason/), { target: { value: "Documented closure request" } });
  fireEvent.change(screen.getByLabelText(/Confirm the user/), { target: { value: email } });
}

afterEach(() => vi.restoreAllMocks());

describe("account lifecycle dialog", () => {
  it("requires both confirmations, preserves the identity summary and permits cancel", () => {
    const close = vi.fn();
    const api = vi.spyOn(apiClient, "delete");
    render(<DeleteAccount user={user} close={close} deleted={vi.fn()} />);
    expect(screen.getByText("Sam Buyer")).toBeVisible();
    expect(screen.getByText("27")).toBeVisible();
    const submit = screen.getByRole("button", { name: "Delete Account" });
    expect(submit).toBeDisabled();
    completeFields("elsewhere@example.test");
    expect(submit).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(close).toHaveBeenCalledOnce();
    expect(api).not.toHaveBeenCalled();
  });

  it("sends one DELETE while pending and refreshes only after success", async () => {
    let finish!: (value: AxiosResponse) => void;
    const api = vi.spyOn(apiClient, "delete").mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    const deleted = vi.fn();
    render(<DeleteAccount user={user} close={vi.fn()} deleted={deleted} />);
    completeFields();
    const button = screen.getByRole("button", { name: "Delete Account" });
    const form = button.closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(button).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith("/api/auth/admin/users/27/delete/", { data: { confirm_email: user.email, reason: "Documented closure request" } });
    expect(deleted).not.toHaveBeenCalled();
    finish({ data: {} } as AxiosResponse);
    await waitFor(() => expect(deleted).toHaveBeenCalledOnce());
  });

  it.each([
    [400, "Invalid confirmation"], [401, "Your verified session has expired"],
    [403, "no longer has permission"], [404, "could not be found"], [409, "Account is being updated"],
    [429, "Too many requests"], [503, "server could not confirm"],
  ] as const)("keeps the dialog and explains HTTP %i", async (status, text) => {
    const failure = new AxiosError("request failed", undefined, undefined, undefined,
      { status, data: { detail: text } } as AxiosResponse);
    vi.spyOn(apiClient, "delete").mockRejectedValue(failure);
    const deleted = vi.fn();
    render(<DeleteAccount user={user} close={vi.fn()} deleted={deleted} />);
    completeFields();
    fireEvent.click(screen.getByRole("button", { name: "Delete Account" }));
    expect(await screen.findByText(text, { exact: false })).toBeVisible();
    expect(deleted).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Deletion reason/)).toHaveValue("Documented closure request");
  });

  it("renders a read-only historical account with the permitted audit reason", () => {
    render(<ViewAccount user={{ ...user, is_deleted: true, is_active: false, deleted_at: "2026-01-01T00:00:00Z",
      deletion_reason: "Documented closure request", can_delete: false }} close={vi.fn()} />);
    expect(screen.getByText("Deleted")).toBeVisible();
    expect(screen.getByText("Documented closure request")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Delete Account" })).not.toBeInTheDocument();
  });
});
